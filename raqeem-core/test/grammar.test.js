// docs/GRAMMAR.md, rule by rule: every production and every note there has an example here.
// If the parser changes what a rule says, this file fails and the grammar must be updated with it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse, semantic, sameMath, tryParse, CODES } from '../src/index.js';

const one = src => semantic(parse(src))[0];
const same = (a, b) => assert.ok(sameMath(parse(a), parse(b)), `${a}  ≡  ${b}`);
const code = src => { const r = tryParse(src); return r.ok ? 'ok' : r.error.code; };

test('§1 lexical: ASCII digraphs, minus, times, Persian digits, LRM/RLM', () => {
  same('أ <= ب', 'أ ≤ ب'); same('أ >= ب', 'أ ≥ ب'); same('أ != ب', 'أ ≠ ب'); same('+-٢', '±٢');
  same('٢-١', '٢−١'); same('٢*٣', '٢×٣'); same('۱۲', '١٢'); same('...', '…');
  assert.deepEqual(one('أ‏ب').map(n => n.t), ['txt', 'space', 'txt']);
});

test('§1 lines: a newline inside { } is a row separator, inside a text wrapper it stays a line', () => {
  same('جدول{١ & ٢\n٣ & ٤}', 'جدول{١ & ٢ ; ٣ & ٤}');
  assert.equal(parse('نص{أ\nب}').length, 2);
});

test('§2 script: ^ and _ take the item before; no item → empty base', () => {
  assert.deepEqual(one('^٢')[0].base, [{ t: 'row', c: [] }]);
  const s = one('س_١^٢')[0]; assert.ok(s.sub && s.sup);
  assert.equal(one('س^{٢}^{٣}')[0].base[0].t, 'scr'); // two ^ nest
});

test('§2 argument: spaces skipped, group, signed number, single atom', () => {
  same('س^ ٢', 'س^٢'); same('س^−١', 'س^{−١}'); same('س^٢٣', 'س^{٢٣}');
  assert.equal(one('س^−')[0].sup[0].s, '−'); // − followed by nothing readable is a single atom
});

test('§2 prime and parallel', () => {
  assert.equal(one("س''")[0].n, 2); assert.equal(one('س’')[0].t, 'prime');
  assert.equal(one('أ//ب')[1].s, '∥');
});

test('§2 quick fraction: numerator is the item before (rule Q); denominator one atom without scripts', () => {
  same('٢ / ٣', '٢/٣');
  { const f = one('١/س^٢')[0]; assert.equal(f.t, 'scr'); assert.equal(f.base[0].t, 'frac'); } // (١/س)^٢
  assert.equal(one('١/{س^٢}')[0].d[0].c[0].t, 'scr'); // a group as denominator keeps the script inside
  same('٢س/٣', 'كسر{٢س}{٣}'); same('٣س^٢/٤', 'كسر{٣س^٢}{٤}');
  same('٢ س/٣', '٢ كسر{س}{٣}'); same('(س+١)/٢', 'كسر{س+١}{٢}'); same('١/٢/٣', 'كسر{كسر{١}{٢}}{٣}');
  assert.equal(code('/٣'), CODES.QUICK_FRACTION); assert.equal(code('٣/'), CODES.QUICK_FRACTION);
});

test('§2 check: ؟ after a relation only', () => {
  same('٣ ≥؟ ٢', '٣ تحقق{≥} ٢');
  assert.notEqual(one('س؟')[0].t, 'qover');
});

test('§2 braces: } alone is an error; ) and ] alone are symbols', () => {
  assert.equal(code('}'), CODES.UNEXPECTED_BRACE);
  assert.deepEqual(one('س)').map(n => n.s), ['س', ')']);
  assert.deepEqual(one('س]').map(n => n.s), ['س', ']']);
});

test('§3 atom order: named forms, then commands, then tokens', () => {
  assert.equal(one('Q س')[0].t, 'qmark'); assert.equal(one('Qx')[0].k, 'word'); assert.equal(one('')[0].t, 'qmark');
  assert.deepEqual(one('محاذاة{وسط}س')[0], { t: 'align', v: 'center' });
  assert.equal(one('محاذاة{أي}')[0].v, 'right');
  assert.deepEqual(one('مقاس{عرض ٢ ، صفوف متساوية}س')[0], { t: 'csize', v: 'عرض ٢ ، صفوف متساوية' });
  const fb = one('تحليل.رأسي{٨ | ٢ ; ٤ | ٢ ; ٢ | ٢ ; ١ ; أقواس}')[0];
  assert.equal(fb.t, 'factor'); assert.equal(fb.brace, 'on'); assert.equal(fb.rows.length, 4);
  assert.equal(one('تحليل.رأسي{٤ | ٢ ; ٢ | ٢ ; ١ ; أقواس أس}')[0].brace, 'pow');
  assert.equal(one('تحليل.رأسي{٤ | ٢ ; ٢ | ٢ ; ١ ; أقواس ٢}')[0].bn, 2);
  assert.equal(one('تحليل.رأسي{٤ | ٢ ; ٢ | ٢ ; ١}')[0].brace, undefined);
  assert.equal(one('مجموعة{س}')[0].k, 'set'); // named form, before the command table
});

test('§3 brackets: unclosed ( and [ are drawn as symbols; unclosed { is an error; | needs a partner', () => {
  assert.equal(one('(س+١')[0].c[0].s, '(');
  assert.equal(one('[س')[0].c[0].s, '[');
  assert.equal(code('{س'), CODES.UNCLOSED_BRACE);
  assert.equal(one('|س|')[0].o, '|'); assert.equal(one('|س')[0].s, '|');
  assert.equal(one('{٤}↑{٢}')[0].t, 'strike'); assert.equal(one('{٤}↓{٢}')[0].below, true);
});

test('§3 drawn braces, tally characters, math letters, hint words', () => {
  assert.deepEqual(one('\\{١\\}').map(n => n.s), ['}', '١', '{']); // mirrored for Arabic
  assert.deepEqual(one('𝍸𝍷')[0], { t: 'tally', n: 6 });
  assert.equal(one('\u{1EE01}')[0].k, 'word');
  assert.equal(one('اكتب.هنا')[0].s, 'اكتب.هنا');
});

test('§3 numbers: separators between digits only; repeating decimal needs a separator', () => {
  for (const s of ['٢٫٥', '٢،٥', '٢,٥', '2.5']) assert.equal(one(s)[0].s, '٢٫٥', s);
  assert.equal(one('٢، ٥').length, 4); // a comma before a space separates values
  assert.deepEqual(one('٠٫خط{٣}')[0], { t: 'repdec', a: '٠٫', b: '٣' });
  assert.equal(one('٠٫ خط{ ٣ }')[0].t, 'repdec');
  assert.equal(one('٠ خط{٣}')[2].t, 'bar'); // no separator: a number, then an overline
});

test('§3 words: named symbol, doubled set letter, function, single letter, glued function, word', () => {
  assert.equal(one('سيجما')[0].s, 'σ');
  assert.deepEqual(one('سس')[0], { t: 'txt', s: 'س', k: 'set' });
  assert.equal(one('جتا')[0].k, 'fn');
  assert.equal(one('س')[0].k, 'var'); assert.equal(one('جـ')[0].k, 'var');
  assert.deepEqual(one('جاس')[0].c.map(n => n.k), ['fn', 'var']);
  assert.equal(one('أبجد')[0].k, 'word'); assert.equal(one('abc')[0].k, 'word');
  assert.equal(one('ص̂')[0].t, 'hat');
});

test('§3 operators: binary, relations, comma, any other symbol', () => {
  for (const c of '+−×÷±∓·') assert.equal(one(c)[0].k, 'bin', c);
  for (const c of ['=', '≠', '∈', '∋', '⊄', '⊉', '∩', '∪', ':', '←', '⟺', '∴', '∼', '∥', '⫽']) assert.equal(one(c)[0].k, 'rel', c);
  assert.equal(one('،')[0].k, 'comma'); assert.equal(one('@')[0].k, 'sym');
});

test('§4 commands: name followed directly by { or [; a space makes it a word', () => {
  assert.equal(one('كسر{١}{٢}')[0].t, 'frac'); assert.equal(one('كسر{١} {٢}')[0].t, 'frac'); // spaces between the two groups of كسر
  assert.equal(one('كسر {١}{٢}')[0].k, 'word');
  assert.equal(one('جذر[٣]{٨}')[0].t, 'root');
  assert.equal(one('خط{أ}')[0].t, 'bar'); assert.equal(one('خط.أعداد{٥}')[0].t, 'nline');
});

test('§4 ل and ق: two glued groups; one group is an error that says so; a space makes ل a letter', () => {
  assert.equal(one('ل{٥}{٢}')[0].t, 'npr');
  const r = tryParse('ل{١، ٢}'); assert.equal(r.error.code, CODES.EXPECTED_GROUP); assert.match(r.error.message, /قوسين/); assert.equal(r.error.offset, 0);
  assert.equal(code('ق{٥} {٢}'), CODES.EXPECTED_GROUP);
  assert.deepEqual(one('ل {١، ٢}').map(n => n.t), ['txt', 'space', 'paren']);
  assert.equal(one('ل(أ)')[0].s, 'ل');
});

test('§5 block bodies: lines by ; ؛ or newline, «key : values», options as keywords', () => {
  same('فن{س : ١، ٢ ; ص : ٢، ٣}', 'فن{س : ١، ٢\nص : ٢، ٣}');
  same('فن{س : ١ ؛ ص : ٢}', 'فن{س : ١ ; ص : ٢}');
  assert.equal(one('خط.أعداد{−٣ < س < ٤ ; أرقام}')[0].num, true);
});
