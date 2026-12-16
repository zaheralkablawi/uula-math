// SPDX-License-Identifier: UNLICENSED
// Untrusted input (0.3.0 security review): any string either parses or fails with a RaqeemError, never with
// another exception; words from the source never reach Object.prototype; the time stays bounded.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse, tryParse, validate, modernize, walk, semantic, sameMath, RaqeemError, CODES, commands } from '../src/index.js';
import { depthOf } from '../src/ast.js';
import { toEngine } from '../src/adapters/engine.js';
import { readGz, fixture } from './helpers.js';

const noFunctions = ast => { walk(ast, n => { for (const k of Object.keys(n)) assert.notEqual(typeof n[k], 'function', k); }); };

test('security: words that are Object.prototype names are plain words everywhere', () => {
  for (const w of ['constructor', 'toString', '__proto__', 'hasOwnProperty', 'valueOf']) {
    for (const src of [w, `محاذاة{${w}}`, `لون{${w}}{س}`, `تمييز{${w}}{س}`, `فن{${w} : ١}`, `مدرج.تكراري{لون : ${w}}`,
      `أقواس.${w}{س}`, `مخطط.سهمي{${w} : ١}`, `${w}{س}`, `بخط{${w}}{س}`]) {
      let ast; try { ast = parse(src); } catch (e) { assert.ok(e instanceof RaqeemError, src); continue; }
      noFunctions(ast); noFunctions(toEngine(ast));
      assert.equal(modernize(src).source, src); assert.equal(modernize(src, { meaning: 'legacy' }).source, src);
      validate(src); validate(src, { meaning: 'legacy' });
    }
  }
  assert.equal(Object.prototype.polluted, undefined);
});

// a fixed-seed generator: the same inputs on every run, so a failure can be replayed
function rng(seed) { return () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }; }
const PIECES = [...commands().map(c => c.name + '{'), '{', '}', '[', ']', '(', ')', '^', '_', '/', '$', ';', '\n', ' ', ':', '،',
  'س', 'ص', '٣', '٢٫٥', '−', '+', '=', '<', '≥', '&', '\\', 'نص{', '$س$', 'فن{', 'تمثيل.بياني{', 'خط.أعداد{', 'مدرج.تكراري{',
  'قائمة.مرتبة{', 'ظلل : ', 'العلاقة : (', 'مجموعة{', 'سس', '٠٫خط{', '\uD800', '😀', 'constructor', '__proto__'];

// half the inputs are built from pieces (open braces mostly closed), half are the reference examples with
// pieces put in or cut out at random places
const SEEDS = readGz(fixture('reference-sources.json.gz'));
function source(r) {
  const pick = () => PIECES[Math.floor(r() * PIECES.length)];
  if (r() < 0.5) {
    let src = ''; const n = 1 + Math.floor(r() * 12);
    for (let i = 0; i < n; i++) src += pick();
    const open = (src.match(/\{/g) || []).length - (src.match(/\}/g) || []).length;
    return r() < 0.8 && open > 0 ? src + '}'.repeat(open) : src;
  }
  let src = SEEDS[Math.floor(r() * SEEDS.length)];
  for (let m = 1 + Math.floor(r() * 3); m > 0; m--) {
    const at = Math.floor(r() * (src.length + 1));
    src = r() < 0.5 ? src.slice(0, at) + pick() + src.slice(at) : src.slice(0, at) + src.slice(at + 1 + Math.floor(r() * 3));
  }
  return src;
}

test('robustness: 5000 random sources never throw anything but RaqeemError, and modernize keeps them readable', () => {
  const r = rng(20261216), t0 = Date.now(); let slow = 0, read = 0;
  for (let k = 0; k < 5000; k++) {
    const src = source(r);
    const t = Date.now();
    for (const meaning of ['current', 'legacy']) {
      let ast;
      try { ast = parse(src, { meaning }); } catch (e) { if (!(e instanceof RaqeemError)) assert.fail(`#${k} ${JSON.stringify(src)}: ${e.stack}`); continue; }
      noFunctions(ast); read++;
      try { toEngine(ast); validate(src, { meaning }); const m = modernize(src, { meaning }); parse(m.source); }
      catch (e) { assert.fail(`#${k} ${JSON.stringify(src)}: ${e.stack}`); }
    }
    if (Date.now() - t > 250) slow++;
  }
  assert.equal(slow, 0, 'an input took more than 250 ms');
  assert.ok(read > 4000, `only ${read} of 10000 readings parsed: the generator no longer reaches the blocks`);
  assert.ok(Date.now() - t0 < 60000);
});

test('robustness: the default limits bound the work on long and deep sources', () => {
  for (const src of ['س'.repeat(100000), 'كسر{'.repeat(5000) + '}'.repeat(5000), 'فن{' + 'س : ١\n'.repeat(5000) + '}',
    'نص{' + '$س$ '.repeat(5000) + '}', '('.repeat(20000)]) {
    const t = Date.now();
    try { parse(src); } catch (e) { assert.ok(e instanceof RaqeemError, e.stack); }
    assert.ok(Date.now() - t < 2000, `${src.slice(0, 12)}… took ${Date.now() - t} ms`);
  }
});

test('robustness: no quadratic work on long sources (0.3.0: graph formulas, modernize, line/column)', () => {
  const L = 99000, fill = (head, unit, tail = '}') => head + unit.repeat(Math.floor((L - head.length - tail.length) / unit.length)) + tail;
  for (const src of [fill('تمثيل.بياني{ص = ', 'س+', 'س}'), fill('', 'سس ', ''), fill('', 'خط{أ ب} ', ''), fill('', 'كسر {١}{٢} ', ''),
    fill('فن{', 'س : ١ ; '), fill('مصفوفة{', '١ & ٢ ; ')]) {
    const t = Date.now();
    try { parse(src); validate(src); modernize(src, { meaning: 'legacy' }); } catch (e) { assert.ok(e instanceof RaqeemError, e.stack); }
    assert.ok(Date.now() - t < 5000, `${src.slice(0, 12)}… took ${Date.now() - t} ms`);
  }
});

// ---- 0.4.1: found by the independent review of 0.4.0 ----
test('limits: structures that nest without brackets (س^٢^٢…, س/٢/٢…) count against maxDepth, never a RangeError', () => {
  for (const u of ['^٢', '/٢', '_٢', '^{٢}', '^']) {
    const src = 'س' + u.repeat(5000);
    const r = tryParse(src); assert.equal(r.ok, false, u); assert.equal(r.error.code, CODES.LIMIT_DEPTH, u);
    const v = validate(src); assert.equal(v.valid, false); assert.equal(v.diagnostics[0].code, CODES.LIMIT_DEPTH);
    assert.throws(() => modernize(src), RaqeemError);
  }
  // the same limit as the brackets: 100 levels pass, 101 do not, whichever way they nest
  assert.ok(tryParse('س' + '^٢'.repeat(100)).ok); assert.equal(tryParse('س' + '^٢'.repeat(101)).error.code, CODES.LIMIT_DEPTH);
  let f = 'س'; for (let i = 0; i < 100; i++) f = `كسر{${f}}{١}`;
  assert.ok(tryParse(f).ok); assert.equal(tryParse(`كسر{${f}}{١}`).error.code, CODES.LIMIT_DEPTH);
  assert.ok(tryParse('س' + '^٢'.repeat(150), { maxDepth: 200 }).ok);
});

test('limits: every tree that parse returns is within maxDepth (random sources and long chains)', () => {
  const r = rng(41);
  for (let k = 0; k < 3000; k++) {
    let src = source(r); if (k % 10 === 0) src += ['^٢', '/٢', '_{٢}'][k % 3].repeat(Math.floor(r() * 300));
    const p = tryParse(src, { maxDepth: 40 });
    if (p.ok) assert.ok(depthOf(p.ast).depth <= 40, JSON.stringify(src.slice(0, 40)));
    else assert.ok(p.error instanceof RaqeemError);
  }
});

test('meaning: sameMath compares role — the same drawing with another meaning is not the same mathematics', () => {
  const L = { meaning: 'legacy' };
  for (const [a, b] of [['خط{أ ب}', 'قطعة.مستقيمة{أ ب}'], ['متجه{أ ب}', 'شعاع{أ ب}'], ['متجه.تحت{أ ب}', 'متجه.تحت{أ ب}']]) {
    assert.equal(sameMath(parse(a), parse(a, L)), false, a); // today and as an old source
    if (a !== b) { assert.equal(sameMath(parse(a), parse(b)), false, a); assert.equal(sameMath(parse(a, L), parse(b)), true, a); }
  }
  assert.ok(sameMath(parse('خط{س}'), parse('خط{س}', L))); // the mean: no change of meaning
  assert.ok(sameMath(parse('عمودي{١٢ ; −٣}'), parse('طرح.رأسي{١٢ ; −٣}'))); // the old name has the meaning of its rows
  assert.ok(!sameMath(parse('جمع.رأسي{١٢ ; ٣}'), parse('طرح.رأسي{١٢ ; ٣}')));
  assert.equal(semantic(parse('شعاع{أ ب}'))[0][0].role, 'ray'); // semantic keeps the meaning
});

test('validate: math that cannot be read and is drawn as text is a warning at its place (W_MATH_AS_TEXT)', () => {
  for (const [src, at] of [['نص{$كسر{١}$}', 10], ['نص{انظر $كسر{١}$ هنا}', 15], ['فن{كسر{١} : ١ ; ص : ٢}', 3], ['س + نص{$جذر{$}', null]]) {
    const v = validate(src), d = v.diagnostics.find(x => x.code === CODES.MATH_AS_TEXT);
    if (at === null) { assert.ok(!v.valid || d, src); continue; }
    assert.ok(d, src); assert.equal(d.severity, 'warning'); assert.equal(d.offset, at, src); assert.equal(v.valid, true);
  }
  assert.deepEqual(validate('نص{$كسر{١}{٢}$}').diagnostics, []);
  assert.deepEqual(parse('نص{$كسر{١}$}')[0][0].c.map(n => n.t), ['txt']); // the drawing is unchanged: text
});

// ---- 0.4.2: found by the review of 0.4.1 ----

test('limits: a deep chain inside نص{$…$} or a block label is E_LIMIT_DEPTH, never RangeError (0.4.2)', () => {
  const chain = c => 'س' + c.repeat(5000);
  const srcs = [];
  for (const c of ['^٢', '/٢', '_٢', '^{٢}']) srcs.push(
    'نص{$' + chain(c) + '$}', 'نص{انظر $' + chain(c) + '$ هنا}',
    'فن{' + chain(c) + ' : ١ ; ص : ٢}', 'مخطط.سهمي{س : ' + chain(c) + '، ب ; ص : ١ ; العلاقة : (ب، ١)}');
  for (const s of srcs) {
    const r = tryParse(s); // a RangeError would throw here, not return
    assert.equal(r.ok, false, s.slice(0, 20));
    assert.equal(r.error.code, CODES.LIMIT_DEPTH, s.slice(0, 20));
    assert.ok(r.error.offset >= 0 && r.error.offset < s.length, 'the offset is inside the source');
    assert.equal(validate(s).valid, false);
    assert.throws(() => modernize(s), e => e instanceof RaqeemError && e.code === CODES.LIMIT_DEPTH);
  }
  // the offset is in the chain, not at the start of the source
  assert.ok(tryParse('نص{$' + chain('^٢') + '$}').error.offset >= 4);
  // exactly at the limit: نص{} is one level, so 99 scripts inside it reach 100 and 100 pass it
  assert.equal(tryParse('نص{$س' + '^٢'.repeat(99) + '$}').ok, true);
  assert.equal(tryParse('نص{$س' + '^٢'.repeat(100) + '$}').error.code, CODES.LIMIT_DEPTH);
  // a higher maxDepth is honoured inside the pieces too
  assert.equal(tryParse('نص{$س' + '^٢'.repeat(150) + '$}', { maxDepth: 200 }).ok, true);
  // a piece that cannot be read for another reason is still text with a note (0.4.1), not a limit error
  const v = validate('نص{$كسر{١}$}');
  assert.equal(v.valid, true);
  assert.deepEqual(v.diagnostics.map(d => d.code), [CODES.MATH_AS_TEXT]);
});
