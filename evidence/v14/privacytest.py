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

 p.click('[data-menu=views]');snap('views');p.click('[data-view=wheel]');snap('wheel')
 p.click('#backHome')
 p.click('[data-menu=tools]');snap('panel');p.click('#closeTools')
 p.click('[data-menu=voice]');p.wait_for_timeout(300);snap('voice')
 print('cancel visible',p.locator('#cancel').is_visible())
 p.click('#closeTools')
 p.wait_for_function("document.getElementById('cancel').hidden")
 p.set_viewport_size({'width':390,'height':844});snap('mobile')
 p.click('[data-menu=tools]');snap('mobiletools')
 p.click('#closeTools')
 assert not errors
 b.close()
