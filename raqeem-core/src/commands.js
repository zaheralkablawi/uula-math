// SPDX-License-Identifier: UNLICENSED
import { table } from './table.js';

const CMD_RENAME = [["شبكةموجبةخالية", "شبكة.موجبة.خالية"], ["شبكةموجبةفارغة", "شبكة.موجبة.فارغة"], ["خطأعدادفارغ", "خط.أعداد.فارغ"], ["توافيقأقواس", "توافيق.أقواس"], ["جدولداخلي", "جدول.داخلي"], ["جدولعنوان", "جدول.عنوان"], ["دائرةملونة", "دائرة.ملونة"], ["شبكةمرقمة", "شبكة.مرقمة"], ["شبكةموجبة", "شبكة.موجبة"], ["شبكةخالية", "شبكة.خالية"], ["جدولقيم", "جدول.قيم"], ["خطأعداد", "خط.أعداد"], ["شطبتحت", "شطب.تحت"]];
const CMDS = [['بخط','lfont'],['مسافة','space'],['حاصرة.فوق','brt'],['حاصرة.تحت','brb'],['حاصرة.يمين','brr'],['حاصرة.يسار','brl'],['حاصرة','brt'],['سهم.يمين.تحت','xarrrb'],['سهم.تحت','xarrb'],['سهم.يمين','xarrr'],['سهم','xarr'],['مستقيم.تحت','lineb'],['متجه.يمين.تحت','vecrb'],['متجه.يمين','vecr'],['متجه.تحت','vecb'],['قوس.تحت','arcb'],['زاوية.تحت','angleb'],['مثلث.تحت','trid'],['ضرب.رأسي','vmul'],['محاور.موجبة.خالية','axespx'],['محاور.موجبة','axesp'],['محاور.خالية','axesx'],['محاور','axes'],['ترتيب','arr'],['فوق','over'],['تسطير','under'],['مربع','box'],['مصفوفة','mat'],['جدولداخلي','tbli'],['جدولعنوان','tblh'],['جدولقيم','tblv'],['جدول','tbl'],['دائرةملونة','circf'],['دائرة','circ'],['شبكةمرقمة','planen'],['شبكةموجبةخالية','planepx'],['شبكةخالية','planex'],['شبكةموجبةفارغة','planep0'],['شبكةموجبة','planep'],['خطأعدادفارغ','nline0'],['خطأعداد','nline'],['شبكة','plane'],['محدد','det'],['نظام','sys'],['قواعد','cases'],['قسمة','ldiv'],['عمودي','vert'],['شطب','strike'],['شطبتحت','strikeb'],['لون','color'],['رمز','mathify'],['نص','plain'],['حجم','size'],['سماكة','wt'],['زاوية','angle'],['نها','lim'],['مجموع','sum'],['تكامل','int'],['توافيقأقواس','binom'],['توافيق','comb'],['تباديل','perm'],['مثلث','triu'],['مستقيم','line'],['قوس','arc'],['متجه','vec'],['جذر','root'],['كسر','frac'],['مطلق','abs'],['خط','bar'],['\\sqrt','root'],['\\frac','frac'],['\\overline','bar'],['\\abs','abs']];
for (const [a,b] of CMD_RENAME){ const t=CMDS.find(x=>x[0]===a)[1]; CMDS.unshift([b,t]); }
CMDS.unshift(['جمع.رأسي','vert'],['جمع.راسي','vert'],['طرح.رأسي','vert'],['طرح.راسي','vert'],['جمع','sum'],['قطعة.مستقيمة','bar'],['شعاع','vec']);
CMDS.push(['ق','comb'],['ل','perm']);

// ---- names: current, legacy, ambiguous (docs/COMPATIBILITY.md) ----
// Every legacy name keeps working forever (Zaher's rule). LEGACY maps it to the current spelling,
// which modernize() writes and validate() suggests.
const LEGACY = table({
  ...Object.fromEntries(CMD_RENAME),                 // compact names of the first versions: جدولعنوان → جدول.عنوان
  'مجموع': 'جمع', 'عمودي': 'جمع.رأسي', 'جمع.راسي': 'جمع.رأسي', 'طرح.راسي': 'طرح.رأسي',
  '\\sqrt': 'جذر', '\\frac': 'كسر', '\\overline': 'خط', '\\abs': 'مطلق',
});
// Legacy spellings that are not commands (a whole token in the source → its current form).
const LEGACY_TOKENS = table({
  'سس': 'مجموعة{س}', 'شش': 'مجموعة{ش}', 'صص': 'مجموعة{ص}', 'حح': 'مجموعة{ح}', 'عع': 'مجموعة{ع}',
  '□': '▢', 'σ': 'سيجما', 'μ': 'ميو', 'α': 'ألفا', 'ں': 'قيمة.معيارية',
});
// Names whose meaning changed: the drawing is the same, the meaning depends on when it was written.
const VEC_VARIANT = 'سهم المتجه في جهة أخرى أو تحته. في المصادر القديمة كان على نقطتين يعني الشعاع، ولا اسم صريح للشعاع بهذا الشكل';
const AMBIGUOUS = table({
  'متجه': 'متجه = متجه (سهم فوق). في المصادر القديمة كان على نقطتين يعني الشعاع؛ الشعاع الآن شعاع{}',
  'متجه.يمين': VEC_VARIANT, 'متجه.تحت': VEC_VARIANT, 'متجه.يمين.تحت': VEC_VARIANT,
  'خط': 'خط = خط فوق (المتممة، الوسط). في المصادر القديمة كان على نقطتين يعني القطعة المستقيمة؛ القطعة الآن قطعة.مستقيمة{}',
});
// What a drawing means, for names that share one drawing (same node kind).
const ROLE = table({
  'قطعة.مستقيمة': 'segment', 'شعاع': 'ray', 'متجه': 'vector', 'متجه.يمين': 'vector', 'متجه.تحت': 'vector', 'متجه.يمين.تحت': 'vector',
  'خط': 'overline', '\\overline': 'overline',
  'جمع.رأسي': 'addition', 'جمع.راسي': 'addition', 'طرح.رأسي': 'subtraction', 'طرح.راسي': 'subtraction',
});

// Sources written before 2026-12-16 (parse option meaning: 'legacy') used خط and متجه for two things: on two
// points (خط{أ ب}, متجه{أ ب}) they were the segment and the ray; on anything else (خط{س} the mean, خط{مجموعة{س}}
// the complement, متجه{ع}) they meant what they mean now. LEGACY_ROLE is the meaning on two points, and
// EXPLICIT the name that says it today (none for the متجه variants: modernize leaves them with a note).
const LEGACY_ROLE = table({ 'متجه': 'ray', 'متجه.يمين': 'ray', 'متجه.تحت': 'ray', 'متجه.يمين.تحت': 'ray', 'خط': 'segment' });
const EXPLICIT = table({ 'متجه': 'شعاع', 'خط': 'قطعة.مستقيمة' });
// a point name: one Arabic letter (with its tatweel, as in جـ هـ), or one with a prime (أ')
const isPoint = n => (n.t === 'txt' && /^[\u0621-\u064A]ـ?$/.test(n.s)) || (n.t === 'prime' && n.base?.length === 1 && isPoint(n.base[0]));
const onTwoPoints = n => { const c = (n.c || []).filter(x => x.t !== 'space'); return c.length === 2 && c.every(isPoint); };
/** The meaning of node n in a source written before 2026-12-16, when it differs from today's; else null. */
const legacyRoleOf = n => (Object.hasOwn(LEGACY_ROLE, n.cmd ?? '') && onTwoPoints(n) ? LEGACY_ROLE[n.cmd] : null);

// The command that starts at s[i] (same rule as the parser: first entry of CMDS whose name is followed by { or [),
// or null. Used to record, on every node, the name the writer used.
const commandAt = (s, i) => { for (const [k] of CMDS) if (s.startsWith(k, i) && (s[i+k.length]==='{' || s[i+k.length]==='[')) return k; return null; };

// عمودي{…} (old name of both vertical operations): جمع.رأسي when every signed row has +, طرح.رأسي when every one
// has − (or -), otherwise null (mixed or no sign: the name stays and a note says why).
function verticalName(rows) {
  const signs = new Set(String(rows || '').split(/[;؛\n]/).map(r => r.trim()).filter(r => /^[+−-]/.test(r)).map(r => r[0] === '+' ? '+' : '−'));
  return signs.size !== 1 ? null : signs.has('+') ? 'جمع.رأسي' : 'طرح.رأسي';
}

/** The meaning of node n by the name it was written with (ROLE), or null. عمودي (old name of both vertical
 *  operations) means addition or subtraction by the signs of its rows, like its modern names (0.4.1: it had no
 *  role, so modernize, which writes جمع.رأسي, seemed to add meaning). */
const roleOf = n => { if (n.cmd === 'عمودي') { const to = verticalName(n.rows); return to ? ROLE[to] : null; } return Object.hasOwn(ROLE, n.cmd ?? '') ? ROLE[n.cmd] : null; };

export { verticalName, roleOf, CMD_RENAME, CMDS, commandAt, LEGACY, LEGACY_TOKENS, AMBIGUOUS, ROLE, LEGACY_ROLE, EXPLICIT, legacyRoleOf };
