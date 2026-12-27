records=[]
quick='quick' in flags
def stats():return get()['tour']
def w(cond,ms=10500):wait('()=>{const t=auroraMeasurement.tour;return !!('+cond+')}',timeout=ms)
def key(k):p.keyboard.press(k)
def run():
 key('Shift+t' if quick else 't')
 w('t.running&&!t.preparing&&t.now>.08')
 assert stats()['quick']==quick
def change(i):
 key('ArrowRight' if stats()['index']<i else 'ArrowLeft')
 w(f'!t.preparing&&t.index==={i}')
def pause(x=True):
 if stats()['paused']!=x:key('Space')
 w('t.paused==='+str(x).lower())
def spot():
 return p.evaluate("""()=>{let m=auroraMeasurement;
 return [m.tour.now,m.tour.paused,m.tour.index,m.vehicle.positions,m.vehicle.power,m.vehicle.rpm,m.vehicle.speed,m.drive.travel,lab.camera.position.toArray(),lab.camera.quaternion.toArray(),m.audio.scorePosition,m.audio.state,m.tour.played.length,m.spread]}""")
def check():
 a=spot();p.wait_for_timeout(360);b1=spot()
 assert a[:10]==b1[:10] and b1[-1]==a[-1] and abs(a[10]-b1[10])<.1 and b1[11]=='suspended',(a,b1)
def restored():
 w('!t.running&&auroraMeasurement.samples===8',22000)
 state=get()
 assert state['selected']['paint']==3 and state['parts']['windowR']==.37 and not state['drive']['active'] and state['tour']['error']=='' and not state['vehicle']['pending'],(state['selected'],state['parts'],state['tour'])
 assert p.evaluate('document.querySelector("#tour").hidden&&!document.body.classList.contains("touring")&&!document.querySelector("main").inert&&lab.controls.enabled')
 pos=p.evaluate('lab.camera.position.toArray()')
 assert max(abs(a-b) for a,b in zip(pos,eye))<.00001,(pos,eye)
p.evaluate("""async()=>{lab.shot('side',false);lab.choose('paint',3);await lab.vehicle.execute({tool:'set_window',arguments:{side:'passenger',openRatio:.37}},{snap:true})}""")
ready();eye=p.evaluate('lab.camera.position.toArray()')
run()
starts=[0,2.8,5,9,12.5,17.5,21,25,29,35] if quick else [0,5,13,24,34,43,55,64,77,87,96,107]
points=[1.15,.6,1.48,1.11,2.58,.87,2.34,1.64,2.41,.36] if quick else [1.56,1.39,2.34,2.56,2.92,3.71,6.58,3.08,4.56,4.14,6.55,3.76]
for i,st in enumerate(starts):
 if i:change(i)
 w(f't.now>{st+points[i]}||!t.running',15000)
 pause();check()
 print('paused',i,stats()['now'],get()['audio']['state'],flush=True)
 if i in [1,3,5,6,len(starts)-2]:snap('paused'+str(i),50)
 if i==2:
  key('c');assert not stats()['captions'];key('c');assert stats()['captions']
  key('o');assert stats()['portrait'];key('o');assert not stats()['portrait']
  key('m');assert get()['audio']['muted'];key('m');assert not get()['audio']['muted']
  click('#tourMusic');click('#tourMusic');click('#tourLoop');assert stats()['loop'];click('#tourLoop')
 records.append(dict(paused=spot(),chapter=stats()['chapter'],events=stats()['events']))
 pause(False);w(f't.now>{stats()["now"]+.1}')
pause()
for i in range(len(starts)-2,-1,-1):
 change(i);assert stats()['paused']; check()
 print('seek back',i,flush=True)
key('Escape');restored()
for i in range(len(starts)):
 run()
 for j in range(1,i+1):change(j)
 p.wait_for_timeout(256)
 if i==4:
  p.wait_for_timeout(1860);pause()
 if i==6 and not quick:p.wait_for_timeout(3000)
 if i==1 and p.evaluate('!!document.fullscreenElement'):
  p.evaluate('()=>document.exitFullscreen()')
  assert stats()['running']
  key('Escape')
 else:key('Escape')
 restored()
 records[i]['exit']=True
 print('exit ok',i,get()['audio']['contexts'],get()['audio']['live'],flush=True)
(d/(label+'-controls.json')).write_text(json.dumps(records,ensure_ascii=False,indent=1),'utf8')
print('DONE',len(records))
