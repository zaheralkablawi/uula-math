// SPDX-License-Identifier: UNLICENSED
// Set diagrams: arrow diagrams (مخطط.سهمي) and Venn diagrams (فن). Their bodies are lines «name : elements»,
// read here into the presentation tree (docs/AST.md). Mixed into P by parser/core.js.
import { colorOf } from '../colors.js';
import { CODES } from '../errors.js';
import { HINTW, SET_NAMES, toLatinDigits } from '../symbols.js';

// Set names inside block bodies (Venn, arrow diagrams). Every spelling of a tailed set letter becomes the bare letter,
// which nameLab draws tailed again: the Mazeri glyphs of old pictures (U+E072–E075), the tailed Unicode letters,
// the old doubled letters (شش) and مجموعة{X} (Raqeem 2026-12-16). Before 0.2.0 شش and مجموعة{ش} were not seen as the
// universal set: each became one more circle. Letters with no short tailed name (ن ل م ك …) keep مجموعة{X}, which the parser draws tailed.
const setNames = w => w
  .replace(/مجموعة\{\s*([سشصحع])\s*\}/g, '$1')
  .replace(/(?<!\p{L})([سشصحع])\1(?!\p{L})/gu, '$1') // سس شش … : the old doubled letters
  .replace(/[\uE073\u{1EE4E}]/gu,'س').replace(/[\uE074\u{1EE54}]/gu,'ش').replace(/[\uE075\u{1EE51}]/gu,'ص').replace(/[\uE072\u{1EE47}]/gu,'ح').replace(/\u{1EE4F}/gu,'ع');

// a placeholder of the visual editor (عدد، العناصر …) is part of a template, not a mistake: no note for it
const hint = t => [...HINTW].some(h => String(t).includes(h));
// how a set name t (after setNames) may have been written in the source: مجموعة{t}, tt (old), or t
const spelling = t => /^[سشصحع]$/.test(t) ? new RegExp(`مجموعة\\{\\s*${t}\\s*\\}|${t}${t}|${t}`) : t;

// The pairs (a ، b) of a relation line, read with their brackets balanced, so that a name may hold brackets
// or braces (نص{أحمد (الأب)}; 0.4.0, the regex stopped at the inner bracket). A group that is not two parts
// split by one comma at its own level stays in rest, as before.
function pairsOf(el){
  const pairs=[]; let rest='', i=0;
  while (i<el.length){
    if (el[i]!=='('){ rest+=el[i++]; continue; }
    let j=i+1, dp=0, db=0; const cut=[];
    for (; j<el.length; j++){ const c=el[j];
      if (c==='{') db++; else if (c==='}') db=Math.max(0,db-1);
      else if (db===0 && c==='(') dp++; else if (db===0 && c===')'){ if (dp===0) break; dp--; }
      else if (db===0 && dp===0 && (c==='،'||c===',')) cut.push(j); }
    if (j>=el.length){ rest+=el.slice(i); break; } // not closed
    const a=cut.length===1 ? el.slice(i+1,cut[0]).trim() : '', b=cut.length===1 ? el.slice(cut[0]+1,j).trim() : '';
    if (a && b) pairs.push([a,b]); else rest+=el.slice(i,j+1);
    i=j+1; }
  return {pairs, rest};
}

const methods = {
  arrows(){ const s=this.s;
    const isRect=s.startsWith('مخطط.سهمي.مستطيل', this.i); this.i+=isRect?16:9; const body=this.raw(), find=this.finder();
    // arrow diagram: one set (النقاط : …) or two sets (س : … / ص : …), then العلاقة : (أ، ب)، …
    const lab=t=>{ t=t.trim(); return this.label(t); };
    const key=t=>toLatinDigits(t).replace(/\s+/g,'').replace(/[−–]/g,'-');
    const untail=setNames;
    const mk=()=>({els:[], idx:new Map(), add(e,hintOk){ e=e.trim(); if (!e) return -1; if (HINTW.has(e)){ if (!hintOk) return -1; this.els.push(lab(e)); return this.els.length-1; } const k=key(e); if (!this.idx.has(k)){ this.idx.set(k, this.els.length); this.els.push(lab(e)); } return this.idx.get(k); }});
    const one=mk(), sets=[], pairs=[]; let rev=false, oneAt=null;
    for (const ln of body.split(/[;؛]/).map(x=>x.trim()).filter(Boolean)){ const at=find(ln), mark=find.mark; const ci=ln.search(/[:：]/); const nm=untail(ci<0?'':ln.slice(0,ci)).replace(/\s+/g,''), el=ci<0?ln:ln.slice(ci+1);
      if (/^عكس(ال)?(اسهم|أسهم)?$/.test(ln.replace(/\s+/g,''))){ rev=true; continue; } // عكس الأسهم: the arrows point the other way (Zaher 2026-12-14)
      if (/^(ال)?(نقاط|عناصر|مجموعة)$/.test(nm)){ el.split(/[،,]/).forEach(x=>one.add(x,true)); oneAt=oneAt ?? at; continue; }
      if (/^(ال)?علاقة$/.test(nm) || !nm){ const r=pairsOf(el); pairs.push(...r.pairs);
        const rest=r.rest.replace(/[\s،,]+/g,' ').trim(); if (rest && !hint(rest)) this.note(CODES.IGNORED_LINE, `«${rest}» في العلاقة ليس زوجًا (أ ، ب): لم يُرسم`, find.inside(mark, ln, rest.split(' ')[0])); continue; }
      const S=mk(); S.name=nm; S.at=at; el.split(/[،,]/).forEach(x=>S.add(x,true)); sets.push(S); }
    for (const S of sets.slice(2)) this.note(CODES.IGNORED_LINE, `«${S.name}» مجموعة ثالثة: المخطط يرسم مجموعتين فقط، فلم تُرسم`, S.at);
    if (sets.length===1) this.note(CODES.IGNORED_LINE, `مجموعة واحدة «${sets[0].name}» لا تُرسم وحدها: اكتب مجموعتين، أو «النقاط : …»`, sets[0].at);
    if (sets.length>=2 && oneAt!==null) this.note(CODES.IGNORED_LINE, 'سطر «النقاط» لا يُستعمل مع مجموعتين: لم يُرسم', oneAt);
    const nameLab=q=>SET_NAMES.has(q) ? [{t:'txt',s:q,k:'set'}] : lab(q);
    if (sets.length>=2){ const [A,B]=sets, rel=[]; for (const [a,b] of pairs){ const i=A.add(a), j=B.add(b); if (i>=0 && j>=0) rel.push([i,j]); }
      return {t:'arrows2', A:{els:A.els, name:nameLab(A.name)}, B:{els:B.els, name:nameLab(B.name)}, rel, rect:isRect, rev}; }
    const rel=[]; for (const [a,b] of pairs){ const i=one.add(a), j=one.add(b); if (i>=0 && j>=0) rel.push(rev?[j,i]:[i,j]); }
    if (!one.els.length) this.err(CODES.BLOCK_CONTENT, 'اكتب النقاط: النقاط : ١، ٢، ٣', find.open);
    return {t:'arrows', pts:one.els, rel}; 
  },
  venn(){ const s=this.s;
    this.i+=s.startsWith('فن{', this.i)?2:8; const body=this.raw(), find=this.finder(); // Venn: one line per region  أ : ١، ٢ / أ ∩ ب : ٣ / ش : ٧
    const lab=t=>{ t=t.trim(); return this.label(t); };
    const sets=[], reg={}, raw={}, inter=[]; let U=null, uRaw=[];
    const untail=setNames;
    const key=t=>HINTW.has(t) ? Symbol() : toLatinDigits(t).replace(/\s+/g,'').replace(/[−–]/g,'-');
    const shadeSrc=[]; let flip=false, forceLay='', subPair=null, mix=0, vsize=0, voval=0, vbold=false, uhide=false;
    const int=(v, at)=>{ const x=parseInt(toLatinDigits(v.trim())); if (isNaN(x) && !hint(v)) this.note(CODES.IGNORED_VALUE, `«${v.trim()}» ليس عددًا: لم يُستعمل`, at); return x||0; };
    let subAt=null, apartAt=null, uAt=null;
    for (const ln of body.split(/[;؛]/).map(x=>x.trim()).filter(Boolean)){ const at=find(ln), mark=find.mark; if (/^مقلوبة?$/.test(ln.replace(/\s+/g,''))){ flip=true; continue; } const ci=ln.search(/[:：]/); const nm=untail((ci<0?ln:ln.slice(0,ci)).trim()), el=ci<0?'':ln.slice(ci+1);
      if (/^(ت?ظل[ّ]?ي?ل)$/.test(nm.replace(/\s+/g,''))){ shadeSrc.push({txt:untail(el), ln, at, mark}); continue; } // ظلل : س ∩ ع & أحمر
      { const nn=nm.replace(/\s+/g,''); if (nn==='توزيع'){ mix=int(el, find.inside(mark, ln, el.trim())); continue; } if (nn==='أسماءعريضة'){ vbold=true; continue; } if (/^[إا]خفاء(ش|الشاملة)$/.test(nn)){ uhide=true; continue; } // إخفاء ش: the universal set is kept but not drawn (Zaher 2026-12-16) // أسماء عريضة: the set names in bold (Zaher 2026-12-15)
        if (nn==='حجم'){ vsize=int(el, find.inside(mark, ln, el.trim())); continue; } if (/^بيضوي[ةه]?$/.test(nn)){ voval=int(el, find.inside(mark, ln, el.trim())); continue; } // حجم : ١٢٠ (% of the size), بيضوي : ٧٠ (height % of width) (Zaher 2026-12-15) // توزيع : ٣ = another placing of the elements (Zaher 2026-12-14)
        if (/^منفصل(ة|تان|ان)?$/.test(nn)){ forceLay='apart'; apartAt=at; continue; } // the shape without elements (Zaher 2026-12-14): منفصلة = apart, س ⊂ ص = س inside ص
        const sm=/^(.+?)[⊂⊆](.+)$/.exec(nn); if (sm){ subPair=[sm[1], sm[2]]; subAt=at; continue; } }
      const els=el.split(/[،,]/).map(x=>x.trim()).filter(x=>x && !HINTW.has(x)); // the grey word العناصر is not drawn: sets without elements (Zaher 2026-12-14)
      if (/^(ش|الشاملة|خارج|U)$/.test(nm.replace(/\s+/g,''))){ if (uAt!==null) this.note(CODES.IGNORED_LINE, 'المجموعة الشاملة مكتوبة مرتين: رُسم السطر الأخير وحده', uAt); U=nm.replace(/\s+/g,'')==='خارج'?'':nm.trim(); uRaw=els; uAt=at; continue; }
      const parts=nm.split(/[∩]/).map(x=>x.replace(/\s+/g,'')).filter(Boolean); if (!parts.length){ this.note(CODES.IGNORED_LINE, 'سطر بلا اسم مجموعة قبل «:»: لم يُرسم', at); continue; }
      for (const q of parts){ if (!sets.includes(q) && sets.length<3) sets.push(q); else if (!sets.includes(q)) this.note(CODES.IGNORED_LINE, `«${q}» مجموعة رابعة: الشكل يرسم ثلاث مجموعات فقط، فلم تُرسم`, at); }
      const k=parts.map(q=>sets.indexOf(q)).filter(i=>i>=0).sort().join(''); if (!k) continue;
      raw[k]=(raw[k]||[]).concat(els); if (k.length>1 && els.some(e=>!HINTW.has(e))) inter.push(k); }
    let out;
    if (inter.length){ for (const k in raw) reg[k]=raw[k].map(lab); out=uRaw.map(lab); } // regions written by hand: أ means «أ only»
    else { // only the sets are written: every element goes to its region by itself, and ش keeps what is outside them all
      const seen=new Map(), order=[];
      sets.forEach((q,i)=>{ for (const e of raw[String(i)]||[]){ const kk=key(e); if (!seen.has(kk)){ seen.set(kk,{e,m:new Set()}); order.push(kk); } seen.get(kk).m.add(i); } });
      for (const kk of order){ const o=seen.get(kk), r=[...o.m].sort().join(''); (reg[r]=reg[r]||[]).push(lab(o.e)); }
      out=uRaw.filter(e=>!seen.has(key(e))).map(lab);
      if (sets.length===2){ const rc={}; for (const kk of order){ const o=seen.get(kk); if (!HINTW.has(o.e)){ const r=[...o.m].sort().join(''); rc[r]=(rc[r]||0)+1; } }
        const a=rc['0']>0, b=rc['1']>0, ab=rc['01']>0; var lay = a && b && !ab ? 'apart' : (ab && !a && b ? 'sub0' : (ab && a && !b ? 'sub1' : '')); } }
    if (sets.length===2){ if (forceLay==='apart') lay='apart'; else if (subPair){ const i=sets.indexOf(subPair[0]); if (i>=0 && sets.indexOf(subPair[1])===1-i) lay='sub'+i; } }
    if (subPair && !(sets.length===2 && forceLay!=='apart' && lay==='sub'+sets.indexOf(subPair[0]))) this.note(CODES.IGNORED_LINE, sets.length!==2 ? 'سطر ⊂ يعمل مع مجموعتين فقط: لم يُستعمل' : forceLay==='apart' ? 'سطرا «منفصلة» و⊂ معًا: استُعمل «منفصلة»' : `لم أعرف مجموعتي «${subPair.join(' ⊂ ')}»: لم يُستعمل السطر`, subAt);
    if (forceLay==='apart' && sets.length!==2) this.note(CODES.IGNORED_LINE, 'سطر «منفصلة» يعمل مع مجموعتين فقط: لم يُستعمل', apartAt);
    if (sets.length===2 && subPair && (lay==='sub0' || lay==='sub1')){ const ii=lay[3]; if (reg[ii] && reg[ii].length){ reg['01']=(reg['01']||[]).concat(reg[ii]); delete reg[ii]; } } // inside: the inner set's elements sit inside both circles
    if (sets.length<1) this.err(CODES.BLOCK_CONTENT, 'اكتب مجموعة واحدة على الأقل: أ : …', find.open); // one set = one circle (Zaher 2026-12-14)
    // shading: ∩ ∪ − (difference), ′ or ' (complement), brackets; each region is a key of set indices ('01'…) or 'out'
    const N=sets.length, ALL=['out']; for (let m=1;m<(1<<N);m++){ let k=''; for (let i=0;i<N;i++) if (m&(1<<i)) k+=i; ALL.push(k); }
    const shade=[]; shadeSrc.forEach(({txt, ln, at, mark},si)=>{ const ai=txt.lastIndexOf('&'), ex=(ai<0?txt:txt.slice(0,ai)), col=ai<0?null:colorOf(txt.slice(ai+1));
      const tk=[]; const re=/\s*([()∩∪\-−\\'′]|[^\s()∩∪\-−\\'′]+)/gy; let mm; while ((mm=re.exec(ex))) tk.push(mm[1]); let q=0;
      const atom=()=>{ const t=tk[q++]; let S; if (t==='('){ S=E(); if (tk[q]===')') q++; } else if (t==='ش'||t==='الشاملة') S=new Set(ALL); else { const i=sets.indexOf((t||'').replace(/\s+/g,'')); if (i<0) this.err(CODES.UNKNOWN_SET, 'لم أعرف المجموعة: '+(t||''), t ? find.inside(mark, ln, spelling(t)) : at); S=new Set(ALL.filter(k=>k.includes(String(i)))); }
        while (tk[q]==="'"||tk[q]==='′'){ q++; S=new Set(ALL.filter(k=>!S.has(k))); } return S; };
      const T=()=>{ let S=atom(); while (tk[q]==='∩'){ q++; const B=atom(); S=new Set([...S].filter(k=>B.has(k))); } return S; };
      const E=()=>{ let S=T(); while (tk[q]==='∪'||tk[q]==='-'||tk[q]==='−'||tk[q]==='\\'){ const o=tk[q++], B=T(); S=o==='∪' ? new Set([...S,...B]) : new Set([...S].filter(k=>!B.has(k))); } return S; };
      if (!tk.length){ this.note(CODES.IGNORED_LINE, 'سطر تظليل بلا مجموعات: لم يُرسم', at); return; }
      shade.push({keys:[...E()], color: col || ['#2072e0','#e8533f','#2fa84f','#f0a020'][si%4]});
      if (q<tk.length) this.note(CODES.IGNORED_LINE, `بقية التظليل «${tk.slice(q).join(' ')}» لم تُفهم: ظُلّل ما قبلها فقط`, find.inside(mark, ln, tk[q])); });
    const nameLab=q=>SET_NAMES.has(q) ? [{t:'txt',s:q,k:'set'}] : lab(q); // set names in the tailed letters of the booklet
    if (uhide){ U=null; out=[]; }
    return {t:'venn', sets:sets.map(nameLab), n:sets.length, reg, U:U===null?null:(U?nameLab(U.replace(/\s+/g,'')):[]), out, shade, lay:typeof lay==='string'?lay:'', flip, mix, vsize, voval, bold:vbold}; 
  },
};

export default methods;
