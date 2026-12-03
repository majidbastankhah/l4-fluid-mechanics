/* Workshop pages: page tools + interactive widget(s).
 * Usage (at the end of a workshop page):
 *   <script src="../assets/widgets/workshops.js"></script>
 *
 * 1) Page tools (run on every page that loads this file): a blank space before each solution,
 *    a page-wide pen ("✎ Annotate", bottom right: write anywhere on the page with a stylus or
 *    mouse, remembered in the browser), and a "have you tried it yourself?" check before a
 *    solution is first opened.
 *    The page structure (blanks, attempt boxes, solution boxes) is made by assets/workshop.lua.
 *
 * 2) Widget  <div class="widget" data-widget="couette-poiseuille"></div>
 *    Plane Couette + Poiseuille flow between plates at y = -h (fixed) and y = +h (moving with U):
 *      u(y) = U/2 (1 + y/h)  -  (dp/dx) h^2/(2 mu) (1 - y^2/h^2)          (Workshop 1)
 *    Plain JavaScript, no libraries; same conventions as widgets.js.
 */
(function () {
  'use strict';

  // =====================================================================
  // PAGE TOOLS  ("try first, then reveal"; page structure is produced by assets/workshop.lua)
  //  - .ws-attempt: a blank space before each solution, to write the attempt in with the pen
  //  - page-wide pen (✎ Annotate, bottom right): write anywhere on the page; kept in this browser
  //  - details.answer: the first time a solution is opened, ask "Have you tried it yourself?"
  // =====================================================================
  const CSS = [
    'details.answer{margin:.3rem 0 1.3rem;border-left:3px solid #2b6cb0;border-radius:0 6px 6px 0;padding:.15rem .9rem}',
    'details.answer>summary{cursor:pointer;font-weight:600;color:#2b6cb0}',
    'details.answer[open]{background:rgba(43,108,176,.06);padding-bottom:.5rem}',
    'details.answer[open]>summary{margin-bottom:.4rem}',
    '.quarto-dark details.answer>summary{color:#8fbcef}',
    '.quarto-dark details.answer[open]{background:rgba(143,188,239,.07)}',
    '.ws-attempt{margin:.6rem 0 .3rem;position:relative}',
    '.ws-attempt::before{content:"Your attempt";position:absolute;top:0;left:0;font-size:.78rem;font-weight:600;color:#68246D;opacity:.45}',
    '.quarto-dark .ws-attempt::before{color:#c79bd0}',
    '.ws-confirm{margin:-.9rem 0 1.3rem;padding:.5rem .9rem;border:1px solid rgba(214,158,46,.6);background:rgba(214,158,46,.12);border-radius:6px;font-size:.92rem}',
    '.ws-confirm button{margin:.3rem .5rem 0 0;border:1px solid rgba(104,36,109,.55);background:transparent;color:inherit;border-radius:6px;padding:.1rem .7rem}',
    '.ws-confirm button.yes{background:#68246D;border-color:#68246D;color:#fff}',
    '.blank{display:inline-block;min-width:3.2em;border-bottom:1.5px solid currentColor;margin:0 .15em;height:1.1em;vertical-align:baseline;opacity:.7}',
    '.filled{background:rgba(43,108,176,.13);border-radius:3px;padding:0 .2em}',
    '.ws-part{border-top:2px solid rgba(104,36,109,.35);margin-top:2.2rem;padding-top:.4rem}',
    /* page-wide pen */
    '#ws-ink-canvas{position:fixed;left:0;top:0;width:100vw;height:100vh;pointer-events:none;z-index:1020}',
    'html.ws-ink-on body{touch-action:none;-webkit-user-select:none;user-select:none}',
    // touch-action does not carry into elements that scroll on their own (contents list, wide equations),
    // where a pen stroke would otherwise be taken as a scroll and cut off; finger scrolling is done in JS.
    'html.ws-ink-on body *{touch-action:none}',
    // small dot instead of the large crosshair, so the pen tip does not hide the writing
    'html.ws-ink-on body{cursor:url("data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%228%22 height=%228%22%3E%3Ccircle cx=%224%22 cy=%224%22 r=%222.5%22 fill=%22%2368246D%22 stroke=%22white%22 stroke-width=%221%22/%3E%3C/svg%3E") 4 4,auto}',
    '.ws-ink-bar{position:fixed;right:14px;bottom:14px;z-index:1045;display:flex;align-items:center;gap:.3rem;flex-wrap:wrap;justify-content:flex-end;' +
      'background:rgba(255,255,255,.96);border:1px solid rgba(104,36,109,.35);border-radius:22px;padding:.25rem .35rem;box-shadow:0 2px 10px rgba(0,0,0,.18);font-size:.9rem}',
    '.quarto-dark .ws-ink-bar{background:rgba(34,34,40,.96);border-color:rgba(199,155,208,.45)}',
    '.ws-ink-bar button{border:1px solid rgba(104,36,109,.45);background:transparent;color:inherit;border-radius:16px;padding:.15rem .65rem;line-height:1.5;font-size:.9rem;cursor:pointer}',
    '.ws-ink-bar button.on{background:#68246D;border-color:#68246D;color:#fff}',
    '.ws-ink-bar .ws-ink-main{font-weight:600}',
    '.ws-ink-bar .ws-ink-tools{display:none;align-items:center;gap:.3rem;flex-wrap:wrap}',
    'html.ws-ink-on .ws-ink-bar .ws-ink-tools{display:flex}',
    '.ws-ink-bar button.ws-ink-col{width:1.6rem;height:1.6rem;padding:0;border-radius:50%;border:2px solid transparent}',
    '.ws-ink-bar button.ws-ink-col.on{border-color:#68246D;box-shadow:0 0 0 2px #fff inset}',
    '@media print{#ws-ink-canvas,.ws-ink-bar{display:none !important}}',
    /* keep long equations and tables inside the column on narrow screens (scroll instead of overflow) */
    'main mjx-container[display="true"]{overflow-x:auto;overflow-y:hidden;max-width:100%;min-width:0 !important;padding-bottom:2px}',
    'main table{display:block;max-width:100%;overflow-x:auto}'
  ].join('\n');

  function store(k, v) {
    try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); }
    catch (e) { return null; }
  }

  function pageTools() {
    if (document.getElementById('ws-tools-css')) return;
    const st = document.createElement('style');
    st.id = 'ws-tools-css'; st.textContent = CSS;
    document.head.appendChild(st);
    const page = 'l4fm-ws:' + location.pathname.split('/').pop();

    blankSpaces();
    pageInk(page);

    // ask before the first reveal of each solution
    document.querySelectorAll('details.answer').forEach((d, i) => {
      const key = page + ':seen:' + i;
      const sum = d.querySelector('summary');
      if (!sum) return;
      sum.addEventListener('click', ev => {
        if (d.open || store(key) === '1') return;            // closing, or already confirmed once
        ev.preventDefault();
        if (d.nextElementSibling && d.nextElementSibling.classList.contains('ws-confirm')) return;
        const box = document.createElement('div');
        box.className = 'ws-confirm';
        box.innerHTML = '<b>Have you written your own attempt at this step?</b> You will learn much more if you try it first.<br>' +
          '<button type="button" class="yes">Yes, show the solution</button><button type="button" class="no">Not yet</button>';
        d.after(box);
        box.querySelector('.yes').addEventListener('click', () => { store(key, '1'); box.remove(); d.open = true; });
        box.querySelector('.no').addEventListener('click', () => { box.remove(); });
      });
    });
  }

  // Blank writing space before each solution: data-h is its height in px for an 800 px wide column.
  function blankSpaces() {
    const boxes = document.querySelectorAll('.ws-attempt');
    const fit = () => boxes.forEach(b => {
      const w = b.clientWidth || 800;
      b.style.height = Math.round(w * (parseFloat(b.dataset.h) || 320) / 800) + 'px';
    });
    fit();
    let t = null;
    window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(fit, 100); });
  }

  // ---------------------------------------------------------------------
  // Page-wide pen. Press "✎ Annotate" and write anywhere on the page with a stylus or mouse
  // (a finger scrolls unless "Finger" is on). Holding a pen side button, using the eraser end of
  // the pen, or the right mouse button erases. Links, buttons and "Show solution" still work.
  // Each stroke is pinned to the block of content (paragraph, equation, figure, list item,
  // blank space, ...) it starts on, so it moves with that block when solutions are opened or
  // the window is resized, and is hidden while its block is hidden (e.g. a closed solution).
  // Kept in this browser only (localStorage), per page.
  // ---------------------------------------------------------------------
  function pageInk(page) {
    const main = document.querySelector('main') || document.body;
    const SEL = 'h1,h2,h3,h4,h5,p,li,dt,dd,figure,table,pre,blockquote,hr,.ws-attempt,.widget,details.answer>summary,.callout';
    const anchors = Array.from(main.querySelectorAll(SEL)).filter(e => !e.closest('.widget') || e.classList.contains('widget'));
    const sigOf = e => e.tagName + ':' + (e.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40);
    const KEY = page.replace('l4fm-ws:', 'l4fm-ws-ink:');
    const COLS = { k: null, r: '#d62828', b: '#1d4ed8', g: '#15803d' };
    const dark = () => document.body.classList.contains('quarto-dark');
    const colour = c => COLS[c] || (dark() ? '#f1f1f4' : '#1b1b1f');

    let strokes = [];
    try { const v = JSON.parse(store(KEY) || 'null'); if (v && Array.isArray(v.strokes)) strokes = v.strokes; } catch (e) {}
    migrateOldPads();
    // re-find each stroke's block if the page has been edited since (match by its start text)
    const bySig = {};
    anchors.forEach((e, i) => { const s = sigOf(e); if (!(s in bySig)) bySig[s] = i; });
    strokes.forEach(s => { if (s.s && (!anchors[s.a] || sigOf(anchors[s.a]) !== s.s) && s.s in bySig) s.a = bySig[s.s]; });
    const save = () => store(KEY, strokes.length ? JSON.stringify({ v: 1, strokes }) : null);

    // ----- canvas (viewport-sized, redrawn on scroll) -----
    const cv = document.createElement('canvas'); cv.id = 'ws-ink-canvas'; cv.setAttribute('aria-hidden', 'true');
    document.body.appendChild(cv);
    const ctx = cv.getContext('2d');
    let dpr = 1;
    function sizeCanvas() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.round(window.innerWidth * dpr); cv.height = Math.round(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function hidden(e) {                       // e.g. inside a closed solution box
      if (e.checkVisibility) return !e.checkVisibility();
      for (let d = e.closest('details'); d; d = d.parentElement && d.parentElement.closest('details')) {
        if (!d.open && !e.closest('summary')) return true;
      }
      return false;
    }
    function origin(a) {                       // viewport position of a block's top-left, or null if hidden
      const e = anchors[a]; if (!e) return null;
      const r = e.getBoundingClientRect();
      if ((r.width === 0 && r.height === 0) || hidden(e)) return null;
      return [r.left, r.top];
    }
    function seg(s, o, k) {
      const p = s.p, a = p[k - 1], b = p[k];
      ctx.lineWidth = (s.w || 2.4) * (0.55 + 0.9 * ((b[2] == null ? 0.5 : b[2])));
      ctx.beginPath(); ctx.moveTo(o[0] + a[0], o[1] + a[1]); ctx.lineTo(o[0] + b[0], o[1] + b[1]); ctx.stroke();
    }
    function drawStroke(s, cache) {
      const o = cache ? (s.a in cache ? cache[s.a] : (cache[s.a] = origin(s.a))) : origin(s.a);
      if (!o) return;
      const p = s.p, H = window.innerHeight, W = window.innerWidth;
      let y0 = Infinity, y1 = -Infinity;
      for (const q of p) { if (q[1] < y0) y0 = q[1]; if (q[1] > y1) y1 = q[1]; }
      if (o[1] + y1 < -20 || o[1] + y0 > H + 20 || o[0] > W + 400 || o[0] < -W - 400) return;   // off screen
      ctx.strokeStyle = ctx.fillStyle = colour(s.c); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      if (p.length === 1) { ctx.beginPath(); ctx.arc(o[0] + p[0][0], o[1] + p[0][1], 1.6, 0, 7); ctx.fill(); return; }
      for (let k = 1; k < p.length; k++) seg(s, o, k);
    }
    let raf = 0;
    function redraw() {
      raf = 0;
      ctx.clearRect(0, 0, cv.width / dpr, cv.height / dpr);
      const cache = {};
      strokes.forEach(s => drawStroke(s, cache));
    }
    const schedule = () => { if (!raf) raf = requestAnimationFrame(redraw); };
    sizeCanvas(); redraw();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', () => { sizeCanvas(); schedule(); });
    document.addEventListener('toggle', schedule, true);                 // a solution opened/closed
    if ('ResizeObserver' in window) new ResizeObserver(schedule).observe(main);
    if ('MutationObserver' in window) new MutationObserver(schedule).observe(document.body, { attributes: true, attributeFilter: ['class'] });  // light/dark switch
    window.addEventListener('load', schedule);

    // ----- toolbar -----
    const bar = document.createElement('div'); bar.className = 'ws-ink-bar';
    bar.innerHTML =
      '<span class="ws-ink-tools">' +
      Object.keys(COLS).map(c => '<button type="button" class="ws-ink-col' + (c === 'k' ? ' on' : '') + '" data-c="' + c + '" title="Colour" style="background:' + (COLS[c] || '#1b1b1f') + '"></button>').join('') +
      '<button type="button" data-a="eraser" title="Erase strokes (or hold a pen side button / use the eraser end)">⌫ Eraser</button>' +
      '<button type="button" data-a="undo" title="Undo last stroke">↶ Undo</button>' +
      '<button type="button" data-a="clear" title="Remove all writing on this page">Clear page</button>' +
      '<button type="button" data-a="finger" title="Write with a finger (otherwise a finger scrolls the page)">☝ Finger</button>' +
      '</span>' +
      '<button type="button" class="ws-ink-main" data-a="toggle" title="Write on this page with a stylus or mouse">✎ Annotate</button>';
    document.body.appendChild(bar);
    const btn = a => bar.querySelector('[data-a="' + a + '"]');
    let on = false, tool = 'pen', col = 'k', finger = false, clearArmed = false;
    function setOn(v) {
      on = v;
      document.documentElement.classList.toggle('ws-ink-on', on);
      btn('toggle').textContent = on ? '✓ Done' : '✎ Annotate';
      btn('toggle').classList.toggle('on', on);
      if (!on) { tool = 'pen'; btn('eraser').classList.remove('on'); }
    }
    bar.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.c) {
        col = b.dataset.c; tool = 'pen'; btn('eraser').classList.remove('on');
        bar.querySelectorAll('.ws-ink-col').forEach(x => x.classList.toggle('on', x === b));
        return;
      }
      const a = b.dataset.a;
      if (a === 'toggle') setOn(!on);
      if (a === 'eraser') { tool = tool === 'eraser' ? 'pen' : 'eraser'; b.classList.toggle('on', tool === 'eraser'); }
      if (a === 'undo') { strokes.pop(); save(); schedule(); }
      if (a === 'finger') { finger = !finger; b.classList.toggle('on', finger); }
      if (a === 'clear') {
        if (!clearArmed) { clearArmed = true; b.textContent = 'Clear all?'; setTimeout(() => { clearArmed = false; b.textContent = 'Clear page'; }, 2500); return; }
        strokes = []; clearArmed = false; b.textContent = 'Clear page'; save(); schedule();
      }
    });

    // ----- input -----
    const SKIP = 'a,button,summary,input,select,textarea,label,.ws-ink-bar,.ws-confirm,#quarto-header,.navbar,#quarto-search-results,.aa-DetachedOverlay';
    function eraserButton(e) {
      if (e.pointerType === 'pen') return e.button === 1 || e.button === 2 || e.button === 5 || (e.buttons & (2 | 4 | 32)) !== 0;
      if (e.pointerType === 'mouse') return e.button === 2;
      return false;
    }
    function anchorFor(x, y) {                  // x, y in viewport coordinates
      let best = -1, bestH = Infinity, above = -1, aboveB = -Infinity;
      for (let i = 0; i < anchors.length; i++) {
        const r = anchors[i].getBoundingClientRect();
        if ((r.width === 0 && r.height === 0) || hidden(anchors[i])) continue;
        if (y >= r.top && y <= r.bottom) { if (r.height < bestH) { bestH = r.height; best = i; } }
        else if (r.bottom < y && r.bottom > aboveB) { aboveB = r.bottom; above = i; }
      }
      if (best < 0) best = above;
      if (best < 0) for (let i = 0; i < anchors.length; i++) { const r = anchors[i].getBoundingClientRect(); if (r.width || r.height) { best = i; break; } }
      return best;
    }
    function eraseAt(x, y) {
      const R = 12, cache = {}, n = strokes.length;
      strokes = strokes.filter(s => {
        const o = s.a in cache ? cache[s.a] : (cache[s.a] = origin(s.a));
        if (!o) return true;
        return !s.p.some(q => Math.hypot(o[0] + q[0] - x, o[1] + q[1] - y) < R);
      });
      if (strokes.length !== n) schedule();
    }
    let cur = null, pid = null, touchY = null;
    document.addEventListener('pointerdown', e => {
      if (!on) return;
      if (e.target.closest && e.target.closest(SKIP)) return;
      if (e.pointerType === 'touch' && !finger) { touchY = e.clientY; pid = e.pointerId; return; }   // finger scrolls
      if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 2) return;
      e.preventDefault(); e.stopPropagation();
      pid = e.pointerId;
      try { e.target.setPointerCapture(e.pointerId); } catch (err) {}
      if (tool === 'eraser' || eraserButton(e)) { cur = { erasing: true }; eraseAt(e.clientX, e.clientY); return; }
      const a = anchorFor(e.clientX, e.clientY); if (a < 0) return;
      const o = origin(a);
      const pt = q => [Math.round((q.clientX - o[0]) * 2) / 2, Math.round((q.clientY - o[1]) * 2) / 2,
        e.pointerType === 'pen' ? +((q.pressure || 0.5).toFixed(2)) : 0.5];
      cur = { s: { a, c: col, w: 2.4, s: sigOf(anchors[a]), p: [pt(e)] }, o, pt };
      strokes.push(cur.s);
    }, true);
    document.addEventListener('pointermove', e => {
      if (e.pointerId !== pid) return;
      if (touchY !== null) { window.scrollBy(0, touchY - e.clientY); touchY = e.clientY; return; }
      if (!cur) return;
      e.preventDefault();
      const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
      for (const ev of (evs.length ? evs : [e])) {
        if (cur.erasing) { eraseAt(ev.clientX, ev.clientY); continue; }
        const s = cur.s; s.p.push(cur.pt(ev));
        const o = origin(s.a) || cur.o;
        ctx.strokeStyle = colour(s.c); ctx.lineCap = 'round';
        seg(s, o, s.p.length - 1);
      }
    }, true);
    const end = e => {
      if (e.pointerId !== pid) return;
      if (cur) { if (!cur.erasing && cur.s.p.length === 1) schedule(); save(); if (cur.erasing) schedule(); }
      cur = null; pid = null; touchY = null;
    };
    document.addEventListener('pointerup', end, true);
    document.addEventListener('pointercancel', end, true);
    document.addEventListener('contextmenu', e => { if (on && !(e.target.closest && e.target.closest(SKIP))) e.preventDefault(); }, true);
    document.addEventListener('keydown', e => { if (on && e.key === 'Escape') setOn(false); });

    // Writing made in the old per-step pads (before the page-wide pen) is moved onto the page once.
    function migrateOldPads() {
      const flag = KEY + ':migrated';
      if (store(flag) === '1') return;
      document.querySelectorAll('.ws-attempt').forEach((box, i) => {
        let v = null;
        try { v = JSON.parse(store(page + ':attempt:' + i) || 'null'); } catch (e) {}
        if (!v || !Array.isArray(v.strokes) || !v.strokes.length) return;
        const a = anchors.indexOf(box); if (a < 0) return;
        const w = box.clientWidth || 800;
        v.strokes.forEach(st => {
          if (!st.p || !st.p.length) return;
          strokes.push({ a, c: 'k', w: 2.4, s: sigOf(box), p: st.p.map(q => [Math.round(q[0] * w * 2) / 2, Math.round((q[1] * w + 18) * 2) / 2, q[2] == null ? 0.5 : q[2]]) });
        });
      });
      store(flag, '1');
      if (strokes.length) store(KEY, JSON.stringify({ v: 1, strokes }));
    }
  }

  // =====================================================================
  // WIDGET helpers (same pattern as widgets.js)
  // =====================================================================
  const W = 800;
  function makeCanvas(parent, h) {
    const c = document.createElement('canvas');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.width = W * dpr; c.height = h * dpr;
    c.style.aspectRatio = W + ' / ' + h;
    const ctx = c.getContext('2d');
    ctx.scale(dpr, dpr);
    parent.appendChild(c);
    return ctx;
  }
  function el(tag, attrs, html) {
    const e = document.createElement(tag);
    if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (html !== undefined) e.innerHTML = html;
    return e;
  }
  // number formatting with a sensible number of significant figures
  function fmt(x, sig) {
    if (!isFinite(x)) return '—';
    if (x === 0) return '0';
    const a = Math.abs(x);
    if (a < 1e-3 || a >= 1e5) return x.toExponential((sig || 3) - 1).replace('e', '×10^').replace(/\^\+?(-?\d+)/, '<sup>$1</sup>');
    return parseFloat(x.toPrecision(sig || 3)).toString();
  }
  function arrow(ctx, x0, y0, x1, y1, head) {
    const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy);
    if (L < 0.5) return;
    const ux = dx / L, uy = dy / L, h = Math.min(head || 6, L * 0.5);
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x1, y1);
    ctx.lineTo(x1 - h * ux + 0.5 * h * uy, y1 - h * uy - 0.5 * h * ux);
    ctx.lineTo(x1 - h * ux - 0.5 * h * uy, y1 - h * uy + 0.5 * h * ux);
    ctx.closePath(); ctx.fill();
  }
  function niceMax(v) { // round up to 1, 2, 2.5, 5 x 10^n
    if (!(v > 0)) return 1;
    const p = Math.pow(10, Math.floor(Math.log10(v))), m = v / p;
    return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p;
  }
  const COL = { ink: '#222', grid: '#c9c9d4', purple: '#68246D', red: '#c0392b', blue: '#2b6cb0', green: '#2f855a', orange: '#d97706' };

  // =====================================================================
  // COUETTE + POISEUILLE (plates at y = -h fixed, y = +h moving with U)
  //   u(y)      = U/2 (1 + y/h) + (G/(2 mu)) (y^2 - h^2),   G = dp/dx
  //   tau_xy(y) = mu du/dy = mu U/(2h) + G y
  //   Q (per unit width) = U h - 2 G h^3/(3 mu)
  //   reversed flow next to the fixed wall (U > 0) when  G > mu U/(2 h^2)   (P < -1,
  //   with P = -(2h)^2 G/(2 mu U) the usual pressure-gradient parameter based on the gap 2h)
  // =====================================================================
  function cpModel(U, G, h, mu) {
    const uC = y => 0.5 * U * (1 + y / h);
    const uP = y => G / (2 * mu) * (y * y - h * h);
    const u = y => uC(y) + uP(y);
    const tau = y => mu * U / (2 * h) + G * y;
    const Q = U * h - 2 * G * h * h * h / (3 * mu);
    // extremum of u (du/dy = 0) at y* = -mu U/(2 h G), if inside the gap
    let ys = null;
    if (G !== 0) { const y0 = -mu * U / (2 * h * G); if (y0 > -h && y0 < h) ys = y0; }
    let umin = Math.min(u(-h), u(h)), umax = Math.max(u(-h), u(h));
    if (ys !== null) { umin = Math.min(umin, u(ys)); umax = Math.max(umax, u(ys)); }
    return { uC, uP, u, tau, Q, ys, umin, umax, uavg: Q / (2 * h) };
  }

  function couettePoiseuille(root) {
    root.appendChild(el('div', { class: 'wtitle' }, 'Couette + Poiseuille flow: superposition of a moving wall and a pressure gradient'));
    const ctrl = el('div', { class: 'wctrl' });
    ctrl.innerHTML =
      '<label>U (m/s) <input type="range" min="-1" max="1" step="0.05" value="0.5" data-k="U"><span data-o="U"></span></label>' +
      '<label>dp/dx (Pa/m) <input type="range" min="-5000" max="5000" step="100" value="-2000" data-k="G"><span data-o="G"></span></label>' +
      '<label>h (mm) <input type="range" min="1" max="10" step="0.5" value="5" data-k="h"><span data-o="h"></span></label>' +
      '<label>μ (Pa s) <input type="range" min="-3" max="0" step="0.05" value="-1" data-k="lmu"><span data-o="lmu"></span></label>' +
      '<label><input type="checkbox" data-k="parts" checked> show the two parts</label>' +
      '<span>Presets: <button class="wbtn" data-p="couette">Couette</button> <button class="wbtn" data-p="poiseuille">Poiseuille</button> <button class="wbtn" data-p="reverse">reversed flow</button></span>';
    root.appendChild(ctrl);
    const H = 380, ctx = makeCanvas(root, H);
    const out = el('div', { class: 'readout' });
    root.appendChild(out);

    const s = { U: 0.5, G: -2000, h: 5, lmu: -1, parts: true };
    const q = k => ctrl.querySelector('[data-k="' + k + '"]');
    const mu = () => Math.pow(10, s.lmu);
    function syncLabels() {
      ctrl.querySelector('[data-o="U"]').textContent = s.U.toFixed(2);
      ctrl.querySelector('[data-o="G"]').textContent = s.G.toFixed(0);
      ctrl.querySelector('[data-o="h"]').textContent = s.h.toFixed(1);
      ctrl.querySelector('[data-o="lmu"]').textContent = fmt(mu(), 2);
    }
    ['U', 'G', 'h', 'lmu'].forEach(k => q(k).addEventListener('input', e => { s[k] = parseFloat(e.target.value); syncLabels(); draw(); }));
    q('parts').addEventListener('change', e => { s.parts = e.target.checked; draw(); });
    const presets = {
      couette: { U: 0.5, G: 0, h: 5, lmu: -1 },
      poiseuille: { U: 0, G: -2000, h: 5, lmu: -1 },
      reverse: { U: 0.5, G: 2500, h: 5, lmu: -1 }
    };
    ctrl.querySelectorAll('[data-p]').forEach(b => b.addEventListener('click', () => {
      Object.assign(s, presets[b.dataset.p]);
      ['U', 'G', 'h', 'lmu'].forEach(k => { q(k).value = s[k]; });
      syncLabels(); draw();
    }));

    // layout (internal pixels)
    const yTop = 45, yBot = 320;                 // plate positions on canvas
    const L = { x0: 40, x1: 520 };               // velocity panel
    const R = { x0: 585, x1: 780 };              // shear-stress panel

    function draw() {
      const h = s.h * 1e-3, m = cpModel(s.U, s.G, h, mu());
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
      const Y = y => yBot - (y + h) / (2 * h) * (yBot - yTop);   // physical y -> canvas

      // ---- velocity scale ----
      let lo = Math.min(0, m.umin), hi = Math.max(0, m.umax);
      if (s.parts) {
        lo = Math.min(lo, m.uC(-h), m.uC(h), m.uP(0)); hi = Math.max(hi, m.uC(-h), m.uC(h), m.uP(0));
      }
      const span = niceMax(Math.max(hi - lo, 1e-9) * 1.08);
      // place u = 0 so that the whole data range [lo, hi] is centred in the panel
      const avail = L.x1 - L.x0 - 60, scale = avail / span;    // px per (m/s)
      const zx = L.x0 + 30 + 0.5 * (avail - (hi - lo) * scale) - lo * scale;
      const X = u => zx + u * scale;

      // plates
      ctx.lineWidth = 3; ctx.strokeStyle = COL.ink;
      ctx.beginPath(); ctx.moveTo(L.x0, yTop); ctx.lineTo(L.x1, yTop); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(L.x0, yBot); ctx.lineTo(L.x1, yBot); ctx.stroke();
      ctx.lineWidth = 1; ctx.strokeStyle = '#777';
      for (let x = L.x0; x < L.x1; x += 12) { // hatching on the fixed bottom wall
        ctx.beginPath(); ctx.moveTo(x, yBot + 12); ctx.lineTo(x + 12, yBot); ctx.stroke();
      }
      ctx.fillStyle = '#444'; ctx.font = '14px sans-serif'; ctx.textAlign = 'left';
      ctx.fillText('y = +h  (' + (Math.abs(s.U) > 1e-9 ? 'moving' : 'fixed') + ' wall)', L.x0, yTop - 10);
      ctx.textAlign = 'right'; ctx.fillText('y = −h  (fixed wall)', L.x1 - 4, yBot - 8); ctx.textAlign = 'left';
      // moving-wall arrow
      if (Math.abs(s.U) > 1e-9) {
        ctx.strokeStyle = COL.purple; ctx.fillStyle = COL.purple; ctx.lineWidth = 3;
        const ax = L.x0 + 230, len = 60 * Math.sign(s.U);
        arrow(ctx, ax, yTop - 14, ax + len, yTop - 14, 10);
        ctx.font = 'bold 15px sans-serif'; ctx.fillText('U', ax + len + (s.U > 0 ? 6 : -18), yTop - 9);
      }
      // centreline and u = 0 axis
      ctx.setLineDash([5, 5]); ctx.strokeStyle = '#999'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(L.x0, Y(0)); ctx.lineTo(L.x1, Y(0)); ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = '#555'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(zx, yTop); ctx.lineTo(zx, yBot); ctx.stroke();
      // u-axis ticks
      ctx.fillStyle = '#555'; ctx.font = '12px sans-serif'; ctx.textAlign = 'center';
      const tick = span / 4;
      for (let k = -8; k <= 8; k++) {
        const uu = k * tick, px = X(uu);
        if (px < L.x0 - 1 || px > L.x1 + 1) continue;
        ctx.strokeStyle = '#bbb'; ctx.beginPath(); ctx.moveTo(px, yBot); ctx.lineTo(px, yBot + 5); ctx.stroke();
        ctx.fillText(fmt(uu, 3).replace(/<[^>]+>/g, ''), px, yBot + 32);
      }
      ctx.fillText('u (m/s)', (L.x0 + L.x1) / 2, H - 6);

      // reversed-flow shading
      const n = 120;
      ctx.fillStyle = 'rgba(192,57,43,0.10)';
      for (let i = 0; i < n; i++) {
        const ya = -h + 2 * h * i / n, yb = -h + 2 * h * (i + 1) / n;
        if (m.u(0.5 * (ya + yb)) < 0) ctx.fillRect(L.x0, Y(yb), L.x1 - L.x0, Y(ya) - Y(yb));
      }
      // component profiles
      if (s.parts) {
        ctx.lineWidth = 2; ctx.setLineDash([7, 5]); ctx.strokeStyle = COL.green;
        ctx.beginPath(); ctx.moveTo(X(m.uC(-h)), Y(-h)); ctx.lineTo(X(m.uC(h)), Y(h)); ctx.stroke();
        ctx.setLineDash([2, 4]); ctx.strokeStyle = COL.orange;
        ctx.beginPath();
        for (let i = 0; i <= n; i++) { const y = -h + 2 * h * i / n; i ? ctx.lineTo(X(m.uP(y)), Y(y)) : ctx.moveTo(X(m.uP(y)), Y(y)); }
        ctx.stroke(); ctx.setLineDash([]);
      }
      // velocity arrows + total profile
      ctx.strokeStyle = COL.blue; ctx.fillStyle = COL.blue; ctx.lineWidth = 1.5;
      for (let i = 1; i < 12; i++) { const y = -h + 2 * h * i / 12; arrow(ctx, zx, Y(y), X(m.u(y)), Y(y), 7); }
      ctx.lineWidth = 3; ctx.beginPath();
      for (let i = 0; i <= n; i++) { const y = -h + 2 * h * i / n; i ? ctx.lineTo(X(m.u(y)), Y(y)) : ctx.moveTo(X(m.u(y)), Y(y)); }
      ctx.stroke();
      // max-velocity marker
      if (m.ys !== null) {
        ctx.fillStyle = COL.red; ctx.beginPath(); ctx.arc(X(m.u(m.ys)), Y(m.ys), 4.5, 0, 7); ctx.fill();
      }
      // legend
      ctx.font = '13px sans-serif'; ctx.textAlign = 'left';
      const lg = [[COL.blue, [], 'total u(y)']];
      if (s.parts) lg.push([COL.green, [7, 5], 'Couette part'], [COL.orange, [2, 4], 'Poiseuille part']);
      ctx.fillStyle = 'rgba(255,255,255,0.88)'; ctx.fillRect(L.x1 - 148, yTop + 6, 146, 18 * lg.length + 8);
      lg.forEach((it, i) => {
        const lx = L.x1 - 140, ly = yTop + 18 + 18 * i;
        ctx.strokeStyle = it[0]; ctx.lineWidth = 2.5; ctx.setLineDash(it[1]);
        ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + 26, ly); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = '#333'; ctx.fillText(it[2], lx + 32, ly + 4);
      });

      // ---- shear-stress panel ----
      const tb = m.tau(-h), tt = m.tau(h);
      const tmax = niceMax(Math.max(Math.abs(tb), Math.abs(tt), 1e-9) * 1.05);
      const tz = (R.x0 + R.x1) / 2, ts = (R.x1 - R.x0) / 2 / tmax;
      const T = t => tz + t * ts;
      ctx.strokeStyle = COL.ink; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(R.x0, yTop); ctx.lineTo(R.x1, yTop); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(R.x0, yBot); ctx.lineTo(R.x1, yBot); ctx.stroke();
      ctx.strokeStyle = '#555'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(tz, yTop); ctx.lineTo(tz, yBot); ctx.stroke();
      ctx.setLineDash([5, 5]); ctx.strokeStyle = '#999'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(R.x0, Y(0)); ctx.lineTo(R.x1, Y(0)); ctx.stroke(); ctx.setLineDash([]);
      ctx.strokeStyle = COL.purple; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(T(tb), Y(-h)); ctx.lineTo(T(tt), Y(h)); ctx.stroke();
      ctx.fillStyle = COL.purple;
      [[-h, tb], [h, tt]].forEach(([y, t]) => { ctx.beginPath(); ctx.arc(T(t), Y(y), 4, 0, 7); ctx.fill(); });
      ctx.fillStyle = '#555'; ctx.font = '12px sans-serif'; ctx.textAlign = 'center';
      [-tmax, 0, tmax].forEach(t => ctx.fillText(fmt(t, 2).replace(/<[^>]+>/g, ''), T(t), yBot + 32));
      ctx.fillText('τxy = μ du/dy (Pa)', tz, H - 6);
      ctx.font = 'bold 13px sans-serif'; ctx.fillText('shear stress', tz, yTop - 12);

      // ---- readout ----
      const Pp = Math.abs(s.U) > 1e-12 ? -(4 * h * h) * s.G / (2 * mu() * s.U) : NaN;
      const Gcrit = mu() * s.U / (2 * h * h);
      let rev;
      if (s.U > 0) {
        rev = (s.G > Gcrit ? '<b style="color:' + COL.red + '">Reversed flow</b> next to the fixed wall (shaded): ' : 'No reversed flow: ') +
          'it appears when dp/dx &gt; μU/(2h²) = ' + fmt(Gcrit, 3) + ' Pa/m, i.e. when the pressure-gradient parameter ' +
          'P = −(2h)²(dp/dx)/(2μU) is below −1 (here P = ' + fmt(Pp, 3) + ').';
      } else {
        rev = 'u changes sign in the gap: <b>' + (m.umin < -1e-12 && m.umax > 1e-12 ? 'yes' : 'no') + '</b>.' +
          (s.U === 0 ? ' (U = 0: pure Poiseuille flow, symmetric about the centreline.)' : '');
      }
      const Re = 1000 * Math.abs(m.uavg) * 2 * h / mu();
      const reTxt = 'Reynolds number Re = ρ|u<sub>ave</sub>|(2h)/μ ≈ ' + fmt(Re, 2) + ' for a liquid with ρ = 1000 kg/m³' +
        (Re > 2000 ? ' — <b style="color:' + COL.red + '">too high: the real flow would probably be turbulent</b>, the laminar solution is only observed at modest Re (of order 10³ or less).' : ' (laminar flow is plausible).');
      out.innerHTML =
        (m.ys !== null
          ? 'Velocity extremum (du/dy = 0, red dot) at y = ' + fmt(m.ys * 1e3, 3) + ' mm: u = ' + fmt(m.u(m.ys), 3) + ' m/s. '
          : 'No velocity extremum inside the gap (|u| is largest at a wall). ') +
        'Flow rate per unit width Q = Uh − 2h³(dp/dx)/(3μ) = <b>' + fmt(m.Q, 3) + ' m²/s</b>, mean velocity u<sub>ave</sub> = Q/(2h) = ' + fmt(m.uavg, 3) + ' m/s.<br>' +
        'Wall shear stress τ<sub>xy</sub> = μ du/dy: at the fixed wall (y = −h) <b>' + fmt(tb, 3) + ' Pa</b>, ' +
        'at the moving wall (y = +h) <b>' + fmt(tt, 3) + ' Pa</b>.<br>' + rev + '<br>' + reTxt +
        '<br><span style="opacity:.7;font-size:.85em">Steady, laminar, unidirectional flow between plates at y = ±h (gap 2h); ' +
        'u(y) = (U/2)(1 + y/h) − (dp/dx)(h²/2μ)(1 − y²/h²). Because the reduced momentum equation is linear, the two parts simply add.</span>';
    }
    syncLabels();
    draw();
  }

  function init() {
    pageTools();
    document.querySelectorAll('.widget[data-widget]').forEach(root => {
      if (root.dataset.ready) return;
      const k = root.getAttribute('data-widget');
      if (k === 'couette-poiseuille') { root.dataset.ready = '1'; couettePoiseuille(root); }
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
