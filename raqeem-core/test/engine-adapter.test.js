// SPDX-License-Identifier: UNLICENSED
// The renderer's side of the adapter (src/adapters/engine.js, 0.4.5–0.4.6): the live tool reads every source and every
// piece it draws through these functions, so their contract with the renderer is tested here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { engineParse, engineInline, renameCmds, commandNames, joinRows, toEngine } from '../src/adapters/engine.js';
import { parse } from '../src/index.js';

test('engineParse: the renderer encoding of parse(), with no length limit', () => {
  const s = 'كسر{١}{٢} + س^٢';
  assert.deepEqual(engineParse(s), toEngine(parse(s)));
  assert.equal(engineParse('٢س + ٣ = ٧ '.repeat(12000)).length, 1);   // 132 000 characters: the tool never had a limit
});

test('engineParse: errors carry the message and the offset the tool selects («اذهب إلى مكان الخطأ»)', () => {
  const e = (() => { try { engineParse('س + كسر{١}'); } catch (x) { return x; } })();
  assert.ok(e instanceof Error); assert.equal(typeof e.message, 'string'); assert.equal(typeof e.pos, 'number'); assert.ok(e.code);
  const d = (() => { try { engineParse('جذر{'.repeat(101) + 'س' + '}'.repeat(101)); } catch (x) { return x; } })();
  assert.match(d.message, /متداخلة/);
});

test('engineInline: one piece, read as a single line, in the renderer encoding', () => {
  // a piece has no place in the source (the renderer built it), so no o0/o1: otherwise the same nodes
  const bare = v => JSON.parse(JSON.stringify(v, (k, x) => k === 'o0' || k === 'o1' ? undefined : x));
  assert.deepEqual(bare(engineInline('كسر{٣}{٤}')), bare(engineParse('كسر{٣}{٤}')[0]));
  assert.deepEqual(bare(engineInline('٢ - ١')), bare(engineParse('٢ − ١')[0]));   // - is minus, as in a whole source
  assert.equal(JSON.stringify(engineInline('كسر{٣}{٤}')).includes('"o0"'), false);
  assert.throws(() => engineInline('كسر{١}{'), Error);
  assert.throws(() => engineInline('س' + '^٢'.repeat(150)), /متداخلة/);
});

test('engineInline: the nesting limit is checked before parsing (0.4.6: deep brackets overflowed the stack)', () => {
  // before 0.4.6 these threw RangeError (Maximum call stack size exceeded) before the depth check was reached
  const deep = ['('.repeat(20000) + 'س', '{'.repeat(20000), '['.repeat(20000) + 'س',
    'جذر{'.repeat(5000) + 'س' + '}'.repeat(5000), 'نص{' + '$('.repeat(20000) + '}', 'كسر{'.repeat(3000) + '١}{٢}'.repeat(3000)];
  for (const v of deep) {
    const e = (() => { try { engineInline(v); } catch (x) { return x; } })();
    assert.ok(e && !(e instanceof RangeError), v.slice(0, 8)); assert.match(e.message, /متداخلة/); assert.equal(e.code, 'E_LIMIT_DEPTH'); assert.equal(e.pos, null);
  }
  assert.ok(engineInline('('.repeat(100) + 'س' + ')'.repeat(100)));                        // the limit itself is allowed
  assert.throws(() => engineInline('('.repeat(101) + 'س' + ')'.repeat(101)), /متداخلة/);
  assert.ok(engineInline('\\{'.repeat(20000)));                                            // drawn braces are not nesting
});

test('renameCmds, commandNames and joinRows are the core tables', () => {
  assert.equal(renameCmds('شبكةموجبةخالية'), 'شبكة.موجبة.خالية'); assert.equal(renameCmds(7), 7);
  const names = commandNames(); for (const n of ['كسر', 'جذر', 'جدول', 'قطعة.مستقيمة', 'شعاع', 'ق', 'ل']) assert.ok(names.includes(n), n);
  assert.equal(joinRows('نص{أ\nب}'), 'نص{أ\nب}');
});
