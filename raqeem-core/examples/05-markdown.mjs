// Check the Raqeem inside a Markdown source (UULA's book format: $…$ inline, ```aeq blocks).
// The extraction is application code, not part of the library: a few lines like these.
// Run: node examples/05-markdown.mjs
import assert from 'node:assert/strict';
import { validate } from 'raqeem-core';

function raqeemIn(md) {
  const out = [], fence = /^```aeq[ \t]*\n([\s\S]*?)^```[ \t]*$/gm;
  let m;
  while ((m = fence.exec(md))) out.push({ src: m[1].replace(/\n$/, ''), at: m.index + 7 });
  const prose = md.replace(fence, s => ' '.repeat(s.length)); // keep offsets
  const inline = /\$([^$\n]+)\$/g;
  while ((m = inline.exec(prose))) out.push({ src: m[1], at: m.index + 1 });
  return out.sort((a, b) => a.at - b.at);
}

const md = [
  '## مثال',
  'حل المعادلة $٢س + ٣ = ٧$ فنجد $س = ٢$.',
  '```aeq',
  'كسر{س}{٢} = ٤',
  'س = ٨',
  '```',
  'وهذا خطأ: $جذر{س$',
].join('\n');

const found = raqeemIn(md);
assert.deepEqual(found.map(f => f.src), ['٢س + ٣ = ٧', 'س = ٢', 'كسر{س}{٢} = ٤\nس = ٨', 'جذر{س']);

const problems = found
  .map(f => ({ ...f, d: validate(f.src).diagnostics.filter(d => d.severity !== 'info') }))
  .filter(f => f.d.length)
  .map(f => ({ at: f.at + (f.d[0].offset ?? 0), code: f.d[0].code }));
assert.deepEqual(problems.map(p => p.code), ['E_UNCLOSED_BRACE']);
assert.equal(md.slice(problems[0].at - 3, problems[0].at + 1), 'جذر{'); // the unclosed { , found in the Markdown file

console.log('05-markdown: ok');
