// SPDX-License-Identifier: UNLICENSED

function normalize(s){
  return s.replace(/[\u200E\u200F]/g,' ').replace(/<=/g,'≤').replace(/>=/g,'≥').replace(/!=/g,'≠').replace(/\+-/g,'±')
          .replace(/\*/g,'×').replace(/-/g,'−').replace(/\.\.\./g,'…')
          .replace(/\\\{/g,'\u0002').replace(/\\\}/g,'\u0001'); // \{ \} drawn mirrored like a set group (2026-12-16: \{ was drawn the LTR way)
}
function normalizeMap(line){
  const MULTI=[['\\{','\u0002'],['\\}','\u0001'],['<=','≤'],['>=','≥'],['!=','≠'],['+-','±'],['...','…']];
  const ONE={'*':'×','-':'−','\u200F':' ','\u200E':' '}; // RLM (keeps the caret on the right of a lone − / = line) counts as a space
  let out='', map=[];
  // inside نص{…} (outside its $…$) a hyphen between two letters and * stay as typed: they are text, not minus/times
  const txt=new Uint8Array(line.length+1); { const st=[]; let math=false;
    for (let i=0;i<line.length;i++){ const c=line[i];
      if (c==='{' && line[i-1]!=='\\'){ st.push(/(^|[^\p{L}.])نص$/u.test(line.slice(Math.max(0,i-4),i))); continue; }
      if (c==='}' && line[i-1]!=='\\'){ st.pop(); continue; }
      const inT=st.length && st[st.length-1]; if (inT && c==='$'){ math=!math; continue; } if (!inT) math=false;
      if (inT && !math) txt[i]=1; } }
  for (let i=0;i<line.length;){
    const m=MULTI.find(([a])=>line.startsWith(a,i));
    if (m){ out+=m[1]; map.push(i); i+=m[0].length; continue; }
    const c=line[i];
    if (c==='\r'){ i++; continue; } // CR of Windows line ends (CRLF) is not drawn (0.2.0: it was drawn as a symbol); offsets stay those of the source
    if (txt[i] && (c==='*' || (c==='-' && /\p{L}/u.test(line[i-1]||'') && /\p{L}/u.test(line[i+1]||'')))){ out+=c; map.push(i); i++; continue; }
    out+= ONE[c] || (c>='۰'&&c<='۹' ? String.fromCharCode(c.charCodeAt(0)-0x06F0+0x0660) : c); map.push(i); i++; // Persian digits ۱۲۳ = ١٢٣
  }
  map.push(line.length);
  return {s:out, map};
}
function joinRows(src){
  // a set's braces {…} running over several lines: the lines stay lines, and the braces are drawn (the opening one on the first line, the closing one on the last)
  const st=[], set=new Set();
  for (let i=0;i<src.length;i++){ const c=src[i]; if (src[i-1]==='\\') continue;
    if (c==='{') st.push(i); else if (c==='}' && st.length){ const o=st.pop(), pv=src[o-1];
      if (src.slice(o,i).includes('\n') && (o===0 || !/[\p{L}\p{N}}\]_^.]/u.test(pv))){ set.add(o); set.add(i); } } }
  let d=0, out=''; const gs=[]; // open groups: is each one a text/format wrapper (نص{…}, لون{…}{…} …)?
  for (let i=0;i<src.length;i++){ const c=src[i];
    if (src[i-1]==='\\'){ out+=c; continue; } // \{ \} are drawn braces, not groups
    if (set.has(i)){ out+= c==='{' ? '\u0002' : '\u0001'; continue; }
    if (c==='{'){ d++; gs.push(!!wrapOpener(src.slice(Math.max(0,i-60), i+1))); } else if (c==='}'){ d=Math.max(0,d-1); gs.pop(); }
    if (c==='\n' && d>0 && gs.every(Boolean)){ out+='\n'; continue; } // Enter inside نص{…} (or a color, weight, font, size) is always a new line
    if (c==='\n' && d>0){ const prev=out.replace(/[ \t\r]+$/,'').slice(-1), next=(src.slice(i+1).match(/^[ \t\r]*(.)/)||[])[1];
      out += (prev==='{' || prev===';' || prev==='' || next==='}' || next===';' || next===undefined || next==='\n') ? ' ' : ';'; }
    else out+=c; }
  return out;
}
function wrapOpener(t){ const m=/(?:(?:نص|رمز)\{|(?:لون|سماكة|بخط|حجم)\{[^{}\n]*\}\{)$/.exec(t); return m ? m[0] : ''; }

export { normalize, normalizeMap, joinRows, wrapOpener };
