// Blocks whose body has its own small syntax: graphs (the drawn functions are checked by value), the
// chart family, the gap-group blocks (ضرب.تبادلي، قائمة.مرتبة، بطاقات.جبر) and helpers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse, semantic, tryParse, validate, CODES } from '../src/index.js';
import { niceStep } from '../src/symbols.js';

const node = src => parse(src)[0][0];
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≈ ${b}`);

test('رسم{}: function, x range from the next groups, y range defaulting to it, colour after &', () => {
  const p = node('رسم{س^٢}{−٣}{٣}'); assert.equal(p.t, 'plot'); close(p.fns[0].f(2), 4);
  assert.deepEqual([p.x0, p.x1, p.y0, p.y1], [-3, 3, -3, 3]);
  const q = node('رسم.موجبة.خالية{س & أحمر}'); assert.equal(q.x0, 0); assert.equal(q.nolab, true); assert.notEqual(q.fns[0].color, '#1f71de');
  assert.equal(tryParse('رسم{؟؟}').error.code, CODES.GRAPH_EXPRESSION);
});

test('تمثيل.بياني: the older one-line form with & (function & grid & labels & numbers)', () => {
  const p = node('تمثيل.بياني{س^٢ & شبكة & س & ص & أرقام}');
  assert.equal(p.grid, true); assert.equal(p.nums, true); assert.equal(p.xl, 'س'); close(p.fns[0].f(3), 9);
});

test('تمثيل.بياني: inequalities in any form, solved for the edge', () => {
  const p = node('تمثيل.بياني{ص + س ≥ ٢ ; س < ٣ ; ص > س & أحمر}');
  const [a, b, c] = p.fns;
  close(a.f(0), 2); assert.deepEqual(a.ineq, { up: true, strict: false, vert: false });
  assert.equal(b.ineq.vert, true); assert.equal(b.ineq.strict, true); assert.equal(b.ineq.up, false);
  close(c.f(5), 5); assert.equal(c.ineq.up, true);
  const v = node('تمثيل.بياني{٢س ≥ ٦}').fns[0]; assert.equal(v.ineq.vert, true); close(v.f(0), 3); // no ص: a vertical edge
  for (const bad of ['تمثيل.بياني{ص^٢ ≥ س}', 'تمثيل.بياني{ص^٢ + س ≥ ١}']) assert.equal(tryParse(bad).error.code, CODES.GRAPH_EXPRESSION, bad);
});

test('تمثيل.بياني: equations linear or quadratic in ص, and vertical lines', () => {
  const p = node('تمثيل.بياني{٢س − ص = ٤ ; س^٢ + ص^٢ = ٢٥ ; س = ٢}');
  close(p.fns[0].f(3), 2);
  const tops = p.fns.slice(1, 3).map(f => f.f(3)).sort((x, y) => x - y); close(tops[0], -4); close(tops[1], 4);
  assert.ok(Number.isNaN(p.fns[1].f(6)));
  close(p.fns[3].vline, 2);
  for (const bad of ['تمثيل.بياني{ص^٣ = س}', 'تمثيل.بياني{٣ = ٣}']) assert.equal(tryParse(bad).error.code, CODES.GRAPH_EXPRESSION, bad);
});

test('graph errors point at the item that cannot be drawn (0.3.0)', () => {
  assert.equal(tryParse('تمثيل.بياني{ص = س ; ص^٣ = س}').error.offset, 'تمثيل.بياني{ص = س ; '.length);
  assert.equal(tryParse('تمثيل.بياني{\nص = س\nص^٣ = س\n}').error.offset, 'تمثيل.بياني{\nص = س\n'.length);
});

test('ضرب.تبادلي, قائمة.مرتبة, بطاقات.جبر', () => {
  assert.deepEqual(semantic(node('ضرب.تبادلي{(٢س + ٣)(س + ١) ; ٣س ; ٢س}')), { t: 'xmul', g1: ['٢س', '+', '٣'], g2: ['س', '+', '١'], mid: '٣س', out: '٢س' });
  assert.deepEqual(semantic(node('قائمة.مرتبة{١، ٢، ٣ ; ٢ : الوسيط ; ٠ : لا}')), { t: 'olist', vals: ['١', '٢', '٣'], marks: [{ p: 2, nm: 'الوسيط' }] });
  assert.deepEqual(node('بطاقات.جبر{٢س^٢ − ٥س + ٣}').loose, { v: 'س', x2: 2, x: -5, c: 3 });
  assert.deepEqual(node('بطاقات.جبر{س + ٣ ; س + ١}').side, { v: 'س', x2: 0, x: 1, c: 1 });
  assert.equal(tryParse('ضرب.تبادلي{٢س}').error.code, CODES.BLOCK_CONTENT);
  assert.equal(node('أضرب.تبادلي{}').t, 'txt'); // only as a whole name
});

test('number line: line-by-line form, shading, points, divisions; old one- and two-number forms', () => {
  const n = node('خط.أعداد{−٣ < س < ٤ ; تظليل −١ ≤ س < ٢ ; نقطة : ٣/٤ ; تقسيم : ٤ ; أرقام}');
  assert.deepEqual([n.lo, n.hi, n.div, n.num], [-3, 4, 4, true]);
  assert.deepEqual(n.sol[0], { lo: -1, hi: 2, lc: true, hc: false }); close(n.pts[0].v, 0.75);
  assert.deepEqual([node('خط.أعداد{٣}').lo, node('خط.أعداد{٣}').hi], [-3, 3]);
  assert.deepEqual([node('خط.أعداد{٢}{−٤}').lo, node('خط.أعداد{٢}{−٤}').hi], [-4, 2]);
});

test('niceStep: a step that keeps at most 12 ticks, never below the gap', () => {
  assert.equal(niceStep(10), 1); assert.equal(niceStep(100), 10); assert.equal(niceStep(10, 2), 2); assert.equal(niceStep(1e6), Math.ceil(1e6 / 12));
});

// ---- 0.4.0 fixes ----
test('number line: shading bounds may be fractions (كسر{a}{b} with its sign, or a/b)', () => {
  const sol = src => node(src).sol;
  assert.deepEqual(sol('خط.أعداد{−٤ < س < ٣ ; الحل س < −كسر{١}{٢}}'), [{ lo: -Infinity, hi: -0.5, hc: false }]);
  assert.deepEqual(sol('خط.أعداد{−٤ < س < ٣ ; تظليل −٣/٤ ≤ س < كسر{٥}{٢}}'), [{ lo: -0.75, hi: 2.5, lc: true, hc: false }]);
  assert.deepEqual(sol('خط.أعداد{−٤ < س < ٣ ; تظليل س < كسر{١}{٠}}'), []); // no division by zero: not drawn, and a warning
  assert.equal(validate('خط.أعداد{−٤ < س < ٣ ; تظليل س < كسر{١}{٠}}').diagnostics[0].code, CODES.IGNORED_VALUE);
});
test('arrow diagram: relation pairs whose names hold brackets or braces', () => {
  const src = 'مخطط.سهمي{س : نص{أحمد (الأب)}، نص{سارة (الأم)} ; ص : نص{بدر}، نص{علي} ; العلاقة : (نص{أحمد (الأب)}، نص{بدر})، (نص{سارة (الأم)}، نص{علي})}';
  assert.deepEqual(node(src).rel, [[0, 0], [1, 1]]);
  assert.deepEqual(validate(src).diagnostics, []);
  assert.deepEqual(node('مخطط.سهمي{س : ١، ٢ ; ص : ٣ ; العلاقة : (١ ، ٣)، (٢،٣)}').rel, [[0, 0], [1, 0]]); // as before
  assert.equal(validate('مخطط.سهمي{س : ١ ; ص : ٣ ; العلاقة : (١، ٢، ٣)}').diagnostics[0].code, CODES.IGNORED_LINE); // three parts: not a pair
});

// ---- 0.4.2: graphs are drawn only for the forms the reader solves correctly ----

const plotOf = src => parse('تمثيل.بياني{' + src + ' ; شبكة}')[0][0];

test('تمثيل.بياني: forms that would be drawn wrongly are refused with E_GRAPH_EXPRESSION (0.4.2)', () => {
  for (const s of [
    'س^٢ = ٤',      // was drawn as س = ٤
    'س^٢ > ٤',      // was shaded right of س = ٤
    'س^٣ − س = ٠',  // no ص, not first degree in س
    'س ص > ١',      // the side to shade changes with the sign of س
    'ص/س < ١',      // the same, through a fraction
    '|ص| < ٢',      // not first degree in ص (passed as ص < ٢ when only ص = 0, 1, 2 were tried)
    '|ص| = ٢',      // was drawn as ص = ٢ only
    'ص^٤ = ١',      // fourth degree in ص
    'س > س^٢',      // «س > …» is a vertical edge: the other side must be a number
  ]) {
    const r = tryParse('تمثيل.بياني{' + s + ' ; شبكة}');
    assert.equal(r.ok, false, s);
    assert.equal(r.error.code, CODES.GRAPH_EXPRESSION, s);
    assert.ok(r.error.message.includes(s), 'the message names the line: ' + s);
  }
});

test('تمثيل.بياني: the supported forms stay drawn, and correctly (0.4.2)', () => {
  const near = (a, b) => Math.abs(a - b) < 1e-9;
  // س ص = ١: ص = ١/س, no value at س = ٠
  let p = plotOf('س ص = ١'); assert.ok(near(p.fns[0].f(2), 0.5)); assert.ok(near(p.fns[0].f(-4), -0.25));
  // ص^٢ = س: two branches ±√س
  p = plotOf('ص^٢ = س'); assert.deepEqual(p.fns.map(f => f.f(4)).sort(), [-2, 2]);
  // س^٢ + ص^٢ = ٢٥
  p = plotOf('س^٢ + ص^٢ = ٢٥'); assert.deepEqual(p.fns.map(f => f.f(3)).sort(), [-4, 4]);
  // س ص^٢ + ص = ١: second degree, but first degree at س = ٠ (one root, ص = ١)
  p = plotOf('س ص^٢ + ص = ١'); assert.ok(near(p.fns[0].f(0), 1)); assert.ok(Number.isNaN(p.fns[1].f(0)));
  assert.ok(near(p.fns[0].f(2), (-1 + Math.sqrt(9)) / 4));
  // shading: ص > ١/س (above the curve on both sides), س^٢ ص > ١ (coefficient never negative), ٢س + ٣ص < ٦
  p = plotOf('ص > ١/س'); assert.equal(p.fns[0].ineq.up, true);
  p = plotOf('س^٢ ص > ١'); assert.equal(p.fns[0].ineq.up, true); assert.ok(near(p.fns[0].f(2), 0.25));
  p = plotOf('٢س + ٣ص < ٦'); assert.equal(p.fns[0].ineq.up, false); assert.ok(near(p.fns[0].f(0), 2));
  p = plotOf('−ص < س'); assert.equal(p.fns[0].ineq.up, true); assert.ok(near(p.fns[0].f(3), -3));
  // vertical: س > ٢ and the first-degree form ٢س − ٦ ≥ ٠ (edge س = ٣, shaded to the right)
  p = plotOf('س > ٢'); assert.equal(p.fns[0].ineq.vert, true);
  p = plotOf('٢س − ٦ ≥ ٠'); assert.equal(p.fns[0].ineq.vert, true); assert.equal(p.fns[0].ineq.up, true); assert.ok(near(p.fns[0].f(0), 3));
  p = plotOf('س = ٣'); assert.equal(p.fns[0].vline, 3);
  // س ص > ١ is one shading when the drawing has only positive س
  p = parse('تمثيل.بياني{س ص > ١ ; ٠ ≤ س ≤ ٥ ; −٥ ≤ ص ≤ ٥}')[0][0]; assert.equal(p.fns[0].ineq.up, true); assert.ok(near(p.fns[0].f(4), 0.25));
});

// ---- 0.4.3: the forms are decided from the structure; undefined numbers are refused ----

test('تمثيل.بياني: forms refused from their structure, and undefined numbers (0.4.3)', () => {
  for (const s of [
    '١/ص = س', 'جا(ص) = س', 'ص + جا(باي ص) = س', 'ص^٠٫٥ > ١',   // ص where no polynomial holds it
    'جا(س) ص > ١', 'س^٣ ص > ١',                                  // the sign of the coefficient of ص is not known / changes
    'س > ١/٠', 'س ≤ جذر(−٤)', 'س = ١/٠', 'س = جذر(−١)',          // undefined vertical edges and lines
    'ص > ١/٠', 'ص = ١/٠ + س', 'ص = جذر(−١)س',                   // undefined numbers
    '٠س > ٢', 'س − س = ٠',                                       // neither س nor ص
    'س > ١٫٢٫٣', 'ص = ١٫٢٫٣',                                    // not numbers
  ]) {
    const r = tryParse('تمثيل.بياني{' + s + ' ; شبكة}');
    assert.equal(r.ok, false, s);
    assert.equal(r.error.code, CODES.GRAPH_EXPRESSION, s);
  }
  assert.equal(tryParse('رسم{س + ١/٠}').error.code, CODES.GRAPH_EXPRESSION);
  // accepted: the sign of the coefficient of ص is proved (a constant, س² + ١, س² with its double root, ص cancelled)
  assert.equal(plotOf('(س^٢ + ١) ص > ١').fns[0].ineq.up, true);
  assert.equal(plotOf('−(س^٢ + ١) ص > ١').fns[0].ineq.up, false);
  assert.equal(plotOf('٢ص − ٢ص + س > ١').fns[0].ineq.vert, true);
  assert.equal(plotOf('ص > جا(س)').fns[0].ineq.up, true);
});

test('تمثيل.بياني: values that are not numbers are notes, not misread values (0.4.3)', () => {
  const codes = s => validate(s).diagnostics.map(d => d.code);
  assert.deepEqual(codes('تمثيل.بياني{س + ١ ; ١٫٢٫٣ ≤ س ≤ ٥}'), [CODES.IGNORED_VALUE]);   // was read 1.2
  assert.deepEqual(codes('تمثيل.بياني{نقطة أ (١٫٢٫٣ ، ٢)}'), [CODES.IGNORED_VALUE]);
  assert.deepEqual(codes('تمثيل.بياني{تقارب س = ١/٠}'), [CODES.IGNORED_LINE]);           // was read 1
  assert.deepEqual(codes('رسم{س}{١٫٢٫٣}{٥}'), [CODES.IGNORED_VALUE]);
  assert.deepEqual(codes('تمثيل.بياني{س + ١ ; −٢٫٥ ≤ س ≤ ٥}'), []);
});

// ---- 0.4.4 ----

test('تمثيل.بياني: a whole vertical line in the solution is refused, not lost (0.4.4)', () => {
  for (const s of ['س ص = ٠', '(س − ١) ص = س − ١', 'س ص^٢ + س ص = ٠', 'ص·س = جا(س)', 'ص جا(س) = جا(س)', 'س^٢ ص ≥ ٠', 'س ص^٢ = ٠', '(س^٢ − ١) ص ≥ س − ١']) {
    const r = tryParse('تمثيل.بياني{' + s + ' ; شبكة}');
    assert.equal(r.ok, false, s); assert.equal(r.error.code, CODES.GRAPH_EXPRESSION, s);
  }
  // a common zero outside the drawn range is no loss
  assert.equal(tryParse('تمثيل.بياني{(س − ٧) ص = س − ٧ ; −٥ ≤ س ≤ ٥ ; −٥ ≤ ص ≤ ٥}').ok, true);
  // the inequality is false on the line: nothing is lost
  assert.equal(plotOf('س^٢ ص > ١').fns[0].ineq.up, true);
  assert.equal(plotOf('س^٢ ص > ٠').fns[0].ineq.up, true);
  assert.ok(plotOf('س ص = ١'));
});

test('تمثيل.بياني: undefined parts and oversized formulas are refused quickly (0.4.4)', () => {
  for (const s of ['ص = جا(س) + جذر(−١)', 'ص = جا(س) + لو(٠)', 'ص = س + ٠^٠', 'ص > جا(س) + ١/(٢ − ٢)', 'ص = جا(س)/(جا(س) − جا(س))']) {
    const r = tryParse('تمثيل.بياني{' + s + ' ; شبكة}'); assert.equal(r.ok, false, s); assert.equal(r.error.code, CODES.GRAPH_EXPRESSION, s);
  }
  const t0 = Date.now();
  assert.equal(tryParse('تمثيل.بياني{ص = ' + '(س + ١)^٨'.repeat(3000) + ' ; شبكة}').error.code, CODES.GRAPH_EXPRESSION);
  assert.equal(tryParse('رسم{' + '(س + ١)^٨'.repeat(3000) + '}').error.code, CODES.GRAPH_EXPRESSION);
  assert.ok(Date.now() - t0 < 500);
});

// ---- 0.4.5 ----

test('تمثيل.بياني: a root of order zero or of an unfixed order is refused (0.4.5)', () => {
  for (const s of ['ص = جذر[٠]{س}', 'ص = جذر[٠](س)', 'ص = جذر[س]{٨}', 'ص = جذر[٢٫٥]{س}', 'ص > جذر[٠]{س}']) {
    const r = tryParse('تمثيل.بياني{' + s + ' ; شبكة}'); assert.equal(r.ok, false, s); assert.equal(r.error.code, CODES.GRAPH_EXPRESSION, s);
  }
  assert.equal(tryParse('رسم{جذر[٠]{س}}').error.code, CODES.GRAPH_EXPRESSION);
  assert.ok(plotOf('ص = جذر[٣]{س}'));
  // outside graphs a root is notation only: جذر[٠]{س} is still drawn as written
  assert.equal(tryParse('جذر[٠]{س}').ok, true);
});

test('تمثيل.بياني: simplification keeps the domain of what it removes (0.4.5)', () => {
  // was a whole horizontal line, and a vertical line at س = −٢ where جذر(س) is undefined
  const f = plotOf('ص = ٢ − (جذر(س) − جذر(س))').fns[0].f; assert.equal(f(1), 2); assert.ok(Number.isNaN(f(-1)));
  for (const s of ['جذر(س) − جذر(س) + س = −٢', 'ص(جذر(س) − جذر(س)) + ص = ١']) {
    const r = tryParse('تمثيل.بياني{' + s + ' ; شبكة}'); assert.equal(r.ok, false, s); assert.equal(r.error.code, CODES.GRAPH_EXPRESSION, s);
  }
  assert.deepEqual(plotOf('س − س + س = ٢').fns[0].vline, 2);   // a polynomial: defined everywhere, as before
});
