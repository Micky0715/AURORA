ev=p.evaluate
ev('''()=>{
 const {car,occluders,parts}=lab;
 lab.force=async (v)=>{
  await Promise.all(Object.entries(v).map(([k,x])=>lab.vehicle.execute(lab.partAction(k,x),{snap:true,source:'ui'})));
  lab.updateParts();lab.dirty();car.updateWorldMatrix(true,true)
 };
 lab.aim=(x,y,z,a,b,c,f=29)=>{
   lab.shot('side',false);lab.controls.target.set(a,b,c);lab.camera.position.set(x,y,z);
   lab.camera.fov=f;lab.camera.updateProjectionMatrix();lab.controls.update();lab.dirty();
 };
 lab.snapWorld=()=>{car.updateWorldMatrix(true,true);
 return Object.fromEntries(occluders.filter(o=>!o.userData.proxy).map(o=>[o.name,o.matrixWorld.elements.slice()]))}
 lab.base=lab.snapWorld();
}''')
def force(**v):ev('v=>lab.force(v)',v)
def aim(*v):ev('v=>lab.aim(...v)',list(v))
def shot(id,*v):
 if v:aim(*v)
 ready();snap(id,130)
def state(name):
 m=ev('''()=>{const {base}=lab;let sum=0, moved={},fixed={},maxDelta=0;
 for(const [name,mtx] of Object.entries(lab.snapWorld())){
 const d=Math.max(...mtx.map((v,i)=>Math.abs(v-base[name][i])));sum++;
 if(d>1e-9)moved[name]=d;
 if(!/^(door|window)/.test(name)){fixed[name]=d;maxDelta=Math.max(d,maxDelta)}
 }
 return {sum,moved,fixed,maxDelta,positions:{...lab.positions}}}''')
 log[name]=m;print(name,m['sum'],len(m['moved']),m['maxDelta'])
 if 'v17' not in flags:assert m['maxDelta']<1e-7
 return m
log={}
pose=[3.52,1.46,-1.12,.49,.64,-.02,29]
shot('before',*pose)
force(doorL=1);state('left')
shot('left',*pose)
shot('dash',2.52,1.17,-.578,.658,.562,.226,28)
shot('high',2.67,2.92,1.34,.775,.554,.301,34)
force(doorL=0,doorR=1);state('right')
shot('right',-3.52,1.46,-1.12,-.49,.64,-.02,29)
force(doorL=1);state('both')
shot('both',.24,2.78,6.83,.0,.46,.15,23)
force(windowL=.5,windowR=.5);state('half')
shot('half',*pose)
if 'v17' not in flags:
 force(doorL=0,doorR=0,windowL=0,windowR=0)
 for i in range(20):
  force(doorL=1,doorR=1,windowL=.5,windowR=.5);state('opened'+str(i))
  force(doorL=0,doorR=0,windowL=0,windowR=0);assert not state('closed'+str(i))['moved']
 ev('''()=>{lab.baseGeom=new Map(lab.occluders.map(m=>[m,m.geometry.attributes.position.array.slice()]));
 for(const x of [.2,.8,1,.31,0,1,0])lab.setSpread(x)}''')
 delta=ev('''()=>{let d=0;for(const [o,a] of lab.baseGeom){let b=o.geometry.attributes.position.array;for(let i=0;i<a.length;i++)d=Math.max(d,Math.abs(a[i]-b[i]))}return d}''')
 log['reassemblyGeom']=delta;print('geometryMax',delta);assert delta<1e-6
 force(doorL=1);state('afterReassembly');force(doorL=0)
 ev('()=>{lab.reverseA=lab.command("doorL",1)}');wait('lab.positions.doorL>.18')
 log['reverseAt']=ev('lab.positions.doorL');ev('lab.command("doorL",0)');assert not state('reverse')['moved']
 ev('lab.shot("inside",false)');ev('lab.command("doorL",1)');state('cockpit')
 ev('lab.command("doorL",0)');assert not state('cockpitClosed')['moved']
 shot('after',*pose)
(d/(label+'.json')).write_text(json.dumps(log,indent=1),'utf8')
