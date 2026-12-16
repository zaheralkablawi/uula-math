// Backward compatibility: the engine of the live tool (commit de87e05) is the oracle.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import { parse, modernize, validate, sameMath, CODES } from '../src/index.js';
import { toEngine } from '../src/adapters/engine.js';
import { readGz, fixture, FONT_CODES, corpusDir } from './helpers.js';

// arrays carry `pos` (where an empty group was typed); JSON would drop it, so it is written out
const WITH_ARRAY_POS = (k, v) => Array.isArray(v) && v.pos !== undefined ? { pos: v.pos, items: [...v] } : v;

function suite(label, sources, expected) {
  test(`${label}: same tree as the live engine, byte for byte (${sources.length})`, () => {
    const bad = [];
    sources.forEach((src, i) => {
      let got; try { got = JSON.stringify(toEngine(parse(src, { maxDepth: Infinity })), WITH_ARRAY_POS); } catch (e) { got = 'ERR ' + e.message + ' @' + e.offset; }
      if (got !== expected[i]) bad.push(src);
    });
    assert.deepEqual(bad, []);
  });
  test(`${label}: the core AST has no font code points`, () => {
    for (const src of sources) { let a; try { a = parse(src); } catch { continue; } assert.doesNotMatch(JSON.stringify(a), FONT_CODES, src); }
  });
  test(`${label}: modernize keeps the mathematics`, () => {
    for (const src of sources) { let m; try { m = modernize(src); } catch { continue; } assert.ok(sameMath(parse(src), parse(m.source)), src); }
  });
  test(`${label}: no unknown-command warnings on real sources`, () => {
    const w = sources.filter(s => validate(s).diagnostics.some(d => d.code === CODES.UNKNOWN_COMMAND));
    assert.deepEqual(w, []);
  });
}

suite('reference examples', readGz(fixture('reference-sources.json.gz')), readGz(fixture('reference-engine-de87e05.json.gz')));

const src = corpusDir && path.join(corpusDir, 'corpus-sources.json.gz');
if (src && fs.existsSync(src)) suite('book corpus', readGz(src), readGz(path.join(corpusDir, 'corpus-engine-de87e05.json.gz')));
else test('book corpus', { skip: 'RAQEEM_CORPUS is not set: the 5535 book equations are not in the repository' }, () => {});
