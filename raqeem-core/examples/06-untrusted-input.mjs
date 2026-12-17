// Sources from users or from an AI model: set limits, never let the parser throw past you.
// Run: node examples/06-untrusted-input.mjs
import assert from 'node:assert/strict';
import { tryParse, parse, RaqeemError, DEFAULTS } from 'raqeem-core';

assert.deepEqual(DEFAULTS, { maxLength: 100000, maxDepth: 100, meaning: 'current' });

// stricter limits for a chat box
const opts = { maxLength: 2000, maxDepth: 40 };
assert.equal(tryParse('س'.repeat(3000), opts).error.code, 'E_LIMIT_LENGTH');
assert.equal(tryParse('('.repeat(50) + 'س' + ')'.repeat(50), opts).error.code, 'E_LIMIT_DEPTH');
assert.equal(tryParse('س' + '^٢'.repeat(50), opts).error.code, 'E_LIMIT_DEPTH'); // nesting without brackets

// parse() throws RaqeemError; every field is plain data (toJSON)
try { parse('كسر{١}٢'); assert.fail('should throw'); }
catch (e) {
  assert.ok(e instanceof RaqeemError);
  assert.equal(e.code, 'E_EXPECTED_GROUP');
  assert.deepEqual(Object.keys(e.toJSON()).sort(), ['code', 'column', 'line', 'message', 'offset']);
}

// a non-string is an input error, not a crash
assert.equal(tryParse(42).error.code, 'E_INPUT_TYPE');

// a plotted formula is read by a small arithmetic reader (no eval); forms it cannot draw correctly are refused
assert.equal(tryParse('تمثيل.بياني{ص = جذر[٠]{س}}').error.code, 'E_GRAPH_EXPRESSION');

console.log('06-untrusted-input: ok');
