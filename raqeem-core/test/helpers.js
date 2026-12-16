import fs from 'node:fs';
import zlib from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
export const readGz = p => JSON.parse(zlib.gunzipSync(fs.readFileSync(p)).toString('utf8'));
export const fixture = name => path.join(here, 'fixtures', name);
// Private-use and Arabic-math-alphabet code points: font glyphs, never allowed in the core AST
export const FONT_CODES = /[-\u{F0000}-\u{10FFFF}\u{1EE00}-\u{1EEFF}]/u;
// The book corpus is not in the repository (textbook content). Point RAQEEM_CORPUS at its folder.
export const corpusDir = process.env.RAQEEM_CORPUS || '';
