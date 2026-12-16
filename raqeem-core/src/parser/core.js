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
import { CODES, ParseError, LimitError } from '../errors.js';
import { depthOf } from '../ast.js';
import { joinRows, normalizeMap, wrapOpener } from '../source.js';
import { splitRows } from './rows.js';

class P {
  // ctx is shared by every reader of one parse() call: notes = what a block did not use (W_ codes, docs/API.md)
  constructor(s, ctx){ this.s=s; this.i=0; this.ctx=ctx || {notes:[]}; }
  peek(k=0){ return this.s[this.i+k]; }
  err(code, m, pos){ throw new ParseError(code, m, pos!=null ? pos : this.at(this.i)); }
  at(k){ return this.map ? this.map[Math.min(k,this.map.length-1)]+this.off : null; }
  // a block line or value that was not drawn as written: reported by validate(), the drawing is unchanged
  note(code, m, pos){ this.ctx.notes.push({code, message:m, pos: pos ?? null}); }
  // For block readers outside the parser (blocks/*.js): err(message) at the block's {, note(code, message, piece)
  // at the piece of the last raw() body.
  reporter(){ const find=this.finder(); return { err: m=>this.err(CODES.BLOCK_CONTENT, m, find.open), note: (code, m, piece)=>this.note(code, m, find(piece)) }; }
  // Where the pieces of the last raw() body are in the source. Pieces are found left to right, so two equal
  // lines get their own places; a piece before the last one found is looked for from the start.
  // find(piece) → source offset of the piece (the block's { when not found), and
  // find.mark is where that piece starts in this.s; find.inside(mark, piece, part) → offset of part (a string or a
  // RegExp) inside that piece, or of the piece itself when part is not there.
  finder(){ const b0=this.rawAt, end=this.rawEnd, open=this.at(b0-1); let cur=b0;
    const find=piece=>{ const p=String(piece ?? '').trim(); let k=p ? this.s.indexOf(p, cur) : -1;
      if (p && (k<0 || k+p.length>end)) k=this.s.indexOf(p, b0); // a note about an earlier piece
      if (k<0 || k+p.length>end){ find.mark=-1; return open; } find.mark=k; cur=Math.max(cur, k+p.length); return this.at(k); };
    find.mark=-1; find.open=open;
    find.inside=(mark, piece, part)=>{ if (mark<0) return open; const text=this.s.slice(mark, mark+String(piece ?? '').trim().length);
      let j=-1; if (part instanceof RegExp){ const m=part.exec(text); if (m) j=m.index; } else if (part) j=text.indexOf(part);
      return this.at(mark+Math.max(0,j)); };
    return find; }
  group(){ // expects '{'
    if (this.peek()!=='{') this.err(CODES.EXPECTED_GROUP, 'توقعت { بعد الأمر');
    this.i++; const gi=this.i; const r=this.seq('}'); r.pos=this.at(gi); if (this.peek()!=='}') this.err(CODES.UNCLOSED_BRACE, 'قوس { مفتوح ولم يُغلق', this.at(gi-1)); this.i++; return r;
  }
  raw(){ // text inside {...} kept as typed
    if (this.peek()!=='{') this.err(CODES.EXPECTED_GROUP, 'توقعت { بعد الأمر');
    let dep=0, j=this.i;
    for (; j<this.s.length; j++){ const ch=this.s[j]; if(ch==='{') dep++; else if(ch==='}'){ dep--; if(dep===0) break; } }
    if (j>=this.s.length) this.err(CODES.UNCLOSED_BRACE, 'قوس } غير مغلق');
    const r=this.s.slice(this.i+1,j); this.rawAt=this.i+1; this.rawEnd=j; this.i=j+1; return r;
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
  // A piece read on its own (نص{$…$}, a block label) is measured before anything walks it (moving its positions,
  // the notes): its structures can nest without brackets (س^٢^٢…), so the bracket check of parse() cannot see
  // them, and a walk over 5000 levels throws RangeError (0.4.2). Deeper than maxDepth stops the whole parse;
  // parse() measures the whole tree again afterwards, so the depth outside the piece is counted too.
  bounded(nodes, where){ const max=this.ctx.maxDepth; if (max==null || max===Infinity) return nodes;
    const d=depthOf(nodes); if (d.depth>max) throw new LimitError(CODES.LIMIT_DEPTH, `المعادلة متداخلة أكثر من الحد (${max} مستوى)؛ قسّمها إلى أجزاء`, where(d.at));
    return nodes; }
  // a piece of source read on its own (a label in a block body), with no positions
  child(src){ return new P(src, this.ctx); }
  // a label inside a block body: read as math, or kept as a word when it cannot be read. The word is drawn as
  // before, and the reason is a note at the label (0.4.1: it was silent), or at the block's { when not found.
  label(t){ const k=this.rawAt!=null ? this.s.indexOf(String(t).trim(), this.rawAt) : -1, pos=k>=0 && k<this.rawEnd ? this.at(k) : (this.rawAt!=null ? this.at(this.rawAt-1) : null);
    try { return this.bounded(new P(normalizeMap(t).s, this.ctx).seq(null), () => pos); } catch(e){ if (!(e instanceof ParseError)) throw e;
    this.note(CODES.MATH_AS_TEXT, `«${String(t).trim()}» لم يُقرأ رياضيات فرُسم كلمة: ${e.message}`, pos);
    return [{t:'txt',s:t,k:'word'}]; } }
  // the first line of a piece of source parsed as a whole (math inside نص{$…$}); null when it cannot be read
  // to maps an offset in src to one in the whole source (notes of the piece are moved with it)
  // When it cannot be read it is drawn as text, as before, and the reading error becomes a note at its place
  // (0.4.1: validate('نص{$كسر{١}$}') said nothing).
  segment(src, to){ const ctx={notes:[], maxDepth:this.ctx.maxDepth}; let r=null; try { r=parse(src, ctx)[0]; } catch(e){ if (!(e instanceof ParseError)) throw e;
      ctx.notes.push({code:CODES.MATH_AS_TEXT, message:`ما بين $…$ لم يُقرأ رياضيات فرُسم نصًا: ${e.message}`, pos:e.pos ?? 0}); }
    if (r) this.bounded(r, at => at!=null && to ? to(at) : null);
    for (const n of ctx.notes) this.ctx.notes.push({...n, pos: n.pos!=null && to ? to(n.pos) : null}); return r; }
}
Object.assign(P.prototype, named, commands, tokens, sets, trees, numberLine, graph);

function parse(src, ctx={notes:[]}){
  let off=0; src=joinRows(src);
  // a line inside a wrapper that runs over several lines: the wrapper is opened again before it and closed after it
  let open=[];
  return src.split('\n').map(line => { const head=open.join(''), full0=head+line, gs=[];
    for (let i=0;i<full0.length;i++){ if (full0[i-1]==='\\') continue; if (full0[i]==='{') gs.push(wrapOpener(full0.slice(Math.max(0,i-60),i+1))); else if (full0[i]==='}') gs.pop(); }
    open = gs.length && gs.every(Boolean) ? gs : [];
    const full=full0+'}'.repeat(open.length);
    const {s:ns, map:m0}=normalizeMap(full), map=head||open.length ? m0.map(x=>Math.min(line.length, Math.max(0, x-head.length))) : m0;
    const p=new P(ns, ctx); p.map=map; p.off=off; off+=line.length+1; return p.seq(null); });
}

export { P, splitRows, parse };
