from playwright.sync_api import sync_playwright
from pathlib import Path
import json
d=Path('work/v10')
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe')
 p=b.new_page(viewport={'width':1440,'height':900},reduced_motion='reduce')
 p.on('pageerror',lambda e:print(ascii(str(e))))
 p.on('console',lambda m:print(ascii(m.text[:200])) if m.type=='error' else None)
 p.goto('http://127.0.0.1:4190/')
 print('loaded')
 p.wait_for_function('window.auroraMeasurement?.samples===8',timeout=125000)
 print('ready')
 p.click('#drive')
 p.wait_for_function('auroraMeasurement.drive.sky===1&&auroraMeasurement.drive.samples===6',timeout=65000)
 print('sky')
 p.wait_for_timeout(3000)
 p.evaluate("""()=>{window.tasks=[];new PerformanceObserver(list=>tasks.push(...list.getEntries().map(t=>[t.startTime,t.duration]))).observe({type:'longtask'})}""")
 p.keyboard.down('w')
 result=p.evaluate("""async()=>{const next=()=>new Promise(resolve=>requestAnimationFrame(resolve));
 let start=await next(),t=start;const frames=[];
 for(let i=0;i<1200;i++){const nt=await next();frames.push(nt-t);t=nt}
 const sorted=[...frames].sort((a,b)=>a-b);
 return {start,frames,avgFps:1200000/(t-start),p95:sorted[1139],max:sorted[1199],over33:frames.filter(v=>v>33).length,over100:frames.filter(v=>v>100).length,travel:auroraMeasurement.drive.travel,tasks:window.tasks}
 }""")
 p.keyboard.up('w')
 (d/'steady.json').write_text(json.dumps(result))
 del result['frames']
 print(result)
 b.close()
