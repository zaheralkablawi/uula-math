// UULA Arabic Math — visual version: a box for every digit in vertical sums, multiplication and long division
// (Zaher's design 2026-12-14): a light carry row on top, a cell per digit, any cell can be struck (double click or /),
// ＋/− for columns and rows, the operator in its own box on the right. The grid writes the same code as before
// (عمودي{…}, ضرب.رأسي{…}, قسمة{…}): ⠀ (U+2800) is an empty column, شطب{٥} a struck digit, ٥̶ a struck carry digit.
window.__aeqGrid = (function(){
  const BL = '⠀', STK = '̶';
  const el = document.createElement('div'); el.id = 'visGrid'; el.dir = 'rtl'; el.hidden = true;
  let G = null, onChange = null, onClose = null;

  // ---------- code -> model ----------
  function cellsOf(str){ // a typed row -> [{c, s}] left to right
    const out = []; let i = 0; str = str.trim();
    while (i < str.length){ const cm = /^لون\{([^{}]*)\}\{((?:[^{}]|\{[^{}]*\})*)\}/.exec(str.slice(i)); // لون{#hex}{٥}: a coloured box (Zaher 2026-12-14)
      if (cm){ const inner = cellsOf(cm[2].replace(/ /g, BL)); inner.forEach(x => x.col = cm[1].trim()); out.push(...inner); i += cm[0].length; continue; }
      const m = /^شطب\{([^{}]*)\}(?:\{[^{}]*\})?/.exec(str.slice(i));
      if (m){ out.push({c: m[1].trim(), s: true}); i += m[0].length; continue; }
      const gm = /^\{([^{}]*)\}/.exec(str.slice(i)); if (gm){ out.push({c: gm[1], s: false}); i += gm[0].length; continue; } // {١٣}: two digits in one (carry) box
      const ch = str[i]; i++; if (ch === ' ') continue; if (ch === STK){ if (out.length) out[out.length - 1].s = true; continue; }
      out.push({c: ch === BL ? '' : ch, s: false}); }
    return out; }
  const isHint = t => /^(عدد|الناتج|المقسوم|المقسوم\.عليه)$/.test(t.trim()) || !t.trim();
  const blank = n => Array.from({length: n}, () => ({c: '', s: false}));
  function fromCode(kind, body){
    let lines = body.replace(/^\s*\n|\n\s*$/g, '').split(/\n|[;؛]/).map(x => x.trim());
    const DN = /^(أسهم\s*)?[إا]نزال$/, down = lines.some(l => DN.test(l)); lines = lines.filter(l => !DN.test(l)); // optional bring-down arrows (Zaher 2026-12-16)
    const g = {down, kind, n: 3, carry: blank(0), carries: null, top: [], bot: [], q: [], num: [], numCs: [], div: ''};
    const row = t => isHint(t) ? [] : cellsOf(t);
    const opOf = l => /^[−\-+×÷*]/.test(l) ? l[0].replace('-', '−').replace('*', '×') : '';
    const strip = l => l.replace(/^[−\-+×÷*]\s*/, '');
    const walk = rest => { let pend = false, pc = []; for (const l of rest){ if (!l) continue;
        if (/^\^/.test(l)){ pc.unshift(cellsOf(l.slice(1).replace(/ /g, BL))); continue; } // regrouping over the next row (Zaher 2026-12-14)
        if (l === '='){ pend = true; continue; } let line = pend; pend = false; let t = l; if (/^=/.test(t)){ line = true; t = t.slice(1).trim(); }
        g.bot.push({line, op: opOf(t), cells: row(strip(t)), cs: pc}); pc = []; }
      if (pend) g.bot.push({line: true, op: '', cells: [], cs: []}); };
    if (kind === 'div'){
      let li = 1; while (/^\^/.test(lines[li] || '')){ g.numCs.unshift(cellsOf(lines[li].slice(1).replace(/ /g, BL))); li++; } // regrouping over the dividend
      g.q = row(lines[0] || ''); const [a, b = ''] = (lines[li] || '').split('&'); g.num = row(a || ''); g.div = isHint(b) ? '' : b.trim();
      walk(lines.slice(li + 1)); if (!g.bot.length) g.bot.push({line: false, op: '−', cells: []}, {line: true, op: '', cells: []});
    } else {
      let i = 0; const cs = []; while (/^\^/.test(lines[i] || '')){ cs.unshift(cellsOf(lines[i].slice(1).replace(/ /g, BL))); i++; } // several ^ lines: the first is the highest
      if (cs.length) g.carry = cs[0]; g.carries = cs.length ? cs : [g.carry];
      for (; i < lines.length && lines[i] && !/^=/.test(lines[i]); i++) g.top.push({op: opOf(lines[i]), cells: row(strip(lines[i]))});
      walk(lines.slice(i));
      while (g.top.length < 2) g.top.push({op: '', cells: []});
      const last = g.top[g.top.length - 1]; if (!last.op) last.op = kind === 'mul' ? '×' : '+';
      if (!g.bot.length) g.bot.push({line: true, op: '', cells: []});
    }
    if (!g.carries) g.carries = [g.carry];
    g.n = Math.max(3, ...g.carries.map(c => c.length), g.q.length, g.num.length, ...g.top.map(o => o.cells.length), ...g.bot.map(o => o.cells.length), ...g.numCs.map(c => c.length), ...g.bot.flatMap(o => (o.cs || []).map(c => c.length)));
    fit(g); return g; }
  // carry rows: one more (empty) row above while the highest row has a struck box; empty rows on top go away
  function levels(g){ const C = g.carries, used = r => r.some(x => x.c);
    while (C.length > 1 && !used(C[C.length - 1]) && !C[C.length - 2].some(x => x.s)) C.pop();
    if (C[C.length - 1].some(x => x.s)) C.push(blank(g.n)); g.carry = C[0]; return C.length; }
  function pad(r, n){ r = r.slice(-n); return blank(n - r.length).concat(r); } // right aligned
  function fit(g){ const n = g.n; g.carries = g.carries.map(c => pad(c, n)); g.carry = g.carries[0]; g.q = pad(g.q, n); g.num = pad(g.num, n);
    g.top.forEach(o => o.cells = pad(o.cells, n)); g.bot.forEach(o => { o.cells = pad(o.cells, n); o.cs = (o.cs || []).map(c => pad(c, n)); }); g.numCs = (g.numCs || []).map(c => pad(c, n)); }
  // one carry row more above a struck box in the highest row; empty rows on top go away (but one stays while it is on)
  function lev(C, n){ if (!C.length) return false; const k = C.length, used = r => r.some(x => x.c);
    while (C.length > 1 && !used(C[C.length - 1]) && !C[C.length - 2].some(x => x.s)) C.pop();
    if (C[C.length - 1].some(x => x.s)) C.push(blank(n)); return C.length !== k; }

  // ---------- model -> code ----------
  const colWrap = (x, t) => x.c && x.col ? 'لون{' + x.col + '}{' + t + '}' : t;
  const cellCode = x => colWrap(x, !x.c ? BL : x.s ? 'شطب{' + x.c + '}' : x.c);
  function rowCode(r, full){ let a = r.map(cellCode).join('');
    if (!full && r.some(x => x.c)) a = a.replace(new RegExp('^' + BL + '+'), ''); // an empty row stays (as blank columns); the empty columns on the left are not needed (rows are right aligned)
    return a; }
  const carryCode = r => r.map(x => colWrap(x, (!x.c ? BL : x.c.length > 1 ? '{' + x.c + '}' : x.c) + (x.c && x.s ? STK : ''))).join('').replace(/^\u2800+/, '');
  const pushCs = (L, cs) => { const u = (cs || []).map(c => c.some(x => x.c)), hi = u.lastIndexOf(true); for (let lv = hi; lv >= 0; lv--) L.push('^' + carryCode(cs[lv])); };
  function toCode(g){
    const L = [];
    if (g.kind === 'div'){ const full = r => { const t = rowCode(r, true); return t.includes(BL) ? t : BL + t; }; // ⠀ marks a row written column by column
      L.push(full(g.q)); pushCs(L, g.numCs); L.push(rowCode(g.num, false) + ' & ' + (g.div || ''));
      for (const r of g.bot){ if (r.line) L.push('='); pushCs(L, r.cs); L.push((r.op === '−' ? '−' : '') + full(r.cells)); }
      if (g.down) L.push('إنزال');
      return '\n' + L.join('\n') + '\n'; }
    const used = g.carries.map(c => c.some(x => x.c)), hi = used.lastIndexOf(true);
    for (let lv = hi; lv >= 0; lv--) L.push('^' + g.carries[lv].map(x => colWrap(x, (!x.c ? BL : x.c.length > 1 ? '{' + x.c + '}' : x.c) + (x.c && x.s ? STK : ''))).join('').replace(/^\u2800+/, '')); // an empty box keeps its column (⠀), also at the end; the highest carry row first
    g.top.forEach(o => L.push((o.op || '') + rowCode(o.cells, false)));
    for (const r of g.bot){ if (r.line) L.push('='); pushCs(L, r.cs); L.push((r.op || '') + rowCode(r.cells, false)); }
    return '\n' + L.join('\n') + '\n'; }

  // ---------- view ----------
  const TIP = {cols: '▥ عمود: ＋ يسارًا · − الأيسر', rows: '☰ صف تحت: ＋ · −', op: 'اضغط لتغيير العملية', cell: 'رقم واحد · ⧄ أو / للشطب'};
  let lastK = null;
  const COLS = [['#000000', 'أسود'], ['#ff0000', 'أحمر'], ['#1f71de', 'أزرق'], ['#1f9d55', 'أخضر'], ['#7b3fb8', 'بنفسجي'], ['#fe00fe', 'أرجواني'], ['#f08a24', 'برتقالي']]; // the booklet's colours and the common ones
  function rowsCtl(inner){ // ☰ rows: − above ＋, at the bottom beside the last row (Zaher 2026-12-14)
    const w = document.createElement('div'); w.className = 'vgw'; w.dir = 'ltr';
    const c = document.createElement('span'); c.className = 'vgrc'; c.title = TIP.rows;
    c.innerHTML = '<button data-a="r-" title="− حذف آخر صف">−</button><button data-a="r+" title="＋ صف جديد تحت">＋</button>';
    w.append(c, inner); return w; }
  const SIDE = new Set(['add', 'mul', 'div', 'ladder', 'tree']); // the buttons in a column at the far left, no title (Zaher 2026-12-14)
  const sideSync = () => el.classList.toggle('vg-side', !!(G && SIDE.has(G.kind)));
  function render(focusKey){ sideSync();
    focusKey = focusKey || lastK; // rebuilding the boxes must not lose the focus (that would close the editor)
    const g = G, n = g.n; el.innerHTML = '';
    const head = document.createElement('div'); head.className = 'vgh';
    head.innerHTML = '<span class="vgb" title="' + TIP.cols + '"><button data-a="c-" title="− حذف العمود الأيسر">−</button><button data-a="c+" title="＋ عمود جديد يسارًا">＋</button></span>'
      + '<button class="vgst" data-a="st" title="شطب المربع المحدد (أو /)"><svg viewBox="0 0 22 18" width="22" height="18" aria-hidden="true"><rect x="5" y="4" width="12" height="11" rx="1" fill="none" stroke="currentColor" stroke-width="1.2" stroke-dasharray="2 1.4"/><path d="M5 15L17 4" fill="none" stroke="#fe00fe" stroke-width="1.6" stroke-linecap="round"/></svg></button><span class="vgcl" title="لون المربع المحدد · اسحب على عدة مربعات أو ⇧ نقرة لتلوينها معًا">' + COLS.map(([c, n]) => '<button data-a="col" data-c="' + c + '" title="' + n + '" style="--c:' + c + '"></button>').join('') + '</span>' + (g.kind === 'div' ? '<button class="vgdn' + (g.down ? ' on' : '') + '" data-a="dn" title="↓ أسهم الإنزال (اختيارية)">↓</button>' : '') + '<button class="vbx" data-a="x" title="تم ✓ (Esc)">✓</button>';
    el.append(head);
    const grid = document.createElement('div'); grid.className = 'vgg'; grid.dir = 'ltr';
    el.append(rowsCtl(grid));
    grid.style.gridTemplateColumns = 'auto repeat(' + n + ', var(--vgc)) auto';
    const opCell = (txt, key, cls) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'vgop ' + (cls || ''); b.textContent = txt || ''; if (key) b.dataset.op = key; if (!key) b.disabled = true; b.title = key ? TIP.op : ''; return b; };
    const empty = () => document.createElement('span');
    const line = () => { const d = document.createElement('div'); d.className = 'vgline'; d.style.gridColumn = '1 / -1'; return d; };
    const cells = (arr, key, cls) => arr.forEach((x, j) => { const i = document.createElement('input'); i.className = 'vgc ' + (cls || '') + (x.s ? ' st' : ''); i.value = x.c; i.placeholder = ' '; if (x.col) i.style.color = x.col; i.maxLength = 2; i.dataset.k = key + ':' + j; i.inputMode = 'numeric'; i.title = TIP.cell; grid.append(i); });
    const lineBtn = (r, k) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'vgln' + (r.line ? ' on' : ''); b.dataset.ln = k; b.title = '▔ خط فوق هذا الصف'; return b; };
    const csBtn = (key, on) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'vgcs' + (on ? ' on' : ''); b.dataset.cs = key; b.title = on ? '− إزالة مربعات إعادة التسمية فوق هذا الصف' : '＋ مربعات إعادة التسمية فوق هذا الصف'; b.textContent = on ? '⌄' : '⌃'; return b; };
    const csRows = (cs, key, first) => { for (let lv = cs.length - 1; lv >= 0; lv--){ grid.append(first ? first() : empty()); cells(cs[lv], key + '_' + lv, 'carry'); grid.append(empty()); } };
    const bottom = () => g.bot.forEach((r, k) => {
      if (r.line) grid.append(line());
      csRows(r.cs || [], 'cb' + k);
      const lc = document.createElement('span'); lc.className = 'vglc'; lc.append(csBtn('b' + k, (r.cs || []).length), lineBtn(r, k));
      grid.append(lc); cells(r.cells, 'b' + k); grid.append(opCell(r.op, 'b' + k)); });
    if (g.kind === 'div'){
      grid.append(empty()); cells(g.q, 'q'); grid.append(empty());
      { const bar = document.createElement('div'); bar.className = 'vgdl'; bar.style.gridColumn = '2 / span ' + n; grid.append(bar, empty()); } // the division sign: a coloured line over the dividend, down beside the divisor
      const dv = document.createElement('input'); dv.className = 'vgdiv'; dv.value = g.div; dv.dataset.k = 'div'; dv.dir = 'ltr'; dv.title = 'المقسوم عليه';
      csRows(g.numCs, 'cn', () => { const v = document.createElement('span'); v.className = 'vgdlv'; return v; }); // the division sign goes down beside the regrouping too
      grid.append(dv); cells(g.num, 'num', 'top'); grid.append(csBtn('n', g.numCs.length));
      bottom();
    } else {
      levels(g); for (let lv = g.carries.length - 1; lv >= 0; lv--){ grid.append(empty()); cells(g.carries[lv], 'carry' + (lv || ''), 'carry'); grid.append(empty()); } // a struck carry gets another carry row above it (Zaher 2026-12-14)
      g.top.forEach((o, k) => { grid.append(empty()); cells(o.cells, 't' + k); grid.append(k === g.top.length - 1 ? opCell(o.op, g.kind === 'add' ? 't' + k : null) : empty()); });
      bottom();
    }
    if (focusKey){ const f = el.querySelector('[data-k="' + focusKey + '"]') || el.querySelector('input.vgc'); if (f){ f.focus(); f.select(); } }
  }
  function arrOf(k){ const g = G; const [a] = k.split(':');
    { const m = /^c([nb])(\d*)_(\d+)$/.exec(a); if (m) return (m[1] === 'n' ? g.numCs : g.bot[+m[2]].cs)[+m[3]]; }
    if (a === 'q') return g.q; if (a === 'num') return g.num; const cm = /^carry(\d*)$/.exec(a); if (cm) return g.carries[+(cm[1] || 0)]; if (a === 'res') return g.res;
    const m = /^([tb])(\d+)$/.exec(a); if (!m) return null; return (m[1] === 't' ? g.top : g.bot)[+m[2]].cells; }
  const restruct = () => { const g = G; if (!g || !g.carries) return; let ch = false; if (g.kind !== 'div'){ const n = g.carries.length; if (levels(g) !== n) ch = true; }
    if (lev(g.numCs || [], g.n)) ch = true; g.bot.forEach(r => { if (lev(r.cs || [], g.n)) ch = true; }); if (ch) render(); }; // show / drop the carry row above
  const commit = () => { if (onChange) onChange(G.kind === 'ladder' ? ladderCode(G) : G.kind === 'tree' ? treeCode(G) : G.kind === 'ptree' ? ptreeCode(G) : G.kind === 'graph' ? graphOut(G) : toCode(G)); };
  const keyAt = (k, dj) => { const [a, j] = k.split(':'); const nj = +j + dj; return nj >= 0 && nj < G.n ? a + ':' + nj : null; };
  function move(from, dr, dc){ const all = [...el.querySelectorAll('input.vgc')];
    const cur = el.querySelector('[data-k="' + from + '"]'); if (!cur) return;
    if (dc){ const k = keyAt(from, dc); const t = k && el.querySelector('[data-k="' + k + '"]'); if (t){ t.focus(); t.select(); } return; }
    const keys = [...new Set(all.map(i => i.dataset.k.split(':')[0]))], ri = keys.indexOf(from.split(':')[0]) + dr;
    if (ri < 0 || ri >= keys.length) return; const t = el.querySelector('[data-k="' + keys[ri] + ':' + from.split(':')[1] + '"]'); if (t){ t.focus(); t.select(); } }

  el.addEventListener('input', e => { const i = e.target; if (!i.dataset.k) return;
    if (G.kind === 'graph' || G.kind === 'ptree'){ const p0 = i.selectionStart, p1 = i.selectionEnd; inputRtl(i); if (i.isConnected){ if (document.activeElement !== i) i.focus(); i.setSelectionRange(p0, p1); } return; }
  }); function inputRtl(i){
    if (G.kind === 'graph'){ const k = i.dataset.k, m = /^ax(\d):(\w+)$/.exec(k); if (m) G.ax[+m[1]][m[2]] = m[2] === 'nm' ? i.value.trim() : ar(i.value.trim()).replace(/^-/, '−').replace(/\./g, '٫'); else if (/^it\d+$/.test(k)) G.items[+k.slice(2)].v = i.value; commit(); return; }
    if (G.kind === 'ptree'){ const n = nodeAt(i.dataset.k.slice(2)); n[i.dataset.k[1] === 'e' ? 'e' : 'p'] = i.value.trim(); commit(); return; } }
  el.addEventListener('input', e => { const i = e.target; if (!i.dataset.k || G.kind === 'graph' || G.kind === 'ptree') return;
    if (G.kind === 'ladder' || G.kind === 'tree'){ const p = i.selectionStart; i.value = ar(i.value); i.setSelectionRange(p, p);
      if (G.kind === 'ladder'){ const m = /^l(\d+):(\d)$/.exec(i.dataset.k); G.rows[+m[1]][+m[2]] = i.value.trim(); } else nodeAt(i.dataset.k.slice(1)).v = i.value.trim();
      commit(); return; }
    if (i.dataset.k === 'div'){ G.div = i.value.trim().replace(/[0-9]/g, d => '٠١٢٣٤٥٦٧٨٩'[d]); commit(); return; }
    const arr = arrOf(i.dataset.k), j = +i.dataset.k.split(':')[1]; let v = i.value;
    if (v.includes('/')){ v = v.replace(/\//g, ''); arr[j].s = !arr[j].s; i.classList.toggle('st', arr[j].s); }
    v = i.classList.contains('carry') ? [...v].slice(-2).join('') : [...v].pop() || ''; v = v.replace(/[0-9]/g, d => '٠١٢٣٤٥٦٧٨٩'[d]); i.value = v; arr[j].c = v; if (!v) arr[j].s = false, i.classList.remove('st');
    commit(); restruct(); }); // the caret stays in its box after a digit: no jump to the next box (Zaher 2026-12-14); arrows and clicks move it // a carry box waits after ١ (it may become ١٣) // the next digit goes in the box on the right (numbers are read left to right)
  // a double click selects the digit as usual; striking is only the ⧄ button (Zaher 2026-12-14)
  el.addEventListener('keydown', e => { const i = e.target;
    if (G && G.kind === 'graph'){ if (e.key === 'Escape'){ e.preventDefault(); onClose && onClose(); } if (e.key === 'Enter' && /^it/.test(i.dataset.k || '')){ e.preventDefault(); G.items.splice(+i.dataset.k.slice(2) + 1, 0, {t: 'fn', v: ''}); commit(); renderGraph('it' + (+i.dataset.k.slice(2) + 1)); } return; }
    if (G && (G.kind === 'ladder' || G.kind === 'tree' || G.kind === 'ptree')){ if (e.key === 'Escape'){ e.preventDefault(); onClose && onClose(); return; }
      if (G.kind === 'ladder' && i.dataset && i.dataset.k && e.key === 'Tab'){ const m = /^l(\d+):(\d)$/.exec(i.dataset.k); const t = m && el.querySelector('[data-k="l' + m[1] + ':' + (e.shiftKey ? 0 : 1) + '"]');
        if (t && t !== i){ e.preventDefault(); t.focus(); t.select(); } return; } // number → its factor (the factor is drawn on the right)
      if (G.kind === 'ladder' && i.dataset && i.dataset.k && (e.key === 'Enter' || e.key === 'ArrowDown' || e.key === 'ArrowUp')){ e.preventDefault(); const m = /^l(\d+):(\d)$/.exec(i.dataset.k);
        let r = +m[1] + (e.key === 'ArrowUp' ? -1 : 1); if (e.key === 'Enter' && r >= G.rows.length){ G.rows.push(['', '']); renderLadder('l' + r + ':0'); commit(); return; }
        const t = el.querySelector('[data-k="l' + r + ':' + m[2] + '"]'); if (t){ t.focus(); t.select(); } }
      return; } if (!i.dataset || !i.dataset.k || i.dataset.k === 'div') { if (e.key === 'Escape'){ e.preventDefault(); onClose && onClose(); } return; }
    const k = i.dataset.k;
    if (e.key === 'ArrowLeft'){ e.preventDefault(); move(k, 0, -1); } else if (e.key === 'ArrowRight'){ e.preventDefault(); move(k, 0, 1); }
    else if (e.key === 'ArrowUp' || e.key === 'ArrowDown'){ e.preventDefault(); move(k, e.key === 'ArrowUp' ? -1 : 1, 0); }
    else if (e.key === 'Backspace' && !i.value){ e.preventDefault(); move(k, 0, -1); }
    else if (e.key === 'Escape'){ e.preventDefault(); onClose && onClose(); } });
  // select() also focuses: select only the box that still has the focus (else the focus ping-pongs between boxes)
  el.addEventListener('focusin', e => { if (e.target.dataset && e.target.dataset.k) lastK = e.target.dataset.k; const t = e.target, v0 = t.value; if (t.select) setTimeout(() => { if (document.activeElement === t && t.value === v0) t.select(); }, 0); });
  el.addEventListener('mousedown', e => { if (e.target.closest('button')) e.preventDefault(); });
  // several boxes at once (Zaher 2026-12-14): drag across the boxes (a rectangle) or ⇧/⌘-click to add a box; a colour then goes to all of them
  let pick = null; const picked = () => [...el.querySelectorAll('input.vgc.vpk')];
  const clearPick = () => picked().forEach(i => i.classList.remove('vpk'));
  const rectPick = (a, b) => { const A = a.getBoundingClientRect(), B = b.getBoundingClientRect(), x0 = Math.min(A.left, B.left), x1 = Math.max(A.right, B.right), y0 = Math.min(A.top, B.top), y1 = Math.max(A.bottom, B.bottom);
    el.querySelectorAll('input.vgc').forEach(i => { const r = i.getBoundingClientRect(), cx = (r.left + r.right) / 2, cy = (r.top + r.bottom) / 2; i.classList.toggle('vpk', cx >= x0 && cx <= x1 && cy >= y0 && cy <= y1); }); };
  el.addEventListener('mousedown', e => { const i = e.target.closest && e.target.closest('input.vgc'); if (!i || e.button) return;
    if (e.shiftKey || e.metaKey || e.ctrlKey){ e.preventDefault(); const f = document.activeElement; if (f && f.matches && f.matches('#visGrid input.vgc') && !picked().length) f.classList.add('vpk'); i.classList.toggle('vpk'); return; }
    clearPick(); pick = i; });
  el.addEventListener('mousemove', e => { if (!pick || !(e.buttons & 1)) { pick = null; return; } const i = document.elementFromPoint(e.clientX, e.clientY); const t = i && i.closest && i.closest('#visGrid input.vgc'); if (t && t !== pick) rectPick(pick, t); });
  document.addEventListener('mouseup', () => { pick = null; });
  ['dragstart', 'dragover', 'drop'].forEach(t => el.addEventListener(t, e => { if (e.target.closest && e.target.closest('input.vgc')){ e.preventDefault(); e.stopPropagation(); } }, true)); // dragging only selects boxes: a digit is never dragged into another box (Zaher 2026-12-14)
  el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const g = G, a = b.dataset.a;
    if (a === 'x'){ onClose && onClose(); return; }
    if (a === 'br'){ const C = ['on', 'n2', 'n3', 'pow', null]; g.brace = C[(C.indexOf(g.brace || null) + 1) % C.length]; b.classList.toggle('on', !!g.brace); b.innerHTML = brLab(g.brace); commit(); return; } // { braces: all equal factors → every pair (√) → every three (∛) → with the power → off
    if (a === 'dn'){ g.down = !g.down; b.classList.toggle('on', g.down); commit(); return; } // ↓ bring-down arrows on/off
    if (g.kind === 'ladder'){ if (a === 'r+') g.rows.push(['', '']); if (a === 'r-' && g.rows.length > 1) g.rows.pop(); renderLadder(lastK); commit(); return; }
    if (g.kind === 'graph'){ const t = b.dataset.gi; if (t == null) return; if (t === '+'){ g.items.push({t: 'fn', v: ''}); renderGraph('it' + (g.items.length - 1)); }
      else { g.items.splice(+t.slice(1), 1); if (!g.items.length) g.items.push({t: 'fn', v: ''}); renderGraph(); } commit(); return; }
    if (g.kind === 'ptree'){ const t = b.dataset.pt; if (t == null) return; const path = t.slice(1);
      if (t[0] === '+'){ const n = path ? nodeAt(path) : g.root; n.k.push({e: '', p: '', k: []}); if (path && n.k.length === 1) n.k.push({e: '', p: '', k: []}); renderPtree('pp' + path + '.' + (n.k.length - (path && n.k.length === 2 ? 2 : 1))); }
      else { const ix = path.split('.'), j = +ix.pop(), par = ix.join('.') ? nodeAt(ix.join('.')) : g.root; if (par === g.root && par.k.length < 2) return; par.k.splice(j, 1); renderPtree(par === g.root ? 'pp.0' : 'pp' + ix.join('.')); }
      commit(); return; }
    if (g.kind === 'tree'){ const t = b.dataset.t; if (!t) return; const n = nodeAt(t.slice(1));
      if (t[0] === '+') n.k.push({v: '', k: []}, {v: '', k: []}); else n.k = []; renderTree(t[0] === '+' ? 'n' + (t.slice(1) ? t.slice(1) + '.' : '.') + (n.k.length - 2) : 'n' + t.slice(1)); commit(); return; }
    if (b.dataset.op){ const k = b.dataset.op, o = (k[0] === 't' ? g.top : g.bot)[+k.slice(1)];
      const cyc = k[0] === 't' ? ['+', '−'] : g.kind === 'div' ? ['', '−'] : ['', '+', '−']; o.op = cyc[(cyc.indexOf(o.op) + 1) % cyc.length]; b.textContent = o.op; commit(); return; }
    if (b.dataset.cs){ const key = b.dataset.cs, o = key === 'n' ? g : g.bot[+key.slice(1)], f = key === 'n' ? 'numCs' : 'cs';
      o[f] = (o[f] || []).length ? [] : [blank(g.n)]; render(o[f].length ? (key === 'n' ? 'cn_0:' : 'c' + key + '_0:') + (g.n - 1) : null); commit(); return; } // ⌃ regrouping boxes over any row (Zaher 2026-12-14)
    if (b.dataset.ln){ const r = g.bot[+b.dataset.ln]; r.line = !r.line; render(); commit(); return; }
    if (a === 'x'){ onClose && onClose(); return; }
    if (a === 'col'){ const ae = document.activeElement, i = ae && ae.matches && ae.matches('#visGrid input.vgc') ? ae : lastK && el.querySelector('input.vgc[data-k="' + lastK + '"]'); const all = picked().length ? picked() : i ? [i] : []; if (!all.length) return;
      const c = b.dataset.c === '#000000' ? '' : b.dataset.c; all.forEach(x => { const k = x.dataset.k, arr = arrOf(k), j = +k.split(':')[1]; arr[j].col = c; x.style.color = c; }); commit(); if (i) i.focus(); return; } // the colour of the box being written (Zaher 2026-12-14)
    if (a === 'st'){ const ae = document.activeElement, i = ae && ae.matches && ae.matches('#visGrid input.vgc') ? ae : lastK && el.querySelector('input.vgc[data-k="' + lastK + '"]'); if (!i) return; const k = i.dataset.k, arr = arrOf(k), j = +k.split(':')[1];
      if (arr[j].c){ arr[j].s = !arr[j].s; i.classList.toggle('st', arr[j].s); commit(); restruct(); } i.focus(); return; } // strike the box being written (Zaher: ٠ that became ١٠ above)
    if (a === 'c+'){ g.n = Math.min(12, g.n + 1); fit(g); }
    if (a === 'c-'){ const n = g.n - 1; if (n < 1) return; g.n = n; fit(g); }
    if (a === 'r+'){ const prev = g.bot[g.bot.length - 1]; g.bot.push({line: false, op: g.kind === 'div' && prev && !prev.op ? '−' : '', cells: blank(g.n)}); } // a new row under the others
    if (a === 'r-'){ if (g.bot.length > 1) g.bot.pop(); }
    render(); commit(); });


  // ---------- factor ladder (تحليل.رأسي) and factor tree (تحليل.شجرة): boxes too ----------
  const BRL = /^أقواس(\s+(أس|اس|أسس))?(\s+([0-9٠-٩]+))?$/; // the line «أقواس» / «أقواس أس»: braces round equal factors (Zaher 2026-12-20)
  function ladderFrom(body){ let brace = null; const rows = body.replace(/^\s*\n|\n\s*$/g, '').split(/\n|[;؛]/).map(x => x.trim()).filter(Boolean)
      .filter(r => { const m = BRL.exec(r); if (m){ brace = m[2] ? 'pow' : m[4] ? 'n' + m[4].replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)) : 'on'; return false; } return true; })
      .map(r => { const k = r.search(/[|│]/); const [a, b] = k < 0 ? [r, ''] : [r.slice(0, k), r.slice(k + 1)]; return [a, b].map(t => isHint(t) ? '' : t.trim()); });
    return {kind: 'ladder', rows: rows.length ? rows : [['', ''], ['', '']], brace}; }
  const brLab = b => b === 'pow' ? '{ⁿ' : b === 'n2' ? '{²' : b === 'n3' ? '{³' : '{';
  const ladderCode = g => '\n' + g.rows.map(r => (r[0] || '') + ' | ' + (r[1] || '')).join('\n') + (g.brace ? '\n' + (g.brace === 'pow' ? 'أقواس أس' : /^n\d/.test(g.brace) ? 'أقواس ' + ar(g.brace.slice(1)) : 'أقواس') : '') + '\n';
  function treeFrom(body){ const L = body.replace(/^\s*\n|\n\s*$/g, '').split(/\n/).map(x => x.trim()).filter(Boolean);
    let s, k; const node = () => { while (s[k] === ' ') k++; let v = ''; while (k < s.length && !/[()*×∗·]/.test(s[k])) v += s[k++]; v = v.trim(); const n = {v: isHint(v) ? '' : v, k: []};
      while (s[k] === ' ') k++; if (s[k] === '('){ k++; for (;;){ n.k.push(node()); while (s[k] === ' ') k++; if (/[*×∗·]/.test(s[k])){ k++; continue; } if (s[k] === ')') k++; break; } } return n; };
    const root = {v: isHint(L[0] || '') ? '' : (L[0] || '').trim(), k: []};
    for (const l of L.slice(1)){ s = l; k = 0; root.k.push(node()); }
    return {kind: 'tree', root}; }
  const nodeCode = n => (n.v || '') + (n.k.length ? ' (' + n.k.map(nodeCode).join(' * ') + ')' : '');
  const treeCode = g => '\n' + [g.root.v || ''].concat(g.root.k.map(nodeCode)).join('\n') + '\n';
  const ar = v => v.replace(/[0-9]/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
  function renderLadder(fk){ const g = G; el.innerHTML = ''; sideSync();
    const head = document.createElement('div'); head.className = 'vgh';
    head.innerHTML = '<span class="vgtip">العامل يمينًا والعدد يسارًا، مثل الرسم</span><button class="vgdn' + (g.brace ? ' on' : '') + '" data-a="br" dir="ltr" title="{ أقواس العوامل المتساوية: كلها ← كل زوج ٢ ← كل ثلاثة ٣ ← بالأس ← بلا">' + brLab(g.brace) + '</button><button class="vbx" data-a="x" title="تم ✓ (Esc)">✓</button>';
    el.append(head); const box = document.createElement('div'); box.className = 'vgl'; el.append(rowsCtl(box));
    g.rows.forEach((r, i) => { const row = document.createElement('div'); row.className = 'vglr';
      [1, 0].map(j => [r[j], j]).forEach(([v, j]) => { const inp = document.createElement('input'); inp.className = 'vgn ' + (j ? 'fac' : 'num'); inp.value = v; inp.dataset.k = 'l' + i + ':' + j; inp.dir = 'ltr'; inp.title = j ? 'العامل' : 'العدد'; row.append(inp); });
      box.append(row); });
    const f = fk && el.querySelector('[data-k="' + fk + '"]'); (f || el.querySelector('input')).focus(); }
  function renderTree(fk){ const g = G; el.innerHTML = ''; sideSync();
    const head = document.createElement('div'); head.className = 'vgh';
    head.innerHTML = '<span class="vgtip">＋ يفرّع العدد إلى عاملين · − يحذف فروعه</span><button class="vbx" data-a="x" title="تم ✓ (Esc)">✓</button>';
    el.append(head); const box = document.createElement('div'); box.className = 'vgt'; el.append(box);
    const paths = []; const make = (n, path) => { const w = document.createElement('div'); w.className = 'vgtn';
      const top = document.createElement('div'); top.className = 'vgtv';
      const inp = document.createElement('input'); inp.className = 'vgn'; inp.value = n.v; inp.dataset.k = 'n' + path; inp.dir = 'ltr'; top.append(inp);
      const bt = document.createElement('span'); bt.className = 'vgtb';
      bt.innerHTML = '<button data-t="+' + path + '" title="＋ فرعان">＋</button>' + (n.k.length ? '<button data-t="-' + path + '" title="− حذف الفروع">−</button>' : ''); top.append(bt); w.append(top);
      if (n.k.length){ const kids = document.createElement('div'); kids.className = 'vgtk'; n.k.forEach((c, i) => kids.append(make(c, path + '.' + i))); w.append(kids); }
      return w; };
    box.append(make(g.root, '')); treeLines(box);
    const f = fk && el.querySelector('[data-k="' + fk + '"]'); (f || el.querySelector('input')).focus(); }
  // arrows from each number down to its two factors, like the drawn tree (Zaher 2026-12-14: not flat bars)
  function treeLines(box){ const NS = 'http://www.w3.org/2000/svg', sv = document.createElementNS(NS, 'svg'); sv.setAttribute('class', 'vgtl');
    box.prepend(sv); const o = box.getBoundingClientRect(), sl = box.scrollLeft, kz = o.width ? box.offsetWidth / o.width : 1, B = el => { const q = el.getBoundingClientRect(); return {left: o.left + (q.left - o.left) * kz, top: o.top + (q.top - o.top) * kz, right: o.left + (q.right - o.left) * kz, bottom: o.top + (q.bottom - o.top) * kz, width: q.width * kz, height: q.height * kz}; } /* the page may be scaled (fixed layout) */;
    sv.setAttribute('width', box.scrollWidth); sv.setAttribute('height', box.scrollHeight);
    sv.innerHTML = '<defs><marker id="vgtA" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M1 1L9 5L1 9" fill="none" stroke="#1f3a52" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></marker></defs>';
    box.querySelectorAll('.vgtn').forEach(w => { const kids = w.querySelector(':scope > .vgtk'); if (!kids) return;
      const p = B(w.querySelector(':scope > .vgtv > input')), x1 = p.left + p.width / 2 - o.left + sl, y1 = p.bottom - o.top + 3;
      kids.querySelectorAll(':scope > .vgtn > .vgtv > input').forEach(c => { const r = B(c), x2 = r.left + r.width / 2 - o.left + sl, y2 = r.top - o.top - 3;
        const l = document.createElementNS(NS, 'line'); Object.entries({x1: x1 + Math.sign(x2 - x1) * 6, y1, x2, y2, stroke: '#1f3a52', 'stroke-width': 2, 'stroke-linecap': 'round', 'marker-end': 'url(#vgtA)'}).forEach(([k, v]) => l.setAttribute(k, v)); sv.append(l); }); }); }
  // ---------- probability tree (شجرة.احتمالات): the tree as drawn, a box for each event and its probability (Zaher 2026-12-14) ----------
  const EV = 'الحدث', PR = 'الاحتمال';
  function ptreeFrom(body){ const L = body.replace(/^\s*\n|\n\s*$/g, '').split(/\n/).map(x => x.trim()).filter(Boolean); let s, k;
    const node = () => { while (s[k] === ' ') k++; let v = ''; while (k < s.length && !/[()*×∗]/.test(s[k])) v += s[k++];
      const c = v.indexOf(':'), e = (c < 0 ? v : v.slice(0, c)).trim(), p = c < 0 ? '' : v.slice(c + 1).trim(); const n = {e: isHint(e) || e === EV ? '' : e, p: isHint(p) || p === PR ? '' : p, k: []};
      while (s[k] === ' ') k++; if (s[k] === '('){ k++; for (;;){ n.k.push(node()); while (s[k] === ' ') k++; if (/[*×∗]/.test(s[k])){ k++; continue; } if (s[k] === ')') k++; break; } } return n; };
    const root = {k: []}; for (const l of L){ s = l; k = 0; root.k.push(node()); }
    if (!root.k.length) root.k.push({e: '', p: '', k: []}, {e: '', p: '', k: []});
    return {kind: 'ptree', root}; }
  const pnodeCode = n => (n.e || EV) + ' : ' + (n.p || PR) + (n.k.length ? ' (' + n.k.map(pnodeCode).join(' * ') + ')' : '');
  const ptreeCode = g => '\n' + g.root.k.map(pnodeCode).join('\n') + '\n';
  function renderPtree(fk){ const g = G; el.innerHTML = ''; sideSync();
    const head = document.createElement('div'); head.className = 'vgh';
    head.innerHTML = '<b>شجرة احتمالات</b><span class="vgtip">الاحتمال على خطه · ＋ فرع جديد · − حذف</span><button class="vbx" data-a="x" title="تم ✓ (Esc)">✓</button>';
    el.append(head); const box = document.createElement('div'); box.className = 'vpt'; box.dir = 'rtl'; el.append(box);
    const inp = (v, k, cls, t) => { const i = document.createElement('input'); i.className = 'vgn ' + cls; i.value = v; i.dataset.k = k; i.dir = 'rtl'; i.placeholder = t; i.title = t; return i; };
    const make = (n, path) => { const w = document.createElement('div'); w.className = 'vptn';
      const b = document.createElement('div'); b.className = 'vptb'; b.append(inp(n.p, 'pp' + path, 'pr', PR), inp(n.e, 'pe' + path, 'ev', EV));
      const bt = document.createElement('span'); bt.className = 'vgtb';
      bt.innerHTML = '<button data-pt="-' + path + '" title="− حذف هذا الفرع">−</button><button data-pt="+' + path + '" title="＋ فرع من هذا الحدث">＋</button>';
      b.classList.add('leaf'); b.append(bt); w.append(b); // ＋ − beside every event, at its left (Zaher 2026-12-14: a branch may be added anywhere)
      if (n.k.length){ const kids = document.createElement('div'); kids.className = 'vptk'; n.k.forEach((c, i) => kids.append(make(c, path + '.' + i))); w.append(kids); }
      return w; };
    const top = document.createElement('div'); top.className = 'vptn root';
    const dot = document.createElement('div'); dot.className = 'vptb'; dot.innerHTML = '<span class="vptdot"></span><span class="vgtb"><button data-pt="+" title="＋ فرع جديد">＋</button></span>'; top.append(dot);
    const kids = document.createElement('div'); kids.className = 'vptk'; g.root.k.forEach((c, i) => kids.append(make(c, '.' + i))); top.append(kids); box.append(top);
    ptreeLines(box);
    const f = fk && el.querySelector('[data-k="' + fk + '"]'); (f || el.querySelector('input')).focus(); }
  function ptreeLines(box){ const NS = 'http://www.w3.org/2000/svg', sv = document.createElementNS(NS, 'svg'); sv.setAttribute('class', 'vgtl'); box.prepend(sv);
    const o = box.getBoundingClientRect(), sl = box.scrollLeft, kz = o.width ? box.offsetWidth / o.width : 1, B = el => { const q = el.getBoundingClientRect(); return {left: o.left + (q.left - o.left) * kz, top: o.top + (q.top - o.top) * kz, right: o.left + (q.right - o.left) * kz, bottom: o.top + (q.bottom - o.top) * kz, width: q.width * kz, height: q.height * kz}; } /* the page may be scaled (fixed layout) */; sv.setAttribute('width', box.scrollWidth); sv.setAttribute('height', box.scrollHeight);
    box.querySelectorAll('.vptn').forEach(w => { const kids = w.querySelector(':scope > .vptk'); if (!kids) return;
      const a = B(w.querySelector(':scope > .vptb > .ev') || w.querySelector(':scope > .vptb > .vptdot')), x1 = a.left - o.left + sl - 2, y1 = a.top + a.height / 2 - o.top;
      const evs = [...kids.querySelectorAll(':scope > .vptn > .vptb > .ev')];
      evs.forEach((c, i) => { const r = B(c), x2 = r.right - o.left + sl + 2, y2 = r.top + r.height / 2 - o.top;
        const l = document.createElementNS(NS, 'line'); Object.entries({x1, y1, x2, y2, stroke: '#1f3a52', 'stroke-width': 2, 'stroke-linecap': 'round'}).forEach(([k, v]) => l.setAttribute(k, v)); sv.append(l);
        // the probability sits on its branch, at the middle of the line: above it for the upper branches, under it for the lower ones (as drawn)
        const pr = c.parentNode.querySelector(':scope > .pr'); if (!pr) return; const up = i < evs.length / 2, mx = (x1 + x2) / 2, my = (y1 + y2) / 2, w = pr.offsetWidth, h = pr.offsetHeight;
        const lift = Math.abs((y2 - y1) / ((x2 - x1) || 1)) * w / 2 + 3; pr.style.left = (mx - w / 2) + 'px'; pr.style.top = (up ? my - h - lift : my + lift) + 'px'; }); }); }
  // ---------- one graph editor for every graph (Zaher 2026-12-14): function, relation, points, first quadrant, grid — one box ----------
  // it writes تمثيل.بياني{…} (or تمثيل.بياني.ربع.أول{…}); شبكة{…} is the same drawing engine, so old codes open here too
  const GT = [['fn', 'دالة'], ['rel', 'علاقة'], ['pt', 'نقطة'], ['asy', 'خط تقارب'], ['txt', 'كتابة']];
  const gkey = w => w.replace(/\s+/g, '').replace(/[أإآ]/g, 'ا').replace(/ة$/, 'ه');
  function graphFrom(cmd, body){ const g = {kind: 'graph', q1: /ربع/.test(cmd), grid: false, nums: false, ax: [{nm: 'س', lo: '', hi: '', tk: ''}, {nm: 'ص', lo: '', hi: '', tk: ''}], items: []};
    const L = body.replace(/^\s*\n|\n\s*$/g, '').split(/\n|[;؛]/).map(x => x.trim()).filter(Boolean); let na = 0;
    const blankHint = t => /^(عدد|الدالة|اكتب\.هنا)$/.test(t.trim()) ? '' : t.trim();
    for (const l of L){ const k = gkey(l);
      const tm = /^تدريج\s*\.?\s*(س|ص)?\s*[:：]?\s*(.*)$/.exec(l);
      if (tm){ (tm[1] === 'ص' ? [g.ax[1]] : tm[1] ? [g.ax[0]] : g.ax).forEach(A => A.tk = tm[2].trim()); continue; }
      if (/^(ال)?حل\s*(ال)?مشترك|^منطقة\s*(ال)?حل/.test(l)){ g.common = true; g.commonLine = l; continue; } // gap 33
      if (/^كتابة\s*[:：]/.test(l)){ g.items.push({t: 'txt', v: l.replace(/^كتابة\s*[:：]\s*/, '')}); continue; }
      if (k === 'شبكه') g.grid = true; else if (/^(ارقام|الارقام)$/.test(k)) g.nums = true;
      else if (/^(ال)?علاقة\s*[:：]/.test(l)) g.items.push({t: 'rel', v: l.replace(/^(ال)?علاقة\s*[:：]\s*/, '')});
      else if (/^نقط[ةه]/.test(l)) g.items.push({t: 'pt', v: l.replace(/^نقط[ةه]\s*/, '')});
      else if (/^(خط\.?)?تقارب/.test(l)) g.items.push({t: 'asy', v: l.replace(/^(خط\.?)?تقارب\s*/, '')});
      else if (/[سص]/.test(l) && (l.match(/[<>≤≥⩽⩾]/g) || []).length === 1 && !/^\s*(عدد|[−\-]?[0-9٠-٩])/.test(l)) g.items.push({t: 'fn', v: l});
      else if (/[≤≥<>⩽⩾]/.test(l) && na < 2){ const ps = l.split(/[≤≥<>⩽⩾]/).map(x => x.trim()); const A = g.ax[na++];
        if (ps.length >= 3){ A.lo = blankHint(ps[0]); A.nm = ps[1]; A.hi = blankHint(ps[ps.length - 1]); } else { A.nm = ps[0]; A.hi = blankHint(ps[1]); } }
      else g.items.push({t: 'fn', v: blankHint(l)}); }
    if (!g.items.length) g.items.push({t: 'fn', v: ''});
    return g; }
  function graphCode(g){ const L = [];
    for (const it of g.items){ const v = it.v.trim(); if (it.t === 'fn') L.push(v || 'الدالة'); else if (!v) continue; else if (it.t === 'rel') L.push('العلاقة : ' + v); else if (it.t === 'pt') L.push('نقطة ' + v); else if (it.t === 'txt') L.push('كتابة : ' + v); else L.push('تقارب ' + v); }
    if (g.common) L.push(g.commonLine || 'حل مشترك');
    if (g.grid) L.push('شبكة');
    g.ax.forEach(A => L.push((A.lo || (g.q1 ? '٠' : 'عدد')) + ' ≤ ' + A.nm + ' ≤ ' + (A.hi || 'عدد')));
    if (g.nums) L.push('أرقام');
    g.ax.forEach((A, i) => { if (A.tk.trim()) L.push('تدريج ' + (i ? 'ص' : 'س') + ' : ' + A.tk.trim()); });
    return {cmd: g.q1 ? 'تمثيل.بياني.ربع.أول' : 'تمثيل.بياني', body: '\n' + L.join('\n') + '\n'}; }
  const graphOut = g => { const o = graphCode(g); if (o.cmd === g.cmd) return o.body; g.cmd = o.cmd; return o; }; // the command is rewritten only when it changes
  function renderGraph(fk){ const g = G; el.innerHTML = ''; sideSync();
    const head = document.createElement('div'); head.className = 'vgh';
    head.innerHTML = '<b>تمثيل بياني</b><span class="vgtip">دالة · علاقة · نقطة · خط تقارب — كلها في شبكة واحدة</span><button class="vbx" data-a="x" title="تم ✓ (Esc)">✓</button>';
    el.append(head); const box = document.createElement('div'); box.className = 'vgr'; box.dir = 'rtl'; el.append(box);
    const opts = document.createElement('div'); opts.className = 'vgro';
    [['grid', 'شبكة'], ['nums', 'أرقام'], ['q1', 'الربع الأول فقط'], ['common', 'حل مشترك فقط']].forEach(([k, t]) => { const lb = document.createElement('label'); const c = document.createElement('input'); c.type = 'checkbox'; c.dataset.go = k; c.checked = !!g[k]; lb.append(c, ' ' + t); opts.append(lb); });
    box.append(opts);
    const tb = document.createElement('table'); tb.className = 'vgrt';
    tb.innerHTML = '<tr><th>المحور</th><th>من</th><th>إلى</th><th title="خطوة مثل ١/٤ أو ٠٫٥، أو القيم نفسها: ١، ٢، ٥، ١٠">التدريج</th></tr>';
    g.ax.forEach((A, i) => { const tr = document.createElement('tr');
      [['nm', A.nm, 'اسم المحور'], ['lo', A.lo, g.q1 ? '٠' : 'تلقائي'], ['hi', A.hi, 'تلقائي'], ['tk', A.tk, 'تلقائي']].forEach(([k, v, ph]) => { const td = document.createElement('td'); const inp = document.createElement('input'); inp.className = 'vgn'; inp.value = v; inp.placeholder = ph; inp.dataset.k = 'ax' + i + ':' + k; inp.dir = k === 'nm' || k === 'tk' ? 'rtl' : 'ltr'; if (k === 'tk'){ inp.classList.add('tk'); inp.title = 'خطوة مثل ١/٤، أو القيم نفسها: ١، ٢، ٥، ١٠'; } td.append(inp); tr.append(td); });
      tb.append(tr); });
    box.append(tb);
    const list = document.createElement('div'); list.className = 'vgri';
    g.items.forEach((it, i) => { const row = document.createElement('div'); row.className = 'vgrr';
      const sel = document.createElement('select'); sel.dataset.gt = i; GT.forEach(([v, t]) => { const o = document.createElement('option'); o.value = v; o.textContent = t; o.selected = it.t === v; sel.append(o); });
      const inp = document.createElement('input'); inp.className = 'vgn vgrv'; inp.value = it.v; inp.dataset.k = 'it' + i; inp.dir = 'rtl';
      inp.placeholder = {fn: 'ص = ٢س + ١', rel: '(١، ٢)، (٣، ٤)', pt: 'أ(١، ٢)', asy: 'س = ٢', txt: 'منطقة الحل (٢، ٣)'}[it.t];
      const del = document.createElement('button'); del.dataset.gi = '-' + i; del.title = '− حذف'; del.textContent = '−';
      row.append(sel, inp, del); list.append(row); });
    const add = document.createElement('button'); add.className = 'vgra'; add.dataset.gi = '+'; add.textContent = '＋ دالة أو علاقة'; list.append(add);
    box.append(list);
    const f = fk && el.querySelector('[data-k="' + fk + '"]'); (f || el.querySelector('input.vgrv')).focus(); }
  el.addEventListener('change', e => { const t = e.target; if (!G || G.kind !== 'graph') return;
    if (t.dataset.go){ G[t.dataset.go] = t.checked; commit(); if (t.dataset.go === 'q1') renderGraph(lastK); return; }
    if (t.dataset.gt != null){ G.items[+t.dataset.gt].t = t.value; commit(); renderGraph('it' + t.dataset.gt); } });
  const nodeAt = path => { let n = G.root; for (const i of path.split('.').filter(x => x !== '')) n = n.k[+i]; return n; };
  return {
    el, kindOf: (cmd, body) => /^تمثيل\.بياني/.test(cmd) || /^شبكة/.test(cmd) && (/ربع/.test(cmd) || /[;≤≥<>⩽⩾\n]|شبكة|[أا]رقام/.test(body || '')) ? 'graph' : /^تحليل\.ر/.test(cmd) ? 'ladder' : /^شجرة\.احتمالات/.test(cmd) ? 'ptree' : /^تحليل\.شجرة/.test(cmd) ? 'tree' : /^(عمودي|جمع\.ر|طرح\.ر)/.test(cmd) ? 'add' : /^ضرب\.ر/.test(cmd) ? 'mul' : /^قسمة/.test(cmd) ? 'div' : null,
    open(kind, body, row, change, close, cmdOf){ lastK = null; onChange = change; onClose = close; el.hidden = false;
      if (kind === 'ladder'){ G = ladderFrom(body); renderLadder('l' + Math.max(0, Math.min(row || 0, G.rows.length - 1)) + ':0'); return; }
      if (kind === 'tree'){ G = treeFrom(body); renderTree('n'); return; }
      if (kind === 'ptree'){ G = ptreeFrom(body); renderPtree('pp.0'); return; }
      if (kind === 'graph'){ G = graphFrom(cmdOf, body); G.cmd = cmdOf; renderGraph(); return; }
      G = fromCode(kind, body); render(kind === 'div' ? 'num:0' : 't0:0'); },
    close(){ el.hidden = true; G = null; },
    get open_(){ return !!G; }, toCode: () => G && toCode(G), fromCode, model: () => G
  };
})();
