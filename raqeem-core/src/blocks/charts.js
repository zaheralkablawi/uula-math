// SPDX-License-Identifier: UNLICENSED
import { colorOf } from '../colors.js';
import { toLatinDigits } from '../symbols.js';
import { CODES } from '../errors.js';
import { table } from '../table.js';

const CHKIND=table({'مدرج.تكراري':'hist','مضلع.تكراري':'poly','منحنى.متجمع':'ogive','أعمدة':'bar','خط.منكسر':'line','انتشار':'scatter','صندوق':'box','قطاعات':'pie','دوارة':'spin','منحنى.طبيعي':'normal'});
const CHRE=/^(مدرج\.تكراري|مضلع\.تكراري|منحنى\.متجمع|منحنى\.طبيعي|خط\.منكسر|أعمدة|انتشار|صندوق|قطاعات|دوارة)(?=\{)/;
function chartNum(w){ if (w==null) return null; const v=parseFloat(toLatinDigits(String(w)).replace(/\s+/g,'').replace(/[−–]/g,'-').replace(/٫/g,'.')); return isNaN(v) ? null : v; }
function chartList(w){ return String(w||'').split(/[،,]/).map(x=>x.trim()).filter(Boolean); }
const SILENT = { err: m => { throw new Error(m); }, note: () => {} };
// report: {err(message), note(code, message, piece)} from the parser; a note says what was not drawn as written
function chartParse(name, body, report = SILENT){ // one item per line: key : values; a bare word is an option
  const note=(code, m, piece)=>report.note(CODES[code], m, piece), src=new Map(); // src: item → its line (for notes)
  const nums=(L, line)=>L.map(chartNum).map(x=>{ if (x==null) note('IGNORED_VALUE', 'قيمة ليست عددًا: رُسمت ٠', line); return x??0; });
  const step=(v, line)=>{ const x=chartNum(v); if (x==null) note('IGNORED_VALUE', `«${v}» ليس عددًا: لم يُستعمل التدريج`, line); return x; };
  const n={t:'chart', k:CHKIND[name], names:[], vals:[], bounds:null, pts:[], items:[], boxes:[], shade:[], opt:{}};
  const key=w=>w.replace(/\s+/g,'').replace(/[أإآ]/g,'ا').replace(/^ال(?=..)/,'');
  for (const it of body.split(/[;؛\n]/).map(x=>x.trim()).filter(Boolean)){
    const ci=it.search(/[:：]/), k=key(ci<0?it:it.slice(0,ci)), v=ci<0?'':it.slice(ci+1).trim();
    if (ci<0 && /^(مضلع|منحنى|نازل|صاعد|صاعدونازل|وسيط|شبكة|ارقام|خط|نسب|بلاالوان|خطوط|لونان|ارقامراسية|ارقامافقية)$/.test(k)){ if (k==='صاعدونازل'){ n.opt['صاعد']=n.opt['نازل']=true; } else if (/^ارقام./.test(k)){ n.opt['ارقام']=true; n.opt[k]=true; /* the box plot's numbers upright or flat (Zaher 2026-12-20) */ } else n.opt[k]=true; continue; }
    if (ci<0 && !v){ const L=chartList(it); if (n.k==='box' && L.length>=5 && L.every(x=>chartNum(x)!=null)){ n.boxes.push({lab:'', v:L.map(chartNum)}); continue; }
      if (n.k==='spin'){ n.items.push(...L.map(x=>({lab:x, v:1}))); continue; } if (L.length>1 && L.every(x=>chartNum(x)!=null)){ n.vals=L.map(chartNum); continue; } const o={lab:it, v:1}; src.set(o, it); n.items.push(o); continue; }
    if (/^(فئات|حدود|حدودالفئات)$/.test(k)){ const L=chartList(v), nums=L.map(chartNum); if (nums.every(x=>x!=null)) n.bounds=nums; else n.names=L; }
    else if (/^(اسماء|اسم|اصناف|انواع|محورس?قيم)$/.test(k)) n.names=chartList(v);
    else if (/^(قيم|قيمة|تكرار|تكرارات|تكرارمتجمع|تكرارات?متجمعة?)$/.test(k)) n.vals=nums(chartList(v), it);
    else if (/^(نقاط|نقطة|ازواج)$/.test(k)){ const re=/\(([^()]*)\)/g; let m; while ((m=re.exec(v))){ const p=chartList(m[1]).map(chartNum); if (p.length>=2 && p[0]!=null && p[1]!=null) n.pts.push([p[0],p[1]]); else note('IGNORED_VALUE', `النقطة (${m[1]}) ليست زوجًا من عددين: لم تُرسم`, it); } }
    else if (/^محورس$/.test(k)) n.xl=v; else if (/^محورص$/.test(k)) n.yl=v;
    else if (/^تدريجس$/.test(k)) n.xs=step(v, it); else if (/^تدريجص$/.test(k)) n.ys=step(v, it); else if (/^تدريج$/.test(k)) n.xs=n.ys=step(v, it);
    else if (/^محور$/.test(k)){ const L=chartList(v).map(chartNum); n.lo=L[0]; n.hi=L[1]; if (L[2]) n.xs=L[2]; }
    else if (/^لون$/.test(k)){ // «لون : أحمر ، أزرق» = two colours (the box plot's two halves; Zaher 2026-12-20)
      const cl=w=>colorOf(w)||(/^#[0-9a-f]{3,6}$/i.test(w)?w:null), L=v.split(/\s*[،,]\s*/).filter(Boolean);
      if (L.length>1){ n.col=cl(L[0]); n.col2=cl(L[1]); } else n.col=cl(v); }
    else if (/^مؤشر$/.test(k)) n.ptr=chartNum(v);
    else if (/^زاوية(ال)?مؤشر$/.test(k)) n.pang=chartNum(v.replace(/°/g,'')); // the spinner pointer's angle: 0 = up, clockwise (Zaher 2026-12-20)
    else if (/^(ميو|متوسط|وسط|μ)$/.test(k)) n.mu=chartNum(v); else if (/^(سيجما|انحراف|انحرافمعياري|σ)$/.test(k)) n.sg=chartNum(v);
    else if (/^تظليل$/.test(k)){ const L=chartList(v.replace(/^[<>]\s*/,'')).map(chartNum); if (/^</.test(v) && L[0]!=null) n.shade.push([-Infinity,L[0]]); else if (/^>/.test(v) && L[0]!=null) n.shade.push([L[0],Infinity]); else if (L.length>=2 && L[0]!=null && L[1]!=null) n.shade.push([Math.min(L[0],L[1]),Math.max(L[0],L[1])]); else note('IGNORED_VALUE', 'التظليل يكون «أ ، ب» أو «< أ» أو «> ب» بأعداد: لم يُظلَّل', it); }
    else { const L=chartList(v); if (n.k==='box' && L.length>=5){ n.boxes.push({lab:it.slice(0,ci).trim(), v:nums(L, it)}); continue; }
      const x=chartNum(v); if (x==null && v) note('IGNORED_VALUE', `«${v}» ليس عددًا: أُخذت القيمة ١`, it);
      const o={lab:it.slice(0,ci).trim(), v:x??1}; src.set(o, it); n.items.push(o); }
  }
  // «الاسم : القيمة» lines are drawn by pie and spin, and by bar and line when there is no «أسماء :» line
  const bars=n.k==='bar'||n.k==='line', used=n.k==='pie'||n.k==='spin'||(bars && !n.names.length);
  if (bars && !n.names.length && n.items.length){ n.names=n.items.map(x=>x.lab); n.vals=n.items.map(x=>x.v); }
  if (!used) for (const o of n.items) note('IGNORED_LINE', bars ? 'سطر لا يُستعمل مع «أسماء :»: لم يُرسم' : 'سطر لا يُستعمل في هذا المخطط: لم يُرسم', src.get(o));
  if ((n.k==='pie') && !n.items.length && n.names.length) n.items=n.names.map((x,i)=>({lab:x, v:n.vals[i]??1}));
  return n;
}

export { CHKIND, CHRE, chartNum, chartList, chartParse };
