// SPDX-License-Identifier: UNLICENSED
// Commands written name{…} (or name[…]{…}): the first entry of CMDS whose name starts here (commands.js
// keeps the longer names first). Returns undefined when no command starts here. Mixed into P by parser/core.js.
import { colorOf, safeColor } from '../colors.js';
import { CMDS } from '../commands.js';
import { CODES } from '../errors.js';
import { CIRCBLUE, MATH_LETTERS, toLatinDigits } from '../symbols.js';
import { splitRows } from './rows.js';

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

const methods = {
  command(){ const s=this.s;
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
            else { const ns=this.segment(seg, at!=null && this.map ? r=>this.at(at+r) : null); if (ns && ns.length) c.push(...(at!=null && this.map ? shiftPositions(ns, r=>this.at(at+r)) : ns)); else c.push({t:'txt',s:seg,k:'word',plain:true}); } });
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
        if (t==='nline'||t==='nline0') return this.numberLine(t);
        if (/^xarrr?b?$/.test(t)) return {t:'xarr',right:/^xarrr/.test(t),under:/b$/.test(t),c:this.group()};
        if (t==='space'){ const v=parseFloat(toLatinDigits(this.raw()).replace(/[٫،,]/g,'.')); return {t:'space', n: isFinite(v) ? Math.max(0, Math.min(v, 30)) : 0.5}; } // an empty gap, in cm: مسافة{٢} = 2 cm
        if (/^br[tblr]$/.test(t)){ const c=this.group(); const l=this.peek()==='{' ? this.group() : []; return {t:'brace', side:t[2], c, l}; } // a curly brace over/under/beside, with its writing
        if (t==='angle'||t==='angleb') return {t:'angle',below:t==='angleb',c:this.group()};
        if (t==='box') return {t:'box',c:this.group()};
        if (t==='lim') return {t:'lim',c:this.group()};
        if (t==='sum'||t==='int'){ const lo=this.group(); return {t:'big',kind:t,lo,up:opt()}; }
        if (t==='binom'){ const a=this.group(), b=this.group(); return {t:'paren',o:'(',cl:')',c:[{t:'stk',a,b}]}; }
        if (t==='comb'||t==='perm'){ const i0=this.i-k.length, n=this.group(); if (this.peek()!=='{') this.err(CODES.EXPECTED_GROUP, `${k}{ن}{ر} (${t==='comb'?'توافيق':'تباديل'}) يحتاج قوسين متلاصقين. وإن كان ${k} حرفًا يليه قوس فاكتب مسافة: ${k} {…}`, this.at(i0)); const r=this.group(); return {t:'npr',L:t==='comb'?'ق':'ل',n,r}; }
      }
    }
    }
    return undefined;
  },
};

export default methods;
