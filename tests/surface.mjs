import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {realign,noPlants} from '../road.ts';
import {bay,zone,grade,tunnel} from '../road-layout.ts';

const bytes=readFileSync('public/assets/Bosco.glb');
const {scene}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
const surface=scene.getObjectByName('Asphalt001'),verge=scene.getObjectByName('Verge');
const course=realign(surface,verge,scene.getObjectByName('Litter'));
const {pose,sites,length}=course;
const {seeds,nearSites}=course.alignForest(scene.getObjectByName('Sierra0').userData.silva);
function clearance(arr,k){
 let margin=1e4,trees=0;
 const loc=[];
 for(let s=0;s<length;s+=1)loc.push(pose(s).p);
 for(let j=0;j<arr.length;j+=k){
  if(k===7&&arr[j+3]!==0)continue;
  const x=arr[j],z=arr[j+2];
  if(Math.hypot(x,z)>309)continue;
  let best=1e6,when=0;
  for(let l=0;l<loc.length;l++){
   const d=(x-loc[l].x)**2+(z-loc[l].z)**2;
   if(d<best){best=d;when=l;}
  }
  const pos=pose(when);
  const sign=(x-pos.p.x)*Math.cos(pos.yaw)-(z-pos.p.z)*Math.sin(pos.yaw);
  const border=tunnel.start-1<=when&&when<=tunnel.end+1?6.12:4.3+(sign<0?4.3*bay(when):0);
  margin=Math.min(margin,Math.sqrt(best)-border);
  trees++;
 }
 return {trees,minimumCentreToAsphaltEdge:margin};
}
const survey={sites:clearance(sites,7),upper:clearance(seeds,6),near:clearance(nearSites,6)};
assert.ok(Object.values(survey).every(v=>v.minimumCentreToAsphaltEdge>1));
const report={length,survey};
let curvature=0,maxGrade=0,maxChord=0,maxJoin=0;
for(let s=0;s<length;s+=.25){
 const a=pose(s),b=pose(s+.25);
 curvature=Math.max(curvature,Math.abs(Math.sin(a.yaw-b.yaw))/.25);
 maxGrade=Math.max(maxGrade,Math.abs(grade(s)));
 maxChord=Math.max(maxChord,a.p.distanceTo(b.p));
 const where=zone(s);
 assert.ok(where.tunnel>=0&&where.tunnel<=1);
 if(where.depth>1)assert.equal(where.cover,1);
}
const v=surface.geometry.attributes.position;
for(let i=0;i<course.station.length;i++){
 const s=course.station[i];
 for(let j=0;j<3;j++){
  const k=3*i+j,d=4.3*(j-1)-(j===0?4.3*bay(s):0);
  const site=pose(s,d).p;
  maxJoin=Math.max(maxJoin,Math.hypot(site.x-v.getX(k),site.y-v.getY(k),site.z-v.getZ(k)));
 }
}
report.road={curvature,maxGrade,maxChord,maxJoin,startToEnd:pose(0).p.distanceTo(pose(length).p)};
console.log(report);
assert.ok(maxChord<.26&&maxGrade<.085&&maxJoin<.0001&&curvature<.035);
if(process.argv.includes('--write'))writeFileSync('docs/v2/clearance.json',JSON.stringify(report,null,1));
