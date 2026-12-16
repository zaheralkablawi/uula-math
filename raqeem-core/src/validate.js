// SPDX-License-Identifier: UNLICENSED
// Checks that never change what is drawn: they only report.
import { CODES, RaqeemError, diagnostic } from './errors.js';
import { CMDS, LEGACY, LEGACY_TOKENS, AMBIGUOUS, EXPLICIT, legacyRoleOf } from './commands.js';
import { walk } from './ast.js';
import { verticalName } from './convert.js';

const NAMES = [...new Set(CMDS.map(c => c[0]).filter(c => !c.startsWith('\\')))]
  .concat(['أقواس', 'رسم', 'تمييز', 'تحقق', 'قبعة', 'تكرار', 'مجموعة', 'محاذاة', 'قيمة.معيارية']);

function editDistance(a, b) {
  const d = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) {
    let prev = d[0]; d[0] = i;
    for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = t; }
  }
  return d[b.length];
}
const NAME_SET = new Set(NAMES);
const nearest = w => NAMES.map(n => [editDistance(w, n), n]).sort((a, b) => a[0] - b[0])[0];

/** Visit every array of sibling nodes (a line, a group's children …). */
function eachRow(ast, fn) {
  const go = v => { if (Array.isArray(v)) { if (v.some(x => x && typeof x.t === 'string')) fn(v); v.forEach(go); }
    else if (v && typeof v === 'object') Object.values(v).forEach(go); };
  go(ast);
}

/**
 * Findings for an AST already parsed from source.
 * @returns {Array} diagnostics (warnings and information; errors come from parsing)
 */
function lint(ast, source, { meaning = 'current' } = {}) {
  const out = [];
  eachRow(ast, row => row.forEach((n, i) => {
    const nx = row[i + 1];
    if (!n || n.t !== 'txt' || n.plain || !nx || nx.t !== 'paren' || nx.o !== '{') return;
    const word = n.k === 'word' && /^[\p{L}.]{2,}$/u.test(n.s) ? n.s : null;
    const latex = n.k === 'sym' && n.s === '\\';
    if (!word && !latex) return;
    const name = latex ? '\\' + ((row[i + 1] && row[i + 1].s) || '') : word;
    const near = word && nearest(word);
    out.push(diagnostic('warning', CODES.UNKNOWN_COMMAND, `أمر غير معروف «${name}» يُرسم نصًا` + (near && near[0] <= 2 ? `؛ هل تقصد «${near[1]}»؟` : ''),
      source, n.o0 ?? null, near && near[0] <= 2 ? { suggestion: near[1] } : {}));
  }));
  eachRow(ast, row => row.forEach((n, i) => { // كسر {١}{٢}: a command name cut from its brace by spaces is a word
    const sp = row[i + 1], br = row[i + 2];
    if (n && n.t === 'txt' && n.k === 'word' && !n.plain && n.s.length > 1 && NAME_SET.has(n.s) && sp && sp.t === 'space' && br && br.t === 'paren' && (br.o === '{' || br.o === '['))
      out.push(diagnostic('warning', CODES.SPACED_COMMAND, `«${n.s}» يُرسم كلمةً لأن بعده مسافة؛ للأمر اكتب «${n.s}${br.o}» بلا مسافة`, source, n.o0 ?? null, { suggestion: n.s + br.o }));
  }));
  eachRow(ast, row => row.forEach((n, i) => { // \alpha … : a backslash and a word, no brace
    const nx = row[i + 1];
    if (n && n.t === 'txt' && n.k === 'sym' && n.s === '\\' && nx && nx.t === 'txt' && nx.k === 'word')
      out.push(diagnostic('warning', CODES.UNKNOWN_COMMAND, `أمر غير معروف «\\${nx.s}» يُرسم نصًا`, source, n.o0 ?? null));
  }));
  walk(ast, n => {
    if (n.cmd === 'عمودي') { const to = verticalName(n.rows); // جمع.رأسي or طرح.رأسي, said by the signs of the rows
      out.push(diagnostic('info', CODES.LEGACY_NAME, `«عمودي» اسم قديم يعمل؛ الاسم الحالي ${to ? `«${to}»` : '«جمع.رأسي» أو «طرح.رأسي»'}`, source, n.o0 ?? null, to ? { suggestion: to } : {})); }
    else if (n.cmd && Object.hasOwn(LEGACY, n.cmd)) out.push(diagnostic('info', CODES.LEGACY_NAME, `«${n.cmd}» اسم قديم يعمل؛ الاسم الحالي «${LEGACY[n.cmd]}»`, source, n.o0 ?? null, { suggestion: LEGACY[n.cmd] }));
    if (n.cmd && Object.hasOwn(AMBIGUOUS, n.cmd)) {
      if (meaning !== 'legacy') out.push(diagnostic('info', CODES.AMBIGUOUS_NAME, AMBIGUOUS[n.cmd], source, n.o0 ?? null));
      else if (legacyRoleOf(n)) { // on two points in an old source: the segment or the ray (else it means what it means now)
        const to = Object.hasOwn(EXPLICIT, n.cmd) ? EXPLICIT[n.cmd] : null;
        out.push(diagnostic('info', CODES.LEGACY_NAME, to ? `«${n.cmd}» على نقطتين في مصدر قديم يعني ما يكتب الآن «${to}»`
          : `«${n.cmd}» على نقطتين في مصدر قديم يعني شعاعًا، ولا اسم صريح له بهذا الشكل`, source, n.o0 ?? null, to ? { suggestion: to } : {}));
      }
    }
    if (n.t === 'txt' && n.o0 != null && typeof source === 'string') {
      const written = source.slice(n.o0, n.o1);
      if (Object.hasOwn(LEGACY_TOKENS, written)) out.push(diagnostic('info', CODES.LEGACY_NAME, `«${written}» صيغة قديمة تعمل؛ الحالية «${LEGACY_TOKENS[written]}»`, source, n.o0, { suggestion: LEGACY_TOKENS[written] }));
    }
  });
  return out.sort((a, b) => (a.offset ?? 0) - (b.offset ?? 0));
}

/**
 * Validate source.
 * @param {string} source
 * @param {(src:string)=>{ast:any, notes:Array}} readFn  the library's reader, with the caller's options
 * @param {{meaning?:'current'|'legacy'}} [options]
 * @returns {{valid:boolean, diagnostics:Array}}
 */
function validate(source, readFn, options) {
  let ast, notes;
  try { ({ ast, notes } = readFn(source)); }
  catch (e) {
    if (!(e instanceof RaqeemError)) throw e; // a bug, not a finding: never hidden
    return { valid: false, diagnostics: [diagnostic('error', e.code, e.message, source, e.offset)] };
  }
  const blockNotes = notes.map(n => diagnostic('warning', n.code, n.message, source, n.pos));
  return { valid: true, diagnostics: lint(ast, source, options).concat(blockNotes).sort((a, b) => (a.offset ?? 0) - (b.offset ?? 0)) };
}

export { validate, lint, editDistance };
