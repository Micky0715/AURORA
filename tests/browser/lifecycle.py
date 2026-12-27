"""Compare cold, initialized and repeated same-tab visits after browser GC."""
ev=p.evaluate
cdp=p.context.new_cdp_session(p)
ev("""()=>{window.micCount=0;navigator.mediaDevices.getUserMedia=async()=>{micCount++;throw Error('Unexpected audio request')};}""")
counts=[]
def read(name):
    ev('()=>{lab.log.length=0;lab.probes.length=0;window._longTasks.length=0;performance.clearResourceTimings()}')
    cdp.send("HeapProfiler.collectGarbage")
    p.wait_for_timeout(195)
    cdp.send("HeapProfiler.collectGarbage")
    m=get()
    info=ev('()=>{const i=lab.renderer.info;return {total:document.querySelectorAll("*").length,textures:i.memory.textures,geometry:i.memory.geometries,programs:i.programs.length,stores:stores(),mic:micCount}}')
    assert not info['mic'] and not m['tour']['running'] and not m['tour']['error'] and not m['vehicle']['pending'] and not m['audio']['live']
    info.update(label=name,heap=cdp.send("Runtime.getHeapUsage"),dom=cdp.send("Memory.getDOMCounters"),contexts=m['audio']['contexts'],loops=m['audio']['loops'],gpu=gpu())
    counts.append(info)
    print(name,info['heap']['usedSize'],info['dom'],info['textures'],info['geometry'],info['programs'],info['contexts'],info['loops'],flush=True)
    (d/'lifecycle.json').write_text(json.dumps({'browser':b.version,'adapter':adapter,'sweeps':counts},indent=1),'utf8')
def until(condition):
    wait('()=>{const m=auroraMeasurement,t=m.tour;return '+condition+'}',timeout=37000)
def waitPaused():
    until('t.paused&&m.audio.state==="suspended"&&!t.preparing')
    a=ev('[auroraMeasurement.audio.scorePosition,auroraMeasurement.tour.now,auroraMeasurement.drive.travel]')
    p.wait_for_timeout(168)
    z=ev('[auroraMeasurement.audio.scorePosition,auroraMeasurement.tour.now,auroraMeasurement.drive.travel]')
    assert a==z
def show(i):
    p.keyboard.press("Shift+t")
    until('t.running&&!t.preparing&&t.quick&&t.now>.3')
    p.keyboard.press('Space');waitPaused()
    for chapter in ['browser','drive','hook']:
        ev('chapter=>auroraDirector.seek(chapter)',chapter)
        waitPaused()
    p.keyboard.press('Space')
    until('!t.paused&&t.now>.22')
    for chapter,offset in [('interaction',1.04),('finish',1.56),('assembly',2.54),('tunnel',2.1)]:
        ev('chapter=>auroraDirector.seek(chapter)',chapter)
        until('!t.preparing&&t.running&&t.now>'+str({'interaction':5,'finish':9,'assembly':12.5,'tunnel':29}[chapter]+offset))
    p.keyboard.press('Escape')
    until('!t.running&&!m.drive.active&&m.samples===8')
    ev('()=>auroraDirector.start(false,"finish",true)')
    until('!t.preparing&&t.running&&t.now>41.89')
    p.keyboard.press('Escape')
    until('!t.running&&!m.drive.active&&m.samples===8')
    p.wait_for_timeout(555)
    read('sweep'+str(i))
read('cold')
for i in range(1,5):show(i)
a,z=counts[1],counts[-1]
for k in ['contexts','loops','geometry','textures','programs','total']:
    assert a[k]==z[k],(k,a[k],z[k])
assert z['dom']['jsEventListeners']<=a['dom']['jsEventListeners']+1
assert z['dom']['nodes']<=a['dom']['nodes']+4
assert z['stores']['bytes']==a['stores']['bytes']
print('Stable after warmup')
