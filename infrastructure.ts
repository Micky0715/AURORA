import * as T from 'three';
import {bridge,deckJoints,turnout,tunnel,bay,grade,zone,wrap,along} from './road-layout';
import {portalCollars,ventilation,fanStations} from './vault';
import type {PoseAt} from './road';
import {ease} from './powertrain';

type Rail=[number,number,number?];
type Post=[x:number,y:number,z:number,rx:number,ry:number,rz:number];
type Texture=(name:string,color?:boolean,repeat?:number)=>T.Texture;
const Vec=T.Vector3;
export const lampPitch=12;
export const highwayPitch=27;
const pier0=bridge.start+69,pier1=bridge.end-69;
const grey=(color:number,metalness=.06,roughness=.69)=>new T.MeshStandardMaterial({color,metalness,roughness,side:T.DoubleSide});

export function infrastructure(track:T.Group,pose:PoseAt,length:number,tex:Texture){
 const metal=grey(0x879198,.66,.33),iron=grey(0x354046,.66,.38);
 const asphalt=grey(0x585d63),concrete=grey(0xb4b6b6);
 const wall=tex('concrete_wall_007_Diffuse',true),wallN=tex('concrete_wall_007_nor_gl'),wallR=tex('concrete_wall_007_Rough');
 concrete.map=wall;concrete.normalMap=wallN;concrete.roughnessMap=wallR;
 concrete.normalScale.set(.53,.53);
 const cutStone=grey(0xaea399,.03,.91);
 cutStone.map=tex('rock_face_03_Diffuse',true);cutStone.normalMap=tex('rock_face_03_nor_gl');cutStone.roughnessMap=tex('rock_face_03_Rough');
 const arch=grey(0x939395,.095,.813);
 const offWhite=grey(0xb7b9bc,.17,.604);
 const amber=grey(0xe7a438,.1,.51);
 const red=grey(0x8c1b0d),rubber=grey(0x272625,.084,.77);
 const roadLamp=new T.MeshBasicMaterial({color:0xebe4d5});
 const boreLamp=new T.MeshBasicMaterial({color:new T.Color(4.36,3.91,3.51)});
 const reflectors=new T.MeshBasicMaterial({color:0xe5c99c});
 const egress=new T.MeshBasicMaterial({color:0x44bb83});
 const arr=new Map<T.Material,T.Matrix4[]>(),box=new T.BoxGeometry();
 const part=new T.Object3D();
 const count:{[key:string]:number}={};
 const strata:T.Mesh[]=[],outcrop:number[]=[];
 let state=77259;
 const grain=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
 function add<TM extends T.Mesh>(mesh:TM,name:string,shadow=true,reflected=false){
  mesh.name=name;mesh.layers.enable(7);if(reflected){mesh.layers.enable(6);mesh.layers.enable(8);}
  mesh.receiveShadow=mesh.castShadow=shadow;track.add(mesh);strata.push(mesh);
  count[name]=mesh instanceof T.InstancedMesh?mesh.count:mesh.geometry.attributes.position.count;
  return mesh;
 }
 function push(m:T.Material){
  part.updateMatrix();
  if(!arr.has(m))arr.set(m,[]);
  arr.get(m)!.push(part.matrix.clone());
 }
 function bar(m:T.Material,a:T.Vector3,b:T.Vector3,width:number,thickness=width){
  part.position.lerpVectors(a,b,.5);part.scale.set(width,thickness,a.distanceTo(b));
  part.lookAt(b);push(m);
 }
 function block(m:T.Material,s:number,x:number,h:number,w:number,y:number,z:number,roll=0){
  const q=pose(s,x,h);
  part.position.copy(q.p);part.scale.set(w,y,z);
  part.rotation.set(-Math.atan(grade(s)),q.yaw,roll,'YXZ');push(m);
 }
 function skin(name:string,m:T.Material,from:number,to:number,spacing:number,cross:(s:number)=>Rail[],shadow=true,reflect=false,tile=2.16){
  const positions=[],texcoords=[],idx=[],road=[];
  const steps=Math.ceil((to-from)/spacing);
  for(let i=0;i<=steps;i++){
   const s=from+(to-from)*i/steps;
   const row=cross(s);
   for(let j=0;j<row.length;j++){
    const [x,h,v=j]=row[j],w=pose(s,x,h).p;
    // Seed the far LOD on triangles of the shell itself. An earlier cut
    // exposed a completely bare skyline along the far bank of the lake.
    if(m===cutStone&&h>3.4&&s>tunnel.start+16&&s<tunnel.end-18&&grain()<(row.length>10?.126:.47)){
     const scale=.318+.43*grain()+.135*Math.sin(.114*s);
     outcrop.push(w.x,w.y,w.z,scale,grain()*6.28,.753*grain()+.103);
    }
    positions.push(w.x,w.y,w.z);texcoords.push(s/tile,v/tile);road.push(s,x,h);
    if(i&&j){const k=i*row.length+j,l=k-row.length;
      idx.push(l-1,k-1,k,l-1,k,l);
    }
   }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(texcoords,2));
  g.setAttribute('route',new T.Float32BufferAttribute(road,3));
  g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();
  add(new T.Mesh(g,m),name,shadow,reflect);
 }
 // A hollow deck with an underside, paired cantilever webs and a central
 // inspection joint. Girders stay visible in the reflected lake.
 skin('Viaduct',concrete,bridge.start-6,bridge.end+6,2.4,()=>[
  [-5.84,.066,0],[-5.84,-.31,.4],[-4.96,-.42,1.2],[-3.26,-1.03,3.04],[3.26,-1.03,9.6],
  [4.96,-.42,11.4],[5.84,-.31,12.2],[5.84,.066,12.6],[4.21,.066,14.25],[4.21,-.061,14.4],
  [-4.21,-.061,23.02],[-4.21,.066,23.15],[-5.84,.066,24.8]],true,true);
 for(let s=bridge.start+13;s<bridge.end;s+=35){
  for(const side of [1,-1])block(arch,s,side*2.52,-6.34,.93,11.1,2.3);
  block(arch,s,0,-1.05,8,.88,2.69);
 }
 for(const s of [pier0,pier1]){
  for(const sign of [1,-1]){
   const tip=pose(s,sign*3.81,18.38).p;
   bar(offWhite,pose(s,sign*5.35,-.76).p,tip,.63,.83);
   bar(concrete,pose(s,sign*4.62,8.36).p,pose(s,sign*3.23,10.38).p,.66,.78);
   for(let i=0;i<7;i++)for(const direction of [1,-1]){
    const start=pose(s+direction*(16+i*7.34),sign*5.55,.31).p;
    const end=pose(s,sign*(4.24-.058*i),13.09+.78*i).p;
    bar(iron,start,end,.059);
    bar(metal,start,start.clone().lerp(end,.046),.168);
   }
  }
  block(offWhite,s,0,10.17,7.06,.68,1.03);
  block(iron,s,0,10.19,6.94,.105,1.08);
 }
 // Galvanised steel W beams, standoffs, small reflectors and a bridge rail.
 for(const side of [-1,1]){
  const rail=(s:number)=>side*(4.68+(side===-1?4.3*bay(s):0));
  const spans=side===-1?[[113,282],[324,505],[508,786],[795,tunnel.start-6],[tunnel.end+6,1695]]:
   [[207,251],[301,418],[508,786],[790,876],[937,tunnel.start-5],[tunnel.end+5,1688]];
  for(const [a,b] of spans){
   const deck=a===508;
   skin('Ribbon '+side+' '+a,metal,a,b,1.85,s=>{
    const x=rail(s);
    return [[x,.453],[x-side*.071,.509],[x,.576],[x,.636],[x-side*.071,.714],[x,.775]];
   },true,deck);
   if(deck){
    skin('Handrail '+side,metal,a,b,2,s=>[[rail(s)-.018,.985],[rail(s)-.018,1.05],[rail(s)+.042,1.05],[rail(s)+.042,.985]],true,true);
    skin('Walkway '+side,concrete,a,b,2,s=>[[side*4.235,0],[side*4.235,.182],[side*5.81,.182],[side*5.81,0]]);
   }
   for(let s=a,i=0;s<=b;s+=deck?2.49:4.1,i++){
    const x=rail(s);
    block(iron,s,x+.048*side,.328,.085,deck?1.418:1.01,.179);
    if(i%3===0)block(reflectors,s,x-.09*side,.693,.039,.061,.127);
   }
  }
 }
 // Concrete catch drains on the uphill side only. Each grate sits on
 // the same banked cross section as the pavement and has a dark backing.
 for(const [a,b] of [[14,198],[268,431],[806,941],[967,1034],[1525,1643]]){
  skin('Spoon drain '+a,concrete,a,b,1.18,()=>[
    [4.018,.004,0],[4.129,.002,.11],[4.29,.017,.26],[4.384,.11,.4],[4.46,.126,.49],[4.56,-.138,.7]
  ],true,false,2.6);
  for(let s=a+7;s<=b-2;s+=19.4){
   block(rubber,s,4.162,.016,.275,.03,.61);
   for(let i=-4;i<=4;i++)block(iron,s+i*.061,4.155,.039,.268,.02,.021);
   for(const edge of [4.034,4.28])block(iron,s,edge,.044,.024,.03,.62);
  }
 }
 // Expansion joints and kerb scuppers. Keep the tyre surface flush.
 for(const s of deckJoints){
  block(rubber,s,0,.002,8.45,.008,.102);
  for(const d of [-.065,.065])block(iron,s+d,0,.004,8.45,.006,.023);
 }
 for(let s=526;s<776;s+=21)for(const side of [-1,1]){
  block(rubber,s,side*4.231,.045,.021,.081,.416);
  for(const ds of [-.125,0,.125])block(iron,s+ds,side*4.215,.043,.026,.085,.024);
 }
 // A single short mountain feeder. Cables are continuous catenary
 // approximations between real cross-arms, clear of the traffic lane.
 const feeder=[291,324,357,389,419];
 for(const [i,s] of feeder.entries()){
  const x=5.39,level=7.7+.2*Math.sin(s);
  bar(iron,pose(s,x,-1.46).p,pose(s,x,level+.29).p,.163);
  block(concrete,s,x,.205,.325,1.19,.325);
  block(metal,s,x,level,1.57,.081,.091);
  for(const dx of [-.615,0,.615]){
   block(iron,s,x+dx,level+.114,.053,.196,.053);
   for(const dy of [.139,.184])block(offWhite,s,x+dx,level+dy,.086,.032,.089);
   if(!i)continue;
   const prev=feeder[i-1];
   const a=pose(prev,x+dx,7.91+.2*Math.sin(prev)).p,b=pose(s,x+dx,level+.21).p;
   let last=a;
   for(let k=1;k<=13;k++){
    const u=k/13;
    const next=new T.Vector3().lerpVectors(a,b,u);
    next.y-=2.8*u*(1-u);
    bar(iron,last,next,.021);
    last=next;
   }
  }
 }
 // Lighting columns. Luminaires are visible geometry. Their illumination is
 // batched and evaluated at the road/cockpit, never hundreds of point lights.
 for(let i=0,s=507;s<1693;s+=highwayPitch,i++){
  if(s>tunnel.start-8&&s<tunnel.end+7)continue;
  const side=i%2?1:-1,base=side*(5.07+(side===-1?4.3*bay(s):0));
  const top=pose(s,base,7.85).p;
  bar(metal,pose(s,base,-.55).p,top,.096);
  bar(iron,pose(s,base,-.34).p,pose(s,base,1.28).p,.17);
  const end=pose(s,base-side*2.39,8.23).p;
  bar(metal,top,end,.086);
  block(iron,s,base-side*2.54,8.19,1.12,.118,.352);
  block(roadLamp,s,base-side*2.54,8.117,.93,.047,.316);
 }
 // The inner lining is a barrel vault on two plinths. Columns and split
 // normals at the wall/kerb junction prevent smooth-shading through corners.
 const {start:mouth,end:exit}=tunnel;
 const lining=concrete.clone();
 lining.color.set(0xbebdb2);
 skin('Bore',lining,mouth,exit,2.26,()=>{
  const row:Rail[]=[[-6.1,-.48,-.48],[-6.1,1.58,1.58]];
  for(let i=1;i<=32;i++){
   const a=i/32*Math.PI;
   row.push([-6.10*Math.cos(a),1.58+5.11*Math.sin(a),1.58+17.72*i/32]);
  }
  row.push([6.1,-.48,21.36]);return row;
 },false);
 for(const side of [-1,1]){
  skin('Service path '+side,concrete,mouth-.7,exit+.7,2,()=>[
   [4.192*side,-.28,0],[4.192*side,.184,.46],[4.5*side,.169,.766],[6.22*side,.17,2.5],[6.22*side,-.3,3]],false);
  skin('Rubber rail '+side,rubber,mouth,exit,2.1,()=>[[5.97*side,.766],[5.97*side,.93]],false);
  skin('Cable duct '+side,iron,mouth,exit,2.08,()=>[
   [side*3.61,5.66],[side*3.61,5.385],[side*3.05,5.385],[side*3.05,6.04]],false);
  for(const delta of [.049,.119]){
   skin('Conduit '+side+delta,metal,mouth,exit,2.18,()=>[[side*3.581,5.39+delta],[side*3.667,5.373+delta],[side*3.667,5.415+delta]],false);
  }
  // Recessed emergency cabinets, small marker plates and evacuation strips.
  for(let s=mouth+6;s<exit;s+=lampPitch){
   block(iron,s,side*4.318,.223,.152,.112,.234);
   block(reflectors,s,side*4.318,.239,.104,.058,.25);
   block(amber,s,side*5.84,1.072,.1,.18,.32);
   if((s-mouth-6)%60===24){
    block(iron,s,side*5.613,1.305,.11,2.1,1.236);
    block(red,s,side*5.507,1.304,.115,1.987,1.08);
    block(rubber,s,side*5.43,1.68,.084,.66,.768);
    block(egress,s,side*5.417,2.525,.254,.191,.722);
   }
  }
  for(let s=mouth+4;s<exit;s+=lampPitch){
   block(iron,s,side*2.28,6.215,.59,.291,3.71);
   block(boreLamp,s,side*2.28,6.037,.329,.088,3.54);
   for(const j of [-1.32,1.32])block(metal,s+j,side*2.785,6.07,1.6,.078,.077);
  }
 }
 // Overhead mechanical plant with two cradles per bank of jet fans.
 add(ventilation(pose),'Jet fans',false);
 for(const s of fanStations)for(const end of [-1,1]){
  block(iron,s+.96*end,0,5.196,2.84,.089,.155);
  for(const side of [-1,1]){
   block(metal,s+.96*end,1.346*side,5.98,.063,1.52,.114);
   block(iron,s+.96*end,.74*side,6.35,1.22,.084,.168);
  }
 }
 // Continuous limestone returns, reveals, drip mouldings and wing walls.
 add(portalCollars(pose,concrete),'Portal collars',true,true);
 for(const [s,sign] of [[mouth,-1],[exit,1]]){
  for(const side of [-1,1]){
   block(iron,s+sign*.38,side*6.76,.49,1.09,2.118,1.15);
   block(iron,s+sign*.862,side*6.79,.998,.742,2.069,.604);
   for(let i=0;i<5;i++){
    block(amber,s+sign*1.18,side*6.79,.203+i*.386,.582,.114,.062);
   }
   bar(concrete,pose(s,side*7.16,1.89).p,pose(s+sign*7.95,side*9.345,.67).p,1.4,4.72);
  }
  // Small vertical retroreflective wayfinding strips at both springers.
  for(const side of [-1,1])for(const i of [0,1,2]){
   const a=.158+i*.077;
   const w=(6.1+.733)*Math.cos(a),h=1.58+(5.11+.733)*Math.sin(a);
   block(iron,s+sign*.978,side*w,h,.47,.24,.093,side*a);
   block(reflectors,s+sign*1.033,side*w,h,.36,.083,.033,side*a);
  }
 }
 // Keep the profiled rock shell on the outside of the collar at all stations.
 skin('Promontory',cutStone,mouth+.282,exit-.282,1.36,s=>{
  const q=Math.min(exit-s,s-mouth),k=ease(.282,34,q),deep=ease(0,84,q);
  const row:Rail[]=[];
  for(let j=0;j<=36;j++){
   const a=Math.PI*j/36;
   const fissure=.68*Math.sin(5.66*a+.29*s)+.75*Math.sin(.127*s-12.21*a)
    +.53*Math.sin(.921*s+18.32*a)+.136*Math.cos(s*2.33+13.18*a);
   const size=k*(3.72+.93*Math.sin(.12*s)+1.67*fissure)+deep*(5.45+2.44*Math.sin(.054*s));
   const rise=k*(11+1.73*fissure+.78*Math.cos(.1*s))+deep*(16+7.1*Math.sin(.058*s)+5.11*Math.sin(.13*s+6*a));
   const w=6.92+size+4.82*k*(1-Math.sin(a));
   const x=Math.cos(a)*w*(1+.28*k*Math.cos(a))+.123*Math.sin(s*2.4);
   const h=(6.152+rise)*Math.sin(a)+1.58+.21*fissure;
   row.push([x,h,j*1.02]);
  }
  row.unshift([row[0][0]+2,-6,-4]);
  row.push([row[row.length-1][0]-2,-6,42]);
  return row;
 },true,true,5.42);
 // Lower flanks behind both portals. The shell above the bore casts sunlight
 // through real openings instead of putting a cap across the road.
 for(const side of [-1,1]){
  skin('Abutment '+side,cutStone,mouth-24,exit+29,1.41,s=>{
   const edge=Math.min(s-(mouth-24),exit+29-s);
   const f=ease(0,27,edge),v=ease(30,86,edge);
   const face=(h:number,d:number,a:number)=>h+f*(.428*Math.sin(d+a+s*.74)+.513*Math.sin(a*12+s*.29)+1.81*v*Math.sin(s*.52+d));
   return [[side*(6.41+3.5*v),-4,-3],[side*(7.5+1.17*v),face(-1.81+f*6,5,1),0],
    [side*(9.66+1.21*v),face(-2+f*9.2,9,2),4],
    [side*14.6,face(-3+f*(11.65+12.5*v),14,4),8],
    [side*20,face(-3+f*(9.1+8.3*v),18,5),17],
    [side*28,face(-4+f*5.82,23,6),28],[side*35,-6.3,38]];
  },true,true,4.53);
 }
 // Warm pale retroreflective chevrons, curve and pull-off signs.
 const marks=new T.MeshBasicMaterial({map:signAtlas(),side:T.DoubleSide});
 const pp:number[]=[],uv:number[]=[],index:number[]=[];
 function sign(s:number,x:number,h:number,w:number,y:number,slot:number,stand=true){
  if(stand)block(metal,s+.054,x,(h-y*.34)*.5,.058,h-y*.34,.058);
  const base=pp.length/3;
  for(let j=0;j<4;j++){
   const r=pose(s,x+(j%2?-.5:.5)*w,h+(j>=2?.5:-.5)*y);
   pp.push(...r.p.toArray());uv.push((slot+.015+(j%2)*.97)/13,j>=2?.986:.014);
  }
  index.push(base,base+1,base+2,base+1,base+3,base+2);
 }
 for(const [s,slot] of [[48,1],[218,0],[282,1],[382,0],[814,1],[911,1],[mouth-68,2],[exit+15,3],[1626,3]]){
  const warning=slot===2;
  sign(s,(warning?-4.83:-5.23)-(4.3*bay(s)),warning?1.998:1.72,warning?1.076:.89,warning?1.134:.91,slot);
 }
 for(const [s,k]of [[100,1],[320,1],[434,0],[960,1]]){
  for(let i=-2;i<=2;i++)sign(s+i*12,k?5.08:-5.14,1.18,.61,.74,k);
 }
 for(let s=mouth+32;s<exit;s+=72)sign(s,-5.77,1.38,.41,.565,4,false);
 for(let i=1;i<=8;i++){
   const s=i*200;
   if(s>mouth&&s<exit){sign(s,5.751,1.19,.41,.473,4+i,false);continue;}
   sign(s,-(s>=bridge.start&&s<=bridge.end?5.23:5.07)-4.3*bay(s),1.105,.44,.522,4+i);
 }
 const plates=new T.BufferGeometry();
 plates.setAttribute('position',new T.Float32BufferAttribute(pp,3));plates.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 plates.setIndex(index);add(new T.Mesh(plates,marks),'Route plates',false);
 // The verge at the lake is nearly level with the shoulder. Deeper posts
 // extend into the water side so no end support floats over a slope.
 let group=0;
 for(const [mat,matrices] of arr){
  const inst=new T.InstancedMesh(box,mat,matrices.length);
  matrices.forEach((q,i)=>inst.setMatrixAt(i,q));
  inst.computeBoundingSphere();
  add(inst,'Fittings '+group++,!(mat instanceof T.MeshBasicMaterial),mat!==rubber);
 }
 return {count,outcrop,cutStone,stone:cutStone.map,roadLamp,boreLamp,marks,reflectors,lining,concrete,metal,iron,arch,strata};
}

function signAtlas(){
 const source=document.createElement('canvas');source.width=13*256;source.height=256;
 const b=source.getContext('2d')!;
 for(let i=0;i<13;i++){
  b.save();b.translate(256*i,0);
  b.fillStyle='#e2e2d6';b.fillRect(0,0,256,256);
  b.fillStyle=i<2?'#17191d':i===4?'#176849':'#1a517c';
  b.fillRect(10,10,236,236);b.fillStyle='#f2efe0';
  if(i<2){
   if(!i){b.translate(256,0);b.scale(-1,1);}
   b.beginPath();b.moveTo(27,19);b.lineTo(117,19);b.lineTo(229,128);b.lineTo(117,237);b.lineTo(27,237);b.lineTo(135,128);b.closePath();b.fill();
  }else if(i===2){
   b.beginPath();b.arc(128,122,93,Math.PI,0);b.lineTo(221,215);b.lineTo(35,215);b.closePath();b.fill();
   b.fillStyle='#181c22';b.beginPath();b.arc(128,123,66,Math.PI,0);b.lineTo(194,215);b.lineTo(62,215);b.closePath();b.fill();
   b.fillStyle='#efede7';b.fillRect(124,153,8,23);b.fillRect(124,186,8,29);
  }else if(i===3){
   b.font='bold 211px Arial';b.textAlign='center';b.fillText('P',126,202);
  }else if(i>=5){
   const ds=200*(i-4);
   b.fillStyle='#2b4a46';b.fillRect(9,9,238,238);b.fillStyle='#eeeae0';
   b.font='bold 52px Arial';b.textAlign='center';b.fillText('km',128,73);
   b.font='bold 100px Arial';b.fillText((ds/1000).toFixed(1),128,185);
  }else{
   b.font='bold 111px Arial';b.textAlign='center';b.fillText('SOS',128,171);
  }
  b.restore();
 }
 const map=new T.CanvasTexture(source);map.colorSpace=T.SRGBColorSpace;map.anisotropy=6;
 return map;
}
