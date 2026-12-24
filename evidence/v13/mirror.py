from playwright.sync_api import sync_playwright
from pathlib import Path
import json
import sys; d=Path('work/v13');label=sys.argv[1]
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
  p.wait_for_timeout(480)
  p.screenshot(path=str(d/(label+n+'.png')))
  print(n,p.evaluate('auroraMeasurement.drive.mirrors'))
 for dx,n in [(0,'front'),(176,'centre'),(-298,'left'),(366,'right')]:
  p.mouse.move(460,355);p.mouse.down();p.mouse.move(460+dx,330,steps=5);p.mouse.up()
  shot(n)
  p.keyboard.down('w');p.wait_for_timeout(1800);p.keyboard.up('w');shot(n+'move')
  p.click('#restart')
 p.keyboard.press('h');shot('hill')
 p.keyboard.press('h');p.keyboard.press('Escape')
 p.wait_for_function('!auroraMeasurement.drive.active')
 print('returned')
 b.close()
