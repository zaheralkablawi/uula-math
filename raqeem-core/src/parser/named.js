// SPDX-License-Identifier: UNLICENSED
// Forms with a fixed name checked before the command table (docs/GRAMMAR.md, «special forms»): the red Q,
// alignment, the blocks with their own body syntax, and names that take a dotted suffix (جدول.عنوان.قيم …).
// Returns undefined when none starts here.
import { chartParse, CHRE } from '../blocks/charts.js';
import { g6Parse, G6RE } from '../blocks/geometry.js';
import { colorOf } from '../colors.js';
import { ParseError } from '../errors.js';
import { BRK, isLetter, toLatinDigits } from '../symbols.js';
import { splitRows } from './rows.js';
import { table } from '../table.js';

const ALIGN = table({'يمين':'right','يسار':'left','وسط':'center','يساوي':'eq','=':'eq'});

const methods = {
  named(){ const s=this.s;
    if (s[this.i]==='Q' && !/[a-zA-Z]/.test(s[this.i+1]||'')){ this.i++; return {t:'qmark'}; } // red Q of the booklet questions
    if (s.startsWith('محاذاة{', this.i)){ this.i+=6; const v=this.raw().trim(); return {t:'align', v:ALIGN[v]||'right'}; } // alignment of this line and the next ones
    if (s.startsWith('مقاس{', this.i)){ this.i+=4; return {t:'csize', v:this.raw().trim()}; } // the size of a table / matrix cell: عرض n ، ارتفاع n (cm), أعمدة متساوية ، صفوف متساوية (draws nothing itself)
    if (s.startsWith('مخطط.سهمي', this.i) && /^مخطط\.سهمي(\.مستطيل)?\{/.test(s.slice(this.i, this.i+20))) return this.arrows();
    if (s.startsWith('فن{', this.i) || s.startsWith('فن.ثلاثي{', this.i)) return this.venn();
    if (s.startsWith('شجرة.احتمالات{', this.i)) return this.ptree();
    if (s.startsWith('تحليل.شجرة{', this.i)) return this.ftree();
    if (s.startsWith('تحليل.رأسي{', this.i) || s.startsWith('تحليل.راسي{', this.i)) return this.factor();
    if (s.startsWith('شبكة', this.i)){ const m=/^شبكة(\.ربع\.(?:أول|اول))?(?=\{)/.exec(s.slice(this.i, this.i+20)); // شبكة{ شبكة ⏎ عدد ≤ س ≤ عدد ⏎ عدد ≤ ص ≤ عدد ⏎ أرقام }; شبكة{٥} still works
      if (m){ const i1=this.i; this.i+=m[0].length; const j=this.i; let body; try { body=this.raw(); } catch(e){ if (!(e instanceof ParseError)) throw e; body=''; } this.i=j; // unclosed: read below, with its error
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
    { const m=G6RE.exec(s.slice(this.i, this.i+14)); if (m && !/[ء-ي.]/.test(s[this.i-1]||'')){ this.i+=m[0].length; return g6Parse(m[1], this.raw(), this.reporter()); } } // gaps 11, 12, 18
    { const m=CHRE.exec(s.slice(this.i, this.i+16)); if (m && !/[ء-ي.]/.test(s[this.i-1]||'')){ this.i+=m[0].length; return chartParse(m[1], this.raw(), this.reporter()); } } // statistics charts (gap group 6)
    return undefined;
  },
};

export default methods;
