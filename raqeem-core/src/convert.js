// SPDX-License-Identifier: UNLICENSED
// Source-to-source conversion. modernize() rewrites legacy spellings to the current ones and keeps
// everything else byte for byte. It never guesses: names whose meaning changed (AMBIGUOUS) are left.
import { LEGACY, LEGACY_TOKENS } from './commands.js';
import { walk } from './ast.js';

/**
 * @param {string} source
 * @param {Array} ast  parse(source)
 * @returns {{source:string, changes:Array<{offset:number, from:string, to:string}>}}
 */
function modernize(source, ast) {
  const edits = [];
  walk(ast, n => {
    if (n.o0 == null) return;
    if (n.cmd && LEGACY[n.cmd] && source.startsWith(n.cmd, n.o0)) edits.push({ offset: n.o0, from: n.cmd, to: LEGACY[n.cmd] });
    else if (n.t === 'txt') {
      const written = source.slice(n.o0, n.o1);
      if (LEGACY_TOKENS[written]) edits.push({ offset: n.o0, from: written, to: LEGACY_TOKENS[written] });
    }
  });
  walk(ast, n => { // ≥؟ (old books) → تحقق{≥}: the relation is the only child, the ؟ right after it
    const r = n.t === 'qover' && n.cmd === undefined && n.c && n.c[0];
    if (r && r.o0 != null && source[r.o1] === '؟') edits.push({ offset: r.o0, from: source.slice(r.o0, r.o1 + 1), to: `تحقق{${source.slice(r.o0, r.o1)}}` });
  });
  edits.sort((a, b) => b.offset - a.offset);
  let out = source, last = Infinity; const applied = [];
  for (const e of edits) { // right to left, so earlier offsets stay valid; overlapping edits cannot happen (a name ends before its group)
    if (e.offset + e.from.length > last) throw new Error('modernize: overlapping edits at ' + e.offset); // a bug, reported, not skipped
    out = out.slice(0, e.offset) + e.to + out.slice(e.offset + e.from.length); last = e.offset; applied.push(e);
  }
  return { source: out, changes: applied.reverse() };
}

export { modernize };
