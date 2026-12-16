# raqeem-core

مكتبة **لغة رقيم** (Raqeem): لغة UULA لكتابة الرياضيات العربية نصًّا.

تأخذ المكتبة كود رقيم وتعيد تمثيلًا رياضيًا معنويًا (AST)، ومستقلًا عن أي خط أو واجهة أو محرك رسم. وتوفّر:
- التحقق من الكود: أخطاء وتنبيهات منظمة بأكواد ثابتة.
- التحويل: كتابة الأسماء القديمة بأسمائها الحالية.

الحالة: **0.2.0**، تجريبية، في فرع `raqeem-core`. لم تُدمج في الأداة الحية.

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
| `src/adapters/engine.js` | المحوّل إلى شجرة محرك الرسم الحالي في Arabic Math (المكان الوحيد الذي يعرف رموز الخطوط) |

## التوثيق
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): البنية وتدفق البيانات
- [docs/GRAMMAR.md](docs/GRAMMAR.md): القواعد الرسمية (EBNF) وأولوية العمليات
- [docs/AST.md](docs/AST.md): أنواع العقد
- [docs/API.md](docs/API.md): الواجهة والأخطاء وسياسة الإصدارات
- [docs/COMPATIBILITY.md](docs/COMPATIBILITY.md): الأسماء القديمة والملتبسة وتعارضها
- [docs/DECISIONS.md](docs/DECISIONS.md): القرارات الهندسية
- [CHANGELOG.md](CHANGELOG.md)

## الاختبارات
```bash
npm test                                         # الوحدات + أمثلة المرجع
RAQEEM_CORPUS=/path/to/fixtures npm test         # + معادلات الكتب الـ5535
npm run lint                                     # ESLint
npm run coverage                                 # التغطية؛ coverage:check يفشل تحت 95/85/85
```
CI: `.github/workflows/raqeem-core.yml` يشغّل الفحص والاختبارات عند كل دفع يمس `raqeem-core/`. معادلات الكتب ليست هناك، فيظهر اختبارها «skipped» صراحةً.
`test/compat.test.js` يقارن كل معادلة بشجرة المحرك الحي، بايتًا ببايت، عند الإصدار de87e05. وكل فرق يجب أن تفسّره قاعدة من «الفروق المقصودة» (إصلاح خلل موثّق في CHANGELOG)، وإلا فشل الاختبار.

معادلات الكتب ليست في المستودع لأنها محتوى كتب مدرسية. نسختها في ملفات المشروع: `raqeem-core/fixtures/`.

يحتاج Node 20 أو أحدث. لا اعتمادات وقت التشغيل؛ ESLint اعتماد تطوير فقط.
