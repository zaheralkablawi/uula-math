# Drives the visual editor the same way on two builds and compares the code and the drawing after each scenario.
import asyncio, json, sys, os
from playwright.async_api import async_playwright
TOOL=lambda ins: f'.p2sec button.ico[data-ins="{ins}"]'
SC=[
 ('type plain', [('click',None),('type','٢س + ٣ = ٧')]),
 ('slash fraction', [('click',None),('type','٣س'),('type','/'),('type','٤'),('key','Tab'),('type',' + ١')]),
 ('tool fraction', [('click',None),('tool','كسر{|}{}'),('type','١'),('key','Tab'),('type','٢'),('key','Tab'),('type','= ٠٫٥')]),
 ('root + power', [('click',None),('tool','جذر{|}'),('type','س'),('tool','^{|}'),('type','٢'),('key','Tab'),('key','Tab'),('type',' − ٤')]),
 ('arrows', [('click',None),('type','أ + ب = ج'),('key','ArrowRight'),('key','ArrowRight'),('key','ArrowRight'),('type','٢'),('key','ArrowLeft'),('key','Backspace')]),
 ('backspace structure', [('click',None),('tool','كسر{|}{}'),('type','٥'),('key','Tab'),('type','٦'),('key','Tab'),('key','Backspace'),('key','Backspace'),('type','٧')]),
 ('matrix rows', [('click',None),('tool','مصفوفة{| & ; & }'),('type','١'),('key','Tab'),('type','٢'),('key','Tab'),('type','٣'),('key','Tab'),('type','٤')]),
 ('system', [('click',None),('tool','نظام{| ; }'),('type','س + ص = ٥'),('key','Tab'),('type','س − ص = ١')]),
 ('text', [('click',None),('type','نص{إذا كان }'),('key','ArrowLeft'),('type','$س = ٣$')]),
 ('limit', [('click',None),('tool','نها{|}'),('type','س ← ٣'),('key','Tab'),('type','س^٢')]),
 ('table', [('click',None),('tool','جدول{| & & ; & & }'),('type','س'),('key','Tab'),('type','١'),('key','Tab'),('type','٢')]),
 ('set letter + venn', [('click',None),('tool','فن{|}'),('wait',400)]),
 ('graph block', [('click',None),('tool','تمثيل.بياني{|}'),('wait',400)]),
 ('number line', [('click',None),('tool','خط.أعداد{|}'),('wait',400)]),
 ('vertical op grid', [('click',None),('tool','عمودي{| ; ; }'),('wait',400),('gridtype','١٢٣٤٥')]),
 ('error shown', [('click',None),('type','كسر{١}{'),('wait',3200)]),
 ('click inside', [('set','كسر{س + ١}{٢} = جذر{٩}'),('clickat',0.5),('type','٧'),('clickat',0.2),('key','Backspace')]),
 ('ocr-like paste', [('set','نص{(أ)}   جذر{٥} × جذر{٥} = ٥\nس^٢ − ٤ = ٠'),('clickat',0.8),('key','End'),('type',' + ١')]),
]
async def play(pg, steps):
  for a,v in steps:
    box=await pg.evaluate("()=>document.getElementById('visBox').getBoundingClientRect().toJSON()")
    if a=='click': await pg.mouse.click(box['x']+box['width']-10, box['y']+20)
    elif a=='clickat': await pg.mouse.click(box['x']+box['width']*v, box['y']+box['height']*0.3)
    elif a=='type': await pg.keyboard.type(v, delay=15)
    elif a=='key': await pg.keyboard.press(v)
    elif a=='tool':
      await pg.click(TOOL(v)); await pg.wait_for_timeout(80)
      if await pg.evaluate("()=>{const p=document.getElementById('visPop'); return !!(p && !p.hidden)}"):
        await pg.click('#visPop button[data-pi] >> nth=0')
    elif a=='wait': await pg.wait_for_timeout(v)
    elif a=='set': await pg.evaluate("(v)=>{const s=document.getElementById('src'); s.value=v; s.dispatchEvent(new Event('input',{bubbles:true}));}", v)
    elif a=='gridtype':
      inp=await pg.query_selector_all('#visGrid input')
      for i,ch in enumerate(v):
        if i<len(inp): await inp[i].fill(ch); await inp[i].dispatch_event('input')
    await pg.wait_for_timeout(60)
  await pg.wait_for_timeout(300)
  return await pg.evaluate("""async ()=>{ const enc=new TextEncoder(); const c=document.getElementById('visBox').querySelector('canvas')||document.getElementById('visBox');
    let img=''; try{ img=c.toDataURL? c.toDataURL():''; }catch(e){}
    const b=await crypto.subtle.digest('SHA-1',enc.encode(img+window.__aeq.canvas.toDataURL()));
    return { src: document.getElementById('src').value, err: (document.getElementById('err')||{}).textContent||'', img:[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('').slice(0,12) }; }""")
async def main():
  async with async_playwright() as p:
    br=await p.chromium.launch(**({'executable_path':os.environ['CHROME']} if os.environ.get('CHROME') else {})); R={}; errs={}
    for name in sys.argv[1:3]:
      R[name]=[]; errs[name]=[]
      for title,steps in SC:
        pg=await br.new_page(viewport={'width':480,'height':900}); pg.on('pageerror', lambda e,n=name: errs[n].append(str(e)))
        await pg.route('**/office.js', lambda r: r.fulfill(body='', content_type='text/javascript')); await pg.route('https://**', lambda r: r.abort())
        await pg.goto('file://'+os.path.abspath(f'{name}.html')); await pg.wait_for_timeout(900)
        await pg.evaluate("()=>{ localStorage.clear(); const s=document.getElementById('src'); s.value=''; s.dispatchEvent(new Event('input',{bubbles:true})); }")
        R[name].append(await play(pg,steps)); await pg.close()
    await br.close()
  a,b=sys.argv[1:3]; same=0
  for i,(t,_) in enumerate(SC):
    x,y=R[a][i],R[b][i]; ok=x==y; same+=ok
    print(('SAME ' if ok else 'DIFF ')+t+' | '+repr(x['src'])[:90]+('' if ok else '\n     '+a+': '+json.dumps(x,ensure_ascii=False)+'\n     '+b+': '+json.dumps(y,ensure_ascii=False)))
  print('scenarios',len(SC),'identical',same,'pageerrors',{k:v[:3] for k,v in errs.items()})
asyncio.run(main())
