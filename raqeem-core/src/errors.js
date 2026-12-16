// SPDX-License-Identifier: UNLICENSED
// Structured errors and diagnostics. Messages are Arabic (the language's users); codes are stable
// identifiers for programs (they are part of the public API: renaming one is a breaking change).

const CODES = Object.freeze({
  // the source could not be read (parse throws; message says why, offset says where)
  EXPECTED_GROUP: 'E_EXPECTED_GROUP',     // a command without its { … }: كسر ٣
  UNCLOSED_BRACE: 'E_UNCLOSED_BRACE',     // { opened and never closed
  UNEXPECTED_BRACE: 'E_UNEXPECTED_BRACE', // } with no { before it
  UNCLOSED_BRACKET: 'E_UNCLOSED_BRACKET', // [ opened and never closed (optional argument: جذر[٣]{…})
  MISSING_SCRIPT: 'E_MISSING_SCRIPT',     // ^ or _ with nothing after it
  QUICK_FRACTION: 'E_QUICK_FRACTION',     // / with no numerator or no denominator
  GRAPH_EXPRESSION: 'E_GRAPH_EXPRESSION', // a function, equation or inequality of a graph that cannot be read or drawn
  UNKNOWN_SET: 'E_UNKNOWN_SET',           // shading of a Venn diagram names a set the diagram does not have
  BLOCK_CONTENT: 'E_BLOCK_CONTENT',       // a block (فن، مخطط.سهمي، شجرة…) misses what it needs to be drawn
  SYNTAX: 'E_SYNTAX',                     // reserved: a reading problem with no finer code (none in 0.2.0)
  // limits and input (parse throws)
  LIMIT_LENGTH: 'E_LIMIT_LENGTH',   // the source is longer than options.maxLength
  LIMIT_DEPTH: 'E_LIMIT_DEPTH',     // brackets nested deeper than options.maxDepth
  INPUT_TYPE: 'E_INPUT_TYPE',       // the source is not a string
  // findings of validate() (warnings and notes: the source is still drawn)
  UNKNOWN_COMMAND: 'W_UNKNOWN_COMMAND', // name{…} where name is no command: drawn as plain text
  IGNORED_LINE: 'W_IGNORED_LINE',       // a line of a block body that was not understood (or is over a limit) and is not drawn
  MATH_AS_TEXT: 'W_MATH_AS_TEXT',       // math that could not be read (نص{$…$}, a block label) and is drawn as plain text
  IGNORED_VALUE: 'W_IGNORED_VALUE',     // a value in a block that is not a number (or is out of range): dropped or replaced
  SPACED_COMMAND: 'W_SPACED_COMMAND',   // a command name, a space, then { or [: drawn as a word and brackets (كسر {١}{٢})
  LEGACY_NAME: 'I_LEGACY_NAME',     // an old name that still works; a current one exists
  AMBIGUOUS_NAME: 'I_AMBIGUOUS_NAME', // a name whose meaning changed (متجه، خط): read it with care
});

// Codes for a source that cannot be read: all of them are syntax errors (one category, finer reasons).
const SYNTAX_CODES = Object.freeze(['EXPECTED_GROUP', 'UNCLOSED_BRACE', 'UNEXPECTED_BRACE', 'UNCLOSED_BRACKET', 'MISSING_SCRIPT',
  'QUICK_FRACTION', 'GRAPH_EXPRESSION', 'UNKNOWN_SET', 'BLOCK_CONTENT', 'SYNTAX'].map(k => CODES[k]));

/** Internal: what the parser throws for a source it cannot read (index.js turns it into a RaqeemError). */
class ParseError extends Error {
  constructor(code, message, pos) { super(message); this.name = 'ParseError'; this.code = code; this.pos = pos ?? null; }
}

/** Internal: a limit passed inside a piece read on its own (نص{$…$}, a block label). Not a ParseError on purpose:
 *  the pieces turn ParseErrors into text with a note, and a limit must stop the whole parse (0.4.2). */
class LimitError extends Error {
  constructor(code, message, pos) { super(message); this.name = 'LimitError'; this.code = code; this.pos = pos ?? null; }
}

// The line starts of the last source asked about: validate() asks once per diagnostic, and counting the
// lines again each time was quadratic on long sources.
let lines = { source: null, starts: null };
function lineStarts(source) {
  if (lines.source !== source) { const a = [0]; for (let i = source.indexOf('\n'); i >= 0; i = source.indexOf('\n', i + 1)) a.push(i + 1); lines = { source, starts: a }; }
  return lines.starts;
}
/** 1-based line and column of a UTF-16 offset in source. */
function lineCol(source, offset) {
  if (offset == null || typeof source !== 'string') return { line: null, column: null };
  const o = Math.max(0, Math.min(offset, source.length)), a = lineStarts(source);
  let lo = 0, hi = a.length - 1; // the last line start at or before o
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (a[m] <= o) lo = m; else hi = m - 1; }
  return { line: lo + 1, column: offset - (a[lo] - 1) };
}

class RaqeemError extends Error {
  /**
   * @param {string} code    one of CODES
   * @param {string} message Arabic, for people
   * @param {{offset?:number|null, source?:string}} [where]
   */
  constructor(code, message, { offset = null, source } = {}) {
    super(message);
    this.name = 'RaqeemError';
    this.code = code;
    this.offset = offset;
    this.syntax = SYNTAX_CODES.includes(code); // true when the source itself cannot be read
    Object.assign(this, lineCol(source, offset));
  }
  toJSON() { return { code: this.code, message: this.message, offset: this.offset, line: this.line, column: this.column }; }
}

/** A diagnostic: what validate() returns for each finding. */
function diagnostic(severity, code, message, source, offset = null, extra = {}) {
  return { severity, code, message, offset, ...lineCol(source, offset), ...extra };
}

export { CODES, SYNTAX_CODES, ParseError, LimitError, RaqeemError, diagnostic, lineCol };
