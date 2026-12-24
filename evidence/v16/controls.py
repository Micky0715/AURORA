# Regression on the actual visible controls, including touch-size viewports
def state():return get()['tour']
def key(k):p.keyboard.press(k)
def jump(n):
 for _ in range(n):key('ArrowRight')
def rail(n):
 assert p.locator('#explode').is_visible()
 p.focus('#explode');key('End' if n==100 else 'Home')
 if 0<n<100:
  for i in range(n//10):key('PageUp')
 assert abs(get()['spread']-n/100)<.003,get()['spread']
assert p.evaluate('''()=>{document.getElementById("goDrive").click();
 const open=document.getElementById("prepare").open;
 document.getElementById("stayInside").click();return open}''')
p.wait_for_timeout(420)
assert not get()['drive']['active']
print('cancel cold drive ok')
click('[data-menu=tools]');click('#paint button >> nth=3');click('#closeTools')
rail(60);snap('split')
expected=get()
click('#startTour')
assert state()['active']
key('Space');assert state()['paused'];t=state()['t']
p.wait_for_timeout(510);assert abs(state()['t']-t)<.001
assert state()['musicEnabled']
click('#tourMusic');assert not state()['musicEnabled']
click('#tourMusic');assert state()['musicEnabled']
click('#tourNext');assert state()['id']=='color'
key('ArrowLeft');assert state()['id']=='orbit'
jump(7);assert state()['id']=='assembly'
key('Space')
wait("auroraMeasurement.spread>.32",timeout=14000)
key('Space');v=get()['spread'];p.wait_for_timeout(410);assert get()['spread']==v
key('Escape')
assert not state()['active'] and get()['selected']==expected['selected'] and get()['spread']==expected['spread']
print('pause/exit restore spread, selection',get()['spread'],get()['selected'])
click('#assemble');ready()
click('[data-menu=tools]');click('[data-tab=parts]');click('#switches button >> nth=0');click('#closeTools')
wait('auroraMeasurement.parts.doorL===1')
p.mouse.move(710,440);p.mouse.down();p.mouse.move(800,400,steps=7);p.mouse.up();p.mouse.wheel(0,160);p.wait_for_timeout(300)
original=get()
key('t');jump(10)
wait("auroraMeasurement.drive.travel>1",timeout=45000)
click('#tourPlay');assert state()['paused']
assert get()['drive']['active'] and get()['drive']['paused']
pos=get()['drive']['travel'];p.wait_for_timeout(250)
assert pos==get()['drive']['travel']
key('ArrowRight');key('Space');p.wait_for_timeout(1400);snap('sidewindow')
click('#tourExit')
wait('!auroraMeasurement.drive.active')
ready()
assert get()['parts']==original['parts'] and get()['selected']==original['selected']
assert abs(get()['azimuth']-original['azimuth'])<.00001
print('drive exit restored view, door, selection')
click('#startTour');click('#tourLoop');assert state()['loop']
jump(12);assert state()['id']=='finish'
wait("auroraMeasurement.tour.id==='orbit'",timeout=13500)
click('#tourLoop');assert not state()['loop']
key('Escape')
print('loop ok')
before=len(errors)
p.route('**/api/voice/*',lambda route:route.fulfill(status=503,body='unavailable'))
click('#startTour');jump(5)
wait("auroraMeasurement.tour.id==='voice'&&auroraMeasurement.tour.t>=1.88")
print('ASR failure',p.inner_text('#tourSub'),get()['parts']['windowL'])
assert len(errors)==before+1 and '503' in errors[-1],errors
print('verified expected 503 from the deliberate failure case',errors.pop())
assert get()['parts']['windowL']==0 and '未执行' in p.inner_text('#tourSub')
key('Escape')
p.set_viewport_size({'width':390,'height':844})
click('#startTour');assert p.evaluate("document.getElementById('tourBar').getBoundingClientRect().left>=0")
jump(7);p.wait_for_timeout(1450);snap('mobileAssembly')
key('Escape');rail(100);snap('mobileSplit');click('#assemble')
click('[data-menu=tools]');click('#reset');click('#closeTools')
snap('mobile',800)
p.set_viewport_size({'width':1366,'height':768})
snap('laptop',800)
print('checks passed')
