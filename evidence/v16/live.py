from statistics import median
def key(k):p.keyboard.press(k)
def prof():
 t=time.perf_counter()
 return lambda:round(time.perf_counter()-t,3)
# Actual track drag, zoom and orbit, visual references
x=p.locator('#explode').bounding_box()
assert x
y=x['y']+x['height']/2
p.mouse.move(x['x']+6,y);p.mouse.down()
p.mouse.move(x['x']+x['width']+4,y,steps=14);p.mouse.up()
assert get()['spread']==1
ready();snap('split')
p.mouse.move(x['x']+x['width']-5,y);p.mouse.down()
p.mouse.move(x['x']-4,y,steps=14);p.mouse.up()
assert get()['spread']==0
ready()
print('drag range 0-100-0 ok')
view('wheel');snap('wheel');view('rear');snap('rear');view('front')
click('[data-menu=tools]');click('[data-tab=parts]')
for i in range(7):click(f'#switches button >> nth={i}')
wait("Object.values(auroraMeasurement.parts).every(v=>v===1)")
click('#closeTools');ready();snap('opened')
click('[data-menu=tools]');click('#shut');click('#closeTools')
wait("Object.values(auroraMeasurement.parts).every(v=>v===0)")
ready()
s=prof()
click('#goDrive')
wait('auroraMeasurement.drive.active',timeout=50000)
print('warm entry seconds',s())
wait('auroraMeasurement.drive.sky===1&&auroraMeasurement.drive.samples===6',timeout=65000)
snap('driver',650)
print('lens at rest',get()['drive']['lens'])
assert get()['drive']['lens']['shutterDistance']==0
key('f');snap('hands',720)
for side,x in (('driver-left',188),('driver-right',1250)):
 p.mouse.move(720,430);p.mouse.down();p.mouse.move(x,421,steps=12);p.mouse.up()
 snap(side,220)
 print(side, get()['drive']['lookX'],get()['drive']['mirrors'])
 assert abs(get()['drive']['lookX'])>.9
 key('c')
assert min(get()['drive']['mirrors'])>0
print('GPU',p.evaluate("""()=>{const gl=document.querySelector('canvas').getContext('webgl2'),e=gl.getExtension('WEBGL_debug_renderer_info');return e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):'unavailable'}"""))
for i in [1,-1,0]:
 key('b');p.wait_for_timeout(240)
 assert get()['drive']['pinned']==i
print('drag mouse + all three mirrors + pin check ok')
for k in ('a','d'):
 p.keyboard.down(k)
 snap(k,560);print(k,get()['drive']['wheel']);p.keyboard.up(k);p.wait_for_timeout(550)
key('h');snap('lake',450)
key('h');p.wait_for_timeout(750)
p.keyboard.down('w')
res=p.evaluate("""async()=>{
 const frames=[],wheels=[],shutter=[],start=await new Promise(requestAnimationFrame);let last=start,m=auroraMeasurement.drive;
 while(m.travel<1710&&last-start<100000){
  const now=await new Promise(requestAnimationFrame);
  frames.push(now-last);last=now;m=auroraMeasurement.drive;wheels.push(m.wheel);shutter.push(m.lens.shutterDistance);
 }
 return {maxShutter:Math.max(...shutter),travel:m.travel,ms:last-start,frames,low:Math.min(...wheels),high:Math.max(...wheels),mirrors:m.mirrors,wood:m.woodland,grips:m.grips,lap:document.querySelector('#lap').textContent};
}""")
p.keyboard.up('w')
key('p')
(d/'live.json').write_text(json.dumps(res))
f=sorted(res['frames'])
print('lap',res['travel'],res['lap'],len(f),res['ms'],len(f)*1000/res['ms'],f[int(len(f)*.95)],f[-1],sum(i>33 for i in f),res['low'],res['high'],res['mirrors'],res['grips'])
assert res['lap']=='02' and res['grips']==28 and res['high']>0 and res['low']<0 and res['mirrors'][0]>100
assert get()['drive']['paused']
p.wait_for_timeout(250)
print('max shutter',res['maxShutter'],'paused',get()['drive']['lens'])
assert res['maxShutter']>.3 and get()['drive']['lens']['shutterDistance']==0
click('#liveWindow');wait('auroraMeasurement.parts.windowL===1')
click('#liveWindow');wait('auroraMeasurement.parts.windowL===0')
key('Escape');key('f')
ready();assert not get()['drive']['active']
print('live drive ok')
p.set_viewport_size({'width':390,'height':844})
snap('phone',650)
click('#startTour')
for _ in range(10):key('ArrowRight')
wait('auroraMeasurement.drive.active')
snap('phoneDrive',1600);key('Escape')
print('portrait check ok')
