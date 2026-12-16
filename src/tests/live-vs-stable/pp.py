import asyncio, json, sys, os
from playwright.async_api import async_playwright
E=json.load(open(sys.argv[1] if len(sys.argv)>1 else 'ref.json',encoding='utf8'))
M='http://schemas.openxmlformats.org/officeDocument/2006/math'
def om(inner): return f'<m:oMath xmlns:m="{M}">{inner}</m:oMath>'
R=lambda t:f'<m:r><m:t>{t}</m:t></m:r>'
OM=[om(R('س')+'<m:sSup><m:e>'+R('س')+'</m:e><m:sup>'+R('2')+'</m:sup></m:sSup>'+R('+3=7')),
    om('<m:f><m:num>'+R('1')+'</m:num><m:den>'+R('2')+'</m:den></m:f>'+R('+')+'<m:f><m:num>'+R('س')+'</m:num><m:den>'+R('4')+'</m:den></m:f>'),
    om('<m:rad><m:radPr><m:degHide m:val="1"/></m:radPr><m:deg/><m:e>'+R('25')+'</m:e></m:rad>'+R('=5')),
    om('<m:rad><m:deg>'+R('3')+'</m:deg><m:e>'+R('8')+'</m:e></m:rad>'),
    om('<m:d><m:e>'+R('س-1')+'</m:e></m:d><m:d><m:e>'+R('س+1')+'</m:e></m:d>'),
    om('<m:nary><m:naryPr><m:chr m:val="∑"/></m:naryPr><m:sub>'+R('ر=1')+'</m:sub><m:sup>'+R('ن')+'</m:sup><m:e>'+R('ر')+'</m:e></m:nary>')]
JS="""async ([E,OM])=>{ const enc=new TextEncoder(); const H=async s=>{const b=await crypto.subtle.digest('SHA-1',enc.encode(s));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('').slice(0,16)};
  const src=document.getElementById('src'), btn=document.getElementById('insertDoc'), out=[];
  const one=async code=>{ window.__ins=[]; src.value=code; src.dispatchEvent(new Event('input',{bubbles:true})); await new Promise(r=>setTimeout(r,120)); btn.click(); for (let k=0;k<40 && !window.__ins.length;k++) await new Promise(r=>setTimeout(r,25));
    const x=window.__ins[0]; return x ? [x.type, Math.round(x.w*10)/10, Math.round(x.h*10)/10, await H(x.d)] : ['NOT INSERTED']; };
  for (const c of E) out.push(await one(c));
  for (const x of OM){ let code; try{ code=window.__aeq.omml.conv(new DOMParser().parseFromString(x,'application/xml').documentElement); }catch(e){ code='ERR '+e.message; } out.push([code, ...(await one(code))]); }
  const svg=[]; for (const c of E){ try{ svg.push(await H(window.__aeq.makeSVG(c))); }catch(e){ svg.push('ERR '+e.message); } }
  return [out, btn.hidden, svg]; }"""
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(**({'executable_path':os.environ['CHROME']} if os.environ.get('CHROME') else {})); RES={}
    mock=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'mockoffice.js')).read()
    for name in ('stable','exp'):
      pg=await b.new_page(); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
      await pg.route('**/office.js', lambda r: r.fulfill(body=mock, content_type='text/javascript')); await pg.route('https://**', lambda r: r.abort())
      await pg.goto('file://'+os.path.abspath(f'{name}.html')); await pg.wait_for_timeout(1500)
      RES[name]=await pg.evaluate(JS,[E,OM]); RES[name+'e']=errs; await pg.close()
    await b.close()
  a,b2=RES['stable'][0],RES['exp'][0]
  d=[i for i in range(len(a)) if a[i]!=b2[i]]
  print('insert button visible',not RES['exp'][1],'| inserted',sum(1 for x in b2 if x[0]!='NOT INSERTED' and x[-1]!='NOT INSERTED'),'of',len(b2),'| svg',sum(1 for x in b2 if 'xmlSvg' in x),'| differ',len(d),'| pageerrors',RES['stablee'][:2],RES['expe'][:2])
  sv=[i for i in range(len(E)) if RES['stable'][2][i]!=RES['exp'][2][i]]; print('makeSVG (inserted SVG) differ',len(sv),[E[i][:40] for i in sv])
  for i in d: print(' DIFF',i,(E+['OMML']*9)[i][:50] if i<len(E) else 'OMML',a[i],b2[i])
  for x in b2[len(E):]: print(' OMML →',x[0],'|',x[1:])
asyncio.run(main())
