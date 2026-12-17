// raqeem-core/engine: the adapter UULA Arabic Math draws with (font glyph codes). Other renderers do not need it.
// Run: node examples/08-engine-adapter.mjs
import assert from 'node:assert/strict';
import { parse } from 'raqeem-core';
import { toEngine, engineParse, engineInline, commandNames } from 'raqeem-core/engine';

// the core tree is font-free; the engine tree uses the tool's private-use glyphs
const core = parse('مجموعة{س}')[0][0];
assert.deepEqual([core.t, core.s, core.k], ['txt', 'س', 'set']);
const eng = toEngine(parse('مجموعة{س}'))[0][0];
assert.equal(eng.s.codePointAt(0), 0xE073);

// engineParse = what the live tool does with a whole source; errors carry .pos for «go to the error»
assert.deepEqual(engineParse('س + ١'), toEngine(parse('س + ١')));
try { engineParse('جذر{س'); assert.fail(); } catch (e) { assert.equal(e.code, 'E_UNCLOSED_BRACE'); assert.equal(e.pos, 3); }

// engineInline = one piece the renderer reads itself (an axis number, a label); limits checked before reading
assert.equal(engineInline('٣').length, 1);
assert.throws(() => engineInline('('.repeat(20000)), e => e.code === 'E_LIMIT_DEPTH');

assert.equal(commandNames().length, 95);
console.log('08-engine-adapter: ok');
