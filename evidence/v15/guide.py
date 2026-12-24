before=get()
p.evaluate("""()=>{
 window.micAttempts=0;
 const m=navigator.mediaDevices;
 const f=m.getUserMedia.bind(m);
 m.getUserMedia=(...args)=>{micAttempts++;throw Error('Unattended tour must not open the microphone')};
 window.frameGaps={};
 function frame(t){
  const id=auroraMeasurement.tour.id;
  if(id)frameGaps[id]=Math.max(frameGaps[id]||0,t-(window.lastTick||t));
  window.lastTick=t;
  requestAnimationFrame(frame)
 }
 requestAnimationFrame(frame);
}""")
print('recognizers',p.locator('#engine').inner_text())
click('#startTour')
for _ in range(6):p.keyboard.press('ArrowRight')
wait("auroraMeasurement.tour.id==='voice'&&auroraMeasurement.tour.t>=4.1",timeout=60000)
print('voice',p.inner_text('#tourSub'),get()['parts']['windowL'])
assert get()['parts']['windowL']==1
assert p.evaluate('micAttempts')==0
snap('window')
p.keyboard.press('Escape');ready()
assert before['parts']==get()['parts'] and before['selected']==get()['selected']
click('#startTour')
for _ in range(11):p.keyboard.press('ArrowRight')
wait("auroraMeasurement.tour.id==='mirrors'&&auroraMeasurement.tour.t>8.15",timeout=50000)
p.keyboard.press('Escape')
ready()
diagnostics=p.evaluate('frameGaps')
print('frame max interval ms',diagnostics)
assert diagnostics['mirrors']<600
assert p.evaluate('micAttempts')==0
print('ASR, mirror entry, no microphone check passed')
