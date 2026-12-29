// UULA Arabic Math — visual (WYSIWYG) writing box.
// The code in #src stays the single source of truth: this layer only draws the equation as it will look,
// with a caret and selection, and turns clicks, arrows and Backspace into positions in that code.
// Built into next/app.html by src/visual/build_next.py; the live app.html does not include it.
(function(){
  const A = window.__aeq; if (!A) return;
  const st = A.st, pv = A.canvas, src = document.getElementById('src');
  const MODE_KEY = 'aeqv-mode';
  let on = (localStorage.getItem(MODE_KEY) || 'vis') === 'vis';

  // ---------- elements ----------
  const box = document.createElement('div'); box.id = 'visBox'; box.dir = 'ltr';
  box.setAttribute('role', 'textbox'); box.setAttribute('aria-label', 'المعادلة');
  const cv = document.createElement('canvas'); box.append(cv);
  const ph = document.createElement('div'); ph.className = 'visph'; ph.textContent = 'اكتب المعادلة هنا…'; box.append(ph);
  const g = cv.getContext('2d');

  const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'ib'; btn.id = 'visMode';
  btn.innerHTML = '<svg viewBox="0 0 20 20" width="17" height="17" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M7 5L2.5 10L7 15M13 5L17.5 10L13 15"/></svg>';
  { const bar = document.querySelector('.iconbar .ibg[data-g="eq"]') || document.querySelector('.iconbar'); if (bar) bar.append(btn); else src.before(btn); }

  // the preview pane is not needed when the writing box shows the equation itself (Zaher 2026-12-14):
  // its buttons (insert, copy picture, dark background, background colour) move into the toolbar, the pane hides
  const outG = document.createElement('span'); outG.className = 'ibg visout'; outG.dataset.g = 'out';
  const acts = document.querySelector('#sheet ~ .actions'), errEl = document.getElementById('err'), stEl = document.getElementById('status');
  const BOT = ['insertDoc', 'ocrBtn', 'toShapes', 'editEq', 'copyImg']; // these four sit under the writing box, bottom left (Zaher 2026-12-14)
  const moved = acts ? [...acts.children].filter(x => x.id !== 'status' && !BOT.includes(x.id)) : [];
  function placeOut(){ if (!acts) return;
    if (true){ const bar = document.querySelector('.iconbar'); if (bar && outG.parentNode !== bar) bar.append(outG); for (const x of moved) if (x.parentNode !== outG) outG.append(x); if (stEl && errEl && stEl.previousElementSibling !== errEl) errEl.after(stEl); }
    else { for (const x of moved) if (x.parentNode !== acts) acts.insertBefore(x, stEl && stEl.parentNode === acts ? stEl : null); if (stEl && stEl.parentNode !== acts) acts.append(stEl); outG.remove(); } }
  function setMode(v){ on = v; localStorage.setItem(MODE_KEY, v ? 'vis' : 'code'); placeOut();
    document.body.classList.toggle('vis-on', on);
    btn.title = on ? '</> كتابة بالكود' : '▦ كتابة مرئية'; btn.setAttribute('aria-label', btn.title); btn.setAttribute('aria-pressed', on ? 'false' : 'true');
    dirty = true; if (on) src.focus(); }
  btn.addEventListener('mousedown', e => e.preventDefault());
  btn.addEventListener('click', () => setMode(!on));
  // code mode lives in the ☰ menu only, for equations the visual box can't edit (Zaher 2026-12-14); the toolbar button is hidden
  btn.hidden = true; btn.style.display = 'none';
  { const tbl = document.querySelector('[role="menuitem"][data-act="tbl"]');
    if (tbl){ const mi = document.createElement('button'); mi.type = 'button'; mi.setAttribute('role', 'menuitem'); mi.dataset.act = 'vcode'; tbl.after(mi);
      const lab = () => { mi.textContent = on ? 'الكتابة بالكود' : 'الكتابة المرئية'; }; lab();
      mi.addEventListener('click', () => { setMode(!on); lab(); const m = mi.closest('[role="menu"]'); if (m && !m.hidden) document.body.click(); });
      setInterval(lab, 1000); } }
  { const tbl = document.querySelector('[role="menuitem"][data-act="tbl"]'); // back to the old version 1.1 when needed (Zaher 2026-12-14)
    if (tbl){ const mi = document.createElement('button'); mi.type = 'button'; mi.setAttribute('role', 'menuitem'); mi.dataset.act = 'vclassic'; mi.textContent = 'النسخة القديمة 1.1';
      const at = document.querySelector('[data-act="vcode"]') || tbl; at.after(mi);
      mi.addEventListener('click', () => { try { localStorage.setItem('aeq-classic', '1'); } catch(e){}
        if (/\/uula-math\/(next\/)?(app\.html)?$/.test(location.pathname)) location.replace(location.pathname.replace(/(next\/)?(app\.html)?$/, '') + 'classic/app.html'); else location.reload(); }); } }

  // ---------- geometry from the preview's hit list ----------
  let hits = null, text = null, S = null, dirty = true, zoom = 2, blinkT = 0;
  const isHint = w => !!(window.__aeqIn && window.__aeqIn.HINTW.has(w));
  const NUM = /^[0-9٠-٩.,،٫]+$/, WORD = /^[ء-يـ٠-٩ ]+$/;
  function analyze(){
    const H = (hits || []).filter(h => h.o0 != null && h.o1 != null);
    for (const h of H){ h.ph = h.o0 === h.o1;
      h.leaf = h.ph || !H.some(a => a !== h && !a.ph && a.o0 >= h.o0 && a.o1 <= h.o1 && (a.o1 - a.o0) < (h.o1 - h.o0)); }
    const best = new Map(); // position -> caret {x,y,h,rank}
    const put = (p, x, y, hh, rank) => { const o = best.get(p); if (!o || rank < o.rank) best.set(p, {x, y, h:hh, rank}); };
    for (const h of H){
      const area = h.w * h.h;
      if (h.ph){ put(h.o0, h.x + h.w/2, h.y, h.h, -1); continue; }
      const r = (h.leaf ? 0 : 1e9) + area;
      const seg = text.slice(h.o0, h.o1), n = seg.length, ltr = h.leaf && n > 1 && NUM.test(seg); // a number reads left to right, its edges too (Zaher 2026-12-16: selecting ٤ in ٢,٤ took ٢)
      // a very narrow glyph (١ in a numerator, ٫): its two caret places are set a little apart, so one digit can be clicked and chosen (Zaher 2026-12-20)
      const nar = h.leaf && n === 1 && h.w < st.pt * .45 ? (st.pt * .45 - h.w) / 2 : 0;
      put(h.o0, ltr ? h.x - nar : h.x + h.w + nar, h.y, h.h, r);   // right to left: the start of a piece is its right edge
      put(h.o1, ltr ? h.x + h.w + nar : h.x - nar, h.y, h.h, r + .5);
      if (!h.leaf) continue;
      if (isHint(seg)){ h.hint = true; continue; }
      if (n > 1 && NUM.test(seg)) for (let k = 1; k < n; k++) put(h.o0 + k, h.x + (h.xs && h.xs.length === n + 1 ? h.xs[k] : h.w * k / n), h.y, h.h, r); // numbers read left to right; each digit's real place (xs), a narrow ٠ or ٫ too
      else if (seg[0] === '\u2060') for (let k = 2; k < n; k++) put(h.o0 + k, h.x + h.w * (/[0-9٠-٩]/.test(seg[1]) ? (k - 1) / (n - 1) : 1 - (k - 1) / (n - 1)), h.y, h.h, r); // writing kept as writing by its invisible mark
      else if (n > 1 && WORD.test(seg)) for (let k = 1; k < n; k++) put(h.o0 + k, h.x + h.w * (1 - k / n), h.y, h.h, r);
      else { const m = /^(?:نص|رمز)\{([^{}]*)\}$/.exec(seg); // نص{…}: the caret walks through the words
        if (m){ const a = h.o0 + seg.indexOf('{') + 1, L = m[1].length;
          for (let k = 0; k <= L; k++) put(a + k, h.x + h.w * (1 - (L ? k / L : .5)), h.y, h.h, r - 1); } }
    }
    // an empty cell of a table / matrix has nothing drawn: its caret place is made from its row and column (Zaher 2026-12-20: «الخلية فارغة لا أستطيع أن أضع المؤشر فيها»)
    for (const g of H){ const m = !g.ph && GRC1.exec(text.slice(g.o0, g.o0 + 40)); if (!m) continue; const G0 = gridAt(text, g.o0 + m[0].length); if (!G0 || G0.s !== g.o0) continue;
      const cells = gridCells(text, G0), box = new Map();
      for (const x of cells){ let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const h of H) if (!h.ph && h.o0 >= x.a && h.o1 <= x.b && h.o1 > h.o0){ x0 = Math.min(x0, h.x); x1 = Math.max(x1, h.x + h.w); y0 = Math.min(y0, h.y); y1 = Math.max(y1, h.y + h.h); }
        if (x1 > x0) box.set(x, {x0, x1, y0, y1}); }
      for (const x of cells){ if (box.has(x)) continue; const col = cells.filter(y => y.c === x.c && box.has(y)).map(y => box.get(y)), row = cells.filter(y => y.r === x.r && box.has(y)).map(y => box.get(y));
        if (!col.length || !row.length) continue; const cx = col.reduce((t, b) => t + (b.x0 + b.x1) / 2, 0) / col.length, y0 = Math.min(...row.map(b => b.y0)), y1 = Math.max(...row.map(b => b.y1));
        put(x.a, cx, y0, y1 - y0, 1e12); } }
    const stops = [...best.keys()].sort((a, b) => a - b);
    S = {H, best, stops};
  }
  const caretAt = p => { if (!S) return null; const c = S.best.get(p); if (c) return c;
    { // a line with nothing on it yet (empty box, or just after Enter): the caret waits at its right end
      const v = text || '', ls = v.lastIndexOf('\n', p - 1) + 1, le = (v.indexOf('\n', p) + 1 || v.length + 1) - 1;
      if (!S.stops.some(s => s >= ls && s <= le)){ const sz = st.pt * 96 / 72, pad = sz * .3, gap = Math.max(0, sz * .35 + ((+st.lsp || 1) - 1) * sz * 1.2);
        let y = pad; for (const s of S.stops) if (s < ls){ const o = S.best.get(s); y = Math.max(y, o.y + o.h + gap); }
        return {x: (st.lastW || sz) - pad, y, h: sz, rank: 0}; } }
    let k = null; for (const s of S.stops){ if (k == null || Math.abs(s - p) < Math.abs(k - p)) k = s; } return k == null ? null : S.best.get(k); };
  const nearStop = p => { if (!S || !S.stops.length) return p; let k = S.stops[0]; for (const s of S.stops) if (Math.abs(s - p) < Math.abs(k - p)) k = s; return k; };

  // ---------- drawing ----------
  function draw(){
    dirty = false;
    const empty = !src.value.trim(); ph.hidden = !empty || !on;
    if (!st.lastW) return; // the picture is drawn in code mode too: one layout (Zaher 2026-12-14)
    const sz = st.pt * 96 / 72; zoom = Math.max(.5, Math.min(3.2, 16 / sz)); { const bw = box.clientWidth - 24; if (bw > 50 && st.lastW * zoom > bw) zoom = Math.max(zoom * .6, bw / st.lastW); } /* a long line is scaled to fit: the whole text shows (Zaher 2026-12-14) */ /* shown as size 12, whatever the size (Zaher 2026-12-14: «خلي الحجم ١٢ فقط»; was 30 / sz) */
    const W = st.lastW * zoom, Hh = st.lastH * zoom, dpr = window.devicePixelRatio || 1;
    const cw = Math.ceil(W * dpr), ch = Math.ceil(Hh * dpr);
    if (cv.width !== cw || cv.height !== ch){ cv.width = cw; cv.height = ch; }
    cv.style.width = W + 'px'; cv.style.height = Hh + 'px';
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cw, ch); g.setTransform(dpr * zoom, 0, 0, dpr * zoom, 0, 0);
    const focused = document.activeElement === src;
    { const h = (st.color || '#000').replace('#', ''), L = .299 * parseInt(h.slice(0, 2), 16) + .587 * parseInt(h.slice(2, 4), 16) + .114 * parseInt(h.slice(4, 6), 16);
      const sh = document.getElementById('sheet'); box.classList.toggle('dark', L > 200 || !!(sh && (sh.classList.contains('dark') || sh.classList.contains('dark2')))); } // dark background: as the preview had it // white writing: a dark box, as in the preview
    const a = src.selectionStart, b = src.selectionEnd;
    // selection: the biggest pieces fully inside it. It is painted OVER the picture with «multiply» (Zaher 2026-12-20: a table's cells are filled
    // white / grey, so a band drawn under the picture was hidden and a chosen cell looked unchosen); the writing stays dark, the paper turns blue
    const paintSel = () => { if (S && a !== b && text === src.value){ g.save(); g.globalCompositeOperation = 'multiply';
      const ins = S.H.filter(h => !h.ph && h.o0 >= a && h.o1 <= b && h.o1 > h.o0);
      const top = ins.filter(h => !ins.some(o => o !== h && o.o0 <= h.o0 && o.o1 >= h.o1 && (o.o1 - o.o0) > (h.o1 - h.o0)));
      g.fillStyle = focused ? '#c9dcf6' : '#e2e5ea';
      // one smooth band per line (Zaher 2026-12-16: selecting was patchy): from the first to the last caret stop of the selection on that line,
      // so parts of words and the spaces between them are covered too
      const bands = [];
      for (const p of S.stops){ if (p < a || p > b) continue; const c = S.best.get(p);
        const L = bands.find(q => c.y < q.y1 && c.y + c.h > q.y0);
        if (L){ L.x0 = Math.min(L.x0, c.x); L.x1 = Math.max(L.x1, c.x); L.y0 = Math.min(L.y0, c.y); L.y1 = Math.max(L.y1, c.y + c.h); }
        else bands.push({x0: c.x, x1: c.x, y0: c.y, y1: c.y + c.h}); }
      for (const h of top){ const L = bands.find(q => h.y < q.y1 && h.y + h.h > q.y0); if (L){ L.x0 = Math.min(L.x0, h.x); L.x1 = Math.max(L.x1, h.x + h.w); L.y0 = Math.min(L.y0, h.y); L.y1 = Math.max(L.y1, h.y + h.h); } else bands.push({x0: h.x, x1: h.x + h.w, y0: h.y, y1: h.y + h.h}); }
      let drawn = 0; for (const q of bands) if (q.x1 - q.x0 > .5){ g.fillRect(q.x0, q.y0, q.x1 - q.x0, q.y1 - q.y0); drawn++; }
      // a placeholder word (عدد، بسط…) chosen by a tool: the pieces drawn there
      if (!top.length && !drawn){ const ph2 = S.H.filter(h => h.o0 < b && h.o1 > a && h.leaf); for (const h of ph2) g.fillRect(h.x, h.y, h.w, h.h); }
      g.restore(); } };
    g.drawImage(pv, 0, 0, st.lastW, st.lastH);
    paintSel();
    if (cellSel && S && text === src.value) drawCells(g); // over the picture: a table's cells are filled
    if (S && focused && a === b && text === src.value && (Date.now() - blinkT) % 1060 < 600){
      const c = caretAt(a);
      if (c){ g.fillStyle = '#1f71de'; const t = 1.6 / zoom; g.fillRect(c.x - t/2, c.y - 1/zoom, t, c.h + 2/zoom); const kv = a + ':' + zoom + ':' + src.value; if (kv !== kvKey){ kvKey = kv; keepInView(c); } } // only when the caret moves or the text changes: the mouse wheel scrolls freely (Zaher 2026-12-16)
    }
    if (S && B){ const h = S.H.find(h => h.o0 === B.s && !h.ph && h.o1 > h.o0 + 3); if (h){ g.save(); g.strokeStyle = '#1f71de'; g.lineWidth = 1.4 / zoom; g.setLineDash([4 / zoom, 3 / zoom]); g.strokeRect(h.x - 2/zoom, h.y - 2/zoom, h.w + 4/zoom, h.h + 4/zoom); g.restore(); } }
    // the structure the caret is in: a light frame, so it is clear where typing goes
    if (S && focused && text === src.value){
      const inner = S.H.filter(h => !h.leaf && h.o0 < a && h.o1 > b).sort((x, y) => (x.o1 - x.o0) - (y.o1 - y.o0))[0];
      if (inner){ g.save(); g.strokeStyle = 'rgba(31,113,222,.35)'; g.lineWidth = 1 / zoom; g.setLineDash([3 / zoom, 2 / zoom]); g.strokeRect(inner.x, inner.y, inner.w, inner.h); g.restore(); }
    }
  }
  let kvKey = '';
  function keepInView(c){ const x = c.x * zoom, y = c.y * zoom;
    if (x < box.scrollLeft + 8) box.scrollLeft = x - 24; else if (x > box.scrollLeft + box.clientWidth - 8) box.scrollLeft = x - box.clientWidth + 24;
    if (y < box.scrollTop) box.scrollTop = y - 8; else if (y + c.h * zoom > box.scrollTop + box.clientHeight) box.scrollTop = y + c.h * zoom - box.clientHeight + 8; }

  // a new picture in the preview: take its hit list
  let lastVal = null;
  function sync(){ if (st.hits !== hits){ hits = st.hits; text = src.value; analyze(); dirty = true; } }
  function tick(){
    if (src.previousElementSibling !== box) src.before(box); // the add-in moves the writing box
    sync();
    blockTick();
    draw();
    requestAnimationFrame(tick);
  }
  let typT = 0; // while typing, an unfinished part (كسر بلا مقام…) is not an error yet: the message waits for a pause
  src.addEventListener('input', () => { document.body.classList.add('vis-typing'); clearTimeout(typT); typT = setTimeout(() => document.body.classList.remove('vis-typing'), 2500);
    lastVal = src.value; blinkT = Date.now(); if (window.__aeqIn) try { window.__aeqIn.update(); } catch(e){} sync(); });
  document.addEventListener('selectionchange', () => { blinkT = Date.now(); dirty = true; });

  // ---------- mouse ----------
  function posAt(e){
    if (!S || !S.stops.length) return src.value.length;
    const r = cv.getBoundingClientRect(), kz = r.width ? cv.offsetWidth / r.width : 1, px = (e.clientX - r.left) * kz / zoom, py = (e.clientY - r.top) * kz / zoom; /* kz: the page may be scaled (fixed layout) */
    // the smallest piece under the pointer decides the line; then the closest caret stop
    let bestP = null, bd = Infinity;
    // inside a table, matrix or system the pointer is in one of its cells: the structure's own outer edges (before / after it) are not candidates
    // (Zaher 2026-12-20: a click near a cell's edge put the caret before the whole table, so its writing could not be chosen)
    const edge = new Set(); for (const h of S.H) if (!h.ph && h.o1 > h.o0 && px > h.x + 2 && px < h.x + h.w - 2 && py > h.y + 2 && py < h.y + h.h - 2 && GRC1.test(src.value.slice(h.o0, h.o0 + 24))){ edge.add(h.o0); edge.add(h.o1); }
    for (const p of S.stops){ if (edge.has(p)) continue; const c = S.best.get(p); const cy = py < c.y ? c.y - py : py > c.y + c.h ? py - c.y - c.h : 0;
      const d = Math.abs(c.x - px) + cy * 3; if (d < bd){ bd = d; bestP = p; } }
    return bestP;
  }
  let dragA = null, lastDn = {t: 0, x: 0, y: 0, dbl: false};
  box.addEventListener('mousedown', e => {
    if (e.button !== 0) return; e.preventDefault(); src.focus({preventScroll:true});
    if (S){ const r = cv.getBoundingClientRect(), kz = r.width ? cv.offsetWidth / r.width : 1, px = (e.clientX - r.left) * kz / zoom, py = (e.clientY - r.top) * kz / zoom; /* kz: the page may be scaled (fixed layout) */
      const under = S.H.filter(h => !h.ph && px >= h.x && px <= h.x + h.w && py >= h.y && py <= h.y + h.h).sort((x, y) => (x.o1 - x.o0) - (y.o1 - y.o0));
      for (const h of under){ const blk = blockAtStart(src.value, h.o0); if (blk){ const n = linesOf(src.value.slice(blk.b0, blk.b1)).length;
          const row = VERT.test(blk.cmd) ? Math.floor((py - h.y) / h.h * n) : 0; src.setSelectionRange(blk.b0 + 1, blk.b0 + 1); openBlock(blk, row, true); return; } } }
    const p = posAt(e);
    // double click: counted here too (Zaher 2026-12-20: in the Office pane on Mac e.detail did not always reach 2), by time and place
    const now = Date.now(), dbl = e.detail === 2 || (now - lastDn.t < 500 && Math.abs(e.clientX - lastDn.x) < 6 && Math.abs(e.clientY - lastDn.y) < 6 && !lastDn.dbl);
    lastDn = {t: now, x: e.clientX, y: e.clientY, dbl};
    if (dbl){ selectPiece(p); dirty = true; return; }
    if (e.shiftKey){ const a0 = src.selectionDirection === 'backward' ? src.selectionEnd : src.selectionStart; if (cellsSpan(a0, p)) return; src.setSelectionRange(Math.min(src.selectionStart, p), Math.max(src.selectionEnd, p)); }
    else { cellSel = null; src.setSelectionRange(p, p); dragA = p; const h = S && S.H.find(h => h.hint && p >= h.o0 && p <= h.o1); if (h){ src.setSelectionRange(h.o0, h.o1); dragA = null; } }
    dirty = true; blinkT = Date.now();
  });
  window.addEventListener('mousemove', e => { if (dragA == null) return; const p = posAt(e); if (cellsSpan(dragA, p)) return; src.setSelectionRange(Math.min(dragA, p), Math.max(dragA, p), p < dragA ? 'backward' : 'forward'); });
  window.addEventListener('mouseup', () => { dragA = null; });
  function selectPiece(p){ // double click: the smallest structure around the caret, or the piece itself
    if (!S) return;
    { // inside a table / matrix / ترتيب cell: the whole cell's writing (Zaher 2026-12-20: «ضغطة مزدوجة في الخلية تحدد كل شيء»), without its محاذاة{}/مقاس{} prefix
      const c = cellRange(src.value, p); if (c){ src.setSelectionRange(c[0], c[1]); cellSel = null; return; } }
    { // inside words (نص{…}): the word under the pointer (Zaher 2026-12-16)
      const v = src.value, m = /(?:نص|رمز)\{[^{}]*$/.exec(v.slice(0, p)), e = v.indexOf('}', p);
      if (m && e >= 0 && !/[{]/.test(v.slice(p, e))){ const s0 = m.index + m[0].indexOf('{') + 1; let i = p, j = p;
        while (i > s0 && !/\s/.test(v[i - 1])) i--; while (j < e && !/\s/.test(v[j])) j++;
        if (j > i){ src.setSelectionRange(i, j); return; } } } const h = S.H.filter(h => !h.ph && h.o0 <= p && h.o1 >= p && h.o1 > h.o0).sort((x, y) => (x.o1 - x.o0) - (y.o1 - y.o0))[0];
    if (h) src.setSelectionRange(h.o0, h.o1); }

  // ---------- keyboard ----------
  function move(p, dir){ // dir +1 = forward in the writing (visually left), -1 = back
    if (!S || !S.stops.length) return p;
    if (dir > 0){ for (const s of S.stops) if (s > p) return s; return p; }
    for (let i = S.stops.length - 1; i >= 0; i--) if (S.stops[i] < p) return S.stops[i]; return p; }
  function vmove(p, dir){ // up / down: the closest stop on the next line of pieces
    const c = caretAt(p); if (!c) return p; const cy = c.y + c.h / 2; let best = null, bd = Infinity;
    for (const s of S.stops){ const o = S.best.get(s), oy = o.y + o.h / 2;
      if (o.rank >= 1e9 || (dir < 0 ? oy >= cy - c.h * .3 : oy <= cy + c.h * .3)) continue; // only stops inside pieces, not the edges of whole structures
      const d = Math.abs(oy - cy) * 2 + Math.abs(o.x - c.x); if (d < bd){ bd = d; best = s; } }
    return best == null ? p : best; }
  function hintSel(p, dir){ // a grey placeholder word (بسط، مقام، عدد…) next to the caret is chosen whole, so typing replaces it
    if (!S) return; const h = S.H.find(h => h.hint && (dir > 0 ? h.o0 === p : h.o1 === p)) || S.H.find(h => h.hint && (h.o0 === p || h.o1 === p));
    if (h) src.setSelectionRange(h.o0, h.o1); }
  // a chosen range never cuts a {…} group in half (Zaher 2026-12-20: dragging over «(١٠٠ + ١)^٢» ended before the last } and Delete left a broken equation, so nothing seemed deleted)
  function balRange(v, a, b){
    for (let n = 0; n < 40; n++){ let na = a, nb = b; const st = []; let lo = 0;
      for (let i = a; i < b; i++){ if (v[i] === '{') st.push(i); else if (v[i] === '}'){ if (st.length) st.pop(); else lo++; } }
      if (lo){ let d = lo, i = a - 1; for (; i >= 0; i--){ if (v[i] === '}') d++; else if (v[i] === '{' && --d === 0) break; } if (i >= 0) na = i; }
      if (st.length){ let d = st.length, i = b; for (; i < v.length; i++){ if (v[i] === '{') d++; else if (v[i] === '}' && --d === 0) break; } if (i < v.length) nb = i + 1; }
      if (na < a){ // the group's owner goes with it: ^ _ , earlier arguments {…}{…} and the command's name
        for (;;){ if (/[_^]/.test(v[na - 1] || '')) na--; else if (v[na - 1] === '}' && v[na] === '{'){ let d = 0, i = na - 1; for (; i >= 0; i--){ if (v[i] === '}') d++; else if (v[i] === '{' && --d === 0) break; } if (i < 0) break; na = i; } else break; }
        const m = /[\u0621-\u064Aa-zA-Z.]+$/.exec(v.slice(Math.max(0, na - 30), na)); if (m && v[na] === '{') na -= m[0].length; }
      while (nb > b && v[nb] === '{' && v[nb - 1] === '}'){ let d = 0, i = nb; for (; i < v.length; i++){ if (v[i] === '{') d++; else if (v[i] === '}' && --d === 0) break; } if (i >= v.length) break; nb = i + 1; } // later arguments
      if (na === a && nb === b) return [a, b]; a = na; b = nb; }
    return [a, b]; }
  src.addEventListener('keydown', e => { if (!on || e.isComposing || e.altKey) return; const a = src.selectionStart, b = src.selectionEnd; if (a === b) return;
    const k = e.key, mod = e.metaKey || e.ctrlKey; if (!(k === 'Backspace' || k === 'Delete' || (!mod && k.length === 1) || (mod && /^[xc]$/i.test(k)))) return;
    const [na, nb] = balRange(src.value, a, b); if (na !== a || nb !== b) src.setSelectionRange(na, nb, src.selectionDirection); });
  const SYN = /[{}\[\]()|^_]/;
  src.addEventListener('keydown', e => {
    if (!on || e.isComposing || e.metaKey || e.ctrlKey) return;
    sync(); if (text !== src.value || !S) return; // the picture is behind the writing: let the box do it
    const a = src.selectionStart, b = src.selectionEnd, v = src.value, k = e.key;
    const sel = e.shiftKey, focusP = src.selectionDirection === 'backward' ? a : b, anchor = src.selectionDirection === 'backward' ? b : a;
    const go = p => { e.preventDefault(); e.stopImmediatePropagation(); blinkT = Date.now();
      if (sel){ src.setSelectionRange(Math.min(anchor, p), Math.max(anchor, p), p < anchor ? 'backward' : 'forward'); } else { src.setSelectionRange(p, p); hintSel(p, k === 'ArrowLeft' || k === 'ArrowDown' || k === 'End' ? 1 : -1); } dirty = true; };
    if (k === '/' && !e.altKey){ // a fraction at once: what is just before the caret becomes the numerator
      e.preventDefault(); e.stopImmediatePropagation();
      let o0 = a; if (a === b){ const h = S.H.filter(h => !h.ph && h.o1 === a && h.o1 > h.o0 && !/\s/.test(v.slice(h.o0, h.o1))).sort((x, y) => (y.o1 - y.o0) - (x.o1 - x.o0))[0];
        if (h && !/[=+−\-×÷<>≤≥،,]/.test(v.slice(h.o0, h.o1))){ o0 = h.o0; // a number or letters glued to it (٢س) go up together
          for (;;){ const p = S.H.find(x => !x.ph && x.leaf && x.o1 === o0 && x.o1 > x.o0 && /^[0-9٠-٩\u0621-\u064A]+$/.test(v.slice(x.o0, x.o1))); if (!p) break; o0 = p.o0; } } }
      const num = v.slice(o0, b), t = 'كسر{' + num + '}{}';
      src.setRangeText(t, o0, b, 'end'); const c = num ? o0 + t.length - 1 : o0 + 4; src.setSelectionRange(c, c);
      src.dispatchEvent(new Event('input', {bubbles:true})); dirty = true; return; }
    if (k === 'ArrowLeft' || k === 'ArrowRight'){ const fwd = k === 'ArrowLeft' ? 1 : -1; // right to left
      if (!sel && a !== b) return go(fwd > 0 ? b : a);
      const p0 = sel ? focusP : a; let q = move(p0, fwd);
      if (fwd > 0 && v[p0] === '}' && (q === p0 || q > p0 + 1)){ // ← at the end of a subscript / power leaves it, like Tab (Zaher 2026-12-14)
        let d = 0, o = p0; for (; o >= 0; o--){ if (v[o] === '}') d++; else if (v[o] === '{' && --d === 0) break; }
        if (o > 0 && /[_^]/.test(v[o - 1])) q = p0 + 1; }
      return go(q); }
    if (k === 'ArrowUp' || k === 'ArrowDown'){ const p = vmove(sel ? focusP : a, k === 'ArrowUp' ? -1 : 1); if (p !== (sel ? focusP : a)) return go(p); return; }
    if (k === 'Home' || k === 'End'){ const ls = v.lastIndexOf('\n', a - 1) + 1, le = (v.indexOf('\n', a) + 1 || v.length + 1) - 1;
      const inLine = S.stops.filter(s => s >= ls && s <= le); if (inLine.length) return go(k === 'Home' ? inLine[0] : inLine[inLine.length - 1]); return; }
    if ((k === 'Backspace' || k === 'Delete') && a === b){
      const back = k === 'Backspace';
      if (cellEdge(v, a, back)){ e.preventDefault(); e.stopImmediatePropagation(); return; } // at the start (end) of a table / matrix cell: nothing, as in PowerPoint (Zaher 2026-12-20: it deleted the whole table)
      const ch = back ? v[a - 1] : v[a];
      // a plain bracket ( [ ) ] (Zaher 2026-12-20): an empty pair loses its closing bracket first (a lone opening one can stay), then each bracket goes alone
      if (/[(\[)\]]/.test(ch || '') && !(back && /[_^]/.test(v[a - 2] || ''))){ e.preventDefault(); e.stopImmediatePropagation();
        const pair = back && ((ch === '(' && v[a] === ')') || (ch === '[' && v[a] === ']'));
        if (pair){ src.setRangeText('', a, a + 1, 'start'); src.setSelectionRange(a, a); }
        else if (back){ src.setRangeText('', a - 1, a, 'start'); src.setSelectionRange(a - 1, a - 1); }
        else { src.setRangeText('', a, a + 1, 'start'); src.setSelectionRange(a, a); }
        src.dispatchEvent(new Event('input', {bubbles: true})); dirty = true; return; }
      // the piece just behind (or ahead of) the caret is a whole structure: select it first, the next press deletes it
      const H = S.H.filter(h => !h.ph && h.o1 > h.o0 && (back ? h.o1 === a : h.o0 === a)).sort((x, y) => (y.o1 - y.o0) - (x.o1 - x.o0));
      const big = H[0];
      if (big && !big.leaf){ e.preventDefault(); e.stopImmediatePropagation(); src.setSelectionRange(big.o0, big.o1); dirty = true; return; }
      if (big && big.leaf && (big.o1 - big.o0) > 1 && SYN.test(ch || '')){ e.preventDefault(); e.stopImmediatePropagation(); src.setSelectionRange(big.o0, big.o1); dirty = true; return; }
      // at the edge of a box (just after { or before }): select the structure around it
      if (ch === undefined) return;
      if ((back && /[{\[|(]/.test(ch)) || (!back && /[}\])|]/.test(ch)) || (!S.best.has(back ? a - 1 : a + 1) && SYN.test(ch))){
        const around = S.H.filter(h => !h.ph && h.o0 < a && h.o1 > a && !h.leaf).sort((x, y) => (x.o1 - x.o0) - (y.o1 - y.o0))[0];
        e.preventDefault(); e.stopImmediatePropagation();
        if (around){ const empty = !S.H.some(h => !h.ph && h.leaf && h.o0 >= around.o0 && h.o1 <= around.o1 && h !== around);
          if (empty){ src.setRangeText('', around.o0, around.o1, 'end'); src.dispatchEvent(new Event('input', {bubbles:true})); } // an empty structure goes at once
          else src.setSelectionRange(around.o0, around.o1); }
        dirty = true; return; }
    }
  }, true);
  src.addEventListener('focus', () => { dirty = true; }); src.addEventListener('blur', () => { dirty = true; });


  // ---------- blocks written line by line (vertical sums, long division, factor trees, Venn, arrow diagrams…) ----------
  // Their inside is not a row of pieces, so they get a small line editor under the picture: one box per line, the picture updates as you type.
  const BLK = /(عمودي|[جط][مر][عح]\.ر[أا]سي|ضرب\.ر[أا]سي|قسمة|تحليل\.ر[أا]سي|تحليل\.شجرة|شجرة\.احتمالات|فن(?:\.ثلاثي)?|مخطط\.سهمي(?:\.[ء-ي.]+)?|شبكة(?:\.[ء-ي.]+)?|تمثيل\.بياني(?:\.[ء-ي.]+)?|خط\.أعداد(?:\.[ء-ي.]+)?|رسم(?:\.[ء-ي.]+)?|مدرج\.تكراري|مضلع\.تكراري|منحنى\.متجمع|منحنى\.طبيعي|خط\.منكسر|أعمدة|انتشار|صندوق|قطاعات|دوارة|قائمة\.مرتبة|بطاقات\.جبر|ضرب\.تبادلي)\{/g;
  const BNAME = [[/^(عمودي|[جط][مر][عح]\.ر)/, 'جمع وطرح رأسي'], [/^ضرب\.ر/, 'ضرب رأسي'], [/^قسمة/, 'قسمة مطولة'], [/^تحليل\.ر/, 'تحليل بالأعمدة'], [/^تحليل\.شجرة/, 'تحليل بالشجرة'],
    [/^شجرة/, 'شجرة احتمالات'], [/^فن/, 'مخطط فن'], [/^مخطط/, 'مخطط سهمي'], [/^شبكة/, 'شبكة وعلاقة'], [/^تمثيل/, 'تمثيل بياني'], [/^مدرج/, 'مدرج تكراري'], [/^مضلع/, 'مضلع تكراري'], [/^منحنى\.متجمع/, 'منحنى متجمع'], [/^منحنى\.طبيعي/, 'منحنى طبيعي'], [/^خط\.منكسر/, 'خط منكسر'], [/^أعمدة/, 'أعمدة'], [/^انتشار/, 'انتشار'], [/^صندوق/, 'صندوق بعارضتين'], [/^قطاعات/, 'قطاعات دائرية'], [/^دوارة/, 'قرص دوّار'], [/^قائمة/, 'قيم مرتبة (الترتيب : الاسم)'], [/^بطاقات/, 'بطاقات الجبر'], [/^ضرب\.تبادلي/, 'ضرب تبادلي'], [/^خط/, 'خط أعداد'], [/^رسم/, 'رسم']];
  const VERT = /^(عمودي|[جط][مر][عح]\.ر|ضرب\.ر|قسمة|تحليل\.ر)/; // drawn top to bottom in the order of the lines
  function findBlock(v, p){ BLK.lastIndex = 0; let m, out = null;
    while ((m = BLK.exec(v))){ if (/[ء-ي.]/.test(v[m.index - 1] || '')) continue;
      const o = m.index + m[0].length - 1; let d = 0, k = o; for (; k < v.length; k++){ if (v[k] === '{') d++; else if (v[k] === '}' && --d === 0) break; }
      if (k >= v.length) continue; if (m[1] === 'قسمة' && v[k + 1] === '{') continue; // the old قسمة{…}{…} form is written in its boxes
      if (p == null ? false : (p > o && p <= k)) out = {cmd: m[1], s: m.index, b0: o + 1, b1: k};
      if (p === -1) out = out; }
    return out; }
  function blockAtStart(v, s){ BLK.lastIndex = s; const m = BLK.exec(v); if (!m || m.index !== s) return null; return findBlock(v, m.index + m[0].length); }
  const bp = document.createElement('div'); bp.id = 'visBlk'; bp.dir = 'rtl'; bp.hidden = true;
  bp.innerHTML = '<div class="vbh"><b></b><span class="vbtip">⏎ سطر جديد · ↑↓ بين الأسطر · Tab الكلمة الرمادية التالية</span><button type="button" class="vbx" title="تم ✓ (Esc)">✓</button></div><div class="vbopts" hidden></div><div class="vbrows"></div><div class="vbsets" hidden><button type="button" data-vs="+" title="＋ مجموعة (حتى ثلاث)">＋ مجموعة</button><button type="button" data-vs="-" title="− آخر مجموعة">− مجموعة</button><button type="button" data-vs="sol" title="＋ تظليل على الخط">＋ تظليل</button><button type="button" data-vs="pt" title="＋ نقطة على الخط والقيمة فوقها (٣/٤ كسر، أو س : ١٫٥ حرف فوقها)">＋ نقطة</button><button type="button" data-vs="dv" title="＋ تقسيم: علامات صغيرة بين الأعداد">＋ تقسيم</button></div>';
  const rowsEl = bp.querySelector('.vbrows'), optEl = bp.querySelector('.vbopts'); let B = null; // the open block
  // on/off lines of the drawings are check boxes, not typed lines (Zaher 2026-12-14)
  const OPTS = [[/^مخطط\.سهمي/, ['عكس الأسهم']], [/^خط\.أعداد/, ['أرقام', 'علامات']], [/^(شبكة|تمثيل\.بياني)/, ['شبكة', 'أرقام']],
    [/^مدرج/, ['مضلع', 'منحنى', 'أرقام', 'شبكة']], [/^مضلع/, ['أرقام', 'شبكة']], [/^منحنى\.متجمع/, ['صاعد', 'نازل', 'وسيط', 'منحنى', 'شبكة']], [/^منحنى\.طبيعي/, ['نسب']],
    [/^أعمدة/, ['أرقام', 'شبكة']], [/^خط\.منكسر/, ['أرقام', 'منحنى', 'شبكة']], [/^انتشار/, ['خط', 'شبكة']], [/^صندوق/, ['أرقام', 'لونان']], [/^قطاعات/, ['أرقام', 'بلا ألوان']]];
  const optKey = w => w.replace(/\s+/g, '').replace(/[أإآ]/g, 'ا').replace(/^ال/, '');
  const optsOf = cmd => (OPTS.find(([r]) => r.test(cmd)) || [0, []])[1];
  const hintRe = () => window.__aeqIn ? new RegExp('(' + [...window.__aeqIn.HINTW].sort((a, b) => b.length - a.length).map(w => w.replace(/\./g, '\\.')).join('|') + ')', 'g') : /$^/g;
  function linesOf(body){ const t = body.replace(/^\s*\n|\n\s*$/g, ''); return (t.includes('\n') ? t.split('\n') : t.split(/[;؛]/)).map(x => x.trim()); }
  const GR = window.__aeqGrid; let lastGIn = null;
  if (GR){ GR.el.addEventListener('focusin', e => { if (e.target.matches('input')) lastGIn = e.target; });
    GR.el.addEventListener('focusout', () => setTimeout(() => { if (B && B.grid && !GR.el.contains(document.activeElement) && document.activeElement !== src) closeBlock(false); }, 0)); }
  function writeBody(body){ if (!B) return; const blk = blockAtStart(src.value, B.s); if (!blk){ closeBlock(false); return; }
    const f = document.activeElement, a = f && f.selectionStart, b = f && f.selectionEnd;
    if (typeof body === 'object'){ src.setRangeText(body.cmd + '{' + body.body + '}', blk.s, blk.b1 + 1, 'preserve'); const b0 = blk.s + body.cmd.length + 1; src.setSelectionRange(b0, b0); B.cmd = body.cmd; } // the graph editor may change the command (ربع أول)
    else { src.setRangeText(body, blk.b0, blk.b1, 'preserve'); src.setSelectionRange(blk.b0 + 1, blk.b0 + 1); }
    src.dispatchEvent(new Event('input', {bubbles: true}));
    if (f && f !== document.activeElement && f.isConnected){ f.focus(); try { f.setSelectionRange(a, b); } catch(e){} } }
  function openBlock(blk, row, focus){
    const gk = GR && GR.kindOf(blk.cmd, src.value.slice(blk.b0, blk.b1));
    if (gk){ B = {s: blk.s, cmd: blk.cmd, grid: true}; bp.hidden = true; dirty = true; lastGIn = null;
      GR.open(gk, src.value.slice(blk.b0, blk.b1), row, writeBody, () => closeBlock(true), blk.cmd); return; }
    B = {s: blk.s, cmd: blk.cmd}; const v = src.value, lines = linesOf(v.slice(blk.b0, blk.b1));
    bp.querySelector('b').textContent = (BNAME.find(([r]) => r.test(blk.cmd)) || [0, blk.cmd])[1];
    const opts = optsOf(blk.cmd), on0 = new Set(); optEl.innerHTML = ''; optEl.hidden = !opts.length;
    const rest = lines.filter(l => { const o = opts.find(w => optKey(w) === optKey(l)); if (o){ on0.add(o); return false; } return true; });
    for (const w of opts){ const lb = document.createElement('label'); const c = document.createElement('input'); c.type = 'checkbox'; c.className = 'vbo'; c.value = w; c.checked = on0.has(w);
      lb.append(c, ' ' + w); optEl.append(lb); }
    if (/^صندوق/.test(blk.cmd)){ // the number line's smallest and largest value and its step (Zaher 2026-12-20): one line «محور : من ، إلى ، كل»
      const k = rest.findIndex(l => /^\s*محور\s*:/.test(l)), ax = k < 0 ? [] : rest.splice(k, 1)[0].replace(/^\s*محور\s*:/, '').split(/[،,]/).map(x => x.trim());
      const t = rest.findIndex(l => /^\s*تدريج\s*(س\s*)?:/.test(l)); if (t >= 0 && !ax[2]) ax[2] = rest.splice(t, 1)[0].replace(/^[^:]*:/, '').trim();
      const w = document.createElement('span'); w.className = 'vbax'; w.append('خط الأعداد: ');
      [['من', 0], ['إلى', 1], ['كل', 2]].forEach(([nm, i]) => { const f = document.createElement('input'); f.type = 'text'; f.dir = 'rtl'; f.className = 'vbaxi'; f.dataset.ax = i; f.value = ax[i] || ''; f.placeholder = 'تلقائي'; f.title = nm === 'كل' ? 'التدريج: ١ أو ٢ أو ٣ …' : (nm === 'من' ? 'أصغر قيمة' : 'أكبر قيمة'); w.append(nm + ' ', f, ' '); });
      const ni = rest.findIndex(l => /^\s*أرقام\s+(رأسية|راسية|أفقية|افقية)\s*$/.test(l)), nv = ni < 0 ? '' : (/ر[أا]سية/.test(rest.splice(ni, 1)[0]) ? 'v' : 'h');
      const sel = document.createElement('select'); sel.className = 'vbnr'; sel.title = 'أرقام الصندوق: أفقية أو رأسية';
      [['', 'تلقائي'], ['h', 'أفقية'], ['v', 'رأسية']].forEach(([v, t]) => { const o = document.createElement('option'); o.value = v; o.textContent = t; sel.append(o); }); sel.value = nv;
      w.append(' الأرقام ', sel);
      optEl.append(w); }
    if (/^دوارة/.test(blk.cmd)){ // the pointer's angle 0–360 (Zaher 2026-12-20): one line «زاوية المؤشر : n», 0 = up, clockwise
      const k = rest.findIndex(l => /^\s*زاوية\s*(ال)?مؤشر\s*:/.test(l)), av = k < 0 ? '' : rest.splice(k, 1)[0].replace(/^[^:]*:/, '').replace(/°/g, '').trim();
      const w = document.createElement('span'); w.className = 'vbax'; w.append('زاوية المؤشر: ');
      const r = document.createElement('input'); r.type = 'range'; r.style.setProperty('direction', 'ltr', 'important'); r.min = 0; r.max = 360; r.step = 5; r.className = 'vbang'; r.title = '٠ = للأعلى، ثم مع عقارب الساعة';
      const f = document.createElement('input'); f.type = 'text'; f.dir = 'rtl'; f.className = 'vbaxi vbangn'; f.placeholder = 'تلقائي'; f.value = av; f.title = 'الزاوية بالدرجات ٠–٣٦٠';
      const toW = x => String(x).replace(/[0-9]/g, d => '٠١٢٣٤٥٦٧٨٩'[d]), toN = x => +String(x).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/٫/g, '.');
      r.value = av === '' ? 36 : (toN(av) || 0); r.oninput = () => { f.value = toW(r.value); writeBack(); };
      f.addEventListener('input', () => { const v = toN(f.value); if (f.value.trim() && !isNaN(v)) r.value = v; });
      w.append(r, ' ', f, '°'); optEl.append(w); optEl.hidden = false; }
    venn = /^فن/.test(blk.cmd); vsBox.hidden = true; const nl = /^خط\.أعداد/.test(blk.cmd), vs = bp.querySelector('.vbsets'); vs.hidden = !venn && !nl;
    vs.querySelectorAll('[data-vs="+"],[data-vs="-"]').forEach(x => x.hidden = !venn); vs.querySelectorAll('[data-vs="sol"],[data-vs="pt"],[data-vs="dv"]').forEach(x => x.hidden = !nl); /* one number-line tool: ＋ حل adds a solution line */ rowsEl.innerHTML = ''; const rest2 = venn ? vennOpen(rest) : rest; rest2.forEach(l => addRow(l)); if (!rest2.length) addRow(''); if (venn) vennUI();
    bp.hidden = false; dirty = true;
    if (focus){ const ins = rowsEl.querySelectorAll('input.vm'); const i = ins[Math.max(0, Math.min(row || 0, ins.length - 1))]; i.focus(); pickHint(i, 0, 1) || i.setSelectionRange(i.value.length, i.value.length); } }
  let venn = false; // فن: every set written as the students write it, ش = { … }
  const SETLINE = /^\s*([\u0621-\u064A]{1,3}'?)\s*[:=]\s*\{?\s*(.*?)\s*\}?\s*$/, NOTSET = /^(ظلل|مقلوب|التظليل)$/;
  function addRow(val, after, asSet){ const mk = () => { const i = document.createElement('input'); i.type = 'text'; i.dir = 'rtl'; i.spellcheck = false; i.autocomplete = 'off'; return i; };
    const i = mk(); i.className = 'vm'; let node = i; const m = venn && SETLINE.exec(val);
    if (venn && (asSet || (m && !NOTSET.test(m[1])))){ node = document.createElement('div'); node.className = 'vbset';
      const nm = mk(); nm.className = 'nm'; nm.value = m ? m[1] : ''; nm.title = 'اسم المجموعة'; i.value = m ? m[2] : '';
      const a = document.createElement('span'); a.textContent = '= {'; const b = document.createElement('span'); b.textContent = '}';
      node.append(nm, a, i, b); } else i.value = val;
    const at = after && (after.closest('.vbset') || after); if (at) at.after(node); else rowsEl.append(node); return i; }
  const lineOf = i => { const w = i.closest('.vbset'); return w ? (w.querySelector('.nm').value.trim() + ' : ' + i.value) : i.value; };
  function closeBlock(toSrc){ if (!B) return; const blk = blockAtStart(src.value, B.s); B = null; bp.hidden = true; dirty = true; if (GR) GR.close();
    if (toSrc){ src.focus(); if (blk){ src.setSelectionRange(blk.b1 + 1, blk.b1 + 1); } } }
  function writeBack(){ if (!B) return; const blk = blockAtStart(src.value, B.s); if (!blk){ closeBlock(false); return; }
    const body = '\n' + [...rowsEl.querySelectorAll('input.vm')].map(lineOf).concat([...optEl.querySelectorAll('input.vbo:checked')].map(c => c.value)).concat(axLine()).concat(venn ? vennShadeLine() : []).join('\n') + '\n';
    src.setRangeText(body, blk.b0, blk.b1, 'preserve'); src.setSelectionRange(blk.b0 + 1, blk.b0 + 1);
    const f = document.activeElement, a = f && f.selectionStart, b = f && f.selectionEnd;
    src.dispatchEvent(new Event('input', {bubbles: true}));
    if (f && f !== document.activeElement && (rowsEl.contains(f) || optEl.contains(f))){ f.focus(); f.setSelectionRange(a, b); } }
  function pickHint(i, from, dir){ const re = hintRe(); let m, all = []; while ((m = re.exec(i.value))) all.push([m.index, m.index + m[0].length]);
    const h = dir > 0 ? all.find(r => r[0] >= from) : all.reverse().find(r => r[1] <= from); if (!h) return false; i.setSelectionRange(h[0], h[1]); return true; }

  // فن (Zaher 2026-12-14): any part of the drawing can be shaded (one ظلل line: the chosen parts, one colour)
  const VSH = {keys: new Set(), color: 'أزرق', lay: ''}, VCOL = [['أزرق', '#1f71de'], ['أحمر', '#e0322b'], ['أخضر', '#1f9d55'], ['برتقالي', '#f08a24'], ['رمادي', '#8a94a3']];
  const vsBox = document.createElement('div'); vsBox.className = 'vbshade'; vsBox.hidden = true; bp.querySelector('.vbsets').after(vsBox);
  const vNames = () => [...rowsEl.querySelectorAll('.vbset .nm')].map(x => x.value.trim()).filter(x => x && x !== 'ش');
  const vHasU = () => [...rowsEl.querySelectorAll('.vbset .nm')].some(x => x.value.trim() === 'ش');
  const vKeys = n => { const k = []; for (let m = 1; m < (1 << n); m++){ let s = ''; for (let i = 0; i < n; i++) if (m & (1 << i)) s += i; k.push(s); } return (n === 2 ? ['0', '01', '1'] : k.sort((a, b) => a.length - b.length || a.localeCompare(b))).concat(['out']); }; // two sets: in the drawing's order, right to left
  const vExpr = (k, N) => { if (k === 'out') return '(' + N.join(' ∪ ') + ")'"; const inn = N.filter((_, i) => k.includes(String(i))), out = N.filter((_, i) => !k.includes(String(i)));
    return inn.join(' ∩ ') + (out.length ? ' − (' + out.join(' ∪ ') + ')' : ''); };
  const vLabel = (k, N) => k === 'out' ? 'خارجها' : N.length === 1 ? N[0] : k.length === N.length && N.length > 1 ? N.join(' ∩ ') : k.length === 1 ? N[+k] + ' فقط' : k.split('').map(i => N[+i]).join(' ∩ ') + ' فقط';
  const vSplit = t => { const out = []; let d = 0, cur = ''; for (const ch of t){ if (ch === '(') d++; if (ch === ')') d--; if (ch === '∪' && !d){ out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out; }; // ∪ at the top level only
  function vennOpen(lines){ VSH.keys = new Set(); VSH.color = 'أزرق'; VSH.lay = ''; VSH.mix = 0; VSH.size = 100; VSH.oval = 80; VSH.bold = false; VSH.uhide = false;
    lines = lines.filter(l => { const t = l.replace(/\s+/g, ''); if (/^منفصل(ة|تان|ان)?$/.test(t)){ VSH.lay = 'apart'; return false; } const mx = /^توزيع[:=]([0-9٠-٩]+)$/.exec(t); if (mx){ VSH.mix = +mx[1].replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)) || 0; return false; } if (t === 'أسماءعريضة'){ VSH.bold = true; return false; } if (/^[إا]خفاء(ش|الشاملة)$/.test(t)){ VSH.uhide = true; return false; } const mz = /^(حجم|بيضوي[ةه]?)[:=]([0-9٠-٩]+)$/.exec(t); if (mz){ const v = +mz[2].replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)) || 0; if (mz[1] === 'حجم') VSH.size = v || 100; else VSH.oval = v || 80; return false; } const m = /^(.+?)[⊂⊆](.+)$/.exec(t); if (m){ VSH.lay = m[1] + '⊂' + m[2]; return false; } return true; }); const N0 = lines.map(l => SETLINE.exec(l)).filter(m => m && !NOTSET.test(m[1]) && m[1] !== 'ش').map(m => m[1]);
    return lines.filter(l => { const m = /^\s*ظلل\s*:\s*(.*?)\s*(?:&\s*(\S+))?\s*$/.exec(l); if (!m) return true;
      const parts = vSplit(m[1]).map(x => x.trim()).map(x => x.replace(/^\((.*)\)$/, '$1')), ks = vKeys(N0.length).filter(k => N0.length);
      const got = parts.map(x => ks.find(k => vExpr(k, N0) === x)); if (!parts.length || got.some(k => !k) || VSH.keys.size) return true; // a hand-written line stays a line
      got.forEach(k => VSH.keys.add(k)); if (m[2]) VSH.color = m[2]; return false; }); }
  const vLay = N => { if (N.length !== 2 || !VSH.lay) return ''; if (VSH.lay === 'apart') return 'apart'; const m = VSH.lay.split('⊂'); return m[0] === N[0] && m[1] === N[1] ? 'sub0' : m[0] === N[1] && m[1] === N[0] ? 'sub1' : ''; };
  const vGone = (k, L) => L === 'apart' ? k === '01' : L === 'sub0' ? k === '0' : L === 'sub1' ? k === '1' : false; // parts the shape does not have
  function vennShadeLine(){ const N = vNames(), L = vLay(N), lay = (L === 'apart' ? ['منفصلة'] : L ? [VSH.lay.replace('⊂', ' ⊂ ')] : []).concat(VSH.mix ? ['توزيع : ' + String(VSH.mix).replace(/[0-9]/g, d => '٠١٢٣٤٥٦٧٨٩'[d])] : []).concat(VSH.size && VSH.size !== 100 ? ['حجم : ' + ar(VSH.size)] : []).concat(VSH.oval && VSH.oval !== 80 ? ['بيضوي : ' + ar(VSH.oval)] : []).concat(VSH.bold ? ['أسماء عريضة'] : []).concat(VSH.uhide && vHasU() ? ['إخفاء ش'] : []); if (N.length < 1) return lay; const ks0 = vKeys(N.length).filter(k => VSH.keys.has(k) && (k !== 'out' || vHasU()) && !vGone(k, L)); if (!ks0.length) return lay;
    return lay.concat(['ظلل : ' + ks0.map(k => '(' + vExpr(k, N) + ')').join(' ∪ ') + ' & ' + VSH.color]); }
  const ar = v => String(v).replace(/[0-9]/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
  function vennShadeLineOld(){ const N = vNames(); if (N.length < 2) return []; const ks = vKeys(N.length).filter(k => VSH.keys.has(k) && (k !== 'out' || vHasU())); if (!ks.length) return [];
    return ['ظلل : ' + ks.map(k => '(' + vExpr(k, N) + ')').join(' ∪ ') + ' & ' + VSH.color]; }
  function vennUI(){ if (!venn){ vsBox.hidden = true; return; } const N = vNames(); vsBox.hidden = N.length < 1; if (N.length < 1) return;
    const U = vHasU(), L = vLay(N), keys = vKeys(N.length).filter(k => (k !== 'out' || U) && !vGone(k, L));
    const shapes = N.length === 2 ? [['', 'متقاطعتان'], ['apart', 'منفصلتان'], [N[0] + '⊂' + N[1], N[0] + ' داخل ' + N[1]], [N[1] + '⊂' + N[0], N[1] + ' داخل ' + N[0]]] : [];
    for (const k of [...VSH.keys]) if (!keys.includes(k)) VSH.keys.delete(k);
    const mixB = '<button type="button" class="vbsr vbmix" data-mix title="أماكن أخرى للعناصر داخل المجموعات">🔀 أماكن الأرقام</button>';
    // the sets' size and how oval they are (Zaher 2026-12-15): − / ＋ write حجم : n and بيضوي : n
    const sizeB = '<div class="vbshp"><span class="vbsl">الحجم:</span><button type="button" class="vbsr" data-vs="-10" title="أصغر">−</button><span class="vbsv">' + ar(VSH.size || 100) + '٪</span><button type="button" class="vbsr" data-vs="10" title="أكبر">＋</button>'
      + '<span class="vbsl" style="margin-inline-start:10px">البيضوية:</span><button type="button" class="vbsr" data-vo="10" title="أقرب إلى دائرة">◯</button><span class="vbsv">' + ar(VSH.oval || 80) + '٪</span><button type="button" class="vbsr" data-vo="-10" title="بيضوية أكثر">⬭</button><button type="button" class="vbsr' + (VSH.bold ? ' on' : '') + '" data-vb style="margin-inline-start:10px;font-weight:700" title="اسم المجموعة بخط عريض">ب عريض</button>' + (U ? '<button type="button" class="vbsr' + (VSH.uhide ? ' on' : '') + '" data-vu style="margin-inline-start:6px" title="إخفاء المجموعة الشاملة ش من الرسم (يبقى سطرها كما هو)">' + (VSH.uhide ? '👁 إظهار ش' : '⊘ إخفاء ش') + '</button>' : '') + '</div>';
    vsBox.innerHTML = sizeB + (shapes.length ? '<div class="vbshp"><span class="vbsl">الشكل:</span>' + shapes.map(([v, t]) => '<button type="button" class="vbsr' + ((VSH.lay === v || (!v && !L)) ? ' on' : '') + '" data-lay="' + v + '">' + t + '</button>').join('') + mixB + '</div>' : '<div class="vbshp">' + mixB + '</div>') + '<span class="vbsl">تظليل:</span>' + keys.map(k => '<button type="button" class="vbsr' + (VSH.keys.has(k) ? ' on' : '') + '" data-k="' + k + '">' + (k === '01' && L === 'sub0' ? N[0] : k === '01' && L === 'sub1' ? N[1] : vLabel(k, N)) + '</button>').join('')
      + '<span class="vbsc">' + VCOL.map(([n, c]) => '<button type="button" class="vbcol' + (VSH.color === n ? ' on' : '') + '" data-c="' + n + '" title="' + n + '" style="background:' + c + '"></button>').join('') + '</span>';
  }
  vsBox.addEventListener('mousedown', e => e.preventDefault());
  vsBox.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || !B) return;
    if (b.dataset.vu !== undefined) VSH.uhide = !VSH.uhide; else if (b.dataset.vb !== undefined) VSH.bold = !VSH.bold; else if (b.dataset.vs) VSH.size = Math.min(250, Math.max(50, (VSH.size || 100) + +b.dataset.vs)); else if (b.dataset.vo) VSH.oval = Math.min(100, Math.max(40, (VSH.oval || 80) + +b.dataset.vo)); else if (b.dataset.mix !== undefined) VSH.mix = (VSH.mix || 0) + 1; else if (b.dataset.lay !== undefined) VSH.lay = b.dataset.lay; else if (b.dataset.k){ if (VSH.keys.has(b.dataset.k)) VSH.keys.delete(b.dataset.k); else VSH.keys.add(b.dataset.k); } else if (b.dataset.c) VSH.color = b.dataset.c;
    writeBack(); vennUI(); });
  let lastIn = null;
  // one Venn tool (Zaher 2026-12-14): two or three sets with ＋ / − (the universal set ش stays first)
  bp.querySelector('.vbsets').addEventListener('mousedown', e => e.preventDefault());
  bp.querySelector('.vbsets').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || !B) return; const sets = [...rowsEl.querySelectorAll('.vbset')];
    const names = sets.map(w => w.querySelector('.nm').value.trim());
    if (b.dataset.vs === 'pt' || b.dataset.vs === 'dv'){ const ins = rowsEl.querySelectorAll('input.vm'); const i = addRow(b.dataset.vs === 'pt' ? 'نقطة : عدد' : 'تقسيم : ٤', ins[ins.length - 1]); writeBack(); i.focus(); if (b.dataset.vs === 'pt') pickHint(i, 0, 1); else i.setSelectionRange(i.value.length - 1, i.value.length); return; } // Raqeem gaps (2026-12-16)
    if (b.dataset.vs === 'sol'){ const ins = rowsEl.querySelectorAll('input.vm'); const i = addRow('تظليل عدد ≤ س < عدد', ins[ins.length - 1]); writeBack(); i.focus(); pickHint(i, 0, 1); return; }
    if (b.dataset.vs === '+'){ if (sets.filter(w => w.querySelector('.nm').value.trim() !== 'ش').length >= 3) return; const nm = ['س', 'ص', 'ع', 'ل', 'م'].find(x => !names.includes(x)) || '';
      const i = addRow(nm + ' : العناصر', sets[sets.length - 1] && sets[sets.length - 1].querySelector('input.vm'), true); writeBack(); vennUI(); i.focus(); pickHint(i, 0, 1); }
    else if (b.dataset.vs === '-'){ const cs = sets.filter(w => w.querySelector('.nm').value.trim() !== 'ش'); if (cs.length <= 1) return; cs[cs.length - 1].remove(); writeBack(); vennUI(); const l = rowsEl.querySelector('.vbset:last-of-type input.vm'); if (l) l.focus(); } });
  function angLine(){ const f = optEl.querySelector('input.vbangn'); return f && f.value.trim() ? ['زاوية المؤشر : ' + f.value.trim()] : []; }
  function axLine(){ if (optEl.querySelector('input.vbangn')) return angLine(); const nr = optEl.querySelector('select.vbnr'), nl = nr && nr.value ? ['أرقام ' + (nr.value === 'v' ? 'رأسية' : 'أفقية')] : []; return nl.concat(axLine0()); }
  function axLine0(){ const f = [...optEl.querySelectorAll('input.vbaxi')].map(x => x.value.trim()); if (!f.length) return [];
    if (f[0] && f[1]) return ['محور : ' + f[0] + ' ، ' + f[1] + (f[2] ? ' ، ' + f[2] : '')]; return f[2] ? ['تدريج : ' + f[2]] : []; }
  optEl.addEventListener('focusin', e => { if (e.target.matches('input.vbaxi')) lastIn = e.target; });
  optEl.addEventListener('input', e => { if (!e.target.matches('input.vbaxi')) return; lastIn = e.target; const a = lastIn.selectionStart, b = lastIn.selectionEnd; writeBack(); if (document.activeElement !== lastIn){ lastIn.focus(); lastIn.setSelectionRange(a, b); } });
  optEl.addEventListener('mousedown', e => { if (!e.target.matches('input.vbaxi, select.vbnr, input.vbang')) e.preventDefault(); }); // Mac (WebKit): a click on a check box takes no focus, so the editor closed before the change (Zaher 2026-12-14)
  optEl.addEventListener('change', e => { if (e.target.matches('input.vbaxi, input.vbang')) return; writeBack(); if (lastIn && lastIn.isConnected) lastIn.focus(); });
  rowsEl.addEventListener('input', e => { if (venn && e.target.matches('.nm')) setTimeout(vennUI, 0); lastIn = e.target; const a = lastIn.selectionStart, b = lastIn.selectionEnd; writeBack(); if (document.activeElement !== lastIn){ lastIn.focus(); lastIn.setSelectionRange(a, b); } });
  rowsEl.addEventListener('focusin', e => { if (e.target.matches('input')){ const i = e.target; lastIn = i; setTimeout(() => { if (i.selectionStart === i.selectionEnd && i.selectionStart === i.value.length) pickHint(i, 0, 1); }, 0); } });
  rowsEl.addEventListener('keydown', e => { const i0 = e.target; if (!i0.matches('input') || e.isComposing) return;
    if (i0.matches('.nm')){ if (e.key === 'Enter' || e.key === 'Tab' && !e.shiftKey){ e.preventDefault(); const v = i0.parentNode.querySelector('.vm'); v.focus(); pickHint(v, 0, 1); } return; } // the set's name: Enter goes to its elements
    const i = i0, ins = [...rowsEl.querySelectorAll('input.vm')], k = ins.indexOf(i);
    if (e.key === 'Enter'){ e.preventDefault(); const a = i.selectionStart, rest = i.value.slice(i.selectionEnd); i.value = i.value.slice(0, a); const n = addRow(rest, i, !!i.closest('.vbset')); if (n.closest('.vbset')){ const nm = n.closest('.vbset').querySelector('.nm'); nm.focus(); } else { n.focus(); n.setSelectionRange(0, 0); } writeBack(); }
    else if (e.key === 'Backspace' && !i.value && ins.length > 1){ e.preventDefault(); const pv = ins[k - 1] || ins[k + 1]; (i.closest('.vbset') || i).remove(); pv.focus(); pv.setSelectionRange(pv.value.length, pv.value.length); writeBack(); }
    else if (e.key === 'ArrowUp' || e.key === 'ArrowDown'){ const n = ins[k + (e.key === 'ArrowUp' ? -1 : 1)]; e.preventDefault(); if (n){ n.focus(); const c = Math.min(i.selectionStart, n.value.length); n.setSelectionRange(c, c); } else if (e.key === 'ArrowUp') closeBlock(true); else closeBlock(true); }
    else if (e.key === 'Tab'){ e.preventDefault(); const d = e.shiftKey ? -1 : 1; if (pickHint(i, d > 0 ? i.selectionEnd : i.selectionStart, d)) return;
      for (let j = k + d; j >= 0 && j < ins.length; j += d){ if (pickHint(ins[j], d > 0 ? 0 : ins[j].value.length, d)){ ins[j].focus(); return; } } }
    else if (e.key === 'Escape'){ e.preventDefault(); closeBlock(true); } });
  bp.querySelector('.vbx').addEventListener('click', () => closeBlock(true));
  let bpDown = 0; bp.addEventListener('pointerdown', () => { bpDown = Date.now(); }, true); // a click inside the editor never closes it (Mac: check boxes take no focus)
  bp.addEventListener('focusout', () => setTimeout(() => { if (B && Date.now() - bpDown > 400 && !bp.contains(document.activeElement) && document.activeElement !== src) closeBlock(false); }, 0));
  function blockTick(){
    if (bp.parentNode !== src.parentNode || !(src.compareDocumentPosition(bp) & Node.DOCUMENT_POSITION_FOLLOWING)) src.after(bp); // moving it every frame would take the focus away
    if (GR && (GR.el.parentNode !== src.parentNode || !(src.compareDocumentPosition(GR.el) & Node.DOCUMENT_POSITION_FOLLOWING))) bp.after(GR.el);
    if (!on){ if (B) closeBlock(false); return; }
    if (document.activeElement === src){ const blk = findBlock(src.value, src.selectionStart);
      if (blk && B && B.s === blk.s && B.grid){ const t = lastGIn && lastGIn.isConnected ? lastGIn : GR.el.querySelector('input'); if (t){ t.focus(); } return; }
      if (blk && B && B.s === blk.s && lastIn && lastIn.isConnected){ const a = lastIn.selectionStart, b = lastIn.selectionEnd; lastIn.focus(); lastIn.setSelectionRange(a, b); return; } // the writing box took the focus back: return it to the line
      if (blk){ const v = src.value, line = v.slice(blk.b0, src.selectionStart).replace(/^\s*\n/, '').split('\n').length - 1; openBlock(blk, line, true); }
      else if (B) closeBlock(false); } }
  window.__aeqVisBlock = { findBlock, open: () => B };

  // ---------- rows and columns of a table, matrix, determinant, system… (Zaher 2026-12-14) ----------
  // a small bar under the writing box while the caret is inside one: ＋/− row (after / the current one), ＋/− column (left of / the current one)
  const GRC = /(مصفوفة|محدد|جدول(?:\.[ء-ي]+)*|جدولداخلي|جدولعنوان|جدولقيم|نظام|قواعد|ترتيب)\{/g;
  const rc = document.createElement('div'); rc.id = 'visRC'; rc.hidden = true; rc.dir = 'rtl';
  rc.innerHTML = '<span class="vrcg"><b>صفوف</b><button data-rc="r+" title="＋ صف بعد هذا الصف">＋</button><button data-rc="r-" title="− حذف هذا الصف">−</button></span>'
    + '<span class="vrcg vrcc"><b>أعمدة</b><button data-rc="c+" title="＋ عمود يسار هذا العمود">＋</button><button data-rc="c-" title="− حذف هذا العمود">−</button><button data-rc="cr" title="⇄ عكس ترتيب الكتابة في هذا العمود">⇄</button></span>'
    + '<span class="vrcg vrck"><b>النوع</b><button data-mk="مصفوفة" title="مصفوفة [ ]">[ ] مصفوفة</button><button data-mk="محدد" title="محدد | |">| | محدد</button><button data-mk="ترتيب" title="أعداد مرتبة بلا أقواس">ترتيب</button></span>'
    + '<span class="vrcg vrct"><b>خلايا</b><button data-rc="mj" title="دمج هذه الخلية مع التي يمينها (مرة ثانية = فصل)">⇥ دمج</button><button data-rc="dg" title="أول خلية مقسومة بخط مائل: صفوف \\ أعمدة (مرة ثانية = إلغاء)">◸</button><button data-rc="hz" title="▨ خلية غير مستخدمة: تظليل بخطوط مائلة (مرة ثانية = إلغاء)">▨</button></span>'
    + '<span class="vrcg vrcsz vrcal"><b>محاذاة</b><button data-cal="right" title="⇥ يمين الخلية (الخلايا المحددة أو التي فيها المؤشر)">⇥ يمين</button><button data-cal="center" title="↔ وسط الخلية">↔ وسط</button><button data-cal="left" title="⇤ يسار الخلية">⇤ يسار</button></span>'
    + '<span class="vrcg vrcsz"><b>مقاس</b><button data-sz="w-" title="↔ − أضيق: عرض هذا العمود">↔−</button><button data-sz="w+" title="↔ ＋ أعرض: عرض هذا العمود">↔＋</button><button data-sz="h-" title="↕ − أقصر: ارتفاع هذا الصف">↕−</button><button data-sz="h+" title="↕ ＋ أطول: ارتفاع هذا الصف">↕＋</button><button data-sz="eqc" title="⇔ أعمدة متساوية: كل الأعمدة بعرض واحد">⇔</button><button data-sz="eqr" title="⇕ صفوف متساوية: كل الصفوف بارتفاع واحد">⇕</button><button data-sz="clr" title="↺ المقاس التلقائي">↺</button><span class="vszv"></span></span>'
    + '<span class="vrcg vrcsz vrctw"><b>عرض الجدول</b><button data-tw="-" title="↔ − الجدول كله أضيق (١ سم)">↔−</button><button data-tw="+" title="↔ ＋ الجدول كله أعرض (١ سم، حتى عرض الشريحة ١٦٫٤ سم)">↔＋</button><button data-tw="max" title="▭ بعرض الشريحة كاملًا: ١٦٫٤ سم">▭ ١٦٫٤</button><button data-tw="clr" title="↺ عرض الجدول التلقائي">↺</button><span class="vtwv"></span></span>'
    + '<span class="vrco"><label><input type="checkbox" data-tf="h"> صف عنوان</label><label><input type="checkbox" data-tf="v"> عمود عنوان</label><label><input type="checkbox" data-tf="o"> إطار خارجي</label></span>';
  // one table tool (Zaher 2026-12-14): the table's kind is three check boxes; the command name follows them
  const tflags = cmd => ({h: /عنوان/.test(cmd), v: /قيم/.test(cmd), o: !/داخلي/.test(cmd)});
  const tname = f => 'جدول' + (f.h ? '.عنوان' : '') + (f.v ? '.قيم' : '') + (f.o ? '' : '.داخلي');
  // the caret at the very start (back) or end of a grid cell: whitespace only between it and the cell's edge (& or a new line at the cell's own level, or the grid's brace)
  function cellEdge(v, p, back){ const G = gridAt(v, p); if (!G) return false; let d = 0, last = G.b0 - 1;
    for (let i = G.b0; i < p; i++){ const c = v[i]; if (c === '{') d++; else if (c === '}') d--; else if (!d && (c === '&' || c === '\n' || c === ';' || c === '؛')) last = i; }
    if (d) return false;
    if (back) return !v.slice(last + 1, p).trim();
    let i = p; for (; i < G.b1; i++){ const c = v[i]; if (c === '{') d++; else if (c === '}') d--; else if (!d && (c === '&' || c === '\n' || c === ';' || c === '؛')) break; if (d < 0) break; }
    return !v.slice(p, i).trim(); }
  function cellRange(v, p){ const G = gridAt(v, p); if (!G) return null; const SEP = c => c === '&' || c === '\n' || c === ';' || c === '؛';
    let d = 0, a = G.b0; for (let i = G.b0; i < p; i++){ const c = v[i]; if (c === '{') d++; else if (c === '}') d--; else if (!d && SEP(c)) a = i + 1; }
    d = 0; let b = a; for (; b < G.b1; b++){ const c = v[b]; if (c === '{') d++; else if (c === '}'){ if (--d < 0) break; } else if (!d && SEP(c)) break; }
    for (;;){ while (a < b && /\s/.test(v[a])) a++; const m = /^(?:محاذاة|مقاس)\{[^{}]*\}/.exec(v.slice(a, b)); if (!m) break; a += m[0].length; }
    while (b > a && /\s/.test(v[b - 1])) b--; return [a, b]; }
  // ⌘A / Ctrl+A in a cell: the cell's writing first, a second time everything (like a PowerPoint table)
  src.addEventListener('keydown', e => { if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || (e.key || '').toLowerCase() !== 'a' || !document.body.classList.contains('vis-on')) return;
    const c = cellRange(src.value, src.selectionStart); if (!c || (src.selectionStart === c[0] && src.selectionEnd === c[1])) return;
    e.preventDefault(); e.stopImmediatePropagation(); src.setSelectionRange(c[0], c[1]); dirty = true; }, true);
  function gridAt(v, p){ GRC.lastIndex = 0; let m, out = null;
    while ((m = GRC.exec(v))){ if (/[ء-ي.]/.test(v[m.index - 1] || '')) continue;
      const o = m.index + m[0].length - 1; let d = 0, k = o; for (; k < v.length; k++){ if (v[k] === '{') d++; else if (v[k] === '}' && --d === 0) break; }
      if (k < v.length && p > o && p <= k && (!out || m.index > out.s)) out = {cmd: m[1], s: m.index, b0: o + 1, b1: k}; }
    return out; }
  function cellsOf(body, b0, p){ // rows of cells with their offsets, and the cell of the caret
    const rows = [[]]; let d = 0, c0 = 0, r = 0, c = 0, found = false;
    const end = (i, nl) => { rows[rows.length - 1].push(body.slice(c0, i)); if (!found && b0 + i >= p){ r = rows.length - 1; c = rows[r].length - 1; found = true; } if (nl) rows.push([]); c0 = i + 1; };
    for (let i = 0; i < body.length; i++){ const ch = body[i]; if (ch === '{' || ch === '(') d++; else if (ch === '}' || ch === ')') d--;
      else if (!d && ch === '&') end(i, false); else if (!d && (ch === '\n' || ch === ';' || ch === '؛')) end(i, true); }
    end(body.length, false);
    const R = rows.map(x => x.map(t => t.trim())).filter((x, i) => !(x.length === 1 && !x[0] && (i === 0 || i === rows.length - 1)));
    const lead = rows.length && rows[0].length === 1 && !rows[0][0].trim() ? 1 : 0; r = Math.max(0, Math.min(R.length - 1, r - lead));
    return {rows: R, r, c: Math.min(c, (R[r] || ['']).length - 1)}; }
  // the writing box's height: drag the bar under it (Zaher 2026-12-14), kept between sessions; double click = automatic
  const grip = document.createElement('div'); grip.id = 'visGrip'; grip.title = '↕ اسحب لتغيير حجم مربع الكتابة · نقرتان = تلقائي';
  const H_KEY = 'aeqv-h', setH = h => { if (h){ box.style.height = h + 'px'; box.style.maxHeight = 'none'; } else { box.style.height = ''; box.style.maxHeight = ''; }
    dirty = true; window.dispatchEvent(new Event('resize')); };
  setH(+localStorage.getItem(H_KEY) || 0);
  // code mode (Zaher 2026-12-14: «اريد امكانية تكبير شاشة الكود»): the same grip sizes the code box (--codeh, aeqv-ch)
  const kzW = () => { const w = document.querySelector('.wrap'); return (w && parseFloat(w.style.zoom)) || 1; };
  const CH_KEY = 'aeqv-ch', setCH = h => document.body.style.setProperty('--codeh', (h || 44) + 'px'); setCH(+localStorage.getItem(CH_KEY) || 0);
  grip.addEventListener('pointerdown', e => { if (document.body.classList.contains('vis-on')) return; e.preventDefault(); e.stopImmediatePropagation(); const y0 = e.clientY, h0 = src.getBoundingClientRect().height / kzW(); grip.classList.add('on');
    const mv = ev => setCH(Math.round(Math.max(44, Math.min(window.innerHeight * .8, h0 + (ev.clientY - y0) / kzW()))));
    document.addEventListener('pointermove', mv); document.addEventListener('pointerup', () => { document.removeEventListener('pointermove', mv); grip.classList.remove('on'); localStorage.setItem(CH_KEY, Math.round(src.getBoundingClientRect().height / kzW())); src.focus(); }, {once: true}); });
  grip.addEventListener('dblclick', e => { if (document.body.classList.contains('vis-on')) return; e.stopImmediatePropagation(); localStorage.removeItem(CH_KEY); setCH(0); });
  grip.addEventListener('pointerdown', e => { e.preventDefault(); const y0 = e.clientY, h0 = box.getBoundingClientRect().height; grip.classList.add('on');
    const mv = ev => { const h = Math.round(Math.max(90, Math.min(window.innerHeight * .85, h0 + ev.clientY - y0))); box.style.height = h + 'px'; box.style.maxHeight = 'none'; dirty = true; };
    const up = () => { document.removeEventListener('pointermove', mv); grip.classList.remove('on'); localStorage.setItem(H_KEY, Math.round(box.getBoundingClientRect().height)); setH(+localStorage.getItem(H_KEY)); src.focus(); };
    document.addEventListener('pointermove', mv); document.addEventListener('pointerup', up, {once: true}); });
  grip.addEventListener('dblclick', () => { localStorage.removeItem(H_KEY); setH(0); });
  // the bar under the box stays while a button is pressed (Zaher 2026-12-20: it vanished on the mousedown of «إدراج», the button jumped up and the click missed)
  const rcFocus = () => { const a = document.activeElement; return a === src || !a || a === document.body || a.tagName === 'BUTTON'; };
  let rcSync = function(){ if (src.nextElementSibling !== grip) src.after(grip); if (grip.nextElementSibling !== rc) grip.after(rc); /* after the (hidden) writing code, so right under the box */ const show = on && rcFocus() && !B; const G0 = show ? gridAt(src.value, src.selectionStart) : null;
    const S0 = show ? strikeAt(src.value, src.selectionStart) : null; rc.hidden = !G0 && !S0; stb.hidden = !S0;
    rc.querySelectorAll(':scope > .vrcg:not(.vrcst)').forEach(x => x.hidden = !G0); if (!G0) rc.querySelector('.vrco').hidden = true;
    if (S0){ stb.querySelector('[data-st="up"]').classList.toggle('on', !S0.below); stb.querySelector('[data-st="dn"]').classList.toggle('on', S0.below); }
    if (G0){ const mk = rc.querySelector('.vrck'); mk.hidden = !/^(مصفوفة|محدد|ترتيب)$/.test(G0.cmd); mk.querySelectorAll('button').forEach(x => x.classList.toggle('on', x.dataset.mk === G0.cmd)); const isT = /^جدول/.test(G0.cmd), o = rc.querySelector('.vrco'); o.hidden = !isT; rc.querySelector('.vrct').hidden = !isT;
      if (isT){ const f = tflags(G0.cmd); o.querySelectorAll('input').forEach(c => c.checked = f[c.dataset.tf]); } } }
  rc.addEventListener('change', e => { const c = e.target; if (!c.dataset.tf) return; const p = src.selectionStart, G0 = gridAt(src.value, p); if (!G0 || !/^جدول/.test(G0.cmd)) return;
    const f = tflags(G0.cmd); f[c.dataset.tf] = c.checked; const nm = tname(f), d = nm.length - G0.cmd.length;
    src.focus(); src.setRangeText(nm, G0.s, G0.s + G0.cmd.length, 'preserve'); src.setSelectionRange(p + d, p + d); src.dispatchEvent(new Event('input', {bubbles: true})); dirty = true; });
  rc.addEventListener('mousedown', e => e.preventDefault());
  rc.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const G0 = gridAt(src.value, src.selectionStart); if (!G0) return;
    if (b.dataset.mk){ const nm = b.dataset.mk, d = nm.length - G0.cmd.length, p = src.selectionStart, q = src.selectionEnd; if (!d && nm === G0.cmd) return; // one matrix tool (Zaher 2026-12-14): the kind renames the command
      src.focus(); src.setRangeText(nm, G0.s, G0.s + G0.cmd.length, 'preserve'); src.setSelectionRange(p + d, q + d); src.dispatchEvent(new Event('input', {bubbles: true})); dirty = true; return; }
    if (!b.dataset.rc) return;
    const {rows, r, c} = cellsOf(src.value.slice(G0.b0, G0.b1), G0.b0, src.selectionStart), hint = /^(نظام|قواعد)$/.test(G0.cmd) ? 'اكتب.هنا' : 'عدد';
    const nc = Math.max(1, ...rows.map(x => x.length)); let nr = r, ncur = c; const a = b.dataset.rc;
    if (a === 'r+'){ rows.splice(r + 1, 0, Array(nc).fill(hint)); nr = r + 1; ncur = 0; }
    if (a === 'r-'){ if (rows.length < 2) return; rows.splice(r, 1); nr = Math.min(r, rows.length - 1); }
    if (a === 'c+'){ rows.forEach(x => { while (x.length < nc) x.push(hint); x.splice(c + 1, 0, hint); }); ncur = c + 1; }
    if (a === 'cr'){ const rv = window.__aeqIn && window.__aeqIn.revSeq; if (!rv) return; // a column written backwards (Zaher 2026-12-15): every cell of it in the other order
      rows.forEach(x => { if (x[c] && !isHint(x[c])) x[c] = rv(x[c], false); }); }
    if (a === 'mj'){ if (!c) return; const row = rows[r]; if (row[c] === 'دمج'){ row[c] = hint; } else { const t = row[c]; if (t && !isHint(t) && (!row[c - 1] || isHint(row[c - 1]))) row[c - 1] = t; else if (t && !isHint(t) && row[c - 1] !== 'دمج') row[c - 1] += ' ' + t; row[c] = 'دمج'; ncur = c - 1; } } // Raqeem gaps (2026-12-16): a cell «دمج» joins the one on its right
    if (a === 'hz'){ const row = rows[r]; row[c] = row[c] === 'مظلل' ? hint : 'مظلل'; } // an unused cell, hatched (Zaher 2026-12-20)
    if (a === 'dg'){ const t = rows[0][0] || ''; rows[0][0] = /\\/.test(t) ? (t.split('\\')[0].trim() || hint) : ((t && !isHint(t) ? t : 'صفوف') + ' \\ أعمدة'); nr = 0; ncur = 0; } // the first cell split by a slant: row title \ column title
    if (a === 'c-'){ if (nc < 2) return; rows.forEach(x => { if (x.length > c) x.splice(c, 1); }); ncur = Math.min(c, nc - 2); }
    let cmd = G0.cmd; if (cmd === 'نظام' && a === 'c+') cmd = 'قواعد'; if (cmd === 'قواعد' && a === 'c-' && nc - 1 < 2) cmd = 'نظام'; // one brace tool (Zaher 2026-12-14)
    const body = '\n' + rows.map(x => x.join(' & ')).join('\n') + '\n';
    let pos = G0.b0 + 1; for (let i = 0; i < nr; i++) pos += rows[i].join(' & ').length + 1; for (let j = 0; j < ncur; j++) pos += rows[nr][j].length + 3;
    const cur = (rows[nr] || [])[ncur] || ''; src.focus(); src.setRangeText(body, G0.b0, G0.b1, 'end');
    if (cmd !== G0.cmd){ src.setRangeText(cmd, G0.s, G0.s + G0.cmd.length, 'end'); pos += cmd.length - G0.cmd.length; } src.setSelectionRange(pos, pos + (isHint(cur) ? cur.length : 0)); // the grey word is selected: typing replaces it
    src.dispatchEvent(new Event('input', {bubbles: true})); dirty = true; });

  // ---------- cells of a table, matrix or ترتيب, as in a PowerPoint table (Zaher 2026-12-20) ----------
  //  drag from one cell to another (or ⇧ click) chooses whole cells: rows and columns at once · Delete empties them · Esc
  //  the alignment ⫶ in the top bar acts on the chosen cells, or on the cell of the caret: محاذاة{يمين|وسط|يسار} at the cell's start
  const GRC1 = /^(مصفوفة|محدد|جدول(?:\.[ء-ي]+)*|جدولداخلي|جدولعنوان|جدولقيم|نظام|قواعد|ترتيب)\{/;
  let cellSel = null; // {s: the grid's start, r0, c0, r1, c1}
  function gridCells(v, G0){ // every cell with its place in the code (trimmed) and its row / column
    const out = []; let d = 0, c0 = G0.b0, r = 0, c = 0, rowHas = false;
    const end = (i, nl) => { let a = c0, b = i; while (a < b && /\s/.test(v[a])) a++; while (b > a && /\s/.test(v[b - 1])) b--;
      if (!(nl || i === G0.b1) || rowHas || a < b || c){ out.push({r, c, a, b}); rowHas = true; c++; }
      if (nl && rowHas){ r++; c = 0; rowHas = false; } c0 = i + 1; };
    for (let i = G0.b0; i < G0.b1; i++){ const ch = v[i]; if (ch === '{' || ch === '(') d++; else if (ch === '}' || ch === ')') d--;
      else if (!d && ch === '&') end(i, false); else if (!d && (ch === '\n' || ch === ';' || ch === '؛')) end(i, true); }
    end(G0.b1, false); return out.filter(x => !(x.a === x.b && !out.some(y => y.r === x.r && y !== x))); } // an empty line is no row
  const cellAtP = (cells, p) => cells.find(x => p >= x.a && p <= x.b) || cells.find(x => p >= x.a - 1 && p <= x.b + 1);
  function cellsSpan(a, p){ // the two places in two cells of one grid: choose the cells between them
    const v = src.value, G0 = gridAt(v, a); if (!G0 || p <= G0.b0 - 1 || p > G0.b1){ if (cellSel){ cellSel = null; dirty = true; } return false; }
    const cells = gridCells(v, G0), A = cellAtP(cells, a), P = cellAtP(cells, p);
    if (!A || !P || A === P){ if (cellSel){ cellSel = null; dirty = true; } return false; }
    cellSel = {s: G0.s, r0: A.r, c0: A.c, r1: P.r, c1: P.c}; src.setSelectionRange(a, a); dirty = true; return true; }
  function chosen(){ // the chosen cells now, or the caret's cell
    const v = src.value, p = src.selectionStart;
    if (cellSel){ const G0 = gridAt(v, cellSel.s + 1 + v.slice(cellSel.s).indexOf('{')); if (G0 && G0.s === cellSel.s){ const r0 = Math.min(cellSel.r0, cellSel.r1), r1 = Math.max(cellSel.r0, cellSel.r1), c0 = Math.min(cellSel.c0, cellSel.c1), c1 = Math.max(cellSel.c0, cellSel.c1);
      return {G0, cells: gridCells(v, G0).filter(x => x.r >= r0 && x.r <= r1 && x.c >= c0 && x.c <= c1)}; } cellSel = null; }
    const G0 = gridAt(v, p); if (!G0) return null; const all = gridCells(v, G0), a = cellAtP(all, p), b = cellAtP(all, src.selectionEnd);
    return a && a === b ? {G0, cells: [a]} : null; }
  function drawCells(g){ const ch = chosen(); if (!ch) return; const all = gridCells(src.value, ch.G0), X = {}, Y = {};
    for (const x of all) for (const h of S.H) if (!h.ph && h.o1 > h.o0 && h.o0 >= x.a && h.o1 <= x.b){ const cx = X[x.c] = X[x.c] || [1e9, -1e9], ry = Y[x.r] = Y[x.r] || [1e9, -1e9];
      cx[0] = Math.min(cx[0], h.x); cx[1] = Math.max(cx[1], h.x + h.w); ry[0] = Math.min(ry[0], h.y); ry[1] = Math.max(ry[1], h.y + h.h); }
    g.save(); g.fillStyle = 'rgba(31,113,222,.2)'; for (const x of ch.cells){ const cx = X[x.c], ry = Y[x.r]; if (cx && ry) g.fillRect(cx[0] - 3, ry[0] - 2, cx[1] - cx[0] + 6, ry[1] - ry[0] + 4); } g.restore(); }
  const ALN = {right: 'يمين', center: 'وسط', left: 'يسار'}, ALSTRIP = /\s*محاذاة\{[^{}]*\}\s*/;
  // ---- the size of rows, columns and cells (Zaher 2026-12-20): مقاس{عرض n ، ارتفاع n ، أعمدة متساوية ، صفوف متساوية} ----
  //  a column's width lives in its top cell, a row's height in its first cell, the «equal» switches in the grid's first cell; n in cm, 0.25 a step
  const SZRE = /\s*مقاس\{([^{}]*)\}\s*/, CMPX = 96 / 2.54, AD = '٠١٢٣٤٥٦٧٨٩', TWK = 'العرض الكلي', TWMAX = 16.4;
  const szOpts = t => { const m = SZRE.exec(t); return m ? m[1].split(/[،,]/).map(x => x.trim()).filter(Boolean) : []; };
  const szSet = (t, f) => { const o = f(szOpts(t)), b = t.replace(SZRE, ' ').trim(); return (o.length ? 'مقاس{' + o.join(' ، ') + '} ' : '') + b; };
  const szNum = (o, k) => { const x = o.find(w => w.startsWith(k)); if (!x) return null; const v = parseFloat(x.slice(k.length).trim().replace(/[٠-٩]/g, d => AD.indexOf(d)).replace('٫', '.')); return isFinite(v) ? v : null; };
  const szFmt = v => String(+v.toFixed(2)).replace('.', '٫').replace(/\d/g, d => AD[d]);
  function szMeasure(ch, all, axis, idx){ // the drawn size (cm) of a column / row, from its pieces, with the cell's own room
    let lo = 1e9, hi = -1e9; for (const x of all) if ((axis === 'c' ? x.c : x.r) === idx) for (const h of S.H) if (!h.ph && h.o1 > h.o0 && h.o0 >= x.a && h.o1 <= x.b){ lo = Math.min(lo, axis === 'c' ? h.x : h.y); hi = Math.max(hi, axis === 'c' ? h.x + h.w : h.y + h.h); }
    const sz = st.pt * 96 / 72, isT = /^جدول/.test(ch.G0.cmd), room = axis === 'c' ? (isT ? sz * .64 : sz * .7) : (isT ? sz * .4 : sz * .32);
    return hi > lo ? (hi - lo + room) / CMPX : .5; }
  function sizeCells(a){ const ch = chosen(); if (!ch) return; const all = gridCells(src.value, ch.G0), edits = new Map();
    const at = (r, c) => all.find(x => x.r === r && x.c === c), put = (x, f) => { if (!x) return; const g = edits.get(x) || (t => t); edits.set(x, t => f(g(t))); };
    if (a === 'eqc' || a === 'eqr'){ const w = a === 'eqc' ? 'أعمدة متساوية' : 'صفوف متساوية', on = all.some(x => szOpts(src.value.slice(x.a, x.b)).includes(w));
      for (const x of all) put(x, t => szSet(t, o => o.filter(k => k !== w))); if (!on) put(all[0], t => szSet(t, o => o.concat(w))); }
    else if (a === 'clr'){ for (const x of all) put(x, t => szSet(t, () => [])); }
    else { const isW = a[0] === 'w', key = isW ? 'عرض' : 'ارتفاع', d = a[1] === '+' ? .25 : -.25;
      const idxs = [...new Set(ch.cells.map(x => isW ? x.c : x.r))];
      for (const i of idxs){ const home = isW ? at(Math.min(...all.filter(x => x.c === i).map(x => x.r)), i) : at(i, Math.min(...all.filter(x => x.r === i).map(x => x.c)));
        let cur = null; for (const x of all) if ((isW ? x.c : x.r) === i){ const v = szNum(szOpts(src.value.slice(x.a, x.b)), key); if (v != null) cur = Math.max(cur || 0, v); }
        const nat = szMeasure(ch, all, isW ? 'c' : 'r', i), base = cur != null ? cur : Math.ceil(nat * 4) / 4, nv = Math.round((base + d) * 4) / 4;
        for (const x of all) if ((isW ? x.c : x.r) === i) put(x, t => szSet(t, o => o.filter(k => !k.startsWith(key))));
        if (nv > nat - .01) put(home, t => szSet(t, o => o.concat(key + ' ' + szFmt(nv)))); } }
    const list = [...edits.keys()]; if (!list.length) return; const fs = new Map(list.map(x => [x, edits.get(x)]));
    editCells(list, null, fs); }
  function editCells(cells, f, fs){ const v = src.value, p = src.selectionStart; let out = v, shift = 0;
    for (const x of [...cells].sort((m, n) => n.a - m.a)){ const t = (fs ? fs.get(x) : f)(v.slice(x.a, x.b)); out = out.slice(0, x.a) + t + out.slice(x.b); if (x.a < p) shift += t.length - (x.b - x.a); }
    if (out === v) return; src.focus(); src.setRangeText(out, 0, v.length, 'end'); const q = Math.max(0, Math.min(out.length, p + shift)); src.setSelectionRange(q, q);
    const keep = cellSel; src.dispatchEvent(new Event('input', {bubbles: true})); cellSel = keep; dirty = true; }
  function alignCells(val){ const ch = chosen(); if (!ch) return false; const def = /^(نظام|قواعد)$/.test(ch.G0.cmd) ? 'right' : 'center';
    editCells(ch.cells, t => { const b = t.replace(ALSTRIP, ' ').trim(); return val === def ? b : 'محاذاة{' + ALN[val] + '} ' + b; }); return true; }
  { const seg = document.getElementById('align'); if (seg){
    const vOf = e => { const b = e.target.closest('button[data-v]'); return b && b.dataset.v !== 'eq' && on && chosen() ? b.dataset.v : null; };
    seg.addEventListener('mousedown', e => { if (vOf(e)){ e.preventDefault(); e.stopPropagation(); } }, true);
    seg.addEventListener('click', e => { const v = vOf(e); if (!v) return; e.preventDefault(); e.stopPropagation(); if (seg.classList.contains('alpop')) seg.hidden = true; alignCells(v); }, true); } }
  src.addEventListener('keydown', e => { if (!cellSel || e.isComposing) return; const k = e.key;
    if (k === 'Backspace' || k === 'Delete'){ e.preventDefault(); e.stopImmediatePropagation(); const ch = chosen(); if (ch) editCells(ch.cells, t => [ALSTRIP.exec(t), SZRE.exec(t)].filter(Boolean).map(m => m[0].trim()).join(' ')); return; }
    if (k === 'Escape'){ e.preventDefault(); e.stopImmediatePropagation(); cellSel = null; dirty = true; return; }
    if (!/^(Shift|Alt|Control|Meta)$/.test(k)){ cellSel = null; dirty = true; } }, true);
  { const rcS1 = rcSync; rcSync = function(){ rcS1(); const g = rc.querySelector('.vrcsz:not(.vrcal):not(.vrctw)'); if (!g || g.hidden) return; const G0 = gridAt(src.value, src.selectionStart); if (!G0) return;
    { const tv = rc.querySelector('.vtwv'), w = szNum(gridCells(src.value, G0).flatMap(x => szOpts(src.value.slice(x.a, x.b))), TWK); tv.textContent = w != null ? szFmt(w) + ' سم' : 'تلقائي'; }
    const body = src.value.slice(G0.b0, G0.b1); g.querySelector('[data-sz="eqc"]').classList.toggle('on', /مقاس\{[^{}]*أعمدة\s*متساوية/.test(body)); g.querySelector('[data-sz="eqr"]').classList.toggle('on', /مقاس\{[^{}]*صفوف\s*متساوية/.test(body)); }; }
  rc.addEventListener('mousedown', e => { if (e.target.closest('button[data-cal]')) e.preventDefault(); }, true); // keep the cells chosen
  rc.addEventListener('click', e => { const b = e.target.closest('button[data-cal]'); if (!b) return; e.stopImmediatePropagation(); alignCells(b.dataset.cal); }, true); // alignment buttons in the strip (Zaher 2026-12-20)
  // the whole table's width (Zaher 2026-12-20: «زيادة عرض الجدول كاملًا، كحد أقصى بحجم الشريحة 16.4»): مقاس{العرض الكلي n} in the grid's first cell
  function tableWidth(a){ const G0 = gridAt(src.value, src.selectionStart); if (!G0) return; const all = gridCells(src.value, G0); if (!all.length) return;
    let cur = null; for (const x of all){ const v = szNum(szOpts(src.value.slice(x.a, x.b)), TWK); if (v != null) cur = v; }
    if (cur == null){ const h = S && S.H.filter(h => h.o0 === G0.s && h.o1 >= G0.b1).sort((p, q) => q.w - p.w)[0]; cur = h ? Math.ceil(h.w / CMPX * 2) / 2 : 8; if (a === '+') cur -= 1; }
    let nv = a === 'max' ? TWMAX : a === 'clr' ? 0 : cur + (a === '+' ? 1 : -1); nv = Math.min(TWMAX, Math.round(nv * 10) / 10); if (nv < 1) nv = 0;
    const fs = new Map(all.map((x, i) => [x, t => szSet(t, o => { o = o.filter(k => !k.startsWith(TWK)); return !i && nv ? o.concat(TWK + ' ' + szFmt(nv)) : o; })]));
    editCells(all, null, fs); }
  rc.addEventListener('click', e => { const b = e.target.closest('button[data-tw]'); if (!b) return; e.stopImmediatePropagation(); tableWidth(b.dataset.tw); }, true);
  rc.addEventListener('click', e => { const b = e.target.closest('button[data-sz]'); if (!b) return; e.stopImmediatePropagation(); sizeCells(b.dataset.sz); }, true);
  src.addEventListener('input', () => { if (cellSel && !gridAt(src.value, cellSel.s + 1 + Math.max(0, src.value.slice(cellSel.s).indexOf('{')))) cellSel = null; });

  // one strike tool (Zaher 2026-12-14): it strikes the whole number (٢٥, not one digit), the small result goes above in a numerator
  // and below in a denominator (شطب / شطب.تحت), and ↑ فوق / ↓ تحت in the bar under the box switch it by hand
  const DIG = /[0-9٠-٩٫]/;
  function fracSide(v, p){ let d = 0;
    for (let i = p - 1; i >= 0; i--){ const ch = v[i]; if (ch === '}') d++; else if (ch === '{'){ if (d){ d--; continue; }
      if (/كسر$/.test(v.slice(0, i))) return 'num';
      if (v[i - 1] === '}'){ let e = 0, j = i - 1; for (; j >= 0; j--){ if (v[j] === '}') e++; else if (v[j] === '{' && --e === 0) break; } if (j >= 0 && /كسر$/.test(v.slice(0, j))) return 'den'; } } }
    return ''; }
  function strikeAt(v, p){ const R = /شطب(\.?تحت)?\{/g; let m, out = null;
    while ((m = R.exec(v))){ if (/[ء-ي.]/.test(v[m.index - 1] || '')) continue; let d = 0, k = m.index + m[0].length - 1;
      for (let n = 0; k < v.length; k++){ if (v[k] === '{') d++; else if (v[k] === '}' && --d === 0){ if (++n === 2 || v[k + 1] !== '{') break; } }
      if (p > m.index && p <= k && (!out || m.index > out.s)) out = {s: m.index, n: m[0].length - 1, below: !!m[1]}; }
    return out; }
  window.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-ins="شطب{|}{}"],[data-ins="شطب.تحت{|}{}"]'); if (!b || !on || b.closest('.p2sec') && !window.__vpPass) return; /* from the options list (one tool with its options) */
    e.preventDefault(); e.stopImmediatePropagation();
    const v = src.value; let a = src.selectionStart, z = src.selectionEnd;
    if (a === z){ if (DIG.test(v[a - 1] || '') || DIG.test(v[a] || '')){ while (a > 0 && DIG.test(v[a - 1])) a--; while (z < v.length && DIG.test(v[z])) z++; } }
    else { while (a > 0 && DIG.test(v[a - 1]) && DIG.test(v[a])) a--; while (z < v.length && DIG.test(v[z]) && DIG.test(v[z - 1])) z++; }
    const num = v.slice(a, z), cmd = fracSide(v, a) === 'den' ? 'شطب.تحت' : 'شطب', t = cmd + '{' + (num || 'عدد') + '}{عدد}';
    src.focus(); src.setRangeText(t, a, z, 'end'); const h = num ? a + t.length - 4 : a + cmd.length + 1; src.setSelectionRange(h, h + 3); // the grey word is selected: typing replaces it
    src.dispatchEvent(new Event('input', {bubbles: true})); dirty = true; }, true);
  // the bar over a digit (a repeating decimal ٠٫٦ with a bar over ٦, Zaher 2026-12-15): the bar tool puts its line over what is selected,
  // or, with nothing selected, over the digit just before the cursor; else it starts an empty bar as before
  window.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-ins="خط{|}"]'); if (!b || !on || b.closest('.p2sec') && !window.__vpPass) return; /* from the options list (one tool with its options) */
    const v = src.value; let a = src.selectionStart, z = src.selectionEnd;
    if (a === z){ if (!/[0-9٠-٩]/.test(v[a - 1] || '')) return; a = a - 1; }
    else { if (/[0-9٠-٩]/.test(v.slice(a, z))){ while (a < z && /[\s,،٫.]/.test(v[a])) a++; while (z > a && /[\s,،٫.]/.test(v[z - 1])) z--; } // a selection that caught the decimal comma keeps the bar on the digits only (Zaher 2026-12-16)
      if (!v.slice(a, z).trim() || isHint(v.slice(a, z)) || /[{}]/.test(v.slice(a, z)) && !balanced(v.slice(a, z))) return; } // a grey word (inside brackets just inserted) is empty: a new bar with its own grey word (2026-12-29)
    e.preventDefault(); e.stopImmediatePropagation();
    const one = v.slice(a, z).replace(/^\u2060/, ''); if (one.length === 1 && v[a - 1] === '\u2060') a--; // a letter kept as writing becomes a symbol under the bar
    const t = 'خط{' + (one.length === 1 ? one : v.slice(a, z)) + '}'; src.focus(); src.setRangeText(t, a, z, 'end'); src.setSelectionRange(a + t.length, a + t.length);
    src.dispatchEvent(new Event('input', {bubbles: true})); dirty = true; }, true);
  function balanced(x){ let d = 0; for (const c of x){ if (c === '{') d++; else if (c === '}' && --d < 0) return false; } return !d; }
  const stb = document.createElement('span'); stb.className = 'vrcg vrcst'; stb.innerHTML = '<b>العدد الناتج</b><button data-st="up" title="فوق الشطب">↑ فوق</button><button data-st="dn" title="تحت الشطب">↓ تحت</button>'; rc.appendChild(stb);
  stb.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; e.stopPropagation(); const p = src.selectionStart, q = src.selectionEnd, S0 = strikeAt(src.value, p); if (!S0) return;
    const nm = b.dataset.st === 'dn' ? 'شطب.تحت' : 'شطب', d = nm.length - S0.n; if (!d) return;
    src.focus(); src.setRangeText(nm, S0.s, S0.s + S0.n, 'preserve'); src.setSelectionRange(p + d, q + d); src.dispatchEvent(new Event('input', {bubbles: true})); dirty = true; });

  // «عدد فوق عدد» {٤}↑{٢}: the small number above or under (↓) the big one (Zaher 2026-12-14)
  function ovAt(v, p){ let out = null; for (let k = 0; k < v.length; k++){ if ((v[k] !== '↑' && v[k] !== '↓') || v[k - 1] !== '}' || v[k + 1] !== '{') continue;
      let d = 0, a = k - 1; for (; a >= 0; a--){ if (v[a] === '}') d++; else if (v[a] === '{' && --d === 0) break; }
      d = 0; let z = k + 1; for (; z < v.length; z++){ if (v[z] === '{') d++; else if (v[z] === '}' && --d === 0) break; }
      if (p > a && p <= z && (!out || a > out.a)) out = {a, k, down: v[k] === '↓'}; }
    return out; }
  const ovb = document.createElement('span'); ovb.className = 'vrcg vrcst vrcov'; ovb.hidden = true; ovb.innerHTML = '<b>العدد الصغير</b><button data-ov="↑" title="الصغير فوق الكبير">↑ فوق</button><button data-ov="↓" title="الصغير تحت الكبير">↓ تحت</button>'; rc.appendChild(ovb);
  ovb.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; e.stopPropagation(); const p = src.selectionStart, q = src.selectionEnd, O = ovAt(src.value, p); if (!O || src.value[O.k] === b.dataset.ov) return;
    src.focus(); src.setRangeText(b.dataset.ov, O.k, O.k + 1, 'preserve'); src.setSelectionRange(p, q); src.dispatchEvent(new Event('input', {bubbles: true})); dirty = true; });
  { const rcSyncO = rcSync; rcSync = function(){ rcSyncO(); const show = on && rcFocus() && !B, O = show ? ovAt(src.value, src.selectionStart) : null; ovb.hidden = !O;
      if (O){ rc.hidden = false; ovb.querySelector('[data-ov="↑"]').classList.toggle('on', !O.down); ovb.querySelector('[data-ov="↓"]').classList.toggle('on', O.down); } }; }
  // ✎ beside «الأدوات» and «الرموز» (Zaher 2026-12-14): hide the tools / symbols never used — hidden, not deleted; ✎ again shows them all to bring one back
  (function hideEdit(){ const KEY = 'aeqv-hide', H = (() => { try { const o = JSON.parse(localStorage.getItem(KEY) || '{}'); return {tools: new Set(o.tools || []), syms: new Set(o.syms || [])}; } catch(e){ return {tools: new Set(), syms: new Set()}; } })();
    const ED = {tools: false, syms: false}, save = () => localStorage.setItem(KEY, JSON.stringify({tools: [...H.tools], syms: [...H.syms]}));
    // 2026-12-27: symbols that look the same became one button; it stays hidden only if all of them were hidden (once)
    if (!localStorage.getItem('aeqv-hide-tw')){ for (const T of Object.values(window.__symTwins || {})) if (T.length > 1 && H.syms.has(T[0]) && !T.every(c => H.syms.has(c))) H.syms.delete(T[0]); save(); localStorage.setItem('aeqv-hide-tw', '1'); }
    // drag a tool / symbol to a new place while editing (Zaher 2026-12-16); the order is kept in localStorage['aeqv-order'] = {tools: [data-ins…], syms: [symbol…]}
    const OK = 'aeqv-order', O = (() => { try { return JSON.parse(localStorage.getItem(OK) || '{}') || {}; } catch(e){ return {}; } })(), saveO = () => localStorage.setItem(OK, JSON.stringify(O));
    const keyOf = (sec, b) => sec === 'tools' ? b.dataset.ins : (b.dataset.ch || b.textContent);
    const items = s => [...s.querySelectorAll('.p2items button')].filter(b => b.classList.contains('ico') || b.classList.contains('sym'));
    const TIP = {tools: '✎ اضغط أداة لإخفائها أو إرجاعها، واسحبها لتغيير مكانها', syms: '✎ اضغط رمزًا لإخفائه أو إرجاعه، واسحبه لتغيير مكانه'};
    const PEN = '<path d="M11.5 3.5l3 3L7 14H4v-3z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>';
    const ICO = {tools: '<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">' + PEN + '<rect x="12" y="12" width="6" height="6" rx="1" fill="none" stroke="currentColor" stroke-width="1.2" stroke-dasharray="1.8 1.2"/></svg>',
      syms: '<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">' + PEN + '<text x="15" y="18.5" font-size="9" text-anchor="middle" fill="currentColor" font-family="sans-serif">±</text></svg>',
      done: '<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M4 10.5l4 4 8-9" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'};
    // in the ☰ menu as «تعديل الأدوات» / «تعديل الرموز» (Zaher 2026-12-14: no buttons outside); while editing a ✓ تم sits in the panel
    function topBtn(sec){ let e = document.querySelector('#appMenu .vis-hed[data-hsec="' + sec + '"]'); if (e) return e;
      const m = document.getElementById('appMenu'); if (!m) return null;
      e = document.createElement('button'); e.type = 'button'; e.setAttribute('role', 'menuitem'); e.className = 'vis-hed'; e.dataset.hsec = sec; e.dataset.act = 'ved' + sec;
      const prev = m.querySelector('.vis-hed[data-hsec="tools"]') || m.querySelector('[data-act="vclassic"]') || m.querySelector('[data-act="vcode"]') || m.querySelector('[data-act="tbl"]');
      if (prev) prev.after(e); else m.prepend(e); return e; }
    const LAB = {tools: 'تعديل الأدوات', syms: 'تعديل الرموز'};
    const apply = () => { document.querySelectorAll('.p2sec[data-sec]').forEach(s => { const sec = s.dataset.sec; if (!H[sec]) return;
        const e = topBtn(sec); // the two ✎ buttons sit up top beside ☰ (Zaher 2026-12-14), not in the panels
        if (e){ const l = ED[sec] ? '✓ إنهاء ' + LAB[sec] : LAB[sec]; if (e.textContent !== l) e.textContent = l; e.title = TIP[sec]; }
        let d = s.querySelector(':scope > .vis-done'); if (ED[sec] && !d){ d = document.createElement('button'); d.type = 'button'; d.className = 'vis-hed vis-done'; d.dataset.hsec = sec; d.innerHTML = ICO.done + '<span>تم</span>'; d.title = '✓ إنهاء ' + LAB[sec]; s.prepend(d); }
        if (!ED[sec] && d) d.remove();
        let r = s.querySelector(':scope > .vis-rst'); if (ED[sec] && !r && (O[sec] || []).length){ r = document.createElement('button'); r.type = 'button'; r.className = 'vis-rst'; r.dataset.hsec = sec; r.textContent = '↺ الترتيب الأصلي'; r.title = 'إرجاع ' + (sec === 'tools' ? 'الأدوات' : 'الرموز') + ' إلى ترتيبها الأصلي'; s.prepend(r); }
        if (r && (!ED[sec] || !(O[sec] || []).length)) r.remove();
        s.classList.toggle('vis-editing', ED[sec]);
        const ord = O[sec] || []; items(s).forEach(b => { const i = ord.indexOf(keyOf(sec, b)), o = !ord.length ? '' : String(i < 0 ? 9000 : i + 1); if (b.style.order !== o) b.style.order = o; });
        items(s).forEach(b => { const h = H[sec].has(keyOf(sec, b)); b.classList.toggle('vis-h', h && !ED[sec]); b.classList.toggle('vis-hx', h && ED[sec]); }); }); };
    let DR = null, eatClick = 0;
    const shown = s => items(s).filter(b => b.offsetParent).map((b, k) => [b, +getComputedStyle(b).order || 0, k]).sort((x, y) => x[1] - y[1] || x[2] - y[2]).map(x => x[0]);
    document.addEventListener('dragstart', e => { const s = e.target.closest && e.target.closest('.p2sec[data-sec]'); if (s && ED[s.dataset.sec]) e.preventDefault(); }, true);
    document.addEventListener('pointerdown', e => { if (e.button) return; const b = e.target.closest && e.target.closest('.p2sec[data-sec] .p2items button'); if (!b) return; const s = b.closest('.p2sec'); if (!ED[s.dataset.sec]) return;
      DR = {b, s, x: e.clientX, y: e.clientY, on: false}; }, true);
    document.addEventListener('pointermove', e => { if (!DR) return; const dx = e.clientX - DR.x, dy = e.clientY - DR.y;
      if (!DR.on && Math.hypot(dx, dy) < 5) return; DR.on = true; e.preventDefault();
      DR.b.classList.add('vis-drag'); DR.b.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
      DR.s.querySelectorAll('.vis-dl,.vis-dr').forEach(x => x.classList.remove('vis-dl', 'vis-dr'));
      const t = target(e); if (t) t.b.classList.add(t.after ? 'vis-dl' : 'vis-dr'); }, true);
    function target(e){ DR.b.style.pointerEvents = 'none'; const el = document.elementFromPoint(e.clientX, e.clientY); DR.b.style.pointerEvents = '';
      const b = el && el.closest && el.closest('.p2items button'); if (!b || b === DR.b || b.closest('.p2sec') !== DR.s || !items(DR.s).includes(b)) return null;
      const r = b.getBoundingClientRect(); return {b, after: e.clientX < r.left + r.width / 2}; } // right-to-left rows: the left half drops after it
    document.addEventListener('pointerup', e => { if (!DR) return; const D = DR; DR = null; if (!D.on) return;
      e.preventDefault(); eatClick = Date.now(); const t = (() => { DR = D; const r = target(e); DR = null; return r; })();
      D.b.classList.remove('vis-drag'); D.b.style.transform = ''; D.s.querySelectorAll('.vis-dl,.vis-dr').forEach(x => x.classList.remove('vis-dl', 'vis-dr'));
      if (!t) return; const sec = D.s.dataset.sec, list = shown(D.s).filter(b => b !== D.b), at = list.indexOf(t.b) + (t.after ? 1 : 0); list.splice(at, 0, D.b);
      const keys = list.map(b => keyOf(sec, b)), all = (O[sec] || []).slice(), slots = all.map((k, i) => keys.includes(k) ? i : -1).filter(i => i >= 0);
      let n = 0; slots.forEach(i => { all[i] = keys[n++]; }); // the moved tab keeps its places in the whole list
      while (n < keys.length) all.push(keys[n++]); O[sec] = all.filter((k, i) => all.indexOf(k) === i); saveO(); apply(); }, true);
    document.addEventListener('click', e => { if (Date.now() - eatClick < 400 && e.target.closest && e.target.closest('.p2items')){ e.preventDefault(); e.stopImmediatePropagation(); return; }
      const r = e.target.closest && e.target.closest('.vis-rst'); if (r){ e.preventDefault(); e.stopImmediatePropagation(); delete O[r.dataset.hsec]; saveO(); apply(); return; } }, true);
    document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('.vis-hed'); if (t){ e.preventDefault(); e.stopImmediatePropagation(); ED[t.dataset.hsec] = !ED[t.dataset.hsec]; apply(); const m = t.closest('[role="menu"]'); if (m && !m.hidden) setTimeout(() => document.body.click(), 0); return; }
      const b = e.target.closest && e.target.closest('.p2sec[data-sec] .p2items button'); if (!b) return; const s = b.closest('.p2sec'), sec = s.dataset.sec; if (!ED[sec]) return;
      e.preventDefault(); e.stopImmediatePropagation(); const k = keyOf(sec, b); if (!k) return; if (H[sec].has(k)) H[sec].delete(k); else H[sec].add(k); save(); apply(); }, true);
    new MutationObserver(() => apply()).observe(document.body, {childList: true, subtree: true}); setInterval(apply, 1000); apply(); })();
  // one mark tool, one arrow-with-writing tool, one brace tool (Zaher 2026-12-14): the kind and the place are buttons under the box
  const BKS = [['دائرية', 'قوس عادي', '( )'], ['مربعة', 'قوس مربع', '[ ]'], ['مجموعة', 'قوس مجموعة', '{ }'], ['مطلق', 'قيمة مطلقة', '| |'], ['معيار', 'معيار', '‖ ‖'], ['زاوية', 'قوس زاوية', '⟨ ⟩'], ['أرضية', 'أرضية', '⌊ ⌋'], ['سقف', 'سقف', '⌈ ⌉'], ['بلا', 'بلا قوس', '∅']];
  const FAM = [
    // قطعة.مستقيمة and شعاع draw like خط and متجه but say another meaning: they are kinds of their own, so a switch of
    // place or kind never turns a segment into an overline or a ray into a vector without it showing (Raqeem 0.4.0)
    {k: 'mark', rows: [['النوع', [['bar', 'خط (متممة، وسط)', '―'], ['seg', 'قطعة مستقيمة', '├┤'], ['ray', 'شعاع', '•→'], ['line', 'مستقيم', '↔'], ['vl', 'متجه ←', '←'], ['vr', 'متجه →', '→'], ['arc', 'قوس', '⌒'], ['ang', 'زاوية', '^'], ['tri', 'مثلث', '△']]], ['المكان', [['up', 'فوق', '↑ فوق'], ['dn', 'تحت', '↓ تحت']]]],
      names: {'bar,up': 'خط', 'bar,dn': 'تسطير', 'line,up': 'مستقيم', 'line,dn': 'مستقيم.تحت', 'vl,up': 'متجه', 'vl,dn': 'متجه.تحت', 'vr,up': 'متجه.يمين', 'vr,dn': 'متجه.يمين.تحت',
        'arc,up': 'قوس', 'arc,dn': 'قوس.تحت', 'ang,up': 'زاوية', 'ang,dn': 'زاوية.تحت', 'tri,up': 'مثلث', 'tri,dn': 'مثلث.تحت', 'seg,up': 'قطعة.مستقيمة', 'ray,up': 'شعاع'}},
    {k: 'xarr', rows: [['السهم', [['l', 'لليسار', '←'], ['r', 'لليمين', '→']]], ['الكتابة', [['up', 'فوق السهم', '↑ فوق'], ['dn', 'تحت السهم', '↓ تحت']]]],
      names: {'l,up': 'سهم', 'l,dn': 'سهم.تحت', 'r,up': 'سهم.يمين', 'r,dn': 'سهم.يمين.تحت'}},
    {k: 'brace', rows: [['الحاصرة', [['t', 'فوق', '↑ فوق'], ['b', 'تحت', '↓ تحت'], ['r', 'يمين', '→ يمين'], ['l', 'يسار', '← يسار']]]],
      names: {'t': 'حاصرة.فوق', 'b': 'حاصرة.تحت', 'r': 'حاصرة.يمين', 'l': 'حاصرة.يسار'}, alias: {'حاصرة': 't'}},
    {k: 'count', rows: [['النوع', [['c', 'توافيق', 'ق توافيق'], ['p', 'تباديل', 'ل تباديل'], ['b', 'توافيق بالأقواس', '( ) أقواس']]]], // one counting tool (Zaher 2026-12-14)
      names: {'c': 'توافيق', 'p': 'تباديل', 'b': 'توافيق.أقواس'}},
    {k: 'brk', rows: [['اليمين', BKS.map(([k, t, g]) => [k, t, '\u200E' + (g.split(' ')[1] || g) + '\u200E'])], ['اليسار', BKS.map(([k, t, g]) => [k, t, '\u200E' + g.split(' ')[0] + '\u200E'])]], /* one side only on each row (Zaher 2026-12-14) */ names: (() => { const o = {}; // any brackets around anything (Zaher 2026-12-14)
      for (const [r] of BKS) for (const [l] of BKS) o[r + ',' + l] = r === l ? (r === 'دائرية' ? 'أقواس' : 'أقواس.' + r) : 'أقواس.' + r + '.' + l; return o; })(), alias: {}}];
  { const f = FAM.find(x => x.k === 'brk'); for (const [r] of BKS){ f.alias['أقواس.' + r + '.' + r] = r + ',' + r; } f.alias['أقواس.دائرية'] = 'دائرية,دائرية'; }
  FAM.forEach(f => { f.of = {}; for (const [key, nm] of Object.entries(f.names)) f.of[nm] = key.split(','); for (const [nm, key] of Object.entries(f.alias || {})) f.of[nm] = key.split(','); });
  const VNAMES = FAM.flatMap(f => Object.keys(f.of)).sort((x, y) => y.length - x.length);
  const VRE = new RegExp('(' + VNAMES.map(x => x.replace(/\./g, '\\.')).join('|') + ')\\{', 'g');
  function varAt(v, p){ VRE.lastIndex = 0; let m, out = null;
    while ((m = VRE.exec(v))){ if (/[ء-ي.]/.test(v[m.index - 1] || '')) continue; let d = 0, k = m.index + m[1].length;
      for (let n = 0; k < v.length; k++){ if (v[k] === '{') d++; else if (v[k] === '}' && --d === 0){ if (++n === 2 || v[k + 1] !== '{') break; } }
      if (p > m.index && p <= k && (!out || m.index > out.s)) out = {s: m.index, name: m[1], f: FAM.find(f => f.of[m[1]])}; }
    return out; }
  const vb = document.createElement('span'); vb.className = 'vrcv'; rc.appendChild(vb); let vbKey = '';
  function vbSync(V0){ vb.hidden = !V0; if (!V0) return; const cur = V0.f.of[V0.name];
    if (vbKey !== V0.f.k){ vbKey = V0.f.k; vb.innerHTML = V0.f.rows.map((r, i) => '<span class="vrcg"><b>' + r[0] + '</b>' + r[1].map(([k, t, l]) => '<button data-vi="' + i + '" data-vk="' + k + '" title="' + t + '">' + l + '</button>').join('') + '</span>').join(''); }
    vb.querySelectorAll('button').forEach(b => { b.classList.toggle('on', cur[+b.dataset.vi] === b.dataset.vk);
      const key = cur.slice(); key[+b.dataset.vi] = b.dataset.vk; b.disabled = !V0.f.names[key.join(',')]; }); } // no such form (a segment under): not offered
  vb.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; e.stopPropagation(); const p = src.selectionStart, q = src.selectionEnd, V0 = varAt(src.value, p); if (!V0) return;
    const key = V0.f.of[V0.name].slice(); key[+b.dataset.vi] = b.dataset.vk; const nm = V0.f.names[key.join(',')]; if (!nm || nm === V0.name) return; const d = nm.length - V0.name.length;
    src.focus(); src.setRangeText(nm, V0.s, V0.s + V0.name.length, 'preserve'); src.setSelectionRange(p + d, q + d); src.dispatchEvent(new Event('input', {bubbles: true})); dirty = true; });
  const rcSync0 = rcSync; rcSync = function(){ rcSync0(); const show = on && rcFocus() && !B, V0 = show ? varAt(src.value, src.selectionStart) : null; vbSync(V0); if (V0) rc.hidden = false; };
  for (const [v, t] of [['خط{|}', 'علامة فوق الحروف أو تحتها: خط، مستقيم، سهم، قوس، زاوية، مثلث (النوع والمكان تحت المربع)'], ['سهم{|}', 'سهم بكتابة: الاتجاه ومكان الكتابة تحت المربع'], ['حاصرة.فوق{|}{}', 'حاصرة بكتابة: المكان فوق، تحت، يمين، يسار (تحت المربع)'], ['توافيق{|}{}', 'توافيق وتباديل: النوع تحت المربع (ق، ل، أقواس)']])
    document.querySelectorAll('[data-ins="' + v + '"]').forEach(x => { x.title = t; x.dataset.tip = t; });
  (function rcTick(){ rcSync(); requestAnimationFrame(rcTick); })();
  // objective table (Zaher 2026-12-14): the three layouts are one button (1 row → 2 rows → 4 rows, one choice in each),
  // the choice count list is gone; only in the 4-row layout ＋ / − under the table add or remove a choice
  (function tblOne(){ const lays = [...document.querySelectorAll('.tblbar [data-lay]')], N = document.getElementById('tblN'), PM = document.getElementById('tblPM');
    if (!lays.length || !N || !PM){ setTimeout(tblOne, 1000); return; }
    const byLay = Object.fromEntries(lays.map(b => [b.dataset.lay, b])), ORDER = ['row', 'grid', 'col'], TIP = {row: 'الخيارات في صف واحد', grid: 'الخيارات في صفين', col: 'خيار في كل صف (٤ صفوف، ＋ − تحت)'};
    const one = document.createElement('button'); one.type = 'button'; one.className = 'ib vis-lay1'; lays[0].before(one);
    const D = () => window.__tbl && window.__tbl.data ? window.__tbl.data() : {};
    const setN = n => { N.value = String(n); N.dispatchEvent(new Event('change', {bubbles: true})); };
    const sync = () => { const d = D(), mcq = d.kind === 'mcq', lay = mcq ? d.lay : 'row', b = byLay[lay];
      if (b && one.dataset.l1 !== lay){ one.dataset.l1 = lay; one.innerHTML = b.innerHTML; }
      one.setAttribute('aria-pressed', String(mcq)); one.title = one.dataset.tip = '▦ ' + TIP[lay] + ' · اضغط للتالي';
      const wantPM = d.kind === 'tf' || (mcq && d.lay === 'col'); if (PM.hidden === wantPM) PM.hidden = !wantPM; };
    one.addEventListener('click', () => { const d = D(); const nx = d.kind !== 'mcq' ? 'row' : ORDER[(ORDER.indexOf(d.lay) + 1) % 3];
      byLay[nx].click(); if (nx !== 'col' && D().n !== 4) setN(4); else if (nx === 'col' && D().n !== 4) setN(4); sync(); });
    const pm = (e, d1) => { const d = D(); if (d.kind !== 'mcq' || d.lay !== 'col') return; e.stopImmediatePropagation(); const n = Math.max(2, Math.min(6, d.n + d1)); if (n !== d.n) setN(n); sync(); };
    document.getElementById('tblAdd').addEventListener('click', e => pm(e, 1), true); document.getElementById('tblDel').addEventListener('click', e => pm(e, -1), true);
    setInterval(sync, 300); sync(); })();
  // Q or the question number, never both (Zaher 2026-12-14): one red field; typing Q gives the red Q, a number gives the number
  (function qOrNum(){ const Q = document.getElementById('tblQ'), I = document.getElementById('tblNum'); if (!Q || !I){ setTimeout(qOrNum, 1000); return; }
    const isQ = () => Q.getAttribute('aria-pressed') === 'true';
    I.title = I.dataset.tip = 'رقم السؤال، أو اكتب Q للـQ الحمراء'; I.classList.add('vis-qn');
    const EN = v => v.replace(/[٠-٩]/g, d => d.charCodeAt(0) - 0x660).replace(/[۰-۹]/g, d => d.charCodeAt(0) - 0x6F0);
    const AR = v => v.replace(/[0-9]/g, d => '٠١٢٣٤٥٦٧٨٩'[d]); // shown in Arabic-Indic digits ١٦ (Zaher 2026-12-14, replaces «always 1 2 3»); kept 1 2 3 inside
    I.addEventListener('input', () => setTimeout(() => { if (AR(I.value) !== I.value){ const a = I.selectionStart; I.value = AR(I.value); try { I.setSelectionRange(a, a); } catch(e){} } }, 0));
    I.addEventListener('input', e => { if (EN(I.value) !== I.value) I.value = EN(I.value); const v = I.value.trim();
      if (/^[qQ]$/.test(v)){ e.stopImmediatePropagation(); if (!isQ()) Q.click(); I.hidden = false; I.value = 'Q'; return; }
      if (isQ()){ Q.click(); I.hidden = false; I.value = v.replace(/[qQ]/g, ''); } }, true);
    setInterval(() => { if (I.hidden) I.hidden = false; if (document.activeElement !== I && isQ() && I.value !== 'Q') I.value = 'Q';
      if (!isQ() && document.activeElement !== I && AR(I.value) !== I.value) I.value = AR(I.value); }, 250); })();
  // the font weight and font type lists show a symbol when closed; the arrow opens the full names (Zaher 2026-12-14)
  // the size and spacing lists get the same face, so the whole row has one size, one arrow, one text size (Zaher 2026-12-14: «وحّد الأحجام»)
  (function fontFaces(){ const W = document.getElementById('weight'), F = document.getElementById('lf'), Z = document.getElementById('size'), L = document.getElementById('lsp'); if (!W || !F || !Z || !L){ setTimeout(fontFaces, 1000); return; }
    const FS = {'': 'Aa', 'نسخ': 'ن', 'علا': 'ع', 'رموز': '∑'}, opt = s => (s.options[s.selectedIndex] || {}).text || '';
    [[Z, s => ({t: opt(s), w: 400})], [W, s => ({t: 'B', w: s.value})], [F, s => ({t: FS[s.value] || 'Aa', w: 400, f: s.value === 'نسخ' ? '"UULA Naskh"' : s.value === 'رموز' ? '"UULA Maz1","UULA Sans"' : '"UULA Sans"'})],
     [L, s => ({t: opt(s).replace(/^↕\s*/, '') + ' ↕', w: 400})]].forEach(([s, face]) => {
      const box = document.createElement('span'), lab = document.createElement('span'), arr = document.createElement('span'); box.className = 'vsel'; lab.className = 'vsel-l'; arr.className = 'vsel-a';
      arr.innerHTML = '<svg viewBox="0 0 10 6" width="9" height="6"><path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      s.before(box); box.append(s, lab, arr);
      const sync = () => { const f = face(s); if (lab.textContent !== f.t) lab.textContent = f.t; lab.style.fontWeight = f.w; lab.style.fontFamily = f.f || ''; };
      s.addEventListener('change', sync); s.addEventListener('input', sync); setInterval(sync, 400); sync(); }); })();
  // a pasted picture goes into the cell being written (Zaher 2026-12-14), like 🖼 but from the clipboard
  window.addEventListener('paste', e => { if (!(window.__tbl && window.__tbl.on)) return; const cd = e.clipboardData; if (!cd) return;
    const f = [...(cd.files || [])].find(x => /^image\//.test(x.type)) || ([...(cd.items || [])].find(i => i.kind === 'file' && /^image\//.test(i.type)) || {getAsFile: () => null}).getAsFile();
    const inp = document.getElementById('tblImgFile'); if (!f || !inp) return; e.preventDefault(); e.stopImmediatePropagation();
    const dt = new DataTransfer(); dt.items.add(f); inp.files = dt.files; inp.dispatchEvent(new Event('change', {bubbles: true})); }, true);
  // a new objective table starts with its choices in one row (Zaher 2026-12-14)
  document.addEventListener('click', e => { if (!e.target.closest('[data-act="tbl"]')) return; setTimeout(() => { const d = window.__tbl && window.__tbl.data ? window.__tbl.data() : null;
    if (d && d.kind === 'mcq' && d.lay !== 'row' && !String(d.q || '').trim() && !(d.ch || []).some(c => String(c || '').trim()) && !Object.keys(d.img || {}).length){ const b = document.querySelector('.tblbar [data-lay="row"]'); if (b) b.click(); } }, 300); });
  // the pane keeps one fixed arrangement whatever its width (Zaher 2026-12-14): the page is laid out 530px wide,
  // centred when the pane is wider and scaled down (zoom) when it is narrower, so rows never reflow
  // no fixed width any more (Zaher 2026-12-15): the tool fills the pane, no zoom; but no button may move to another row, so the tools
  // and symbols keep a fixed number per row (11 and 13, as at 530px) and every row of buttons stays one line
  // only the top button row is shrunk (zoom) when the pane is narrower than it needs (480px), so its buttons never squeeze or wrap
  function fixWidth(){ const w = document.querySelector('.wrap'); if (!w) return; w.style.width = ''; w.style.maxWidth = 'none'; w.style.margin = ''; w.style.zoom = '';
    document.querySelectorAll('.symhead.tbar, .tblbar').forEach(tb => { const P = tb.closest('section') || tb.parentElement; if (!P || !tb.offsetParent) return; const cs = getComputedStyle(P); // the panel's own width (the bar's box can grow with the bar); the table panel's bar too
      const av = P.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), z = av < 480 ? (av / 480).toFixed(4) : '';
      if (tb.style.zoom !== z){ tb.style.zoom = z; tb.style.width = z ? '480px' : ''; tb.style.flex = z ? 'none' : ''; } }); }
  { const st = document.createElement('style'); st.textContent =
      'body.vis-lay .p2sec .grp.toolbar{display:grid!important;grid-template-columns:repeat(13,minmax(0,1fr));gap:4px;justify-items:center}'
    + 'body.vis-lay .p2sec.vis-tools .grp.toolbar{grid-template-columns:repeat(11,minmax(0,1fr))}'
    + 'body.vis-lay .p2sec .grp.toolbar>*{width:100%!important;min-width:0!important;max-width:30px;flex:none}'
    + 'body.vis-lay .p2sec.vis-tools .grp.toolbar>*{max-width:36px}'
    + 'body.vis-lay .p2sec.vis-tools .grp.toolbar{row-gap:3px}body.vis-lay .p2sec.vis-tools .grp.toolbar>*{max-width:32px;height:25px!important;min-height:0!important;padding:0!important}' // smaller tools so four whole rows show (Zaher 2026-12-16)
    + 'body.vis-lay .p2sec.vis-tools .grp.toolbar>* svg,body.vis-lay .p2sec.vis-tools .grp.toolbar>* canvas,body.vis-lay .p2sec.vis-tools .grp.toolbar>* img{max-height:15px!important;max-width:100%}'
    + 'body.vis-lay .p2chips{flex-wrap:nowrap!important;overflow:hidden}body.vis-lay .p2chips>*{flex-shrink:1;min-width:0}';
    document.head.appendChild(st); }
  { const bar = document.createElement('div'); bar.className = 'visact'; bar.dir = 'rtl';
    const place = () => { const after = document.getElementById('visRC') || document.getElementById('visGrip'); if (!after) return;
      if (after.nextElementSibling !== bar) after.after(bar);
      BOT.forEach((id, k) => { const e = document.getElementById(id); if (e && e.parentNode !== bar) bar.appendChild(e); });
      BOT.forEach(id => { const e = document.getElementById(id); if (e) bar.appendChild(e); }); };
    place(); setInterval(() => { const ok = BOT.every((id, k) => { const e = document.getElementById(id); return !e || e.parentNode === bar; }); const r = document.getElementById('visRC') || document.getElementById('visGrip'); if (!ok || (r && r.nextElementSibling !== bar)) place(); }, 500); }
  // an icon beside every ☰ item, drawn like UULA Toolkit's menu icons (24px grid, stroke 2) (Zaher 2026-12-14)
  { const I = {tbl: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M3 14.5h18M12 9v11"/>',
      vcode: '<path d="M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16"/>', vclassic: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
      ai: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 16l.7 1.8 1.8.7-1.8.7L19 21l-.7-1.8-1.8-.7 1.8-.7z"/>',
      upd: '<path d="M20 11a8 8 0 0 0-14.9-3.5L4 9"/><path d="M4 4v5h5"/><path d="M4 13a8 8 0 0 0 14.9 3.5L20 15"/><path d="M20 20v-5h-5"/>',
      vedtools: '<path d="M14.5 4.5l3 3L9 16H6v-3z"/><rect x="14" y="14" width="7" height="7" rx="1" stroke-dasharray="2 1.6"/>', vedsyms: '<path d="M14.5 4.5l3 3L9 16H6v-3z"/><path d="M18 13v6M15 16h6M15 21h6"/>',
      about: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5h.01"/>'};
    const st = document.createElement('style'); st.textContent = '.vmi{display:flex!important;align-items:center;gap:8px}.vmi::before{content:"";flex:none;width:15px;height:15px;background:currentColor;-webkit-mask:var(--vmi) center/contain no-repeat;mask:var(--vmi) center/contain no-repeat}'; document.head.appendChild(st);
    const put = () => { document.querySelectorAll('#appMenu [role="menuitem"]').forEach(el => { if (el.classList.contains('tki') || el.classList.contains('vmi')) return;
      const k = el.dataset.act || (el.id === 'chkUpd' || /تحديث/.test(el.textContent) ? 'upd' : /حول/.test(el.textContent) ? 'about' : ''); if (!I[k]) return;
      const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="black" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + I[k] + '</svg>';
      el.classList.add('vmi'); el.style.setProperty('--vmi', 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")'); }); };
    put(); setInterval(put, 1000); }
  window.addEventListener('resize', fixWidth); setInterval(fixWidth, 1000); fixWidth();
  setInterval(() => document.querySelectorAll('.symhead.tbar>.iconbar>.ibg, .symhead.tbar>.airow').forEach(g => g.style.setProperty('--n', [...g.children].filter(x => x.offsetParent).length || 1)), 800); // each toolbar group grows by its number of buttons

  // one graph tool (Zaher 2026-12-14): the other graph buttons open the same editor, so they are hidden here
  const MERGED = ['تمثيل.بياني.ربع.أول{|}', 'شبكة{|}', 'شبكة.ربع.أول{|}', 'شبكة.علاقة{|}', 'جدول.داخلي{| & & ; & & }', 'جدول.عنوان{| & & ; & & ; & & }', 'جدول.قيم{س & | & & ; ص & & & }', 'فن.ثلاثي{|}', 'خط.أعداد.حل{|}', 'شطب.تحت{|}{}', 'محدد{| & ; & }', 'ترتيب{| & & ; & & ; & & }', 'قواعد{| & ; & }', 'تسطير{|}', 'مستقيم{|}', 'متجه{|}', 'قوس{|}', 'مثلث{|}', 'زاوية{|}', 'سهم.يمين{|}', 'حاصرة.تحت{|}{}', 'حاصرة.يمين{|}{}', 'حاصرة.يسار{|}{}', 'تباديل{|}{}', 'توافيق.أقواس{|}{}'];
  // one tools list (Zaher 2026-12-14): no tool sub-tabs, all tools in one list sorted by kind (fractions, roots, powers, absolute value, geometry, …)
  const TORDER = ['كسر{|}{}', 'جذر{|}', 'جذر[٣]{|}', 'جذر[|]{}', '^{|}', '_{|}', "'", '|‸|', 'أقواس{|}', 'مربع{|}', 'دائرة{|}', 'شطب{|}{}', '{|}↑{}', 'خط{|}', 'تسطير{|}', 'قبعة{|}', 'تمييز{|}', 'تكرار{|}',
    'عمودي{| ; ; }', 'عمودي{| ; − ; }', 'ضرب.رأسي{| ; ; }', 'قسمة{|}{}{}{}', 'تحليل.رأسي{|}', 'تحليل.شجرة{|}',
    'نها{|}', 'مجموع{|}{}', 'تكامل{|}{}', 'توافيق{|}{}', 'تباديل{|}{}', 'توافيق.أقواس{|}{}',
    'مصفوفة{| & ; & }', 'نظام{| ; }', 'جدول{| & & ; & & }', 'سهم{|}', 'حاصرة.فوق{|}{}',
    'فن{|}', 'مخطط.سهمي{|}', 'مخطط.سهمي.مجموعتين{|}', 'شجرة.احتمالات{|}', 'تمثيل.بياني{|}', 'خط.أعداد{|}', 'مدرج.تكراري{|}'];
  // ---------- one tool with its options (Zaher 2026-12-16: «أضغط عليها يطلع لي الخيارات كلها»; and every tool that fits, without asking) ----------
  // a family's head stays in the panel with a small corner mark; a click opens a list of all its kinds, each one inserts its own command
  // [insert, name, icon of (data-ins), css transform of that icon]
  const POP = {
    'جذر{|}': [['جذر{|}', 'جذر تربيعي'], ['جذر[٣]{|}', 'جذر تكعيبي'], ['جذر[|]{}', 'جذر نوني']],
    '^{|}': [['^{|}', 'أس (فوق)'], ['_{|}', 'دليل (تحت)']],
    'أقواس{|}': [['أقواس{|}', 'أقواس']],
    'مربع{|}': [['مربع{|}', 'مربع حول الناتج'], ['دائرة{|}', 'دائرة حول عدد أو حرف'], ['تمييز{|}', 'تمييز بلون خلفية']],
    'شطب{|}{}': [['شطب{|}{}', 'شطب والناتج فوق'], ['شطب.تحت{|}{}', 'شطب والناتج تحت']],
    '{|}↑{}': [['{|}↑{}', 'عدد صغير فوق عدد'], ['{|}↓{}', 'عدد صغير تحت عدد', '{|}↑{}', 'scaleY(-1)']], // its own tool (Zaher 2026-12-16)
    'خط{|}': [['خط{|}', 'خط فوق (مكمّل، وسط)'], ['قطعة.مستقيمة{|}', 'قطعة مستقيمة', 'خط{|}'], ['مستقيم{|}', 'مستقيم'], ['شعاع{|}', 'شعاع', 'متجه{|}'], ['متجه{|}', 'متجه ←'], ['متجه.يمين{|}', 'متجه →', 'متجه{|}', 'scaleX(-1)'],
      ['قوس{|}', 'قوس'], ['زاوية{|}', 'زاوية'], ['مثلث{|}', 'مثلث'], ['قبعة{|}', 'قبعة ^']],
    'تسطير{|}': [['تسطير{|}', 'خط تحت'], ['مستقيم.تحت{|}', 'مستقيم تحت', 'مستقيم{|}', 'scaleY(-1)'], ['متجه.تحت{|}', 'سهم ← تحت', 'متجه{|}', 'scaleY(-1)'], ['متجه.يمين.تحت{|}', 'سهم → تحت', 'متجه{|}', 'scale(-1,-1)']] /* قوس/زاوية/مثلث تحت: no use (Zaher 2026-12-16), the codes still draw */,
    'عمودي{| ; ; }': [['عمودي{| ; ; }', 'جمع رأسي'], ['عمودي{| ; − ; }', 'طرح رأسي'], ['ضرب.رأسي{| ; ; }', 'ضرب رأسي'], ['قسمة{|}{}{}{}', 'قسمة مطولة']],
    'تحليل.رأسي{|}': [['تحليل.رأسي{|}', 'تحليل بالأعمدة'], ['تحليل.شجرة{|}', 'تحليل بالشجرة']],
    'توافيق{|}{}': [['توافيق{|}{}', 'توافيق ق'], ['تباديل{|}{}', 'تباديل ل'], ['توافيق.أقواس{|}{}', 'توافيق بالأقواس']],
    'مصفوفة{| & ; & }': [['مصفوفة{| & ; & }', 'مصفوفة [ ]'], ['محدد{| & ; & }', 'محدد | |'], ['ترتيب{| & & ; & & ; & & }', 'أعداد مرتبة بلا أقواس']],
    'نظام{| ; }': [['نظام{| ; }', 'نظام معادلات {'], ['قواعد{| & ; & }', 'دالة متعددة القواعد']],
    'جدول{| & & ; & & }': [['جدول{| & & ; & & }', 'جدول'], ['جدول.عنوان{| & & ; & & ; & & }', 'جدول بصف عنوان'], ['جدول.قيم{س & | & & ; ص & & & }', 'جدول قيم (عمود عنوان)'], ['جدول.داخلي{| & & ; & & }', 'جدول بلا إطار خارجي']],
    'سهم{|}': [['سهم{|}', 'سهم ← والكتابة فوقه'], ['سهم.يمين{|}', 'سهم → والكتابة فوقه'], ['سهم.تحت{|}', 'سهم ← والكتابة تحته', 'سهم{|}', 'scaleY(-1)'], ['سهم.يمين.تحت{|}', 'سهم → والكتابة تحته', 'سهم.يمين{|}', 'scaleY(-1)']],
    'حاصرة.فوق{|}{}': [['حاصرة.فوق{|}{}', 'حاصرة فوق'], ['حاصرة.تحت{|}{}', 'حاصرة تحت'], ['حاصرة.يمين{|}{}', 'حاصرة يمين'], ['حاصرة.يسار{|}{}', 'حاصرة يسار']],
    'فن{|}': [['فن{|}', 'فن (مجموعتان)'], ['فن.ثلاثي{|}', 'فن (ثلاث مجموعات)']],
    'مخطط.سهمي{|}': [['مخطط.سهمي{|}', 'مخطط سهمي (مجموعة)'], ['مخطط.سهمي.مجموعتين{|}', 'مخطط سهمي (مجموعتان)']],
    'مدرج.تكراري{|}': [['مدرج.تكراري{|}', 'مدرج تكراري'], ['مضلع.تكراري{|}', 'مضلع تكراري'], ['منحنى.متجمع{|}', 'منحنى متجمع والوسيط'], ['أعمدة{|}', 'أعمدة بأسماء'], ['خط.منكسر{|}', 'خط منكسر'], ['انتشار{|}', 'انتشار'], ['صندوق{|}', 'صندوق بعارضتين'], ['قطاعات{|}', 'قطاعات دائرية'], ['دوارة{|}', 'قرص دوّار'], ['منحنى.طبيعي{|}', 'منحنى طبيعي'], ['قائمة.مرتبة{|}', 'قيم مرتبة بدوائر وأسماء']]}; // statistics charts (gap group 6)
  const POPHID = Object.entries(POP).flatMap(([h, it]) => it.map(x => x[0]).filter(x => x !== h && !POP[x]));
  POPHID.forEach(x => { if (!MERGED.includes(x)) MERGED.push(x); });
  for (const h of Object.keys(POP)){ const k = MERGED.indexOf(h); if (k >= 0) MERGED.splice(k, 1); }
  { const pop = document.createElement('div'); pop.id = 'visPop'; pop.hidden = true; pop.dir = 'rtl'; document.body.appendChild(pop); let head = null;
    const icoOf = (ins, tf) => { const b = document.querySelector('button.ico[data-ins="' + (ins || '').replace(/"/g, '\\"') + '"]'); return b ? '<span class="vpi"' + (tf ? ' style="transform:' + tf + '"' : '') + '>' + b.innerHTML + '</span>' : '<span class="vpi"></span>'; };
    const close = () => { pop.hidden = true; if (head) head.classList.remove('vpop-on'); head = null; };
    function open(b){ const it = POP[b.dataset.ins]; head = b; b.classList.add('vpop-on');
      if (b.dataset.ins === 'أقواس{|}'){ const BR = {r: 'دائرية', l: 'دائرية'}; // brackets (Zaher 2026-12-16): pick the right one and the left one, then insert
        const row = (k, t, side) => '<div class="vpbr"><b>' + t + '</b>' + BKS.map(([n, nm, g]) => '<button type="button" data-bs="' + side + '" data-bk="' + n + '" title="' + nm + '">\u200E' + (n === 'بلا' ? g : side === 'r' ? (g.split(' ')[1] || g) : g.split(' ')[0]) + '\u200E</button>').join('') + '</div>';
        pop.innerHTML = row('r', 'اليمين', 'r') + row('l', 'اليسار', 'l') + '<div class="vpbr vpgo"><button type="button" data-bgo="1">✓ إدراج</button></div>'; pop.classList.remove('two'); pop.classList.add('brk');
        const sync = () => pop.querySelectorAll('[data-bk]').forEach(x => x.classList.toggle('on', BR[x.dataset.bs] === x.dataset.bk)); sync();
        pop.onclick = e => { const x = e.target.closest('button'); if (!x) return; e.stopPropagation();
          if (x.dataset.bk){ BR[x.dataset.bs] = x.dataset.bk; sync(); return; }
          if (x.dataset.bgo){ const f = FAM.find(q => q.k === 'brk'), nm = f.names[BR.r + ',' + BR.l]; const h = head; close();
            if (nm === 'أقواس'){ pass = window.__vpPass = true; try { h.click(); } finally { pass = window.__vpPass = false; } } else { const I = window.__aeqIn; if (I && I.insert) I.insert(nm + '{|}'); } } };
        pop.hidden = false; place(b); return; }
      pop.onclick = null; pop.classList.remove('brk');
      pop.innerHTML = it.map(([ins, nm, from, tf]) => '<button type="button" data-pi="' + ins.replace(/"/g, '&quot;') + '" title="' + nm + '">' + icoOf(from || ins, tf) + '<span>' + nm + '</span></button>').join('');
      pop.classList.toggle('two', it.length > 5); pop.hidden = false; place(b); }
    function place(b){ const r = b.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
      let x = r.right - w; if (x < 4) x = 4; if (x + w > innerWidth - 4) x = innerWidth - 4 - w; let y = r.bottom + 3; if (y + h > innerHeight - 4) y = Math.max(4, r.top - 3 - h);
      pop.style.left = x + 'px'; pop.style.top = y + 'px'; }
    let pass = false; window.addEventListener('click', e => { const b = e.target.closest && e.target.closest('.p2sec button.ico[data-ins]');
      if (pass || !b || !POP[b.dataset.ins] || !document.body.classList.contains('vis-lay') || b.closest('.vis-editing')) return;
      e.stopImmediatePropagation(); e.preventDefault(); if (head === b) close(); else open(b); }, true);
    pop.addEventListener('mousedown', e => e.preventDefault());
    pop.addEventListener('click', e => { const b = e.target.closest('button[data-pi]'); if (!b) return; const ins = b.dataset.pi, h = head; close();
      const own = h && ins === h.dataset.ins ? h : [...document.querySelectorAll('.p2sec button.ico[data-ins]')].find(x => x.dataset.ins === ins);
      if (own){ pass = window.__vpPass = true; try { own.click(); } finally { pass = window.__vpPass = false; } return; } // the tool's own click (the smart strike / overline stay)
      const I = window.__aeqIn; if (I && I.insert) I.insert(ins); });
    document.addEventListener('pointerdown', e => { if (!pop.hidden && !pop.contains(e.target) && !(head && head.contains(e.target))) close(); }, true);
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !pop.hidden) close(); });
    window.addEventListener('resize', close);
    const mark = () => document.querySelectorAll('.p2sec button.ico[data-ins]').forEach(b => { const f = !!POP[b.dataset.ins]; b.classList.toggle('vfam', f); if (f){ const t = POP[b.dataset.ins].map(x => x[1]).join('، '); if (!b.dataset.vft){ b.dataset.vft = 1; b.title = (b.title ? b.title + ' · ' : '') + '▾ ' + t; } } });
    let mq = 0; mark(); new MutationObserver(() => { if (!mq) mq = requestAnimationFrame(() => { mq = 0; mark(); }); }).observe(document.querySelector('.pal2') || document.body, {childList: true, subtree: true}); }
  { const q = v => '[data-ins="' + v.replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"]', st = document.createElement('style');
    st.textContent = 'body.vis-lay :is(' + MERGED.map(q).join(',') + '){display:none!important}\n'
      + 'body.vis-lay .p2sec [data-ins]{order:99}\n' + TORDER.map((v, k) => 'body.vis-lay .p2sec ' + q(v) + '{order:' + (k + 1) + '}').join('\n') + '\n'
      + 'body.vis-lay .p2sec.vis-tools .p2strip .p2chip{display:none}';
    document.head.appendChild(st);
    const toolsAll = () => { const sec = document.querySelector('.p2sec'); if (!sec) return; const chips = sec.querySelectorAll('.p2strip .p2chip'); if (!chips.length) return;
      sec.classList.add('vis-tools'); chips[0].classList.add('vis-all'); if (chips[0].getAttribute('aria-pressed') !== 'true') chips[0].click(); };
    toolsAll(); setInterval(toolsAll, 1000); }

  // ---------- start ----------
  document.body.classList.add('vis-lay'); // the fixed layout holds in both modes, code mode too (Zaher 2026-12-14)
  document.body.classList.toggle('vis-on', on); setMode(on);
  requestAnimationFrame(tick);
  window.__aeqVis = { get on(){ return on; }, setMode, stops: () => S && S.stops, caretAt };
})();

// ---------- row height beside each row of the choice table (Zaher 2026-12-14: «أتحكم بكل صف بشكل مستقل») ----------
(() => {
  const cv = document.getElementById('tblCv'), box = document.getElementById('tblBox'); if (!cv || !box) return;
  const w = document.createElement('div'); w.className = 'vrowsw'; cv.parentNode.insertBefore(w, cv); w.appendChild(cv);
  const lay = document.createElement('div'); lay.className = 'vrows'; w.appendChild(lay);
  const foot = document.createElement('div'); foot.className = 'vtblfoot'; w.after(foot);
  const pm = document.getElementById('tblPM'); if (pm) foot.appendChild(pm);
  const hl = document.createElement('span'); hl.className = 'vtblh'; w.appendChild(hl); // floats over the table while its size changes, then fades (Zaher 2026-12-14)
  let hlT = 0, hlOn = false; const flash = () => { hlOn = true; last = ''; clearTimeout(hlT); hlT = setTimeout(() => { hlOn = false; hl.classList.remove('on'); }, 1500); };
  box.addEventListener('change', e => { if (e.target.id === 'tblW' || e.target.id === 'tblH' || e.target.id === 'tblN') flash(); });
  box.addEventListener('click', e => { if (e.target.closest('.vrowb, #tblEq, #tblAdd, #tblDel, .tblpm .ib, .vis-lay1')) flash(); }, true);
  let last = '';
  const mk = (g, d, t) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'vrowb'; b.textContent = t;
    b.title = d > 0 ? '↕ ＋ ارتفاع هذا الصف' : '↕ − ارتفاع هذا الصف';
    b.addEventListener('mousedown', e => e.preventDefault());
    b.addEventListener('click', e => { e.stopPropagation(); window.__tbl.rowStep(g.dataset.k, d); last = ''; sync(); }); return b; };
  function sync(){
    if (box.hidden || !window.__tbl || !window.__tbl.rows) return;
    const R = window.__tbl.rows(); if (!R || !cv.clientHeight) return;
    const k = cv.clientHeight / (R.H + .67), o = cv.offsetTop, sig = cv.clientHeight + '|' + o + '|' + R.cur + '|' + JSON.stringify(R.rows);
    if (sig === last) return; last = sig;
    { const wv = document.getElementById('tblW'); hl.textContent = '↔ ' + ((R.W + .67) / 96 * 2.54).toFixed(2) + '   ↕ ' + ((R.H + .67) / 96 * 2.54).toFixed(2); if (hlOn) hl.classList.add('on'); }
    while (lay.children.length > R.rows.length) lay.lastChild.remove();
    R.rows.forEach((r, i) => { let g = lay.children[i];
      if (!g){ g = document.createElement('div'); g.className = 'vrowg'; g.append(mk(g, 3, '＋'), mk(g, -3, '−')); lay.appendChild(g); }
      g.dataset.k = r.key; g.hidden = r.key !== R.cur; g.style.top = (o + (r.y + .33) * k) + 'px'; g.style.height = r.h * k + 'px'; });
  }
  setInterval(sync, 150);
  // ☰= every row as tall as the tallest one (Zaher 2026-12-14)
  const tb = document.getElementById('tblH'); if (tb){ const eq = document.createElement('button'); eq.type = 'button'; eq.className = 'ib'; eq.id = 'tblEq';
    eq.dataset.tip = '☰ كل الصفوف بنفس الارتفاع (مثل أطولها)'; eq.setAttribute('aria-label', 'توحيد ارتفاع الصفوف');
    eq.innerHTML = '<svg viewBox="0 0 20 20" width="17" height="17" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><rect x="3" y="3" width="14" height="14" rx="1.5"/><path d="M3 7.7h14M3 12.3h14"/></svg>';
    tb.after(eq);
    eq.addEventListener('click', () => { for (let n = 0; n < 4; n++){ const R = window.__tbl.rows(); if (!R) return; const mx = Math.max(...R.rows.map(r => r.h));
        const todo = R.rows.filter(r => mx - r.h > .3); if (!todo.length) break; todo.forEach(r => window.__tbl.rowStep(r.key, (mx - r.h) / 2)); } last = ''; sync(); }); }
})();
// an error that stays (Zaher 2026-12-14: «يقولي خطأ، وما في شي واضح بالشاشة»): after 2.5 s the code itself shows under the picture,
// with the bad character, and the old picture is dimmed; it goes away as soon as the code is right again
(function(){ const src = document.getElementById('src'); if (!src) return; let t0 = 0;
  setInterval(() => { const bad = src.classList.contains('bad') && !!src.value.trim(); if (!bad){ t0 = 0; document.body.classList.remove('vis-bad'); return; }
    if (!t0) t0 = Date.now(); if (Date.now() - t0 > 2500) document.body.classList.add('vis-bad'); }, 400);
  document.getElementById('err').addEventListener('click', e => { if (e.target.closest('button')) document.body.classList.add('vis-bad'); }, true); })();
// top bar ends (Zaher 2026-12-15): undo/redo at the far left, «ترقيم» at the far right. Each sits in its own .iconbar so the bar's button sizes still apply
(function(){ const bar = document.querySelector('.symhead.tbar'), u = document.getElementById('undoBtn'), nb = document.getElementById('numBtn'); if (!bar || !u) return;
  const edge = (cls, g) => { const w = document.createElement('span'); w.className = 'iconbar ' + cls; w.append(g); bar.append(w); return w; };
  const ug = u.closest('.ibg'); if (ug) edge('vundo', ug);
  const lw = nb && nb.closest('.lswrap'), aw = document.querySelector('.symhead.tbar .alwrap:not(.lswrap)');
  if (lw){ const g = document.createElement('span'); g.className = 'ibg'; g.append(lw); if (aw) g.append(aw); edge('vnum', g); } })();
// order from the right (Zaher 2026-12-15, his picture): ترقيم، المحاذاة | اللون 12 B Aa 1↕، نسخ قص لصق مسح | السجل ⇄أب | الخلفية الإطار | ↷ ↶
// «السابقة» (Zaher 2026-12-16: it opened off the panel's left edge after the top bar moved): keep its list inside the pane
(function(){ const hb = document.getElementById('histBtn'), h = document.getElementById('hist'); if (!hb || !h) return;
  const fit = () => { if (h.hidden) return; if (h.parentNode !== document.body) document.body.appendChild(h); /* out of the zoomed top bar */ const r = hb.getBoundingClientRect(); h.style.position = 'fixed'; h.style.insetInlineStart = 'auto';
    const w = Math.min(h.offsetWidth, innerWidth - 8); h.style.width = w + 'px'; h.style.top = (r.bottom + 4) + 'px';
    h.style.left = Math.max(4, Math.min(innerWidth - w - 4, r.left + r.width / 2 - w / 2)) + 'px'; h.style.right = 'auto'; };
  hb.addEventListener('click', () => setTimeout(fit, 0)); window.addEventListener('resize', fit); })();
// ▾ beside «الرموز»: a click hides the symbols list, again shows it; kept for the next opening (Zaher 2026-12-20)
(function(){ const K = 'aeqv-symfold', B = document.body;
  const set = f => { B.classList.toggle('vis-symfold', f); try { localStorage.setItem(K, f ? '1' : '0'); } catch(e){}
    document.querySelectorAll('.p2head[data-sec="syms"]').forEach(h => { h.setAttribute('aria-expanded', String(!f)); h.title = f ? '▸ إظهار الرموز' : '▾ إخفاء الرموز'; }); };
  let f = false; try { f = localStorage.getItem(K) === '1'; } catch(e){} set(f);
  document.addEventListener('click', e => { const h = e.target.closest && e.target.closest('.p2head[data-sec="syms"]'); if (!h) return;
    e.preventDefault(); e.stopPropagation(); set(!B.classList.contains('vis-symfold')); window.dispatchEvent(new Event('resize')); }, true); })();
// the insert button acts on the press itself (Zaher 2026-12-20: «زر الإدراج أحيانًا لا يشتغل إلا بضغطة ثانية»): in the Office pane on Mac the press
// could leave the writing box (blur), close an editor or move the row before the click arrived, so the click was lost. The press keeps the focus where
// it is and inserts at once; the click that follows it is not counted twice. Enter / ⌘ Enter / keyboard clicks still work as before.
(() => { let downAt = 0, own = false;
  document.addEventListener('mousedown', e => { const b = e.target.closest && e.target.closest('#insertDoc'); if (!b || e.button !== 0 || b.disabled) return;
    e.preventDefault(); downAt = Date.now(); own = true; try { b.click(); } finally { own = false; } }, true);
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('#insertDoc'); if (!b || own) return;
    if (e.detail > 0 && Date.now() - downAt < 2000){ downAt = 0; e.preventDefault(); e.stopImmediatePropagation(); } }, true); })();
// the alignment / numbering menus open toward the inside of the pane (Zaher 2026-12-20: «المحاذاة لا تعمل» — the menu opened past the right edge, out of sight)
(function(){ const fit = p => { if (p.hidden) return; p.style.left = p.style.right = ''; const w = p.parentNode.getBoundingClientRect(), mid = (w.left + w.right) / 2;
    if (mid > innerWidth / 2){ p.style.left = 'auto'; p.style.right = '0'; } else { p.style.left = '0'; p.style.right = 'auto'; }
    const r = p.getBoundingClientRect(); if (r.left < 2) p.style.right = (parseFloat(p.style.right) || 0) + r.left - 2 + 'px'; };
  for (const p of document.querySelectorAll('.alpop')) new MutationObserver(() => fit(p)).observe(p, {attributes: true, attributeFilter: ['hidden']}); })();
