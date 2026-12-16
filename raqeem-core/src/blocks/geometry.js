// SPDX-License-Identifier: UNLICENSED
import { toLatinDigits } from '../symbols.js';
import { CODES } from '../errors.js';

const G6RE=/^(ضرب\.تبادلي|قائمة\.مرتبة|بطاقات\.جبر)(?=\{)/;
function g6Poly(str){ // ٢س^٢ − ٣س + ١ → {v:'س', x2, x, c}
  let s=toLatinDigits(String(str||'')).replace(/[−–]/g,'-').replace(/\s+/g,'').replace(/\^\{?2\}?|²/g,'²').replace(/[()]/g,'');
  const v=(/[ء-يa-z]/i.exec(s)||['س'])[0], o={v, x2:0, x:0, c:0};
  for (const m of s.match(/[+-]?[^+-]+/g)||[]){ const sg=m[0]==='-'?-1:1, b=m.replace(/^[+-]/,''), k=parseFloat(b), co=isNaN(k)?1:k;
    if (b.includes('²')) o.x2+=sg*co; else if (b.includes(v)) o.x+=sg*co; else if (!isNaN(k)) o.c+=sg*k; }
  return o; }
const SILENT = { err: m => { throw new Error(m); }, note: () => {} };
// report: {err(message), note(code, message, piece)} from the parser (piece = the text the note is about)
function g6Parse(name, body, report = SILENT){ const err = report.err;
  if (name==='ضرب.تبادلي'){ // ضرب.تبادلي{(٢س + ٣)(س + ١) ; ٣س ; ٢س}: arrows over the inner terms and under the outer ones, with their products
    const L=body.split(/[;؛\n]/).map(x=>x.trim()).filter(Boolean), m=/\(([^()]*)\)\s*\(([^()]*)\)/.exec(L[0]||'');
    if (!m) err('اكتب القوسين: (٢س + ٣)(س + ١)');
    const cut=t=>{ const k=t.slice(1).search(/[+−\-–]/); if (k<0) return [t.trim(),'','']; return [t.slice(0,k+1).trim(), t[k+1], t.slice(k+2).trim()]; };
    return {t:'xmul', g1:cut(m[1]), g2:cut(m[2]), mid:L[1]||'', out:L[2]||''}; }
  if (name==='قائمة.مرتبة'){ // first line the values, then «position : name» lines: circled with the name under (٣٫٥ = between two values)
    const L=body.split(/[;؛\n]/).map(x=>x.trim()).filter(Boolean); const vals=(L[0]||'').split(/[،,]/).map(x=>x.trim()).filter(Boolean), marks=[];
    for (const ln of L.slice(1)){ const ci=ln.search(/[:：]/); if (ci<0){ report.note(CODES.IGNORED_LINE, 'سطر العلامة يكون «الموضع : الاسم»: لم يُرسم', ln); continue; } const p=parseFloat(toLatinDigits(ln.slice(0,ci)).replace(/٫/g,'.').trim()); if (!(p>0)) report.note(CODES.IGNORED_VALUE, `«${ln.slice(0,ci).trim()}» ليس موضعًا (عددًا موجبًا): لم يُرسم`, ln); if (p>0) marks.push({p, nm:ln.slice(ci+1).trim()}); }
    return {t:'olist', vals, marks}; }
  // بطاقات.جبر{س^٢ + ٤س + ٣} = loose tiles; بطاقات.جبر{س + ٣ ; س + ١} = the product board (top factor ; side factor)
  const L=body.split(/[;؛\n]/).map(x=>x.trim()).filter(Boolean);
  if (L.length>=2) return {t:'tiles', top:g6Poly(L[0]), side:g6Poly(L[1]), tl:L[0], sl:L[1]};
  return {t:'tiles', loose:g6Poly(L[0]||'')};
}

export { G6RE, g6Poly, g6Parse };
