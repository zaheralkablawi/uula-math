// Every example in the documentation is executable.
//  - ```raqeem blocks in README.md and docs/*.md: the whole block parses, and validate() reports
//    nothing above info level (no error, no warning).
//  - ```raqeem-invalid blocks: the first line is an error code, the rest must fail with exactly it.
//  - examples/*.mjs: each runnable example exits 0 (they assert their own output).
// docs/COMMANDS.md is generated (npm run build:docs) and checked by npm run check:docs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { tryParse, validate, CODES } from '../src/index.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const files = ['README.md', ...fs.readdirSync(path.join(root, 'docs')).filter(f => f.endsWith('.md')).map(f => 'docs/' + f)];

function blocks(file) {
  const text = fs.readFileSync(path.join(root, file), 'utf8').replace(/\r\n/g, '\n');
  const out = [], re = /^```(raqeem(?:-invalid)?)[ \t]*\n([\s\S]*?)^```[ \t]*$/gm;
  let m;
  while ((m = re.exec(text))) out.push({ kind: m[1], body: m[2].replace(/\n$/, ''), line: text.slice(0, m.index).split('\n').length });
  return out;
}

for (const file of files) {
  const bs = blocks(file);
  if (!bs.length) continue;
  test(`${file}: ${bs.length} examples`, () => {
    for (const b of bs) {
      const where = `${file}:${b.line}`;
      if (b.kind === 'raqeem') {
        const r = tryParse(b.body);
        assert.ok(r.ok, `${where} does not parse: ${r.ok ? '' : r.error.code + ' ' + r.error.message}\n${b.body}`);
        const bad = validate(b.body).diagnostics.filter(d => d.severity !== 'info');
        assert.deepEqual(bad.map(d => `${d.code} ${d.message}`), [], `${where} has diagnostics\n${b.body}`);
      } else {
        const nl = b.body.indexOf('\n');
        const want = b.body.slice(0, nl).trim(), src = b.body.slice(nl + 1);
        assert.ok(Object.values(CODES).includes(want), `${where}: unknown code ${want}`);
        const r = tryParse(src);
        assert.ok(!r.ok, `${where} should fail with ${want}\n${src}`);
        assert.equal(r.error.code, want, `${where}\n${src}`);
      }
    }
  });
}

const exDir = path.join(root, 'examples');
for (const f of fs.existsSync(exDir) ? fs.readdirSync(exDir).filter(f => f.endsWith('.mjs')).sort() : []) {
  test(`examples/${f} runs`, () => {
    const r = spawnSync(process.execPath, [path.join(exDir, f)], { encoding: 'utf8', cwd: root });
    assert.equal(r.status, 0, r.stderr || r.stdout);
  });
}
