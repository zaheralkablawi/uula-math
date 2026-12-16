// SPDX-License-Identifier: UNLICENSED
// The arithmetic of graphs: a formula in س (and, in equations and inequalities, ص) is read into a small tree
// (readExpr), which is either turned into a function of س (compile) or analysed as a polynomial in ص whose
// coefficients are expressions in س (inY). The analysis is structural: the degree in ص and the coefficients come
// from the tree itself, not from trying values (0.4.3). No eval, no new Function.
import { toLatinDigits } from '../symbols.js';
import { table } from '../table.js';

const FN1=table({'جتا':Math.cos,'ظتا':x=>1/Math.tan(x),'قتا':x=>1/Math.sin(x),'جا':Math.sin,'ظا':Math.tan,'قا':x=>1/Math.cos(x),'لو':Math.log10,'لط':Math.log,'لن':Math.log,'مطلق':Math.abs,
  'sin':Math.sin,'cos':Math.cos,'tan':Math.tan,'sec':x=>1/Math.cos(x),'csc':x=>1/Math.sin(x),'cot':x=>1/Math.tan(x),'log':Math.log10,'ln':Math.log,'abs':Math.abs,'exp':Math.exp,'sqrt':Math.sqrt});
const FNNAMES=['جذر','كسر',...Object.keys(FN1)].sort((a,b)=>b.length-a.length);

/** Why a formula is refused; the graph reader puts the message in E_GRAPH_EXPRESSION. */
// form: the formula was read, but its form cannot be drawn exactly (|ص|، ١/٠ …); else it could not be read at all
class ExprError extends Error { constructor(m, form=false){ super(m); this.name='ExprError'; this.form=form; } }

// Size of a formula: parts (numbers, letters, signs) and nesting (0.4.4)
const MAXTOKENS=600, MAXNEST=60;

// A number is digits with at most one decimal point and at least one digit (0.4.3: «١٫٢٫٣» was read 1.2 and «.»
// as NaN, silently).
const NUMBER=/^(\d+\.?\d*|\.\d+)$/;

/**
 * Read a formula into a tree. Nodes: {k:'n',v} {k:'x'} {k:'y'} {k:'neg',a} {k:'+'|'-'|'*'|'/'|'^',a,b}
 * {k:'abs',a} {k:'fn',name,a} {k:'fnpow',name,a,e} {k:'root',n,a}. y (ص) only with allowY.
 * The grammar is the one compileFn always had (implicit products bind like a power: ٢س^٢ = ٢·(س^٢)).
 */
function readExpr(src, { allowY = false } = {}){
  let s=toLatinDigits(src).replace(/[٫،,]/g,'.').replace(/[−–]/g,'-').replace(/[×·]/g,'*').replace(/÷/g,'/').replace(/²/g,'^2').replace(/³/g,'^3').replace(/\s+/g,' ').trim();
  s=s.replace(/^(ص|y|د\s*\(\s*(س|x)\s*\)|f\s*\(\s*x\s*\))\s*=\s*/i,'');
  const T=[], low=s.toLowerCase(); let i=0; // low once: lowering s at every character was quadratic
  while(i<s.length){ const c=s[i];
    if (c===' '){ i++; continue; }
    if (/[0-9.]/.test(c)){ let j=i; while(j<s.length && /[0-9.]/.test(s[j])) j++; const w=s.slice(i,j);
      if (!NUMBER.test(w)) throw new ExprError(`«${w}» ليس عددًا`); T.push({k:'n',v:parseFloat(w)}); i=j; continue; }
    if ('+-*/^(){}[]|'.includes(c)){ T.push({k:c}); i++; continue; }
    if (c==='π'){ T.push({k:'n',v:Math.PI}); i++; continue; }
    const f=FNNAMES.find(n=>low.startsWith(n,i)); if (f){ T.push({k:'f',v:f}); i+=f.length; continue; }
    if (s.startsWith('pi',i)||s.startsWith('باي',i)){ T.push({k:'n',v:Math.PI}); i+= s.startsWith('pi',i)?2:3; continue; }
    if (c==='س'||c==='x'||c==='X'){ T.push({k:'x'}); i++; continue; }
    if (allowY && (c==='ص' || ((c==='y'||c==='Y') && !/[a-z]/i.test(s[i-1]??'') && !/[a-z]/i.test(s[i+1]??'')))){ T.push({k:'y'}); i++; continue; }
    if (c==='e'){ T.push({k:'n',v:Math.E}); i++; continue; }
    if (/[ـً-ْ]/.test(c)){ i++; continue; }
    throw new ExprError(`«${c}» غير مفهوم`);
  }
  // limits decided before any work on the tree (0.4.4): a formula is a line of a graph, never thousands of terms
  if (T.length>MAXTOKENS) throw new ExprError(`الصيغة أطول من الحد (${MAXTOKENS} جزء)`, true);
  let p=0, abs=0, dep=0; const pk=()=>T[p], eat=k=>{ if(!T[p]||T[p].k!==k) throw new ExprError(`توقعت «${k}»`); p++; };
  const startsAtom=t=>t && (t.k==='n'||t.k==='x'||t.k==='y'||t.k==='f'||t.k==='('||t.k==='{'||(t.k==='|'&&!abs));
  function expr(){ let a=term(); while(pk()&&(pk().k==='+'||pk().k==='-')){ const o=T[p++].k; a={k:o,a,b:term()}; } return a; }
  function term(){ let a=unary(); for(;;){ const t=pk(); if (t&&(t.k==='*'||t.k==='/')){ p++; a={k:t.k,a,b:unary()}; } else if (startsAtom(t)) a={k:'*',a,b:power()}; else return a; } }
  function unary(){ if (++dep>MAXNEST) throw new ExprError(`الصيغة متداخلة أكثر من الحد (${MAXNEST} مستوى)`, true); try { return unary0(); } finally { dep--; } }
  function unary0(){ const t=pk(); if (t&&t.k==='-'){ p++; return {k:'neg',a:unary()}; } if (t&&t.k==='+'){ p++; return unary(); } return power(); }
  function power(){ const a=atom(); if (pk()&&pk().k==='^'){ p++; return {k:'^',a,b:unary()}; } return a; }
  function group(){ const t=pk(); if (t&&(t.k==='('||t.k==='{')){ p++; const a=expr(); eat(t.k==='('?')':'}'); return a; } throw new ExprError('توقعت «(»'); }
  function atom(){ const t=T[p++]; if(!t) throw new ExprError('الصيغة ناقصة');
    if (t.k==='n') return {k:'n',v:t.v};
    if (t.k==='x'||t.k==='y') return {k:t.k};
    if (t.k==='('||t.k==='{'){ const a=expr(); eat(t.k==='('?')':'}'); return a; }
    if (t.k==='|'){ abs++; const a=expr(); abs--; eat('|'); return {k:'abs',a}; }
    if (t.k==='f'){
      if (t.v==='جذر'){ let n=null; if (pk()&&pk().k==='['){ p++; n=expr(); eat(']'); } const a=(pk()&&(pk().k==='('||pk().k==='{'))?group():power(); return {k:'root',n,a}; }
      if (t.v==='كسر'){ const a=group(), b=group(); return {k:'/',a,b}; }
      const name=FN1[t.v.toLowerCase()] ? t.v.toLowerCase() : t.v;
      if (pk()&&(pk().k==='('||pk().k==='{')){ const a=group(); if (pk()&&pk().k==='^'){ p++; return {k:'fnpow',name,a,e:unary()}; } return {k:'fn',name,a}; }
      return {k:'fn',name,a:power()}; }
    throw new ExprError(`«${t.k}» في غير مكانه`); }
  const tree=expr(); if (p<T.length) throw new ExprError(`«${T[p].k}» في غير مكانه`); return tree;
}

const rootOf=(k,v)=> v<0 && Math.round(k)%2===1 ? -Math.pow(-v,1/k) : Math.pow(v,1/k);

/** A function of س from a tree without ص (the same arithmetic compileFn always had). */
function compile(t){
  switch (t.k){
    case 'n': { const v=t.v; return ()=>v; }
    case 'x': return x=>x;
    case 'neg': { const a=compile(t.a); return x=>-a(x); }
    case '+': { const a=compile(t.a), b=compile(t.b); return x=>a(x)+b(x); }
    case '-': { const a=compile(t.a), b=compile(t.b); return x=>a(x)-b(x); }
    case '*': { const a=compile(t.a), b=compile(t.b); return x=>a(x)*b(x); }
    case '/': { const a=compile(t.a), b=compile(t.b); return x=>a(x)/b(x); }
    case '^': { const a=compile(t.a), b=compile(t.b); return x=>Math.pow(a(x),b(x)); }
    case 'abs': { const a=compile(t.a); return x=>Math.abs(a(x)); }
    case 'fn': { const F=FN1[t.name], a=compile(t.a); return x=>F(a(x)); }
    case 'fnpow': { const F=FN1[t.name], a=compile(t.a), e=compile(t.e); return x=>Math.pow(F(a(x)),e(x)); }
    case 'root': { const a=compile(t.a); if (!t.n) return x=>Math.sqrt(a(x)); const n=compile(t.n); return x=>rootOf(n(x),a(x)); }
    default: throw new ExprError('ص لا تُستعمل هنا');
  }
}

/** A function of س from source text (رسم{}, ص = …): throws on anything it cannot read. */
function compileFn(src){ const f=compile(readExpr(src)); f(1.234); return f; }

// ---- structural analysis: a polynomial in ص whose coefficients are expressions in س ----
// A coefficient is {f, poly}: f its value at س, poly its coefficients in س (poly[k] of س^k) when it is a polynomial
// in س with numbers only, else null (جا(س)، ١/س …). Only what the tree proves is used: nothing is sampled.
const MAXPOW=8; // ص^n and س^n written out up to this power
// Limits on the expansion, checked before each step so that no formula can make it slow (0.4.4: 3000 × (س + ١)^٨
// took 6 s and grew quadratically): the degree of a polynomial in س, the degree in ص while expanding (the result is
// drawn only up to 2, but a higher power may cancel), and the total work of all products.
const MAXDEGX=24, MAXDEGY=8, MAXWORK=20000;
let work=0;
const tooBig=()=>{ throw new ExprError('الصيغة معقدة أكثر من الحد: لا تُوسَّع بأمان', true); };
// the value of a polynomial at س (Horner): no chain of closures, however it was built
const horner=P=>x=>{ let v=0; for (let k=P.length-1;k>=0;k--) v=v*x+P[k]; return v; };
const cnum=v=>({f:()=>v, poly:[v]});
const trim=a=>{ const r=a.slice(); while (r.length>1 && r[r.length-1]===0) r.pop(); return r; };
const padd=(a,b,s=1)=>trim(Array.from({length:Math.max(a.length,b.length)},(_,k)=>(a[k]??0)+s*(b[k]??0)));
const pmul=(a,b)=>{ if (a.length+b.length-2>MAXDEGX) tooBig(); if ((work+=a.length*b.length)>MAXWORK) tooBig(); const r=new Array(a.length+b.length-1).fill(0); a.forEach((u,i)=>b.forEach((v,j)=>{ r[i+j]+=u*v; })); return trim(r); };
const isZero=c=>c.poly && c.poly.length===1 && c.poly[0]===0;
// zero wherever it is defined: exactly 0 as a polynomial, or a coefficient marked zero by the tree (a − a of the
// same subtree) that keeps the domain of a (0.4.5: جذر(س) − جذر(س) is 0 only for س ≥ ٠)
const isZ=c=>isZero(c) || c.zero===true;
const isConst=c=>c.poly && c.poly.length===1;
// a coefficient: its polynomial in س when there is one (then f is computed from it), else f alone
const coef=(f,poly)=>poly ? {f:horner(poly), poly} : {f, poly:null};
const cadd=(a,b,s=1)=>{ const r=coef(s>0 ? x=>a.f(x)+b.f(x) : x=>a.f(x)-b.f(x), a.poly&&b.poly ? padd(a.poly,b.poly,s) : null);
  if (!r.poly && (a.zero||b.zero) && isZ(a) && isZ(b)) r.zero=true; return r; };
const cmul=(a,b)=>{ if (!(a.poly&&b.poly) && (work+=1)>MAXWORK) tooBig(); const r=coef(x=>a.f(x)*b.f(x), a.poly&&b.poly ? pmul(a.poly,b.poly) : null);
  if (!r.poly && (a.zero||b.zero)) r.zero=true; return r; };
// a − a of the same subtree: 0 where a is defined, undefined (NaN) where it is not. A polynomial is defined everywhere,
// so its zero is the plain number 0; anything else keeps its own domain (never simplified away).
const zeroLike=c=>c.poly ? ZERO : {f:x=>Number.isFinite(c.f(x)) ? 0 : NaN, poly:null, zero:true};
const ZERO=cnum(0);
// polynomials in ص: arrays of coefficients, Y[k] of ص^k, without zero coefficients at the top
const ytrim=Y=>{ const r=Y.slice(); while (r.length>1 && isZero(r[r.length-1])) r.pop(); return r; };
const yadd=(A,B,s)=>ytrim(Array.from({length:Math.max(A.length,B.length)},(_,k)=>cadd(A[k]??ZERO,B[k]??ZERO,s)));
const ymul=(A,B)=>{ if (A.length+B.length-2>MAXDEGY) tooBig(); const r=new Array(A.length+B.length-1).fill(ZERO); A.forEach((u,i)=>B.forEach((v,j)=>{ r[i+j]=cadd(r[i+j], cmul(u,v)); })); return ytrim(r); };
const intOf=c=>isConst(c) && Number.isInteger(c.poly[0]) && c.poly[0]>=0 ? c.poly[0] : null;
const finite=c=>!c.poly || c.poly.every(Number.isFinite);

/**
 * The tree as a polynomial in ص: an array Y, Y[k] = the coefficient of ص^k (an expression in س).
 * Refused (ExprError) when ص is inside something that is not a polynomial: a function, |…|, a root,
 * a denominator, or a power that is not a whole number (|ص|، جا(ص)، ١/ص، ص^٠٫٥).
 */
function inY(t){ work=0; return inY0(t); }
// Every node is checked as it is built: a part that is a number must be a defined one, wherever it is (0.4.4:
// جا(س) + جذر(−١)، جا(س) + لو(٠)، س + ٠^٠ were accepted, because only the final coefficients were checked and a
// coefficient that is not a polynomial carries no number to check).
function inY0(t){ const Y=inY1(t);
  for (const c of Y) if (c.poly && !c.poly.every(Number.isFinite)) throw new ExprError('عملية غير معرّفة (قسمة على صفر، جذر سالب، لو صفر…)', true);
  return Y; }
// the same subtree on both sides of − is zero exactly (جا(س) − جا(س)), so dividing by it is refused
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function inY1(t){
  const inY=inY0;
  const need0=(Y,what)=>{ if (Y.length>1) throw new ExprError(`ص داخل ${what}`, true); return Y[0]; };
  const one=(c)=>[c];
  switch (t.k){
    case 'n': return one(cnum(t.v));
    case 'x': return one({f:x=>x, poly:[0,1]});
    case 'y': return [ZERO, cnum(1)];
    case 'neg': return inY(t.a).map(c=>{ const r=coef(x=>-c.f(x), c.poly&&c.poly.map(v=>-v)); if (c.zero) r.zero=true; return r; });
    case '+': return yadd(inY(t.a), inY(t.b), 1);
    case '-': { const A=inY(t.a), B=inY(t.b); return same(t.a,t.b) ? ytrim(A.map(zeroLike)) : yadd(A, B, -1); }
    case '*': return ymul(inY(t.a), inY(t.b));
    case '/': { const A=inY(t.a), d=need0(inY(t.b), 'مقام');
      if (isZ(d)) throw new ExprError('قسمة على صفر', true);
      return A.map(c=>coef(x=>c.f(x)/d.f(x), c.poly && isConst(d) ? c.poly.map(v=>v/d.poly[0]) : null)); }
    case '^': { const A=inY(t.a), e=need0(inY(t.b), 'أُس'), n=intOf(e);
      if (A.length===1 && isZ(A[0]) && isConst(e) && e.poly[0]<=0) throw new ExprError('عملية غير معرّفة (صفر مرفوع لأُس غير موجب)', true);
      if (A.length>1 || A[0].poly){ // ص^n, or a polynomial in س to a whole power: written out
        if (n==null || n>MAXPOW){ if (A.length>1) throw new ExprError('ص مرفوعة إلى أُس ليس عددًا صحيحًا صغيرًا', true); }
        else { let r=[cnum(1)]; for (let k=0;k<n;k++) r=ymul(r,A); return r; } }
      const b=A[0]; return one({f:x=>Math.pow(b.f(x),e.f(x)), poly: isConst(b)&&isConst(e) ? [Math.pow(b.poly[0],e.poly[0])] : null}); }
    case 'abs': { const a=need0(inY(t.a), '|…|'); return one({f:x=>Math.abs(a.f(x)), poly: isConst(a) ? [Math.abs(a.poly[0])] : null}); }
    case 'fn': { const a=need0(inY(t.a), 'دالة'), F=FN1[t.name]; return one({f:x=>F(a.f(x)), poly: isConst(a) ? [F(a.poly[0])] : null}); }
    case 'fnpow': { const a=need0(inY(t.a), 'دالة'), e=need0(inY(t.e), 'أُس'), F=FN1[t.name];
      return one({f:x=>Math.pow(F(a.f(x)),e.f(x)), poly: isConst(a)&&isConst(e) ? [Math.pow(F(a.poly[0]),e.poly[0])] : null}); }
    case 'root': { const a=need0(inY(t.a), 'جذر'), n=t.n ? need0(inY(t.n), 'جذر') : null;
      // the order of a root is a whole number from 1 written as a number (0.4.5: جذر[٠] was read as x^(1/0) = x^∞,
      // and an order that depends on س or is a fraction has no fixed meaning or domain)
      if (n && !(isConst(n) && Number.isInteger(n.poly[0]) && n.poly[0]>=1)) throw new ExprError('رتبة الجذر يجب أن تكون عددًا صحيحًا موجبًا', true);
      const v=k=>n ? rootOf(n.f(k), a.f(k)) : Math.sqrt(a.f(k));
      return one({f:v, poly: isConst(a)&&(!n||isConst(n)) ? [v(0)] : null}); }
    default: throw new ExprError('صيغة غير مفهومة');
  }
}

/** lhs − rhs as a polynomial in ص (each side read with ص allowed). Coefficients that are numbers must be finite. */
function relation(lhs, rhs){
  const Y=yadd(inY(readExpr(lhs,{allowY:true})), inY(readExpr(rhs,{allowY:true})), -1);
  if (!Y.every(finite)) throw new ExprError('فيها عدد غير صالح (قسمة على صفر أو جذر سالب…)', true);
  return Y;
}

/** A function of س that is checked first: no number in it is undefined (١/٠، جذر(−١) …), which would draw
 *  nothing or a wrong line silently (0.4.3). Throws ExprError with the reason. */
function checkedFn(src){ const t=readExpr(src), Y=inY(t);
  if (!Y.every(finite)) throw new ExprError('فيها عدد غير صالح (قسمة على صفر أو جذر سالب…)', true);
  const f=compile(t); f(1.234); return f; }

/** Real roots of a polynomial in س of degree 1 or 2 (double roots once); null when the degree is higher. */
function realRoots(P){
  if (P.length===2) return [-P[0]/P[1] + 0]; // + 0: −0 is 0
  if (P.length===3){ const [c,b,a]=P, D=b*b-4*a*c; if (D<0) return []; if (D===0) return [-b/(2*a) + 0]; const r=Math.sqrt(D); return [(-b-r)/(2*a) + 0, (-b+r)/(2*a) + 0]; }
  return null;
}

/**
 * The values of س in [a, b] where the given coefficients all vanish (a vertical line there holds every ص, or none,
 * which a curve solved for ص cannot show). From the structure: a coefficient that is a non-zero number has no zero;
 * else the zeros of one that is a polynomial of degree ≤ 2 are the candidates, checked in the others.
 * null when it cannot be decided (no such polynomial among them).
 */
function commonZeros(cs, a, b){
  const live=cs.filter(c=>!isZero(c));
  if (live.some(c=>isConst(c))) return [];
  const P=live.find(c=>c.poly && c.poly.length<=3); if (!P) return live.length ? null : [a];
  const tol=x=>1e-9*(1+Math.abs(x));
  return realRoots(P.poly).filter(x=>x>=a-tol(a) && x<=b+tol(b) && live.every(c=>Math.abs(c.f(x))<=tol(1)));
}

/** Where a polynomial in س (degree ≤ 2, number coefficients) changes sign strictly inside (a, b): its roots of odd
 *  multiplicity there (a double root, as in س², does not change the sign). null when the degree is higher. */
function rootsInside(poly, a, b){
  const [c=0, q=0, r=0]=poly; let xs;
  if (poly.length>3) return null;
  if (poly.length===3){ const D=q*q-4*r*c; if (D<=0) xs=[]; else { const s=Math.sqrt(D); xs=[(-q-s)/(2*r), (-q+s)/(2*r)]; } }
  else if (poly.length===2) xs=[-c/q]; else xs=[];
  return xs.filter(x=>x>a && x<b);
}

export { FN1, FNNAMES, ExprError, readExpr, compile, compileFn, checkedFn, inY, relation, rootsInside, realRoots, commonZeros, isConst, isZero, MAXTOKENS, MAXNEST };
