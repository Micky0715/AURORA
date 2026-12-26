"""Actual actuator strokes, including reversal. No clock or pose overrides."""
ev=p.evaluate
ev("""()=>{
 const {vehicle,car,occluders,partAction}=lab;
 const parts=occluders.filter(o=>!o.userData.proxy);
 car.updateWorldMatrix(true,true);
 const base=parts.map(x=>x.matrixWorld.clone());
 const fixed=parts.map(x=>!/^door|^window/.test(x.name));
 const audit=window.strokeAudit={nodeNames:parts.map(o=>o.name),staticNames:parts.filter((o,i)=>fixed[i]).map(o=>o.name),
   open:0,closed:0,frames:0,maxStaticDelta:0,maxRestDelta:0,strokes:[],errors:[]};
 let watch=true;
 function sample(rest){
   car.updateWorldMatrix(true,true);
   let moving=0;
   parts.forEach((o,i)=>{
     const a=base[i].elements,b=o.matrixWorld.elements;
     let d=0;
     for(let k=0;k<16;k++)d=Math.max(d,Math.abs(a[k]-b[k]));
     if(fixed[i])audit.maxStaticDelta=Math.max(audit.maxStaticDelta,d);
     if(rest)audit.maxRestDelta=Math.max(audit.maxRestDelta,d);
     if(d>1e-8)moving++;
   });
   return moving;
 }
 function frame(){if(watch){audit.frames++;sample(false);requestAnimationFrame(frame)}}
 const tick=()=>new Promise(r=>requestAnimationFrame(r));
 frame();
 window.sweepParts=async v=>{
  const replies=await Promise.all(Object.entries(v).map(([k,x])=>vehicle.execute(partAction(k,x),{source:'ui'})));
  await tick();
  return replies;
 };
 window.cycle=async i=>{
   const start=performance.now(),frame0=audit.frames;
   const left=i/20,right=(21-i)/20;
   const a=await sweepParts({doorL:1,doorR:1,windowL:left,windowR:right});
   const full=performance.now(),pose={...lab.positions},moved=sample(false);
   if(pose.doorL===1&&pose.doorR===1&&pose.windowL===left&&pose.windowR===right)audit.open++;
   const b=await sweepParts({doorL:0,doorR:0,windowL:0,windowR:0});
   if(!sample(true))audit.closed++;
   const dt=Math.round(performance.now()-start);
   if(!a.concat(b).every(r=>r.ok))audit.errors.push([i,a,b]);
   audit.strokes.push({i,left,right,ms:dt,frames:audit.frames-frame0,moved,openingMs:Math.round(full-start)});
   return audit.strokes.at(-1);
 };
 window.reverseParts=async()=>{
   const first=sweepParts({doorL:1,doorR:1,windowL:1,windowR:1});
   while(lab.positions.doorR<.335)await tick();
   audit.reverseAt={...lab.positions};
   await sweepParts({doorL:0,doorR:0,windowL:0,windowR:0});await first;
   audit.residual=sample(true);watch=false;
 };
}""")
for step in range(1,21):
    s=ev('i=>cycle(i)',step)
    if step%5==0:print('stroke',s,flush=True)
    assert s['frames']>3 and s['ms']>1500
ev('reverseParts()')
info=ev('strokeAudit')
(d/'strokes.json').write_text(json.dumps(info,ensure_ascii=False,indent=1),'utf8')
assert info['open']==20 and info['closed']==20 and not info['errors'] and info['residual']==0,info
assert info['maxStaticDelta']<1e-7 and info['maxRestDelta']<1e-7
assert 0<info['reverseAt']['doorR']<1
assert len(info['nodeNames'])>=76 and len(info['staticNames'])>=41
def parts(**values):
    response=ev('v=>sweepParts(v)',values)
    assert all(r['ok'] for r in response),response
def shot(name):
    p.screenshot(path=str(d/(name+'.jpg')),type='jpeg',quality=95)
    info[name]=get()['parts']
# Check the separate tail control and both redundant headlight + tail commands.
parts(tail=1)
assert get()['parts']['tail']==1
parts(tail=0)
parts(doorL=1,doorR=1,windowL=.5,windowR=.7,front=1,engine=1,lights=1,day=1,tail=1)
assert get()['parts']['tail']==1
parts(signalL=1)
shot('open-all')
parts(signalL=0)
parts(signalR=1)
ev('lab.shot("rear",false)')
p.wait_for_timeout(340)
shot('rear-all')
parts(signalR=0,doorL=0,doorR=0,windowL=0,windowR=0,front=0,engine=0,day=0,lights=0,tail=0)
ev('lab.shot("front",false)');ready()
shot('restored')
info['residualAfterCovers']=ev("""()=>{
 const a=lab.positions;return Object.values(a).some(x=>Math.abs(x)>1e-7)
}""")
assert not info['residualAfterCovers']
print('static',len(info['staticNames']),info['maxStaticDelta'],'closed',info['maxRestDelta'],'frames',info['frames'])
(d/'strokes.json').write_text(json.dumps(info,ensure_ascii=False,indent=1),'utf8')
