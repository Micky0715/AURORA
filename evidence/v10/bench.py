from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image
import json,sys,time
d=Path('work/v10')
label=sys.argv[1]
with sync_playwright() as pw:
 exe=r'C:\Program Files\Google\Chrome\Application\chrome.exe' if 'edge' not in label else r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
 b=pw.chromium.launch(executable_path=exe)
 p=b.new_page(viewport={'width':1440,'height':900},device_scale_factor=1,reduced_motion='reduce')
 errors=[]
 p.on('pageerror',lambda e:print(ascii(str(e)),flush=True) or errors.append(str(e)))
 p.on('console',lambda m:(print(ascii(m.text[:480]),flush=True),errors.append(m.text[:700])) if m.type=='error' else None)
 p.goto('http://127.0.0.1:4190/',timeout=100000)
 p.wait_for_function('!!window.auroraMeasurement',timeout=130000)
 info=p.evaluate("""()=>{const c=document.querySelector('canvas'),gl=c.getContext('webgl2'),ex=gl.getExtension('WEBGL_debug_renderer_info');return {renderer:ex?gl.getParameter(ex.UNMASKED_RENDERER_WEBGL):'unknown',viewport:[innerWidth,innerHeight],canvas:[c.width,c.height],browser:navigator.userAgent}}""")
 print(info,flush=True)
 def snap(n,full=False):
  p.wait_for_timeout(1200)
  p.wait_for_function('auroraMeasurement.samples===8 && auroraMeasurement.hdr',timeout=10000)
  if label=='after':assert p.evaluate('auroraMeasurement.polished===5 && auroraMeasurement.probes===2 && auroraMeasurement.refractions>0 && auroraMeasurement.extraVertices>0 && auroraMeasurement.atlas>0')
  f=d/(label+n+'.png')
  (p if full else p.locator('canvas')).screenshot(path=str(f),timeout=80000)
  im=Image.open(f);im.thumbnail((900,560));im.convert('RGB').save(d/(label+n+'-s.jpg'),quality=95)
  print(n,flush=True)
 snap('home',True);snap('front')
 if 'quick' not in label:
  result=p.evaluate("""async()=>{const next=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    document.getElementById('orbit').click();
    const frames=[];let t=await next();
    for(let i=0;i<252;i++){const nt=await next();if(i>=12)frames.push(nt-t); t=nt;}
    document.getElementById('orbit').click();
    const sorted=[...frames].sort((a,b)=>a-b);
    return {frames,avgFps:240000/frames.reduce((a,b)=>a+b,0),medianMs:(sorted[119]+sorted[120])/2,p95Ms:sorted[227],end:window.auroraMeasurement};}""")
  print(result['avgFps'],result['medianMs'],result['p95Ms'],flush=True)
  (d/(label+'.json')).write_text(json.dumps({**info,**result,'errors':errors},indent=2),'utf8')
 for v in ['wheel','side','rear','front']:
  p.click('[data-view='+v+']');snap(v)
 for i in [3,5,2,0]:
  p.locator('#paint button').nth(i).click();snap('paint'+str(i))
 p.click('[data-tab=parts]');p.locator('#switches button').first.click()
 p.wait_for_function('auroraMeasurement.parts.doorL===1')
 snap('door')
 p.eval_on_selector('#explode','e=>{e.value=100;e.dispatchEvent(new Event("input"))}')
 snap('spread');p.click('#assemble')
 p.click('[data-view=inside]');snap('inside')
 p.click('#drive')
 p.wait_for_function('auroraMeasurement.drive.active')
 p.wait_for_function('auroraMeasurement.drive.sky===1',timeout=90000)
 p.wait_for_timeout(2000)
 def driveSnap(n):
  f=d/(label+n+'.png')
  p.screenshot(path=str(f))
  im=Image.open(f);im.thumbnail((900,560));im.convert('RGB').save(d/(label+n+'-s.jpg'),quality=95)
 driveSnap('drive')
 p.mouse.move(290,360);p.mouse.down();p.mouse.move(580,310,steps=8);p.mouse.up()
 p.wait_for_timeout(500);driveSnap('forest')
 p.evaluate("document.getElementById('centerView').click()")
 p.wait_for_timeout(500)
 if 'quick' not in label:
  p.keyboard.down('w')
  result=p.evaluate("""async()=>{const next=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    
    const frames=[];let t=await next();
    for(let i=0;i<252;i++){const nt=await next();if(i>=12)frames.push(nt-t); t=nt;}
    
    const sorted=[...frames].sort((a,b)=>a-b);
    return {frames,avgFps:240000/frames.reduce((a,b)=>a+b,0),medianMs:(sorted[119]+sorted[120])/2,p95Ms:sorted[227],end:window.auroraMeasurement};}""")
  print(result['avgFps'],result['medianMs'],result['p95Ms'],flush=True)
  (d/(label+'drive.json')).write_text(json.dumps({**info,**result,'errors':errors},indent=2),'utf8')
  p.keyboard.up('w')
  driveSnap('speed')
 assert not errors
 b.close()


