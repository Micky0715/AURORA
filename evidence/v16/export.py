# Offline image export of the shipping WebGL page. Only the presentation
# clock and RAF callbacks are stepped. The real recognizer parses the PCM.
import base64,math
folder=d/(label+'_frames');folder.mkdir(exist_ok=True)
session=p.context.new_cdp_session(p)
p.on('response',lambda r:print('ASR',r.url,r.status) if '/api/voice/' in r.url else None)
p.evaluate("""()=>{
 window.micRequests=0;navigator.mediaDevices.getUserMedia=async()=>{micRequests++;throw Error('microphone during the guide')};
 window.F={clock:performance.now(),todo:[],next:0};
 window.requestAnimationFrame=f=>{F.todo.push(f);return ++F.next};
 window.takeFrame=(n)=>{
    F.clock=F.origin+n*1000/30;
    const work=F.todo.splice(0);
    for (const fn of work)fn(F.clock);
    const m=auroraMeasurement;
    const t=m.tour;
    for(const a of document.getElementById('tourPhoto').getAnimations()){
      a.pause();a.currentTime=t.t*1000;
    }
    return [t.id,t.t,m.selected.paint,m.selected.wheelDesign,m.selected.seatDesign,m.parts,m.spread,m.drive.speed,m.drive.lens.shutterDistance,t.active];
 };
}""")
p.wait_for_timeout(300)
p.evaluate("""()=>{F.origin=F.clock=performance.now();performance.now=()=>F.clock;document.querySelector('#startTour').click()}""")
records=[]
t0=time.monotonic()
for n in range(833):
 meta=p.evaluate('(n)=>takeFrame(n)',n)
 if not n or meta[0]!=records[-1][0]:print(n,meta[0],round(time.monotonic()-t0,2),'seconds')
 if n%60==30:print('progress',n,'/',833,round(time.monotonic()-t0,1))
 records.append(meta)
 assert meta[9],meta
 image=session.send("Page.captureScreenshot",{"format":"jpeg","quality":96,"fromSurface":True,"captureBeyondViewport":False,"optimizeForSpeed":True})
 (folder/f'{n:05d}.jpg').write_bytes(base64.b64decode(image['data']))
 if n==322:print('sample decoded',p.inner_text('#tourSub'),meta[5]['windowL'])
 if n%90==0:(d/'export.json').write_text(json.dumps(records))
(d/'export.json').write_text(json.dumps(records))
ids=list(dict.fromkeys(r[0] for r in records))
print('chapters',ids)
assert len(ids)==13 and p.evaluate('micRequests')==0
assert len({r[2] for r in records if r[0]=='color'})==4
assert len({r[3] for r in records if r[0]=='wheel'})==4
assert len({r[4] for r in records if r[0]=='interior'})==3
assert max(r[6] for r in records)==1 and max(r[8] for r in records)>.4
assert min(max(r[5][key] for r in records) for key in records[0][5])==1
assert not p.evaluate("takeFrame(833)")[9]
print('Frame export OK',time.monotonic()-t0)
