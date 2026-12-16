// SPDX-License-Identifier: UNLICENSED
// 0.3.0: a block line or value that is not drawn as written is reported (W_IGNORED_LINE / W_IGNORED_VALUE)
// at the place it is written. The drawing does not change: these are warnings only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CODES, parse, validate } from '../src/index.js';

const W = (src) => validate(src).diagnostics.filter(d => d.code === CODES.IGNORED_LINE || d.code === CODES.IGNORED_VALUE)
  .map(d => [d.code, src.slice(d.offset, d.offset + 6)]);
const L = CODES.IGNORED_LINE, V = CODES.IGNORED_VALUE;

test('notes: each one points at the piece it is about', () => {
  for (const [src, want] of [
    ['فن{س : ١ ; ص : ٢ ; ع : ٣ ; ل : ٤}', [[L, 'ل : ٤}']]],
    ['فن{س : ١ ; توزيع : ب}', [[V, 'ب}']]],
    ['مخطط.سهمي{س : ١ ; ص : ٢ ; ع : ٣ ; ١ → ٢}', [[L, 'ع : ٣ '], [L, '١ → ٢}']]],
    ['خط.أعداد{−٣ < س < ٣ ; كلام}', [[L, 'كلام}']]],
    ['خط.أعداد{−٣ < س < ٣ ; نقطة : ١ ، ب}', [[V, 'ب}']]],
    ['خط.أعداد{ب}', [[V, 'ب}']]],
    ['تمثيل.بياني{ص = س ; تدريج : ب}', [[V, 'ب}']]],
    ['مدرج.تكراري{فئات : ١، ٢، ٣ ; تكرار : ٤، ب ; أحمر : ٣}', [[V, 'تكرار '], [L, 'أحمر :']]],
    ['انتشار{نقاط : (١ ، ٢) ، (ب ، ٣)}', [[V, 'نقاط :']]],
    ['منحنى.طبيعي{ميو : ٠ ; سيجما : ١ ; تظليل : ب}', [[V, 'تظليل ']]],
    ['أعمدة{أسماء : أ، ب ; قيم : ١، ٢ ; ج : ٣}', [[L, 'ج : ٣}']]],
    ['قائمة.مرتبة{١، ٢ ; وسيط ; ٠ : لا}', [[L, 'وسيط ;'], [V, '٠ : لا']]],
  ]) assert.deepEqual(W(src), want, src);
});

test('notes: equal lines get their own places; a later line is found after an earlier one', () => {
  const src = 'مدرج.تكراري{فئات : ١، ٢ ; أ : ١ ; أ : ١}';
  const at = validate(src).diagnostics.map(d => d.offset);
  assert.deepEqual(at, [src.indexOf('أ : ١'), src.lastIndexOf('أ : ١')]);
});

test('notes: on the second line of a source, inside نص{$…$}, and with the right line/column', () => {
  const d = validate('س\nفن{س : ١ ; توزيع : ب}').diagnostics[0];
  assert.equal(d.line, 2); assert.equal(d.column, 20);
  const src = 'نص{انظر $فن{س : ١ ; توزيع : ب}$}';
  assert.equal(validate(src).diagnostics[0].offset, src.indexOf('ب}'));
});

test('notes: the drawing is unchanged, and good blocks have none', () => {
  const sets = src => parse(src)[0][0].sets.map(s => s.name);
  assert.deepEqual(sets('فن{س : ١ ; ص : ٢ ; ع : ٣ ; ل : ٤}'), sets('فن{س : ١ ; ص : ٢ ; ع : ٣}')); // the 4th set was never drawn
  for (const src of ['فن{س : ١ ; ص : ٢}', 'خط.أعداد{−٣ < س < ٤ ; تظليل −١ ≤ س < ٢ ; نقطة : ٣/٤ ; تقسيم : ٤ ; أرقام}',
    'مدرج.تكراري{فئات : ١٠، ٢٠، ٣٠ ; تكرار : ٤، ٦}', 'قطاعات{أ : ٩٠ ; ب : ٢٧٠}', 'أعمدة{أ : ١ ; ب : ٢}',
    'تمثيل.بياني{ص = س ; تدريج : ١}', 'قائمة.مرتبة{١، ٢، ٣ ; ٢ : الوسيط}'])
    assert.deepEqual(validate(src).diagnostics, [], src);
});

test('notes: placeholders of the visual editor (عدد، العناصر …) are a template, not a mistake', () => {
  assert.deepEqual(validate('خط.أعداد{عدد < س < عدد ; أرقام}').diagnostics, []);
});
