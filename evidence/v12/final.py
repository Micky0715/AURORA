from playwright.sync_api import sync_playwright
from pathlib import Path
import json
import sys; d=Path('work/v12');label=sys.argv[1]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe')
 p=b.new_page(viewport={'width':1440,'height':900},reduced_motion='reduce')
 p.on('pageerror',lambda e:print(ascii(str(e))))
 p.on('console',lambda m:print(ascii(m.text[:650])) if m.type=='error' else None)
 p.on('requestfailed',lambda req:print('failed',req.url,req.failure))
 p.goto('http://127.0.0.1:4190/')
 print('loaded')
 p.wait_for_function('window.auroraMeasurement?.samples===8',timeout=125000)
 print('ready')
 p.click('#drive')
 p.wait_for_function('auroraMeasurement.drive.sky===1&&auroraMeasurement.drive.samples===6',timeout=65000)
 print('sky',p.evaluate('auroraMeasurement.drive'))
 p.wait_for_timeout(3000)
 def shot(n):
  p.screenshot(path=str(d/(label+n+'.png')))
 shot('road')
 for dx,dy,n in [(-260,-20,'wood'),(305,12,'lake'),(111,30,'light'),(70,-18,'shore')]:
  p.mouse.move(460,355);p.mouse.down();p.mouse.move(460+dx,355+dy,steps=10);p.mouse.up();p.wait_for_timeout(450);shot(n)
  p.evaluate("document.getElementById('centerView').click()");p.wait_for_timeout(450)
 if label.startswith('look'):b.close();sys.exit()
 p.evaluate("""()=>{window.tasks=[];new PerformanceObserver(list=>tasks.push(...list.getEntries().map(t=>[t.startTime,t.duration]))).observe({type:'longtask'})}""")
 p.keyboard.down('w')
 result=p.evaluate("""async()=>{const next=()=>new Promise(resolve=>requestAnimationFrame(resolve));
 let start=await next(),t=start;const frames=[];
 for(let i=0;i<1200;i++){const nt=await next();frames.push(nt-t);t=nt}
 const sorted=[...frames].sort((a,b)=>a-b);
 return {start,frames,avgFps:1200000/(t-start),p95:sorted[1139],max:sorted[1199],over33:frames.filter(v=>v>33).length,over100:frames.filter(v=>v>100).length,travel:auroraMeasurement.drive.travel,tasks:window.tasks}
 }""")
 p.keyboard.up('w')
 (d/(label+'.json')).write_text(json.dumps(result))
 shot('travel')
 del result['frames']
 print(result)
 p.click('#restart');p.wait_for_timeout(550)
 p.keyboard.press('h')

 p.wait_for_timeout(1300)
 assert p.evaluate('auroraMeasurement.drive.scenic')
 shot('open')
 for x,n in [(137,'beam'),(304,'vista'),(-172,'hill')]:
  p.mouse.move(460,355);p.mouse.down();p.mouse.move(460+x,357,steps=10);p.mouse.up();p.wait_for_timeout(550);shot(n)
  p.evaluate("document.getElementById('centerView').click()");p.wait_for_timeout(400)
 if label!='before':
  p.keyboard.press('h');p.wait_for_function('!auroraMeasurement.drive.scenic')

 print('both cameras',p.evaluate('auroraMeasurement.drive.woodland'))
 b.close()

