// Old sources keep working; modernize() rewrites their names to today's, nothing else.
// Run: node examples/03-modernize.mjs
import assert from 'node:assert/strict';
import { modernize, parse, sameMath } from 'raqeem-core';

const old = 'سس ∩ صص = مجموع{ر=١}{ن}';
const m = modernize(old);
assert.equal(m.source, 'مجموعة{س} ∩ مجموعة{ص} = جمع{ر=١}{ن}');
assert.deepEqual(m.changes.map(c => [c.from, c.to]), [['سس', 'مجموعة{س}'], ['صص', 'مجموعة{ص}'], ['مجموع', 'جمع']]);
assert.ok(sameMath(parse(old), parse(m.source))); // always true: same drawing, same meaning

// عمودي becomes جمع.رأسي or طرح.رأسي from the signs of its rows
assert.equal(modernize('عمودي{٤٧\n−٢٥\n=٢٢}').source, 'طرح.رأسي{٤٧\n−٢٥\n=٢٢}');

// خط and متجه changed meaning: they are rewritten only when you say the source is old
assert.equal(modernize('خط{أ ب}').source, 'خط{أ ب}');
assert.equal(modernize('خط{أ ب} ∥ متجه{جـ د}', { meaning: 'legacy' }).source, 'قطعة.مستقيمة{أ ب} ∥ شعاع{جـ د}');
assert.equal(modernize('خط{س}', { meaning: 'legacy' }).source, 'خط{س}'); // one letter: the mean, an overline

console.log('03-modernize: ok');
