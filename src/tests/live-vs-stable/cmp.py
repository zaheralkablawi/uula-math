import asyncio, json, sys, os
from playwright.async_api import async_playwright
E=json.load(open(sys.argv[1],encoding='utf8'))
JS="""async (E)=>{ const enc=new TextEncoder(); const H=async s=>{const b=await crypto.subtle.digest('SHA-1',enc.encode(s));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}; const o=[];
  for (const c of E){ let px,tr,t0=performance.now();
    try{ tr=await H(JSON.stringify(window.__aeq.parse(c),(k,v)=>typeof v==='function'?'fn':Array.isArray(v)&&v.pos!==undefined?{pos:v.pos,items:[...v]}:v)); }catch(e){ tr='ERR '+e.message+' @'+e.pos; }
    try{ window.__aeq.render(c.trim()?c:' '); px=await H(window.__aeq.canvas.toDataURL()); }catch(e){ px='ERR '+e.message; }
    o.push([px,tr,performance.now()-t0]); } return o; }"""
async def run(pg,url):
    await pg.goto(url); await pg.wait_for_timeout(2000); out=[]
    for k in range(0,len(E),200): out+=await pg.evaluate(JS,E[k:k+200])
    return out
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(**({'executable_path':os.environ['CHROME']} if os.environ.get('CHROME') else {})); R={}
    for name in ('stable','exp'):
      pg=await b.new_page(); errs=[]; pg.on('pageerror', lambda e,errs=errs: errs.append(str(e)))
      await pg.route('**/office.js', lambda r: r.fulfill(body='', content_type='text/javascript')); await pg.route('https://**', lambda r: r.abort())
      R[name]=await run(pg,'file://'+os.path.abspath(f'{name}.html')); R[name+'_err']=errs; await pg.close()
    await b.close()
  a,b=R['stable'],R['exp']
  px=[i for i in range(len(E)) if a[i][0]!=b[i][0]]; tr=[i for i in range(len(E)) if a[i][1]!=b[i][1]]
  print(sys.argv[1],'n',len(E),'pixel-diff',len(px),'tree-diff',len(tr),'time stable %.0f ms exp %.0f ms'%(sum(x[2] for x in a),sum(x[2] for x in b)),'pageerrors',R['stable_err'][:2],R['exp_err'][:2])
  json.dump({'px':px,'tr':tr,'a':[a[i] for i in tr],'b':[b[i] for i in tr]},open(sys.argv[1]+'.diff.json','w'),ensure_ascii=False)
asyncio.run(main())
