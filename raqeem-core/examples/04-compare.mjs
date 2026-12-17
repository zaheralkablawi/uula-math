// Compare two answers by what they draw and mean, not by how they were typed.
// Run: node examples/04-compare.mjs
import assert from 'node:assert/strict';
import { parse, sameMath, semantic } from 'raqeem-core';

const same = (a, b, o) => sameMath(parse(a, o), parse(b, o));
assert.ok(same('٢س/٣', 'كسر{٢س}{٣}'));         // quick fraction
assert.ok(same('س^٢', 'س^{٢}'));
assert.ok(same('3.5', '٣٫٥'));                  // digits and decimal sign
assert.ok(same('أ <= ب', 'أ ≤ ب'));
assert.ok(same('سس', 'مجموعة{س}'));             // old name
assert.ok(!same('س^٢', 'س_٢'));

// the tree is a display tree: no arithmetic, so equal values written differently are different
assert.ok(!same('٢ + ٣', '٥'));
assert.ok(!same('س + ١', '١ + س'));

// spaces are part of the drawing
assert.ok(!same('س+١', 'س + ١'));

// a stable key for storing or de-duplicating equations
const key = src => JSON.stringify(semantic(parse(src)));
assert.equal(key('س^٢'), key('س^{٢}'));

console.log('04-compare: ok');
