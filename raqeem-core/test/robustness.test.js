// SPDX-License-Identifier: UNLICENSED
// Untrusted input (0.3.0 security review): any string either parses or fails with a RaqeemError, never with
// another exception; words from the source never reach Object.prototype; the time stays bounded.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse, validate, modernize, walk, RaqeemError, commands } from '../src/index.js';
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
