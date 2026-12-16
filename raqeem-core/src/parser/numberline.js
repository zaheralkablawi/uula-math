// SPDX-License-Identifier: UNLICENSED
// Number line (خط.أعداد{…}): the line-by-line form (range, shading, points, divisions) and the old
// form with one or two numbers. Mixed into P by parser/core.js.
import { niceStep, toLatinDigits } from '../symbols.js';

const methods = {
  numberLine(t){ 
    const int=v=>{ const x=parseInt(toLatinDigits(v.trim()).replace(/[−–]/g,'-'),10); return isNaN(x) ? null : Math.max(-30,Math.min(30,x)); };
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
    return {t:'nline',lo,hi,num:t==='nline'}; 
  },
};

export default methods;
