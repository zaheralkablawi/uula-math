// SPDX-License-Identifier: UNLICENSED
import { toLatinDigits } from '../symbols.js';
import { table } from '../table.js';

const FN1=table({'جتا':Math.cos,'ظتا':x=>1/Math.tan(x),'قتا':x=>1/Math.sin(x),'جا':Math.sin,'ظا':Math.tan,'قا':x=>1/Math.cos(x),'لو':Math.log10,'لط':Math.log,'لن':Math.log,'مطلق':Math.abs,
  'sin':Math.sin,'cos':Math.cos,'tan':Math.tan,'sec':x=>1/Math.cos(x),'csc':x=>1/Math.sin(x),'cot':x=>1/Math.tan(x),'log':Math.log10,'ln':Math.log,'abs':Math.abs,'exp':Math.exp,'sqrt':Math.sqrt});
const FNNAMES=['جذر','كسر',...Object.keys(FN1)].sort((a,b)=>b.length-a.length);
function compileFn(src){
  let s=toLatinDigits(src).replace(/[٫،,]/g,'.').replace(/[−–]/g,'-').replace(/[×·]/g,'*').replace(/÷/g,'/').replace(/²/g,'^2').replace(/³/g,'^3').replace(/\s+/g,' ').trim();
  s=s.replace(/^(ص|y|د\s*\(\s*(س|x)\s*\)|f\s*\(\s*x\s*\))\s*=\s*/i,'');
  const T=[], low=s.toLowerCase(); let i=0; // low once: lowering s at every character was quadratic
  while(i<s.length){ const c=s[i];
    if (c===' '){ i++; continue; }
    if (/[0-9.]/.test(c)){ let j=i; while(j<s.length && /[0-9.]/.test(s[j])) j++; T.push({k:'n',v:parseFloat(s.slice(i,j))}); i=j; continue; }
    if ('+-*/^(){}[]|'.includes(c)){ T.push({k:c}); i++; continue; }
    if (c==='π'){ T.push({k:'n',v:Math.PI}); i++; continue; }
    const f=FNNAMES.find(n=>low.startsWith(n,i)); if (f){ T.push({k:'f',v:f}); i+=f.length; continue; }
    if (s.startsWith('pi',i)||s.startsWith('باي',i)){ T.push({k:'n',v:Math.PI}); i+= s.startsWith('pi',i)?2:3; continue; }
    if (c==='س'||c==='x'||c==='X'){ T.push({k:'x'}); i++; continue; }
    if (c==='e'){ T.push({k:'n',v:Math.E}); i++; continue; }
    if (/[\u0640\u064B-\u0652]/.test(c)){ i++; continue; }
    throw new Error(c);
  }
  let p=0, abs=0; const pk=()=>T[p], eat=k=>{ if(!T[p]||T[p].k!==k) throw new Error(k); p++; };
  const startsAtom=t=>t && (t.k==='n'||t.k==='x'||t.k==='f'||t.k==='('||t.k==='{'||(t.k==='|'&&!abs));
  function expr(){ let a=term(); while(pk()&&(pk().k==='+'||pk().k==='-')){ const o=T[p++].k, b=term(), A=a; a= o==='+' ? x=>A(x)+b(x) : x=>A(x)-b(x); } return a; }
  function term(){ let a=unary(); for(;;){ const t=pk(); if (t&&(t.k==='*'||t.k==='/')){ p++; const b=unary(), A=a; a= t.k==='*' ? x=>A(x)*b(x) : x=>A(x)/b(x); } else if (startsAtom(t)){ const b=power(), A=a; a=x=>A(x)*b(x); } else return a; } }
  function unary(){ const t=pk(); if (t&&t.k==='-'){ p++; const a=unary(); return x=>-a(x); } if (t&&t.k==='+'){ p++; return unary(); } return power(); }
  function power(){ const a=atom(); if (pk()&&pk().k==='^'){ p++; const b=unary(); return x=>Math.pow(a(x),b(x)); } return a; }
  function group(){ const t=pk(); if (t&&(t.k==='('||t.k==='{')){ p++; const a=expr(); eat(t.k==='('?')':'}'); return a; } throw new Error('('); }
  function atom(){ const t=T[p++]; if(!t) throw new Error('end');
    if (t.k==='n'){ const v=t.v; return ()=>v; }
    if (t.k==='x') return x=>x;
    if (t.k==='('||t.k==='{'){ const a=expr(); eat(t.k==='('?')':'}'); return a; }
    if (t.k==='|'){ abs++; const a=expr(); abs--; eat('|'); return x=>Math.abs(a(x)); }
    if (t.k==='f'){
      if (t.v==='جذر'){ let n=null; if (pk()&&pk().k==='['){ p++; n=expr(); eat(']'); } const a=(pk()&&(pk().k==='('||pk().k==='{'))?group():power();
        return n ? x=>{ const k=n(x), v=a(x); return v<0 && Math.round(k)%2===1 ? -Math.pow(-v,1/k) : Math.pow(v,1/k); } : x=>Math.sqrt(a(x)); }
      if (t.v==='كسر'){ const a=group(), b=group(); return x=>a(x)/b(x); }
      const F=FN1[t.v.toLowerCase()]||FN1[t.v]; let a; if (pk()&&(pk().k==='('||pk().k==='{')){ a=group(); if (pk()&&pk().k==='^'){ p++; const e=unary(), A=a; return x=>Math.pow(F(A(x)),e(x)); } } else a=power(); return x=>F(a(x)); }
    throw new Error(t.k); }
  const f=expr(); if (p<T.length) throw new Error(T[p].k); f(1.234); return f;
}

export { FN1, FNNAMES, compileFn };
