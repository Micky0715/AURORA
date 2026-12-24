from playwright.sync_api import sync_playwright
from pathlib import Path
import json
import sys; d=Path('work/v13');label=sys.argv[1]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe')
 p=b.new_page(viewport={'width':1440,'height':900},reduced_motion='reduce')
 errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.on('console',lambda m:errors.append(m.text[:165]) if m.type=='error' else None)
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

 p.wait_for_timeout(500)
 p.keyboard.down('w')
 res=p.evaluate('''async()=>{let frames=[],m=auroraMeasurement.drive,t=await new Promise(requestAnimationFrame),a=t;
 while(m.travel<1710 && a-t<95000){
 let now=await new Promise(requestAnimationFrame);frames.push(now-a);a=now;m=auroraMeasurement.drive;}
 return {frames,travel:m.travel,ms:a-t,mirrors:m.mirrors,lap:document.querySelector('#lap').textContent}}''')
 p.keyboard.up('w');(d/'repeat.json').write_text(json.dumps(res))
 print('lap',res['lap'],res['ms'],res['travel'],len(res['frames']),max(res['frames']),sum(f>33 for f in res['frames']))
 assert res['lap']=='02'
 p.keyboard.press('p');assert p.evaluate('auroraMeasurement.drive.paused')
 p.keyboard.press('h')
 p.keyboard.press('h');p.keyboard.press('Escape')
 p.wait_for_function('!auroraMeasurement.drive.active')
 print('returned',errors);assert not errors
 b.close()
