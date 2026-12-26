"""Exercise real end controls and repeat entry, including optional audio failures."""
ev=p.evaluate;press=p.keyboard.press;cases=[]
def until(expr,t=28000):
 wait('()=>{let m=auroraMeasurement,t=m.tour,d=m.drive,v=m.vehicle;return '+expr+'}',timeout=t)
def case(n,data=None):
 print(n,data,flush=True)
 cases.append({'test':n,'outcome':'ok','detail':data})
 (d/(label+'.json')).write_text(json.dumps(cases,ensure_ascii=False,indent=1),'utf8')
def mic():
 return ev("window.nRequests")
def init():
 ev("""()=>{window.nRequests=0; const api=navigator.mediaDevices;const call=api.getUserMedia.bind(api);
 api.getUserMedia=(...a)=>{nRequests++;return """+("call(...a)" if 'replay' in flags else "Promise.reject(new DOMException('test only','NotAllowedError'))")+";}}")
def go():
 click('#pickCut');click('#cutQuick');until('t.running&&!t.preparing&&t.quick&&t.now>.03')
def handoff():
 cur=mic()
 for i in range(1,10):
  press('ArrowRight');until(f't.index==={i}&&!t.preparing')
 until('t.transferred&&!t.running')
 m=get();assert not m['tour']['error'] and m['drive']['active'] and not m['vehicle']['speed'] and m['parts']['windowL']==0 and m['vehicle']['road']['rain']>.6 and cur==mic(),m['tour']
def returnHome():
 for k in range(3):
  if not get()['drive']['active']:break
  press('Escape');p.wait_for_timeout(450)
 until('!d.active&&m.samples===8&&!document.fullscreenElement&&!t.transferred',30000)
def begin():
 go();handoff()
if 'missing' in flags:
 # Invalidate just dialogue decode for this test. A successful HTTP response
 # containing invalid audio exercises the same recovery as a corrupt WAV.
 p.route('**/acoustics/voice2/*.wav',lambda route:route.fulfill(status=200,content_type='audio/wav',body=b'invalid'))
 p.reload(timeout=100000);ready()
 init();go();until('t.now>4.4')
 until('t.subtitleOnly')
 snap('captions')
 m=get();case('invalid dialogue reported',[m['audio']['missing'],ev("document.querySelector('#labelMode').textContent")])
 until('t.transferred',63000)
 assert mic()==0
 case('subtitle fallback completed',[get()['tour']['visited'],get()['tour']['played'],mic()])
 click('#takeHome');returnHome()
else:
 init();begin();snap('end');case('no mic on handoff',mic())
 click('#replayFilm');until('t.running&&t.quick&&!t.preparing&&t.now>.2');case('replay quick',get()['tour']['round'])
 handoff();click('#takeHome');returnHome();case('return via home')
 for i in range(3):
  begin()
  a=p.locator('[data-suggest]').nth(i)
  query=a.inner_text();a.click()
  until('!t.transferred&&m.speech==="SUCCESS"')
  state=get()
  if i==0:assert 0<state['vehicle']['road']['rain']<.72
  elif i==1:assert state['vehicle']['road']['mode']=='wet'
  else:assert not state['drive']['active']
  case(query,[state['assistant']['last']['ok'],state['assistant']['last']['message'],state['parts']['windowL'],state['drive']['external'],state['drive']['scenic'],state['drive']['active']])
  snap('suggest'+str(i),160);returnHome()
 assert mic()==0
 begin()
 # Observe the live request, its own final transcript and actual interaction
 # before triggering input. Screenshots can outlast the success toast.
 ev("""()=>{const el=document.getElementById('speech');window.handoffSpeech=[];window.handoffText=[];
    el.addEventListener('aurora-transcript',e=>handoffText.push(e.detail));
    new MutationObserver(()=>{
        const m=auroraMeasurement;
        handoffSpeech.push([m.speech,m.parts.windowL,m.parts.windowR,document.getElementById('vTop').textContent,performance.now()]);
    }).observe(el,{attributes:true,attributeFilter:['data-state']});
 }""")
 click('#takeVoice');until('!t.transferred&&window.nRequests>0')
 if 'replay' in flags:
  until('handoffSpeech.some(e=>e[0]==="LISTENING")')
  until('handoffSpeech.some(e=>["SUCCESS","ERROR","CANCELLED"].includes(e[0]))',40000)
  m=get()
  capture=ev('({states:handoffSpeech,text:handoffText,longTasks:_longTasks.slice(-50)})')
  (d/'transcript.json').write_text(json.dumps(capture,ensure_ascii=False,indent=1),'utf8')
  result=next(x for x in capture['states'] if x[0] in ('SUCCESS','ERROR','CANCELLED'))
  assert mic()==1 and result[:3]==['SUCCESS',.5,0] and len(capture['text'])==1,capture
  assert m['parts']['windowL']==.5 and m['parts']['windowR']==0 and m['drive']['active']
  assert m['assistant']['last']['ok'] and not m['assistant']['busy']
  print('listening to completion, ms',result[-1]-next(x[-1] for x in capture['states'] if x[0]=='LISTENING'),flush=True)
  case('prerecorded device activation',[mic(),result,capture['text'],m['assistant']['last']])
  snap('after-voice',10)
 else:
  until('m.speech==="ERROR"');case('refused mic',mic())
 returnHome()
 print("all end actions PASS",len(cases))