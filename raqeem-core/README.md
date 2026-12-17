# raqeem-core

مكتبة **لغة رقيم** (Raqeem): لغة UULA لكتابة الرياضيات العربية نصًّا.

تأخذ المكتبة كود رقيم وتعيد تمثيلًا رياضيًا معنويًا (AST)، ومستقلًا عن أي خط أو واجهة أو محرك رسم. وتوفّر:
- التحقق من الكود: أخطاء وتنبيهات منظمة بأكواد ثابتة.
- التحويل: كتابة الأسماء القديمة بأسمائها الحالية.

الحالة: **0.4.6**، منشورة منذ 2026-12-17، وهي القارئ الوحيد في UULA Arabic Math (الأداة تحمل نسخة مولّدة منها، وCI يثبت أنها المختبرة). الإصدار مثبّت في الفرع `release/raqeem-core-0.4.6`. اللغة: **رقيم 1.0** ([docs/SPEC.md](docs/SPEC.md)).

**المكتبة تقرأ ولا ترسم.** الرسم (من الشجرة إلى SVG أو صورة) في أداة Arabic Math وحدها، وليس في هذه الحزمة بعد. انظر [docs/KNOWN-LIMITATIONS.md](docs/KNOWN-LIMITATIONS.md).

```js
import { parse, validate, modernize } from 'raqeem-core';

parse('كسر{١}{٢} + س^{٢}');           // [[{t:'frac',…}, {t:'space',…}, …]]
validate('كسرر{١}{٢}').diagnostics;    // [{severity:'warning', code:'W_UNKNOWN_COMMAND', suggestion:'كسر', …}]
modernize('مجموع{ر=١}{ن} + سس').source; // 'جمع{ر=١}{ن} + مجموعة{س}'
```

## الملفات

| المسار | الدور |
|---|---|
| `src/index.js` | الواجهة العامة (الشيء الوحيد المشمول بـ SemVer) |
| `src/source.js` | الطبقة المعجمية: تطبيع المدخل مع خريطة المواقع، وضم الأسطر داخل الأقواس |
| `src/commands.js` | جدول الأوامر، والأسماء القديمة والملتبسة، ومعنى الأوامر المشتركة في رسم واحد |
| `src/parser/core.js` | المحلل: الصنف `P` (المؤشر، `seq`، `arg`، `group`، `raw`، `atom`) و`parse`؛ نزول تعاودي بلا مرحلة رموز منفصلة (القرار ٢) |
| `src/parser/named.js` | الصيغ المسمّاة التي تُفحص قبل جدول الأوامر |
| `src/parser/commands.js` | أوامر `اسم{…}` من جدول `CMDS` |
| `src/parser/tokens.js` | الرموز المفردة: المسافات، الأقواس، الأعداد، الكلمات، العلامات |
| `src/parser/sets.js`, `trees.js`, `numberline.js`, `graph.js` | الكتل: فن والمخطط السهمي، الأشجار، خط الأعداد، الرسوم البيانية |
| `src/parser/rows.js` | تقسيم الجداول والمصفوفات إلى صفوف وخلايا |
| `src/blocks/*.js` | محللات الكتل: المخططات الإحصائية، وأشكال الجبر، والدوال المرسومة |
| `src/symbols.js`, `src/colors.js` | تصنيفات الحروف والعلامات والألوان بالمعنى، بلا رموز خطوط |
| `src/ast.js` | المرور على الشجرة، والنسخة المعنوية، والمقارنة |
| `src/validate.js` | التحقق والتنبيهات |
| `src/convert.js` | `modernize` |
| `src/errors.js` | `RaqeemError` وأكواد الأخطاء |
| `src/table.js` | جداول البحث بلا prototype (القرار ١٦) |
| `src/limits.js` | عدّ تداخل الأقواس قبل القراءة (داخلي، يشترك فيه `parse` والمحوّل) |
| `src/adapters/engine.js` | المحوّل إلى شجرة محرك الرسم الحالي في Arabic Math (المكان الوحيد الذي يعرف رموز الخطوط) |

## التوثيق

ابدأ بهذا الترتيب:

| # | الملف | لمن |
|---|---|---|
| ١ | [docs/SPEC.md](docs/SPEC.md): مواصفات اللغة الرسمية | كل من يكتب رقيم أو يقرؤه |
| ٢ | [docs/EXAMPLES.md](docs/EXAMPLES.md) و`examples/`: برامج تعمل | المطوّر، أول يوم |
| ٣ | [docs/API.md](docs/API.md): الدوال والأخطاء والإصدارات | المطوّر |
| ٤ | [docs/AST.md](docs/AST.md): أنواع العقد | من يرسم أو يحلل الشجرة |
| ٥ | [docs/COMMANDS.md](docs/COMMANDS.md): كل الأوامر بأمثلتها (مولَّد) | مرجع |
| ٦ | [docs/GRAMMAR.md](docs/GRAMMAR.md): القواعد بصيغة EBNF والأولوية والحدود | من يكتب محللًا آخر |
| ٧ | [docs/KNOWN-LIMITATIONS.md](docs/KNOWN-LIMITATIONS.md): القيود المعروفة | قبل أي قرار |
| ٨ | [docs/AI-REFERENCE.md](docs/AI-REFERENCE.md): مرجع مختصر للنماذج اللغوية | من يولّد رقيم بالذكاء الاصطناعي |
| ٩ | [docs/COMPATIBILITY.md](docs/COMPATIBILITY.md): الأسماء القديمة والملتبسة | من يقرأ مصادر قديمة |
| ١٠ | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) و[docs/DECISIONS.md](docs/DECISIONS.md): البنية والقرارات | من يعدّل المكتبة |
| ١١ | [CHANGELOG.md](CHANGELOG.md) | |

كل مثال رقيم في التوثيق (كتل ` ```raqeem `) وكل برنامج في `examples/` يُشغَّل في `npm test`، و`docs/COMMANDS.md` يُولَّد من المكتبة ويتحقق منه CI. فالتوثيق لا يخالف الكود دون أن يفشل الاختبار.

## الاختبارات
```bash
npm test                                              # الوحدات + أمثلة المرجع (108)
RAQEEM_CORPUS=/path/to/fixtures npm run test:corpus   # معادلات الكتب الـ5535 (خاصة)
npm run lint                                          # ESLint
npm run check                                         # lint + الاختبارات + توافق COMMANDS.md
npm run build:docs                                    # يعيد توليد docs/COMMANDS.md من المكتبة
npm run coverage                                      # التغطية؛ coverage:check يفشل تحت 95/85/85
```
CI: `.github/workflows/raqeem-core.yml` يشغّل الفحص والاختبارات عند كل دفع يمس `raqeem-core/`، ويفشل إذا أُضيف ملف من معادلات الكتب.

`test/compat-suite.js` يقارن كل معادلة بشجرة المحرك الحي، بايتًا ببايت، عند الإصدار de87e05. وكل فرق يجب أن تفسّره قاعدة من «الفروق المقصودة» (إصلاح خلل موثّق في CHANGELOG)، وإلا فشل الاختبار. ويتحقق أيضًا من غياب رموز الخطوط، وأن `modernize` يحفظ الرياضيات، واتساق `meaning`، وأن لا تنبيهات على المصادر الحقيقية إلا المراجَعة.

**معادلات الكتب** ليست في المستودع لأنها محتوى كتب مدرسية:
- المجلد الخاص فيه `corpus-sources.json.gz` و`corpus-engine-de87e05.json.gz` و`manifest.json` (يُصنع بـ `node test/corpus-manifest.js <المجلد> de87e05`).
- `npm run test:corpus` يفشل إذا غاب المجلد أو خالف الملف `manifest.json`. الرسائل فيها رقم المعادلة وبصمتها فقط (`RAQEEM_CORPUS_SHOW=1` لعرض النص محليًا).
- `RAQEEM_CORPUS_REPORT=report.json` يكتب تقريرًا بالأعداد والبصمات، صالحًا للمشاركة.

يحتاج Node 20 أو أحدث. لا اعتمادات وقت التشغيل؛ ESLint اعتماد تطوير فقط.
