from playwright.sync_api import sync_playwright
from pathlib import Path
import json
import sys; d=Path('work/v14');label=sys.argv[1]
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
 p.click('#goDrive')
 p.wait_for_function('auroraMeasurement.drive.sky===1&&auroraMeasurement.drive.samples===6',timeout=65000)
 print('sky',p.evaluate('auroraMeasurement.drive'))
 p.wait_for_timeout(3000)

 p.wait_for_timeout(500)
 p.keyboard.down('w')
 res=p.evaluate('''async()=>{let turns=[],frames=[],m=auroraMeasurement.drive,t=await new Promise(requestAnimationFrame),a=t;
 while(m.travel<1710 && a-t<95000){
 let now=await new Promise(requestAnimationFrame);frames.push(now-a);a=now;m=auroraMeasurement.drive;turns.push(m.wheel);}
 return {frames,low:Math.min(...turns),high:Math.max(...turns),travel:m.travel,ms:a-t,mirrors:m.mirrors,lap:document.querySelector('#lap').textContent}}''')
 p.keyboard.up('w');(d/'repeat.json').write_text(json.dumps(res))
 print('lap',res['lap'],res['ms'],res['travel'],len(res['frames']),max(res['frames']),sum(f>33 for f in res['frames']))
 assert res['lap']=='02'
 p.keyboard.press('p');assert p.evaluate('auroraMeasurement.drive.paused')
 p.keyboard.press('h')
 p.keyboard.press('h');p.keyboard.press('Escape')
 p.wait_for_function('!auroraMeasurement.drive.active')
 p.wait_for_function('!auroraMeasurement.drive.grips')
 p.click('[data-menu=tools]');p.click('#paint button >> nth=1')
 p.wait_for_function('auroraMeasurement.selected.paint===1')
 p.click('[data-tab=parts]');p.eval_on_selector('#explode','e=>{e.value=70;e.dispatchEvent(new Event("input"))}')
 p.wait_for_function('auroraMeasurement.spread>.5')
 p.click('#assemble');p.click('#reset');p.click('#closeTools')
 p.click('[data-menu=views]');p.click('[data-view=inside]');p.wait_for_function('auroraMeasurement.view==="inside"')
 p.click('[data-menu=views]');p.click('[data-view=front]');p.wait_for_function('auroraMeasurement.view==="front"')
 p.set_viewport_size({'width':390,'height':844})
 p.click('[data-menu=tools]');p.wait_for_timeout(700);p.screenshot(path=str(d/'mobiletools.png'))
 p.click('#closeTools')
 print('returned, paint, explode, cabin, mobile',errors);assert not errors
 b.close()

