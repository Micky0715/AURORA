// Real stock and Silk indices. Read just the original mesh attributes so
// this test also runs without ImageBitmap, a DOM, or a WebGL context.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import * as T from 'three';
import {PartRegistry} from '../part-registry.ts';
import {pins} from '../component-map.ts';
import {explosion} from '../explode.ts';
import {paneTravel} from '../glass.ts';
const body=new T.Group(),registry=new PartRegistry(body);
const files=[];
function read(name){
 const b=readFileSync('public/assets/'+name+'.glb'),len=b.readUInt32LE(12);
 const g=JSON.parse(b.subarray(20,20+len));
 const info={name,nodes:g.nodes.length,meshes:g.meshes.length,materials:g.materials?.length||0,
             skins:g.skins?.length||0,clips:g.animations?.length||0};
 assert.ok(!info.skins&&!info.clips);
 const get=i=>{
  const a=g.accessors[i],v=g.bufferViews[a.bufferView];
  assert.ok(!v.byteStride&&!a.sparse);
  const size=a.type==='SCALAR'?1:3,ctor={5123:Uint16Array,5125:Uint32Array,5126:Float32Array}[a.componentType];
  return new T.BufferAttribute(new ctor(b.buffer,b.byteOffset+28+len+(v.byteOffset||0)+(a.byteOffset||0),a.count*size).slice(),size);
 };
 files.push(info);
 return Object.fromEntries(g.nodes.map(n=>{
  assert.ok(!n.children?.length&&!n.rotation&&!n.matrix&&!n.translation&&!n.scale);
  const p=g.meshes[n.mesh].primitives[0],geo=new T.BufferGeometry();
  geo.setAttribute('position',get(p.attributes.POSITION));
  geo.setIndex(get(p.indices));
  if('NORMAL'in p.attributes)geo.setAttribute('normal',get(p.attributes.NORMAL));
  else geo.computeVertexNormals();
  return [n.name.replace(/^Silk/,''),geo];
 }));
}
const stock=read('Berlinetta'),silk=read('Silk');
let faceCount=0;
for(const [name,src] of Object.entries(stock)){
 const mesh=new T.Mesh(silk[name]||src);
 faceCount+=mesh.geometry.index.count/3;
 mesh.name=name;mesh.userData.part=name.split('_')[0];body.add(mesh);registry.bind(mesh);
}
const meshes=registry.meshes;
assert.equal(meshes.reduce((n,m)=>n+m.geometry.index.count/3,0),faceCount);
const rig=explosion(body,meshes),rest={doorL:0,doorR:0,front:0,engine:0,windowR:0,windowL:0};
const pose=(values={},spread=0)=>{registry.apply({...rest,...values},spread);body.updateMatrixWorld(true);};
pose();
const before=new Map(meshes.map(m=>[m,{mt:m.matrixWorld.clone(),pos:m.geometry.attributes.position.array.slice()}]));
const record=[];
let anchorError=0;
for(const id of Object.keys(rest)){
 const side=id.at(-1);
 for(const amount of [.1,.51,1,.572,.138,0]){
  pose({[id]:amount});
  let moved=0;
  for(const o of meshes){
   const d=o.userData,belongs=d.owner===id||id==='door'+side&&d.owner==='window'+side;
   assert.equal(!o.matrixWorld.equals(before.get(o).mt),!!(belongs&&amount),o.name);
   if(belongs)moved++;
   if(d.bridge&&d.anchor===id){
    const p=o.geometry.attributes.position.array,b=before.get(o).pos;
    if(!amount)assert.deepEqual(p,b);
    else assert.ok(p.some((n,i)=>n!==b[i]),'stationary joint '+o.name);
   }
  }
  if(id.startsWith('door')){
   const axis=registry.axes.get(id);
   for(const pin of pins[id]){
    const p=new T.Vector3().fromArray(pin),q=p.clone().sub(axis.pivot).applyMatrix4(axis.root.matrixWorld);
    anchorError=Math.max(anchorError,p.distanceTo(q));
   }
  }
  if(amount===1)record.push({id,moved});
 }
}
assert.ok(anchorError<1e-10);
for(let i=0;i<80;i++){
 pose({doorL:1,doorR:.2,windowL:.3,windowR:.7,front:.79,engine:1});
 pose({doorR:1,doorL:.7,windowL:1,windowR:1,engine:.83});
 pose();
 if(i%8===0){
  for(const d of [.1,.85,1,.44,0]){
   pose({doorR:.5,windowL:.9},d);rig.apply(d);
   if(d)assert.equal(registry.axes.get('doorR').amount,0);
  }
 }
 pose();
}
for(const o of meshes){
 assert.deepEqual(o.geometry.attributes.position.array,before.get(o).pos,o.name);
 assert.ok(o.matrixWorld.equals(before.get(o).mt));
}
// Both raised lettering patches live in InteriorA. Sample each relative to
// every vertex of its own carbon blade, including nontrivial steering.
function verifyLegends(){
 const find=name=>meshes.find(m=>m.name===name);
 const carbon=find('fixed_2_7'),print=find('fixed_16_37');
 const points=m=>m.geometry.attributes.position.array;
 const ref=m=>before.get(m).pos;
 const at=(p,i)=>new T.Vector3().fromArray(p,3*i);
 const sides=[{side:1,id:'down',first:17349,count:5},{side:-1,id:'up',first:17515,count:4}];
 const info={pairs:0,poses:0,fixedError:0,strokeError:0,spreadError:0};
 const surface=carbon.geometry.attributes.bladeSide.array;
 const relation=[];
 for(const {side,first,count} of sides){
  const vertices=Array.from(surface.keys()).filter(k=>surface[k]===side);
  assert.equal(vertices.length,side>0?122:123);
  for(let j=first;j<first+count;j++)for(const i of vertices){
   relation.push([side,i,j,at(ref(carbon),i).distanceTo(at(ref(print),j))]);
  }
 }
 const a=new T.Vector3(),b=new T.Vector3();
 function measure(field,motion=0){
  const p=points(carbon),q=points(print);
  for(const [side,i,j,d] of relation){
   a.fromArray(p,3*i);b.fromArray(q,3*j);
   info[field]=Math.max(info[field],Math.abs(a.distanceTo(b)-d));
   if(field!=='spreadError'&&side!==motion){
    info.fixedError=Math.max(info.fixedError,a.distanceTo(at(ref(carbon),i)),b.distanceTo(at(ref(print),j)));
   }
   info.pairs++;
  }
  info.poses++;
 }
 for(const turn of [-.42,-.28,-.07,0,.091,.29,.42]){
  rig.steer(turn);
  for(const side of [1,-1])for(const p of [0,.15,.62,1,.7,.1,0]){
   rig.controls(side,p,0);
   measure('strokeError',p?side:0);
  }
 }
 for(const amount of [.19,.52,.83,1,.61,0]){
  rig.apply(amount);
  measure('spreadError');
 }
 console.log('Paddle lettering',info);
 assert(info.strokeError<2e-7&&info.spreadError<2e-7&&info.fixedError<1e-8,'Decal detached from column-mounted blade');
 return info;
}
const letters=verifyLegends();
const summary={files,...registry.inspect(),faceCount,anchorError,record,cycles:80,letters};
assert.ok(!summary.loose&&!summary.drift&&summary.joints===4);
assert.equal(paneTravel.windowL.value,0);
console.log(summary);
if(process.argv.includes('--write'))writeFileSync('docs/v3/hinges.json',JSON.stringify(summary,null,2));
