from statistics import median
ev=p.evaluate
results=[]
press=p.keyboard.press
sleep=p.wait_for_timeout
def step(tag,check=True,data=''):
 results.append([tag,bool(check),data])
 print(tag,bool(check),str(data)[:245],flush=True)
 (d/(label+'-cases.json')).write_text(json.dumps(results,ensure_ascii=False,indent=1),'utf8')
 assert check,tag
def until(expr,ms=9000):
 wait('()=>{let m=auroraMeasurement,v=m.vehicle,d=m.drive;return '+expr+'}',timeout=ms)
def tools(k):
 if ev("document.body.dataset.tool")!='tools':click('[data-menu=tools]')
 click('[data-tab='+k+']')
def close():
 if ev("document.body.dataset.tool")=='tools':click('#closeTools')
def still():
 until('!m.gliding&&v.pending===0&&m.samples===8',13500)
def choose(k,i):
 sel=f'#{k} button >> nth={i}'
 click(sel);until(f"m.selected.{k}==={i}")
def eye():
 return ev('()=>[...lab.camera.position.toArray(),lab.controls.getDistance(),lab.controls.getAzimuthalAngle()]')
def drag(x,y,xx,yy):
 p.mouse.move(x,y);p.mouse.down();p.mouse.move(xx,yy,steps=13);p.mouse.up()
def rangevalue(sel,n):
 loc=p.locator(sel);loc.focus()
 if n in (0,100):
  loc.press('Home' if n==0 else 'End')
 elif n==50:
  box=loc.bounding_box()
  p.mouse.click(box['x']+box['width']*.5,box['y']+box['height']*.5)
  if loc.input_value()!=str(n):loc.press('ArrowLeft' if int(loc.input_value())>n else 'ArrowRight')
 assert int(loc.input_value())==n,(loc.input_value(),n)
def speak(t):
 press('/');p.fill('#sayText',t,timeout=3000);press('Enter');until('["SUCCESS","ERROR"].includes(m.speech)&&!!m.assistant.last&&!m.assistant.busy')
 if not get()['assistant']['last']['ok']:raise ValueError(get()['assistant']['last']['message'])
 press('Escape')
m=get();default=m['selected'];print('init',m['pixels'],default,ev('performance.getEntriesByType("mark").map(e=>[e.name,e.startTime|0])'))
if 'idle' in flags:
 until("m.rest>.76",18000);snap("standby",650)
 p.mouse.move(500,440);sleep(240)
 step('standby',not get()['rest'] and get()['selected']==default and get()['parts']==m['parts'])
a=eye();drag(995,555,1190,530);b0=eye();step('rotate',abs(a[-1]-b0[-1])>.1,b0)
p.mouse.wheel(0,-160);sleep(220);step('zoom',eye()[-2]<b0[-2],eye()[-2])
click('#backHome');still()
press("r");sleep(450);step('orbit',get()['orbiting'] and abs(eye()[-1]-a[-1])>.02);press('r')
click('#present');until("m.show");press("Escape");until('!m.show');step('present')
for v in ['side','wheel','rear','inside','cabin','seats','front']:
 view(v);still()
 step('view-'+v,get()['view']==v)
 if v in ['side','rear','inside','seats']:snap(v)
for v in ['face','back']:
 speak("看看正面" if v=='face' else '看看车尾');still();step(v,get()['view']==v);snap(v)
view('front');still();click('[data-menu=views]');click('#photos')
for n in ['Studio','Forged','Cockpit']:
 click('[data-still='+n+']')
 wait("()=>document.getElementById('still').complete&&document.getElementById('still').naturalWidth>=2000")
 step('photo-'+n,ev("document.getElementById('saveStill').href===document.getElementById('still').src"))
with p.expect_download(timeout=3500) as info:click('#saveStill')
step('download',info.value.failure() is None,info.value.suggested_filename)
click('#closePhoto')
if ev("document.body.dataset.tool")=='views':click('[data-menu=views]')
for group,choices in [('spec',{'paint':6,'wheelDesign':4,'brakes':4,'rim':4,'accent':4}),('interior',{'seatDesign':3,'seat':4,'detail':4})]:
 tools(group)
 for k,num in choices.items():
  for i in range(num):
   choose(k,i)
   if k=='paint' and i in [0,5]:
    close();still();snap('red' if i==0 else 'black');tools(group)
  step(k,True,num)
 close();still();snap(group)
tools('spec');click('#reset');still()
step('factory',get()['selected']==default,get()['selected']);close();snap('factory')
# Invisible picking. Use an actual canvas click, then reset using the parts control.
for x,y in [(1440,575),(1440,604),(1424,578)]:
 p.mouse.click(x,y);sleep(330)
 if any(get()['parts'].values()):break
step('mesh-open',get()['parts']['doorL']>0,get()['parts'])
until('m.parts.doorL===1')
tools('parts');click('#shut');close();still()
def part(k):
 keys=['doorL','doorR','windowL','windowR','front','engine','lights','day','tail','signalL','signalR']
 click('#switches button >> nth='+str(keys.index(k)))
def reach(k,v=1):
 until(f"m.parts.{k}==={v}")
tools('parts');part('doorL');reach('doorL');part('doorR');reach('doorR');close();still()
snap('doors');step('doors',get()['parts']['doorR']==get()['parts']['doorL']==1)
tools('parts');click('#shut');close();still()
view('side');still();snap('closed')
for n in (50,100,0):
 tools('parts')
 for side,i in [('windowL',0),('windowR',1)]:
  rangevalue(f'#switches input >> nth={i}',n);reach(side,n/100)
  step(side+str(n))
 close();still();snap('window'+str(n))
view('front');still();tools('parts')
for k in ['doorL','doorR','windowL','windowR','front','engine','lights','day','signalL','signalR']:
 part(k);reach(k)
close();step('indicator-exclusive',get()['parts']['signalL']==0 and get()['parts']['signalR']==1)
speak('打开双闪');until('v.blinking&&m.parts.signalL===1&&m.parts.signalR===1')
snap('all',32)
step('all',all(x==1 for x in get()['parts'].values()),get()['parts'])
tools('parts');click('#shut');until('Object.values(m.parts).every(n=>n===0)')
part('tail');reach('tail');part('tail');reach('tail',0);step('tail')
click('#power');until('v.power==="on"')
click('#blip');until('v.revving&&v.rpm>3600')
step('rev',True,get()['vehicle']['rpm']);until('!v.revving');click('#power');until('v.power==="off"')
step('power');close()
for n in [50,100,0]:
 rangevalue('#explode',n);until(f"m.spread==={n/100}");still();snap('assembly'+str(n))
 step('parts'+str(n), not get()['vehicle']['pending'])
click('#explore');until('m.spread===1');still();click('#assemble');until('m.spread===0');still()
step('restore',get()['selected']==default and all(x==0 for x in get()['parts'].values()))
step('gl',ev('lab.renderer.getContext().getError()')==0)
print('SHOWROOM PASS',len(results))