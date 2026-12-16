import { test } from 'node:test';
import fs, { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { parse, tryParse, validate, modernize, commands, semantic, sameMath, RaqeemError, CODES, VERSION } from '../src/index.js';
import { toEngine } from '../src/adapters/engine.js';
import { normalizeMap } from '../src/source.js';
import { FONT_CODES } from './helpers.js';

const one = src => semantic(parse(src))[0];          // first line, without positions
const kinds = src => one(src).map(n => n.t);

test('version is SemVer and the same as package.json', () => {
  assert.match(VERSION, /^\d+\.\d+\.\d+(-[\w.]+)?$/);
  assert.equal(VERSION, JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version);
});

test('source: positions map back to what was typed', () => {
  const { s, map } = normalizeMap('أ<=ب');
  assert.equal(s, 'أ≤ب'); assert.deepEqual(map, [0, 1, 3, 4]);
});
test('source: - and * are minus and times, but stay as typed inside نص{} words', () => {
  assert.equal(normalizeMap('س-٢*٣').s, 'س−٢×٣');
  assert.equal(normalizeMap('نص{e-mail a*b}').s, 'نص{e-mail a*b}');
  assert.equal(normalizeMap('نص{الحل $س-١$}').s, 'نص{الحل $س−١$}');
});
test('source: Persian digits are Arabic-Indic digits', () => assert.equal(one('۱۲')[0].s, '١٢'));

test('numbers: every decimal separator is ٫ in the AST', () => {
  for (const s of ['٣.٥', '٣,٥', '٣٫٥', '3.5']) assert.deepEqual(one(s)[0], { t: 'txt', s: '٣٫٥', k: 'num' });
});
test('letters: one letter is a variable, a doubled letter or مجموعة{} is a set, جا is a function', () => {
  assert.equal(one('س')[0].k, 'var');
  assert.deepEqual(one('سس')[0], { t: 'txt', s: 'س', k: 'set' });
  assert.deepEqual(one('مجموعة{س}')[0], { t: 'txt', s: 'س', k: 'set' });
  assert.deepEqual(one('جا')[0], { t: 'txt', s: 'جا', k: 'fn' });
});
test('core AST holds no font code points', () => {
  for (const s of ['أ + سس + جاس + ٣٫٥ + ٠٫خط{٣}', 'فن{\nس : ١\nص : ٢\n}', 'مخطط.سهمي{\nس : ١\nص : ٢\n١ ← ٢\n}'])
    assert.doesNotMatch(JSON.stringify(parse(s)), FONT_CODES, s);
});

test('precedence: ^ and _ bind to the atom before them; a sign goes up with its number', () => {
  assert.deepEqual(kinds('س^٢ + ١'), ['scr', 'space', 'txt', 'space', 'txt']);
  assert.deepEqual(one('س^−١')[0].sup.map(n => n.s), ['−', '١']);
  assert.deepEqual(one('س_١^٢')[0].sub.map(n => n.s), ['١']);
});
test('precedence: the quick fraction / takes the term glued before it, left to right', () => {
  const f = one('٢س/٣')[0]; assert.equal(f.t, 'frac'); assert.deepEqual(f.n.map(n => n.s), ['٢', 'س']);
  assert.deepEqual(kinds('٢ س/٣'), ['txt', 'space', 'frac']);            // a space ends the term
  assert.equal(one('١/٢/٣')[0].n[0].t, 'frac');                          // (١/٢)/٣
  assert.deepEqual(one('(س+١)/٢')[0].n.map(n => n.s), ['س', '+', '١']); // brackets are dropped
});
test('≥؟ is the same as تحقق{≥}', () => assert.ok(sameMath(parse('٣ ≥؟ ٢'), parse('٣ تحقق{≥} ٢'))));

test('commands: every name parses to its own kind; a prefix never captures a longer name', () => {
  const names = commands().map(c => c.name).filter(n => !/^[قل]$/.test(n));
  for (const name of names) {
    const r = tryParse(name + '{١}{٢}{٣}');
    assert.ok(r.ok, name);
    const first = r.ast[0][0];
    assert.equal(first.cmd, name, name);
  }
});
test('commands: old and new names give the same mathematics', () => {
  const pairs = [['مجموع{ر=١}{ن}', 'جمع{ر=١}{ن}'], ['\\sqrt{٢}', 'جذر{٢}'], ['\\frac{١}{٢}', 'كسر{١}{٢}'], ['سس', 'مجموعة{س}'],
    ['عمودي{١٢\n+٣٤}', 'جمع.رأسي{١٢\n+٣٤}'], ['جدولعنوان{أ & ب}', 'جدول.عنوان{أ & ب}']];
  for (const [a, b] of pairs) assert.ok(sameMath(parse(a), parse(b)), a);
  // the ambiguous names are the same mathematics as the explicit ones only when read as old sources (0.4.1)
  for (const [a, b] of [['خط{أ ب}', 'قطعة.مستقيمة{أ ب}'], ['متجه{أ ب}', 'شعاع{أ ب}']]) {
    assert.ok(sameMath(parse(a, { meaning: 'legacy' }), parse(b)), a); assert.ok(!sameMath(parse(a), parse(b)), a);
  }
});
test('commands: ق{} and ل{} are short forms only right before {', () => {
  assert.equal(one('ق{٥}{٢}')[0].t, 'npr');
  assert.equal(one('ل(أ)')[0].k, 'var');
});

test('errors: structured, with code, offset, line and column', () => {
  assert.throws(() => parse('س +\nكسر{١}{٢'), RaqeemError);
  try { parse('س +\nكسر{١}{٢'); } catch (err) { assert.equal(err.code, CODES.UNCLOSED_BRACE); assert.equal(err.syntax, true); assert.equal(err.line, 2); assert.equal(err.column, 7); }
});
test('errors: limits are explicit errors, not crashes', () => {
  assert.throws(() => parse('جذر{'.repeat(150) + '١' + '}'.repeat(150)), { code: CODES.LIMIT_DEPTH });
  assert.throws(() => parse('١'.repeat(11), { maxLength: 10 }), { code: CODES.LIMIT_LENGTH });
  assert.throws(() => parse(42), { code: CODES.INPUT_TYPE });
});
test('colours: only names, #hex or rgb() reach the AST', () => {
  assert.equal(one('لون{red" onload="x}{س}')[0].color, null);
  assert.equal(one('لون{#e0322b}{س}')[0].color, '#e0322b');
  assert.equal(one('لون{أحمر}{س}')[0].color, '#e0322b');
});

test('validate: unknown commands are warnings with a suggestion; drawing is unchanged', () => {
  const v = validate('كسرر{١}{٢} + \\alpha');
  assert.equal(v.valid, true);
  assert.deepEqual(v.diagnostics.map(d => d.code), [CODES.UNKNOWN_COMMAND, CODES.UNKNOWN_COMMAND]);
  assert.equal(v.diagnostics[0].suggestion, 'كسر');
});
test('validate: legacy and ambiguous names are notes', () => {
  const codes = validate('مجموع{}{} + متجه{أ ب}').diagnostics.map(d => d.code);
  assert.deepEqual(codes, [CODES.LEGACY_NAME, CODES.AMBIGUOUS_NAME]);
});
test('modernize: writes current names, keeps the mathematics and every other character', () => {
  const src = 'مجموع{ر=١}{ن} + سس − \\sqrt{٢} ، ٣ ≥؟ ٢ ، متجه{أ ب}';
  const m = modernize(src);
  assert.equal(m.source, 'جمع{ر=١}{ن} + مجموعة{س} − جذر{٢} ، ٣ تحقق{≥} ٢ ، متجه{أ ب}');
  assert.ok(sameMath(parse(src), parse(m.source)));
});

test('engine adapter: maps meaning to the renderer glyphs and drops core-only keys', () => {
  const e = toEngine(parse('أ + سس + جا + ٣٫٥'))[0];
  assert.equal(e[0].s, ''); assert.equal(e[4].s, ''); assert.equal(e[8].s, ''); assert.equal(e[12].s, '');
  assert.ok(e.every(n => !('cmd' in n)));
});
test('graphs keep their formula as written (expr)', () => {
  const g = parse('تمثيل.بياني{\nص = س^٢\nص < س + ١\n}')[0][0];
  assert.deepEqual(g.fns.map(f => f.expr), ['ص = س^٢', 'ص < س + ١']);
});

test('repository: only the reference fixtures are committed; the book corpus stays private', () => {
  const dir = new URL('./fixtures/', import.meta.url);
  assert.deepEqual(fs.readdirSync(dir).filter(f => !/^reference-/.test(f)), []);
});
