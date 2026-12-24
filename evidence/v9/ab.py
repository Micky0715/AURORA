from playwright.sync_api import sync_playwright
from pathlib import Path
import json, numpy as np,io
from PIL import Image
d=Path('work/v9')
report={}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe')
 p=b.new_page(viewport={'width':1440,'height':900},device_scale_factor=1,reduced_motion='reduce')
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda m:errors.append(m.text[:300]) if m.type=='error' else None)
 def alter(route):
  resp=route.fetch()
  src=resp.text()
  assert 'pixel+offset' in src and 'openness[k]<.001' in src
  # Inject runtime switches only into this isolated test page.
  src=src.replace('pixel+offset','pixel+offset*float(paneEnabled<1.5)').replace('openness[k]<.001','openness[k]<.001')
  if mode=='flat':src=src.replace('pixel+offset*float(paneEnabled<1.5)','pixel')
  if mode=='noMirror':src=src.replace('openness[k]<.001','openness[k]<2.')
  route.fulfill(response=resp,body=src)
 p.route('**/assets/index-*.js',alter)
 for mode in ['flat','noMirror']:
  p.goto('http://127.0.0.1:4190/')
  p.wait_for_function('window.auroraMeasurement?.samples===8',timeout=120000)
  if mode=='noMirror':
   p.click('[data-tab=parts]');p.locator('#switches button').first.click()
   p.wait_for_function('auroraMeasurement.parts.doorL===1 && auroraMeasurement.samples===8')
  name='front' if mode=='flat' else 'door'
  p.wait_for_timeout(600)
  def read(binary):return np.array(Image.open(io.BytesIO(binary)).convert('RGB'),dtype='int16')
  a=read(p.locator('canvas').screenshot())
  c=read((d/('after'+name+'.png')).read_bytes())
  delta=np.abs(a-c).max(2)
  report[mode]=dict(pixelsOver2=int((delta>2).sum()),max=int(delta.max()))
  print(mode,report[mode],flush=True)
  assert not errors and int(delta.max())>2,errors
 b.close()
(d/'ab.json').write_text(json.dumps(report))
