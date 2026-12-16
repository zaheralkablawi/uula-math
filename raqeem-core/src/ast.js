// SPDX-License-Identifier: UNLICENSED
// Helpers over the AST. The node kinds are documented in docs/AST.md.
//
// Shape: a document is an array of lines; a line is an array of nodes; a node is a plain object
// whose `t` names its kind. Children sit in arrays under kind-specific keys (c, n, d, sup, rows …).
// Every node made from the source carries o0/o1 (UTF-16 offsets in the source) and, when it was
// written as a command, `cmd` (the name as written, old names included).

const POSITION_KEYS = new Set(['o0', 'o1']);
// role is what the written name says (segment, ray …): the drawing is the same, so sameMath ignores it.
const SOURCE_KEYS = new Set(['o0', 'o1', 'cmd', 'role']);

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
 *  mathematics have in common. Functions (compiled graphs) are dropped; their formula stays in expr. */
function semantic(ast, drop = SOURCE_KEYS) {
  if (Array.isArray(ast)) return ast.map(x => semantic(x, drop));
  if (!ast || typeof ast !== 'object') return typeof ast === 'function' ? undefined : ast;
  const o = {};
  for (const k of Object.keys(ast)) if (!drop.has(k) && typeof ast[k] !== 'function') o[k] = semantic(ast[k], drop);
  return o;
}

/** Same mathematics? (compares semantic copies) */
const sameMath = (a, b) => JSON.stringify(semantic(a)) === JSON.stringify(semantic(b));

/** Add `role` to nodes written with a name that says what the drawing means (role: name → meaning; legacyOf:
 *  node → its meaning in an old source when that differs, or null). */
function annotateRoles(ast, role, legacyOf) {
  walk(ast, n => { if (n.cmd) { const r = (legacyOf && legacyOf(n)) || (Object.hasOwn(role, n.cmd) ? role[n.cmd] : null); if (r) n.role = r; } });
  return ast;
}

export { annotateRoles, walk, semantic, sameMath, POSITION_KEYS, SOURCE_KEYS };
