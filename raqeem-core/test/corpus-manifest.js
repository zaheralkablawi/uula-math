// SPDX-License-Identifier: UNLICENSED
// Writes manifest.json for a private corpus folder: node test/corpus-manifest.js <folder> <oracle commit>
// Run it once when the fixtures are made (or remade from a new oracle), then keep it with them.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { readGz } from './helpers.js';

const [dir, oracle] = process.argv.slice(2);
if (!dir || !oracle) { console.error('usage: node test/corpus-manifest.js <folder> <oracle commit>'); process.exit(2); }
const sources = 'corpus-sources.json.gz', engine = `corpus-engine-${oracle}.json.gz`, files = {};
for (const name of [sources, engine]) {
  const p = path.join(dir, name), b = fs.readFileSync(p);
  files[name] = { bytes: b.length, sha256: crypto.createHash('sha256').update(b).digest('hex') };
}
const count = readGz(path.join(dir, sources)).length;
fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify({ format: 1, oracle, count, sources, engine, files }, null, 2) + '\n');
console.log(`manifest.json: ${count} equations, oracle ${oracle}`);
