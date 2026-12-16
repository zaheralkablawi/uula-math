// SPDX-License-Identifier: UNLICENSED
// A lookup table keyed by words from the source. It has no prototype, so a written word such as «constructor»
// or «__proto__» finds nothing instead of an Object method; and it is frozen.
const table = o => Object.freeze(Object.assign(Object.create(null), o));
export { table };
