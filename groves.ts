import * as T from 'three';
import {instanceWindow} from './instance-window.ts';

// The source canopy consists of independent, double-sided alpha-cut cards.
// Area compensate the retained cards for intermediate views. Different
// triangles keep their own pigment, normal, bend direction and UVs.
export function sparseCanopy(source:T.BufferGeometry){
 const g=new T.BufferGeometry(),n=source.attributes.position.count;
 const indices:number[]=[];
 for(let i=0;i<n;i+=6){
  const first=i+(i+5<n&&((i/6*747+57)%29)<14?3:0);
  indices.push(first,first+1,first+2);
 }
 for(const [name,attrib] of Object.entries(source.attributes)){
  const k=attrib.itemSize,a=new Float32Array(indices.length*k);
  for(const [i,v] of indices.entries())for(let j=0;j<k;j++)a[i*k+j]=attrib.getComponent(v,j);
  if(name==='position')for(let i=0;i<a.length;i+=9)for(let j=0;j<3;j++){
   const mid=(a[i+j]+a[i+3+j]+a[i+6+j])/3;
   for(const q of [i+j,i+3+j,i+6+j])a[q]=mid+(a[q]-mid)*1.342;
  }
  g.setAttribute(name,new T.BufferAttribute(a,k));
 }
 return g;
}

// Ground cover is re-seeded at deterministic route locations only when
// crossing a travel interval. Submit only the tufts within this camera.
export function groveDraws(parent:T.Group,source:T.InstancedMesh,name:string){
 parent.remove(source);
 const reservoir=Array.from({length:source.instanceMatrix.count},()=>({
  matrix:new T.Matrix4(),colour:new T.Color(),bounds:new T.Box3()
 }));
 const window=instanceWindow<typeof reservoir[number]>([],reservoir.length);
 const n=window.draw(parent,name,source.geometry,source.material as T.Material,true);
 n.layers=source.layers;
 source.geometry.computeBoundingBox();
 const box=source.geometry.boundingBox!.clone();
 box.expandByScalar(Math.max(.116,.26*box.max.y**2));
 return (p:T.Vector3)=>{
  window.source.length=0;
  for(let i=0;i<source.count;i++){
   const slot=reservoir[i];
   source.getMatrixAt(i,slot.matrix);
   source.getColorAt(i,slot.colour);
   slot.bounds.copy(box).applyMatrix4(slot.matrix);
   window.source.push(slot);
  }
  window.refresh(p,true);
 };
}
