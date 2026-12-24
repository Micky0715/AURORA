import base64
p.evaluate('''()=>{window.micRequests=0;navigator.mediaDevices.getUserMedia=async()=>{micRequests++;throw Error('microphone during the film')}}''')
p.evaluate("""()=>{
  const nativeConnect=AudioNode.prototype.connect;
  window.tracks=[];
  const taps=new Map();
  AudioNode.prototype.connect=function(target,...params){
   const result=nativeConnect.call(this,target,...params);
   const ctx=this.context;
   if(target!==ctx.destination||taps.has(ctx))return result;
   const destination=ctx.createMediaStreamDestination();
   nativeConnect.call(this,destination);
   const recorder=new MediaRecorder(destination.stream,{mimeType:"audio/webm;codecs=opus",audioBitsPerSecond:160000});
   const data=[];
   const entry={recorder,start:Date.now(),data,ctx};
   ctx.addEventListener('statechange',()=>{if(ctx.state==='closed'){entry.last=Date.now();entry.length=ctx.currentTime}});
   
   taps.set(ctx,entry);
   window.tracks.push(entry);
   recorder.ondataavailable=(e)=>{if(e.data.size) data.push(e.data)};
   entry.done=new Promise(resolve=>recorder.onstop=resolve);
   recorder.start(500);
   return result;
  };
  const originalStart=AudioBufferSourceNode.prototype.start;
  window.sourceLog=[];
  AudioBufferSourceNode.prototype.start=function(...params){
    sourceLog.push([Date.now(),this.context.currentTime,this.buffer.duration,params]);return originalStart.apply(this,params)
  };
  window.stopAudio=async()=>{
   for(const t of tracks)if(t.recorder.state!=='inactive')t.recorder.stop();
   return Promise.all(tracks.map(async t=>{
    await t.done;
    return new Promise(resolve=>{let reader=new FileReader();
      reader.onloadend=()=>resolve([t.start,reader.result]);reader.readAsDataURL(new Blob(t.data,{type:'audio/webm'}))})
   }));
  }
}""")
p.on('response',lambda r:print('asr',r.status) if '/api/voice/' in r.url else None)
p.on('console',lambda m:print('warning',ascii(m.text[:135])) if m.type=='warning' and 'Guide' in m.text else None)
print('engines',p.evaluate('Array.from(document.querySelector("#engine").options,o=>o.value)'))
initial=get()
p.evaluate("""()=>{window.framesLog=[];function frame(t){const m=auroraMeasurement;if(m.tour.active)framesLog.push([t,m.tour.id,m.tour.t,m.selected.paint,m.spread,m.parts.windowL,m.drive.speed,m.selected.wheelDesign,m.selected.seatDesign,Object.values(m.parts),m.tour.scorePlaying,m.drive.lens.shutterDistance,m.drive.peak,m.drive.samples]);requestAnimationFrame(frame)}requestAnimationFrame(frame)}""")
p.evaluate('''()=>{document.querySelector('#startTour').addEventListener("click",()=>{
 window.startStamp=Date.now();window.visits=[];
 function observe(){const m=auroraMeasurement.tour;if(m.active){
 if(visits.at(-1)?.[0]!==m.id)visits.push([m.id,Date.now(),m.t]);requestAnimationFrame(observe)
 }else{window.endStamp=Date.now()}} requestAnimationFrame(observe);
},{capture:true})}''')
start=time.perf_counter();click('#startTour')
wait('!auroraMeasurement.tour.active',timeout=45000)
elapsed=time.perf_counter()-start
p.wait_for_timeout(330)
startStamp,endStamp,observed=p.evaluate('[startStamp,endStamp,visits]')
audio=p.evaluate('stopAudio()')
tracks=[]
for i,(t,data) in enumerate(audio):
 print('Audio',i,t/1000-startStamp/1000,len(data))
 (d/f'{label}-{i}.webm').write_bytes(base64.b64decode(data.split(',')[1]))
 tracks.append(t/1000-startStamp/1000)
print('Source nodes',p.evaluate('sourceLog.map(t=>[(t[0]-startStamp)/1000,...t.slice(1)])'))
print('Contexts',p.evaluate('tracks.map(t=>[(t.start-startStamp)/1000,(t.last-startStamp)/1000,t.length])'))
(d/f'{label}-record.json').write_text(json.dumps(dict(tracks=tracks,start=startStamp,end=endStamp,sounds=p.evaluate('sourceLog'),visits=observed,frames=[])))
assert len(tracks)==1 and p.evaluate('micRequests')==0
nodes=p.evaluate("sourceLog")
assert len([r for r in nodes if 1.19<r[2]<1.2])==1
assert len([r for r in nodes if r[2]<8])>=7
print('one mixed context, actual clip and engine sources')
print('Mic not requested. Actual audio playback',round((endStamp-startStamp)/1000,3))

log=p.evaluate('framesLog');(d/f'{label}.json').write_text(json.dumps(log))
ids=list(dict.fromkeys(x[1] for x in log))
print('elapsed',elapsed,'frames',len(log),'shots',len(ids),'total',get()['tour']['total'])
print('chapters',ids,'longest frames',[(round(a,2),k,round(t,2)) for a,k,t in sorted([(j[0]-i[0],i[1],i[2]) for i,j in zip(log,log[1:])],reverse=True)[:6]])
print('parts',list(map(max,zip(*(x[9] for x in log)))),'selections',[(id,sorted(set(x[n] for x in log if x[1]==id))) for id,n in (('color',3),('wheel',7),('interior',8))])
print('maxSpeed',round(3.6*max(x[6] for x in log),2),'shutter',max(x[11] for x in log),'sound',sum(x[10] for x in log))
print('engine peak',max(x[12] for x in log),'sources',max(x[13] for x in log))
assert max(x[12] for x in log)>.002 and max(x[13] for x in log)==6
for k in ('selected','parts','spread','view'):assert initial[k]==get()[k],k
assert endStamp-startStamp<30000 and len(ids)==13 and max(x[4] for x in log)==1 and min(map(max,zip(*(x[9] for x in log))))==1
for id,n,k in (('color',3,4),('wheel',7,4),('interior',8,3)):assert len(set(x[n] for x in log if x[1]==id))==k
assert sum(x[10] for x in log)>len(log)*.65
assert max(x[11] for x in log)>.3 if not 'reduce' in flags else max(x[11] for x in log)==0
print('clock and playback PASS')
