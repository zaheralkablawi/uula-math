import asyncio, json, sys, os
from playwright.async_api import async_playwright
E=json.load(open(sys.argv[1],encoding='utf8'))
JS="""async (E)=>{ const enc=new TextEncoder(); const H=async s=>{const b=await crypto.subtle.digest('SHA-1',enc.encode(s));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')};
  const src=document.getElementById('src'), o=[];
  for (const c of E){ src.value=c; try{ window.__aeqIn.update(); }catch(e){}
    const h=(window.__aeq.st.hits||[]).map(x=>[Math.round(x.x),Math.round(x.y),Math.round(x.w),Math.round(x.h),x.o0,x.o1]);
    o.push(await H(JSON.stringify(h))); } return o; }"""
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(**({'executable_path':os.environ['CHROME']} if os.environ.get('CHROME') else {})); R={}
    for name in ('stable','exp'):
      pg=await b.new_page(); await pg.route('**/office.js', lambda r: r.fulfill(body='', content_type='text/javascript')); await pg.route('https://**', lambda r: r.abort())
      await pg.goto('file://'+os.path.abspath(f'{name}.html')); await pg.wait_for_timeout(1500); R[name]=[]
      for k in range(0,len(E),300): R[name]+=await pg.evaluate(JS,E[k:k+300])
    await b.close()
  d=[i for i in range(len(E)) if R['stable'][i]!=R['exp'][i]]
  print(sys.argv[1],'hits-diff',len(d)); json.dump(d,open(sys.argv[1]+'.hits.json','w'))
asyncio.run(main())
