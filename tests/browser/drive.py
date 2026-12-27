ev=p.evaluate;press=p.keyboard.press;pausems=p.wait_for_timeout
def until(expr,ms=15000):wait('()=>{const m=auroraMeasurement,d=m.drive,v=m.vehicle;return '+expr+'}',timeout=ms)
def reach(k,n):until(f'm.parts.{k}==={n}')
def toggle():press('g')
def drive():return get()['drive']
results=[]
def step(tag,check=True,data=''):
 results.append([tag,bool(check),data])
 print(tag,bool(check),str(data)[:220],flush=True)
 (d/(label+'-cases.json')).write_text(json.dumps(results,ensure_ascii=False,indent=1),'utf8')
 assert check,tag
def textop(t,ok=True):
 press('/');p.fill('#sayText',t,timeout=3200);press('Enter')
 until('["SUCCESS","ERROR"].includes(m.speech)&&!!m.assistant.last&&!m.assistant.busy')
 r=get()['assistant']['last'];step(t,r['ok']==ok,r['message']);press('Escape')
def full():return ev('!!document.fullscreenElement')
def handles(sel):
 a=p.locator(sel);a.scroll_into_view_if_needed(timeout=2000);r=a.bounding_box();return (r['x']+r['width']*.5,r['y']+r['height']*.5)
start=time.time();click('#goDrive')
until("d.active")
step('entry',get()['vehicle']['power']=='on',[round(time.time()-start,2),full()])
if not full():print('fullscreen not available')
pausems(4550)
snap('sun');print('seat',drive()['camera'])
step('mirror-update',min(drive()['mirrors'][:2])>0,drive()['mirrors'])
# A positive eye yaw looks across the driver's (left) door. The previous
# wide sweeps reached the shoulder, past the actual reflective surfaces.
def inspect_mirror(tag, yaw, rise, index):
 press('c')
 until('Math.abs(d.lookX)<.01&&Math.abs(d.lookY)<.01')
 first=drive()['mirrors'][index]
 width=ev("document.querySelector('canvas').clientWidth")
 p.mouse.move(930,401);p.mouse.down()
 p.mouse.move(930-yaw*width/3.7,401-rise*width/3.7,steps=14);p.mouse.up()
 until(f'd.mirrors[{index}]>{first}+3')
 assert abs(drive()['lookX']-yaw)<.05
 snap(tag,224)
inspect_mirror('centreMirror',-.45,.29,0)
inspect_mirror('mirrors',.84,-.08,1)
step('look',abs(drive()['lookX'])>.05,drive()['lookX'])
inspect_mirror('rightMirror',-1.13,.005,2)
step('right mirror',min(drive()['mirrors'])>0,drive()['mirrors'])
press('c');until('Math.abs(d.lookX)<.01&&Math.abs(d.lookY)<.01')
step('centre')
press('a');p.keyboard.down('a');snap('left',422);step('left',abs(drive()['wheel'])>.15);p.keyboard.up('a');pausems(750)
p.keyboard.down('d');snap('right',435);step('right',abs(drive()['wheel'])>.15);p.keyboard.up('d')
pausems(390)
toggle();snap('settings')
# In Experience 2.0 the first section is weather. The original seat inputs
# are in a collapsed native details element, as they are for the user.
if not ev("document.getElementById('personal').open"):
 click('#personal > summary')
p.locator('#driverFit').wait_for(state='visible')
for fit in ['full','none','compact']:
 p.select_option('#driverFit',fit)
 toggle();pausems(420);snap(fit)
 step(fit,(fit=='none')==(drive()['grips']==0),drive()['grips'])
 toggle()
for sel in ['seatAngle','seatPitch','seatRise','seatSlide']:
 a=p.locator('#'+sel);a.focus();a.press('Home');a.press('End')
click('#feedback');click('#seatDefault')
until("d.camera.horizontal===94&&d.camera.feedback&&+document.getElementById('seatAngle').value===d.camera.horizontal")
step('fit restored',True,drive()['camera'])
for side in ['L','R']:
 selector='#window'+side+'Quick'
 ev("""s=>{document.querySelector(s).addEventListener('click',()=>{window.pressAt=performance.now();
 window.previewFrames=[];let previous=pressAt;
 function observe(){
    const t=performance.now();previewFrames.push(t-previous);previous=t;
    if(t-pressAt<2300)requestAnimationFrame(observe);
 }requestAnimationFrame(observe);},{capture:true,once:true})}""",selector)
 click(selector);reach('window'+side,1)
 timing=ev("()=>[performance.now()-pressAt,Math.max(...previewFrames),auroraMeasurement.drive.preview]")
 assert timing[2] and len(ev("previewFrames"))>2,timing
 snap('window'+side+'-preview',0)
 click(selector);reach('window'+side,0)
 step('quick-'+side,True,timing)
click('#roadClose')
for k in [1,-1,0]:
 press('b');until(f'd.pinned==={k}');step('pin'+str(k))
press('h');until('d.scenic');snap('scenic');press('h');until('!d.scenic')
step('scenic')
toggle()
# Keep the fixed input durations. Distinguish a delayed pointer event,
# dropped animation updates and a pedal that stays latched on release.
ev("""()=>{
 window.pedals=[];
 for(const button of document.querySelectorAll('[data-pedal]')){
  const key=button.dataset.pedal;
  function log(phase){
   const v=auroraMeasurement.vehicle;
   pedals.push([key,phase,performance.now(),v.throttle,v.brake,v.speed]);
  }
  for(const name of ['pointerdown','pointerup','pointercancel','lostpointercapture']){
   button.addEventListener(name,e=>{
    log(name);
    if(name==='pointerdown'){
     const tick=()=>{log('frame');if(button.hasPointerCapture(e.pointerId))requestAnimationFrame(tick)};
     requestAnimationFrame(tick);
    }
   });
  }
 }
}""")
for key,hold,field in [('gas',590,'throttle'),('brake',650,'brake')]:
 x,y=handles('[data-pedal='+key+']')
 p.mouse.move(x,y);p.mouse.down()
 try:pausems(hold)
 finally:p.mouse.up()
 speed=drive()['speed']
 trace=ev('pedals')
 (d/'pedals.json').write_text(json.dumps(trace,indent=1),'utf8')
 step('touch-'+key,speed>.3 if key=='gas' else speed<.2,speed)
 until('v.'+field+'===0')
 assert any(r[0]==key and r[1]=='lostpointercapture' for r in trace),trace[-4:]
 assert any(r[0]==key and r[3 if key=='gas' else 4]==1 for r in trace),trace[-4:]
click('#restart');step('restart',drive()['travel']==0)
for power in ['medium','low','high']:
 p.select_option('#seatSettings [data-quality]',power);until("m.quality==='"+power+"'");pausems(720);step('quality '+power,True,drive()['lens'])
click('#roadClose')
p.keyboard.down('w');until('d.speed>17&&d.gear>=2')
print('speed',drive()['speed'],'gear',drive()['gear'])
until('d.shade>.45',13500);snap('shade',30)
step('movement',drive()['travel']>0 and drive()['gear']>=2,[drive()['speed'],drive()['travel'],drive()['gear'],drive()['shade']])
press('x');until('d.glance===1&&!d.external');snap('left-glass',700)
step('probe',True,drive()['roadProbe']);p.keyboard.up('w')
press('x');until('d.glance===-1&&!d.external');press('x');until('!d.glance&&!d.external')
a=drive()['speed'];pausems(680);step('coast',drive()['speed']<a)
press('p');until('d.paused');paused=drive()['travel'];pausems(500);step('pause',paused==drive()['travel']);press('p');until('!d.paused')
textop('打开两边的车门',False);step('lock',get()['parts']['doorL']==0)
textop('主驾车窗开一半');reach('windowL',.5)
textop('再开大一点');reach('windowL',.7)
textop('另一边也一样');reach('windowR',.7);snap('window-move')
p.keyboard.down('s');until('d.speed===0');p.keyboard.up('s');step('brake',drive()['speed']==0)
textop('车窗全部关上');reach('windowL',0);reach('windowR',0)
textop('把副驾车窗打开一半');reach('windowR',.5);snap('passenger',125)
press('c');p.keyboard.down('ArrowUp');pausems(970);p.keyboard.up('ArrowUp')
step('arrow gas',drive()['speed']>1)
p.keyboard.down('Space');until('d.speed===0');p.keyboard.up('Space')
step('space brake')
press('Escape');until('!d.active&&v.power==="off"&&v.pending===0')
step('home',not full() and not get()['drive']['active'],get()['view'])
ready();snap('home-end')
step('GL',ev('lab.renderer.getContext().getError()')==0)
print('ROAD PASS',len(results))
