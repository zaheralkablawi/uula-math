// SPDX-License-Identifier: UNLICENSED
// The arithmetic of graphs (src/blocks/expr.js, 0.4.3): reading, the functions of س, and the structural analysis
// as a polynomial in ص that decides which equations and inequalities can be drawn exactly.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ExprError, readExpr, compileFn, checkedFn, inY, relation, rootsInside } from '../src/blocks/expr.js';

const near = (a, b) => Math.abs(a - b) < 1e-12 * (1 + Math.abs(b));
const degY = (l, r) => relation(l, r).length - 1;
const coef = (l, r, k) => relation(l, r)[k].poly;

test('expr: compileFn keeps the arithmetic it always had', () => {
  const cases = [
    ['ص = ٢س^٢ − ٣س + ١', x => 2 * x * x - 3 * x + 1],   // an implicit product binds like a power: ٢·(س^٢)
    ['−س^٢', x => -(x * x)],
    ['جا س + جتا(س)^٢', x => Math.sin(x) + Math.cos(x) ** 2],
    ['جذر[٣]{س − ١٠}', x => -Math.pow(10 - x, 1 / 3)],      // odd root of a negative number
    ['كسر{١}{س + ١}', x => 1 / (x + 1)],
    ['|س − ٢| + π', x => Math.abs(x - 2) + Math.PI],
    ['٠٫٥س + ١٫٢٥', x => 0.5 * x + 1.25],
  ];
  for (const [src, g] of cases) { const f = compileFn(src); for (const x of [-2.5, 0.3, 4]) assert.ok(near(f(x), g(x)), src); }
});

test('expr: a number has one decimal point at most (0.4.3: «١٫٢٫٣» was read 1.2)', () => {
  for (const s of ['١٫٢٫٣', '1.2.3 + س', '٫', 'س + .']) assert.throws(() => readExpr(s), ExprError, s);
  assert.equal(compileFn('٫٥')(0), 0.5);
});

test('expr: the degree in ص and its coefficients come from the structure', () => {
  assert.equal(degY('ص − س − ٢', '٠'), 1);
  assert.equal(degY('س^٢ + ص^٢', '٢٥'), 2);
  assert.equal(degY('(ص + ١)^٢', 'س'), 2);
  assert.deepEqual(coef('(ص + ١)^٢', 'س', 0), [1, -1]);       // ص² + ٢ص + ١ − س
  assert.deepEqual(coef('(ص + ١)^٢', 'س', 1), [2]);
  assert.equal(degY('ص^٤', '١'), 4);
  assert.equal(degY('٢ص − ٢ص + س', '١'), 0);                    // ص cancels exactly
  assert.equal(degY('س^٢', '٤'), 0);
  assert.deepEqual(coef('س^٢', '٤', 0), [-4, 0, 1]);           // second degree in س: not a vertical line
  assert.deepEqual(coef('(س^٢ + ١) ص', '١', 1), [1, 0, 1]);
  assert.equal(relation('جا(س) ص', '١')[1].poly, null);        // not a polynomial in س: its sign is not known
  // ص where no polynomial can hold it: refused, whatever values would show
  for (const [l, r] of [['|ص|', '٢'], ['جا(ص)', 'س'], ['١/ص', 'س'], ['ص^٠٫٥', '١'], ['ص^س', '٢'], ['جذر(ص)', '١'], ['ص + جا(باي ص)', 'س']])
    assert.throws(() => relation(l, r), e => e instanceof ExprError && e.form, l);
  // undefined numbers
  for (const [l, r] of [['س', '١/٠'], ['س', 'جذر(−١)'], ['ص', '١/(٢ − ٢)'], ['ص', '١/(س − س)']])
    assert.throws(() => relation(l, r), e => e instanceof ExprError && e.form, l + ' = ' + r);
  assert.throws(() => checkedFn('س + ١/٠'), e => e.form);
  assert.equal(checkedFn('١/س')(4), 0.25);
  assert.throws(() => inY(readExpr('ص')), ExprError);           // ص only where it is allowed
});

test('expr: where a polynomial changes sign', () => {
  assert.equal(rootsInside([0, 1], -5, 5).length, 1);          // س (root at ٠)
  assert.deepEqual(rootsInside([0, 0, 1], -5, 5), []);         // س²: a double root, no change of sign
  assert.deepEqual(rootsInside([1, 0, 1], -5, 5), []);         // س² + ١
  assert.deepEqual(rootsInside([-4, 0, 1], -5, 5), [-2, 2]);
  assert.deepEqual(rootsInside([0, 1], 0, 5), []);             // at the edge of the drawing only
  assert.equal(rootsInside([0, 0, 0, 1], -5, 5), null);        // higher degree: not decided
});
