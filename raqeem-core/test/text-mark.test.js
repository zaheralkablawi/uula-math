// SPDX-License-Identifier: UNLICENSED
// U+2060 before a word, a number or one sign: ordinary writing, never a symbol (0.4.7).
import test from 'node:test';
import assert from 'node:assert/strict';
import { engineParse } from '../src/adapters/engine.js';

const M = '\u2060';
const line = s => engineParse(s)[0].filter(n => n.t !== 'space');

test('text mark: a letter, a function-like word, a sign and a number stay writing', () => {
  for (const w of ['س', 'قال', ':', '-', '*', '٢٥', '(']) {
    const [n, ...rest] = line(M + w);
    assert.equal(rest.length, 0, w);
    assert.deepEqual([n.t, n.s, n.k, n.plain], ['txt', w, 'word', true], w);
  }
});
test('text mark: takes a power, ends at the next piece, and draws nothing alone', () => {
  assert.equal(line(M + 'م^{٣}')[0].t, 'scr');
  assert.equal(line('(' + M + 'أ)')[0].t, 'paren');
  assert.equal(line('أ ' + M).length, 1);
});
