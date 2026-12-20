// Writes docs/COMMANDS.md: the catalogue of every command name that raqeem-core reads, generated from commands()
// and checked by parsing one example per command. The text of each entry (form, meaning, example) is written
// here by hand; the names, kinds, aliases and node types come from the library itself, so the catalogue cannot
// drift from the released version.
//   node scripts/docs-catalog.mjs           write docs/COMMANDS.md
//   node scripts/docs-catalog.mjs --check   fail if docs/COMMANDS.md differs, a command has no entry, or an example
//                                           does not parse to its node type without warnings (CI)
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { parse, validate, commands, VERSION } from '../src/index.js';

const here = dirname(fileURLToPath(import.meta.url));
const OUT = resolve(here, '../docs/COMMANDS.md');

// kind → [group, form, meaning, example]. The example uses the current name of the kind.
const K = {
  frac: ['أساسي', 'name{بسط}{مقام}', 'كسر', 'كسر{٣}{٤}'],
  root: ['أساسي', 'name[رتبة]?{ما تحت الجذر}', 'جذر تربيعي، أو نوني بالرتبة', 'جذر[٣]{٨}'],
  abs: ['أساسي', 'name{…}', 'قيمة مطلقة', 'مطلق{س − ٣}'],
  sum: ['حدود', 'name{أسفل}{أعلى}', 'مجموع Σ بحدين', 'جمع{ر = ١}{ن}'],
  int: ['حدود', 'name{أسفل}{أعلى}', 'تكامل محدد', 'تكامل{٠}{١}'],
  lim: ['حدود', 'name{…}', 'نهاية: ما يُكتب تحت «نها»', 'نها{س ← ٣}'],
  comb: ['عدّ', 'name{ن}{ر}', 'توافيق (ق)', 'توافيق{٥}{٢}'],
  perm: ['عدّ', 'name{ن}{ر}', 'تباديل (ل)', 'تباديل{٥}{٢}'],
  binom: ['عدّ', 'name{ن}{ر}', 'توافيق بالأقواس (ن فوق ر)', 'توافيق.أقواس{٥}{٢}'],
  bar: ['علامات فوق', 'name{…}', 'خط فوق؛ `قطعة.مستقيمة` قطعة مستقيمة بين نقطتين', 'قطعة.مستقيمة{أ ب}'],
  vec: ['علامات فوق', 'name{…}', '`شعاع` شعاع، `متجه` متجه (سهم فوق)', 'شعاع{أ ب}'],
  vecr: ['علامات فوق', 'name{…}', 'متجه بسهم إلى اليمين', 'متجه.يمين{أ ب}'],
  vecb: ['علامات تحت', 'name{…}', 'متجه بسهم تحت', 'متجه.تحت{أ ب}'],
  vecrb: ['علامات تحت', 'name{…}', 'متجه بسهم إلى اليمين تحت', 'متجه.يمين.تحت{أ ب}'],
  line: ['علامات فوق', 'name{…}', 'مستقيم (سهمان فوق)', 'مستقيم{أ ب}'],
  lineb: ['علامات تحت', 'name{…}', 'مستقيم تحت', 'مستقيم.تحت{أ ب}'],
  arc: ['علامات فوق', 'name{…}', 'قوس فوق', 'قوس{أ ب}'],
  arcb: ['علامات تحت', 'name{…}', 'قوس تحت', 'قوس.تحت{أ ب}'],
  angle: ['علامات فوق', 'name{…}', 'زاوية: علامة الزاوية فوق الحروف', 'زاوية{أ ب جـ}'],
  angleb: ['علامات تحت', 'name{…}', 'علامة الزاوية تحت', 'زاوية.تحت{أ ب جـ}'],
  triu: ['علامات فوق', 'name{…}', 'مثلث: علامة المثلث فوق الحروف', 'مثلث{أ ب جـ}'],
  trid: ['علامات تحت', 'name{…}', 'علامة المثلث تحت', 'مثلث.تحت{أ ب جـ}'],
  under: ['علامات تحت', 'name{…}', 'خط تحت (تسطير)', 'تسطير{٥}'],
  over: ['علامات فوق', 'name{تحت}{فوق}', 'كتابة صغيرة فوق كتابة', 'فوق{س}{٢}'],
  box: ['إحاطة', 'name{…}', 'مربع حول الناتج', 'مربع{١٢}'],
  circ: ['إحاطة', 'name{…}', 'دائرة حول عدد أو حرف', 'دائرة{٣}'],
  circf: ['إحاطة', 'name{…}', 'دائرة ملونة', 'دائرة.ملونة{٣}'],
  strike: ['إحاطة', 'name{العدد}{الناتج}', 'شطب، والناتج الصغير فوق', 'شطب{٦}{٣}'],
  strikeb: ['إحاطة', 'name{العدد}{الناتج}', 'شطب، والناتج الصغير تحت', 'شطب.تحت{٦}{٣}'],
  brt: ['أقواس وأسهم', 'name{…}{كتابة}', 'حاصرة فوق والكتابة فوقها', 'حاصرة.فوق{س + ص}{٥}'],
  brb: ['أقواس وأسهم', 'name{…}{كتابة}', 'حاصرة تحت', 'حاصرة.تحت{س + ص}{٥}'],
  brr: ['أقواس وأسهم', 'name{…}{كتابة}', 'حاصرة يمين', 'حاصرة.يمين{س + ص}{٥}'],
  brl: ['أقواس وأسهم', 'name{…}{كتابة}', 'حاصرة يسار', 'حاصرة.يسار{س + ص}{٥}'],
  xarr: ['أقواس وأسهم', 'name{كتابة}', 'سهم ← والكتابة فوقه', 'سهم{×٢}'],
  xarrr: ['أقواس وأسهم', 'name{كتابة}', 'سهم → والكتابة فوقه', 'سهم.يمين{×٢}'],
  xarrb: ['أقواس وأسهم', 'name{كتابة}', 'سهم ← والكتابة تحته', 'سهم.تحت{×٢}'],
  xarrrb: ['أقواس وأسهم', 'name{كتابة}', 'سهم → والكتابة تحته', 'سهم.يمين.تحت{×٢}'],
  color: ['تنسيق', 'name{لون}{…}', 'لون: اسم لون، `#hex`، `rgb()`', 'لون{أحمر}{س}'],
  size: ['تنسيق', 'name{نقاط}{…}', 'حجم الخط بالنقاط', 'حجم{١٨}{س}'],
  wt: ['تنسيق', 'name{سماكة}{…}', 'سماكة الخط (100–900)', 'سماكة{700}{س}'],
  lfont: ['تنسيق', 'name{خط}{…}', 'نوع الخط: نسخ، علا، رموز', 'بخط{نسخ}{ع}'],
  plain: ['تنسيق', 'name{نص خام}', 'كلمات عادية؛ وما بين `$…$` داخلها رياضيات', 'نص{حجم الكرة}'],
  mathify: ['تنسيق', 'name{نص خام}', 'كلمات تُرسم بشكل الحروف الرياضية', 'رمز{ص}'],
  space: ['تنسيق', 'name{سم}', 'فراغ بعرض محدد بالسنتيمتر', 'مسافة{١}'],
  mat: ['شبكات', 'name{صف ; صف}، الخلايا بـ &', 'مصفوفة [ ]', 'مصفوفة{١ & ٢ ; ٣ & ٤}'],
  det: ['شبكات', 'name{صف ; صف}', 'محدد | |', 'محدد{١ & ٢ ; ٣ & ٤}'],
  arr: ['شبكات', 'name{صف ; صف}', 'أعداد مرتبة بلا أقواس', 'ترتيب{١ & ٢ ; ٣ & ٤}'],
  sys: ['شبكات', 'name{معادلة ; معادلة}', 'نظام معادلات بحاصرة {', 'نظام{س + ص = ٥ ; س − ص = ١}'],
  cases: ['شبكات', 'name{قيمة & شرط ; …}', 'دالة متعددة القواعد', 'قواعد{س & س ≥ ٠ ; −س & س < ٠}'],
  tbl: ['جداول', 'name{صف ; صف}', 'جدول', 'جدول{س & ١ & ٢ ; ص & ٣ & ٥}'],
  tblh: ['جداول', 'name{صف ; صف}', 'جدول بصف عنوان', 'جدول.عنوان{س & ص ; ١ & ٢}'],
  tblv: ['جداول', 'name{صف ; صف}', 'جدول قيم (العمود الأول عنوان)', 'جدول.قيم{س & ١ & ٢ ; ص & ٣ & ٥}'],
  tbli: ['جداول', 'name{صف ; صف}', 'جدول بلا إطار خارجي', 'جدول.داخلي{١ & ٢ ; ٣ & ٤}'],
  vert: ['عمليات رأسية', 'name{أسطر}', 'جمع أو طرح رأسي (أسطر `^` للحمل، `+`/`−` للعملية، `=` للناتج)', 'جمع.رأسي{\n٤٧\n+٢٥\n=٧٢\n}'],
  vmul: ['عمليات رأسية', 'name{أسطر}', 'ضرب رأسي', 'ضرب.رأسي{\n٢٥\n×١٣\n=\n٧٥\n+٢٥٠\n=\n٣٢٥\n}'],
  ldiv: ['عمليات رأسية', 'name{أسطر}', 'قسمة مطولة: الناتج، ثم المقسوم & المقسوم عليه، ثم الطرح', 'قسمة{\n٢٥\n٧٥ & ٣\n−٦\n=١٥\n−١٥\n=٠\n}'],
  nline: ['رسوم', 'name{أسطر} أو name{n}', 'خط أعداد', 'خط.أعداد{\n−٣ < س < ٤\nأرقام\n}'],
  nline0: ['رسوم', 'name{n}', 'خط أعداد بلا أرقام (الصيغة القديمة)', 'خط.أعداد.فارغ{٥}'],
  plane: ['رسوم', 'name{أسطر} أو name{n}', 'مستوى إحداثي (الأسطر = `تمثيل.بياني`)', 'شبكة{٥}'],
  planen: ['رسوم', 'name{n}', 'مستوى إحداثي بأرقام', 'شبكة.مرقمة{٥}'],
  planex: ['رسوم', 'name{n}', 'مستوى إحداثي بلا شبكة', 'شبكة.خالية{٥}'],
  planep: ['رسوم', 'name{n}', 'الربع الأول', 'شبكة.موجبة{٥}'],
  planep0: ['رسوم', 'name{n}', 'الربع الأول بلا أرقام', 'شبكة.موجبة.فارغة{٥}'],
  planepx: ['رسوم', 'name{n}', 'الربع الأول بلا شبكة', 'شبكة.موجبة.خالية{٥}'],
  axes: ['رسوم', 'name{n}', 'محوران بلا شبكة', 'محاور{٥}'],
  axesx: ['رسوم', 'name{n}', 'محوران بلا أرقام', 'محاور.خالية{٥}'],
  axesp: ['رسوم', 'name{n}', 'محوران موجبان', 'محاور.موجبة{٥}'],
  axespx: ['رسوم', 'name{n}', 'محوران موجبان بلا أرقام', 'محاور.موجبة.خالية{٥}'],
};

// Forms read before the command table (src/parser/named.js and blocks/): not in commands(), listed by hand,
// each with an example that must parse to the stated node type.
const NAMED = [
  ['مجموعة{حرف}', 'الحرف المذيّل (حرف مجموعة)؛ القديم `سس` `صص`… مقبول', 'مجموعة{س} ∩ مجموعة{ص}', 'txt'],
  ['قبعة{…}', 'قبعة فوق القيمة المقدّرة (أو ص̂)', 'قبعة{ص}', 'hat'],
  ['تحقق{علاقة}', 'علاقة فوقها ؟ (أو `≥؟`)', 'تحقق{≥}', 'qover'],
  ['تكرار{n}', 'علامات التكرار في حزم خمسة', 'تكرار{٧}', 'tally'],
  ['تمييز{لون}?{…}', 'خلفية ملونة (أصفر افتراضيًا)', 'تمييز{٫}', 'hilite'],
  ['أقواس[.يمين[.يسار]]{…}', 'أقواس تمتد مع ما بداخلها: دائرية، مربعة، مجموعة، مطلق، معيار، زاوية، أرضية، سقف، بلا', 'أقواس.مربعة.دائرية{٢ ، ٥}', 'brk'],
  ['جدول.عنوان.قيم{…}', 'جدول بأي خليط من: عنوان، قيم، داخلي', 'جدول.عنوان.قيم{ & أ & ب ; س & ١ & ٢}', 'table'],
  ['محاذاة{جهة}', 'محاذاة هذا السطر وما بعده: يمين، يسار، وسط، يساوي', 'محاذاة{يساوي}', 'align'],
  ['مقاس{…}', 'مقاس خلية الجدول/المصفوفة: عرض n ، ارتفاع n (سم)، أعمدة متساوية ، صفوف متساوية', 'مقاس{عرض ٢ ، صفوف متساوية}', 'csize'],
  ['Q', 'Q الحمراء لأسئلة المذكرات', 'Q', 'qmark'],
  ['قيمة.معيارية', 'رمز القيمة المعيارية ں', 'قيمة.معيارية', 'txt'],
  ['فن{أسطر} / فن.ثلاثي{…}', 'شكل فن', 'فن{\nش : ١، ٢، ٣، ٤\nس : ١، ٢\nص : ٢، ٣\n}', 'venn'],
  ['مخطط.سهمي[.مستطيل]{أسطر}', 'مخطط سهمي لعلاقة', 'مخطط.سهمي{\nس : ١، ٢\nص : ٣، ٤\nالعلاقة : (١، ٣)، (٢، ٤)\n}', 'arrows2'],
  ['شجرة.احتمالات{أسطر}', 'شجرة احتمالات', 'شجرة.احتمالات{\nح : كسر{١}{٢}\nت : كسر{١}{٢}\n}', 'ptree'],
  ['تحليل.شجرة{أسطر}', 'تحليل إلى عوامل بالشجرة', 'تحليل.شجرة{\n٣٦\n٤ (٢ * ٢)\n٩ (٣ * ٣)\n}', 'ftree'],
  ['تحليل.رأسي{أسطر}', 'تحليل إلى عوامل بالأعمدة (سطر أقواس: قوس حول العوامل المتساوية، أقواس أس: بقوتها، أقواس ٢: كل زوج)', 'تحليل.رأسي{\n١٢ | ٢\n٦ | ٢\n٣ | ٣\n١\nأقواس\n}', 'factor'],
  ['تمثيل.بياني[.ربع.أول]{أسطر}', 'تمثيل بياني: دوال، متباينات، نقاط، تقارب', 'تمثيل.بياني{\nص = ٢س + ١\nشبكة\n−٣ ≤ س ≤ ٣\n−٥ ≤ ص ≤ ٧\nأرقام\n}', 'plot'],
  ['مدرج.تكراري{أسطر} (وتسعة مخططات أخرى)', 'مخططات إحصائية: مضلع.تكراري، منحنى.متجمع، أعمدة، خط.منكسر، انتشار، صندوق، قطاعات، دوارة، منحنى.طبيعي', 'مدرج.تكراري{\nفئات : ١٠ ، ٢٠ ، ٣٠\nتكرار : ٤ ، ٦\n}', 'chart'],
  ['قائمة.مرتبة{…}', 'قيم مرتبة بدوائر وأسماء', 'قائمة.مرتبة{١ ، ٣ ، ٥ ، ٧ ; ١ : الصغرى ; ٤ : الوسيط}', 'olist'],
  ['بطاقات.جبر{…} / ضرب.تبادلي{…}', 'بطاقات الجبر، والضرب التبادلي (تُقرأ؛ ليست في أدوات الواجهة)', 'بطاقات.جبر{س + ٣ ; س + ١}', 'tiles'],
];

const problems = [];
const one = (src, t) => {
  let ast; try { ast = parse(src); } catch (e) { problems.push(`${src.split('\n')[0]}: ${e.code}`); return; }
  const n = ast.flat();
  if (!n.some(x => x.t === t)) problems.push(`${src.split('\n')[0]}: no ${t} node (got ${n.map(x => x.t).join(',')})`);
  const w = validate(src).diagnostics.filter(d => d.severity !== 'info');
  if (w.length) problems.push(`${src.split('\n')[0]}: ${w.map(d => d.code).join(',')}`);
  return n.find(x => x.t === t);
};

const cmds = commands();
const byKind = new Map();
for (const c of cmds) { if (!byKind.has(c.kind)) byKind.set(c.kind, []); byKind.get(c.kind).push(c); }
for (const k of byKind.keys()) if (!K[k]) problems.push(`kind ${k} (${byKind.get(k).map(c => c.name).join(' ')}) has no entry in scripts/docs-catalog.mjs`);
for (const k of Object.keys(K)) if (!byKind.has(k)) problems.push(`entry ${k} is not a kind of this version`);

const esc = s => String(s).replace(/\|/g, '\\|');
const md = s => '`' + esc(s.replace(/\n/g, ' ⏎ ')) + '`';
const rows = [];
const groups = [...new Set(Object.values(K).map(v => v[0]))];
for (const g of groups) {
  rows.push(`\n### ${g}\n`, '| الاسم الحالي | أسماء بديلة (قديمة) | الشكل | المعنى | مثال | عقدة AST |', '|---|---|---|---|---|---|');
  for (const [k, [grp, form, meaning, ex]] of Object.entries(K)) {
    if (grp !== g || !byKind.has(k)) continue;
    const cs = byKind.get(k), cur = cs.filter(c => c.current), old = cs.filter(c => !c.current);
    const flat = parse(ex).flat(), node = one(ex, (flat.find(x => x.t !== 'space') || flat[0]).t);
    const roles = cur.filter(c => c.role).map(c => `\`${c.name}\`: ${c.role}${c.legacyRole ? ` (قديمًا على نقطتين: ${c.legacyRole})` : ''}`);
    rows.push(`| ${cur.map(c => '`' + c.name + '`').join('، ')} | ${old.map(c => '`' + c.name + '`').join('، ') || '—'} | ${md(form.replace('name', cur[0].name))} | ${esc(meaning)}${roles.length ? '. الدور: ' + roles.join('؛ ') : ''} | ${md(ex)} | \`${node ? node.t : '?'}\` |`);
  }
}
const named = ['| الصيغة | المعنى | مثال | عقدة AST |', '|---|---|---|---|'];
for (const [form, meaning, ex, t] of NAMED) { one(ex, t); named.push(`| ${md(form)} | ${esc(meaning)} | ${md(ex)} | \`${t}\` |`); }

const doc = `# فهرس الأوامر

> **مولَّد** من raqeem-core ${VERSION} بـ \`node scripts/docs-catalog.mjs\`. لا تعدّله يدويًا: عدّل \`scripts/docs-catalog.mjs\`.
> كل مثال هنا يُحلَّل في CI (\`npm run check:docs\`) ويجب أن يعطي العقدة المذكورة بلا خطأ ولا تنبيه؛ وكل اسم في \`commands()\` يجب أن يكون هنا.

${cmds.length} اسمًا في جدول الأوامر (${cmds.filter(c => c.current).length} حاليًا و${cmds.filter(c => !c.current).length} قديمًا)، و${NAMED.length} صيغة خاصة تُقرأ قبل الجدول.
قاعدة المطابقة: الاسم أمرٌ فقط إذا تبعه \`{\` أو \`[\` **مباشرة** (SPEC.md §٦). الأسماء القديمة تبقى مقروءة دائمًا ولا تُحذف (COMPATIBILITY.md).

## ١. جدول الأوامر
${rows.join('\n')}

## ٢. الصيغ الخاصة (تُقرأ قبل جدول الأوامر)

${named.join('\n')}

مفاتيح أسطر الكتل (فن، المخطط السهمي، خط الأعداد، التمثيل البياني، المخططات الإحصائية…) في SPEC.md §٨.
`;

if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
if (process.argv.includes('--check')) {
  let cur = ''; try { cur = readFileSync(OUT, 'utf8'); } catch { /* missing */ }
  if (cur !== doc) { console.error('docs/COMMANDS.md is out of date: run npm run build:docs'); process.exit(1); }
  console.log('docs/COMMANDS.md is up to date (' + cmds.length + ' names, ' + NAMED.length + ' special forms)'); process.exit(0);
}
writeFileSync(OUT, doc); console.log('wrote ' + OUT);
