from statistics import median
ev=p.evaluate
cdp=p.context.new_cdp_session(p)
result={'browser':b.version,'flags':sorted(flags),'adapter':adapter,'baselineGPU':baseline,'sections':{},'stats':{},'memory':{}}
def save():
 (d/(label+'.json')).write_text(json.dumps(result,ensure_ascii=False,indent=1),'utf8')
def nav():
 return ev("""()=>{let m=auroraMeasurement,res=performance.getEntriesByType('resource'),hits=res.filter(r=>r.transferSize===0&&r.decodedBodySize>0);return {quality:m.quality,canvas:m.pixels,ratio:m.pixelRatio,
marks:Object.fromEntries(performance.getEntriesByType('mark').filter(p=>['aurora-preview','aurora-controls','first'].includes(p.name)).map(p=>[p.name,Math.round(p.startTime)])),
cacheHits:hits.length,bytes:res.reduce((a,r)=>a+r.transferSize,0),requests:res.length,longTasks:_longTasks.slice()}}""")
def memory(t):
 ev("()=>{if(window.lab)lab.log.length=0;performance.clearResourceTimings()}")
 cdp.send('HeapProfiler.collectGarbage')
 p.wait_for_timeout(400)
 rec={'gpu':gpu(),'heap':cdp.send('Runtime.getHeapUsage'),'dom':cdp.send("Memory.getDOMCounters")}
 if 'audit' in flags:
  rec['stores']=ev('stores()')
  rec['timerQuery']=ev('!!lab.timer')
  rec['gl']=ev("()=>{let a=lab.renderer.info;return [a.memory.geometries,a.memory.textures,a.programs.length]}")
 result['memory'][t]=rec
 print('memory',t,rec['gpu'],round(rec['heap']['usedSize']/1e6,2),rec['dom'],rec.get('gl'))
 save()
def until(expr,t=32000):
 wait("()=>{let m=auroraMeasurement,d=m.drive;return "+expr+"}",timeout=t)
def seq(t):
 result[t]=nav()
 print(t,result[t]['quality'],result[t]['marks'],result[t]['cacheHits'],result[t]['bytes'])
 save()
seq('cold')
assert get()['quality']==preset
memory('first')
p.reload(timeout=120000)
ready()
seq('warm')
memory('warm')
press=p.keyboard.press
def collect(name,ms):
 data=ev("""async ms=>{
  const stats={},audit=!!window.lab;
  if(audit){lab.log.length=0;lab.probes.length=0;}
  window._longTasks.length=0;
  const elapsed=[],a=performance.now();let prev;
  await new Promise(resolve=>{
   function sample(t){
    if(prev!==undefined)elapsed.push(t-prev);
    prev=t;
    if(t-a>=ms)resolve();else requestAnimationFrame(sample);
   }
   requestAnimationFrame(sample)
  });
  const log=audit?lab.log.splice(0):[];
  const m=auroraMeasurement;
  const pct=(a,p)=>a.length?a.slice().sort((a,b)=>a-b)[Math.min(a.length-1,Math.floor((a.length-1)*p))]:null;
  const median=i=>pct(log.map(r=>r[i]),.5);
  return {frames:elapsed.length,ms:elapsed.reduce((a,b)=>a+b),fps:elapsed.length*1000/elapsed.reduce((a,b)=>a+b),
   p50:pct(elapsed,.5),p95:pct(elapsed,.95),p99:pct(elapsed,.99),max:Math.max(...elapsed),
   over33:elapsed.filter(v=>v>1000/30+.1).length,over50:elapsed.filter(v=>v>50).length,
   cpu:audit?[.5,.95,.99].map(q=>pct(lab.probes.map(r=>r[3]),q)):null,
   gpu:audit?[.5,.95,.99].map(q=>pct(lab.probes.map(r=>r[4]).filter(x=>x!=null),q)):null,
   gpuSamples:audit?lab.probes.filter(r=>r[4]!=null).length:0,
   calls:median(1),tris:median(2),geometries:median(3),textures:median(4),programs:median(5),drew:log.filter(v=>v[1]>0).length,
   work:_longTasks.slice(),pixels:m.pixels,lens:m.drive.lens,speed:m.drive.speed,mode:m.drive.external?'chase':m.drive.active?'seat':'gallery',
   timestamps:elapsed.map(v=>Math.round(1000*v)/1000)}
  }""",ms)
 print(name,data['frames'],*(round(data[f],2) for f in ('fps','p50','p95','p99','max')),data['calls'],data['tris'],data['drew'])
 result['sections'][name]=data
 save()
def enter():
 ev("""()=>{window.auditMark={a:performance.now()};document.querySelector('#goDrive').addEventListener('click',()=>{
   let m=auditMark;m.a=performance.now();function check(){
    if(!auroraMeasurement.drive.active)return requestAnimationFrame(check);
    m.b=performance.now();requestAnimationFrame(()=>{m.c=performance.now()});
   };requestAnimationFrame(check)},{once:true})}""")
 click('#goDrive')
 wait('!!window.auditMark.c',timeout=35000)
 span=ev('auditMark.c-auditMark.a')
 print('drive transition',span)
 return span
def leave():
 ev("""()=>{window.auditMark={a:performance.now()};window.addEventListener('keydown',e=>{
   let m=auditMark;m.a=performance.now();function check(){
    if(auroraMeasurement.drive.active)return requestAnimationFrame(check);
    if(!m.b)m.b=performance.now();
    if(auroraMeasurement.samples<8)return requestAnimationFrame(check);
    m.c=performance.now();
   };requestAnimationFrame(check)},{once:true,capture:true})}""")
 press('Escape')
 wait('!!window.auditMark.c',timeout=42000)
 a=ev('[auditMark.b-auditMark.a,auditMark.c-auditMark.a]')
 print('return',a)
 return a
press('r');until("m.orbiting")
p.wait_for_timeout(450)
collect('orbit',6300)
press('r');ready()
result['entryMs']=enter()
p.wait_for_timeout(3650)
memory('drive')
p.keyboard.down('w')
collect('throttle',6400)
assert get()['drive']['speed']>5
press('x');until('d.glance===1&&!d.external')
p.wait_for_timeout(450)
collect('left',5600)
p.keyboard.up('w')
press('x');until('d.glance===-1&&!d.external');press('x');until('!d.glance&&!d.external')
p.keyboard.down('s');until('d.speed===0');p.keyboard.up('s')
result['returnMs']=leave()
memory('return')
def rainy():
 # Same uncut passage as the final film, from daylight through the portal. No rAF substitution or frame capture.
 ev("""()=>{window.samples=[];window.edge=null;window.wetCuts={};let last=0,lastState='',idx=0,frame=0;
 const read=ts=>{
    const m=auroraMeasurement,t=m.tour,v=m.vehicle,d=m.drive;
    if(t.error){window.edge=t.error;return;}
    const base=window.wetCuts;
    if(t.running&&!t.preparing){
     if(!base.first){base.first=performance.now();base.firstTick=ts;}
     if(last){
       const f=window.lab?.log?.at(-1)||[];
       samples.push([t.now,ts-last,...f.slice(1),v.speed,d.travel,v.rpm,v.gear,d.climate.time,d.climate.rainIntensity,
        d.climate.rain,d.climate.wet,d.climate.tunnel,d.rain.position,d.rain.cycles,d.rain.hits,d.rain.erased,
        d.rain.count,m.audio.peak,d.finger.load,d.powertrain.blip,m.audio.zone.gain,d.external]);
     }
     const state=d.section;
     if(state!==lastState){base['section-'+idx++]=[state,t.now,d.travel];lastState=state;}
     last=ts;
    }
    if(base.first&&!t.running){base.finish=performance.now();base.finishTick=ts;window.edge='ok';return}
    requestAnimationFrame(read);
 };
 window._longTasks.splice(0);
 if(window.lab)lab.log.splice(0);
 if(window.lab)lab.probes.length=0;
 window.wetCuts.click=performance.now();requestAnimationFrame(read);
 }""")
 ev("()=>auroraDirector.start(false,'storm')")
 samples=[]
 for when in [88,93,96,101,106,109]:
  until('m.tour.now>'+str(when)+'||!!window.edge',18500)
  samples.append([get()['tour']['now'],gpu()])
 until('!!window.edge',20000)
 meta=ev('()=>({edge:window.edge,times:wetCuts,metrics:window.lab?.probes.slice(),data:samples,tasks:_longTasks,final:auroraMeasurement})')
 meta['gpu']=samples
 cut=meta['times']
 meta['clickToFirstMs']=round(cut['first']-cut['click'],2)
 data=meta.pop('data')
 result['rain']=meta
 meta['fields']=['t','dt']+(['calls','triangles','geometries','textures','programs'] if 'audit' in flags else [])+['speed','distance','rpm','gear','time','rainIntensity','rain','wet','tunnel','blade','cycles','hits','erased','count','peak','pull','blip','reflection','external']
 for item in data:assert len(item)==len(meta['fields'])
 col=meta['fields'].index
 def span(name,start,end):
  rows=[r for r in data if start<=r[0]<end]
  ms=sorted(r[1] for r in rows)
  def quant(n):return round(ms[int(n*(len(ms)-1))],3)
  rec=dict(frames=len(ms),ms=round(sum(ms),3),fps=round(len(ms)*1000/sum(ms),2),p50=quant(.5),p95=quant(.95),p99=quant(.99),max=quant(1),over33=sum(x>33.433 for x in ms),over50=sum(x>50 for x in ms))
  if 'audit' in flags:
   for stat in ['calls','triangles','geometries','textures','programs']:
    vals=[r[col(stat)] for r in rows];rec[stat]=median(vals);rec[stat+'Max']=max(vals)
  prof=[r for r in meta.get('metrics',[]) if start<=r[1]<end and r[2] not in ('gallery','manual')]
  if prof:
   for i,k in [(3,'cpuMs'),(4,'gpuMs')]:
    seq=sorted(r[i] for r in prof if r[i] is not None)
    rec[k]={'n':len(seq),'p50':median(seq),'p95':seq[int((len(seq)-1)*.95)]} if seq else None
  result['sections'][name]=rec
  print(name,rec['frames'],rec['fps'],rec['p95'],rec['p99'],rec['max'],rec.get('calls'),flush=True)
 span('rainAll',94.1,109.38);span('approach',94.1,96.9);span('shelter',97.25,106);span('exit',106.6,109.38);span('dusk',87.25,92.8)
 meta.pop('metrics',None)
 meta['frames']=[[round(x,5) if isinstance(x,float) else x for x in r] for r in data]
 save()
 assert meta['edge']=='ok' and meta['final']['vehicle']['speed']==0 and not meta['final']['tour']['error']
 assert not any(r[col('external')] for r in data)
 assert max(r[col('rain')] for r in data)>.7 and max(r[col('tunnel')] for r in data)>.99
 assert max(r[col('pull')] for r in data)>.95 and max(r[col('blip')] for r in data)>.2
 assert max(r[col('erased')] for r in data)>20 and len({r[col('hits')] for r in data if 98.1<r[0]<105.8})==1
 assert meta['final']['audio']['contexts']==1
 memory('rain')
 ready();memory('restored')
if 'rain' in flags:rainy()
if 'cycles' in flags:
 for i in range(1,5):
  press('Shift+t');until('m.tour.running&&m.tour.now>.3')
  for k in range(1,10):
   press('ArrowRight')
   until('m.tour.index==='+str(k)+'&&!m.tour.preparing')
  p.wait_for_timeout(170)
  press('Escape');until('!m.tour.running&&!d.active&&!document.fullscreenElement')
  ready();p.wait_for_timeout(780)
  assert not get()['vehicle']['pending'] and not get()['tour']['error']
  memory('cycle'+str(i))
  result['stats'][str(i)]=get()['audio']
  save()
if 'tiers' in flags:
 # Preserve the High report, including timing of startup, manual and repeated
 # transitions. Change only quality and take the continuous drive again.
 assert 'rain' in flags and preset=='high'
 for q in ['medium','low']:
  click('[data-menu=tools]')
  if not ev('document.querySelector("#mixSettings").open'):click('#mixSettings > summary')
  p.select_option('#mixSettings [data-quality]',q)
  click('#closeTools')
  until(f"m.quality==='{q}'&&m.samples===8")
  label='benchmark-'+q
  result={'browser':b.version,'flags':sorted((flags-{'high'})|{q}),'adapter':adapter,
          'baselineGPU':baseline,'sections':{},'stats':{},'memory':{},
          'note':'Same session. Quality selector changed in the showroom after testing High.'}
  memory('preset')
  rainy()
  assert result['rain']['final']['quality']==q
print("verified",get()['view'],len(errors))
