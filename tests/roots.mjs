import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {realign} from '../road.ts';
import {buildSurvey,blendAt,forestDraws,forestRange,thresholds} from '../forest.ts';

const glb=async n=>{
 const bytes=readFileSync('public/assets/'+n+'.glb');
 return (await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')).scene;
};
const bg=await glb('Bosco'),mid=await glb('Branch');
const m=n=>bg.getObjectByName(n);
const route=realign(m('Asphalt001'),m('Verge'),m('Litter'));
const {sites,pose,terrain,length}=route;
const {seeds,detailed}=route.alignForest(m('Sierra0').userData.silva);
const roots=buildSurvey(sites,seeds,detailed,[]);
const wood=mid.getObjectByName('StemVerge').geometry,twig=mid.getObjectByName('StemSlope').geometry;
const mirror=mid.getObjectByName('StemMirror').geometry;
// Canopy detail is validated by the live renderer. In Node, load only
// its actual bounding geometry and avoid invoking the image decoders.
const grove=readFileSync('public/assets/Grove.glb');
const chunk=grove.readUInt32LE(12),g=JSON.parse(grove.subarray(20,20+chunk));
const ix=g.meshes[g.nodes.find(o=>o.name==='Canopy').mesh].primitives[0].attributes.POSITION;
const a=g.accessors[ix],v=g.bufferViews[a.bufferView];
const leaf=new T.BufferGeometry();
leaf.setAttribute('position',new T.BufferAttribute(new Float32Array(grove.buffer,grove.byteOffset+chunk+28+(v.byteOffset||0)+(a.byteOffset||0),a.count*3),3));
const range=forestRange(),track=new T.Group();
const stands=forestDraws({track,survey:roots,range,wood,twig,mirror,leaf,sparse:leaf,echo:leaf,
 bark:new T.MeshLambertMaterial(),leaves:new T.MeshLambertMaterial()});
const core=roots.trees.filter(t=>t.detail);
const hashes=roots.trees.map(t=>t.matrix.clone());
assert.equal(new Set(roots.trees.map(t=>t.id)).size,roots.trees.length);
let maxGround=0,maxInstance=0,sampled=0;
const ref=new T.Raycaster(),ray=new T.Vector3(0,-1,0);
const loaded=[m('Verge'),m('Sierra0')];
bg.updateMatrixWorld(true);
for(const mesh of loaded)mesh.material.side=T.DoubleSide;
for(const [i,t] of roots.trees.entries()){
 const p=t.origin;
 assert.ok(p.y>-1.52);
 assert.ok(Math.abs(terrain.sample(p.x,p.z)-p.y)<.00005);
 if(i%97===0||t.primary&&i%6===0){
  ref.set(new T.Vector3(p.x,177,p.z),ray);
  const hit=ref.intersectObjects(loaded,false)[0];
  assert.ok(hit,t.id);maxGround=Math.max(maxGround,Math.abs(hit.point.y-p.y));sampled++;
 }
}
assert.ok(maxGround<.0001,'mask differs from GPU triangle geometry '+maxGround);
const test=new T.Matrix4();
let trial=0;
for(const [k,sector] of stands.sectors){
 const entries=roots.grid.get(k);
 assert.equal(entries.length,sector.list.length);
 for(let i=0;i<entries.length;i++){
  const t=sector.list[i];assert.equal(t.id,entries[i].id);
  assert.ok(t.bounds.containsPoint(t.origin));
  assert.equal(t.matrix,entries[i].matrix);
 }
}
const eye=new T.PerspectiveCamera(61,1.77,.046,1420),vp=new T.Matrix4(),clip=new T.Frustum();
const groundEye=new T.Vector3();
for(let s=0;s<length;s+=57){
 const current=pose(s);
 stands.update(current.p,4);
 track.rotation.y=-current.yaw;
 track.position.copy(current.p).applyQuaternion(track.quaternion).negate();
 track.updateMatrixWorld(true);
 for(const yaw of [0,1.21,-1.21,3.04]){
  eye.position.set(0,1.08,.02);eye.rotation.y=yaw;
  eye.updateMatrixWorld();
  clip.setFromProjectionMatrix(vp.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse));
  for(const [i,batch] of stands.batches.entries()){
   const [a,b]=batch.draws;
   assert.ok(a.frustumCulled&&b.frustumCulled);
   assert.equal(a.castShadow,i===3);
   assert.equal(a.layers.isEnabled(10),i===3);
   assert.equal(a.intersectsFrustum(clip),b.intersectsFrustum(clip));
   assert.equal(batch.count,a.count);assert.equal(a.count,b.count);
   const ids=new Set();
   for(let j=0;j<a.count;j++){
    const t=batch.slots[j];ids.add(t.id);a.getMatrixAt(j,test);
    for(let c=0;c<16;c++)maxInstance=Math.max(maxInstance,Math.abs(test.elements[c]-t.matrix.elements[c]));
    b.getMatrixAt(j,test);for(let c=0;c<16;c++)maxInstance=Math.max(maxInstance,Math.abs(test.elements[c]-t.matrix.elements[c]));
    trial++;
   }
   assert.equal(ids.size,a.count);
   // Every projected root and canopy centre must survive this camera.
   // The full conservative box test may also retain partial silhouettes.
   for(const t of batch.source){
    if(clip.containsPoint(groundEye.copy(t.origin).applyMatrix4(track.matrixWorld))||
     clip.containsPoint(t.bounds.getCenter(groundEye).applyMatrix4(track.matrixWorld)))assert.ok(ids.has(t.id));
   }
  }
 }
}
assert.ok(trial>10000);
assert.ok(maxInstance<.000035);
const speeds=[20,60,120],report=[];
for(const detail of [4,2,0]){
 const cap=thresholds(detail).at(-1);
 for(const speed of speeds){
  const stride=speed/3.6/30;
  let checked=0,peak=0,maxDelta=0,last,waves=0;
  const previous=new Map();
  for(const [start,end] of [[56,200],[338,524],[776,857],[1524,1739]]){
   last=undefined;previous.clear();
   for(let j=0;j<=(end-start)/stride;j++){
    const p=pose(start+j*stride).p;
    stands.update(p,detail);
    peak=Math.max(peak,stands.stats().count);
    const [high,mid,mirror]=stands.batches.map(b=>new Set(b.source.map(t=>t.id)));
    for(const s of stands.sectors.values()){
     if(!s.resident)continue;
     for(const t of roots.grid.get(s.id)){
      const d=Math.hypot(p.x-t.origin.x,p.z-t.origin.z),f=blendAt(d,detail);
      if(d<cap)assert.ok(mirror.has(t.id));
      if(f[1]>0)assert.ok(mid.has(t.id));
      if(f[0]>0)assert.ok(high.has(t.id));
      assert.ok(Math.abs(f[0]+f[1]+f[2]-1)<1e-8);
      const old=previous.get(t.id);
      if(last&&old)maxDelta=Math.max(maxDelta,Math.abs(f[0]-old[0]),Math.abs(f[2]-old[2]));
      previous.set(t.id,f);checked++;
      if(f[2]>0&&f[2]<1)waves++;
     }
    }
    last=p;
   }
  }
  assert.ok(peak>40&&waves>0&&maxDelta<.25);
  report.push({detail,speed,checked,peak,maxDelta});
 }
}
for(let s=0;s<length;s+=3.75){
 const p=route.pose(s).p;
 stands.update(p,4);
 for(const t of core){
  if((t.origin.x-p.x)**2+(t.origin.z-p.z)**2<thresholds(4)[3]**2)assert.ok(stands.sectors.get(t.chunk).resident);
 }
}
assert.ok(hashes.every((m,i)=>m.equals(roots.trees[i].matrix)));
const result={trees:roots.trees.length,near:core.length,sampled,maxGround,maxInstance,submitted:trial,route:length,report};
console.log(JSON.stringify(result));
if(process.argv.includes('--write'))writeFileSync('docs/v3/roots.json',JSON.stringify(result,null,2));
