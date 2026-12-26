"""Release behaviour in both 30 s modes. No time override or input device."""
ev = p.evaluate
press = p.keyboard.press
entries = []


def until(expr, timeout=24000):
    wait("()=>{const m=auroraMeasurement,t=m.tour,v=m.vehicle,d=m.drive;return "+expr+"}", timeout=timeout)


def record(name, extra=None):
    st = get()
    assert not st['tour']['error']
    entries.append(dict(name=name, director=st['tour']['now'], chapter=st['tour']['chapter'],
                        speed=st['vehicle']['speed'], clock=st['audio']['state'], extra=extra))
    (d/(label+'.json')).write_text(json.dumps(entries,ensure_ascii=False,indent=1),'utf8')
    print(name,entries[-1]['director'],flush=True)


def held():
    return ev("""()=>{
        const m=auroraMeasurement,t=m.tour,d=m.drive,v=m.vehicle;
        return [t.now,d.travel,v.rpm,v.gear,d.climate,d.rain.position,d.rain.hits,d.rain.cycles,
                d.rain.erased,d.rain.count,d.finger,d.camera.position,t.played,m.audio.state];
    }""")


def check_pause():
    until('t.paused&&!t.preparing&&m.audio.state==="suspended"')
    a = held()
    p.wait_for_timeout(500)
    b1 = held()
    assert a==b1, (a,b1)
    return b1


def home():
    until('!t.running&&!t.transferred&&!d.active&&m.samples===8&&!document.fullscreenElement')
    m = get()
    assert m['vehicle']['road']==base and m['audio']['contexts']==1 and not m['audio']['live']
    assert not m['vehicle']['pending'] and not m['tour']['error']
    assert ev('micAttempts===0')


def clean_ui():
    assert ev("""()=>document.body.classList.contains('cleanCapture')&&getComputedStyle(document.body).cursor==='none'&&
      [...document.querySelectorAll('#tour>:not(#curtain)')].every(el=>getComputedStyle(el).display==='none')""")
    assert not get()['tour']['played']


ev("""()=>{window.micAttempts=0;navigator.mediaDevices.getUserMedia=async()=>{micAttempts++;throw Error("Unexpected recording")}}""")
ev("""()=>{
  window.pressLog=[];
  document.addEventListener('click',e=>{
    const key=e.target.closest('button')?.id;
    if(!key)return;
    const note=(when)=>{
      const m=window.auroraMeasurement;
      pressLog.push([key,when,performance.now(),m.tour.round,m.tour.now,m.tour.paused,m.tour.preparing,m.audio.state]);
    }
    note(0);setTimeout(()=>note(1),250);setTimeout(()=>note(2),1500);
  },true)
}""")
base = get()['vehicle']['road']
click('#pickCut')
click('#cutRain')
until('t.solo&&!t.clean&&t.running&&!t.preparing&&t.now>1.1&&d.rain.hits>0&&d.rain.cycles>0')
p.mouse.move(520,500)
click('#tourPlay')
record('normal pause',check_pause())
assert p.locator('#tourMusic').is_hidden()
volume=p.locator('#tourVolume')
volume.focus()
first=int(volume.input_value())
volume.press('ArrowLeft')
until(f'Math.round(m.audio.levels.master*100)==={first-1}')
volume.press('Home')
until('m.audio.levels.master===0')
volume.press('End')
until('m.audio.levels.master===1')
volume.press('ArrowLeft')
until('Math.round(m.audio.levels.master*100)===99')
assert get()['tour']['index']==0
record('range keys do not skip', [first,first-1,0,100,99])
click('#tourMute')
until('m.audio.muted')
click('#tourMute')
until('!m.audio.muted')
record('mute and unmute')
if ev('document.fullscreenEnabled'):
    until('!!document.fullscreenElement')
    press('f')
    until('!document.fullscreenElement')
    click('#tourFullscreen')
    until('!!document.fullscreenElement')
    record('exit and re-enter fullscreen')
click('#tourNext')
until('t.index===1&&!t.preparing&&t.paused')
record('jump to stationary cabin while paused',check_pause())
assert get()['vehicle']['speed']==0
click('#tourPrev')
until('t.index===0&&!t.preparing&&t.paused')
record('back to portal approach',check_pause())
# Test the centre of the filled triangle using a real pointer. Moving and
# focusing the icon must not disconnect the original press target.
icon=p.locator('#tourPlay path').element_handle()
click('#tourPlay')
assert icon.evaluate("e=>e.isConnected && e===document.querySelector('#tourPlay path')")
until('!t.paused&&t.now>1&&m.audio.state==="running"')
p.mouse.move(808,517)
start=get()['tour']['round']
click('#tourRestart')
until(f't.round==={start+1}&&!t.preparing&&t.now>.24')
record('restart',get()['tour']['round'])
press('Escape')
home()
record('normal early exit')
click('#pickCut')
click('#cleanCapture')
click('#cutRain')
until('t.running&&t.solo&&t.clean&&!t.preparing&&t.now>9.2')
p.mouse.move(600,550)
press('Space')
shot=check_pause()
clean_ui()
record('clean capture paused in tunnel',shot)
snap('clean')
press('Space')
until('!t.paused&&t.now>11.5&&v.gear===3')
record('clean resume into third')
press('ArrowRight')
until('t.index===1&&!t.preparing')
clean_ui()
press('Escape')
home()
record('clean exit after chapter change')
click('#pickCut')
click('#cleanCapture')
click('#cutRain')
until('!t.clean&&t.running&&!t.preparing&&t.now>.22')
press('ArrowRight')
until('t.transferred')
assert get()['tour']['played']==['handover'] and ev('micAttempts===0')
record('normal ending without microphone')
click('#takeWheel')
until('!t.transferred&&d.active&&v.road.transmission==="auto"')
p.keyboard.down('w')
try:
    until('v.gear>=2&&d.speed>10')
    record('manual takeover with real throttle',get()['vehicle']['gear'])
finally:
    p.keyboard.up('w')
p.keyboard.down('s')
until('!d.speed')
p.keyboard.up('s')
press('Escape')
until('!d.active&&m.samples===8')
assert ev('micAttempts===0')
record('handed back')
(d/'controls-presses.json').write_text(json.dumps(ev('pressLog'),indent=1),'utf8')
