// Parse a source, look at the tree, and walk it.
// Run: node examples/01-parse.mjs
import assert from 'node:assert/strict';
import { parse, tryParse, semantic, walk } from 'raqeem-core';

// 1) parse: an array of lines; each line is an array of nodes (docs/AST.md)
const ast = parse('كسر{١}{٢} + س^{٢}');
assert.equal(ast.length, 1);
assert.deepEqual(ast[0].map(n => n.t), ['frac', 'space', 'txt', 'space', 'scr']);

// every node carries its place in the source: o0..o1 (UTF-16 offsets)
const plus = ast[0][2];
assert.deepEqual([plus.s, plus.k, plus.o0, plus.o1], ['+', 'bin', 10, 11]);

// 2) semantic: the same tree without positions, for storing or comparing
assert.deepEqual(semantic(parse('س^{٢}')), [[
  { t: 'scr', base: [{ t: 'txt', s: 'س', k: 'var' }], sup: [{ t: 'txt', s: '٢', k: 'num' }] },
]]);

// Latin and Persian digits become Hindi digits in the tree; '.' between digits becomes '٫'
assert.equal(semantic(parse('3.5'))[0][0].s, '٣٫٥');

// 3) walk: visit every node; return false to skip a node's children
const kinds = [];
walk(parse('جذر{س + ١} = ٣'), node => { kinds.push(node.t === 'txt' ? node.k : node.t); });
assert.deepEqual(kinds.filter(k => k !== 'space'), ['root', 'var', 'bin', 'num', 'rel', 'num']);

// 4) tryParse: no exception, a result object
const bad = tryParse('جذر{س');
assert.equal(bad.ok, false);
assert.equal(bad.error.code, 'E_UNCLOSED_BRACE');
assert.deepEqual([bad.error.line, bad.error.column], [1, 4]);

console.log('01-parse: ok');
