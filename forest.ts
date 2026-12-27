import * as T from 'three';
import {instanceWindow} from './instance-window.ts';

export type Specimen={
 id:string;chunk:string;origin:T.Vector3;terrain:number;
 scale:T.Vector3;angle:number;type:number;colour:T.Color;
 matrix:T.Matrix4;detail:boolean;primary:boolean;
};
const V=T.Vector3;
const clamp=T.MathUtils.clamp;
const fract=(v:number)=>v-Math.floor(v);
const family=[0x43573a,0x6c773e,0x93844a,0xaf9247,0xae7c39,0x9b5837,0x863c31,0x58603e,0x4d6741];
export function buildSurvey(sites:number[],seeds:number[],detailed:Set<number>,outcrop:number[]){
 const trees:Specimen[]=[],grid=new Map<string,Specimen[]>();
 const rot=new T.Quaternion(),axis=new V(0,1,0);
 function tree(id:string,x:number,y:number,z:number,r:number,angle:number,t:number,detail:boolean,primary=false){
  const wave=fract(angle*.72+Math.sin(.27*x+.36*z)*.27);
  const kind=fract(t+.13*Math.cos(.166*z)+.085*Math.sin(.088*x));
  const type=kind<.37?2:kind>.71?1:0;
  const h=primary?r*(.94+t*.19):r*(2.23+.76*wave+.57*(type===2?1:0));
  const wide=primary?r*(1.048+.243*wave):r*(1.347+.74*fract(t*3.34)+.42*(type===1?1:0));
  const scale=new V(wide,h,wide*(.935+.13*wave));
  const origin=new V(x,y,z),matrix=new T.Matrix4().compose(origin,rot.setFromAxisAngle(axis,angle),scale);
  const chunk=Math.floor(x/21)+'/'+Math.floor(z/21);
  const pigment=fract(t*2.4+.29*Math.cos(.079*x+.051*z)+wave*.21);
  const colour=new T.Color(family[Math.floor(pigment*family.length)]);
  // Nearby trees share soil and exposure. Regional colour shifts
  // prevent both identical clones and a random confetti palette.
  const sum=.5+.25*Math.cos(.14*x-.097*z+Math.sin(.23*z))+.25*Math.sin(.165*z+.047*x+angle*.083);
  const region=new T.Color(0x3e5538).lerp(new T.Color(0xaa6d39),clamp(sum*1.29-.11,0,1));
  colour.lerp(region,primary?.24:.495).multiplyScalar((primary?1.23:.87)*(.78+wave*.53));
  const s={id,chunk,origin,terrain:y,scale,angle,type,colour,matrix,detail,primary};
  trees.push(s);
  if(detail){
   let a=grid.get(chunk);
   if(!a)grid.set(chunk,a=[]);
   a.push(s);
  }
 }
 for(let j=0;j<sites.length;j+=7){
  if(sites[j+3]===0)tree('B'+j/7,sites[j],sites[j+1],sites[j+2],sites[j+4],sites[j+5],sites[j+6],true,true);
 }
 for(let j=0;j<seeds.length;j+=6)tree('S'+j/6,seeds[j],seeds[j+1],seeds[j+2],seeds[j+3],seeds[j+4],seeds[j+5],detailed.has(j/6));
 for(let j=0;j<outcrop.length;j+=6)tree('R'+j/6,outcrop[j],outcrop[j+1],outcrop[j+2],outcrop[j+3],outcrop[j+4],outcrop[j+5],false);
 return {trees,grid};
}
export type Survey=ReturnType<typeof buildSurvey>;
export const thresholds=(detail:number)=>{
 // Full foliage, mid foliage, silhouette. 8 m of additional prefetch
 // outside the dither interval covers the fastest allowed integration step.
 const h=detail===4?1:detail===2?.76:.55;
 return [16*h,29*h,48*h+4,70*h+8] as const;
};
export const blendAt=(d:number,detail:number)=>{
 const [a,b,c,e]=thresholds(detail);
 const mid=T.MathUtils.smoothstep(d,a,b),far=T.MathUtils.smoothstep(d,c,e);
 return [1-mid,mid-far,far];
};
export function forestRange(){
 const observer={value:new T.Vector2()},limits={value:new T.Vector4()};
 return {observer,limits};
}
export type ForestRange=ReturnType<typeof forestRange>;
// Complementary thresholds in screen space. Silhouettes never shrink and
// stems do not translate during a transition. Every view uses the same eye
// in route coordinates (including the oblique lake and mirror projections).
export const dither=`float coverage(){
 return fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
}`;
export function transition<M extends T.Material>(source:M,range:ForestRange,layer:'high'|'mid'|'reflection'|'edge'){
 const m=source.clone(),prior=source.onBeforeCompile.bind(source);
 const label='stand3-'+source.customProgramCacheKey()+'-'+layer;
 m.customProgramCacheKey=()=>label;
 m.onBeforeCompile=(s,r)=>{
  prior(s,r);
  s.uniforms.driverAt=range.observer;s.uniforms.standLOD=range.limits;
  s.vertexShader='uniform vec2 driverAt;uniform vec4 standLOD; varying vec2 fadeBand;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    float separation=distance(instanceMatrix[3].xz,driverAt);
    fadeBand=vec2(smoothstep(standLOD.x,standLOD.y,separation),smoothstep(standLOD.z,standLOD.w,separation));
   `);
  if(layer==='mid')s.vertexShader=s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n if(fadeBand.x<=0.||fadeBand.y>=1.)gl_Position=vec4(2.,2.,2.,1.);');
  const rule=layer==='high'?'n<fadeBand.x':layer==='mid'?'n>=fadeBand.x||n<fadeBand.y':layer==='edge'?'n<fadeBand.x':'n<fadeBand.y';
  s.fragmentShader='varying vec2 fadeBand;\n'+dither+'\n'+s.fragmentShader.replace('void main() {','void main() {\n {float n=coverage();if('+rule+')discard;}\n');
 };
 return m;
}

// Rasterise a small ground-occlusion field from the same origins. Reused
// for the shoulder and its reflection without thousands of decal meshes.
export function rootShade(trees:Specimen[]){
 const side=2048,a=new Uint8Array(side*side),res=side/700;
 for(const s of trees){
  const x=(s.origin.x+350)*res,z=(s.origin.z+350)*res;
  if(x<0||z<0||x>=side||z>=side)continue;
  const r=clamp(s.scale.x*(s.detail?.81:1.36),.75,3.26)*res;
  for(let j=Math.floor(z-r);j<=Math.ceil(z+r);j++)for(let i=Math.floor(x-r);i<=Math.ceil(x+r);i++){
   if(i<0||i>=side||j<0||j>=side)continue;
   const dx=i+.5-x,dz=j+.5-z,inv=Math.max(0,1-(dx*dx+dz*dz)/(r*r));
   const k=j*side+i;
   a[k]=Math.max(a[k],Math.round(255*inv*inv*(.57+.43*inv)));
  }
 }
 const tex=new T.DataTexture(a,side,side,T.RedFormat);
 tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;tex.needsUpdate=true;
 return tex;
}

type TreeInputs={
 track:T.Group;survey:Survey;range:ForestRange;
 wood:T.BufferGeometry;twig:T.BufferGeometry;mirror?:T.BufferGeometry;leaf:T.BufferGeometry;sparse:T.BufferGeometry;echo:T.BufferGeometry;
 bark:T.MeshLambertMaterial;leaves:T.MeshLambertMaterial
};
export function forestDraws(inputs:TreeInputs){
 const {track,survey,range,wood,twig,mirror,leaf,sparse,echo,bark,leaves}=inputs;
 const root=new T.Group();root.name='Lake woodlands';track.add(root);
 // Root collars straddle the terrain sample. Flare only the bottom of
 // each trunk, leaving the actual pivot, branches and foliage unmodified.
 for(const trunk of new Set([wood,twig,mirror??twig])){
  const a=trunk.attributes.position;
  for(let i=0;i<a.count;i++){
   const y=a.getY(i),w=1-T.MathUtils.smoothstep(y,.005,.215);
   if(w>0){
    const flare=1+.34*w;
    a.setXYZ(i,a.getX(i)*flare,y-Math.max(0,.032-y)*1.77*w,a.getZ(i)*flare);
   }
  }
  a.needsUpdate=true;trunk.computeBoundingSphere();trunk.computeBoundingBox();
 }
 const families=(['high','mid','reflection'] as const).map(k=>({
  wood:transition(bark,range,k),leaf:transition(leaves,range,k),
  trunk:k==='high'?wood:k==='mid'?twig:mirror??twig,crown:k==='high'?leaf:k==='mid'?sparse:echo,
  reflection:k==='reflection'
 }));
 // A sector is a persistent index, not a GPU draw. All 3D LODs and the
 // shadow caster share a conservative box including the full wind excursion.
 const footprint=new T.Box3();
 for(const f of families)for(const g of [f.trunk,f.crown]){
  if(!g.boundingBox)g.computeBoundingBox();
  footprint.union(g.boundingBox!);
 }
 footprint.expandByScalar(.114);
 type Entry=Specimen&{bounds:T.Box3};
 const sectors=new Map<string,{id:string;center:T.Vector3;size:number;radius:number;
   list:Entry[];resident:boolean;revision:number}>();
 const v=new V();
 let capacity=0;
 for(const [id,trees] of survey.grid){
  const box=new T.Box3();
  const list=trees.map(t=>{
   box.expandByPoint(v.copy(t.origin).setY(0));
   return {...t,bounds:footprint.clone().applyMatrix4(t.matrix).expandByScalar(.07)};
  });
  capacity+=list.length;
  const center=box.getCenter(new V()),radius=box.getSize(v).length()*.5;
  sectors.set(id,{id,center,size:list.length,radius,list,resident:false,revision:0});
 }
 const batches=[...families,families[1]].map((f,i)=>{
  const window=instanceWindow<Entry>([],capacity);
  const stem=window.draw(root,'Stem '+i,f.trunk,f.wood,false);
  const crown=window.draw(root,'Crown '+i,f.crown,f.leaf,true);
  for(const n of [stem,crown]){
   if(i===2){n.layers.set(6);for(const layer of [7,8,9])n.layers.enable(layer);}
   // Separate caster visibility. A tree behind the eye may cast a shadow
   // into the frame. Daylight's shadow camera also sees the ordinary layer.
   if(i===3){n.castShadow=true;n.receiveShadow=false;n.layers.set(10);}
  }
  return window;
 });
 const [high,mid,mirrors,casters]=batches;
 let awake=0,changes=0;
 function update(p:T.Vector3,detail:number){
  range.observer.value.set(p.x,p.z);
  const bounds=thresholds(detail);range.limits.value.set(...bounds);
  const [a,b,,end]=bounds;
  const near=(b+.14)**2,far=(end+.14)**2,start=(a-.14)**2;
  awake=0;
  for(const set of batches)set.source.length=0;
  for(const s of sectors.values()){
   const d=Math.hypot(p.x-s.center.x,p.z-s.center.z);
   const enabled=d-s.radius<end+(s.resident?16:8);
   if(s.resident!==enabled){s.resident=enabled;s.revision++;changes++;}
   if(!enabled)continue;
   awake++;
   for(const t of s.list){
    casters.source.push(t);
    const dist=(t.origin.x-p.x)**2+(t.origin.z-p.z)**2;
    // Skip only fully discarded geometry. The fragment dither remains
    // authoritative across the entire crossfade, with a rounding margin.
    if(dist>far)continue;
    if(dist<near)high.source.push(t);
    if(dist>start)mid.source.push(t);
    mirrors.source.push(t);
   }
  }
  for(const set of batches)set.refresh(p);
 }
 function shade(day:number){
  for(const q of families)q.leaf.emissive.setHex(0x100d06).multiplyScalar(day);
 }
 return {update,shade,sectors,root,batches,stats:()=>({count:casters.source.length,high:high.source.length,mid:mid.source.length,
  submitted:batches.map(b=>b.count),awake,changes,sectors:sectors.size})};
}
