// SPDX-License-Identifier: UNLICENSED
import { colorOf } from '../colors.js';
import { toLatinDigits } from '../symbols.js';

const CHKIND={'مدرج.تكراري':'hist','مضلع.تكراري':'poly','منحنى.متجمع':'ogive','أعمدة':'bar','خط.منكسر':'line','انتشار':'scatter','صندوق':'box','قطاعات':'pie','دوارة':'spin','منحنى.طبيعي':'normal'};
const CHRE=/^(مدرج\.تكراري|مضلع\.تكراري|منحنى\.متجمع|منحنى\.طبيعي|خط\.منكسر|أعمدة|انتشار|صندوق|قطاعات|دوارة)(?=\{)/;
function chartNum(w){ if (w==null) return null; const v=parseFloat(toLatinDigits(String(w)).replace(/\s+/g,'').replace(/[−–]/g,'-').replace(/٫/g,'.')); return isNaN(v) ? null : v; }
function chartList(w){ return String(w||'').split(/[،,]/).map(x=>x.trim()).filter(Boolean); }
function chartParse(name, body){ // one item per line: key : values; a bare word is an option
  const n={t:'chart', k:CHKIND[name], names:[], vals:[], bounds:null, pts:[], items:[], boxes:[], shade:[], opt:{}};
  const key=w=>w.replace(/\s+/g,'').replace(/[أإآ]/g,'ا').replace(/^ال(?=..)/,'');
  for (const it of body.split(/[;؛\n]/).map(x=>x.trim()).filter(Boolean)){
    const ci=it.search(/[:：]/), k=key(ci<0?it:it.slice(0,ci)), v=ci<0?'':it.slice(ci+1).trim();
    if (ci<0 && /^(مضلع|منحنى|نازل|صاعد|صاعدونازل|وسيط|شبكة|ارقام|خط|نسب|بلاالوان|خطوط)$/.test(k)){ if (k==='صاعدونازل'){ n.opt['صاعد']=n.opt['نازل']=true; } else n.opt[k]=true; continue; }
    if (ci<0 && !v){ const L=chartList(it); if (n.k==='box' && L.length>=5 && L.every(x=>chartNum(x)!=null)){ n.boxes.push({lab:'', v:L.map(chartNum)}); continue; }
      if (n.k==='spin'){ n.items.push(...L.map(x=>({lab:x, v:1}))); continue; } if (L.length>1 && L.every(x=>chartNum(x)!=null)){ n.vals=L.map(chartNum); continue; } n.items.push({lab:it, v:1}); continue; }
    if (/^(فئات|حدود|حدودالفئات)$/.test(k)){ const L=chartList(v), nums=L.map(chartNum); if (nums.every(x=>x!=null)) n.bounds=nums; else n.names=L; }
    else if (/^(اسماء|اسم|اصناف|انواع|محورس?قيم)$/.test(k)) n.names=chartList(v);
    else if (/^(قيم|قيمة|تكرار|تكرارات|تكرارمتجمع|تكرارات?متجمعة?)$/.test(k)) n.vals=chartList(v).map(chartNum).map(x=>x??0);
    else if (/^(نقاط|نقطة|ازواج)$/.test(k)){ const re=/\(([^()]*)\)/g; let m; while ((m=re.exec(v))){ const p=chartList(m[1]).map(chartNum); if (p.length>=2 && p[0]!=null && p[1]!=null) n.pts.push([p[0],p[1]]); } }
    else if (/^محورس$/.test(k)) n.xl=v; else if (/^محورص$/.test(k)) n.yl=v;
    else if (/^تدريجس$/.test(k)) n.xs=chartNum(v); else if (/^تدريجص$/.test(k)) n.ys=chartNum(v); else if (/^تدريج$/.test(k)) n.xs=n.ys=chartNum(v);
    else if (/^محور$/.test(k)){ const L=chartList(v).map(chartNum); n.lo=L[0]; n.hi=L[1]; if (L[2]) n.xs=L[2]; }
    else if (/^لون$/.test(k)) n.col=colorOf(v)||(/^#[0-9a-f]{3,6}$/i.test(v)?v:null);
    else if (/^مؤشر$/.test(k)) n.ptr=chartNum(v);
    else if (/^(ميو|متوسط|وسط|μ)$/.test(k)) n.mu=chartNum(v); else if (/^(سيجما|انحراف|انحرافمعياري|σ)$/.test(k)) n.sg=chartNum(v);
    else if (/^تظليل$/.test(k)){ const L=chartList(v.replace(/^[<>]\s*/,'')).map(chartNum); if (/^</.test(v) && L[0]!=null) n.shade.push([-Infinity,L[0]]); else if (/^>/.test(v) && L[0]!=null) n.shade.push([L[0],Infinity]); else if (L.length>=2 && L[0]!=null && L[1]!=null) n.shade.push([Math.min(L[0],L[1]),Math.max(L[0],L[1])]); }
    else { const L=chartList(v); if (n.k==='box' && L.length>=5){ n.boxes.push({lab:it.slice(0,ci).trim(), v:L.map(chartNum).map(x=>x??0)}); continue; }
      n.items.push({lab:it.slice(0,ci).trim(), v:chartNum(v)??1}); }
  }
  if (n.k==='bar'||n.k==='line'){ if (!n.names.length && n.items.length){ n.names=n.items.map(x=>x.lab); n.vals=n.items.map(x=>x.v); } }
  if ((n.k==='pie') && !n.items.length && n.names.length) n.items=n.names.map((x,i)=>({lab:x, v:n.vals[i]??1}));
  return n;
}

export { CHKIND, CHRE, chartNum, chartList, chartParse };
