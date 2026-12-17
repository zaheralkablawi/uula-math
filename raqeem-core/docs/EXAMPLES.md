# أمثلة الاستخدام

كل ملف في `examples/` برنامج يعمل وحده ويتحقق من ناتجه بـ `node:assert`، و`npm test` يشغّلها كلها (`test/docs.test.js`). فإذا تغيّر سلوك المكتبة فشل الاختبار قبل أن يصير المثال خاطئًا.

```sh
cd raqeem-core && npm ci
node examples/01-parse.mjs
```

| الملف | ماذا يُظهر |
|---|---|
| [01-parse.mjs](../examples/01-parse.mjs) | `parse` و`tryParse`، وشكل الشجرة والمواقع، و`semantic`، والمرور بـ `walk` |
| [02-editor-diagnostics.mjs](../examples/02-editor-diagnostics.mjs) | ما يفعله محرر عند كل حرف: `validate`، ورسم الأخطاء والتنبيهات بسطرها وعمودها، و«هل تقصد…» |
| [03-modernize.mjs](../examples/03-modernize.mjs) | تحويل المصادر القديمة إلى الأسماء الحالية، والمعنى القديم لـ `خط` و`متجه` |
| [04-compare.mjs](../examples/04-compare.mjs) | مقارنة إجابتين بما ترسمانه (`sameMath`)، ومفتاح ثابت للتخزين |
| [05-markdown.mjs](../examples/05-markdown.mjs) | استخراج رقيم من ملف Markdown (`$…$` و` ```aeq `) وفحصه، مع موضع الخطأ في الملف |
| [06-untrusted-input.mjs](../examples/06-untrusted-input.mjs) | مدخل من مستخدم أو من نموذج ذكاء اصطناعي: الحدود، والأخطاء، و`RaqeemError` |
| [07-commands.mjs](../examples/07-commands.mjs) | جدول الأوامر للإكمال التلقائي وأشرطة الأدوات |
| [08-engine-adapter.mjs](../examples/08-engine-adapter.mjs) | المحوّل `raqeem-core/engine` الذي يرسم به Arabic Math |
| [browser.html](../examples/browser.html) | المكتبة في المتصفح بلا بناء: تحقق مباشر أثناء الكتابة |

## الاستيراد

المكتبة وحدات ES بلا اعتماديات، وتعمل في Node 20 فما بعد وفي المتصفحات الحديثة.

```js
import { parse, tryParse, validate, modernize, sameMath, semantic, walk, commands } from 'raqeem-core';
import { toEngine } from 'raqeem-core/engine'; // لمحرك Arabic Math فقط
```

الحزمة لم تُنشر في npm. لاستعمالها من مشروع آخر:
- انسخ المجلد، أو أضفه اعتمادًا محليًا: `"raqeem-core": "file:../raqeem-core"`.
- في المتصفح: استورد `src/index.js` مباشرة من خادم HTTP (لا من `file://`)، أو اجمعها بأي أداة تجميع.

## نمط ١: فحص قبل الحفظ

```js
const r = validate(source);
if (!r.valid) return showError(r.diagnostics[0]);      // خطأ واحد: القراءة تتوقف عنده
for (const d of r.diagnostics) markWarning(d);          // تنبيهات ومعلومات: الرسم يعمل
save(source);                                           // يُحفظ المصدر نصًا كما كُتب
```

**يُحفظ المصدر نفسه لا الشجرة**: الشجرة تُستخرج منه في أي وقت. وإذا احتجت مفتاحًا للمقارنة أو منع التكرار فـ `JSON.stringify(semantic(parse(source)))`.

## نمط ٢: مصدر من نموذج ذكاء اصطناعي

```js
const r = tryParse(reply, { maxLength: 2000, maxDepth: 40 });
if (!r.ok) return retryWith(`${r.error.code}: ${r.error.message}`);   // أعد السؤال مع الخطأ
const warn = validate(reply).diagnostics.filter(d => d.severity === 'warning');
```

والتعليمات التي تُعطى للنموذج في [AI-REFERENCE.md](AI-REFERENCE.md).

## نمط ٣: مصادر قديمة

```js
const { source, changes, notes } = modernize(oldSource);            // الأسماء فقط، والرسم لا يتغير
const legacy = modernize(oldSource, { meaning: 'legacy' });         // لمصادر ما قبل 2026-12-16 فقط
```

`notes` ما تُرك عمدًا لأن تحويله تخمين، فيُراجع بيد إنسان.

## معرض صغير

أمثلة مصادر شائعة في الكتب. كلها مختبرة (تُقرأ بلا خطأ ولا تنبيه)، والفهرس الكامل بمثال لكل أمر في [COMMANDS.md](COMMANDS.md).

```raqeem
س = كسر{−ب ± جذر{ب^{٢} − ٤أ جـ}}{٢أ}
```

```raqeem
نها{س ← ٢} كسر{س^{٢} − ٤}{س − ٢} = ٤
```

```raqeem
تكامل{٠}{١} س^{٢} د س = كسر{١}{٣}
```

```raqeem
ل(أ ∪ ب) = ل(أ) + ل(ب) − ل(أ ∩ ب)
```

```raqeem
ق(زاوية{أ ب جـ}) = ٩٠° ، مثلث{أ ب جـ} ≅ مثلث{د هـ و}
```

```raqeem
مصفوفة{١ & ٢ ; ٣ & ٤} × مصفوفة{س ; ص} = مصفوفة{٥ ; ٦}
```

```raqeem
د(س) = قواعد{س^{٢} & س ≥ ٠ ; −س & س < ٠}
```

```raqeem
|س − ٣| ≤ ٥ ⟸ −٢ ≤ س ≤ ٨
```

```raqeem
نص{المسافة $ف = ع × ن$ حيث $ع$ السرعة}
```
