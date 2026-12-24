from pathlib import Path
from playwright.sync_api import sync_playwright
import json,sys
d=Path('work/v14');label=sys.argv[1]
with sync_playwright() as pw:
 exe=r'C:\Program Files\Google\Chrome\Application\chrome.exe' if 'edge' not in label else r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
 b=pw.chromium.launch(executable_path=exe)
 p=b.new_page(viewport={'width':1440,'height':900},reduced_motion='reduce')
 errors=[]
 p.on('pageerror',lambda e:print(ascii(str(e))) or errors.append(str(e)))
 p.on('console',lambda m:print(ascii(m.text[:450])) if m.type=='error' else None)
 p.on('requestfailed',lambda req:print('failed',req.url,req.failure))
 p.goto('http://127.0.0.1:4190/')
 print('loaded')
 p.wait_for_function('window.auroraMeasurement?.samples===8',timeout=150000)
 def snap(n):
  p.wait_for_timeout(630)
  p.screenshot(path=str(d/(label+n+'.png')))
  print(n,p.evaluate('()=>{const d=auroraMeasurement.drive;return [d.grips,d.wheel,d.speed,d.mirrors]}'))
 snap('home')
 p.click('#goDrive')
 p.wait_for_function('auroraMeasurement.drive.sky===1&&auroraMeasurement.drive.samples===6',timeout=95000)
 snap('driver')
 for key in ['a','d']:
  p.keyboard.down(key);snap(key);p.keyboard.up(key);p.wait_for_timeout(600)
 p.keyboard.press('f');snap('full')
 p.keyboard.press('h');snap('road');p.keyboard.press('h')
 p.keyboard.press('f');p.keyboard.press('Escape')
 p.click('[data-menu=tools]');snap('panel')
 p.click('[data-tab=parts]');p.click('#switches button >> nth=0')
 snap('parts');p.click('#shut');p.click('#closeTools')
 p.click('[data-menu=views]');snap('views')
 p.click('[data-view=rear]');snap('rear')
 p.click('#backHome')
 p.set_viewport_size({'width':390,'height':844});snap('mobile')
 assert not errors
 b.close()
