// The command table: for autocomplete, toolbars and «did you mean».
// Run: node examples/07-commands.mjs
import assert from 'node:assert/strict';
import { commands } from 'raqeem-core';

const all = commands();
assert.equal(all.length, 95);
const current = all.filter(c => c.current);
const byName = Object.fromEntries(all.map(c => [c.name, c]));

assert.equal(byName['كسر'].current, true);
assert.equal(byName['مجموع'].current, false);         // old name, still read
assert.equal(byName['مجموع'].replacedBy, 'جمع');
assert.equal(byName['متجه'].ambiguous, true);         // meaning changed on 2026-12-16

// autocomplete: current names only, by prefix
const complete = prefix => current.map(c => c.name).filter(n => n.startsWith(prefix)).sort();
assert.ok(complete('جمع').includes('جمع.رأسي'));

console.log(`07-commands: ok (${all.length} names, ${current.length} current)`);
