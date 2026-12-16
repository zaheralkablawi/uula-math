// SPDX-License-Identifier: UNLICENSED

const AR_DIG = '٠١٢٣٤٥٦٧٨٩';
const toAr = s => s.replace(/[0-9]/g, d => AR_DIG[+d]);
const isDigit = c => /[0-9٠-٩]/.test(c);
const isLetter = c => /[ء-غف-يٱ-ۓـً-ٰٟa-zA-Z]/.test(c);
const BIN = new Set(['+','−','×','÷','±','∓','·']);
const REL = new Set(['=','≠','<','>','≤','≥','≅','≈','≡','∈','∉','⊂','⊃','⊆','⊇','⊄','⊅','⊈','⊉','∋','∌','∩','∪',':','⟸','⟹','⟺','←','→','∴','∵','∼']);
const MAZ = {m1:0xE000, m2:0xE200};
const LG_KEEP = new Set(['أ','ا','إ','آ']);
function LG(ch){ const c=MATHLETTER[ch]; if (c==null) return ch; if (LG_KEEP.has(ch)) return String.fromCharCode(0xE000+c); /* the booklet's hooked math alef (Mazeri glyph), Zaher's choice */ return ch==='\u0001' ? 'جـ' : ch==='ه' ? 'هـ' : ch; }
[[MAZ.m1,[0x76,0x77,0x78,0x79,0x7A,0x7B,0x7C,0x7D,0x7E,0x80,0x81,0x82,0x83,0x84,0x85,0x86,0x87,0x88,0x89,0x8A,0x8B,0x8C,0x8D,0x8E,0x8F,0x90,0x91,0x92,0x93,0x94,0x95,0x96,0x97,0x98,0x99,0x9A,0x9B,0x9C,0xB6,0xB9,0xBB,0xBC,0xBD]],
 [MAZ.m2,[0x75,0x76,0x89,0x8A,0x8D,0x8E,0x93,0x94,0x95,0x97,0x98,0x9A,0x9B,0x9C]]].forEach(([b,l])=>l.forEach(c=>REL.add(String.fromCharCode(b+c))));
const MIRROR = {'<':'>','>':'<','≤':'≥','≥':'≤','∈':'∋','∋':'∈','∉':'∌','⊂':'⊃','⊃':'⊂','⊆':'⊇','⊇':'⊆','⊄':'⊅','⊅':'⊄','⊈':'⊉','⊉':'⊈','∌':'∉','(':')',')':'(','[':']',']':'[','«':'»','»':'«'};
const mathDigits = t => t.replace(/[٠-٩]/g, d=>String.fromCharCode(0xE030+'٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[,،٫]/g, String.fromCharCode(0xE02C));
const TAILED={'س':0xE073,'ش':0xE074,'ص':0xE075,'ح':0xE072,'ع':0x1EE4F,'ن':0x1EE4D,'ل':0x1EE4B,'ں':0x1EE5D,'ٯ':0x1EE5F};
const NAMEDSYM={'سيجما':'σ','ميو':'μ','ألفا':'α','الفا':'α','بيتا':'β','جاما':'γ','دلتا':'δ','ثيتا':'θ','لامدا':'λ','أوميجا':'ω','اوميجا':'ω','فاي':'φ'};
const MATHWORD={'سس':0x73,'شش':0x74,'صص':0x75,'حح':0x72,'جا':0x65,'جتا':0x66,'ظا':0x67,'ظتا':0x68,'قا':0x69,'قتا':0x6A,'نق':0x6B,'المجاور':0xF3,'المقابل':0xF4,'الوتر':0xF9};
const MATHLETTER={'ا':0x41,'أ':0x41,'إ':0x41,'آ':0x41,'ب':0x42,'ت':0x43,'ث':0x44,'ج':0x46,'\u0001':0x45,'ح':0x48,'خ':0x47,'د':0x49,'ذ':0x4E,'ر':0x4C,'ز':0x4D,'س':0x4F,'ش':0x50,'ص':0x51,'ض':0x52,'ط':0x53,'ظ':0x54,'ع':0x55,'غ':0x56,'ف':0x57,'ق':0x58,'ك':0x59,'ل':0x5A,'م':0x2CF,'ن':0x5D,'ه':0x60,'و':0x61,'ي':0x62,'ى':0x62,'ء':0x4A};
const toLatinDigits = v => String(v).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
const PLAINWORD = new Set(('سم مم كم دسم جم كجم مل لتر ثا دقيقة '+
  'نعم لا كلا من في عن على إلى الى أو او ثم إذا اذا لأن لان هل كل لكل مع ما لم لن قد هي هو هذا هذه ذلك تلك أي اي بين حيث ليس كان أن ان إن لو بل عدد').split(/\s+/).filter(Boolean));
const HINTW=new Set(['القاعدة','الشرط','العبارة','الكتابة','الحدث','الاحتمال','العناصر','الدالة','عدد.أو.حرف','لون','عدد','بسط','مقام','اكتب.هنا','حروف','الناتج','المقسوم','المقسوم.عليه']);
const HINTDOT=['عدد.أو.حرف','اكتب.هنا','المقسوم.عليه'];
const PLOTCOL=['#1f71de','#e0322b','#1f9d55','#b58cff','#f08a24'];
function niceStep(span, gap){ for (const s of [.5,1,2,5,10,20,50,100,200,500,1000]) if (span/s<=12 && (!gap || s>=gap)) return s; return Math.ceil(span/12); }
const CIRCBLUE='#1f71de';
const TAILX={'م':'\uFEE3','ك':'\uFEDB'};
const BRK={'دائرية':'(', 'مربعة':'[', 'مجموعة':'{', 'مطلق':'|', 'معيار':'‖', 'زاوية':'<', 'أرضية':'⌊', 'سقف':'⌈', 'بلا':''};

export { AR_DIG, toAr, isDigit, isLetter, toLatinDigits, BIN, REL, MAZ, MIRROR, PLAINWORD, HINTW, HINTDOT, NAMEDSYM, MATHWORD, MATHLETTER, LG_KEEP, LG, TAILED, TAILX, mathDigits, BRK, CIRCBLUE, PLOTCOL, niceStep };
