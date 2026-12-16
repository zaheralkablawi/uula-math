# الواجهة البرمجية

كل ما يُصدَّر من `src/index.js` عام ومشمول بسياسة الإصدارات. أما ما سواه، ومنه `src/parser.js`، فداخلي ويتغير بلا إشعار.
`raqeem-core/engine` (المحوّل) عام أيضًا، لكنه مخصص لمحرك Arabic Math.

## الدوال

### `parse(source, options?) → AST`
تحلل الكود إلى مصفوفة أسطر (انظر AST.md)، وترمي `RaqeemError` عند الخطأ.

| الخيار | الافتراضي | المعنى |
|---|---|---|
| `maxLength` | 100000 | أقصى طول للنص (`E_LIMIT_LENGTH`) |
| `maxDepth` | 100 | أقصى تداخل للأقواس ( { [ (`E_LIMIT_DEPTH`). مع `Infinity` قد يظهر `RangeError` بعد نحو 200 إلى 400 مستوى |

### `tryParse(source, options?) → {ok:true, ast} | {ok:false, error}`
مثل `parse` لكنها لا ترمي `RaqeemError`. أما الأخطاء البرمجية الأخرى فتُرمى دائمًا ولا تُخفى.

### `validate(source, options?) → {valid, diagnostics}`
تحقق كامل بلا رسم. `valid` تكون `false` فقط عند خطأ (`severity:'error'`).

### `lint(ast, source) → diagnostics`
التنبيهات وحدها لشجرة محللة مسبقًا.

### `modernize(source, options?) → {source, changes}`
تكتب الأسماء القديمة بأسمائها الحالية وتُبقي كل حرف آخر كما هو.
- `changes` قائمة بعناصر `{offset, from, to}`.
- لا تغيّر الأسماء الملتبسة، مثل `متجه` و`خط`.
- النتيجة تحقق دائمًا: `sameMath(parse(src), parse(result.source))`، وهذا مختبر على كل معادلات الكتب.
- لا تعدّل داخل أجسام الكتل الخام (فن، المخططات …).

### `commands() → [{name, kind, current, replacedBy?, role?, ambiguous?}]`
جدول الأوامر، للمحررات والإكمال التلقائي.

### `walk(ast, visit)`, `semantic(ast)`, `sameMath(a, b)`
أدوات للمرور على الشجرة ومقارنتها.

### `toEngine(ast)` من `raqeem-core/engine`
يحوّل الشجرة إلى شجرة محرك Arabic Math، برموز خطوط UULA وMazeri.

## الأخطاء والتشخيصات
`RaqeemError extends Error` فيه: `code`، `message` (بالعربية)، `offset`، `line`، `column` (من 1)، و`toJSON()`.

| الكود | النوع | المعنى |
|---|---|---|
| `E_SYNTAX` | error | قراءة الكود فشلت؛ الرسالة تقول السبب، و`offset` المكان |
| `E_LIMIT_LENGTH` | error | النص أطول من `maxLength` |
| `E_LIMIT_DEPTH` | error | تداخل أعمق من `maxDepth` |
| `E_INPUT_TYPE` | error | المدخل ليس نصًا |
| `W_UNKNOWN_COMMAND` | warning | `اسم{…}` ليس أمرًا، فيُرسم نصًا؛ ومعه `suggestion` إن وُجد اسم قريب |
| `I_LEGACY_NAME` | info | اسم قديم يعمل، ومعه `suggestion` بالاسم الحالي |
| `I_AMBIGUOUS_NAME` | info | اسم تغيّر معناه (`متجه`، `خط`) |

شكل التشخيص: `{severity, code, message, offset, line, column, suggestion?}`.

**ملاحظة صريحة:** كل أخطاء القراءة تحمل الآن كودًا واحدًا هو `E_SYNTAX`، ويميّز بينها نص الرسالة فقط. تقسيمها إلى أكواد أدق، مثل `E_UNCLOSED_BRACE`، يحتاج تعديل كل نقاط الخطأ في المحلل، وهو مقترح للإصدار 0.2.

## الإصدارات (SemVer)
- **MAJOR**: تغيير يكسر واجهة `index.js`، أو تغيير معنى كود صحيح، أو إزالة اسم، أو تغيير شكل عقدة.
- **MINOR**: أمر جديد، أو مفتاح جديد في عقدة، أو تشخيص جديد، أو خيار جديد.
- **PATCH**: إصلاح لا يغيّر شجرة أي كود صحيح.
- قبل 1.0.0 قد يكسر الإصدار الثانوي التوافق، ويُذكر ذلك في CHANGELOG.
- `VERSION` في `index.js` و`version` في `package.json` يجب أن يتطابقا، واختبار الوحدات يتحقق من الصيغة.
- قاعدة ثابتة في كل الإصدارات: **أي كود كُتب بأي إصدار سابق يبقى مقروءًا**، والأسماء القديمة لا تُحذف أبدًا.
