// SPDX-License-Identifier: UNLICENSED
// The compatibility suite, shared by the reference examples (test/compat.test.js, in the repository) and the
// private book corpus (test/corpus.js, run with RAQEEM_CORPUS). The engine of the live tool (commit de87e05)
// is the oracle. Failures name a source by its index and hash (srcId), never by its text, unless
// RAQEEM_CORPUS_SHOW=1: a CI log must not carry textbook content.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { parse, modernize, validate, sameMath, walk } from '../src/index.js';
import { toEngine } from '../src/adapters/engine.js';
import { FONT_CODES } from './helpers.js';

// a short stable id of a source: the first 12 hex digits of its SHA-256
export const srcId = s => crypto.createHash('sha256').update(s, 'utf8').digest('hex').slice(0, 12);
const show = (sources, label) => process.env.RAQEEM_CORPUS_SHOW === '1' || label === 'reference examples'
  ? i => sources[i] : i => `#${i} ${srcId(sources[i])}`;

// arrays carry `pos` (where an empty group was typed); JSON would drop it, so it is written out
const WITH_ARRAY_POS = (k, v) => Array.isArray(v) && v.pos !== undefined ? { pos: v.pos, items: [...v] } : v;

// Intended differences from the oracle: bugs of de87e05 fixed on purpose (CHANGELOG 0.2.0, docs/COMPATIBILITY.md).
// A source that differs must be explained by one of these rules, and the rule checks what changed, not only where.
const NO_POS = (k, v) => k === 'o0' || k === 'o1' ? undefined : (v && typeof v === 'object' && Array.isArray(v.items) && 'pos' in v ? v.items : v);
const venns = tree => tree.flat(Infinity).filter(n => n && n.t === 'venn');
const ITEMS = (k, v) => v && typeof v === 'object' && Array.isArray(v.items) && 'pos' in v ? v.items : v;
const nodes = (tree, t) => JSON.parse(tree, ITEMS).flat(Infinity).filter(n => n && t.includes(n.t));
// the same nodes, except that key holds more entries now, and what was there before is still there
const gained = (got, old, kinds, key) => {
  if (old === null) return false;
  const now = nodes(got, kinds), was = nodes(old, kinds), drop = (k, v) => (k === key ? undefined : v);
  if (!now.length || now.length !== was.length) return false;
  if (JSON.stringify(JSON.parse(got, ITEMS), drop) !== JSON.stringify(JSON.parse(old, ITEMS), drop)) return false;
  return now.every((n, i) => n[key].length >= was[i][key].length && was[i][key].every(x => n[key].some(y => JSON.stringify(y) === JSON.stringify(x))))
    && now.some((n, i) => n[key].length > was[i][key].length);
};
const INTENDED = {
  // 0.4.0: shading of a number line with a fraction bound (س < −كسر{١}{٢}, −٣/٤ ≤ س) was not drawn; now it is
  'nline-fraction-bound': (src, got, old) => /خط\.أعداد/.test(src) && /(كسر\{|\/)/.test(src) && gained(got, old, ['nline'], 'sol'),
  // 0.4.0: relation pairs whose names hold brackets (نص{… (…)}) were not read, so no arrows; now they are
  'arrow-bracket-names': (src, got, old) => /مخطط\.سهمي/.test(src) && /\{[^{}]*\(/.test(src) && gained(got, old, ['arrows', 'arrows2'], 'rel'),
  // نص{… $math$ …}: positions of the math were counted from the segment; now from the start of the source.
  'text-positions': (src, got, old) => /نص\{/.test(src) && old !== null && JSON.stringify(JSON.parse(got), NO_POS) === JSON.stringify(JSON.parse(old), NO_POS),
  // فن with مجموعة{ش}: was drawn as one more circle (and with three sets besides it, the third was dropped,
  // or shading failed); now it is the universal set (a rectangle).
  'venn-universal-set': (src, got, old) => {
    if (!/فن/.test(src) || !/مجموعة\{\s*ش\s*\}|(?<!\p{L})شش(?!\p{L})/u.test(src)) return false;
    const now = venns(JSON.parse(got));
    if (!now.length || !now.every(v => v.U && v.U.length)) return false;
    if (old === null) return true; // de87e05 failed on this source (shading of مجموعة{ع} with three «sets»)
    const was = venns(JSON.parse(old, (k, v) => v && typeof v === 'object' && Array.isArray(v.items) && 'pos' in v ? v.items : v));
    return was.length === now.length && was.every((v, i) => v.n === Math.min(3, now[i].n + 1) && v.U === null);
  },
};

// known: {srcId: reason} for real sources whose warnings were reviewed (a real problem of the source or of
// the drawing, written down and left as it is; docs/COMPATIBILITY.md). report: filled with counts and ids only.
export function suite(label, sources, expected, { known = {}, report = {} } = {}) {
  const name = show(sources, label);
  const seen = Object.fromEntries(Object.keys(INTENDED).map(k => [k, 0]));
  test(`${label}: same tree as the live engine, byte for byte, except documented fixes (${sources.length})`, t => {
    const bad = [];
    sources.forEach((src, i) => {
      let got; try { got = JSON.stringify(toEngine(parse(src, { maxDepth: Infinity })), WITH_ARRAY_POS); } catch (e) { got = 'ERR ' + e.message + ' @' + e.offset; }
      if (got === expected[i]) return;
      const old = expected[i].startsWith('ERR ') ? null : expected[i];
      const why = !got.startsWith('ERR ') && Object.keys(INTENDED).find(k => INTENDED[k](src, got, old));
      if (why) seen[why]++; else bad.push(name(i));
    });
    report.intended = seen; report.unexplained = bad.length;
    assert.deepEqual(bad, []);
    t.diagnostic(`intended differences ${JSON.stringify(seen)}`);
  });
  test(`${label}: the core AST has no font code points`, () => {
    sources.forEach((src, i) => { let a; try { a = parse(src); } catch { return; } assert.ok(!FONT_CODES.test(JSON.stringify(a)), name(i)); });
  });
  test(`${label}: modernize keeps the mathematics`, () => {
    sources.forEach((src, i) => { let m; try { m = modernize(src); } catch { return; } assert.ok(sameMath(parse(src), parse(m.source)), name(i)); });
  });
  // meaning: an old source (written with خط/متجه for the segment/ray) read with meaning 'legacy' means the same
  // as its modernized form read today. Old sources are made from today's by the inverse renaming.
  const roles = ast => { const r = []; walk(ast, n => { if (n.role) r.push(`${n.o0}:${n.role}`); }); return r; };
  test(`${label}: meaning — legacy roles survive modernize, and the old spelling comes back to today's`, () => {
    const bad = [];
    sources.forEach((src, i) => {
      let now; try { now = parse(src); } catch { return; }
      const old = src.replace(/قطعة\.مستقيمة(?=\{)/g, 'خط').replace(/شعاع(?=\{)/g, 'متجه');
      if (old === src) return;
      const m = modernize(old, { meaning: 'legacy' });
      const before = parse(old, { meaning: 'legacy' }), after = parse(m.source);
      const same = JSON.stringify(roles(before).map(x => x.split(':')[1])) === JSON.stringify(roles(after).map(x => x.split(':')[1]));
      if (!same || !sameMath(now, after) || (m.source !== src && !m.notes.length)) bad.push(name(i));
    });
    assert.deepEqual(bad, []);
  });
  test(`${label}: no warnings on real sources, except the reviewed ones`, t => {
    const w = [], hit = new Set();
    sources.forEach((src, i) => { const d = validate(src).diagnostics.filter(x => x.severity === 'warning'); if (!d.length) return;
      const id = srcId(src); if (known[id]) { hit.add(id); return; } w.push(`${name(i)} ${d.map(x => x.code).join(',')}`); });
    report.warnings = { reviewed: hit.size, unexplained: w.length };
    assert.deepEqual(w, []);
    assert.deepEqual(Object.keys(known).filter(id => !hit.has(id)), [], 'a reviewed warning is gone: update the list');
    t.diagnostic(`reviewed warnings ${hit.size}`);
  });
}

