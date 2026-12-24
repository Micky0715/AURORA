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
 if label=='before':
  # Original V11 renderer. Only move the camera forward for a matched unobstructed comparison.
  archive=Path('work/v11/extract/Studio/dist')
  def old(route):
   path=route.request.url.split('4190/')[1]
   if not path:return route.fulfill(path=archive/'index.html')
   if path.endswith('.js') and 'index-' in path:
    src=(archive/path).read_text('utf8').replace('.342-_*.022,.962+Math.sin(m*2)*p*52e-6,.027','0,1.18,2.88').replace('F=S+w,re=C-.088','F=S+w-.16,re=C+.022')
    return route.fulfill(body=src,content_type='text/javascript')
   route.continue_()
  p.route("**/*",old)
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

 if label!='before':p.keyboard.press('h')
 p.wait_for_timeout(1300)
 shot('open')
 for x,n in [(137,'beam'),(304,'vista'),(-172,'hill')]:
  p.mouse.move(460,355);p.mouse.down();p.mouse.move(460+x,357,steps=10);p.mouse.up();p.wait_for_timeout(550);shot(n)
  p.evaluate("document.getElementById('centerView').click()");p.wait_for_timeout(400)
 if label!='before':
  p.keyboard.press('h');p.wait_for_function('!auroraMeasurement.drive.scenic')
 b.close()
