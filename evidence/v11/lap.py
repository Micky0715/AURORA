from playwright.sync_api import sync_playwright
from pathlib import Path
import json
import sys; d=Path('work/v11');label=sys.argv[1]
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

 p.keyboard.down('w')
 res=p.evaluate('''async()=>{let m=window.auroraMeasurement.drive;let frames=[],t=performance.now(),p=t,peak=0;
 while(m.travel<1710 && p-t<90000){
 const now=await new Promise(requestAnimationFrame);frames.push(now-p);p=now;m=auroraMeasurement.drive;peak=Math.max(peak,m.woodland.trees)}
 return {ms:p-t,count:frames.length,peak,travel:m.travel,over33:frames.filter(f=>f>33).length,worst:Math.max(...frames),lap:document.querySelector('#lap').textContent}}''')
 p.keyboard.up('w');print(res)
 (d/'lap.json').write_text(json.dumps(res))
 assert res['lap']=='02'
 b.close()
