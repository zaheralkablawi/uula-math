// SPDX-License-Identifier: UNLICENSED
import { CHRE, chartParse } from './blocks/charts.js';
import { compileFn } from './blocks/functions.js';
import { G6RE, g6Parse } from './blocks/geometry.js';
import { colorOf, safeColor } from './colors.js';
import { CMDS, commandAt } from './commands.js';
import { CODES, ParseError } from './errors.js';
import { joinRows, normalizeMap, wrapOpener } from './source.js';
import { ALEFS, BIN, BRK, CIRCBLUE, FUNC_WORDS, HINTDOT, HINTW, MATH_LETTERS, NAMEDSYM, PLAINWORD, PLOTCOL, REL, SET_NAMES, SET_WORDS, decimalDigits, isDigit, isLetter, niceStep, toAr, toLatinDigits } from './symbols.js';

// Set names inside block bodies (Venn, arrow diagrams). Every spelling of a tailed set letter becomes the bare letter,
// which nameLab draws tailed again: the Mazeri glyphs of old pictures (U+E072–E075), the tailed Unicode letters,
// and مجموعة{X} (Raqeem 2026-12-16). Before 0.2.0 مجموعة{ش} was not seen as the universal set and became a
// third circle. Letters with no short tailed name (ن ل م ك …) keep مجموعة{X}, which the parser draws tailed.
const setNames = w => w
  .replace(/مجموعة\{\s*([سشصحع])\s*\}/g, '$1')
  .replace(/[\uE073\u{1EE4E}]/gu,'س').replace(/[\uE074\u{1EE54}]/gu,'ش').replace(/[\uE075\u{1EE51}]/gu,'ص').replace(/[\uE072\u{1EE47}]/gu,'ح').replace(/\u{1EE4F}/gu,'ع');

// Positions of a tree parsed from a piece of the source, moved to positions in the whole source.
function shiftPositions(nodes, to) {
  const seen = new Set();
  const go = v => {
    if (!v || typeof v !== 'object' || seen.has(v)) return; seen.add(v);
    if (Array.isArray(v)) { if (typeof v.pos === 'number') v.pos = to(v.pos); v.forEach(go); return; }
    if (typeof v.o0 === 'number') v.o0 = to(v.o0);
    if (typeof v.o1 === 'number') v.o1 = to(v.o1);
    for (const k in v) if (k !== 'o0' && k !== 'o1') go(v[k]);
  };
  go(nodes); return nodes;
}

class P {
  constructor(s){ this.s=s; this.i=0; }
  peek(k=0){ return this.s[this.i+k]; }
  err(code, m, pos){ throw new ParseError(code, m, pos!=null ? pos : this.at(this.i)); } // every reading problem has its own code (errors.js)
  at(k){ return this.map ? this.map[Math.min(k,this.map.length-1)]+this.off : null; }
  group(){ // expects '{'
    if (this.peek()!=='{') this.err(CODES.EXPECTED_GROUP, 'توقعت { بعد الأمر');
    this.i++; const gi=this.i; const r=this.seq('}'); r.pos=this.at(gi); if (this.peek()!=='}') this.err(CODES.UNCLOSED_BRACE, 'قوس { مفتوح ولم يُغلق', this.at(gi-1)); this.i++; return r;
  }
  raw(){ // text inside {...} kept as typed
    if (this.peek()!=='{') this.err(CODES.EXPECTED_GROUP, 'توقعت { بعد الأمر');
    let dep=0, j=this.i;
    for (; j<this.s.length; j++){ const ch=this.s[j]; if(ch==='{') dep++; else if(ch==='}'){ dep--; if(dep===0) break; } }
    if (j>=this.s.length) this.err(CODES.UNCLOSED_BRACE, 'قوس } غير مغلق');
    const r=this.s.slice(this.i+1,j); this.i=j+1; return r;
  }
  arg(){ // group or single atom
    while (this.peek()===' ') this.i++;
    if (this.peek()==='{') return this.group();
    if (this.peek()==='−' && /[0-9٠-٩\p{L}(]/u.test(this.s[this.i+1]||'')){ const m=this.atom(), a=this.atom(); if(!a) this.err(CODES.MISSING_SCRIPT, 'ينقصه ما بعد ^ أو _'); return [m,a]; } // س^−١ : the sign and its number go up together
    const a=this.atom(); if(!a) this.err(CODES.MISSING_SCRIPT, 'ينقصه ما بعد ^ أو _'); return [a];
  }
  seq(end){
    const out=[];
    while (this.i<this.s.length){
      const c=this.peek();
      if (end && c===end) break;
      if (c==='}' && end!=='}') this.err(CODES.UNEXPECTED_BRACE, 'قوس } زائد');
      if (c===')' && end===')') break;
      if (c===']' && end===']') break;
      if (c==='|' && end==='|') break;
      if (c==='^'||c==='_'){
        this.i++; const a=this.arg(); let base=out.pop()||{t:'row',c:[]};
        if (base.t==='scr'){ if(c==='^' && !base.sup) base.sup=a; else if(c==='_' && !base.sub) base.sub=a; else base={t:'scr',base:[base],[c==='^'?'sup':'sub']:a}; out.push(base); }
        else out.push({t:'scr',base:[base],[c==='^'?'sup':'sub']:a});
        continue;
      }
      if (c==="'"||c==='’'){
        let n=0; while(this.peek()==="'"||this.peek()==='’'){ n++; this.i++; }
        const base=out.pop()||{t:'row',c:[]}; out.push({t:'prime',base:[base],n}); continue;
      }
      if (c==='/' && this.s[this.i+1]==='/'){ this.i+=2; out.push({t:'txt',s:'∥',k:'rel'}); continue; } // // = parallel
      if (c==='/'){
        this.i++; let num=out.pop(); while(num && num.t==='space') num=out.pop();
        { const term=t=>t && t.t==='txt' && (t.k==='num'||t.k==='word'||t.k==='var'||t.k==='set'||t.k==='fn') && !t.plain; // ٢س/٣ = (٢س)/٣ like the visual editor: a coefficient joined to its letters stays in the numerator
          if (num && (term(num)||num.t==='scr') && term(out[out.length-1])){ const nn=[num]; while (term(out[out.length-1])) nn.unshift(out.pop()); num={t:'paren',o:'(',cl:')',c:nn}; } }
        while (this.peek()===' ') this.i++;
        let den = this.peek()==='{' ? {t:'row',c:this.group()} : this.atom();
        if(!num||!den) this.err(CODES.QUICK_FRACTION, 'الكسر المختصر يحتاج بسطًا ومقامًا مثل ٣/٤');
        const un = n => (n.t==='paren' && n.o==='(') ? n.c : [n];
        out.push({t:'frac',n:un(num),d:un(den)}); continue;
      }
      const a=this.atom(end);
      if (a && a.t==='txt' && a.k==='rel' && this.peek()==='؟'){ this.i++; out.push({t:'qover',c:[a]}); continue; } // ≥؟ (old books) = تحقق{≥}
      if(a) out.push(a);
    }
    return out;
  }
  plot(F){ const i0=this.i, body=this.raw(), nums=[]; // رسم{…}{س من}{إلى}{ص من}{إلى}
    while (this.peek()==='{' && nums.length<4){ const v=parseFloat(toLatinDigits(this.raw()).replace(/[−–]/g,'-').replace(/[٫،,]/g,'.')); nums.push(v); }
    const D0=F.pos?0:-5, D1=F.pos?10:5; let [x0=D0,x1=D1,y0,y1]=nums; if (!(x1>x0)){ x0=D0; x1=D1; } if (y0==null||isNaN(y0)) y0=x0; if (y1==null||isNaN(y1)||!(y1>y0)) y1=y0===x0?x1:y0+(x1-x0);
    const fns=[]; body.split(/[;؛]/).map(x=>x.trim()).filter(Boolean).forEach((part,k)=>{ const [e,c]=part.split('&'); const ex=(e||'').replace(/^\s*(ص|y)\s*=\s*/i,'').trim();
      if (!ex || HINTW.has(ex)) return; let f; try { f=compileFn(e); } catch(er){ this.err(CODES.GRAPH_EXPRESSION, 'لم أفهم الدالة: '+e.trim(), this.at(i0)); }
      fns.push({f, color: (c&&colorOf(c)) || PLOTCOL[k%PLOTCOL.length], expr:String(e).trim()}); });
    return {t:'plot', fns, x0, x1, y0, y1, grid:F.grid, nums:F.nums, nolab:F.nolab, xl:F.xl, yl:F.yl}; }
  graph(q1){ // تمثيل.بياني{ الدالة ⏎ شبكة ⏎ عدد ≤ س ≤ عدد ⏎ عدد ≤ ص ≤ عدد ⏎ أرقام }: delete a line to drop it (the older one-line form with & still works)
    const i0=this.i, body=this.raw(), split=(str,re)=>{ const out=[]; let d=0, a=0; for (let k=0;k<=str.length;k++){ const ch=str[k]; if (ch==='{') d++; else if (ch==='}') d--; else if ((ch===undefined || re.test(ch)) && d<=0){ out.push(str.slice(a,k).trim()); a=k+1; } } return out; };
    const key=w=>w.replace(/\s+/g,'').replace(/[أإآ]/g,'ا').replace(/ة$/,'ه'), isG=w=>key(w)==='شبكه', isN=w=>/^(ارقام|الارقام)$/.test(key(w)), REL=/[≤≥<>⩽⩾]/;
    const num=w=>{ const v=parseFloat(toLatinDigits(w||'').replace(/\s+/g,'').replace(/[−–]/g,'-').replace(/[٫،,]/g,'.')); return isNaN(v)?null:v; };
    const lab=w=>(w||'').replace(/\s+/g,' ').trim();
    if (split(body,/&/).length>1 && split(body,/;/).length<2){ // older form: الدالة & شبكة & س & ص & أرقام
      const parts=split(body,/&/), opt=parts.slice(1), grid=opt.some(isG), nums=opt.some(isN); let labs;
      if (parts.length===5) labs=[parts[2],parts[3]].map(w=>isG(w)||isN(w)?'':w); else labs=opt.filter(w=>w && !isG(w) && !isN(w));
      const xl=lab(labs[0]), yl=lab(labs[1]); return this.plotFrom(parts[0]||'', {pos:q1, grid, nums, nolab:!xl&&!yl, xl, yl}, i0); }
    const items=split(body,/;/).filter(Boolean); let grid=false, nums=false; const fns=[], axes=[];
    const pts=[], asy=[], tk={}, txts=[]; let common=null;
    for (const it of items){ if (isG(it)) grid=true; else if (isN(it)) nums=true;
      else if (/^تدريج/.test(it)){ const m=/^تدريج\s*(\.?\s*(س|ص))?\s*[:：]?\s*(.*)$/.exec(it); // تدريج س : ١/٤ (step) or تدريج س : ١، ٢، ٥ (the ticks themselves); fractions stay fractions
        const vals=[]; for (let w of m[3].split(/[،,]/).map(x=>x.trim()).filter(Boolean)){ const km=/^كسر\s*\{([^{}]*)\}\s*\{([^{}]*)\}$/.exec(w); if (km) w=km[1]+'/'+km[2];
          const neg=/^[−\-–]/.test(w), fm=/^[−\-–]?\s*([^/]+)\/(.+)$/.exec(w);
          if (fm){ const p=num(fm[1]), q=num(fm[2]); if (p!=null && q) vals.push({v:(neg?-1:1)*p/q, p:(neg?-1:1)*p, q}); } else { const v=num(w); if (v!=null) vals.push({v}); } }
        if (vals.length) for (const a of (m[2] ? [m[2]==='س'?'x':'y'] : ['x','y'])) tk[a]=vals; }
      else if (/^(ال)?علاقة\s*[:：]/.test(it)){ const re=/\(\s*([^()،,]+?)\s*[،,]\s*([^()]+?)\s*\)/g; let m; while ((m=re.exec(it))){ const x=num(m[1]), y=num(m[2]); if (x!=null && y!=null) pts.push({x,y,lab:'',rel:true}); } } // graph of a relation: a dot for each pair, no labels
      else if (/^نقط[ةه]/.test(it)){ const re=/([^\s()]*)\s*\(\s*([^()،,]+?)\s*[،,]\s*([^()]+?)\s*\)/g; let m; while ((m=re.exec(it.replace(/^نقط[ةه]\s*/,'')))){ const x=num(m[2]), y=num(m[3]); if (x!=null && y!=null) pts.push({x,y,lab:m[0].trim()}); } }
      else if (/^(ال)?حل\s*(ال)?مشترك|^منطقة\s*(ال)?حل/.test(it)){ const c=it.split('&')[1]; common=(c && (colorOf(c.trim())||(/^#[0-9a-f]{3,6}$/i.test(c.trim())?c.trim():null))) || '#d6609b'; } // حل مشترك & لون: only the common region of the inequalities is shaded (gap 33)
      else if (/^كتابة\s*[:：]/.test(it)){ const m=/^كتابة\s*[:：]\s*(.*?)\s*\(\s*([^()،,]+?)\s*[،,]\s*([^()]+?)\s*\)\s*$/.exec(it); if (m && num(m[2])!=null && num(m[3])!=null) txts.push({x:num(m[2]), y:num(m[3]), s:m[1]}); } // كتابة : منطقة الحل (٢ ، ٣): words at a point
      else if (/^(خط\.?)?تقارب/.test(it)){ const m=/(س|ص)\s*=\s*(.+)$/.exec(it); if (m && num(m[2])!=null) asy.push({ax:m[1]==='س'?'x':'y', v:num(m[2])}); }
      else if (/[سص]/.test(it) && (it.match(/[<>≤≥⩽⩾]/g)||[]).length===1) fns.push(it); // an inequality (any linear form) // an inequality to shade
      else if (REL.test(it)){ const ps=it.split(REL).map(x=>x.trim()); let lo=null, hi=null, nm='';
        if (ps.length>=3){ lo=num(ps[0]); nm=ps[1]; hi=num(ps[ps.length-1]); } else if (num(ps[0])!=null || ps[0]==='عدد'){ lo=num(ps[0]); nm=ps[1]; } else { nm=ps[0]; hi=num(ps[1]); }
        if (lo!=null && hi!=null && lo>hi) [lo,hi]=[hi,lo]; axes.push({lo,hi,nm:lab(nm)}); }
      else fns.push(it); }
    const D0=q1?0:-5, D1=q1?10:5, X=axes[0]||{lo:null,hi:null,nm:'س'}, Y=axes[1]||{lo:null,hi:null,nm:axes[0]?'':'ص'};
    if (!axes[1] && axes[0]) Y.nm='ص';
    let x0=X.lo??D0, x1=X.hi??(X.lo!=null&&X.lo>=D1?X.lo+10:D1); if (!(x1>x0)){ x0=D0; x1=D1; }
    let y0=Y.lo??(axes[1]?D0:x0), y1=Y.hi??(axes[1]?(y0>=D1?y0+10:D1):x1); if (!(y1>y0)){ y0=x0; y1=x1; }
    const rp=pts.filter(q=>q.rel); if (rp.length && !fns.length){ // limits left as «عدد»: fit the relation's points with a square of room around them
      const xs=rp.map(q=>q.x), ys=rp.map(q=>q.y);
      if (X.lo==null) x0=Math.min(q1?0:-1, Math.floor(Math.min(...xs))-1); if (X.hi==null) x1=Math.max(1, Math.ceil(Math.max(...xs))+1);
      if (Y.lo==null) y0=Math.min(q1?0:-1, Math.floor(Math.min(...ys))-1); if (Y.hi==null) y1=Math.max(1, Math.ceil(Math.max(...ys))+1); }
    return this.plotFrom(fns.join(';'), {pos:q1, grid, nums, nolab:!X.nm&&!Y.nm, xl:X.nm, yl:Y.nm, range:[x0,x1,y0,y1], pts, asy, tk:(tk.x||tk.y)?tk:null, common, txts}, i0); }
  plotFrom(body, F, i0){ const nums=[];
    while (this.peek()==='{' && nums.length<4){ const v=parseFloat(toLatinDigits(this.raw()).replace(/[−–]/g,'-').replace(/[٫،,]/g,'.')); nums.push(v); }
    const D0=F.pos?0:-5, D1=F.pos?10:5; let [x0=D0,x1=D1,y0,y1]=nums; if (!(x1>x0)){ x0=D0; x1=D1; } if (y0==null||isNaN(y0)) y0=x0; if (y1==null||isNaN(y1)||!(y1>y0)) y1=y0===x0?x1:y0+(x1-x0);
    if (F.range && !nums.length) [x0,x1,y0,y1]=F.range;
    const fns=[]; body.split(/[;؛]/).map(x=>x.trim()).filter(Boolean).forEach((e,k)=>{ let col=null; const lm=/^لون\s*\{([^{}]*)\}\s*\{(.*)\}$/s.exec(e); if (lm){ col=colorOf(lm[1]); e=lm[2]; }
      // any linear inequality in س and ص (ص − س − ٢ ≥ ٠ ، ٢س + ٣ص < ٦): moved to one side, the edge solved for ص (or س)
      const gq=/^([^<>≤≥⩽⩾]+?)\s*([<>≤≥⩽⩾])\s*([^<>≤≥⩽⩾]+)$/.exec(e.replace(/&[^&]*$/, m=>{ col=colorOf(m.slice(1))||col; return ''; }));
      if (gq && !/^\s*(ص|y|س|x)\s*$/i.test(gq[1])){
        const big=/[>≥⩾]/.test(gq[2]), strict=/[<>]/.test(gq[2]);
        let g0, g1, g2; try { const sub=v=>('('+gq[1]+')-('+gq[3]+')').replace(/ص|(?<![a-z])y(?![a-z])/gi,'('+v+')'); g0=compileFn(sub(0)); g1=compileFn(sub(1)); g2=compileFn(sub(2)); } catch(er){ this.err(CODES.GRAPH_EXPRESSION, 'لم أفهم المتباينة: '+e.trim(), this.at(i0)); }
        const A=x=>g1(x)-g0(x), xs=[-3,-1,0.5,2,4];
        if (xs.some(x=>Math.abs(g2(x)-2*g1(x)+g0(x))>1e-6*(1+Math.abs(g0(x))))) this.err(CODES.GRAPH_EXPRESSION, 'المتباينة يجب أن تكون خطية في ص: '+e.trim(), this.at(i0));
        if (xs.every(x=>Math.abs(A(x))<1e-12)){ // no ص: a vertical edge س = عدد
          const c=g0(1)-g0(0); if (Math.abs(c)<1e-12) this.err(CODES.GRAPH_EXPRESSION, 'لم أفهم المتباينة: '+e.trim(), this.at(i0));
          const xs0=-g0(0)/c; fns.push({f:()=>xs0, color: col || PLOTCOL[k%PLOTCOL.length], ineq:{up: big===(c>0), strict, vert:true}, expr:String(e).trim()}); return; }
        const a0=A(xs.find(x=>Math.abs(A(x))>1e-12));
        fns.push({f:x=>-g0(x)/A(x), color: col || PLOTCOL[k%PLOTCOL.length], ineq:{up: big===(a0>0), strict, vert:false}, expr:String(e).trim()}); return; }
      const iq=/^\s*(ص|y|س|x)\s*([<>≤≥⩽⩾])\s*(.+)$/i.exec(e); // inequality: shade above / below (or right / left), dashed edge for < >
      if (iq){ let rhs=iq[3]; const ai=rhs.lastIndexOf('&'); if (ai>=0){ col=colorOf(rhs.slice(ai+1))||col; rhs=rhs.slice(0,ai); } if (HINTW.has(rhs.trim())) return;
        const big=/[>≥⩾]/.test(iq[2]), strict=/[<>]/.test(iq[2]); let f; try { f=compileFn('ص = '+rhs); } catch(er){ this.err(CODES.GRAPH_EXPRESSION, 'لم أفهم المتباينة: '+e.trim(), this.at(i0)); }
        fns.push({f, color: col || PLOTCOL[k%PLOTCOL.length], ineq:{up:big, strict, vert:/^(س|x)$/i.test(iq[1])}, expr:String(e).trim()}); return; }
      let style=null; { const pp=e.split('&'); if (pp.length>1){ e=pp[0]; for (const tk of pp.slice(1).map(x=>x.trim())){ if (/^متقطع/.test(tk)) style='dash'; else if (/^منقط/.test(tk)) style='dot'; else if (/^متصل/.test(tk)) style=null; else col=colorOf(tk)||col; } } }
      // an equation in any form (س + ص = ٦ ، ٢س − ص = ٤ ، س = ٣ ، س^٢ + ص^٢ = ٢٥): solved for ص (linear or quadratic in ص), or a vertical line
      const eq=/^([^=]+)=([^=]+)$/.exec(e);
      if (eq && /[سصxy]/i.test(e) && !/^\s*(ص|y|د\s*\(\s*(س|x)\s*\)|f\s*\(\s*x\s*\))\s*$/i.test(eq[1]) && !HINTW.has(eq[2].trim())){
        const bad=()=>this.err(CODES.GRAPH_EXPRESSION, 'لم أفهم المعادلة: '+e.trim(), this.at(i0)); let G=[];
        try { const sub=v=>('('+eq[1]+')-('+eq[2]+')').replace(/ص|(?<![a-z])y(?![a-z])/gi,'('+v+')'); G=[0,1,2,3].map(v=>compileFn(sub(v))); } catch(er){ bad(); }
        const xs=[-3,-1,0.5,2,4], co=x=>{ const [a,b,c,d]=G.map(g=>g(x)); return {c:a, b:(-3*a+4*b-c)/2, a:(a-2*b+c)/2, d3:d-3*c+3*b-a}; }; // g(ص) = aص² + bص + c
        if (xs.some(x=>{ const q=co(x); return Math.abs(q.d3)>1e-6*(1+Math.abs(q.c)); })) this.err(CODES.GRAPH_EXPRESSION, 'المعادلة يجب أن تكون من الدرجة الأولى أو الثانية في ص: '+e.trim(), this.at(i0));
        const quad=xs.some(x=>Math.abs(co(x).a)>1e-12), lin=xs.some(x=>Math.abs(co(x).b)>1e-12), color=col || PLOTCOL[k%PLOTCOL.length];
        if (quad){ for (const sg of [1,-1]) fns.push({f:x=>{ const q=co(x), D=q.b*q.b-4*q.a*q.c; return D<0?NaN:(-q.b+sg*Math.sqrt(D))/(2*q.a); }, style, color, expr:String(e).trim()}); return; }
        if (lin){ fns.push({f:x=>{ const q=co(x); return -q.c/q.b; }, style, color, expr:String(e).trim()}); return; }
        const c1=G[0](1)-G[0](0); if (Math.abs(c1)<1e-12) bad(); // no ص: س = عدد
        fns.push({f:()=>NaN, vline:-G[0](0)/c1, style, color, expr:String(e).trim()}); return; }
      const ex=e.replace(/^\s*(ص|y)\s*=\s*/i,'').trim();
      if (!ex || HINTW.has(ex)) return; let f; try { f=compileFn(e); } catch(er){ this.err(CODES.GRAPH_EXPRESSION, 'لم أفهم الدالة: '+e.trim(), this.at(i0)); }
      fns.push({f, style, color: col || PLOTCOL[k%PLOTCOL.length], expr:String(e).trim()}); });
    return {t:'plot', fns, x0, x1, y0, y1, grid:F.grid, nums:F.nums, nolab:F.nolab, xl:F.xl, yl:F.yl, pts:F.pts||[], asy:F.asy||[], tk:F.tk||null, common:F.common||null, txts:F.txts||[]}; }
  atom(end){ const i0=this.i; const r=this.atom0(end);
    if (r && typeof r==='object'){ const c=commandAt(this.s, i0); if (c && r.cmd===undefined) r.cmd=c; } // the command name as written (old names kept: see commands.js)
    if (r && typeof r==='object' && this.map){ r.o0=this.at(i0); r.o1=this.at(this.i); } return r; }
  atom0(end){
    const s=this.s; const c=this.peek(); if(c===undefined) return null;
    if (s[this.i]==='Q' && !/[a-zA-Z]/.test(s[this.i+1]||'')){ this.i++; return {t:'qmark'}; } // red Q of the booklet questions
    if (s.startsWith('محاذاة{', this.i)){ this.i+=6; const v=this.raw().trim(); return {t:'align', v:({'يمين':'right','يسار':'left','وسط':'center','يساوي':'eq','=':'eq'})[v]||'right'}; } // alignment of this line and the next ones
    if (s.startsWith('مخطط.سهمي', this.i) && /^مخطط\.سهمي(\.مستطيل)?\{/.test(s.slice(this.i, this.i+20))){ const isRect=s.startsWith('مخطط.سهمي.مستطيل', this.i); this.i+=isRect?16:9; const body=this.raw();
      // arrow diagram: one set (النقاط : …) or two sets (س : … / ص : …), then العلاقة : (أ، ب)، …
      const lab=t=>{ t=t.trim(); try { return new P(normalizeMap(t).s).seq(null); } catch(e){ return [{t:'txt',s:t,k:'word'}]; } };
      const key=t=>toLatinDigits(t).replace(/\s+/g,'').replace(/[−–]/g,'-');
      const untail=setNames;
      const mk=()=>({els:[], idx:new Map(), add(e,hintOk){ e=e.trim(); if (!e) return -1; if (HINTW.has(e)){ if (!hintOk) return -1; this.els.push(lab(e)); return this.els.length-1; } const k=key(e); if (!this.idx.has(k)){ this.idx.set(k, this.els.length); this.els.push(lab(e)); } return this.idx.get(k); }});
      const one=mk(), sets=[], pairs=[]; let rev=false;
      for (const ln of body.split(/[;؛]/).map(x=>x.trim()).filter(Boolean)){ const ci=ln.search(/[:：]/); const nm=untail(ci<0?'':ln.slice(0,ci)).replace(/\s+/g,''), el=ci<0?ln:ln.slice(ci+1);
        if (/^عكس(ال)?(اسهم|أسهم)?$/.test(ln.replace(/\s+/g,''))){ rev=true; continue; } // عكس الأسهم: the arrows point the other way (Zaher 2026-12-14)
        if (/^(ال)?(نقاط|عناصر|مجموعة)$/.test(nm)){ el.split(/[،,]/).forEach(x=>one.add(x,true)); continue; }
        if (/^(ال)?علاقة$/.test(nm) || !nm){ const re=/\(\s*([^()،,]+?)\s*[،,]\s*([^()،,]+?)\s*\)/g; let m; while ((m=re.exec(el))) pairs.push([m[1],m[2]]); continue; }
        const S=mk(); S.name=nm; el.split(/[،,]/).forEach(x=>S.add(x,true)); sets.push(S); }
      const nameLab=q=>SET_NAMES.has(q) ? [{t:'txt',s:q,k:'set'}] : lab(q);
      if (sets.length>=2){ const [A,B]=sets, rel=[]; for (const [a,b] of pairs){ const i=A.add(a), j=B.add(b); if (i>=0 && j>=0) rel.push([i,j]); }
        return {t:'arrows2', A:{els:A.els, name:nameLab(A.name)}, B:{els:B.els, name:nameLab(B.name)}, rel, rect:isRect, rev}; }
      const rel=[]; for (const [a,b] of pairs){ const i=one.add(a), j=one.add(b); if (i>=0 && j>=0) rel.push(rev?[j,i]:[i,j]); }
      if (!one.els.length) this.err(CODES.BLOCK_CONTENT, 'اكتب النقاط: النقاط : ١، ٢، ٣');
      return {t:'arrows', pts:one.els, rel}; }
    if (s.startsWith('فن{', this.i) || s.startsWith('فن.ثلاثي{', this.i)){ this.i+=s.startsWith('فن{', this.i)?2:8; const body=this.raw(); // Venn: one line per region  أ : ١، ٢ / أ ∩ ب : ٣ / ش : ٧
      const lab=t=>{ t=t.trim(); try { return new P(normalizeMap(t).s).seq(null); } catch(e){ return [{t:'txt',s:t,k:'word'}]; } };
      const sets=[], reg={}, raw={}, inter=[]; let U=null, uRaw=[];
      const untail=setNames;
      const key=t=>HINTW.has(t) ? Symbol() : toLatinDigits(t).replace(/\s+/g,'').replace(/[−–]/g,'-');
      const shadeSrc=[]; let flip=false, forceLay='', subPair=null, mix=0, vsize=0, voval=0, vbold=false, uhide=false;
      for (const ln of body.split(/[;؛]/).map(x=>x.trim()).filter(Boolean)){ if (/^مقلوبة?$/.test(ln.replace(/\s+/g,''))){ flip=true; continue; } const ci=ln.search(/[:：]/); const nm=untail((ci<0?ln:ln.slice(0,ci)).trim()), el=ci<0?'':ln.slice(ci+1);
        if (/^(ت?ظل[ّ]?ي?ل)$/.test(nm.replace(/\s+/g,''))){ shadeSrc.push(untail(el)); continue; } // ظلل : س ∩ ع & أحمر
        { const nn=nm.replace(/\s+/g,''); if (nn==='توزيع'){ mix=parseInt(toLatinDigits(el.trim()))||0; continue; } if (nn==='أسماءعريضة'){ vbold=true; continue; } if (/^[إا]خفاء(ش|الشاملة)$/.test(nn)){ uhide=true; continue; } // إخفاء ش: the universal set is kept but not drawn (Zaher 2026-12-16) // أسماء عريضة: the set names in bold (Zaher 2026-12-15)
          if (nn==='حجم'){ vsize=parseInt(toLatinDigits(el.trim()))||0; continue; } if (/^بيضوي[ةه]?$/.test(nn)){ voval=parseInt(toLatinDigits(el.trim()))||0; continue; } // حجم : ١٢٠ (% of the size), بيضوي : ٧٠ (height % of width) (Zaher 2026-12-15) // توزيع : ٣ = another placing of the elements (Zaher 2026-12-14)
          if (/^منفصل(ة|تان|ان)?$/.test(nn)){ forceLay='apart'; continue; } // the shape without elements (Zaher 2026-12-14): منفصلة = apart, س ⊂ ص = س inside ص
          const sm=/^(.+?)[⊂⊆](.+)$/.exec(nn); if (sm){ subPair=[sm[1], sm[2]]; continue; } }
        const els=el.split(/[،,]/).map(x=>x.trim()).filter(x=>x && !HINTW.has(x)); // the grey word العناصر is not drawn: sets without elements (Zaher 2026-12-14)
        if (/^(ش|الشاملة|خارج|U)$/.test(nm.replace(/\s+/g,''))){ U=nm.replace(/\s+/g,'')==='خارج'?'':nm.trim(); uRaw=els; continue; }
        const parts=nm.split(/[∩]/).map(x=>x.replace(/\s+/g,'')).filter(Boolean); if (!parts.length) continue;
        for (const q of parts) if (!sets.includes(q) && sets.length<3) sets.push(q);
        const k=parts.map(q=>sets.indexOf(q)).filter(i=>i>=0).sort().join(''); if (!k) continue;
        raw[k]=(raw[k]||[]).concat(els); if (k.length>1 && els.some(e=>!HINTW.has(e))) inter.push(k); }
      let out;
      if (inter.length){ for (const k in raw) reg[k]=raw[k].map(lab); out=uRaw.map(lab); } // regions written by hand: أ means «أ only»
      else { // only the sets are written: every element goes to its region by itself, and ش keeps what is outside them all
        const seen=new Map(), order=[];
        sets.forEach((q,i)=>{ for (const e of raw[String(i)]||[]){ const kk=key(e); if (!seen.has(kk)){ seen.set(kk,{e,m:new Set()}); order.push(kk); } seen.get(kk).m.add(i); } });
        for (const kk of order){ const o=seen.get(kk), r=[...o.m].sort().join(''); (reg[r]=reg[r]||[]).push(lab(o.e)); }
        out=uRaw.filter(e=>!seen.has(key(e))).map(lab);
        if (sets.length===2){ const rc={}; for (const kk of order){ const o=seen.get(kk); if (!HINTW.has(o.e)){ const r=[...o.m].sort().join(''); rc[r]=(rc[r]||0)+1; } }
          const a=rc['0']>0, b=rc['1']>0, ab=rc['01']>0; var lay = a && b && !ab ? 'apart' : (ab && !a && b ? 'sub0' : (ab && a && !b ? 'sub1' : '')); } }
      if (sets.length===2){ if (forceLay==='apart') lay='apart'; else if (subPair){ const i=sets.indexOf(subPair[0]); if (i>=0 && sets.indexOf(subPair[1])===1-i) lay='sub'+i; } }
      if (sets.length===2 && subPair && (lay==='sub0' || lay==='sub1')){ const ii=lay[3]; if (reg[ii] && reg[ii].length){ reg['01']=(reg['01']||[]).concat(reg[ii]); delete reg[ii]; } } // inside: the inner set's elements sit inside both circles
      if (sets.length<1) this.err(CODES.BLOCK_CONTENT, 'اكتب مجموعة واحدة على الأقل: أ : …'); // one set = one circle (Zaher 2026-12-14)
      // shading: ∩ ∪ − (difference), ′ or ' (complement), brackets; each region is a key of set indices ('01'…) or 'out'
      const N=sets.length, ALL=['out']; for (let m=1;m<(1<<N);m++){ let k=''; for (let i=0;i<N;i++) if (m&(1<<i)) k+=i; ALL.push(k); }
      const shade=[]; shadeSrc.forEach((txt,si)=>{ const ai=txt.lastIndexOf('&'), ex=(ai<0?txt:txt.slice(0,ai)), col=ai<0?null:colorOf(txt.slice(ai+1));
        const tk=[]; const re=/\s*([()∩∪\-−\\'′]|[^\s()∩∪\-−\\'′]+)/gy; let mm; while ((mm=re.exec(ex))) tk.push(mm[1]); let q=0;
        const atom=()=>{ const t=tk[q++]; let S; if (t==='('){ S=E(); if (tk[q]===')') q++; } else if (t==='ش'||t==='الشاملة') S=new Set(ALL); else { const i=sets.indexOf((t||'').replace(/\s+/g,'')); if (i<0) this.err(CODES.UNKNOWN_SET, 'لم أعرف المجموعة: '+(t||'')); S=new Set(ALL.filter(k=>k.includes(String(i)))); }
          while (tk[q]==="'"||tk[q]==='′'){ q++; S=new Set(ALL.filter(k=>!S.has(k))); } return S; };
        const T=()=>{ let S=atom(); while (tk[q]==='∩'){ q++; const B=atom(); S=new Set([...S].filter(k=>B.has(k))); } return S; };
        const E=()=>{ let S=T(); while (tk[q]==='∪'||tk[q]==='-'||tk[q]==='−'||tk[q]==='\\'){ const o=tk[q++], B=T(); S=o==='∪' ? new Set([...S,...B]) : new Set([...S].filter(k=>!B.has(k))); } return S; };
        if (tk.length) shade.push({keys:[...E()], color: col || ['#2072e0','#e8533f','#2fa84f','#f0a020'][si%4]}); });
      const nameLab=q=>SET_NAMES.has(q) ? [{t:'txt',s:q,k:'set'}] : lab(q); // set names in the tailed letters of the booklet
      if (uhide){ U=null; out=[]; }
      return {t:'venn', sets:sets.map(nameLab), n:sets.length, reg, U:U===null?null:(U?nameLab(U.replace(/\s+/g,'')):[]), out, shade, lay:typeof lay==='string'?lay:'', flip, mix, vsize, voval, bold:vbold}; }
    if (s.startsWith('شجرة.احتمالات{', this.i)){ this.i+=13; const body=this.raw(); let k=0; // probability tree: each branch  الحدث : الاحتمال (فرع * فرع); first branch on top
      const SEP=/[*×∗·;؛]/, lab=t=>{ t=t.trim(); if (!t) return null; try { return new P(normalizeMap(t).s).seq(null); } catch(e){ return [{t:'txt',s:t,k:'word'}]; } };
      const ws=()=>{ while (k<body.length && /\s/.test(body[k])) k++; };
      const node=()=>{ ws(); let a=k, d=0; while (k<body.length){ const ch=body[k]; if (ch==='{') d++; else if (ch==='}') d--; else if (!d && (/[()]/.test(ch) || SEP.test(ch))) break; k++; }
        const L=body.slice(a,k).trim(); ws(); const kids=[];
        if (body[k]==='('){ k++; for(;;){ ws(); if (k>=body.length) break; if (body[k]===')'){ k++; break; } if (SEP.test(body[k])){ k++; continue; } const c=node(); if (c) kids.push(c); else k++; } }
        if (!L && !kids.length) return null; const ci=L.search(/[:：]/), ev=ci<0?L:L.slice(0,ci), pr=ci<0?'':L.slice(ci+1);
        return {l:lab(ev)||[{t:'txt',s:' ',k:'word'}], p:lab(pr), kids}; };
      const root={l:null, p:null, kids:[]}; for(;;){ ws(); if (k>=body.length) break; if (SEP.test(body[k])||body[k]===')'){ k++; continue; } const c=node(); if (c) root.kids.push(c); else k++; }
      if (!root.kids.length) this.err(CODES.BLOCK_CONTENT, 'اكتب الفروع: الحدث : الاحتمال');
      return {t:'ptree', root}; }
    if (s.startsWith('تحليل.شجرة{', this.i)){ this.i+=10; const body=this.raw(); let k=0; // factor tree: root, then each branch as  عدد (عدد * عدد); the first branch is drawn on the right
      const SEP=/[*×∗·;؛]/, lab=t=>{ t=t.trim(); try { return new P(normalizeMap(t).s).seq(null); } catch(e){ return [{t:'txt',s:t,k:'word'}]; } };
      const ws=()=>{ while (k<body.length && /\s/.test(body[k])) k++; };
      const node=()=>{ ws(); let a=k; while (k<body.length && !/[()]/.test(body[k]) && !SEP.test(body[k])) k++; const L=body.slice(a,k).trim(); ws(); const kids=[];
        if (body[k]==='('){ k++; for(;;){ ws(); if (k>=body.length) break; if (body[k]===')'){ k++; break; } if (SEP.test(body[k])){ k++; continue; } const c=node(); if (c) kids.push(c); else k++; } }
        return L||kids.length ? {l:lab(L||' '), kids} : null; };
      const root=node(); if (!root) this.err(CODES.BLOCK_CONTENT, 'اكتب العدد أولًا'); for(;;){ ws(); if (k>=body.length) break; if (SEP.test(body[k])||body[k]===')'){ k++; continue; } const c=node(); if (c) root.kids.push(c); else k++; }
      return {t:'ftree', root}; }
    if (s.startsWith('تحليل.رأسي{', this.i) || s.startsWith('تحليل.راسي{', this.i)){ this.i+=10; const body=this.raw(); // prime factorization: one row per line, number | factor
      const rows=body.split(/[;؛]/).map(r=>r.trim()).filter(Boolean).map(r=>{ const k=r.search(/[|│]/); const [a,b]=k<0?[r,'']:[r.slice(0,k),r.slice(k+1)];
        const cell=t=>{ t=t.trim(); if (!t) return null; try { return new P(normalizeMap(t).s).seq(null); } catch(e){ return [{t:'txt',s:t,k:'word'}]; } }; return [cell(a), cell(b)]; });
      return {t:'factor', rows}; }
    if (s.startsWith('شبكة', this.i)){ const m=/^شبكة(\.ربع\.(?:أول|اول))?(?=\{)/.exec(s.slice(this.i, this.i+20)); // شبكة{ شبكة ⏎ عدد ≤ س ≤ عدد ⏎ عدد ≤ ص ≤ عدد ⏎ أرقام }; شبكة{٥} still works
      if (m){ const i1=this.i; this.i+=m[0].length; const j=this.i; let body; try { body=this.raw(); } catch(e){ body=''; } this.i=j;
        if (m[1] || /[;≤≥<>⩽⩾]|شبكة|[أا]رقام/.test(body)) return this.graph(!!m[1]); this.i=i1; } }
    if (s.startsWith('جدول.', this.i)){ const m=/^جدول((?:\.(?:عنوان|قيم|داخلي)){2,3})(?=\{)/.exec(s.slice(this.i, this.i+30)); // one table, any mix: جدول.عنوان.قيم.داخلي (header row, header column, inner lines only)
      if (m){ this.i+=m[0].length; return {t:'table', kind:'tblx', h:/عنوان/.test(m[1]), v:/قيم/.test(m[1]), inner:/داخلي/.test(m[1]), rows:splitRows(this.group())}; } }
    if (s.startsWith('أقواس', this.i)){ const m=/^أقواس((?:\.[ء-ي]+){0,2})(?=\{)/.exec(s.slice(this.i, this.i+40)); // أقواس.يمين.يسار{…}: any brackets around anything (Zaher 2026-12-14)
      if (m){ const k=m[1].split('.').filter(Boolean).map(w=>BRK[w]); if (k.every(x=>x!=null)){ this.i+=m[0].length; return {t:'brk', r:k.length?k[0]:'(', l:k.length>1?k[1]:k.length?k[0]:'(', c:this.group()}; } } }
    if (s.startsWith('تمثيل.بياني', this.i)){ const m=/^تمثيل\.بياني(\.ربع\.(?:أول|اول))?(?=\{)/.exec(s.slice(this.i, this.i+30)); if (m){ this.i+=m[0].length; return this.graph(!!m[1]); } }
    if (s.startsWith('رسم', this.i)){ const m=/^رسم((?:\.(?:موجبة|محاور|فارغة|فارغ|خالية))*)(?=\{)/.exec(s.slice(this.i, this.i+60)); // رسم.موجبة.محاور.فارغ.خالية …: any mix
      if (m){ this.i+=m[0].length; const md=m[1]; return this.plot({pos:/موجبة/.test(md), grid:!/محاور/.test(md), nums:!/فارغ/.test(md), nolab:/خالية/.test(md)}); } }
    if (s.startsWith('قيمة.معيارية', this.i) && !isLetter(s[this.i+12]||'')){ this.i+=12; return {t:'txt',s:'ں',k:'word'}; } // the standard score letter (Raqeem 2026-12-16)
    if (s.startsWith('تكرار{', this.i)){ this.i+=5; const i0=this.i, c=this.group(), v=parseInt(toLatinDigits(s.slice(i0+1,this.i-1).trim()),10); return {t:'tally', n: v>0 ? Math.min(v,200) : 0, c}; } // tally marks: تكرار{٧} = one bundle of five + two (gap 16)
    if (s.startsWith('قبعة{', this.i)){ this.i+=4; return {t:'hat', c:this.group()}; } // hat over an estimated value: قبعة{ص} = ص̂ (gap 29)
    if (s.startsWith('تحقق{', this.i)){ this.i+=4; return {t:'qover', c:this.group()}; } // a relation with ؟ over it while checking: تحقق{≥} (gap 35; ≟ still works)
    if (s.startsWith('تمييز{', this.i)){ this.i+=5; const i0=this.i, r=this.raw(); if (this.peek()==='{') return {t:'hilite', col:colorOf(r.trim())||'#FFF200', c:this.group()}; this.i=i0; return {t:'hilite', col:'#FFF200', c:this.group()}; } // a highlighter behind a part: تمييز{٫} yellow, تمييز{أخضر}{…} (gap 41)
    if (s.startsWith('مجموعة{', this.i)){ const m=/^مجموعة\{\s*([\u0621-\u064A\u066E\u06BA])\s*\}/.exec(s.slice(this.i, this.i+14)); // مجموعة{س}: the tailed (set) letter, Raqeem standard 2026-12-16; old سس صص … still work
      if (m){ this.i+=m[0].length; return {t:'txt', s:m[1], k:'set'}; } }
    { const m=G6RE.exec(s.slice(this.i, this.i+14)); if (m && !/[ء-ي.]/.test(s[this.i-1]||'')){ this.i+=m[0].length; return g6Parse(m[1], this.raw(), w=>this.err(CODES.BLOCK_CONTENT, w)); } } // gaps 11, 12, 18
    { const m=CHRE.exec(s.slice(this.i, this.i+16)); if (m && !/[ء-ي.]/.test(s[this.i-1]||'')){ this.i+=m[0].length; return chartParse(m[1], this.raw()); } } // statistics charts (gap group 6)
    for (const [k,t] of CMDS){
      if (s.startsWith(k,this.i)){
        const nx=s[this.i+k.length];
        if (nx==='{'||nx==='['){
          this.i+=k.length;
          if (t==='root'){ let idx=null; if(this.peek()==='['){ this.i++; idx=this.seq(']'); if(this.peek()!==']') this.err(CODES.UNCLOSED_BRACKET, 'قوس [ مفتوح ولم يُغلق'); this.i++; } return {t:'root',idx,c:this.group()}; }
          if (t==='frac'){ const n=this.group(); while(this.peek()===' ') this.i++; const d=this.group(); return {t:'frac',n,d}; }
          if (t==='abs') return {t:'paren',o:'|',cl:'|',c:this.group()};
          if (t==='bar') return {t:'bar',c:this.group()};
          if (t==='under') return {t:'under',c:this.group()};
          if (t==='line'||t==='vec'||t==='arc') return {t:'deco',kind:t,c:this.group()};
          if (/^(line|vec|arc)(r?b|r)$/.test(t)){ const m=/^(line|vec|arc)(r?)(b?)$/.exec(t); return {t:'deco',kind:m[1],right:!!m[2],below:!!m[3],c:this.group()}; } // marks below / arrow to the right (2026-12-14)
          if (t==='triu'||t==='trid') return {t:'tri',below:t==='trid',c:this.group()};
          const opt = () => this.peek()==='{' ? this.group() : null;
          if (t==='over'){ const c=this.group(); return {t:'strike',noline:true,c,r:opt()}; } // small number above, no strike line
          if (t==='strike'||t==='strikeb'){ const c=this.group(); return {t:'strike',below:t==='strikeb',c,r:opt()}; }
          if (t==='mathify'){ // رمز{أب}: every letter as a Mazeri math letter
            const txt=this.raw(); const c=[];
            for (const ch of txt.replace(/جـ/g,'\u0001').replace(/[\u0640\u064B-\u065F\u0670]/g,'')){ if (ch===' ') c.push({t:'space'}); else if (MATH_LETTERS.has(ch)) c.push({t:'txt',s:ch==='\u0001'?'جـ':ch,k:'var'}); else c.push({t:'txt',s:ch,k:'word'}); }
            return {t:'row',c}; }
          if (t==='plain'){ // نص{…}: written as ordinary text; $…$ inside it (and a letter with ـ like جـ) is drawn as math
            const b0=this.i+1, txt=this.raw().replace(/(^|[\s(،,.:؛])((?![لبكفو])[\u0621-\u064A]ـ)(?=$|[\s)،,.:؛])/g, '$1$$$2$$').replace(/مسافة\{[^{}]*\}/g, m => '$'+m+'$'); // لـ بـ كـ فـ وـ stay words; مسافة{…} works inside the text
            if (!/\$[^$]+\$/.test(txt)) return {t:'txt',s:txt,k:'word',plain:true};
            // where each segment starts in the source: txt is the body with $ added, so walk both together (0.2.0:
            // positions of the math inside the text were counted from the segment, not from the start of the source)
            const body=this.s.slice(b0, this.i-1); let j=0;
            const c=[]; txt.split('$').forEach((seg,k)=>{ if (!seg) return;
              while (body[j]==='$') j++; const at=body.startsWith(seg, j) ? b0+j : null; j+=seg.length;
              if (k%2===0) c.push({t:'txt',s:seg,k:'word',plain:true});
              else { let ns=null; try { ns=parse(seg)[0]; } catch(e){} if (ns && ns.length) c.push(...(at!=null && this.map ? shiftPositions(ns, r=>this.at(at+r)) : ns)); else c.push({t:'txt',s:seg,k:'word',plain:true}); } });
            return {t:'row',c}; }
          if (t==='color'){ const name=this.raw().trim(); return {t:'color',color:colorOf(name)||safeColor(name),c:this.group()}; }
          if (t==='size'){ const v=parseFloat(toLatinDigits(this.raw().trim())); return {t:'size',pt:v>0?v:null,c:this.group()}; }
          if (t==='lfont'){ const v=this.raw().trim(); return {t:'lfont', f: v==='نسخ'?'naskh':v==='علا'?'uula':v==='رموز'?'maz':null, c:this.group()}; } // بخط{نسخ|علا|رموز}{…}
          if (t==='wt'){ const v=parseFloat(toLatinDigits(this.raw().trim())); return {t:'wt',w:v>0?v:null,c:this.group()}; }
          if (t==='ldiv'){ const i0=this.i, body=this.raw(); // new form: one group, a line each (quotient / dividend & divisor / -product / = line / remainder)
            if (this.peek()!=='{') return {t:'ldiv2', rows:body.split(/[;؛]/).map(x=>x.trim())};
            this.i=i0; }
          if (t==='ldiv'){ const n=this.group(), d=this.group(); const q=opt(); const steps=this.peek()==='{'?this.raw():null; return {t:'ldiv',n,d,q,steps}; }
          if (t==='vert') return {t:'vert',rows:this.raw()};
          if (t==='vmul') return {t:'vert',rows:this.raw()}; // the sign stays on the right, outside the numbers
          if (t==='sys'||t==='cases'||t==='mat'||t==='det'||t==='arr') return {t:'grid',kind:t,rows:splitRows(this.group())};
          if (t==='tbl'||t==='tbli'||t==='tblh'||t==='tblv') return {t:'table',kind:t,rows:splitRows(this.group())};
          if (t==='axes'||t==='axesx'||t==='axesp'||t==='axespx'){ const num=v=>{ const x=parseInt(toLatinDigits(v.trim()),10); return x>0 ? Math.min(x,15) : 5; }; // axes only, no grid
            const a=num(this.raw()); const b=this.peek()==='{' ? num(this.raw()) : a; return {t:'plane',nx:a,ny:b,nogrid:true,pos:t==='axesp'||t==='axespx',nolab:t==='axesx'||t==='axespx'}; }
          if (t==='plane'||t==='planen'||t==='planep'||t==='planep0'||t==='planex'||t==='planepx'){ const num=v=>{ const x=parseInt(toLatinDigits(v.trim()),10); return x>0 ? Math.min(x,15) : 5; };
            const a=num(this.raw()); const b=this.peek()==='{' ? num(this.raw()) : a; return {t:'plane',nx:a,ny:b,num:t==='planen'||t==='planep',pos:t==='planep'||t==='planep0'||t==='planepx',nolab:t==='planex'||t==='planepx'}; }
          if (t==='circ'||t==='circf'){ const grp=this.group(), k=grp.findIndex(n=>n.t==='txt'&&n.s==='&'); // دائرة{أ & أزرق}: colour after &
            let c=k<0?grp:grp.slice(0,k); while (c.length && c[0].t==='space') c=c.slice(1); while (c.length && c[c.length-1].t==='space') c=c.slice(0,-1); // centred in the circle
            const cs=k<0?'':grp.slice(k+1).filter(n=>n.t!=='space').map(n=>n.s||'').join('').trim();
            const fc = t==='circf' ? CIRCBLUE : colorOf(cs) || (/^#[0-9a-fA-F]{3,6}$/.test(cs) ? cs : null);
            return {t:'circ',fill:!!fc,fc,c}; }
          if (t==='nline'||t==='nline0'){ const int=v=>{ const x=parseInt(toLatinDigits(v.trim()).replace(/[−–]/g,'-'),10); return isNaN(x) ? null : Math.max(-30,Math.min(30,x)); };
            { const j=this.i, body=this.raw(); // خط.أعداد{ عدد < س < عدد ⏎ أرقام ⏎ علامات }: delete a word to drop it
              if (/[;<>≤≥⩽⩾]|[أا]رقام|علامات|نقط|تقسيم/.test(body)){ const key=w=>w.replace(/\s+/g,'').replace(/[أإآ]/g,'ا'), REL=/[≤≥<>⩽⩾]/, num=w=>{ const v=parseFloat(toLatinDigits(w||'').replace(/\s+/g,'').replace(/[−–]/g,'-').replace(/[٫،,]/g,'.')); return isNaN(v)?null:v; };
                let lo=null, hi=null, lab='', nums=false, ticks=false, div=0; const sol=[], pts=[];
                const fnum=w=>{ const m=/^\s*([−–-]?)\s*([0-9٠-٩]+)\s*\/\s*([0-9٠-٩]+)\s*$/.exec(w||''); if (m){ const v=(+toLatinDigits(m[2]))/(+toLatinDigits(m[3])); return m[1]?-v:v; } return num(w); };
                for (const it of body.split(/[;؛]/).map(x=>x.trim()).filter(Boolean)){ const k=key(it);
                  if (/^(ال?حل|تظليل)/.test(k)){ // تظليل (Zaher 2026-12-14) = الحل: −٢ < س ≤ ٣ أو س > ٥ : shaded part with open / closed dots
                    for (const sg of it.replace(/^\s*(ال?حل|تظليل)\s*:?/,'').split(/\s+أو\s+|[،,](?![٠-٩0-9])/)){ const q=sg.split(/([≤≥<>⩽⩾=])/).map(x=>x.trim()); const cl=o=>/[≤≥⩽⩾=]/.test(o), up=o=>/[<≤⩽]/.test(o);
                      let S=null; if (q.length>=5){ const a=num(q[0]), c=num(q[4]); if (a!=null && c!=null){ S=up(q[1]) ? {lo:a,hi:c,lc:cl(q[1]),hc:cl(q[3])} : {lo:c,hi:a,lc:cl(q[3]),hc:cl(q[1])}; } }
                      else if (q.length===3){ const a=num(q[0]), b=num(q[2]), o=q[1];
                        if (o==='='){ const v=a??b; if (v!=null) S={lo:v,hi:v,lc:true,hc:true}; }
                        else if (a!=null) S=up(o) ? {lo:a,hi:Infinity,lc:cl(o)} : {lo:-Infinity,hi:a,hc:cl(o)};
                        else if (b!=null) S=up(o) ? {lo:-Infinity,hi:b,hc:cl(o)} : {lo:b,hi:Infinity,lc:cl(o)}; }
                      if (S) sol.push(S); } }
                  else if (/^(نقطة|نقاط)/.test(k)){ // نقطة : ٣/٤ ، −٥/٤ (the value written over the dot) or نقطة س : ١٫٥ (the letter over the dot) (gaps 2, 6)
                    const ci=it.search(/[:：]/), nm=ci<0?'':it.slice(0,ci).replace(/^\s*(نقطة|نقاط)\s*/,'').trim(), vs=ci<0?it.replace(/^\s*(نقطة|نقاط)\s*/,''):it.slice(ci+1);
                    for (const w of vs.split(/[،,](?![٠-٩0-9])/).map(x=>x.trim()).filter(Boolean)){ const v=fnum(w); if (v==null) continue;
                      const fm=/^\s*([−–-]?)\s*([0-9٠-٩]+)\s*\/\s*([0-9٠-٩]+)\s*$/.exec(w); pts.push({v, lab: nm || (fm ? (fm[1]?'−':'')+'كسر{'+fm[2]+'}{'+fm[3]+'}' : w)}); } }
                  else if (/^تقسيم/.test(k) && !/[≤≥<>⩽⩾]/.test(it)){ const d=parseInt(toLatinDigits(it.replace(/^[^:：]*[:：]?/,'')).trim(),10); if (d>1 && d<=20) div=d; } // تقسيم : ٤ = the unit cut in quarters
                  else if (/^(ارقام|الارقام)$/.test(k)) nums=true; else if (/^(علامات|العلامات)$/.test(k)) ticks=true;
                  else if (REL.test(it)){ const ps=it.split(REL).map(x=>x.trim()); if (ps.length>=3){ lo=num(ps[0]); lab=ps[1]; hi=num(ps[ps.length-1]); } else if (num(ps[0])!=null || ps[0]==='عدد'){ lo=num(ps[0]); lab=ps[1]; } else { lab=ps[0]; hi=num(ps[1]); } } }
                if (pts.length && lo==null && hi==null){ const vs=pts.map(p=>p.v); lo=Math.floor(Math.min(0,...vs))-1; hi=Math.ceil(Math.max(...vs))+1; }
                lo=Math.ceil(lo ?? -5); hi=Math.floor(hi ?? (lo>=5?lo+10:5)); if (lo>hi) [lo,hi]=[hi,lo]; if (lo===hi) hi=lo+1; if (hi-lo>200) hi=lo+200;
                const cnt=hi-lo, st=cnt<=20?1:niceStep(cnt);
                return {t:'nline', lo, hi, num:nums, ticks, st, sol, pts, div, lab:lab.replace(/\s+/g,' ').trim()}; }
              this.i=j; }
            const a=int(this.raw()); const b=this.peek()==='{' ? int(this.raw()) : null;
            let lo, hi; if (b===null){ const m=Math.abs(a ?? 5) || 5; lo=-m; hi=m; } else { lo=Math.min(a??0,b); hi=Math.max(a??0,b); if (lo===hi) hi=lo+1; }
            return {t:'nline',lo,hi,num:t==='nline'}; }
          if (/^xarrr?b?$/.test(t)) return {t:'xarr',right:/^xarrr/.test(t),under:/b$/.test(t),c:this.group()};
          if (t==='space'){ const v=parseFloat(toLatinDigits(this.raw()).replace(/[٫،,]/g,'.')); return {t:'space', n: isFinite(v) ? Math.max(0, Math.min(v, 30)) : 0.5}; } // an empty gap, in cm: مسافة{٢} = 2 cm
          if (/^br[tblr]$/.test(t)){ const c=this.group(); this.ws&&this.ws(); const l=this.peek()==='{' ? this.group() : []; return {t:'brace', side:t[2], c, l}; } // a curly brace over/under/beside, with its writing
          if (t==='angle'||t==='angleb') return {t:'angle',below:t==='angleb',c:this.group()};
          if (t==='box') return {t:'box',c:this.group()};
          if (t==='lim') return {t:'lim',c:this.group()};
          if (t==='sum'||t==='int'){ const lo=this.group(); return {t:'big',kind:t,lo,up:opt()}; }
          if (t==='binom'){ const a=this.group(), b=this.group(); return {t:'paren',o:'(',cl:')',c:[{t:'stk',a,b}]}; }
          if (t==='comb'||t==='perm'){ const n=this.group(), r=this.group(); return {t:'npr',L:t==='comb'?'ق':'ل',n,r}; }
        }
      }
    }
    if (c===' '||c==='\t'){ let k=0; while(this.peek()===' '||this.peek()==='\t'){ k++; this.i++; } return {t:'space', k}; } // k spaces typed: each extra one widens the gap
    if (c==='('){ this.i++; const r=this.seq(')'); if(this.peek()===')'){ this.i++; return {t:'paren',o:'(',cl:')',c:r}; } return {t:'row',c:[{t:'txt',s:'(',k:'sym'},...r]}; }
    if (c==='['){ this.i++; const r=this.seq(']'); if(this.peek()===']'){ this.i++; return {t:'paren',o:'[',cl:']',c:r}; } return {t:'row',c:[{t:'txt',s:'[',k:'sym'},...r]}; }
    if (c==='{'){ const bi=this.i; this.i++; const r=this.seq('}'); if(this.peek()!=='}') this.err(CODES.UNCLOSED_BRACE, 'قوس { مفتوح ولم يُغلق', this.at(bi)); this.i++;
      if (this.peek()==='↑' && this.s[this.i+1]==='{'){ this.i++; return {t:'strike',noline:true,c:r,r:this.group()}; } // {٤}↑{٢}: small number above
      if (this.peek()==='↓' && this.s[this.i+1]==='{'){ this.i++; return {t:'strike',noline:true,below:true,c:r,r:this.group()}; } // {٤}↓{٢}: small number under (Zaher 2026-12-14)
      return {t:'paren',o:'{',cl:'}',c:r}; }
    if (c==='|' && end!=='|'){ const j=s.indexOf('|',this.i+1); if(j>0){ this.i++; const r=this.seq('|'); this.i++; return {t:'paren',o:'|',cl:'|',c:r}; } }
    if (c==='\u0001'||c==='\u0002'){ this.i++; return {t:'txt',s:c==='\u0001'?'{':'}',k:'sym'}; }
    { let k=0, j=this.i; for (let cp=s.codePointAt(j); cp===0x1D377||cp===0x1D378; cp=s.codePointAt(j)){ k+= cp===0x1D378?5:1; j+=2; } if (k){ this.i=j; return {t:'tally', n:k}; } } // 𝍸 𝍷 typed as characters
    { const cp=s.codePointAt(this.i); if (cp>=0x1EE00 && cp<=0x1EEFF){ this.i+=2; return {t:'txt',s:String.fromCodePoint(cp),k:'word'}; } }
    if (isDigit(c)){
      let j=this.i; while(j<s.length && (isDigit(s[j]) || (/[.,،٫]/.test(s[j]) && isDigit(s[j+1]||'')))) j++;
      // a repeating decimal: ٠.خط{٣} or ٠٫١خط{٢٣} — one number, read left to right, the bar over the repeating digits
      { const m=/^([.,،٫]?)\s*خط\{\s*([0-9٠-٩]+)\s*\}/.exec(s.slice(j)); const head=s.slice(this.i,j)+(m?m[1]:'');
        if (m && /[.,،٫]/.test(head)){ this.i=j+m[0].length; const D=x=>decimalDigits(x);
          return {t:'repdec', a:D(head), b:D(m[2])}; } }
      let num=decimalDigits(s.slice(this.i,j)); this.i=j; return {t:'txt',s:num,k:'num'};
    }
    for (const h of HINTDOT) if (s.startsWith(h, this.i) && !isLetter(s[this.i+h.length]||'')){ this.i+=h.length; return {t:'txt',s:h,k:'word'}; }
    if (isLetter(c)){
      let j=this.i; while(j<s.length && isLetter(s[j])) j++;
      const w=s.slice(this.i,j); this.i=j;
      if (s[this.i]==='\u0302'){ this.i++; const inner=new P(w).seq(null); return {t:'hat', c:inner}; } // ص̂ (U+0302 after the letter) = قبعة{ص}
      // a lone letter (a variable or a point name) is drawn with the Mazeri math letter
      const bare=w.replace(/[\u0640\u064B-\u065F\u0670]/g,'');
      if (NAMEDSYM[bare]) return {t:'txt',s:NAMEDSYM[bare],k:'word'};
      if (SET_WORDS[bare]) return {t:'txt',s:SET_WORDS[bare],k:'set'}; // old doubled letters سس صص … = مجموعة{س} …
      if (FUNC_WORDS.has(bare)) return {t:'txt',s:bare,k:'fn'}; // جا جتا ظا … نق: one function sign
      { // up to three letters (a variable, a point, a segment name: س، أب، أبجـ) are drawn as separate Mazeri math letters
        const ls=[...bare];
        if (ls.length===1 && MATH_LETTERS.has(bare)) return /ـ/.test(w) && !ALEFS.has(bare) && bare!=='ج' ? {t:'txt',s:bare+'ـ',k:'word'} : {t:'txt',s:bare==='ج'&&/ـ/.test(w)?'جـ':bare,k:'var'}; // one letter = a variable or point; ج isolated, جـ initial form
      }
      { // a function glued to its variable (جاس، ظتاأ): split into the function sign + Mazeri letters
        const fn=['جتا','ظتا','قتا','جا','ظا','قا'].find(f=>bare.startsWith(f));
        const rest = fn ? [...bare.slice(fn.length)] : [];
        if (fn && rest.length>=1 && rest.length<=2 && rest.every(ch=>MATH_LETTERS.has(ch)))
          return {t:'row', c:[{t:'txt',s:fn,k:'fn'}, ...rest.map(ch=>({t:'txt',s:ch,k:'var'}))]};
      }
      return {t:'txt',s:w,k:'word'};
    }
    this.i++;
    if (BIN.has(c)) return {t:'txt',s:c,k:'bin'};
    if (c==='\uE3A0') return {t:'qmark'}; // red Q of the booklet questions
    if (c==='\uE0B9' || c==='⫽' || c==='∥') return {t:'txt',s:'∥',k:'rel'};
    if (REL.has(c)) return {t:'txt',s:c,k:'rel'};
    if (c==='،'||c===',') return {t:'txt',s:'،',k:'comma'};
    if (c==='}'||c===')'||c===']') return {t:'txt',s:c,k:'sym'};
    return {t:'txt',s:c,k:'sym'};
  }
}
function splitRows(nodes){
  const rows=[[[]]];
  for (const n of nodes){
    if (n.t==='txt' && (n.s===';'||n.s==='؛')) rows.push([[]]);
    else if (n.t==='txt' && n.s==='&') rows[rows.length-1].push([]);
    else rows[rows.length-1][rows[rows.length-1].length-1].push(n);
  }
  return rows.map(r=>r.map(c=>{ while(c.length && c[0].t==='space') c.shift(); while(c.length && c[c.length-1].t==='space') c.pop(); return c; }));
}
function parse(src){
  let off=0; src=joinRows(src);
  // a line inside a wrapper that runs over several lines: the wrapper is opened again before it and closed after it
  let open=[];
  return src.split('\n').map(line => { const head=open.join(''), full0=head+line, gs=[];
    for (let i=0;i<full0.length;i++){ if (full0[i-1]==='\\') continue; if (full0[i]==='{') gs.push(wrapOpener(full0.slice(Math.max(0,i-60),i+1))); else if (full0[i]==='}') gs.pop(); }
    open = gs.length && gs.every(Boolean) ? gs : [];
    const full=full0+'}'.repeat(open.length);
    const {s:ns, map:m0}=normalizeMap(full), map=head||open.length ? m0.map(x=>Math.min(line.length, Math.max(0, x-head.length))) : m0;
    const p=new P(ns); p.map=map; p.off=off; off+=line.length+1; return p.seq(null); });
}

export { P, splitRows, parse };
