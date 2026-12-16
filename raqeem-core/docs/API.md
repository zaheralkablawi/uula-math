# الواجهة البرمجية

كل ما يُصدَّر من `src/index.js` عام ومشمول بسياسة الإصدارات. أما ما سواه، ومنه `src/parser/`، فداخلي ويتغير بلا إشعار.
`raqeem-core/engine` (المحوّل) عام أيضًا، لكنه مخصص لمحرك Arabic Math.

## الدوال

### `parse(source, options?) → AST`
تحلل الكود إلى مصفوفة أسطر (انظر AST.md)، وترمي `RaqeemError` عند الخطأ.

| الخيار | الافتراضي | المعنى |
|---|---|---|
| `maxLength` | 100000 | أقصى طول للنص (`E_LIMIT_LENGTH`) |
| `maxDepth` | 100 | أقصى تداخل للأقواس ( { [ (`E_LIMIT_DEPTH`). مع `Infinity` قد يظهر `RangeError` بعد نحو 200 إلى 400 مستوى |
| `meaning` | `'current'` | معنى الأسماء التي تغيّر معناها (`خط`، `متجه`): `'current'` المعنى الحالي، `'legacy'` معناها في المصادر المكتوبة قبل 2026-12-16. يغيّر `role` فقط |

### `tryParse(source, options?) → {ok:true, ast} | {ok:false, error}`
مثل `parse` لكنها لا ترمي `RaqeemError`. أما الأخطاء البرمجية الأخرى فتُرمى دائمًا ولا تُخفى.

### `validate(source, options?) → {valid, diagnostics}`
تحقق كامل بلا رسم. `valid` تكون `false` فقط عند خطأ (`severity:'error'`).

### `lint(ast, source, {meaning}?) → diagnostics`
التنبيهات وحدها لشجرة محللة مسبقًا.

### `modernize(source, options?) → {source, changes, notes}`
تكتب الأسماء القديمة بأسمائها الحالية وتُبقي كل حرف آخر كما هو.
- `changes` قائمة بعناصر `{offset, from, to}`، و`notes` ما تُرك لأن تحويله تخمين `{offset, name, message}`.
- `عمودي` يصير `جمع.رأسي` أو `طرح.رأسي` حسب إشارات صفوفه، وإلا يبقى مع ملاحظة.
- لا تغيّر الأسماء الملتبسة (`متجه`، `خط`) إلا مع `{meaning:'legacy'}`: عندها تصير `شعاع` و`قطعة.مستقيمة`. استعمله للمصادر القديمة فقط.
- النتيجة تحقق دائمًا: `sameMath(parse(src), parse(result.source))`، وهذا مختبر على كل معادلات الكتب.
- لا تعدّل داخل أجسام الكتل الخام (فن، المخططات …).

### `commands() → [{name, kind, current, replacedBy?, role?, legacyRole?, ambiguous?}]`
جدول الأوامر، للمحررات والإكمال التلقائي.

### `walk(ast, visit)`, `semantic(ast)`, `sameMath(a, b)`
أدوات للمرور على الشجرة ومقارنتها.

### `toEngine(ast)` من `raqeem-core/engine`
يحوّل الشجرة إلى شجرة محرك Arabic Math، برموز خطوط UULA وMazeri.

## الأخطاء والتشخيصات
`RaqeemError extends Error` فيه: `code`، `message` (بالعربية)، `offset`، `line`، `column` (من 1)، `syntax` (صحيح لأخطاء القراءة)، و`toJSON()`. و`SYNTAX_CODES` قائمة أكواد أخطاء القراءة.

| الكود | النوع | المعنى |
|---|---|---|
| `E_EXPECTED_GROUP` | error | أمر بلا قوسه: `كسر{١}٢`، أو `ل{…}` بقوس واحد |
| `E_UNCLOSED_BRACE` | error | `{` لم تُغلق |
| `E_UNEXPECTED_BRACE` | error | `}` بلا `{` |
| `E_UNCLOSED_BRACKET` | error | `[` الوسيط الاختياري لم تُغلق: `جذر[٣` |
| `E_MISSING_SCRIPT` | error | `^` أو `_` بلا شيء بعدها |
| `E_QUICK_FRACTION` | error | `/` بلا بسط أو مقام |
| `E_GRAPH_EXPRESSION` | error | دالة أو معادلة أو متباينة في رسم لا تُقرأ أو لا تُرسم (`offset` أول جسم الكتلة) |
| `E_UNKNOWN_SET` | error | تظليل فن يذكر مجموعة ليست في الشكل |
| `E_BLOCK_CONTENT` | error | كتلة ينقصها ما تحتاجه (فن بلا مجموعة، شجرة بلا فروع …) |
| `E_SYNTAX` | error | محجوز: خطأ قراءة بلا كود أدق (لا يصدر في 0.2.0) |
| `E_LIMIT_LENGTH` | error | النص أطول من `maxLength` |
| `E_LIMIT_DEPTH` | error | تداخل أعمق من `maxDepth` |
| `E_INPUT_TYPE` | error | المدخل ليس نصًا |
| `W_UNKNOWN_COMMAND` | warning | `اسم{…}` ليس أمرًا، فيُرسم نصًا؛ ومعه `suggestion` إن وُجد اسم قريب |
| `W_SPACED_COMMAND` | warning | اسم أمر بعده مسافة ثم قوس، فيُرسم كلمة: `كسر {١}{٢}` |
| `I_LEGACY_NAME` | info | اسم قديم يعمل، ومعه `suggestion` بالاسم الحالي |
| `I_AMBIGUOUS_NAME` | info | اسم تغيّر معناه (`متجه`، `خط`) |

شكل التشخيص: `{severity, code, message, offset, line, column, suggestion?}`.

أخطاء القراءة مقسومة بالسبب منذ 0.2.0 (كانت كلها `E_SYNTAX`). الرسائل قد تتحسن في أي إصدار؛ البرامج تعتمد على `code` لا على النص.

## الإصدارات (SemVer)
- **MAJOR**: تغيير يكسر واجهة `index.js`، أو تغيير معنى كود صحيح، أو إزالة اسم، أو تغيير شكل عقدة.
- **MINOR**: أمر جديد، أو مفتاح جديد في عقدة، أو تشخيص جديد، أو خيار جديد.
- **PATCH**: إصلاح لا يغيّر شجرة أي كود صحيح.
- قبل 1.0.0 قد يكسر الإصدار الثانوي التوافق، ويُذكر ذلك في CHANGELOG.
- `VERSION` في `index.js` و`version` في `package.json` يجب أن يتطابقا، واختبار الوحدات يتحقق من الصيغة.
- قاعدة ثابتة في كل الإصدارات: **أي كود كُتب بأي إصدار سابق يبقى مقروءًا**، والأسماء القديمة لا تُحذف أبدًا.
