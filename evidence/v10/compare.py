from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe')
 p=b.new_page()
 for url in ['http://127.0.0.1:4190/compare10/index.html',Path('outputs/Studio/dist/compare10/index.html').resolve().as_uri()]:
  p.goto(url)
  for el in p.locator('nav button').all():
   el.click()
   p.evaluate('Promise.all(Array.from(document.images,i=>i.decode()))')
   assert p.evaluate('old.naturalWidth===latest.naturalWidth&&old.naturalHeight===latest.naturalHeight')
  p.click('#zoom');assert p.locator('figure').get_attribute('class')=='zoom'
  p.click('#left');assert p.locator('input').input_value()=='100'
  p.click('#right');assert p.locator('input').input_value()=='0'
  print(url,p.locator('nav button').count())
 b.close()


