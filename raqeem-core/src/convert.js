// SPDX-License-Identifier: UNLICENSED
// Source-to-source conversion. modernize() rewrites legacy spellings to the current ones and keeps
// everything else byte for byte. It never guesses: names whose meaning changed (AMBIGUOUS) are left unless the
// caller says the source is old (meaning: 'legacy'), and a rewrite that needs a guess is left with a note.
import { LEGACY, LEGACY_TOKENS, EXPLICIT, legacyRoleOf } from './commands.js';
import { walk } from './ast.js';

/**
 * @param {string} source
 * @param {Array} ast  parse(source)
 * @param {{meaning?:'current'|'legacy'}} [options]
 * @returns {{source:string, changes:Array<{offset:number, from:string, to:string}>, notes:Array<{offset:number, name:string, message:string}>}}
 */
function modernize(source, ast, { meaning = 'current' } = {}) {
  const edits = [], notes = [];
  walk(ast, n => {
    if (n.o0 == null) return;
    if (n.cmd === 'عمودي' && source.startsWith(n.cmd, n.o0)) { // addition or subtraction: said by the signs of the rows
      const to = verticalName(n.rows);
      if (to) edits.push({ offset: n.o0, from: n.cmd, to });
      else notes.push({ offset: n.o0, name: n.cmd, message: 'عمودي بلا إشارة واحدة (+ أو −) في صفوفه: تُرك كما هو' });
    }
    else if (n.cmd && meaning === 'legacy' && legacyRoleOf(n) && source.startsWith(n.cmd, n.o0)) {
      if (Object.hasOwn(EXPLICIT, n.cmd)) edits.push({ offset: n.o0, from: n.cmd, to: EXPLICIT[n.cmd] });
      else notes.push({ offset: n.o0, name: n.cmd, message: `«${n.cmd}» على نقطتين في مصدر قديم يعني شعاعًا، ولا اسم صريح له بهذا الشكل: تُرك كما هو` });
    }
    else if (n.cmd && Object.hasOwn(LEGACY, n.cmd) && source.startsWith(n.cmd, n.o0)) edits.push({ offset: n.o0, from: n.cmd, to: LEGACY[n.cmd] });
    else if (n.t === 'txt') {
      const written = source.slice(n.o0, n.o1);
      if (Object.hasOwn(LEGACY_TOKENS, written)) edits.push({ offset: n.o0, from: written, to: LEGACY_TOKENS[written] });
    }
  });
  walk(ast, n => { // ≥؟ (old books) → تحقق{≥}: the relation is the only child, the ؟ right after it
    const r = n.t === 'qover' && n.cmd === undefined && n.c && n.c[0];
    if (r && r.o0 != null && source[r.o1] === '؟') edits.push({ offset: r.o0, from: source.slice(r.o0, r.o1 + 1), to: `تحقق{${source.slice(r.o0, r.o1)}}` });
  });
  edits.sort((a, b) => a.offset - b.offset);
  const parts = []; let at = 0; // left to right, in one pass (slicing the whole text at every edit was quadratic)
  for (const e of edits) { // overlapping edits cannot happen (a name ends before its group)
    if (e.offset < at) throw new Error('modernize: overlapping edits at ' + e.offset); // a bug, reported, not skipped
    parts.push(source.slice(at, e.offset), e.to); at = e.offset + e.from.length;
  }
  parts.push(source.slice(at));
  return { source: parts.join(''), changes: edits, notes };
}

// عمودي{…} (old name of both vertical operations): جمع.رأسي when every signed row has +, طرح.رأسي when every one
// has − (or -), otherwise null (mixed or no sign: the name stays and a note says why).
function verticalName(rows) {
  const signs = new Set(String(rows || '').split(/[;؛\n]/).map(r => r.trim()).filter(r => /^[+−-]/.test(r)).map(r => r[0] === '+' ? '+' : '−'));
  return signs.size !== 1 ? null : signs.has('+') ? 'جمع.رأسي' : 'طرح.رأسي';
}

export { modernize, verticalName };
