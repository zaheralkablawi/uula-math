// SPDX-License-Identifier: UNLICENSED
// The Raqeem parser: a scannerless recursive-descent reader (docs/ARCHITECTURE.md, docs/GRAMMAR.md).
// P holds the cursor and the base grammar (seq, arg, group, raw, atom); the other files of this folder add
// the methods for their part of the language. parse() reads a whole source line by line.
import named from './named.js';
import commands from './commands.js';
import tokens from './tokens.js';
import sets from './sets.js';
import trees from './trees.js';
import numberLine from './numberline.js';
import graph from './graph.js';
import { commandAt } from '../commands.js';
import { CODES, ParseError } from '../errors.js';
import { joinRows, normalizeMap, wrapOpener } from '../source.js';
import { splitRows } from './rows.js';

class P {
  constructor(s){ this.s=s; this.i=0; }
  peek(k=0){ return this.s[this.i+k]; }
  err(code, m, pos){ throw new ParseError(code, m, pos!=null ? pos : this.at(this.i)); }
  at(k){ return this.map ? this.map[Math.min(k,this.map.length-1)]+this.off : null; }
  group(){ // expects '{'
    if (this.peek()!=='{') this.err(CODES.EXPECTED_GROUP, 'توقعت { بعد الأمر');
    this.i++; const gi=this.i; const r=this.seq('}'); r.pos=this.at(gi); if (this.peek()!=='}') this.err(CODES.UNCLOSED_BRACE, 'قوس { مفتوح ولم يُغلق', this.at(gi-1)); this.i++; return r;
  }
  raw(){ // text inside {...} kept as typed
    if (this.peek()!=='{') this.err(CODES.EXPECTED_GROUP, 'توقعت { بعد الأمر');
    let dep=0, j=this.i;
    for (; j<this.s.length; j++){ const ch=this.s[j]; if(ch==='{') dep++; else if(ch==='}'){ dep--; if(dep===0) break; } }
    if (j>=this.s.length) this.err(CODES.UNCLOSED_BRACE, 'قوس } غير مغلق');
    const r=this.s.slice(this.i+1,j); this.i=j+1; return r;
  }
  arg(){ // group or single atom
    while (this.peek()===' ') this.i++;
    if (this.peek()==='{') return this.group();
    if (this.peek()==='−' && /[0-9٠-٩\p{L}(]/u.test(this.s[this.i+1]||'')){ const m=this.atom(), a=this.atom(); if(!a) this.err(CODES.MISSING_SCRIPT, 'ينقصه ما بعد ^ أو _'); return [m,a]; } // س^−١ : the sign and its number go up together
    const a=this.atom(); if(!a) this.err(CODES.MISSING_SCRIPT, 'ينقصه ما بعد ^ أو _'); return [a];
  }
  seq(end){
    const out=[];
    while (this.i<this.s.length){
      const c=this.peek();
      if (end && c===end) break;
      if (c==='}' && end!=='}') this.err(CODES.UNEXPECTED_BRACE, 'قوس } زائد');
      if (c===')' && end===')') break;
      if (c===']' && end===']') break;
      if (c==='|' && end==='|') break;
      if (c==='^'||c==='_'){
        this.i++; const a=this.arg(); let base=out.pop()||{t:'row',c:[]};
        if (base.t==='scr'){ if(c==='^' && !base.sup) base.sup=a; else if(c==='_' && !base.sub) base.sub=a; else base={t:'scr',base:[base],[c==='^'?'sup':'sub']:a}; out.push(base); }
        else out.push({t:'scr',base:[base],[c==='^'?'sup':'sub']:a});
        continue;
      }
      if (c==="'"||c==='’'){
        let n=0; while(this.peek()==="'"||this.peek()==='’'){ n++; this.i++; }
        const base=out.pop()||{t:'row',c:[]}; out.push({t:'prime',base:[base],n}); continue;
      }
      if (c==='/' && this.s[this.i+1]==='/'){ this.i+=2; out.push({t:'txt',s:'∥',k:'rel'}); continue; } // // = parallel
      if (c==='/'){
        this.i++; let num=out.pop(); while(num && num.t==='space') num=out.pop();
        { const term=t=>t && t.t==='txt' && (t.k==='num'||t.k==='word'||t.k==='var'||t.k==='set'||t.k==='fn') && !t.plain; // ٢س/٣ = (٢س)/٣ like the visual editor: a coefficient joined to its letters stays in the numerator
          if (num && (term(num)||num.t==='scr') && term(out[out.length-1])){ const nn=[num]; while (term(out[out.length-1])) nn.unshift(out.pop()); num={t:'paren',o:'(',cl:')',c:nn}; } }
        while (this.peek()===' ') this.i++;
        let den = this.peek()==='{' ? {t:'row',c:this.group()} : this.atom();
        if(!num||!den) this.err(CODES.QUICK_FRACTION, 'الكسر المختصر يحتاج بسطًا ومقامًا مثل ٣/٤');
        const un = n => (n.t==='paren' && n.o==='(') ? n.c : [n];
        out.push({t:'frac',n:un(num),d:un(den)}); continue;
      }
      const a=this.atom(end);
      if (a && a.t==='txt' && a.k==='rel' && this.peek()==='؟'){ this.i++; out.push({t:'qover',c:[a]}); continue; } // ≥؟ (old books) = تحقق{≥}
      if(a) out.push(a);
    }
    return out;
  }
  atom(end){ const i0=this.i; const r=this.atom0(end);
    if (r && typeof r==='object'){ const c=commandAt(this.s, i0); if (c && r.cmd===undefined) r.cmd=c; } // the command name as written (old names kept: see commands.js)
    if (r && typeof r==='object' && this.map){ r.o0=this.at(i0); r.o1=this.at(this.i); } return r; }
  // one atom: the named forms first, then the command table, then a single token (docs/GRAMMAR.md)
  atom0(end){
    if (this.peek()===undefined) return null;
    return this.named() ?? this.command() ?? this.token(end);
  }
  // a piece of source read on its own (a label in a block body), with no positions
  child(src){ return new P(src); }
  // a label inside a block body: read as math, or kept as a word when it cannot be read
  label(t){ try { return new P(normalizeMap(t).s).seq(null); } catch(e){ if (!(e instanceof ParseError)) throw e; return [{t:'txt',s:t,k:'word'}]; } }
  // the first line of a piece of source parsed as a whole (math inside نص{$…$}); null when it cannot be read
  segment(src){ try { return parse(src)[0]; } catch(e){ if (!(e instanceof ParseError)) throw e; return null; } }
}
Object.assign(P.prototype, named, commands, tokens, sets, trees, numberLine, graph);

function parse(src){
  let off=0; src=joinRows(src);
  // a line inside a wrapper that runs over several lines: the wrapper is opened again before it and closed after it
  let open=[];
  return src.split('\n').map(line => { const head=open.join(''), full0=head+line, gs=[];
    for (let i=0;i<full0.length;i++){ if (full0[i-1]==='\\') continue; if (full0[i]==='{') gs.push(wrapOpener(full0.slice(Math.max(0,i-60),i+1))); else if (full0[i]==='}') gs.pop(); }
    open = gs.length && gs.every(Boolean) ? gs : [];
    const full=full0+'}'.repeat(open.length);
    const {s:ns, map:m0}=normalizeMap(full), map=head||open.length ? m0.map(x=>Math.min(line.length, Math.max(0, x-head.length))) : m0;
    const p=new P(ns); p.map=map; p.off=off; off+=line.length+1; return p.seq(null); });
}

export { P, splitRows, parse };
