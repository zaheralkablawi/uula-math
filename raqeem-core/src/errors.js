// SPDX-License-Identifier: UNLICENSED
// Structured errors and diagnostics. Messages are Arabic (the language's users); codes are stable
// identifiers for programs (they are part of the public API: renaming one is a breaking change).

const CODES = Object.freeze({
  SYNTAX: 'E_SYNTAX',               // the parser could not read the source (message says why, offset says where)
  LIMIT_LENGTH: 'E_LIMIT_LENGTH',   // the source is longer than options.maxLength
  LIMIT_DEPTH: 'E_LIMIT_DEPTH',     // brackets nested deeper than options.maxDepth
  INPUT_TYPE: 'E_INPUT_TYPE',       // the source is not a string
  UNKNOWN_COMMAND: 'W_UNKNOWN_COMMAND', // name{…} where name is no command: drawn as plain text
  LEGACY_NAME: 'I_LEGACY_NAME',     // an old name that still works; a current one exists
  AMBIGUOUS_NAME: 'I_AMBIGUOUS_NAME', // a name whose meaning changed (متجه): read it with care
});

/** 1-based line and column of a UTF-16 offset in source. */
function lineCol(source, offset) {
  if (offset == null || typeof source !== 'string') return { line: null, column: null };
  const before = source.slice(0, Math.max(0, Math.min(offset, source.length)));
  const nl = before.lastIndexOf('\n');
  return { line: before.split('\n').length, column: offset - nl };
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
    Object.assign(this, lineCol(source, offset));
  }
  toJSON() { return { code: this.code, message: this.message, offset: this.offset, line: this.line, column: this.column }; }
}

/** A diagnostic: what validate() returns for each finding. */
function diagnostic(severity, code, message, source, offset = null, extra = {}) {
  return { severity, code, message, offset, ...lineCol(source, offset), ...extra };
}

export { CODES, RaqeemError, diagnostic, lineCol };
