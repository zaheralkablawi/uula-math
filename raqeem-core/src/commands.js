// SPDX-License-Identifier: UNLICENSED

const CMD_RENAME = [["شبكةموجبةخالية", "شبكة.موجبة.خالية"], ["شبكةموجبةفارغة", "شبكة.موجبة.فارغة"], ["خطأعدادفارغ", "خط.أعداد.فارغ"], ["توافيقأقواس", "توافيق.أقواس"], ["جدولداخلي", "جدول.داخلي"], ["جدولعنوان", "جدول.عنوان"], ["دائرةملونة", "دائرة.ملونة"], ["شبكةمرقمة", "شبكة.مرقمة"], ["شبكةموجبة", "شبكة.موجبة"], ["شبكةخالية", "شبكة.خالية"], ["جدولقيم", "جدول.قيم"], ["خطأعداد", "خط.أعداد"], ["شطبتحت", "شطب.تحت"]];
const renameCmds = s => typeof s==='string' ? CMD_RENAME.reduce((t,[a,b])=>t.split(a).join(b), s) : s;
const CMDS = [['بخط','lfont'],['مسافة','space'],['حاصرة.فوق','brt'],['حاصرة.تحت','brb'],['حاصرة.يمين','brr'],['حاصرة.يسار','brl'],['حاصرة','brt'],['سهم.يمين.تحت','xarrrb'],['سهم.تحت','xarrb'],['سهم.يمين','xarrr'],['سهم','xarr'],['مستقيم.تحت','lineb'],['متجه.يمين.تحت','vecrb'],['متجه.يمين','vecr'],['متجه.تحت','vecb'],['قوس.تحت','arcb'],['زاوية.تحت','angleb'],['مثلث.تحت','trid'],['ضرب.رأسي','vmul'],['محاور.موجبة.خالية','axespx'],['محاور.موجبة','axesp'],['محاور.خالية','axesx'],['محاور','axes'],['ترتيب','arr'],['فوق','over'],['تسطير','under'],['مربع','box'],['مصفوفة','mat'],['جدولداخلي','tbli'],['جدولعنوان','tblh'],['جدولقيم','tblv'],['جدول','tbl'],['دائرةملونة','circf'],['دائرة','circ'],['شبكةمرقمة','planen'],['شبكةموجبةخالية','planepx'],['شبكةخالية','planex'],['شبكةموجبةفارغة','planep0'],['شبكةموجبة','planep'],['خطأعدادفارغ','nline0'],['خطأعداد','nline'],['شبكة','plane'],['محدد','det'],['نظام','sys'],['قواعد','cases'],['قسمة','ldiv'],['عمودي','vert'],['شطب','strike'],['شطبتحت','strikeb'],['لون','color'],['رمز','mathify'],['نص','plain'],['حجم','size'],['سماكة','wt'],['زاوية','angle'],['نها','lim'],['مجموع','sum'],['تكامل','int'],['توافيقأقواس','binom'],['توافيق','comb'],['تباديل','perm'],['مثلث','triu'],['مستقيم','line'],['قوس','arc'],['متجه','vec'],['جذر','root'],['كسر','frac'],['مطلق','abs'],['خط','bar'],['\\sqrt','root'],['\\frac','frac'],['\\overline','bar'],['\\abs','abs']];
for (const [a,b] of CMD_RENAME){ const t=CMDS.find(x=>x[0]===a)[1]; CMDS.unshift([b,t]); }
CMDS.unshift(['جمع.رأسي','vert'],['جمع.راسي','vert'],['طرح.رأسي','vert'],['طرح.راسي','vert'],['جمع','sum'],['قطعة.مستقيمة','bar'],['شعاع','vec']);
CMDS.push(['ق','comb'],['ل','perm']);

// ---- names: current, legacy, ambiguous (docs/COMPATIBILITY.md) ----
// Every legacy name keeps working forever (Zaher's rule). LEGACY maps it to the current spelling,
// which modernize() writes and validate() suggests.
const LEGACY = Object.freeze({
  ...Object.fromEntries(CMD_RENAME),                 // compact names of the first versions: جدولعنوان → جدول.عنوان
  'مجموع': 'جمع', 'عمودي': 'جمع.رأسي', 'جمع.راسي': 'جمع.رأسي', 'طرح.راسي': 'طرح.رأسي',
  '\\sqrt': 'جذر', '\\frac': 'كسر', '\\overline': 'خط', '\\abs': 'مطلق',
});
// Legacy spellings that are not commands (a whole token in the source → its current form).
const LEGACY_TOKENS = Object.freeze({
  'سس': 'مجموعة{س}', 'شش': 'مجموعة{ش}', 'صص': 'مجموعة{ص}', 'حح': 'مجموعة{ح}', 'عع': 'مجموعة{ع}',
  '□': '▢', 'σ': 'سيجما', 'μ': 'ميو', 'α': 'ألفا', 'ں': 'قيمة.معيارية',
});
// Names whose meaning changed: the drawing is the same, the meaning depends on when it was written.
const AMBIGUOUS = Object.freeze({
  'متجه': 'متجه = متجه (سهم فوق). في المصادر القديمة كان يعني الشعاع؛ الشعاع الآن شعاع{}',
  'خط': 'خط = خط فوق (المتممة، الوسط). في المصادر القديمة كان يعني القطعة المستقيمة؛ القطعة الآن قطعة.مستقيمة{}',
});
// What a drawing means, for names that share one drawing (same node kind).
const ROLE = Object.freeze({
  'قطعة.مستقيمة': 'segment', 'شعاع': 'ray', 'متجه': 'vector', 'خط': 'overline', '\\overline': 'overline',
  'جمع.رأسي': 'addition', 'جمع.راسي': 'addition', 'طرح.رأسي': 'subtraction', 'طرح.راسي': 'subtraction',
});

// The meaning of the ambiguous names in sources written before 2026-12-16 (parse option meaning: 'legacy'),
// and the explicit name that says it today (modernize option meaning: 'legacy').
const LEGACY_ROLE = Object.freeze({ 'متجه': 'ray', 'خط': 'segment' });
const EXPLICIT = Object.freeze({ ray: 'شعاع', segment: 'قطعة.مستقيمة' });

// The command that starts at s[i] (same rule as the parser: first entry of CMDS whose name is followed by { or [),
// or null. Used to record, on every node, the name the writer used.
const commandAt = (s, i) => { for (const [k] of CMDS) if (s.startsWith(k, i) && (s[i+k.length]==='{' || s[i+k.length]==='[')) return k; return null; };

export { CMD_RENAME, renameCmds, CMDS, commandAt, LEGACY, LEGACY_TOKENS, AMBIGUOUS, ROLE, LEGACY_ROLE, EXPLICIT };
