from pathlib import Path
from playwright.sync_api import sync_playwright
import json
d=Path('work/v10')
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe')
 p=b.new_page(viewport={'width':1440,'height':900},reduced_motion='reduce')
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda m:errors.append(m.text[:300]) if m.type=='error' else None)
 p.on('console',lambda m: print(m.type,ascii(m.text[:250])) if m.type in ['error','warning'] else None)
 p.on('requestfailed',lambda r:print('failed',r.url,r.failure))
 print(b.version)
 p.goto('http://127.0.0.1:4190/')
 for i in range(20):
  p.wait_for_timeout(4000)
  print(ascii(p.evaluate('document.querySelector("#loading").textContent')),ascii(errors[:1]),p.evaluate('window.auroraMeasurement?.samples'))
  if p.evaluate('window.auroraMeasurement?.samples===8'):break
 def settled():
  p.wait_for_function('window.auroraMeasurement?.samples===8',timeout=85000)
  return p.evaluate('auroraMeasurement')
 a=settled(); assert a['hdr']
 print('HDR ok')
 p.mouse.move(350,370);p.mouse.down();p.mouse.move(650,460,steps=18)
 p.wait_for_function('auroraMeasurement.samples===0')
 p.mouse.up();c=settled()
 assert abs(c['azimuth']-a['azimuth'])>.1
 print('drag ok')
 p.mouse.wheel(0,-120)
 p.wait_for_function('auroraMeasurement.samples===0')
 settled(); print('zoom ok')
 for k,count in [('wheelDesign',4),('seatDesign',3),('paint',6)]:
  for i in range(count):
   p.eval_on_selector_all('#'+k+' button','(b,i)=>b[i].click()',i)
   p.wait_for_timeout(100)
   assert settled()['selected'][k]==i
  print(k,'ok')
 p.click('[data-tab=parts]')
 p.eval_on_selector_all('#switches button','bs=>bs.forEach(b=>b.click())')
 p.wait_for_function('Object.values(auroraMeasurement.parts).every(v=>v===1)')
 full=settled()
 p.eval_on_selector_all('#switches button','bs=>bs.forEach(b=>b.click())')
 p.wait_for_function('Object.values(auroraMeasurement.parts).every(v=>v===0)')
 closed=settled()
 print('parts ok',ascii(errors))
 (d/'edge.json').write_text(json.dumps(dict(browser=b.version,start=a,drag=c,opened=full,closed=closed,errors=errors),indent=2))
 assert not errors
 b.close()

