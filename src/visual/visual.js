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

  function setMode(v){ on = v; localStorage.setItem(MODE_KEY, v ? 'vis' : 'code');
    document.body.classList.toggle('vis-on', on);
    btn.title = on ? '</> كتابة بالكود' : '▦ كتابة مرئية'; btn.setAttribute('aria-label', btn.title); btn.setAttribute('aria-pressed', on ? 'false' : 'true');
    dirty = true; if (on) src.focus(); }
  btn.addEventListener('mousedown', e => e.preventDefault());
  btn.addEventListener('click', () => setMode(!on));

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
      put(h.o0, h.x + h.w, h.y, h.h, r);   // right to left: the start of a piece is its right edge
      put(h.o1, h.x, h.y, h.h, r + .5);
      if (!h.leaf) continue;
      const seg = text.slice(h.o0, h.o1), n = seg.length;
      if (isHint(seg)){ h.hint = true; continue; }
      if (n > 1 && NUM.test(seg)) for (let k = 1; k < n; k++) put(h.o0 + k, h.x + h.w * k / n, h.y, h.h, r);       // numbers read left to right
      else if (n > 1 && WORD.test(seg)) for (let k = 1; k < n; k++) put(h.o0 + k, h.x + h.w * (1 - k / n), h.y, h.h, r);
      else { const m = /^(?:نص|رمز)\{([^{}]*)\}$/.exec(seg); // نص{…}: the caret walks through the words
        if (m){ const a = h.o0 + seg.indexOf('{') + 1, L = m[1].length;
          for (let k = 0; k <= L; k++) put(a + k, h.x + h.w * (1 - (L ? k / L : .5)), h.y, h.h, r - 1); } }
    }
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
    if (!on || !st.lastW) return;
    const sz = st.pt * 96 / 72; zoom = Math.max(1.4, Math.min(3.2, 30 / sz));
    const W = st.lastW * zoom, Hh = st.lastH * zoom, dpr = window.devicePixelRatio || 1;
    const cw = Math.ceil(W * dpr), ch = Math.ceil(Hh * dpr);
    if (cv.width !== cw || cv.height !== ch){ cv.width = cw; cv.height = ch; }
    cv.style.width = W + 'px'; cv.style.height = Hh + 'px';
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cw, ch); g.setTransform(dpr * zoom, 0, 0, dpr * zoom, 0, 0);
    const focused = document.activeElement === src;
    { const h = (st.color || '#000').replace('#', ''), L = .299 * parseInt(h.slice(0, 2), 16) + .587 * parseInt(h.slice(2, 4), 16) + .114 * parseInt(h.slice(4, 6), 16);
      box.classList.toggle('dark', L > 200); } // white writing: a dark box, as in the preview
    const a = src.selectionStart, b = src.selectionEnd;
    // selection: the biggest pieces fully inside it
    if (S && a !== b && text === src.value){
      const ins = S.H.filter(h => !h.ph && h.o0 >= a && h.o1 <= b && h.o1 > h.o0);
      const top = ins.filter(h => !ins.some(o => o !== h && o.o0 <= h.o0 && o.o1 >= h.o1 && (o.o1 - o.o0) > (h.o1 - h.o0)));
      g.fillStyle = focused ? 'rgba(31,113,222,.22)' : 'rgba(120,130,145,.18)';
      for (const h of top) g.fillRect(h.x, h.y, h.w, h.h);
      // a placeholder word (عدد، بسط…) chosen by a tool: the pieces drawn there
      if (!top.length){ const ph2 = S.H.filter(h => h.o0 < b && h.o1 > a && h.leaf); for (const h of ph2) g.fillRect(h.x, h.y, h.w, h.h); }
    }
    g.drawImage(pv, 0, 0, st.lastW, st.lastH);
    if (S && focused && a === b && text === src.value && (Date.now() - blinkT) % 1060 < 600){
      const c = caretAt(a);
      if (c){ g.fillStyle = '#1f71de'; const t = 1.6 / zoom; g.fillRect(c.x - t/2, c.y - 1/zoom, t, c.h + 2/zoom); keepInView(c); }
    }
    // the structure the caret is in: a light frame, so it is clear where typing goes
    if (S && focused && text === src.value){
      const inner = S.H.filter(h => !h.leaf && h.o0 < a && h.o1 > b).sort((x, y) => (x.o1 - x.o0) - (y.o1 - y.o0))[0];
      if (inner){ g.save(); g.strokeStyle = 'rgba(31,113,222,.35)'; g.lineWidth = 1 / zoom; g.setLineDash([3 / zoom, 2 / zoom]); g.strokeRect(inner.x, inner.y, inner.w, inner.h); g.restore(); }
    }
  }
  function keepInView(c){ const x = c.x * zoom, y = c.y * zoom;
    if (x < box.scrollLeft + 8) box.scrollLeft = x - 24; else if (x > box.scrollLeft + box.clientWidth - 8) box.scrollLeft = x - box.clientWidth + 24;
    if (y < box.scrollTop) box.scrollTop = y - 8; else if (y + c.h * zoom > box.scrollTop + box.clientHeight) box.scrollTop = y + c.h * zoom - box.clientHeight + 8; }

  // a new picture in the preview: take its hit list
  let lastVal = null;
  function sync(){ if (st.hits !== hits){ hits = st.hits; text = src.value; analyze(); dirty = true; } }
  function tick(){
    if (src.previousElementSibling !== box) src.before(box); // the add-in moves the writing box
    sync();
    if (on) draw();
    requestAnimationFrame(tick);
  }
  let typT = 0; // while typing, an unfinished part (كسر بلا مقام…) is not an error yet: the message waits for a pause
  src.addEventListener('input', () => { document.body.classList.add('vis-typing'); clearTimeout(typT); typT = setTimeout(() => document.body.classList.remove('vis-typing'), 2500);
    lastVal = src.value; blinkT = Date.now(); if (on && window.__aeqIn) try { window.__aeqIn.update(); } catch(e){} sync(); });
  document.addEventListener('selectionchange', () => { blinkT = Date.now(); dirty = true; });

  // ---------- mouse ----------
  function posAt(e){
    if (!S || !S.stops.length) return src.value.length;
    const r = cv.getBoundingClientRect(), px = (e.clientX - r.left) / zoom, py = (e.clientY - r.top) / zoom;
    // the smallest piece under the pointer decides the line; then the closest caret stop
    let bestP = null, bd = Infinity;
    for (const p of S.stops){ const c = S.best.get(p); const cy = py < c.y ? c.y - py : py > c.y + c.h ? py - c.y - c.h : 0;
      const d = Math.abs(c.x - px) + cy * 3; if (d < bd){ bd = d; bestP = p; } }
    return bestP;
  }
  let dragA = null;
  box.addEventListener('mousedown', e => {
    if (e.button !== 0) return; e.preventDefault(); src.focus({preventScroll:true});
    const p = posAt(e);
    if (e.detail === 2){ selectPiece(p); return; }
    if (e.shiftKey){ src.setSelectionRange(Math.min(src.selectionStart, p), Math.max(src.selectionEnd, p)); }
    else { src.setSelectionRange(p, p); dragA = p; const h = S && S.H.find(h => h.hint && p >= h.o0 && p <= h.o1); if (h){ src.setSelectionRange(h.o0, h.o1); dragA = null; } }
    dirty = true; blinkT = Date.now();
  });
  window.addEventListener('mousemove', e => { if (dragA == null) return; const p = posAt(e); src.setSelectionRange(Math.min(dragA, p), Math.max(dragA, p), p < dragA ? 'backward' : 'forward'); });
  window.addEventListener('mouseup', () => { dragA = null; });
  function selectPiece(p){ // double click: the smallest structure around the caret, or the piece itself
    if (!S) return; const h = S.H.filter(h => !h.ph && h.o0 <= p && h.o1 >= p && h.o1 > h.o0).sort((x, y) => (x.o1 - x.o0) - (y.o1 - y.o0))[0];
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
      return go(move(sel ? focusP : a, fwd)); }
    if (k === 'ArrowUp' || k === 'ArrowDown'){ const p = vmove(sel ? focusP : a, k === 'ArrowUp' ? -1 : 1); if (p !== (sel ? focusP : a)) return go(p); return; }
    if (k === 'Home' || k === 'End'){ const ls = v.lastIndexOf('\n', a - 1) + 1, le = (v.indexOf('\n', a) + 1 || v.length + 1) - 1;
      const inLine = S.stops.filter(s => s >= ls && s <= le); if (inLine.length) return go(k === 'Home' ? inLine[0] : inLine[inLine.length - 1]); return; }
    if ((k === 'Backspace' || k === 'Delete') && a === b){
      const back = k === 'Backspace';
      const ch = back ? v[a - 1] : v[a];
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

  // ---------- start ----------
  document.body.classList.toggle('vis-on', on); setMode(on);
  requestAnimationFrame(tick);
  window.__aeqVis = { get on(){ return on; }, setMode, stops: () => S && S.stops, caretAt };
})();
