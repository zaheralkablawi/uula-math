// SPDX-License-Identifier: UNLICENSED
import { table } from '../table.js';
import { parse as coreParse, RaqeemError, commands } from '../index.js';
import { P } from '../parser/core.js';
import { normalizeMap, joinRows } from '../source.js';
import { CMD_RENAME } from '../commands.js';
import { depthOf } from '../ast.js';
import { nesting } from '../limits.js';
// Adapter for the UULA Arabic Math renderer (src/arabic-eq/index.html).
// The core AST is font-free; that renderer draws some signs with private-use glyphs of the
// UULA Sans / Mazeri fonts. toEngine() turns a core AST into the exact tree the renderer expects.
// This is the ONLY place in raqeem-core that knows font code points.

const LG_KEEP = new Set(['أ','ا','إ','آ']);
function LG(ch){ const c=MATHLETTER[ch]; if (c==null) return ch; if (LG_KEEP.has(ch)) return String.fromCharCode(0xE000+c); /* the booklet's hooked math alef (Mazeri glyph), Zaher's choice */ return ch==='\u0001' ? 'جـ' : ch==='ه' ? 'هـ' : ch; }
const mathDigits = t => t.replace(/[٠-٩]/g, d=>String.fromCharCode(0xE030+'٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[,،٫]/g, String.fromCharCode(0xE02C));
const TAILED=table({'س':0xE073,'ش':0xE074,'ص':0xE075,'ح':0xE072,'ع':0x1EE4F,'ن':0x1EE4D,'ل':0x1EE4B,'ں':0x1EE5D,'ٯ':0x1EE5F});
const MATHWORD=table({'سس':0x73,'شش':0x74,'صص':0x75,'حح':0x72,'جا':0x65,'جتا':0x66,'ظا':0x67,'ظتا':0x68,'قا':0x69,'قتا':0x6A,'نق':0x6B,'المجاور':0xF3,'المقابل':0xF4,'الوتر':0xF9});
const MATHLETTER=table({'ا':0x41,'أ':0x41,'إ':0x41,'آ':0x41,'ب':0x42,'ت':0x43,'ث':0x44,'ج':0x46,'\u0001':0x45,'ح':0x48,'خ':0x47,'د':0x49,'ذ':0x4E,'ر':0x4C,'ز':0x4D,'س':0x4F,'ش':0x50,'ص':0x51,'ض':0x52,'ط':0x53,'ظ':0x54,'ع':0x55,'غ':0x56,'ف':0x57,'ق':0x58,'ك':0x59,'ل':0x5A,'م':0x2CF,'ن':0x5D,'ه':0x60,'و':0x61,'ي':0x62,'ى':0x62,'ء':0x4A});
const TAILX=table({'م':'\uFEE3','ك':'\uFEDB'});

const ENGINE = table({
  num: s => mathDigits(s),
  var: s => LG(s === 'جـ' ? '\u0001' : s),
  fn:  s => String.fromCharCode(0xE000 + MATHWORD[s]),
});

// keys the renderer does not know: cmd (the command name as written), role (what that name means) and expr
// (a plotted formula as written)
const CORE_ONLY = (k, v) => k === 'cmd' || k === 'role' || (k === 'expr' && typeof v.f === 'function');

/** Map one core node (and its children) to the renderer's encoding. Pure: returns new objects. */
function toEngine(v) {
  if (Array.isArray(v)) { const a = v.map(toEngine); if (v.pos !== undefined) a.pos = v.pos; return a; } // an empty group keeps where it was typed: the editor draws a box there
  if (!v || typeof v !== 'object') return v;
  if (v.t === 'txt' && v.k === 'set') {
    const g = TAILED[v.s];
    if (g) return { ...v, s: String.fromCodePoint(g), k: 'word' };
    if (TAILX[v.s]) return { t: 'tailx', ch: v.s };
    return { ...v, s: LG(v.s), k: 'word' };
  }
  if (v.t === 'repdec') return { ...v, a: mathDigits(v.a), b: mathDigits(v.b) }; // repeating decimal: digits as glyphs
  if (v.t === 'txt' && ENGINE[v.k]) return { ...v, s: ENGINE[v.k](v.s), k: v.k === 'num' ? 'num' : 'word' };
  const o = {};
  for (const k of Object.keys(v)) if (!CORE_ONLY(k, v)) o[k] = toEngine(v[k]);
  return o;
}

// ---- the renderer's parser (the live tool reads every source through these, 0.4.5) ----
// The renderer expects an Error with .message and .pos (the offset its «اذهب إلى مكان الخطأ» selects).
const MAXDEPTH = 100;
const toEngineError = e => { if (!(e instanceof RaqeemError)) return e; const r = new Error(e.message); r.pos = e.offset ?? null; r.code = e.code; return r; };

/** A whole source, as the renderer draws it: lines of nodes in its encoding. The renderer never had a length limit,
 *  so none is added here; the nesting limit is the core's (100, as in the tool since 0.4.2). */
function engineParse(source) {
  try { return toEngine(coreParse(source, { maxLength: Infinity, maxDepth: MAXDEPTH })); }
  catch (e) { throw toEngineError(e); }
}

/** One piece the renderer builds itself (a number on an axis, a label, a row of a vertical operation): read as a
 *  single line, without line splitting, like the renderer's own reader did. Throws on anything it cannot read; the
 *  renderer then draws the piece as plain text. */
function engineInline(piece) {
  const s = normalizeMap(String(piece)).s;
  // brackets first, before any recursion: 20000 « ( » must be refused, not overflow the stack (0.4.6)
  if (nesting(s) > MAXDEPTH) throw depthError();
  const nodes = new P(s, { notes: [], maxDepth: MAXDEPTH }).seq(null);
  // then the tree: س^٢^٢… or س/٢/٢… nest without brackets
  if (depthOf(nodes).depth > MAXDEPTH) throw depthError();
  return toEngine(nodes);
}
function depthError() {
  const e = new Error(`المعادلة متداخلة أكثر من الحد (${MAXDEPTH} مستوى)؛ قسّمها إلى أجزاء`);
  e.pos = null; e.code = 'E_LIMIT_DEPTH'; return e;
}

/** Old command names written in saved toolbar settings, rewritten to today's (the core's CMD_RENAME). */
const renameCmds = s => typeof s === 'string' ? CMD_RENAME.reduce((t, [a, b]) => t.split(a).join(b), s) : s;
/** Every command name the core reads (for the «هل تقصد…» warning). */
const commandNames = () => commands().map(c => c.name);

export { toEngine, engineParse, engineInline, renameCmds, commandNames, joinRows };
