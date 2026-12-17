// What an editor does on every keystroke: validate, then underline each diagnostic.
// Run: node examples/02-editor-diagnostics.mjs
import assert from 'node:assert/strict';
import { validate } from 'raqeem-core';

// a syntax error stops reading: one error, with line and column (from 1)
let r = validate('س = ١\nجذر{س');
assert.equal(r.valid, false);
assert.deepEqual(r.diagnostics.map(d => [d.severity, d.code, d.line, d.column]), [['error', 'E_UNCLOSED_BRACE', 2, 4]]);

// warnings do not make a source invalid: it still draws
r = validate('كسرر{١}{٢}');
assert.equal(r.valid, true);
const w = r.diagnostics[0];
assert.equal(w.code, 'W_UNKNOWN_COMMAND');
assert.equal(w.suggestion, 'كسر'); // «هل تقصد كسر؟»

r = validate('كسر {١}{٢}');
assert.deepEqual(r.diagnostics.map(d => d.code), ['W_SPACED_COMMAND']);

// old names work; they are reported as info with today's name
r = validate('سس ∩ صص');
assert.equal(r.valid, true);
assert.deepEqual(r.diagnostics.map(d => [d.severity, d.code, d.suggestion]),
  [['info', 'I_LEGACY_NAME', 'مجموعة{س}'], ['info', 'I_LEGACY_NAME', 'مجموعة{ص}']]);

// inside a block, a line that is not understood is a warning at that line
r = validate('خط.أعداد{\n−٣ < س < ٤\nتقسيم : ٤٠\n}');
assert.equal(r.valid, true);
assert.deepEqual(r.diagnostics.map(d => [d.code, d.line]), [['W_IGNORED_VALUE', 3]]);

// turning a diagnostic into an editor marker (offsets are UTF-16 code units, as in JavaScript strings)
const toMarker = d => ({ from: d.offset ?? 0, severity: d.severity, text: d.message + (d.suggestion ? ` (${d.suggestion})` : '') });
assert.equal(toMarker(validate('جذر{س').diagnostics[0]).from, 3);

console.log('02-editor-diagnostics: ok');
