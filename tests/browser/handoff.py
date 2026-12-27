"""Automatic hand-back to the entry state. Test a missing voice pack on demand."""
ev=p.evaluate
ev("()=>{window.micCount=0;navigator.mediaDevices.getUserMedia=()=>{micCount++;throw Error('Unexpected request')}}")
def until(expr,ms=30000):
    wait('()=>{let m=auroraMeasurement,t=m.tour,d=m.drive;return '+expr+'}',timeout=ms)
after=[]
for short,chapter in [(False,'interaction'),(True,'finish'),(False,'return'),(True,'loop')]:
    ev('([s,id])=>auroraDirector.start(s,id,true)',[short,chapter])
    until('t.running&&!t.preparing')
    if chapter in ('finish','interaction'):
        until('t.played.length>0')
        if 'missing' in flags:until('t.subtitleOnly')
    until('!t.running&&!d.active&&!m.vehicle.pending&&m.samples===8')
    state=get()
    assert not state['tour']['error'] and state['spread']==0 and not state['audio']['live']
    assert state['audio']['contexts']==1 and not ev('micCount')
    assert state['view']=='front'
    assert ev("!document.querySelector('main').inert&&document.getElementById('tour').hidden")
    after.append(state['tour'])
    print(chapter,'restored',after[-1]['subtitleOnly'])
(d/'handoff.json').write_text(json.dumps(after,ensure_ascii=False,indent=1),'utf8')
