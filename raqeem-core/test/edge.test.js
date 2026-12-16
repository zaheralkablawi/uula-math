// Edge cases and the limits found while building 0.1.0 and 0.2.0 (docs/ARCHITECTURE.md, «القيود»).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse, tryParse, validate, modernize, commands, semantic, sameMath, walk, RaqeemError, CODES, SYNTAX_CODES } from '../src/index.js';
import { toEngine } from '../src/adapters/engine.js';

const one = src => semantic(parse(src))[0];
const err = src => { const r = tryParse(src); assert.equal(r.ok, false, src); return r.error; };

// ---- every error code is reachable, with a position inside the source ----
const ERRORS = [
  [CODES.EXPECTED_GROUP, 'كسر{١}٢', 6], [CODES.EXPECTED_GROUP, 'ل{١}', 0],
  [CODES.UNCLOSED_BRACE, 'جذر{٢', 3], [CODES.UNCLOSED_BRACE, '{', 0],
  [CODES.UNEXPECTED_BRACE, 'س}', 1],
  [CODES.UNCLOSED_BRACKET, 'جذر[٣', 5],
  [CODES.MISSING_SCRIPT, 'س^', 2],
  [CODES.QUICK_FRACTION, '٣/', 2],
  [CODES.GRAPH_EXPRESSION, 'تمثيل.بياني{ص = ؟؟}', 12],
  [CODES.UNKNOWN_SET, 'فن{س : ١ ; ظلل : ع}', null],
  [CODES.BLOCK_CONTENT, 'فن{}', 2], [CODES.BLOCK_CONTENT, 'مخطط.سهمي{}', 9], [CODES.BLOCK_CONTENT, 'شجرة.احتمالات{}', 13],
  [CODES.BLOCK_CONTENT, 'تحليل.شجرة{}', 10], [CODES.BLOCK_CONTENT, 'ضرب.تبادلي{}', 10], // 0.3.0: at the block's {
];
test('errors: every syntax code is reachable, is a RaqeemError with syntax=true and an offset in range', () => {
  const seen = new Set();
  for (const [code, src, offset] of ERRORS) {
    const e = err(src);
    assert.ok(e instanceof RaqeemError); assert.equal(e.code, code, src); assert.equal(e.syntax, true);
    if (offset !== null) assert.equal(e.offset, offset, src);
    assert.ok(e.offset === null || (e.offset >= 0 && e.offset <= src.length), src);
    assert.ok(e.line >= 1 || e.offset === null);
    seen.add(code);
  }
  assert.deepEqual([...seen].sort(), SYNTAX_CODES.filter(c => c !== CODES.SYNTAX).sort()); // E_SYNTAX is reserved
});
test('errors: limits and input type are not syntax errors', () => {
  for (const [src, opt, code] of [[42, {}, CODES.INPUT_TYPE], ['س', { meaning: 'old' }, CODES.INPUT_TYPE],
    ['س'.repeat(11), { maxLength: 10 }, CODES.LIMIT_LENGTH], ['{'.repeat(5) + '}'.repeat(5), { maxDepth: 4 }, CODES.LIMIT_DEPTH]]) {
    const e = assert.throws(() => parse(src, opt), RaqeemError) ?? (() => { try { parse(src, opt); } catch (x) { return x; } })();
    assert.equal(e.code, code); assert.equal(e.syntax, false);
  }
});
test('errors: a second line reports its own line and column', () => {
  const e = err('س + ١\nص^'); assert.equal(e.line, 2); assert.equal(e.column, 3); assert.equal(e.code, CODES.MISSING_SCRIPT);
});
test('errors: toJSON is stable and has no stack', () => {
  assert.deepEqual(Object.keys(err('{').toJSON()), ['code', 'message', 'offset', 'line', 'column']);
});

// ---- 0.2.0 fixes ----
test('venn: مجموعة{ش} is the universal set (rectangle), not a circle; shading names work', () => {
  const v = one('فن{\nمجموعة{ش} : ١، ٢، ٣، ٤\nمجموعة{س} : ١، ٢\nمجموعة{ص} : ٢، ٣\nظلل : مجموعة{س} ∩ مجموعة{ص}\n}')[0];
  assert.equal(v.n, 2); assert.deepEqual(v.U, [{ t: 'txt', s: 'ش', k: 'set' }]);
  assert.deepEqual(v.sets.map(s => s[0].s), ['س', 'ص']); assert.deepEqual(v.shade[0].keys, ['01']);
  assert.deepEqual(v.out.map(e => e[0].s), ['٤']);
});
test('venn: every spelling of a set name means the same diagram (old doubled شش included)', () => {
  const forms = ['فن{ش : ١، ٢ ; س : ١}', 'فن{شش : ١، ٢ ; سس : ١}', 'فن{مجموعة{ش} : ١، ٢ ; مجموعة{س} : ١}', 'فن{مجموعة{ ش } : ١، ٢ ; مجموعة{س} : ١}'];
  for (const f of forms.slice(1)) assert.ok(sameMath(parse(forms[0]), parse(f)), f);
  for (const f of forms) assert.equal(one(f)[0].n, 1, f);
});
test('venn: four names with ش drop none of the three sets (de87e05 dropped the third)', () => {
  const v = one('فن{مجموعة{ش} : ١ ; مجموعة{س} : ٢ ; مجموعة{ص} : ٣ ; مجموعة{ع} : ٤}')[0];
  assert.equal(v.n, 3); assert.ok(v.U);
});
test('venn: a set letter with no short name (ن) stays a tailed set name', () => {
  const v = one('فن{مجموعة{ن} : ١ ; مجموعة{ل} : ٢}')[0]; assert.deepEqual(v.sets.map(s => s[0].k), ['set', 'set']);
});
test('arrows: مجموعة{X} names read like the bare letters', () => {
  const a = one('مخطط.سهمي{مجموعة{س} : ١، ٢ ; مجموعة{ص} : ٣ ; العلاقة : (١، ٣)}')[0];
  assert.equal(a.t, 'arrows2'); assert.equal(a.A.name[0].k, 'set'); assert.deepEqual(a.rel, [[0, 0]]);
});
test('positions inside نص{…$…$…} are offsets in the whole source', () => {
  const src = '١ + نص{الحل $س^{٢}$ و $ص$ هنا}';
  const offs = []; walk(parse(src), n => { if (n.t === 'txt' && n.k === 'var') offs.push([n.s, n.o0, n.o1]); });
  const at = c => src.lastIndexOf(c); // ص also occurs in the word نص
  assert.deepEqual(offs, [['س', at('س'), at('س') + 1], ['ص', at('ص'), at('ص') + 1]]);
});
test('positions inside نص{} with an added $ (جـ, مسافة{}) and with - kept as typed', () => {
  const src = 'نص{النقطة جـ و $أ-ب$}';
  const got = []; walk(parse(src), n => { if (n.t === 'txt' && (n.k === 'var' || n.k === 'bin')) got.push(src.slice(n.o0, n.o1)); });
  assert.deepEqual(got, ['جـ', 'أ', '-', 'ب']);
});
test('positions: empty group (.pos) inside نص{$…$} is shifted too', () => {
  const src = 'س نص{أ $كسر{}{١}$}'; let pos;
  walk(parse(src), n => { if (n.t === 'frac') pos = n.n.pos; });
  assert.equal(src[pos - 1], '{'); assert.equal(src[pos], '}');
});
test('CRLF line ends: the CR is not drawn and offsets stay those of the source', () => {
  const a = parse('س\r\nص'); assert.ok(sameMath(a, parse('س\nص'))); assert.equal(a[1][0].o0, 3);
  assert.ok(sameMath(parse('جدول{١\r\n٢}'), parse('جدول{١\n٢}')));
});

// ---- conflicts of old and new names ----
test('roles: the written name says what the drawing means; meaning:"legacy" reads old sources', () => {
  const role = (s, o) => parse(s, o)[0][0].role;
  assert.equal(role('خط{أ ب}'), 'overline'); assert.equal(role('خط{أ ب}', { meaning: 'legacy' }), 'segment');
  assert.equal(role('متجه{أ ب}'), 'vector'); assert.equal(role('متجه{أ ب}', { meaning: 'legacy' }), 'ray');
  assert.equal(role('قطعة.مستقيمة{أ ب}', { meaning: 'legacy' }), 'segment'); assert.equal(role('شعاع{أ ب}'), 'ray');
  // same drawing, different meaning: sameMath compares role (0.4.1; it ignored it)
  assert.ok(!sameMath(parse('خط{أ ب}'), parse('قطعة.مستقيمة{أ ب}')));
  assert.ok(!sameMath(parse('خط{أ ب}'), parse('خط{أ ب}', { meaning: 'legacy' })));
  assert.ok(sameMath(parse('خط{أ ب}', { meaning: 'legacy' }), parse('قطعة.مستقيمة{أ ب}')));
  assert.equal(parse('عمودي{١٢ ; −٣}')[0][0].role, 'subtraction'); assert.equal(parse('عمودي{١ ; ٢}')[0][0].role, undefined);
  assert.equal(toEngine(parse('شعاع{أ ب}'))[0][0].role, undefined); // the renderer never sees it
});
test('meaning 0.3.0: in old sources خط and متجه were the segment and the ray only on two points', () => {
  const role = (s, o) => parse(s, o)[0][0].role, L = { meaning: 'legacy' };
  assert.equal(role('خط{س}', L), 'overline'); // the mean
  assert.equal(role('خط{مجموعة{س} ∩ مجموعة{ص}}', L), 'overline'); // the complement
  assert.equal(role('خط{جـ هـ}', L), 'segment'); assert.equal(role("خط{أ'ب'}", L), 'segment');
  assert.equal(role('خط{أ ب جـ}', L), 'overline'); assert.equal(role('متجه{ع}', L), 'vector');
  for (const v of ['متجه.يمين', 'متجه.تحت', 'متجه.يمين.تحت']) {
    assert.equal(role(`${v}{أ ب}`), 'vector'); assert.equal(role(`${v}{أ ب}`, L), 'ray');
  }
  assert.equal(modernize('خط{س} + خط{أ ب}', L).source, 'خط{س} + قطعة.مستقيمة{أ ب}'); // 0.2.0 wrote قطعة.مستقيمة{س}
  const m = modernize('متجه.يمين{أ ب}', L); assert.equal(m.source, 'متجه.يمين{أ ب}'); assert.equal(m.notes.length, 1);
  assert.equal(validate('خط{س}', L).diagnostics.length, 0);
  assert.equal(validate('متجه.تحت{أ ب}', L).diagnostics[0].suggestion, undefined);
});
test('validate: ambiguous names are notes now, explicit suggestions for legacy sources', () => {
  const now = validate('خط{أ ب}').diagnostics; assert.equal(now[0].code, CODES.AMBIGUOUS_NAME);
  const old = validate('خط{أ ب} + متجه{أ ب}', { meaning: 'legacy' }).diagnostics;
  assert.deepEqual(old.map(d => d.suggestion), ['قطعة.مستقيمة', 'شعاع']);
});
test('modernize: ambiguous names change only when the caller says the source is old', () => {
  assert.equal(modernize('خط{أ ب} + خط.أعداد{٥} + ٠٫خط{٣}').source, 'خط{أ ب} + خط.أعداد{٥} + ٠٫خط{٣}');
  assert.equal(modernize('خط{أ ب} + خط.أعداد{٥} + ٠٫خط{٣}', { meaning: 'legacy' }).source, 'قطعة.مستقيمة{أ ب} + خط.أعداد{٥} + ٠٫خط{٣}');
});
test('modernize: عمودي becomes جمع.رأسي or طرح.رأسي by the signs of its rows, or stays with a note', () => {
  assert.equal(modernize('عمودي{١٢ ; +٣ ; =١٥}').source, 'جمع.رأسي{١٢ ; +٣ ; =١٥}');
  assert.equal(modernize('عمودي{١٢\n−٣\n=٩}').source, 'طرح.رأسي{١٢\n−٣\n=٩}');
  const m = modernize('عمودي{١ ; ٢}'); assert.equal(m.source, 'عمودي{١ ; ٢}'); assert.equal(m.notes.length, 1);
  assert.equal(modernize('عمودي{١ ; +٢ ; −٣}').notes.length, 1);
  assert.equal(validate('عمودي{٥ ; −٢}').diagnostics[0].suggestion, 'طرح.رأسي');
});
test('validate: a command name cut from its brace by a space is a warning; ل {…} is not', () => {
  assert.equal(validate('كسر {١}{٢}').diagnostics[0].code, CODES.SPACED_COMMAND);
  assert.equal(validate('ل {١، ٢}').diagnostics.length, 0);
  assert.equal(validate('نص{كسر {١}}').diagnostics.length, 0);
});
test('commands(): roles of ambiguous names in both readings', () => {
  const c = Object.fromEntries(commands().map(x => [x.name, x]));
  assert.equal(c['خط'].role, 'overline'); assert.equal(c['خط'].legacyRole, 'segment'); assert.equal(c['خط'].ambiguous, true);
  assert.equal(c['شعاع'].legacyRole, undefined);
});

// ---- inputs at the edges ----
test('empty and blank sources', () => {
  assert.deepEqual(parse(''), [[]]); assert.deepEqual(parse('\n'), [[], []]);
  assert.deepEqual(one('   ').map(n => n.t), ['space']);
});
test('characters outside the BMP and lone surrogates never throw', () => {
  for (const s of ['😀', '\uD800', '\uDC00س', 'س\u0000ص', '\u{1D400}']) assert.ok(tryParse(s).ok, JSON.stringify(s));
});
test('deep nesting: within maxDepth parses, beyond it is E_LIMIT_DEPTH (never a stack overflow)', () => {
  const nest = n => 'جذر{'.repeat(n) + 'س' + '}'.repeat(n);
  assert.ok(tryParse(nest(100)).ok);
  assert.equal(tryParse(nest(101)).error.code, CODES.LIMIT_DEPTH);
  assert.equal(tryParse('('.repeat(150) + 'س' + ')'.repeat(150)).error.code, CODES.LIMIT_DEPTH);
});
test('long input: 95 000 characters parse in linear time (no quadratic path)', () => {
  // Wall-clock budgets alone are flaky on shared CI runners under coverage instrumentation
  // (the same parse took 0.3 s locally and 0.9–1.2 s there). What matters is the growth:
  // four times the input must cost about four times the time, not sixteen. The best of
  // three runs is taken to drop scheduler noise; the absolute bound only catches hangs.
  const src = n => '٢س + ٣ = كسر{١}{٢} '.repeat(n); // 19 characters a unit
  const best = s => Math.min(...[0, 1, 2].map(() => { const t0 = performance.now(); parse(s); return performance.now() - t0; }));
  const small = best(src(1250)), big = best(src(5000)); // 23 750 and 95 000 characters
  assert.ok(big < 10 * Math.max(small, 5), `95k took ${big.toFixed(0)} ms, 24k took ${small.toFixed(0)} ms`);
  assert.ok(big < 5000, `95k took ${big.toFixed(0)} ms`);
});
test('escaped braces do not count as nesting or groups', () => {
  assert.ok(tryParse('\\{'.repeat(200)).ok);
});
test('parse is pure: the same source gives equal trees, and the input string is untouched', () => {
  const s = 'فن{س : ١ ; ص : ٢}'; assert.deepEqual(parse(s), parse(s));
});
