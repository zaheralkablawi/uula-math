// SPDX-License-Identifier: UNLICENSED
// A grid body (matrix, table, system): rows split at ; and cells at &, spaces trimmed at both ends of a cell.
function splitRows(nodes){
  const rows=[[[]]];
  for (const n of nodes){
    if (n.t==='txt' && (n.s===';'||n.s==='؛')) rows.push([[]]);
    else if (n.t==='txt' && n.s==='&') rows[rows.length-1].push([]);
    else rows[rows.length-1][rows[rows.length-1].length-1].push(n);
  }
  return rows.map(r=>r.map(c=>{ while(c.length && c[0].t==='space') c.shift(); while(c.length && c[c.length-1].t==='space') c.pop(); return c; }));
}

export { splitRows };
