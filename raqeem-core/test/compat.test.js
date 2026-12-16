// Backward compatibility: the engine of the live tool (commit de87e05) is the oracle.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import { parse, modernize, validate, sameMath } from '../src/index.js';
import { toEngine } from '../src/adapters/engine.js';
import { readGz, fixture, FONT_CODES, corpusDir } from './helpers.js';

// arrays carry `pos` (where an empty group was typed); JSON would drop it, so it is written out
const WITH_ARRAY_POS = (k, v) => Array.isArray(v) && v.pos !== undefined ? { pos: v.pos, items: [...v] } : v;

// Intended differences from the oracle: bugs of de87e05 fixed on purpose (CHANGELOG 0.2.0, docs/COMPATIBILITY.md).
// A source that differs must be explained by one of these rules, and the rule checks what changed, not only where.
const NO_POS = (k, v) => k === 'o0' || k === 'o1' ? undefined : (v && typeof v === 'object' && Array.isArray(v.items) && 'pos' in v ? v.items : v);
const venns = tree => tree.flat(Infinity).filter(n => n && n.t === 'venn');
const INTENDED = {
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

function suite(label, sources, expected) {
  const seen = Object.fromEntries(Object.keys(INTENDED).map(k => [k, 0]));
  test(`${label}: same tree as the live engine, byte for byte, except documented fixes (${sources.length})`, t => {
    const bad = [];
    sources.forEach((src, i) => {
      let got; try { got = JSON.stringify(toEngine(parse(src, { maxDepth: Infinity })), WITH_ARRAY_POS); } catch (e) { got = 'ERR ' + e.message + ' @' + e.offset; }
      if (got === expected[i]) return;
      const old = expected[i].startsWith('ERR ') ? null : expected[i];
      const why = !got.startsWith('ERR ') && Object.keys(INTENDED).find(k => INTENDED[k](src, got, old));
      if (why) seen[why]++; else bad.push(src);
    });
    assert.deepEqual(bad, []);
    t.diagnostic(`intended differences ${JSON.stringify(seen)}`);
  });
  test(`${label}: the core AST has no font code points`, () => {
    for (const src of sources) { let a; try { a = parse(src); } catch { continue; } assert.doesNotMatch(JSON.stringify(a), FONT_CODES, src); }
  });
  test(`${label}: modernize keeps the mathematics`, () => {
    for (const src of sources) { let m; try { m = modernize(src); } catch { continue; } assert.ok(sameMath(parse(src), parse(m.source)), src); }
  });
  test(`${label}: no warnings (unknown or spaced command) on real sources`, () => {
    const w = sources.filter(s => validate(s).diagnostics.some(d => d.severity === 'warning'));
    assert.deepEqual(w, []);
  });
}

suite('reference examples', readGz(fixture('reference-sources.json.gz')), readGz(fixture('reference-engine-de87e05.json.gz')));

const src = corpusDir && path.join(corpusDir, 'corpus-sources.json.gz');
if (src && fs.existsSync(src)) suite('book corpus', readGz(src), readGz(path.join(corpusDir, 'corpus-engine-de87e05.json.gz')));
else test('book corpus', { skip: 'RAQEEM_CORPUS is not set: the 5535 book equations are not in the repository' }, () => {});
