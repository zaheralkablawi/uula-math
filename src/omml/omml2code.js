// OMML (PowerPoint/Word native equation, typed left-to-right) → UULA Arabic Math code (Arabic right-to-left order)
const OMML = (() => {
  const M = 'http://schemas.openxmlformats.org/officeDocument/2006/math';
  const isD = c => /[0-9٠-٩]/.test(c);
  const isAr = c => /[\u0621-\u065F\u0670-\u06D3\u0640]/.test(c||''); // letters, harakat, tatweel
  const MW = new Set(['نق','جا','جتا','ظا','ظتا','قا','قتا','لو','لط','هـ','نها','مج','سس','شش','صص','حح','عع']); // math words, and the tailed letters سس شش …
  const MIR = {'<':'>','>':'<','≤':'≥','≥':'≤','(':')',')':'(','[':']',']':'[','{':'}','}':'{','∈':'∋','∋':'∈','∉':'∌','∌':'∉','⊂':'⊃','⊃':'⊂','⊆':'⊇','⊇':'⊆','⊄':'⊅','⊅':'⊄','⊈':'⊉','⊉':'⊈'}; // turn round with the order (∋ typed to look right in a left-to-right equation = ∈)
  const kids = (el, name) => [...el.childNodes].filter(n => n.nodeType === 1 && n.localName === name);
  const kid = (el, name) => kids(el, name)[0];
  // items of one container, in visual left-to-right order: {s, sup, sub, num}
  function items(el){
    const out = [];
    for (const n of el.childNodes){
      if (n.nodeType !== 1) continue;
      const ln = n.localName;
      if (ln === 'r'){
        const rp = n.getElementsByTagNameNS('http://schemas.openxmlformats.org/drawingml/2006/main','rPr')[0];
        const t = mazText(rp, [...n.getElementsByTagNameNS(M,'t')].map(x=>x.textContent).join(''));
        const bl = rp ? +(rp.getAttribute('baseline')||0) : 0;
        const pos = bl > 0 ? 'sup' : bl < 0 ? 'sub' : '';
        for (let i = 0; i < t.length; ){
          const c = t[i];
          if (/\s/.test(c) || c === '&'){ i++; continue; } // & only marks an alignment point
          if (isD(c)){ let k = i; while (k < t.length && (isD(t[k]) || (/[.,٫]/.test(t[k]) && isD(t[k+1])))) k++; out.push({s:t.slice(i,k), pos, num:true}); i = k; continue; }
          if (c === 'ـ'){ out.push({s:'−', pos}); i++; continue; } // a tatweel standing alone is used as a minus
          if (isAr(c) && isAr(t[i+1])){ let k = i; while (k < t.length && isAr(t[k])) k++; const w = t.slice(i,k), bare = w.replace(/[\u064B-\u065F\u0670\u0640]/g,'');
            if (w.length === 2 && w[1] === 'ـ' && !/[لبكفو]/.test(w[0])){ out.push({s:w, pos}); i = k; continue; } // جـ هـ حـ: a symbol, not a word
            if (MW.has(bare)){ out.push({s:w, pos}); i = k; continue; } // نق ، جا … stay math words
            if (bare.length >= 3 || n.getElementsByTagNameNS(M,'nor').length){ // a word (and the words right after it: one phrase) stays as written
              let e = k; for (;;){ let q = e; while (t[q] === ' ') q++; if (q === e || !isAr(t[q]) || !isAr(t[q+1])) break; let r = q; while (r < t.length && isAr(t[r])) r++; e = r; }
              out.push({s:'نص{'+t.slice(i,e)+'}', pos, word:true}); i = e; continue; }
          }
          if (isAr(c)){ let k = i+1; while (k < t.length && /[\u064B-\u065F\u0670\u0640]/.test(t[k])) k++; out.push({s:t.slice(i,k), pos, letter:true}); i = k; continue; } // one letter (with its tatweel/harakat)
          out.push({s: c === '-' ? '−' : c, pos}); i++;
        }
      }
      else if (ln === 'f') out.push({s:'كسر{'+conv(kid(n,'num'))+'}{'+conv(kid(n,'den'))+'}'});
      else if (ln === 'rad'){ const dg = kid(n,'deg'), d = dg ? conv(dg) : ''; out.push({s:'جذر'+(d?'['+d+']':'')+'{'+conv(kid(n,'e'))+'}'}); }
      else if (ln === 'd'){ const pr = kid(n,'dPr'); const g = (nm,dflt)=>{ const e = pr && kid(pr,nm); return e ? (e.getAttributeNS(M,'val') ?? e.getAttribute('m:val') ?? dflt) : dflt; };
        const b = g('begChr','('), e = g('endChr',')'); const parts = kids(n,'e').map(conv).reverse();
        // visual left bracket becomes the right one in Arabic order
        out.push({s:(MIR[e]||e)+parts.join(' ، ')+(MIR[b]||b)}); }
      else if (ln === 'sSup') out.push({s:wrap(conv(kid(n,'e')))+'^{'+conv(kid(n,'sup'))+'}'});
      else if (ln === 'sSub') out.push({s:wrap(conv(kid(n,'e')))+'_{'+conv(kid(n,'sub'))+'}'});
      else if (ln === 'sSubSup') out.push({s:wrap(conv(kid(n,'e')))+'_{'+conv(kid(n,'sub'))+'}^{'+conv(kid(n,'sup'))+'}'});
      else if (ln === 'acc' || ln === 'groupChr' || ln === 'bar'){ // marks over letters: line, segment, ray, arc, angle
        const pr = kid(n, ln + 'Pr'), g = nm => { const e = pr && kid(pr,nm); return e ? (e.getAttributeNS(M,'val') || e.getAttribute('m:val')) : null; };
        const ch = ln === 'bar' ? (g('pos') === 'top' ? '‾' : '_') : (g('chr') || (ln === 'acc' ? '\u0302' : '\u23DF'));
        const pos = ln === 'groupChr' ? (g('pos') || 'bot') : 'top';
        const c = conv(kid(n,'e')), cl = c.replace(/\s+/g,' ');
        if (pos === 'top' && /^[↔⟷\u20E1\u21FF]$/.test(ch)) out.push({s:'مستقيم{'+cl+'}'});
        else if (pos === 'top' && /^[→⟶\u20D7\u20EF]$/.test(ch)) out.push({s:'متجه{'+cl+'}'});
        else if (pos === 'top' && /^[‾¯\u0305\u0304\u203E─]$/.test(ch)) out.push({s:'خط{'+cl+'}'});
        else if (pos === 'top' && /^[⌒⏜\u0311\u2322]$/.test(ch)) out.push({s:'قوس{'+cl+'}'});
        else if (pos === 'top' && /^[\u0302^ˆ∧\u02C6]$/.test(ch)) out.push(cl.split(' ').length >= 3 ? {s:'زاوية{'+cl+'}'} : {s:cl, angle:true}); // hat on the middle letter
        else out.push({s:c}); }
      else if (ln === 'box' || ln === 'borderBox' || ln === 'e' || ln === 'oMath') out.push({s:conv(kid(n,'e')||n)});
      else if (ln === 'func') out.push({s:conv(kid(n,'fName'))+' '+conv(kid(n,'e'))});
      else if (ln === 'nary'){ const pr = kid(n,'naryPr'); const ch = pr && kid(pr,'chr'); const c = ch ? (ch.getAttributeNS(M,'val')||ch.getAttribute('m:val')) : '∫'; out.push({s:c+' '+conv(kid(n,'e'))}); }
      else if (ln === 'm' && kids(n,'mr').length===2 && kids(n,'mr').every(r=>kids(r,'e').length===1) && kids(n,'mr').some(r=>!r.textContent.trim())){ // a 2-row column used to raise/lower a small number
        const [top,bot]=kids(n,'mr').map(r=>conv(kids(r,'e')[0])); out.push({s: top||bot, pos: top?'sup':'sub'}); }
      else if (ln === 'm' && kids(n,'mr').length === 1){ out.push({s: kids(kids(n,'mr')[0],'e').map(conv).reverse().filter(Boolean).join(' '), aligned:true}); } // a one-row matrix only lines things up: keep its content
      else if (ln === 'm' && kids(n,'mr').some(r => kids(r,'e').some(e => /^\s*=/.test(conv(e)) || /=\s*$/.test(conv(e))))){ // rows lined up on = : one line per row
        out.push({s: kids(n,'mr').map(r => kids(r,'e').map(conv).reverse().filter(Boolean).join(' ')).join('\n'), aligned:true}); }
      else if (ln === 'eqArr'){ out.push({s: kids(n,'e').map(conv).join('\n'), aligned:true}); }
      else if (ln === 'm'){ out.push({s:'مصفوفة{'+kids(n,'mr').map(r=>kids(r,'e').map(conv).reverse().join(' & ')).join(' ; ')+'}'}); }
    }
    return out;
  }
  const wrap = s => /^[^\s]+$/.test(s) ? s : '('+s+')';
  // reverse to Arabic order; a raised/lowered item that came before its base now follows it
  function conv(el){
    if (!el) return '';
    const it = items(el).reverse(), res = [];
    for (let i = 0; i < it.length; i++){
      const x = it[i];
      const OPS = /^[=+−\-×÷±<>≤≥≠≈،,:;]$/;
      if (x.pos && (!res.length || OPS.test(res[res.length-1].s)) && it[i+1] && !it[i+1].pos){ // no base before it: it belongs to what follows (a number written left to right)
        let s = MIR[x.s] || x.s; while (it[i+1] && it[i+1].pos === x.pos){ const y = it[++i].s; s += MIR[y] || y; }
        if (it[i+1] && !it[i+1].pos && !OPS.test(it[i+1].s)){ const nx = it[++i]; res.push({s: nx.s + (x.pos==='sup'?'^':'_') + (s.length>1?'{'+s+'}':s), pos:''}); continue; }
        res.push({s, pos:''}); continue; }
      if (x.pos && res.length && !res[res.length-1].pos){ // gather the whole raised group
        let s = MIR[x.s] || x.s; while (it[i+1] && it[i+1].pos === x.pos){ const y = it[++i].s; s += MIR[y] || y; } // brackets turn round with the order
        const base = res[res.length-1]; base.s += (x.pos==='sup'?'^':'_') + (s.length>1?'{'+s+'}':s); continue; }
      if (x.angle){ // ∠: the letter before (in Arabic order), the marked one, the letter after
        const prev = res.length && res[res.length-1].letter ? res.pop().s : '', nx = it[i+1] && it[i+1].letter && !it[i+1].pos ? it[++i].s : '';
        res.push({s:'زاوية{'+[prev, x.s, nx].filter(Boolean).join(' ')+'}', pos:''}); continue; }
      res.push({s: MIR[x.s] || x.s, pos:'', letter:x.letter});
    }
    // join: numbers right before letters stay glued visually by a space only
    return res.map(r=>r.s).join(' ').replace(/\s+/g,' ').trim();
  }
  // plain text runs (already in Arabic order) next to the equation: raised runs become powers
  // the spaces typed between two pieces stay (Zaher 2026-12-14): one or two spaces = one space as before (a double space is usually a slip), three or more stay as they are
  // (each extra space widens the gap), and a tab becomes مسافة{١٫٢٥} (1.25 cm) for each tab
  function gapCode(w){ const tabs = (w.match(/\t/g) || []).length, sp = w.length - tabs, s = sp > 2 ? ' '.repeat(sp) : ' ';
    return tabs ? ' مسافة{' + String(+(tabs * 1.25).toFixed(2)).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]).replace('.', '٫') + '}' + s : s; }
  function textLine(parts){ // parts: [{t, pos}]
    const toks = []; let ws = '';
    for (const {t,pos} of parts){
      for (let i = 0; i < t.length; ){
        const c = t[i];
        if (/\s/.test(c)){ ws += c === '\t' ? c : ' '; i++; continue; }
        let tok;
        if (isD(c)){ let k=i; while (k<t.length && (isD(t[k]) || (/[.,٫]/.test(t[k]) && isD(t[k+1])))) k++; tok=t.slice(i,k); i=k; }
        else if (c === 'ـ'){ tok = '−'; i++; }
        else if (isAr(c) && isAr(t[i+1])){ let k=i; while (k<t.length && isAr(t[k])) k++; const w=t.slice(i,k); tok = (w.length===2 && w[1]==='ـ' && !/[لبكفو]/.test(w[0])) || /^(سس|شش|صص|حح|عع)$/.test(w) ? w : 'نص{'+w+'}'; i=k; } // جـ: a symbol
        else { tok = c==='-'?'−':c; i++; }
        toks.push({tok, pos, ws, gap: i - tok.length > 0 && /\s/.test(t[i - (tok==='−'&&c==='ـ'?1:tok.length) - 1] || '') }); ws = '';
      }
    }
    const res = [], wsOf = []; const OPS = /^[=+−×÷±<>≤≥≠≈،,:;]$/;
    for (let k = 0; k < toks.length; k++){
      const x = toks[k]; wsOf[res.length] = x.ws; // the spaces typed before this piece
      if (!x.pos){ res.push(x.tok); continue; }
      let g = x.tok; while (toks[k+1] && toks[k+1].pos === x.pos){ g += toks[++k].tok; }
      const mk = x.pos==='sup'?'^':'_', nx = toks[k+1], prev = res[res.length-1];
      if (nx && !nx.pos && /^[٠-٩0-9]/.test(nx.tok) && /[٠-٩0-9]$/.test(g) && !nx.gap){ res.push(nx.tok + mk + '{' + g + '}'); k++; continue; } // ٥ then ٢ → ٢^٥
      if (prev && !OPS.test(prev)) res[res.length-1] = prev + mk + '{' + g + '}';
      else if (nx && !nx.pos){ res.push(nx.tok + mk + '{' + g + '}'); k++; }
      else res.push(g);
    }
    // neighbouring words become one text: نص{أوجد ناتج}
    const out = []; res.forEach((tk, j) => { const w = wsOf[j] || '', m = /^نص\{(.*)\}$/.exec(tk), last = out[out.length-1], lm = last && /^نص\{(.*)\}$/.exec(last);
      if (m && lm && !/\t/.test(w)) out[out.length-1] = 'نص{'+lm[1]+(w.length > 2 ? w : ' ')+m[1]+'}'; else if (lm && /^[،؟:.!]$/.test(tk)) out[out.length-1] = 'نص{'+lm[1]+tk+'}'; else { if (out.length) out.push(gapCode(w)); out.push(tk); } });
    return out.join('');
  }
  const A = 'http://schemas.openxmlformats.org/drawingml/2006/main';
  // text typed in the Mazeri math font: Latin keys drawn as Arabic letters (Arabic keyboard: s → س, U → ع …)
  // Mazeri fonts of the old booklets. Two kinds: "Mazeri Arabic Math symbol" puts the letters on Latin keys in alphabet order
  // (A أ, B ب, C ت … P ش … t tailed ش), as its glyph table shows; other Mazeri fonts follow the Arabic keyboard (a or A → ش, s → س, u → ع).
  const MAZKB = {q:'ض',w:'ص',e:'ث',r:'ق',t:'ف',y:'غ',u:'ع',i:'ه',o:'خ',p:'ح','[':'ج',']':'د',a:'ش',s:'س',d:'ي',f:'ب',g:'ل',h:'أ',j:'ت',k:'ن',l:'م',';':'ك',"'":'ط',z:'ئ',x:'ء',c:'ؤ',v:'ر',n:'ى',m:'ة','`':'ذ',H:'أ',Y:'إ',N:'آ',b:'لا'};
  const MAZSYM = {A:'أ',B:'ب',C:'ت',D:'ث',E:'ج',F:'ج',G:'خ',H:'ح',I:'د',J:'ء',K:'ر',L:'ر',M:'ز',N:'ذ',O:'س',P:'ش',Q:'ص',R:'ض',S:'ط',T:'ظ',U:'ع',V:'غ',W:'ف',X:'ق',Y:'ك',Z:'ل','[':'ل','\\':'م',']':'ن','^':'ه','_':'ه','`':'ه',a:'و',b:'ي',p:'ح',q:'ك',r:'حح',s:'سس',t:'شش',u:'صص'};
  function mazText(rp, t){ if (!rp || !t) return t; const f = [...rp.childNodes].filter(x => x.nodeType === 1).map(x => x.getAttribute('typeface') || '').join(' ');
    if (!/mazeri/i.test(f) || /symbol2/i.test(f)) return t; const sym = /symbol/i.test(f);
    return [...t].map(c => { const k = c.charCodeAt(0) >= 0xF020 && c.charCodeAt(0) <= 0xF0FF ? String.fromCharCode(c.charCodeAt(0) - 0xF000) : c;
      return sym ? (MAZSYM[k] || (/[A-Za-z]/.test(k) ? MAZSYM[k.toUpperCase()] || k : k)) : (MAZKB[k] || MAZKB[k.toLowerCase()] || c); })
      .map((x, i, a) => { if (sym || !/^[سشصحع]$/.test(x)) return x; const lt = y => y && /[\u0621-\u064A]/.test(y); return lt(a[i-1]) || lt(a[i+1]) ? x : x + x; }).join(''); } // a lone math letter of these fonts is the tailed one: سس شش صص حح عع
  // ق with ن above and ر below = combinations, ل = permutations: written ق{ن}{ر} / ل{ن}{ر} as in the tool
  const G = '(?:\\{([^{}]*)\\}|([^\\s{}^_]))';
  const CP_RE = new RegExp('(^|[^\\u0621-\\u064A])([قل])(?:\\^' + G + '_' + G + '|_' + G + '\\^' + G + ')(?![\\u0621-\\u064A])', 'g');
  function combPerm(code){ return String(code).replace(CP_RE, (m0, pre, L, a1, a2, b1, b2, c1, c2, d1, d2) => {
    const up = a1 != null || a2 != null ? (a1 != null ? a1 : a2) : (d1 != null ? d1 : d2), dn = a1 != null || a2 != null ? (b1 != null ? b1 : b2) : (c1 != null ? c1 : c2);
    return pre + L + '{' + up.trim() + '}{' + dn.trim() + '}'; }); }
  // brackets typed in right-to-left text come out mirrored or doubled (fonts that do not mirror, mixed runs): the lone { } ( ) of a line
  // are set right again by type: the nesting that needs the fewest changes (turn one round, or drop a doubled one)
  function fixBrackets(code){
    const tk = code.split(' ');
    // every bracket of the line in order: a lone one (a token by itself) may be turned round or dropped; ( ) inside other
    // tokens (an equation's own brackets, a power on a bracket) are counted as they are
    const PAIR = {'(':')','[':']','{':'}'}, TURN = {'(':')',')':'(','[':']',']':'[','{':'}','}':'{'};
    const seq = []; tk.forEach((x, i) => { if (TURN[x]) seq.push({ch:x, i}); else for (const c of x) if (c === '(' || c === ')') seq.push({ch:c, i:-1}); });
    const nests = a => { const st = []; for (const x of a){ if (PAIR[x]) st.push(PAIR[x]); else if (st.pop() !== x) return false; } return !st.length; };
    if (nests(seq.map(b => b.ch))) return code; // all right as they are
    if (nests(seq.map(b => b.i >= 0 ? TURN[b.ch] : b.ch))){ seq.forEach(b => { if (b.i >= 0) tk[b.i] = TURN[b.ch]; }); return tk.join(' '); } // typed in a font that does not mirror: turn them all
    for (const [o, c] of [['{','}'], ['(',')'], ['[',']']]){ // else per type, the fewest changes (turn one round, or drop a doubled one)
      const all = seq.filter(b => b.ch === o || b.ch === c), adj = all.filter(b => b.i >= 0), n = adj.length; if (!n || n > 12) continue;
      let best = null;
      for (let m = 0; m < (1 << n); m++){ // m: which lone ones open; a dropped one costs more than a turned one
        for (let drop = (all.length % 2 ? 0 : -1); drop < (all.length % 2 ? n : 0); drop++){
          let d = 0, ok = true, cost = drop >= 0 ? 2 : 0, k = 0;
          for (const b of all){ if (!ok) break; let op;
            if (b.i >= 0){ const kk = k++; if (kk === drop) continue; op = (m >> kk) & 1; if (op !== (b.ch === o ? 1 : 0)) cost++; }
            else op = b.ch === o ? 1 : 0;
            d += op ? 1 : -1; if (d < 0) ok = false; }
          if (ok && d === 0 && (!best || cost < best.cost)) best = { m, drop, cost };
        } }
      if (!best || !best.cost) continue;
      adj.forEach((b, k) => { tk[b.i] = k === best.drop ? '' : ((best.m >> k) & 1) ? o : c; });
    }
    return tk.filter(x => x !== '').join(' ');
  }
  // the booklet's red Q: a bullet of the paragraph, set on it or inherited from the box's list style: the letter Q (also in a symbol font),
  // a picture bullet, or a red bullet; buNone on the paragraph means no bullet
  function isQ(p){
    const pPr = kid(p,'pPr'); if (pPr && kid(pPr,'buNone')) return false;
    const lvl = +(pPr && pPr.getAttribute('lvl') || 0), body = p.parentNode, ls = body && kid(body,'lstStyle'), lp = ls && kid(ls,'lvl'+(lvl+1)+'pPr');
    const pick = n => (pPr && kid(pPr,n)) || (!(pPr && (kid(pPr,'buChar') || kid(pPr,'buBlip') || kid(pPr,'buAutoNum'))) && lp && kid(lp,n)) || null;
    if (lp && kid(lp,'buNone') && !(pPr && (kid(pPr,'buChar') || kid(pPr,'buBlip')))) return false;
    if (pick('buBlip')) return true;
    const ch = pick('buChar'); if (!ch) return false;
    let c = ch.getAttribute('char') || ''; if (c.charCodeAt(0) >= 0xF020 && c.charCodeAt(0) <= 0xF0FF) c = String.fromCharCode(c.charCodeAt(0) - 0xF000);
    if (c.toUpperCase() === 'Q') return true;
    const cl = pick('buClr'), rgb = cl && kid(cl,'srgbClr'), v = rgb && rgb.getAttribute('val');
    if (v && /^[0-9a-f]{6}$/i.test(v)){ const r = parseInt(v.slice(0,2),16), g = parseInt(v.slice(2,4),16), b = parseInt(v.slice(4,6),16); if (r > 150 && g < 90 && b < 90) return true; }
    return false;
  }
  function paraLine(p){ // one paragraph: text runs and equations in their (Arabic) order
    const segs = []; let txt = [], gap = ''; // gap: the spaces typed before the next piece (between text and equations too)
    const add = (s, lead) => { if (segs.length) segs.push(gapCode(gap + lead)); segs.push(s); gap = ''; };
    const flush = () => { if (txt.length){ const full = txt.map(x => x.t).join('').replace(/[^\S\t]/g, ' '), s = textLine(txt);
      if (s){ add(s, /^\s*/.exec(full)[0]); gap = /\s*$/.exec(full)[0]; } else gap += full; txt = []; } };
    for (const n of p.childNodes){
      if (n.nodeType !== 1) continue;
      if (n.localName === 'r' && n.namespaceURI === A){ const rp = kid(n,'rPr'); const bl = rp ? +(rp.getAttribute('baseline')||0) : 0; txt.push({t: mazText(rp, (kid(n,'t')||{}).textContent||''), pos: bl>0?'sup':bl<0?'sub':''}); }
      else { const ms = n.localName==='oMath' ? [n] : [...n.getElementsByTagNameNS(M,'oMath')]; if (ms.length){ flush(); for (const m of ms) add(conv(m), ''); } }
    }
    flush();
    if (isQ(p) && segs.length) segs.unshift('Q', ' '); // the booklet's red Q is a bullet of the paragraph
    return fixBrackets(segs.join(''));
  }
  // every shape that holds an equation → its code (one line per paragraph with math)
  function fromSlideXml(xml){
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    const out = [];
    for (const sp of doc.getElementsByTagName('*')){
      if (sp.localName !== 'sp' && sp.localName !== 'txBody') continue;
      if (sp.localName === 'txBody' && sp.parentNode && sp.parentNode.localName === 'sp') continue;
      if (!sp.getElementsByTagNameNS(M,'oMath').length && ![...sp.getElementsByTagNameNS(A,'t')].some(t=>t.textContent.trim())) continue; // equations, or plain text
      const nv = sp.getElementsByTagNameNS('*','cNvPr')[0];
      const lines = [...sp.getElementsByTagNameNS(A,'p')].map(paraLine).filter(Boolean); // every line of the box: sentences too
      const off = sp.getElementsByTagNameNS(A,'off')[0], ext = sp.getElementsByTagNameNS(A,'ext')[0], E = 12700;
      // colour of the writing itself (not of the bullet): the first run with visible text that has its own colour
      const runs = [...sp.getElementsByTagName('*')].filter(e => e.localName==='r' && [...e.childNodes].some(c => c.localName==='t' && c.textContent.trim()));
      const clr = runs.map(r => { const rp = kid(r,'rPr'); const f = rp && kid(rp,'solidFill'); return f && kid(f,'srgbClr'); }).find(Boolean);
      const szs = runs.map(r => kid(r,'rPr')).filter(Boolean).filter(r => !r.getAttribute('baseline')).map(r=>+r.getAttribute('sz')).filter(Boolean);
      let code = combPerm(lines.join('\n'));
      const lined = [...sp.getElementsByTagNameNS(M,'m'), ...sp.getElementsByTagNameNS(M,'eqArr')].length && code.split('\n').filter(l => /=/.test(l)).length > 1;
      if (lined) code = 'محاذاة{يساوي} ' + code; // the lines were lined up on = in PowerPoint
      out.push({id: nv ? nv.getAttribute('id') : '', name: nv ? nv.getAttribute('name') : '', code,
        left: off ? +off.getAttribute('x')/E : 0, top: off ? +off.getAttribute('y')/E : 0, width: ext ? +ext.getAttribute('cx')/E : 0, height: ext ? +ext.getAttribute('cy')/E : 0,
        color: clr ? '#'+clr.getAttribute('val').toLowerCase() : null, pt: szs.length ? Math.max(...szs)/100 : null});
    }
    return out;
  }
  function fromXml(xml){ return fromSlideXml(xml).map(x=>x.code); }
  return { conv, fromXml, fromSlideXml, paraLine, combPerm };
})();
if (typeof module !== 'undefined') module.exports = OMML;
