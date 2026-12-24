"""Timing of a release WebGL page: no audio tap, no hidden video recorder, no lab."""
from statistics import median
p.evaluate("""()=>{
 window._longTasks.length=0;
 window.runs=[];window.endTest=false;window.micCount=0;
 navigator.mediaDevices.getUserMedia=async()=>{micCount++;throw new Error('unexpected request')};
 let t0=0,last=0,row=null,checked=-1,queued=false;
 function probe(ts){
    const b=document.body;
    let modes=b.classList;
    if(modes.contains('handoff')){
     window.endTest=true;return;
    }
    if(!modes.contains('touring'))return requestAnimationFrame(probe);
    let dt=ts-last;last=ts;
    if(row)row.frames.push(dt);
    // Inspect at most every 200 ms except chapter boundaries.
    const boundary=!!row&&row.toGo<.26;
    if(boundary||ts-t0>200||!row||dt>160){
      const m=window.auroraMeasurement,t=m.tour;t0=ts;
      if(t.error){window.endTest=t.error;return;}
      if(t.preparing)return requestAnimationFrame(probe);
      if(t.round!==checked){
        row={id:t.round,begin:performance.now()-t.now*1000,first:t.now,samples:[],chapters:[],spoken:[],frames:[],bumps:[],held:0};
        runs.push(row);
        checked=t.round;
      }
      row.toGo=t.length-t.now;
      if(!row.chapters.includes(t.chapter))row.chapters.push(t.chapter);
      row.spoken=t.played;row.maxSpeed=Math.max(row.maxSpeed||0,m.vehicle.speed);
      row.maxSpread=Math.max(row.maxSpread||0,m.spread);
      row.report=[t.error,t.subtitleOnly,m.cinema.collisions,m.audio.contexts];
      if(t.held)row.held++;
      row.samples.push([t.now,m.audio.scorePosition,m.vehicle.speed,m.vehicle.rpm,m.parts.windowL,m.parts.windowR,performance.now()-row.begin]);
      if(dt>130&&row.samples.length>1)row.bumps.push([t.now,ts,dt]);
      if(t.round===1&&!t.loop&&t.now>.55&&t.now<1.6)document.querySelector('#tourLoop').click();
      if(t.round===3&&t.loop&&t.now>.55&&t.now<2)document.querySelector('#tourLoop').click();
    }
    requestAnimationFrame(probe);
 }
 requestAnimationFrame(probe)
}""")
quick='quick' in flags
p.keyboard.press('Shift+t' if quick else 't')
wait('!!endTest',timeout=260000 if quick else 470000,polling=320)
o=p.evaluate("()=>({runs,micCount,endTest,longTasks:_longTasks,last:auroraMeasurement.tour})")
assert o['endTest']==True and len(o['runs'])==3 and not o['micCount'],o['last']
for run in o['runs']:
 ts=run.pop('frames')
 mt=run['samples']
 def pc(q):return round(sorted(ts)[int((len(ts)-1)*q)],3)
 run['stats']=dict(duration=round(mt[-1][-1]/1000,3),end=round(mt[-1][0],3),fps=round(1000*len(ts)/sum(ts),2),
  p50=pc(.5),p95=pc(.95),p99=pc(.99),max=pc(1),frames=len(ts),over100=sum(v>100 for v in ts),maxDrift=round(max(abs(e[0]-e[1]) for e in mt if e[1]>0),4))
 print(run['id'],run['stats'],'hitches',run['bumps'][:4],run['report'])
 (d/(label+'.json')).write_text(json.dumps(o,ensure_ascii=False,indent=1),'utf8')
 assert len(run['chapters'])==(8 if quick else 9) and len(run['spoken'])==(4 if quick else 17)
 assert not any(run['report'][:-1]) and run['report'][-1]==1
 assert mt[-1][2]==0 and mt[-1][4:6]==([.5,0] if quick else [.7,.7])
 assert run['maxSpeed']>5 and run['maxSpread']>.99
 assert run['stats']['end']>(44.6 if quick else 89.6)
snap('end');click('#takeHome');ready()
print('live playback completed',len(o['longTasks']),"long tasks")