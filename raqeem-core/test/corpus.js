// SPDX-License-Identifier: UNLICENSED
// The private book corpus (5535 equations of the UULA books) checked against the live engine.
//   RAQEEM_CORPUS=/path/to/fixtures npm run test:corpus
// The folder holds corpus-sources.json.gz, corpus-engine-<commit>.json.gz and manifest.json (sizes and SHA-256
// of both, made by test/corpus-manifest.js). It is never committed: the books are not ours to publish.
// Without RAQEEM_CORPUS, or with files that do not match the manifest, this run FAILS (it is never skipped).
// RAQEEM_CORPUS_REPORT=file.json writes a report that holds counts and hashes only, safe to share.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { suite } from './compat-suite.js';
import { readGz, corpusDir } from './helpers.js';
import { VERSION } from '../src/index.js';
const known = JSON.parse(fs.readFileSync(new URL('./corpus-known.json', import.meta.url), 'utf8'));

const sha = p => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const report = { raqeemCore: VERSION, corpus: null, date: new Date().toISOString().slice(0, 10) };

function load() {
  if (!corpusDir) return { error: 'RAQEEM_CORPUS is not set: point it at the private corpus folder (see README.md)' };
  const mf = path.join(corpusDir, 'manifest.json');
  if (!fs.existsSync(mf)) return { error: `no manifest.json in ${corpusDir}: make it with node test/corpus-manifest.js` };
  const m = JSON.parse(fs.readFileSync(mf, 'utf8'));
  for (const [name, f] of Object.entries(m.files)) {
    const p = path.join(corpusDir, name);
    if (!fs.existsSync(p)) return { error: `missing ${name}` };
    if (sha(p) !== f.sha256) return { error: `${name} does not match manifest.json (SHA-256)` };
  }
  const sources = readGz(path.join(corpusDir, m.sources)), expected = readGz(path.join(corpusDir, m.engine));
  if (sources.length !== m.count || expected.length !== m.count) return { error: `expected ${m.count} equations, found ${sources.length}/${expected.length}` };
  report.corpus = { count: m.count, oracle: m.oracle, sources: m.files[m.sources].sha256 };
  return { sources, expected };
}

const c = load();
test('book corpus: the private fixtures are there and match their manifest', () => assert.equal(c.error, undefined, c.error));
if (!c.error) suite('book corpus', c.sources, c.expected, { known: known.warnings, report });
after(() => { if (process.env.RAQEEM_CORPUS_REPORT) fs.writeFileSync(process.env.RAQEEM_CORPUS_REPORT, JSON.stringify(report, null, 2) + '\n'); });
