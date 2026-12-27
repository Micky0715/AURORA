"""Explicit jumps, display modes, independent scene rehearsal and recovery."""
ev=p.evaluate
press=p.keyboard.press
q=lambda:get()['tour']
def until(condition,ms=25000):
    wait('()=>{const a=auroraMeasurement,t=a.tour,d=a.drive;return '+condition+'}',timeout=ms)
def end():
    until('!t.running&&!d.active&&a.samples===8&&a.vehicle.pending===0')
    assert not q()['error']
    assert ev("!document.querySelector('main').inert&&!document.body.dataset.reel&&!document.body.classList.contains('touring')")
    assert not get()['audio']['live']
records=[]
ev("()=>{window.noMic=0;navigator.mediaDevices.getUserMedia=()=>{noMic++;throw Error('Unexpected request')}}")
for edit,scene in [(False,'service'),(False,'finish'),(False,'tunnel'),(True,'drive'),(True,'storm'),(True,'tunnel')]:
    ev('([short,scene])=>auroraDirector.start(short,scene,true)',[edit,scene])
    until('!t.preparing&&t.running')
    assert q()['chapter']==scene
    if scene=='tunnel':
        until('t.now>'+str(31 if edit else 97))
        press('Space');until('t.paused&&a.audio.state==="suspended"')
        time0=q()['now'];pos=get()['drive']['travel']
        p.wait_for_timeout(350)
        assert pos==get()['drive']['travel'] and time0==q()['now']
        press('o');until('t.portrait');press('o');until('!t.portrait')
        press('c');until('!t.captions');press('c')
        press('Space')
    end()
    assert q()['visited']==[scene]
    records.append([q()['reel'],q()['chapter'],q()['now'],q()['played']])
press('Shift+t')
until('t.running&&!t.preparing')
ev("()=>auroraDirector.seek('assembly')")
until('a.spread>.15')
press('r');until('t.chapter==="hook"&&a.spread===0&&d.active')
press('Escape');end()
assert not ev('noMic')
(d/'run_controls.json').write_text(json.dumps(records,indent=1),'utf8')
print('isolated scenes + pause + aspect + caption + replay',records)
