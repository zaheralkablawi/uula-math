// SPDX-License-Identifier: UNLICENSED
// Single tokens: spaces, brackets ( ) [ ] { } | |, numbers and repeating decimals, words and letters,
// operators and relations. The last step of atom0: it always consumes at least one character.
import { CODES } from '../errors.js';
import { ALEFS, BIN, decimalDigits, FUNC_WORDS, HINTDOT, isDigit, isLetter, MATH_LETTERS, NAMEDSYM, REL, SET_WORDS } from '../symbols.js';

const TEXT_MARK = '\u2060';

const methods = {
  token(end){ const s=this.s, c=this.peek();
    if (c===' '||c==='\t'){ let k=0; while(this.peek()===' '||this.peek()==='\t'){ k++; this.i++; } return {t:'space', k}; } // k spaces typed: each extra one widens the gap
    if (c==='('){ this.i++; const r=this.seq(')'); if(this.peek()===')'){ this.i++; return {t:'paren',o:'(',cl:')',c:r}; } return {t:'row',c:[{t:'txt',s:'(',k:'sym'},...r]}; }
    if (c==='['){ this.i++; const r=this.seq(']'); if(this.peek()===']'){ this.i++; return {t:'paren',o:'[',cl:']',c:r}; } return {t:'row',c:[{t:'txt',s:'[',k:'sym'},...r]}; }
    if (c==='{'){ const bi=this.i; this.i++; const r=this.seq('}'); if(this.peek()!=='}') this.err(CODES.UNCLOSED_BRACE, 'قوس { مفتوح ولم يُغلق', this.at(bi)); this.i++;
      if (this.peek()==='↑' && this.s[this.i+1]==='{'){ this.i++; return {t:'strike',noline:true,c:r,r:this.group()}; } // {٤}↑{٢}: small number above
      if (this.peek()==='↓' && this.s[this.i+1]==='{'){ this.i++; return {t:'strike',noline:true,below:true,c:r,r:this.group()}; } // {٤}↓{٢}: small number under (Zaher 2026-12-14)
      return {t:'paren',o:'{',cl:'}',c:r}; }
    if (c==='|' && end!=='|'){ const j=s.indexOf('|',this.i+1); if(j>0){ this.i++; const r=this.seq('|'); this.i++; return {t:'paren',o:'|',cl:'|',c:r}; } }
    if (c==='\u0001'||c==='\u0002'){ this.i++; return {t:'txt',s:c==='\u0001'?'{':'}',k:'sym'}; }
    { let k=0, j=this.i; for (let cp=s.codePointAt(j); cp===0x1D377||cp===0x1D378; cp=s.codePointAt(j)){ k+= cp===0x1D378?5:1; j+=2; } if (k){ this.i=j; return {t:'tally', n:k}; } } // 𝍸 𝍷 typed as characters
    if (c===TEXT_MARK){ // U+2060 before a word, a number or one sign: ordinary writing, never a symbol (0.4.7), like نص{…} without the wrapper
      const m=/^\u2060([\u0621-\u0652\u0670-\u06D3]+|[0-9٠-٩]+|[^\s{}\p{Cc}\u2060])/u.exec(s.slice(this.i));
      if (!m){ this.i++; return {t:'space', n:0}; } // a mark left alone draws nothing
      this.i+=m[0].length; return {t:'txt',s:m[1],k:'word',plain:true}; }
    { const cp=s.codePointAt(this.i); if (cp>=0x1EE00 && cp<=0x1EEFF){ this.i+=2; return {t:'txt',s:String.fromCodePoint(cp),k:'word'}; } }
    if (isDigit(c)){
      let j=this.i; while(j<s.length && (isDigit(s[j]) || (/[.,،٫]/.test(s[j]) && isDigit(s[j+1]||'')))) j++;
      // a repeating decimal: ٠.خط{٣} or ٠٫١خط{٢٣} — one number, read left to right, the bar over the repeating digits
      { const m=/^([.,،٫]?)\s*خط\{\s*([0-9٠-٩]+)\s*\}/.exec(s.slice(j)); const head=s.slice(this.i,j)+(m?m[1]:'');
        if (m && /[.,،٫]/.test(head)){ this.i=j+m[0].length; const D=x=>decimalDigits(x);
          return {t:'repdec', a:D(head), b:D(m[2])}; } }
      let num=decimalDigits(s.slice(this.i,j)); this.i=j; return {t:'txt',s:num,k:'num'};
    }
    for (const h of HINTDOT) if (s.startsWith(h, this.i) && !isLetter(s[this.i+h.length]||'')){ this.i+=h.length; return {t:'txt',s:h,k:'word'}; }
    if (isLetter(c)){
      let j=this.i; while(j<s.length && isLetter(s[j])) j++;
      const w=s.slice(this.i,j); this.i=j;
      if (s[this.i]==='\u0302'){ this.i++; const inner=this.child(w).seq(null); return {t:'hat', c:inner}; } // ص̂ (U+0302 after the letter) = قبعة{ص}
      // a lone letter (a variable or a point name) is drawn with the Mazeri math letter
      const bare=w.replace(/[\u0640\u064B-\u065F\u0670]/g,'');
      if (NAMEDSYM[bare]) return {t:'txt',s:NAMEDSYM[bare],k:'word'};
      if (SET_WORDS[bare]) return {t:'txt',s:SET_WORDS[bare],k:'set'}; // old doubled letters سس صص … = مجموعة{س} …
      if (FUNC_WORDS.has(bare)) return {t:'txt',s:bare,k:'fn'}; // جا جتا ظا … نق: one function sign
      { // up to three letters (a variable, a point, a segment name: س، أب، أبجـ) are drawn as separate Mazeri math letters
        const ls=[...bare];
        if (ls.length===1 && MATH_LETTERS.has(bare)) return /ـ/.test(w) && !ALEFS.has(bare) && bare!=='ج' ? {t:'txt',s:bare+'ـ',k:'word'} : {t:'txt',s:bare==='ج'&&/ـ/.test(w)?'جـ':bare,k:'var'}; // one letter = a variable or point; ج isolated, جـ initial form
      }
      { // a function glued to its variable (جاس، ظتاأ): split into the function sign + Mazeri letters
        const fn=['جتا','ظتا','قتا','جا','ظا','قا'].find(f=>bare.startsWith(f));
        const rest = fn ? [...bare.slice(fn.length)] : [];
        if (fn && rest.length>=1 && rest.length<=2 && rest.every(ch=>MATH_LETTERS.has(ch)))
          return {t:'row', c:[{t:'txt',s:fn,k:'fn'}, ...rest.map(ch=>({t:'txt',s:ch,k:'var'}))]};
      }
      return {t:'txt',s:w,k:'word'};
    }
    this.i++;
    if (BIN.has(c)) return {t:'txt',s:c,k:'bin'};
    if (c==='\uE3A0') return {t:'qmark'}; // red Q of the booklet questions
    if (c==='\uE0B9' || c==='⫽' || c==='∥') return {t:'txt',s:'∥',k:'rel'};
    if (REL.has(c)) return {t:'txt',s:c,k:'rel'};
    if (c==='،'||c===',') return {t:'txt',s:'،',k:'comma'};
    if (c==='}'||c===')'||c===']') return {t:'txt',s:c,k:'sym'};
    return {t:'txt',s:c,k:'sym'};
  },
};

export default methods;
