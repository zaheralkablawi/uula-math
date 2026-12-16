// SPDX-License-Identifier: UNLICENSED
// raqeem-core public API. Everything exported here is covered by SemVer (docs/API.md);
// anything imported from other files is internal and may change without notice.
import { parse as parseLines } from './parser/core.js';
import { CODES, SYNTAX_CODES, ParseError, RaqeemError } from './errors.js';
import { validate as validateWith, lint } from './validate.js';
import { modernize as modernizeWith } from './convert.js';
import { CMDS, LEGACY, LEGACY_TOKENS, AMBIGUOUS, ROLE, LEGACY_ROLE } from './commands.js';
import { annotateRoles, walk, semantic, sameMath } from './ast.js';

const VERSION = '0.2.0';
const DEFAULTS = Object.freeze({ maxLength: 100000, maxDepth: 100, meaning: 'current' });
const MEANINGS = ['current', 'legacy'];

/** Deepest bracket nesting ( { [ in source; escaped \{ \} are drawn braces, not groups. */
function nesting(source) {
  let d = 0, max = 0;
  for (let i = 0; i < source.length; i++) {
    const c = source[i]; if (source[i - 1] === '\\') continue;
    if (c === '{' || c === '(' || c === '[') { if (++d > max) max = d; }
    else if (c === '}' || c === ')' || c === ']') d = Math.max(0, d - 1);
  }
  return max;
}

/**
 * Parse Raqeem source into an AST: an array of lines, each an array of nodes (docs/AST.md).
 * @param {string} source
 * @param {{maxLength?:number, maxDepth?:number, meaning?:'current'|'legacy'}} [options]
 *   meaning: how to read names whose meaning changed (متجه، خط; docs/COMPATIBILITY.md). 'current' (default)
 *   gives them today's meaning; 'legacy' the meaning of sources written before 2026-12-16. Only `role` differs.
 * @throws {RaqeemError} E_INPUT_TYPE, E_LIMIT_LENGTH, E_LIMIT_DEPTH, or a syntax code (SYNTAX_CODES; error.syntax is true)
 */
function parse(source, options = {}) {
  const { maxLength, maxDepth, meaning } = { ...DEFAULTS, ...options };
  if (typeof source !== 'string') throw new RaqeemError(CODES.INPUT_TYPE, 'المدخل يجب أن يكون نصًا');
  if (!MEANINGS.includes(meaning)) throw new RaqeemError(CODES.INPUT_TYPE, `الخيار meaning يكون ${MEANINGS.join(' أو ')}`);
  if (source.length > maxLength) throw new RaqeemError(CODES.LIMIT_LENGTH, `النص أطول من الحد (${maxLength} حرف)`, { offset: maxLength, source });
  if (nesting(source) > maxDepth) throw new RaqeemError(CODES.LIMIT_DEPTH, `المعادلة متداخلة أكثر من الحد (${maxDepth} مستوى)؛ قسّمها إلى أجزاء`, { source });
  let ast;
  try { ast = parseLines(source); }
  catch (e) {
    // the parser reports a reading problem as a ParseError (with its code); anything else is a bug and is rethrown
    if (e instanceof ParseError) throw new RaqeemError(e.code, e.message, { offset: e.pos, source });
    throw e;
  }
  return annotateRoles(ast, ROLE, meaning === 'legacy' ? LEGACY_ROLE : null);
}

/** Like parse, but never throws a RaqeemError: {ok:true, ast} or {ok:false, error}. */
function tryParse(source, options) {
  try { return { ok: true, ast: parse(source, options) }; }
  catch (e) { if (e instanceof RaqeemError) return { ok: false, error: e }; throw e; }
}

/** Errors, warnings and notes for source, without drawing. {valid, diagnostics} */
const validate = (source, options = {}) => validateWith(source, s => parse(s, options), options);

/** Rewrite legacy spellings to current ones (same mathematics). {source, changes, notes}
 *  With {meaning:'legacy'} the ambiguous names are also rewritten to the explicit ones (خط → قطعة.مستقيمة,
 *  متجه → شعاع): only do this for sources written before 2026-12-16. */
const modernize = (source, options = {}) => modernizeWith(source, parse(source, options), options);

/** The command table, for editors and tooling: [{name, kind, current, replacedBy?, role?, legacyRole?, ambiguous?}] */
function commands() {
  return CMDS.map(([name, kind]) => ({ name, kind, current: !LEGACY[name], ...(LEGACY[name] ? { replacedBy: LEGACY[name] } : {}),
    ...(ROLE[name] ? { role: ROLE[name] } : {}), ...(LEGACY_ROLE[name] ? { legacyRole: LEGACY_ROLE[name] } : {}), ...(AMBIGUOUS[name] ? { ambiguous: true } : {}) }));
}

export { VERSION, DEFAULTS, parse, tryParse, validate, lint, modernize, commands, walk, semantic, sameMath, RaqeemError, CODES, SYNTAX_CODES, LEGACY, LEGACY_TOKENS };
