"""Real time release playback. No capture clock or interposed audio scheduler."""
from statistics import median

quick='quick' in flags
rain='rain' in flags
clean=rain and 'clean' in flags
length=30 if rain else 45 if quick else 150
count=1 if globals().get('single_film') else 5 if rain else 3
expected=['tunnel','turn'] if rain else ['wake','design','interaction','assembly','enter','ignition','drive','performance']+([] if quick else ['night','rain'])+['tunnel','turn']
speech=0 if clean else 1 if rain else 3 if quick else 22
ev=p.evaluate
ev("""count=>{
 window._longTasks.length=0;
 window.runs=[];window.endTest=false;window.micCount=0;
 navigator.mediaDevices.getUserMedia=async()=>{micCount++;throw new Error('unexpected request')};
 let now=0,last=0,row=null,round=-1;
 function probe(ts){
    const b=document.body;
    if(b.classList.contains('handoff')){window.endTest=true;return;}
    if(!b.classList.contains('touring')){
     if(row&&auroraMeasurement.tour.error){window.endTest=auroraMeasurement.tour.error;return;}
     return requestAnimationFrame(probe);
    }
    const ms=ts-last;last=ts;
    // Keep inspector work well under render rate. Poll more closely at both ends.
    if(!row||ts-now>=96||row.remaining<.26||ms>100||row.chapter!==b.dataset.chapter){
      const m=window.auroraMeasurement,t=m.tour,d=m.drive,v=m.vehicle;now=ts;
      if(t.error){window.endTest=t.error;return;}
      if(t.preparing)return requestAnimationFrame(probe);
      if(t.round!==round){
        row={id:t.round,start:ts-t.now*1000,first:t.now,samples:[],chapters:[],speech:[],frames:[],bumps:[],held:0,external:0};
        runs.push(row);round=t.round;
      }
      row.remaining=t.length-t.now;row.chapter=t.chapter;
      if(!row.chapters.includes(t.chapter))row.chapters.push(t.chapter);
      row.speech=t.played;row.maxSpeed=Math.max(row.maxSpeed||0,v.speed);
      row.maxSpread=Math.max(row.maxSpread||0,v.spread);
      row.report=[t.error,t.subtitleOnly,m.cinema.collisions,m.audio.contexts];
      if(t.held)row.held++;
      if(d.external||d.scenic)row.external++;
      row.samples.push([t.now,m.audio.scorePosition,v.speed,v.rpm,m.parts.windowL,m.parts.windowR,ts-row.start,
         d.travel,v.gear,d.offset,d.climate.rain,d.climate.tunnel,d.rain.cycles,d.rain.hits,v.road.mode,d.finger.active,d.finger.load]);
      if(ms>90&&row.samples.length>1)row.bumps.push([t.now,ts,ms]);
      if(count>1&&t.round===1&&!t.loop&&t.now>.75&&t.now<3)document.getElementById('tourLoop').click();
      if(count>1&&t.round===count&&t.loop&&t.now>.75&&t.now<3)document.getElementById('tourLoop').click();
      if(t.length-t.now<.36){
        row.heap=performance.memory?.usedJSHeapSize;
        row.nodes=document.getElementsByTagName('*').length;
        row.audio={events:m.audio.events,live:m.audio.live,missing:m.audio.missing,loops:m.audio.loops};
      }
    }
    if(row&&row.samples.length>1)row.frames.push(ms);
    requestAnimationFrame(probe);
 }
 requestAnimationFrame(probe)
}""",count)
if rain:
 click('#pickCut')
 if p.locator('#cleanCapture').is_checked()!=clean:click('#cleanCapture')
 click('#cutRain')
else:p.keyboard.press('Shift+t' if quick else 't')
for i in range(count):
 wait('endTest||runs.length>'+str(i),timeout=(length+24)*1000,polling=240)
 summary=ev("()=>runs.map(r=>[r.id,r.remaining,r.samples.length,r.chapters,r.speech.length,r.report,r.external])")
 (d/'progress.json').write_text(json.dumps(summary,ensure_ascii=False,indent=1),'utf8')
 print('active',i+1,ev('auroraMeasurement.tour.round'),flush=True)
 if ev('endTest'):break
wait('!!endTest',timeout=(length+34)*1000,polling=250)
o=ev("()=>({runs,micCount,endTest,longTasks:_longTasks,last:auroraMeasurement.tour,audio:auroraMeasurement.audio})")
o.update(browser=b.version,flags=sorted(flags),adapter=adapter)
def save():(d/(label+'.json')).write_text(json.dumps(o,ensure_ascii=False,separators=(',',':')),'utf8')
save()
assert o['endTest']==True and len(o['runs'])==count and not o['micCount'],o['last']
for run in o['runs']:
 ts=run.pop('frames')
 mt=run['samples']
 def pc(q):return round(sorted(ts)[int((len(ts)-1)*q)],3)
 drift=[abs(e[0]-e[1]) for e in mt if e[1]>0]
 run['stats']=dict(duration=round(mt[-1][6]/1000,3),end=round(mt[-1][0],3),fps=round(1000*len(ts)/sum(ts),2),
  p50=pc(.5),p95=pc(.95),p99=pc(.99),max=pc(1),frames=len(ts),over33=sum(v>33.43 for v in ts),over100=sum(v>100 for v in ts),maxDrift=round(max(drift),4) if drift else None)
 print(run['id'],run['stats'],'hitches',run['bumps'][:4],run['report'],flush=True)
 save()
 assert run['chapters']==expected and len(run['speech'])==speech,(run['chapters'],run['speech'])
 assert not any(run['report'][:-1]) and run['report'][-1]==1 and not run['external'] and not run['audio']['missing']
 assert mt[-1][2]==0 and mt[-1][4:6]==[0,0] and 1550<mt[-1][7]<1678 and mt[-1][9]<-4
 assert run['maxSpeed']>26 and (rain or run['maxSpread']>.99)
 assert run['stats']['end']>length-.34
 assert any(x[11]>.9 and x[8]==3 for x in mt)
 assert any(x[11]>.9 and x[8]==4 for x in mt)
 assert any(x[10]>.65 and x[12]>0 for x in mt)
 if rain:assert not any(x[1] for x in mt)
save()
snap('end');click('#takeHome');ready()
wait('!auroraMeasurement.drive.active&&!auroraMeasurement.tour.transferred&&auroraMeasurement.samples===8',timeout=44000)
last=get()
assert last['audio']['contexts']==1 and not last['audio']['live'] and not last['vehicle']['pending']
o['backInShowroom']=dict(samples=last['samples'],power=last['vehicle']['power'],contexts=last['audio']['contexts'],
    audioLive=last['audio']['live'],lastTour=last['tour']['running'],pending=last['vehicle']['pending'])
save()
print('live playback completed',len(o['longTasks']),"long tasks")
