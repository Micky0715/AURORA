ev=p.evaluate
click('#goDrive');wait('lab.drive.active&&lab.drive.course&&lab.vehicle.ready&&auroraMeasurement.drive.sky===1',timeout=105000)
p.wait_for_timeout(440)
ev("""()=>{
 const {T,drive,camera}=lab,{stands,track,pose}=drive.course,sim=drive.sim;
 const step=sim.step.bind(sim);
 let governed=0;
 // The test harness fixes only the longitudinal speed so each camera
 // traverses the same metres. Steering, reflection, culling and visual
 // updates are the real live renderer. Not a motor benchmark.
 sim.step=function(dt,...rest){const d=step(dt,...rest);if(!governed)return d;sim.speed=governed;return dt*governed};
 const trees=stands.survey.trees.filter(t=>t.detail);
 const mat=new T.Matrix4();
 const refs=trees.map(t=>[t,t.matrix.clone()]);
 window.segment=([kmh,s,angle,delta])=>{
  governed=kmh/3.6;drive.place(s,governed,kmh===20?1:kmh===60?3:5);
  drive.pilot(.186,0,0,angle);
  const eyes=stands.range.observer.value,poses=stands.sectors;
  const clip=new T.Frustum(),vp=new T.Matrix4(),pt=new T.Vector3(),visible=new Set(),head=new T.Vector3();
  const m=pose(s+delta*.67,angle>0?11:angle<0?-10:-7).p;
  const nearest=trees.slice().sort((a,b)=>a.origin.distanceToSquared(m)-b.origin.distanceToSquared(m))[0];
  const record={tree:nearest.id,chunk:nearest.chunk,world:nearest.origin.toArray(),scale:nearest.scale.toArray(),terrain:nearest.terrain,kmh,s,angle,delta,
    passes:[0,0,0,0],expected:0,missing:0,min:999,max:0,error:0,bad:0,maxT:0,frames:0,checked:0,start:drive.stats().mirrors,trace:[],elapsed:0};
  let last=0;
  const take=ts=>{
    if(last){record.maxT=Math.max(record.maxT,ts-last);record.elapsed+=ts-last;} last=ts;
    const actual=drive.distance;
    const stop=actual>=s+delta;
    const maxDistance=stands.range.limits.value.w;
    const r=poses.get(nearest.chunk);
    const dist=Math.hypot(eyes.x-nearest.origin.x,eyes.y-nearest.origin.z);
    const yaw=drive.stats().lookX;
    const snap=to=>Number(to.toFixed(3));
    const speed=sim.speed*3.6;record.min=Math.min(speed,record.min);record.max=Math.max(speed,record.max);
    if(actual<s-.1||actual>s+delta+100){window.done3='distance mismatch';return;}
    if(record.frames%10===0||stop)record.trace.push([snap(actual),snap(dist),snap(nearest.origin.y),snap(nearest.scale.y),r.resident,snap(yaw),snap(speed)]);
    record.frames++;
    for(const sector of poses.values()){
     const metric=Math.hypot(eyes.x-sector.center.x,eyes.y-sector.center.z)-sector.radius;
     if(metric<=maxDistance&&!sector.resident)record.bad++;
    }
    // Read the actual compact GPU upload list. Compare positions against
    // independent canonical records and compute a lower bound on visibility.
    clip.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for(const [i,pass] of stands.batches.entries()){
     const [layer,foliage]=pass.draws;
     visible.clear();
     if(layer.count!==foliage.count||layer.count!==pass.count)record.bad++;
     for(let index=0;index<layer.count;index++){
      layer.getMatrixAt(index,mat);
      const tree=pass.slots[index];
      if(visible.has(tree.id))record.bad++;
      visible.add(tree.id);
      const src=tree.matrix.elements;
      for(let j=0;j<16;j++)record.error=Math.max(record.error,Math.abs(mat.elements[j]-src[j]));
      record.checked++;record.passes[i]++;
     }
     if(i<2&&record.frames>2&&record.frames%4===0){
      for(const tree of pass.source){
       if(clip.containsPoint(pt.copy(tree.origin).applyMatrix4(track.matrixWorld))||
          clip.containsPoint(tree.bounds.getCenter(head).applyMatrix4(track.matrixWorld))){
        record.expected++;
        if(!visible.has(tree.id))record.missing++;
       }
      }
     }
    }
    if(stop){
     record.end=drive.stats().mirrors;
     if(refs.some(([t,m])=>!t.matrix.equals(m)))record.bad++;
     window.done3=record;drive.pause(true);
     return;
    }
    requestAnimationFrame(take);
  };
  window.done3=null;requestAnimationFrame(take);
 };
}""")
out=[]
for kmh in (20,60,120):
 for i,(s,angle,ds) in enumerate(((78,1.24,33),(139,-1.17,36),(381,0,100),(476,0,48))):
  ev('args=>segment(args)',[kmh,s,angle,ds])
  wait('!!window.done3',timeout=50000)
  row=ev('window.done3');assert type(row)==dict,row
  out.append(row)
  p.screenshot(type='jpeg',quality=94,path=str(d/(label+'-'+str(kmh)+'-'+str(i)+'.jpg')))
  print(kmh,i,row['tree'],row['frames'],round(row['frames']*1000/max(1,row['elapsed'])),row['bad'],row['error'],row['missing'],row['expected'],[b-a for a,b in zip(row['start'],row['end'])])
  assert row['bad']==0 and row['missing']==0 and row['expected']>0 and row['error']<.00004 and row['frames']>12 and abs(row['min']-kmh)<.01 and abs(row['max']-kmh)<.01
  (d/(label+'-tracking.json')).write_text(json.dumps(out,ensure_ascii=False),'utf8')
  assert sum(row['end'])>sum(row['start']), 'mirror inactive'
