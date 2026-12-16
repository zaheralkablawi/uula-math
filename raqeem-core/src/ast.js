// SPDX-License-Identifier: UNLICENSED
// Helpers over the AST. The node kinds are documented in docs/AST.md.
//
// Shape: a document is an array of lines; a line is an array of nodes; a node is a plain object
// whose `t` names its kind. Children sit in arrays under kind-specific keys (c, n, d, sup, rows …).
// Every node made from the source carries o0/o1 (UTF-16 offsets in the source) and, when it was
// written as a command, `cmd` (the name as written, old names included).

const POSITION_KEYS = new Set(['o0', 'o1']);
// What says how the mathematics was written, not what it is: positions and the name as written. role (segment,
// ray, overline …) is the meaning, so it stays: two sources that draw the same but mean different things are not
// the same mathematics (0.4.1: role was dropped, and خط{أ ب} read today and read as an old source compared equal).
const SOURCE_KEYS = new Set(['o0', 'o1', 'cmd']);

/** Depth-first visit of every node. visit(node, parent, key) may return false to skip children. */
function walk(ast, visit) {
  const go = (v, parent, key) => {
    if (Array.isArray(v)) { v.forEach((x, i) => go(x, v, i)); return; }
    if (!v || typeof v !== 'object') return;
    if (typeof v.t === 'string' && visit(v, parent, key) === false) return;
    for (const k of Object.keys(v)) if (v[k] && typeof v[k] === 'object') go(v[k], v, k);
  };
  go(ast, null, null);
}

/** A copy without source information (positions, command names): what two spellings of the same
 *  mathematics have in common, meaning (role) included. Functions (compiled graphs) are dropped; their formula stays in expr. */
function semantic(ast, drop = SOURCE_KEYS) {
  if (Array.isArray(ast)) return ast.map(x => semantic(x, drop));
  if (!ast || typeof ast !== 'object') return typeof ast === 'function' ? undefined : ast;
  const o = {};
  for (const k of Object.keys(ast)) if (!drop.has(k) && typeof ast[k] !== 'function') o[k] = semantic(ast[k], drop);
  return o;
}

/** Same mathematics? (compares semantic copies) */
const sameMath = (a, b) => JSON.stringify(semantic(a)) === JSON.stringify(semantic(b));

/** Add `role` to nodes written with a name that says what the drawing means (role: node → meaning or null; legacyOf:
 *  node → its meaning in an old source when that differs, or null). */
function annotateRoles(ast, role, legacyOf) {
  walk(ast, n => { if (n.cmd) { const r = (legacyOf && legacyOf(n)) || role(n); if (r) n.role = r; } });
  return ast;
}

/** How deep the structures of a tree go, without recursion: {depth, at}. depth counts the structures a node is
 *  inside (a node at the top of a line is 0), so it is the bracket nesting when every structure has its braces;
 *  at is the source offset of the first node found at the deepest place (or null). Structures can also nest
 *  without brackets (س^٢^٢^٢…, س/٢/٢…), which is why parse() checks this and not only the brackets. */
function depthOf(ast) {
  let depth = 0, at = null; const stack = [[ast, -1]];
  while (stack.length) {
    const [v, d] = stack.pop();
    if (Array.isArray(v)) { for (const x of v) stack.push([x, d]); continue; }
    if (!v || typeof v !== 'object') continue;
    const nd = typeof v.t === 'string' ? d + 1 : d;
    if (nd > depth) { depth = nd; at = v.o0 ?? at; }
    for (const k of Object.keys(v)) { const x = v[k]; if (x && typeof x === 'object') stack.push([x, nd]); }
  }
  return { depth, at };
}

export { depthOf, annotateRoles, walk, semantic, sameMath, POSITION_KEYS, SOURCE_KEYS };
