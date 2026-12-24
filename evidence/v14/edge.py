from playwright.sync_api import sync_playwright
from pathlib import Path
import json
import sys; d=Path('work/v14');label=sys.argv[1]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe')
 p=b.new_page(viewport={'width':1440,'height':900},reduced_motion='reduce')
 errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('pageerror',lambda e:print(ascii(str(e))))
 p.on('console',lambda m:print(ascii(m.text[:200])) if m.type=='error' else None)
 p.goto('http://127.0.0.1:4190/')
 print('loaded')
 p.wait_for_function('window.auroraMeasurement?.samples===8',timeout=125000)
 print('ready')
 p.click('#goDrive')
 p.wait_for_function('auroraMeasurement.drive.sky===1&&auroraMeasurement.drive.samples===6',timeout=65000)
 print('sky');assert p.evaluate('auroraMeasurement.drive.grips>0')

 p.click('#scenic');p.wait_for_function('auroraMeasurement.drive.scenic');p.keyboard.press('h');p.wait_for_function('!auroraMeasurement.drive.scenic')
 p.keyboard.down('w');p.wait_for_timeout(1400);p.keyboard.up('w')
 assert p.evaluate('auroraMeasurement.drive.speed>0')
 p.keyboard.press('p');p.wait_for_timeout(100)
 assert p.evaluate('auroraMeasurement.drive.paused')
 p.click('#restart')
 p.wait_for_function('auroraMeasurement.drive.travel===0')
 p.keyboard.press('Escape')
 p.wait_for_function('!auroraMeasurement.drive.active')
 assert not errors
 print(b.version,'accelerate pause reset return OK')
 b.close()
