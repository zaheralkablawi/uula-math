import asyncio, json, sys, os
from playwright.async_api import async_playwright
E=json.load(open(sys.argv[1] if len(sys.argv)>1 else 'ref.json',encoding='utf8'))
JS="""(E)=>{ const P=window.__aeq.parse, best=f=>{let m=1e9; for(let k=0;k<3;k++){const t=performance.now(); try{f()}catch(e){} m=Math.min(m,performance.now()-t);} return m;};
  const r={};
  r.corpusParse=best(()=>{ for(const c of E) try{P(c)}catch(e){} });
  r.long95k=best(()=>P('٢س + ٣ = كسر{١}{٢} '.repeat(5000)));
  r.longText=best(()=>P('نص{'+'كلمة $س^٢$ '.repeat(3000)+'}'));
  r.graphLong=best(()=>P('تمثيل.بياني{ص = '+'(س + ١)^٨'.repeat(3000)+' ; شبكة}'));
  r.formula30k=best(()=>P('رسم{'+'س+'.repeat(15000)+'س}'));
  r.deepPow=best(()=>P('س'+'^٢'.repeat(5000)));
  r.render95k=best(()=>window.__aeq.render('٢س + ٣ = كسر{١}{٢} '.repeat(1000)));
  return r; }"""
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(**({'executable_path':os.environ['CHROME']} if os.environ.get('CHROME') else {}))
    for name in ('stable','exp'):
      pg=await b.new_page(); await pg.route('**/office.js', lambda r: r.fulfill(body='', content_type='text/javascript')); await pg.route('https://**', lambda r: r.abort())
      await pg.goto('file://'+os.path.abspath(f'{name}.html')); await pg.wait_for_timeout(1500)
      r=await pg.evaluate(JS,E); print(name,{k:round(v,1) for k,v in r.items()})
    await b.close()
asyncio.run(main())
