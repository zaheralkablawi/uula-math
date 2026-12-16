/** Limits shared by the public parse() and the tool adapter (internal; not part of the public API). */

/** Deepest bracket nesting ( { [ in source; escaped \{ \} are drawn braces, not groups. Counting runs before
 *  parsing, so a deeply bracketed input is refused without recursing (no RangeError). */
function nesting(source) {
  let d = 0, max = 0;
  for (let i = 0; i < source.length; i++) {
    const c = source[i]; if (source[i - 1] === '\\') continue;
    if (c === '{' || c === '(' || c === '[') { if (++d > max) max = d; }
    else if (c === '}' || c === ')' || c === ']') d = Math.max(0, d - 1);
  }
  return max;
}

export { nesting };
