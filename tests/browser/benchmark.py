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
  if(audit)lab.log.length=0;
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
press('x');until('d.external')
p.wait_for_timeout(450)
collect('chase',5600)
p.keyboard.up('w')
press('x');until('d.scenic');press('x');until('!d.scenic&&!d.external')
p.keyboard.down('s');until('d.speed===0');p.keyboard.up('s')
result['returnMs']=leave()
memory('return')
if 'cycles' in flags:
 for i in range(1,5):
  press('Shift+t');until('m.tour.running&&m.tour.now>.3')
  for k in range(1,8):
   press('ArrowRight')
   until('m.tour.index==='+str(k)+'&&!m.tour.preparing')
  p.wait_for_timeout(170)
  press('Escape');until('!m.tour.running&&!d.active&&!document.fullscreenElement')
  ready();p.wait_for_timeout(780)
  assert not get()['vehicle']['pending'] and not get()['tour']['error']
  memory('cycle'+str(i))
  result['stats'][str(i)]=get()['audio']
  save()
print("verified",get()['view'],len(errors))
