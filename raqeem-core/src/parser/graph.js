// SPDX-License-Identifier: UNLICENSED
// Graphs: رسم{…} (function plots), تمثيل.بياني / شبكة (one coordinate plane: functions, relations, points,
// asymptotes, shading) and the shared reader plotFrom. Mixed into P by parser/core.js.
import { compileFn } from '../blocks/functions.js';
import { ExprError, checkedFn, readExpr, inY, relation, rootsInside, realRoots, commonZeros, isConst } from '../blocks/expr.js';
import { colorOf } from '../colors.js';
import { CODES } from '../errors.js';
import { HINTW, PLOTCOL, toLatinDigits } from '../symbols.js';

// a placeholder of the visual editor (عدد، الدالة …) is part of a template, not a mistake: no note for it
const hint = t => [...HINTW].some(h => String(t).includes(h));

// Equations and inequalities in س and ص are drawn only in the forms that can be drawn exactly, and that is decided
// from the formula's structure (blocks/expr.js), not by trying values (0.4.3; 0.4.2 sampled, which a formula can
// slip through between the samples):
//   equation    first or second degree in ص: solved for ص at each س (any coefficients in س); no ص: first degree
//               in س with number coefficients, a vertical line (س^٢ = ٤ is refused, not drawn as س = ٤)
//   inequality  first degree in ص, and the coefficient of ص a polynomial in س that keeps its sign across the drawing
//               (س ص > ١ changes side at س = ٠: refused); no ص: first degree in س, a vertical edge
// ص inside |…|، a function, a root, a denominator or a non-whole power is refused (|ص| < ٢ is not ص < ٢).
const ineqErr='المتباينة لا تُرسم بدقة';
// a number written in the source: digits with one decimal point at most, and a sign; anything else is not a number
// (0.4.3: «١٫٢٫٣» was read 1.2 and «١/٠» 1, silently)
const strictNum=w=>{ const t=toLatinDigits(w??'').replace(/\s+/g,'').replace(/[−–]/g,'-').replace(/[٫،,]/g,'.'); return /^[-+]?(\d+\.?\d*|\.\d+)$/.test(t) ? parseFloat(t) : NaN; };
// sign of a polynomial in س on (a, b), when it keeps one there; 0 when it changes sign (or is not known)
const signOn=(poly,a,b)=>{ const r=rootsInside(poly,a,b); if (r==null || r.length) return 0;
  for (const x of [(a+b)/2, a+(b-a)/4, a+3*(b-a)/4]){ const v=poly.reduce((s_,c,k)=>s_+c*x**k,0); if (v!==0) return Math.sign(v); } return 0; };

const methods = {
  // one more {limit} after a graph: a number, or NaN (the default range is used) with a note
  limit(){ const r=this.raw(), at=this.finder()(r), v=strictNum(r);
    if (isNaN(v) && !hint(r)) this.note(CODES.IGNORED_VALUE, `«${r.trim()}» ليس عددًا: استُعمل المدى الافتراضي`, at); return v; },
  plot(F){ const body=this.raw(), find=this.finder(), nums=[]; // رسم{…}{س من}{إلى}{ص من}{إلى}
    while (this.peek()==='{' && nums.length<4) nums.push(this.limit());
    const D0=F.pos?0:-5, D1=F.pos?10:5; let [x0=D0,x1=D1,y0,y1]=nums; if (!(x1>x0)){ x0=D0; x1=D1; } if (y0==null||isNaN(y0)) y0=x0; if (y1==null||isNaN(y1)||!(y1>y0)) y1=y0===x0?x1:y0+(x1-x0);
    const fns=[]; body.split(/[;؛]/).map(x=>x.trim()).filter(Boolean).forEach((part,k)=>{ const at=find(part); const [e,c]=part.split('&'); const ex=(e||'').replace(/^\s*(ص|y)\s*=\s*/i,'').trim();
      if (!ex || HINTW.has(ex)) return; let f; try { f=checkedFn(e); } catch(er){ this.err(CODES.GRAPH_EXPRESSION, (er instanceof ExprError && er.form ? 'الدالة لا تُرسم بدقة ('+er.message+'): ' : 'لم أفهم الدالة: ')+e.trim(), at); }
      fns.push({f, color: (c&&colorOf(c)) || PLOTCOL[k%PLOTCOL.length], expr:String(e).trim()}); });
    return {t:'plot', fns, x0, x1, y0, y1, grid:F.grid, nums:F.nums, nolab:F.nolab, xl:F.xl, yl:F.yl}; },
  graph(q1){ // تمثيل.بياني{ الدالة ⏎ شبكة ⏎ عدد ≤ س ≤ عدد ⏎ عدد ≤ ص ≤ عدد ⏎ أرقام }: delete a line to drop it (the older one-line form with & still works)
    const body=this.raw(), find=this.finder(), F2=this.finder(), split=(str,re)=>{ const out=[]; let d=0, a=0; for (let k=0;k<=str.length;k++){ const ch=str[k]; if (ch==='{') d++; else if (ch==='}') d--; else if ((ch===undefined || re.test(ch)) && d<=0){ out.push(str.slice(a,k).trim()); a=k+1; } } return out; };
    const key=w=>w.replace(/\s+/g,'').replace(/[أإآ]/g,'ا').replace(/ة$/,'ه'), isG=w=>key(w)==='شبكه', isN=w=>/^(ارقام|الارقام)$/.test(key(w)), REL=/[≤≥<>⩽⩾]/;
    const num=w=>{ const v=strictNum(w); return isNaN(v)?null:v; };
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
        const why=m=>this.err(CODES.GRAPH_EXPRESSION, `${ineqErr} (${m}): ${e.trim()}`, at);
        let Y; try { Y=relation(gq[1], gq[3]); } catch(er){ if (er instanceof ExprError && er.form) why(er.message); this.err(CODES.GRAPH_EXPRESSION, 'لم أفهم المتباينة: '+e.trim(), at); }
        const color=col || PLOTCOL[k%PLOTCOL.length];
        if (Y.length>2) why('ليست من الدرجة الأولى في ص');
        if (Y.length===1){ // no ص: a vertical edge, c·س + d with numbers c ≠ 0
          const P=Y[0].poly; if (!P || P.length!==2) why(P && P.length===1 ? 'لا س فيها ولا ص' : 'بلا ص يجب أن تكون من الدرجة الأولى في س، مثل س > ٢');
          const xs0=-P[0]/P[1]; if (!Number.isFinite(xs0)) why('الحد الرأسي غير معرّف');
          fns.push({f:()=>xs0, color, ineq:{up: big===(P[1]>0), strict, vert:true}, expr:String(e).trim()}); return; }
        // the side to shade is the sign of the coefficient of ص, which must be the same across the drawing
        const A=Y[1], C=Y[0];
        if (!A.poly) why('معامل ص ليس كثير حدود في س، فلا تُعرف جهة التظليل');
        const sg=isConst(A) ? Math.sign(A.poly[0]) : signOn(A.poly, x0, x1);
        if (!sg) why(A.poly.length>3 ? 'معامل ص من درجة أعلى من الثانية في س' : 'جهة التظليل تتغير مع س في الرسم');
        // where the coefficient of ص is zero the inequality is C rel ٠ for every ص: when that holds, the whole vertical
        // line is in the solution (س^٢ ص ≥ ٠ at س = ٠), which the shading cannot show (0.4.4)
        if (!isConst(A)) for (const xr of realRoots(A.poly)){ if (xr<x0 || xr>x1) continue;
          const c=C.f(xr), z=Math.abs(c)<=1e-9; if (!Number.isFinite(c) || (z ? !strict : (big ? c>0 : c<0))) why(`عند س = ${+xr.toFixed(6)} تتحقق لكل ص، فالخط الرأسي كله حل ولا يُظلَّل كاملًا`); }
        fns.push({f:x=>-C.f(x)/A.f(x), color, ineq:{up: big===(sg>0), strict, vert:false}, expr:String(e).trim()}); return; }
      const iq=/^\s*(ص|y|س|x)\s*([<>≤≥⩽⩾])\s*(.+)$/i.exec(e); // inequality: shade above / below (or right / left), dashed edge for < >
      if (iq){ let rhs=iq[3]; const ai=rhs.lastIndexOf('&'); if (ai>=0){ col=colorOf(rhs.slice(ai+1))||col; rhs=rhs.slice(0,ai); } if (HINTW.has(rhs.trim())) return;
        const big=/[>≥⩾]/.test(iq[2]), strict=/[<>]/.test(iq[2]); let f; try { f=compileFn('ص = '+rhs); } catch(er){ this.err(CODES.GRAPH_EXPRESSION, 'لم أفهم المتباينة: '+e.trim(), at); }
        // the other side, read structurally: no number in it may be undefined (١/٠، جذر(−١)), and for «س > …» it is
        // a number (no س), the vertical edge
        const vert=/^(س|x)$/i.test(iq[1]), undef=vert ? 'الحد الرأسي غير معرّف' : 'فيها عدد غير صالح';
        let R; try { R=inY(readExpr(rhs))[0]; } catch(er){ this.err(CODES.GRAPH_EXPRESSION, `${ineqErr} (${er.message==='قسمة على صفر' ? undef : er.message}): ${e.trim()}`, at); }
        if (R.poly && !R.poly.every(Number.isFinite)) this.err(CODES.GRAPH_EXPRESSION, `${ineqErr} (${undef}): ${e.trim()}`, at);
        if (vert && !isConst(R)) this.err(CODES.GRAPH_EXPRESSION, 'في «س > …» الطرف الآخر يكون عددًا (حدًا رأسيًا): '+e.trim(), at);
        fns.push({f, color: col || PLOTCOL[k%PLOTCOL.length], ineq:{up:big, strict, vert:/^(س|x)$/i.test(iq[1])}, expr:String(e).trim()}); return; }
      let style=null; { const pp=e.split('&'); if (pp.length>1){ e=pp[0]; for (const tk of pp.slice(1).map(x=>x.trim())){ if (/^متقطع/.test(tk)) style='dash'; else if (/^منقط/.test(tk)) style='dot'; else if (/^متصل/.test(tk)) style=null; else col=colorOf(tk)||col; } } }
      // an equation in any form (س + ص = ٦ ، ٢س − ص = ٤ ، س = ٣ ، س^٢ + ص^٢ = ٢٥): solved for ص (linear or quadratic in ص), or a vertical line
      const eq=/^([^=]+)=([^=]+)$/.exec(e);
      if (eq && /[سصxy]/i.test(e) && !/^\s*(ص|y|د\s*\(\s*(س|x)\s*\)|f\s*\(\s*x\s*\))\s*$/i.test(eq[1]) && !HINTW.has(eq[2].trim())){
        const why=m=>this.err(CODES.GRAPH_EXPRESSION, `المعادلة لا تُرسم بدقة (${m}): ${e.trim()}`, at);
        let Y; try { Y=relation(eq[1], eq[2]); } catch(er){ if (er instanceof ExprError && er.form) why(er.message); this.err(CODES.GRAPH_EXPRESSION, 'لم أفهم المعادلة: '+e.trim(), at); }
        const color=col || PLOTCOL[k%PLOTCOL.length], expr=String(e).trim();
        if (Y.length>3) why('أعلى من الدرجة الثانية في ص');
        // where every coefficient vanishes, the whole vertical line is a solution (س ص = ٠ is the two axes): a curve
        // solved for ص would lose it, so it is refused (0.4.4)
        if (Y.length>1){ const z=commonZeros(Y, x0, x1);
          if (z==null) why('لا يُعرف أين تتحقق لكل ص (خط رأسي كامل)');
          if (z.length) why(`عند س = ${+z[0].toFixed(6)} تتحقق لكل ص، فالخط الرأسي كله حل ولا يُرسم كاملًا`); }
        if (Y.length===3){ const [c,b,a]=Y; // a·ص² + b·ص + c = ٠ at each س; where a vanishes, the first-degree root
          for (const sg of [1,-1]) fns.push({f:x=>{ const A=a.f(x), B=b.f(x), C=c.f(x); if (A===0) return sg>0 && B!==0 ? -C/B : NaN; const D=B*B-4*A*C; return D<0?NaN:(-B+sg*Math.sqrt(D))/(2*A); }, style, color, expr}); return; }
        if (Y.length===2){ const [c,b]=Y; fns.push({f:x=>-c.f(x)/b.f(x), style, color, expr}); return; }
        // no ص: a vertical line c·س + d = ٠ with numbers c ≠ 0 (س^٢ = ٤ is refused: it is two lines)
        const P=Y[0].poly; if (!P || P.length!==2) why(P && P.length===1 ? 'لا س فيها ولا ص' : 'بلا ص يجب أن تكون من الدرجة الأولى في س، مثل س = ٣؛ س^٢ = ٤ تُكتب س = ٢ ; س = −٢');
        const xv=-P[0]/P[1]; if (!Number.isFinite(xv)) why('الخط الرأسي غير معرّف');
        fns.push({f:()=>NaN, vline:xv, style, color, expr}); return; }
      const ex=e.replace(/^\s*(ص|y)\s*=\s*/i,'').trim();
      if (!ex || HINTW.has(ex)) return; let f; try { f=checkedFn(e); } catch(er){ this.err(CODES.GRAPH_EXPRESSION, (er instanceof ExprError && er.form ? 'الدالة لا تُرسم بدقة ('+er.message+'): ' : 'لم أفهم الدالة: ')+e.trim(), at); }
      fns.push({f, style, color: col || PLOTCOL[k%PLOTCOL.length], expr:String(e).trim()}); });
    return {t:'plot', fns, x0, x1, y0, y1, grid:F.grid, nums:F.nums, nolab:F.nolab, xl:F.xl, yl:F.yl, pts:F.pts||[], asy:F.asy||[], tk:F.tk||null, common:F.common||null, txts:F.txts||[]}; },
};

export default methods;
