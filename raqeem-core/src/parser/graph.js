// SPDX-License-Identifier: UNLICENSED
// Graphs: رسم{…} (function plots), تمثيل.بياني / شبكة (one coordinate plane: functions, relations, points,
// asymptotes, shading) and the shared reader plotFrom. Mixed into P by parser/core.js.
import { compileFn } from '../blocks/functions.js';
import { colorOf } from '../colors.js';
import { CODES } from '../errors.js';
import { HINTW, PLOTCOL, toLatinDigits } from '../symbols.js';

// a placeholder of the visual editor (عدد، الدالة …) is part of a template, not a mistake: no note for it
const hint = t => [...HINTW].some(h => String(t).includes(h));

// The graph reader turns an equation or inequality in س and ص into curves by sampling it. That is only right for
// the forms it knows, so each form is checked first, and anything else is refused (E_GRAPH_EXPRESSION) rather
// than drawn wrongly (0.4.2: س^٢ = ٤ was drawn as س = ٤, |ص| = ٢ as ص = ٢ only, س ص > ١ shaded below on both
// sides). Values of ص used to check a form: negative and not whole too, so that |ص| or ص^٤ are not mistaken for
// first or second degree (whole numbers 0…3 alone let |ص| pass as ص).
const YS=[-2.5,-0.7,0,0.5,1,1.3,2,3.1];
// a few x to check a form at, and many across the drawn range for the sign of the coefficient of ص
const XS=[-3,-1,0.5,2,4];
const across=(x0,x1,n=400)=>Array.from({length:n+1},(_,k)=>x0+(x1-x0)*k/n);
// |a − b| small for the size of the numbers (NaN, where the expression is not defined, is not a difference)
const near=(a,b)=>!(Math.abs(a-b)>1e-7*(1+Math.abs(a)+Math.abs(b)));
// g is first degree in س (no ص): c·س + d
const linearX=(g,xs)=>{ const d=g(0), c=g(1)-d; return xs.every(x=>near(g(x), d+c*x)); };

const methods = {
  // one more {limit} after a graph: a number, or NaN (the default range is used) with a note
  limit(){ const r=this.raw(), at=this.finder()(r), v=parseFloat(toLatinDigits(r).replace(/[−–]/g,'-').replace(/[٫،,]/g,'.'));
    if (isNaN(v) && !hint(r)) this.note(CODES.IGNORED_VALUE, `«${r.trim()}» ليس عددًا: استُعمل المدى الافتراضي`, at); return v; },
  plot(F){ const body=this.raw(), find=this.finder(), nums=[]; // رسم{…}{س من}{إلى}{ص من}{إلى}
    while (this.peek()==='{' && nums.length<4) nums.push(this.limit());
    const D0=F.pos?0:-5, D1=F.pos?10:5; let [x0=D0,x1=D1,y0,y1]=nums; if (!(x1>x0)){ x0=D0; x1=D1; } if (y0==null||isNaN(y0)) y0=x0; if (y1==null||isNaN(y1)||!(y1>y0)) y1=y0===x0?x1:y0+(x1-x0);
    const fns=[]; body.split(/[;؛]/).map(x=>x.trim()).filter(Boolean).forEach((part,k)=>{ const at=find(part); const [e,c]=part.split('&'); const ex=(e||'').replace(/^\s*(ص|y)\s*=\s*/i,'').trim();
      if (!ex || HINTW.has(ex)) return; let f; try { f=compileFn(e); } catch(er){ this.err(CODES.GRAPH_EXPRESSION, 'لم أفهم الدالة: '+e.trim(), at); }
      fns.push({f, color: (c&&colorOf(c)) || PLOTCOL[k%PLOTCOL.length], expr:String(e).trim()}); });
    return {t:'plot', fns, x0, x1, y0, y1, grid:F.grid, nums:F.nums, nolab:F.nolab, xl:F.xl, yl:F.yl}; },
  graph(q1){ // تمثيل.بياني{ الدالة ⏎ شبكة ⏎ عدد ≤ س ≤ عدد ⏎ عدد ≤ ص ≤ عدد ⏎ أرقام }: delete a line to drop it (the older one-line form with & still works)
    const body=this.raw(), find=this.finder(), F2=this.finder(), split=(str,re)=>{ const out=[]; let d=0, a=0; for (let k=0;k<=str.length;k++){ const ch=str[k]; if (ch==='{') d++; else if (ch==='}') d--; else if ((ch===undefined || re.test(ch)) && d<=0){ out.push(str.slice(a,k).trim()); a=k+1; } } return out; };
    const key=w=>w.replace(/\s+/g,'').replace(/[أإآ]/g,'ا').replace(/ة$/,'ه'), isG=w=>key(w)==='شبكه', isN=w=>/^(ارقام|الارقام)$/.test(key(w)), REL=/[≤≥<>⩽⩾]/;
    const num=w=>{ const v=parseFloat(toLatinDigits(w||'').replace(/\s+/g,'').replace(/[−–]/g,'-').replace(/[٫،,]/g,'.')); return isNaN(v)?null:v; };
    const lab=w=>(w||'').replace(/\s+/g,' ').trim();
    if (split(body,/&/).length>1 && split(body,/;/).length<2){ // older form: الدالة & شبكة & س & ص & أرقام
      const parts=split(body,/&/), opt=parts.slice(1), grid=opt.some(isG), nums=opt.some(isN); let labs;
      if (parts.length===5) labs=[parts[2],parts[3]].map(w=>isG(w)||isN(w)?'':w); else labs=opt.filter(w=>w && !isG(w) && !isN(w));
      const xl=lab(labs[0]), yl=lab(labs[1]); return this.plotFrom(parts[0]||'', {pos:q1, grid, nums, nolab:!xl&&!yl, xl, yl, find:F2}); }
    const items=split(body,/;/).filter(Boolean); let grid=false, nums=false; const fns=[], axes=[];
    const pts=[], asy=[], tk={}, txts=[]; let common=null;
    const bad=(it, mark, w, what)=>{ if (!hint(w)) this.note(CODES.IGNORED_VALUE, `«${String(w).trim()}» ${what}: لم يُرسم`, find.inside(mark, it, String(w).trim())); };
    for (const it of items){ const at=find(it), mark=find.mark; if (isG(it)) grid=true; else if (isN(it)) nums=true;
      else if (/^تدريج/.test(it)){ const m=/^تدريج\s*(\.?\s*(س|ص))?\s*[:：]?\s*(.*)$/.exec(it); // تدريج س : ١/٤ (step) or تدريج س : ١، ٢، ٥ (the ticks themselves); fractions stay fractions
        const vals=[]; for (let w of m[3].split(/[،,]/).map(x=>x.trim()).filter(Boolean)){ const km=/^كسر\s*\{([^{}]*)\}\s*\{([^{}]*)\}$/.exec(w); if (km) w=km[1]+'/'+km[2];
          const neg=/^[−\-–]/.test(w), fm=/^[−\-–]?\s*([^/]+)\/(.+)$/.exec(w);
          if (fm){ const p=num(fm[1]), q=num(fm[2]); if (p!=null && q) vals.push({v:(neg?-1:1)*p/q, p:(neg?-1:1)*p, q}); else bad(it, mark, w, 'ليس عددًا'); } else { const v=num(w); if (v!=null) vals.push({v}); else bad(it, mark, w, 'ليس عددًا'); } }
        if (vals.length) for (const a of (m[2] ? [m[2]==='س'?'x':'y'] : ['x','y'])) tk[a]=vals; }
      else if (/^(ال)?علاقة\s*[:：]/.test(it)){ const re=/\(\s*([^()،,]+?)\s*[،,]\s*([^()]+?)\s*\)/g; let m; while ((m=re.exec(it))){ const x=num(m[1]), y=num(m[2]); if (x!=null && y!=null) pts.push({x,y,lab:'',rel:true}); else bad(it, mark, m[0], 'ليس زوجًا من عددين'); } } // graph of a relation: a dot for each pair, no labels
      else if (/^نقط[ةه]/.test(it)){ const re=/([^\s()]*)\s*\(\s*([^()،,]+?)\s*[،,]\s*([^()]+?)\s*\)/g; let m; while ((m=re.exec(it.replace(/^نقط[ةه]\s*/,'')))){ const x=num(m[2]), y=num(m[3]); if (x!=null && y!=null) pts.push({x,y,lab:m[0].trim()}); else bad(it, mark, m[0], 'ليس نقطة بعددين'); } }
      else if (/^(ال)?حل\s*(ال)?مشترك|^منطقة\s*(ال)?حل/.test(it)){ const c=it.split('&')[1]; common=(c && (colorOf(c.trim())||(/^#[0-9a-f]{3,6}$/i.test(c.trim())?c.trim():null))) || '#d6609b'; } // حل مشترك & لون: only the common region of the inequalities is shaded (gap 33)
      else if (/^كتابة\s*[:：]/.test(it)){ const m=/^كتابة\s*[:：]\s*(.*?)\s*\(\s*([^()،,]+?)\s*[،,]\s*([^()]+?)\s*\)\s*$/.exec(it); if (m && num(m[2])!=null && num(m[3])!=null) txts.push({x:num(m[2]), y:num(m[3]), s:m[1]}); else if (!hint(it)) this.note(CODES.IGNORED_LINE, 'سطر الكتابة يكون «كتابة : النص (س ، ص)» بعددين: لم يُرسم', at); } // كتابة : منطقة الحل (٢ ، ٣): words at a point
      else if (/^(خط\.?)?تقارب/.test(it)){ const m=/(س|ص)\s*=\s*(.+)$/.exec(it); if (m && num(m[2])!=null) asy.push({ax:m[1]==='س'?'x':'y', v:num(m[2])}); else if (!hint(it)) this.note(CODES.IGNORED_LINE, 'خط التقارب يكون «تقارب س = عدد» أو «تقارب ص = عدد»: لم يُرسم', at); }
      else if (/[سص]/.test(it) && (it.match(/[<>≤≥⩽⩾]/g)||[]).length===1) fns.push(it); // an inequality (any linear form) // an inequality to shade
      else if (REL.test(it)){ const ps=it.split(REL).map(x=>x.trim()); let lo=null, hi=null, nm='';
        if (ps.length>=3){ lo=num(ps[0]); nm=ps[1]; hi=num(ps[ps.length-1]); } else if (num(ps[0])!=null || ps[0]==='عدد'){ lo=num(ps[0]); nm=ps[1]; } else { nm=ps[0]; hi=num(ps[1]); }
        if (lo!=null && hi!=null && lo>hi) [lo,hi]=[hi,lo]; axes.push({lo,hi,nm:lab(nm),at});
        if (ps.length>=3 && lo==null) bad(it, mark, ps[0], 'ليس عددًا'); if (ps.length>=3 && hi==null) bad(it, mark, ps[ps.length-1], 'ليس عددًا'); }
      else fns.push(it); }
    for (const a of axes.slice(2)) this.note(CODES.IGNORED_LINE, `سطر حدود ثالث «${a.nm}»: الرسم له محوران فقط، فلم يُستعمل`, a.at);
    const D0=q1?0:-5, D1=q1?10:5, X=axes[0]||{lo:null,hi:null,nm:'س'}, Y=axes[1]||{lo:null,hi:null,nm:axes[0]?'':'ص'};
    if (!axes[1] && axes[0]) Y.nm='ص';
    let x0=X.lo??D0, x1=X.hi??(X.lo!=null&&X.lo>=D1?X.lo+10:D1); if (!(x1>x0)){ x0=D0; x1=D1; }
    let y0=Y.lo??(axes[1]?D0:x0), y1=Y.hi??(axes[1]?(y0>=D1?y0+10:D1):x1); if (!(y1>y0)){ y0=x0; y1=x1; }
    const rp=pts.filter(q=>q.rel); if (rp.length && !fns.length){ // limits left as «عدد»: fit the relation's points with a square of room around them
      const xs=rp.map(q=>q.x), ys=rp.map(q=>q.y);
      if (X.lo==null) x0=Math.min(q1?0:-1, Math.floor(Math.min(...xs))-1); if (X.hi==null) x1=Math.max(1, Math.ceil(Math.max(...xs))+1);
      if (Y.lo==null) y0=Math.min(q1?0:-1, Math.floor(Math.min(...ys))-1); if (Y.hi==null) y1=Math.max(1, Math.ceil(Math.max(...ys))+1); }
    return this.plotFrom(fns.join(';'), {pos:q1, grid, nums, nolab:!X.nm&&!Y.nm, xl:X.nm, yl:Y.nm, range:[x0,x1,y0,y1], pts, asy, tk:(tk.x||tk.y)?tk:null, common, txts, find:F2}); },
  plotFrom(body, F){ const nums=[];
    while (this.peek()==='{' && nums.length<4) nums.push(this.limit());
    const D0=F.pos?0:-5, D1=F.pos?10:5; let [x0=D0,x1=D1,y0,y1]=nums; if (!(x1>x0)){ x0=D0; x1=D1; } if (y0==null||isNaN(y0)) y0=x0; if (y1==null||isNaN(y1)||!(y1>y0)) y1=y0===x0?x1:y0+(x1-x0);
    if (F.range && !nums.length) [x0,x1,y0,y1]=F.range;
    const fns=[]; body.split(/[;؛]/).map(x=>x.trim()).filter(Boolean).forEach((e,k)=>{ const at=F.find(e); let col=null; const lm=/^لون\s*\{([^{}]*)\}\s*\{(.*)\}$/s.exec(e); if (lm){ col=colorOf(lm[1]); e=lm[2]; }
      // any linear inequality in س and ص (ص − س − ٢ ≥ ٠ ، ٢س + ٣ص < ٦): moved to one side, the edge solved for ص (or س)
      const gq=/^([^<>≤≥⩽⩾]+?)\s*([<>≤≥⩽⩾])\s*([^<>≤≥⩽⩾]+)$/.exec(e.replace(/&[^&]*$/, m=>{ col=colorOf(m.slice(1))||col; return ''; }));
      if (gq && !/^\s*(ص|y|س|x)\s*$/i.test(gq[1])){
        const big=/[>≥⩾]/.test(gq[2]), strict=/[<>]/.test(gq[2]);
        let G=[]; try { const sub=v=>('('+gq[1]+')-('+gq[3]+')').replace(/ص|(?<![a-z])y(?![a-z])/gi,'('+v+')'); G=YS.map(v=>compileFn(sub(v))); } catch(er){ this.err(CODES.GRAPH_EXPRESSION, 'لم أفهم المتباينة: '+e.trim(), at); }
        const g0=G[YS.indexOf(0)], g1=G[YS.indexOf(1)], A=x=>g1(x)-g0(x), xs=XS;
        // first degree in ص: g(ص) = A·ص + g(0) at every ص checked
        if (xs.some(x=>YS.some((v,j)=>!near(G[j](x), g0(x)+v*A(x))))) this.err(CODES.GRAPH_EXPRESSION, 'المتباينة يجب أن تكون من الدرجة الأولى في ص: '+e.trim(), at);
        if (xs.every(x=>Math.abs(A(x))<1e-12)){ // no ص: a vertical edge س = عدد, only when the rest is first degree in س
          if (!linearX(g0, [...XS, ...across(x0,x1,40)])) this.err(CODES.GRAPH_EXPRESSION, 'المتباينة في س وحدها يجب أن تكون من الدرجة الأولى (مثل س > ٢): '+e.trim(), at);
          const c=g0(1)-g0(0); if (Math.abs(c)<1e-12) this.err(CODES.GRAPH_EXPRESSION, 'لم أفهم المتباينة: '+e.trim(), at);
          const xs0=-g0(0)/c; fns.push({f:()=>xs0, color: col || PLOTCOL[k%PLOTCOL.length], ineq:{up: big===(c>0), strict, vert:true}, expr:String(e).trim()}); return; }
        // the side to shade is the sign of the coefficient of ص: it must be the same across the drawing
        // (س ص > ١ is above the curve for س > ٠ and below it for س < ٠: one shading cannot show it)
        const sg=across(x0,x1).map(A).filter(a=>Math.abs(a)>1e-12);
        if (sg.some(a=>a>0) && sg.some(a=>a<0)) this.err(CODES.GRAPH_EXPRESSION, 'جهة التظليل تتغير مع س (معامل ص يغيّر إشارته في الرسم)، فلا تُرسم بتظليل واحد: '+e.trim(), at);
        const a0=sg.length ? sg[0] : A(xs.find(x=>Math.abs(A(x))>1e-12)); // its sign where it is drawn
        fns.push({f:x=>-g0(x)/A(x), color: col || PLOTCOL[k%PLOTCOL.length], ineq:{up: big===(a0>0), strict, vert:false}, expr:String(e).trim()}); return; }
      const iq=/^\s*(ص|y|س|x)\s*([<>≤≥⩽⩾])\s*(.+)$/i.exec(e); // inequality: shade above / below (or right / left), dashed edge for < >
      if (iq){ let rhs=iq[3]; const ai=rhs.lastIndexOf('&'); if (ai>=0){ col=colorOf(rhs.slice(ai+1))||col; rhs=rhs.slice(0,ai); } if (HINTW.has(rhs.trim())) return;
        const big=/[>≥⩾]/.test(iq[2]), strict=/[<>]/.test(iq[2]); let f; try { f=compileFn('ص = '+rhs); } catch(er){ this.err(CODES.GRAPH_EXPRESSION, 'لم أفهم المتباينة: '+e.trim(), at); }
        if (/^(س|x)$/i.test(iq[1]) && !XS.every(x=>near(f(x), f(0)))) this.err(CODES.GRAPH_EXPRESSION, 'في «س > …» الطرف الآخر يكون عددًا (حدًا رأسيًا): '+e.trim(), at);
        fns.push({f, color: col || PLOTCOL[k%PLOTCOL.length], ineq:{up:big, strict, vert:/^(س|x)$/i.test(iq[1])}, expr:String(e).trim()}); return; }
      let style=null; { const pp=e.split('&'); if (pp.length>1){ e=pp[0]; for (const tk of pp.slice(1).map(x=>x.trim())){ if (/^متقطع/.test(tk)) style='dash'; else if (/^منقط/.test(tk)) style='dot'; else if (/^متصل/.test(tk)) style=null; else col=colorOf(tk)||col; } } }
      // an equation in any form (س + ص = ٦ ، ٢س − ص = ٤ ، س = ٣ ، س^٢ + ص^٢ = ٢٥): solved for ص (linear or quadratic in ص), or a vertical line
      const eq=/^([^=]+)=([^=]+)$/.exec(e);
      if (eq && /[سصxy]/i.test(e) && !/^\s*(ص|y|د\s*\(\s*(س|x)\s*\)|f\s*\(\s*x\s*\))\s*$/i.test(eq[1]) && !HINTW.has(eq[2].trim())){
        const bad=()=>this.err(CODES.GRAPH_EXPRESSION, 'لم أفهم المعادلة: '+e.trim(), at); let G=[];
        let H=[]; try { const sub=v=>('('+eq[1]+')-('+eq[2]+')').replace(/ص|(?<![a-z])y(?![a-z])/gi,'('+v+')'); G=[0,1,2].map(v=>compileFn(sub(v))); H=YS.map(v=>compileFn(sub(v))); } catch(er){ bad(); }
        const xs=XS, co=x=>{ const [a,b,c]=G.map(g=>g(x)); return {c:a, b:(-3*a+4*b-c)/2, a:(a-2*b+c)/2}; }; // g(ص) = aص² + bص + c, from ص = 0, 1, 2
        // and the same quadratic at every other ص checked (negative, not whole), so |ص| or ص^٤ are refused
        if (xs.some(x=>{ const q=co(x); return YS.some((v,j)=>!near(H[j](x), q.a*v*v+q.b*v+q.c)); })) this.err(CODES.GRAPH_EXPRESSION, 'المعادلة يجب أن تكون من الدرجة الأولى أو الثانية في ص: '+e.trim(), at);
        const quad=xs.some(x=>Math.abs(co(x).a)>1e-12), lin=xs.some(x=>Math.abs(co(x).b)>1e-12), color=col || PLOTCOL[k%PLOTCOL.length];
        // where the ص² term vanishes (س ص² + ص = ١ at س = ٠) the equation is first degree there: one root
        if (quad){ for (const sg of [1,-1]) fns.push({f:x=>{ const q=co(x); if (Math.abs(q.a)<1e-12) return sg>0 && Math.abs(q.b)>1e-12 ? -q.c/q.b : NaN; const D=q.b*q.b-4*q.a*q.c; return D<0?NaN:(-q.b+sg*Math.sqrt(D))/(2*q.a); }, style, color, expr:String(e).trim()}); return; }
        if (lin){ fns.push({f:x=>{ const q=co(x); return -q.c/q.b; }, style, color, expr:String(e).trim()}); return; }
        // no ص: س = عدد, only when the equation is first degree in س (س^٢ = ٤ was drawn as س = ٤)
        if (!linearX(G[0], [...XS, ...across(x0,x1,40)])) this.err(CODES.GRAPH_EXPRESSION, 'المعادلة في س وحدها يجب أن تكون من الدرجة الأولى (مثل س = ٣)؛ س^٢ = ٤ تُكتب س = ٢ ; س = −٢: '+e.trim(), at);
        const c1=G[0](1)-G[0](0); if (Math.abs(c1)<1e-12) bad(); // no ص: س = عدد
        fns.push({f:()=>NaN, vline:-G[0](0)/c1, style, color, expr:String(e).trim()}); return; }
      const ex=e.replace(/^\s*(ص|y)\s*=\s*/i,'').trim();
      if (!ex || HINTW.has(ex)) return; let f; try { f=compileFn(e); } catch(er){ this.err(CODES.GRAPH_EXPRESSION, 'لم أفهم الدالة: '+e.trim(), at); }
      fns.push({f, style, color: col || PLOTCOL[k%PLOTCOL.length], expr:String(e).trim()}); });
    return {t:'plot', fns, x0, x1, y0, y1, grid:F.grid, nums:F.nums, nolab:F.nolab, xl:F.xl, yl:F.yl, pts:F.pts||[], asy:F.asy||[], tk:F.tk||null, common:F.common||null, txts:F.txts||[]}; },
};

export default methods;
