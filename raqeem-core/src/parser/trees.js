// SPDX-License-Identifier: UNLICENSED
// Tree-shaped blocks: probability tree (شجرة.احتمالات), factor tree (تحليل.شجرة) and the column
// prime factorization (تحليل.رأسي). Mixed into P by parser/core.js.
import { CODES } from '../errors.js';

const methods = {
  ptree(){
    this.i+=13; const body=this.raw(); let k=0; // probability tree: each branch  الحدث : الاحتمال (فرع * فرع); first branch on top
    const SEP=/[*×∗·;؛]/, lab=t=>{ t=t.trim(); if (!t) return null; return this.label(t); };
    const ws=()=>{ while (k<body.length && /\s/.test(body[k])) k++; };
    const node=()=>{ ws(); let a=k, d=0; while (k<body.length){ const ch=body[k]; if (ch==='{') d++; else if (ch==='}') d--; else if (!d && (/[()]/.test(ch) || SEP.test(ch))) break; k++; }
      const L=body.slice(a,k).trim(); ws(); const kids=[];
      if (body[k]==='('){ k++; for(;;){ ws(); if (k>=body.length) break; if (body[k]===')'){ k++; break; } if (SEP.test(body[k])){ k++; continue; } const c=node(); if (c) kids.push(c); else k++; } }
      if (!L && !kids.length) return null; const ci=L.search(/[:：]/), ev=ci<0?L:L.slice(0,ci), pr=ci<0?'':L.slice(ci+1);
      return {l:lab(ev)||[{t:'txt',s:' ',k:'word'}], p:lab(pr), kids}; };
    const root={l:null, p:null, kids:[]}; for(;;){ ws(); if (k>=body.length) break; if (SEP.test(body[k])||body[k]===')'){ k++; continue; } const c=node(); if (c) root.kids.push(c); else k++; }
    if (!root.kids.length) this.err(CODES.BLOCK_CONTENT, 'اكتب الفروع: الحدث : الاحتمال', this.at(this.rawAt-1));
    return {t:'ptree', root}; 
  },
  ftree(){
    this.i+=10; const body=this.raw(); let k=0; // factor tree: root, then each branch as  عدد (عدد * عدد); the first branch is drawn on the right
    const SEP=/[*×∗·;؛]/, lab=t=>{ t=t.trim(); return this.label(t); };
    const ws=()=>{ while (k<body.length && /\s/.test(body[k])) k++; };
    const node=()=>{ ws(); let a=k; while (k<body.length && !/[()]/.test(body[k]) && !SEP.test(body[k])) k++; const L=body.slice(a,k).trim(); ws(); const kids=[];
      if (body[k]==='('){ k++; for(;;){ ws(); if (k>=body.length) break; if (body[k]===')'){ k++; break; } if (SEP.test(body[k])){ k++; continue; } const c=node(); if (c) kids.push(c); else k++; } }
      return L||kids.length ? {l:lab(L||' '), kids} : null; };
    const root=node(); if (!root) this.err(CODES.BLOCK_CONTENT, 'اكتب العدد أولًا', this.at(this.rawAt-1)); for(;;){ ws(); if (k>=body.length) break; if (SEP.test(body[k])||body[k]===')'){ k++; continue; } const c=node(); if (c) root.kids.push(c); else k++; }
    return {t:'ftree', root}; 
  },
  factor(){
    this.i+=10; const body=this.raw(); // prime factorization: one row per line, number | factor
    let brace=null, bn=0; // a line «أقواس» (or «أقواس أس»): equal factors in a row get a brace on the left with their factor (or its power) beside it; «أقواس ٢» / «أقواس ٣»: a brace for every pair / three (square, cube roots)
    const rows=body.split(/[;؛]/).map(r=>r.trim()).filter(Boolean).filter(r=>{ const m=/^أقواس(\s+(أس|اس|أسس))?(\s+([0-9٠-٩]+))?$/.exec(r); if (m){ brace=m[2] ? 'pow' : 'on'; if (m[4]) bn=+m[4].replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)); return false; } return true; }).map(r=>{ const k=r.search(/[|│]/); const [a,b]=k<0?[r,'']:[r.slice(0,k),r.slice(k+1)];
      const cell=t=>{ t=t.trim(); if (!t) return null; return this.label(t); }; return [cell(a), cell(b)]; });
    return brace ? (bn>1 ? {t:'factor', rows, brace, bn} : {t:'factor', rows, brace}) : {t:'factor', rows}; 
  },
};

export default methods;
