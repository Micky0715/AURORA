p.evaluate('''()=>{
 const {car,occluders,parts}=lab;
 car.updateWorldMatrix(true,true);
 let bodies=occluders.filter(o=>o.userData.owner==="body");
 const rest=bodies.map(o=>o.matrixWorld.elements.slice());
 let obs=window._audit={count:bodies.length,frames:0,movedFrames:0,openBoth:0,closedInSeat:false,maxDelta:0,doorUp:0,doorDown:0,error:[]};
 let prev=0;
 function check(){
  let {doorL,doorR}=lab.positions;
  if(lab.tour.running){
   if(doorL>prev)obs.doorUp++;if(doorL<prev)obs.doorDown++;
   if(doorL===0&&prev>0&&lab.tour.elapsed>49)obs.closedInSeat=true;
   prev=doorL;
   car.updateWorldMatrix(true,true);obs.frames++;
   if(doorL>0||doorR>0)obs.movedFrames++;
   if(doorL===1&&doorR===1)obs.openBoth++;
   bodies.forEach((b,i)=>b.matrixWorld.elements.forEach((v,k)=>{let d=Math.abs(v-rest[i][k]);if(d>obs.maxDelta)obs.maxDelta=d}));
  }
  requestAnimationFrame(check)
 }
 check()
}''')
click('#startTour')
for sec in [19.7,23.8,49.5,51,54]:
 wait('lab.tour.elapsed>='+str(sec)+' || !!lab.tour.stats().error',timeout=70000)
 print(sec,get()['tour']['chapter'],get()['tour']['error'])
 if get()['tour']['error']:break
 snap('t'+str(sec),5)
result=p.evaluate('window._audit')
print(result)
(d/(label+'.json')).write_text(json.dumps(result,indent=1),'utf8')
p.keyboard.press('Escape')
assert result['openBoth'] and result['movedFrames']>8 and result['maxDelta']<1e-7 and not errors
