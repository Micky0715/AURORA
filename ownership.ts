import * as T from 'three';
import {mixed,ownership,rails,links} from './component-map.ts';

// Copy complete triangles, including AO, tangents and rest-position shader attributes.
// Compact the two buffers so picking, bounding boxes and assembly see no orphan vertices.
function subset(src:T.BufferGeometry,ids:number[]){
 const index=new Int32Array(src.getAttribute('position').count).fill(-1);
 const used:number[]=[],g=new T.BufferGeometry();
 g.setIndex(ids.map(i=>{
  if(index[i]===-1){index[i]=used.length;used.push(i);}
  return index[i];
 }));
 for(const [key,a] of Object.entries(src.attributes)){
  const stride=a.itemSize;
  const buffer=new (a.array.constructor as typeof Float32Array)(used.length*stride);
  const attribute=new T.BufferAttribute(buffer,stride,a.normalized);
  used.forEach((from,i)=>{
   for(let j=0;j<stride;j++)attribute.setComponent(i,j,a.getComponent(from,j));
  });
  g.setAttribute(key,attribute);
 }
 g.computeBoundingBox();g.computeBoundingSphere();
 return g;
}

// Must run after the coachwork and cavity transfers and before the first pivot motion.
export function bindComponent(obj:T.Mesh,parts:Map<string,T.Group>,meshes:T.Mesh[]){
 const parent=ownership[obj.name],part=obj.userData.part;
 if(!parent)throw Error('Unmapped coachwork '+obj.name);
 obj.userData.owner=parent;
 obj.userData.source=obj.name;
 if(parent==='body'&&part.startsWith('door')){
  obj.userData.part='fixed';
  obj.name='fixed_'+obj.name.slice(6)+'_sill';
 }
 if(obj.name==='fixed_3_13'){
  const src=obj.geometry,idx=src.index!,taken=new Uint8Array(idx.count/3);
  for(const [name,ranges] of Object.entries(rails)){
   const moving:number[]=[];
   for(let j=0;j<ranges.length;j+=2)for(let f=ranges[j];f<ranges[j+1];f++){
    if(f>=taken.length||taken[f])throw Error('Invalid seal ownership '+name);
    taken[f]=1;moving.push(idx.getX(f*3),idx.getX(f*3+1),idx.getX(f*3+2));
   }
   const belt=obj.clone(false);
   belt.name=name+'_3_belt';
   belt.userData={part:name,owner:name,source:obj.name};
   belt.geometry=subset(src,moving);
   obj.parent!.add(belt);
   parts.get(name)!.attach(belt);
   meshes.push(belt);
  }
  const fixed:number[]=[];
  for(let f=0;f<taken.length;f++)if(!taken[f])fixed.push(idx.getX(f*3),idx.getX(f*3+1),idx.getX(f*3+2));
  obj.geometry=subset(src,fixed);
  src.dispose();
 }
 const cut=mixed[obj.name];
 if(cut){
  const src=obj.geometry,idx=src.index!;
  const [count,faces,ranges]=cut;
  if(src.getAttribute('position').count!==count||idx.count!==faces*3||src.groups.length)throw Error('Topology changed on '+obj.name);
  const fixed:number[]=[],moving:number[]=[],bridge:number[]=[];
   const joint=links[obj.name];
  for(let f=0,r=0;f<faces;f++){
   if(f===ranges[r])r++;
   const link=joint&&f>=joint[2][0]&&f<joint[2][1];
     if(link&&r%2)throw Error('Link intersects fixed seam '+obj.name);
     (link?bridge:r%2?fixed:moving).push(idx.getX(f*3),idx.getX(f*3+1),idx.getX(f*3+2));
  }
  if(joint){
     const guide=obj.clone(false);
     guide.name='fixed_'+obj.name.split('_')[1]+'_'+joint[0]+parent;
     guide.userData={source:obj.name,part:'fixed',owner:'body',bridge:joint[0],anchor:parent};
     guide.geometry=subset(src,bridge);
     if(guide.geometry.attributes.position.count!==joint[1]||joint[2].length!==2)throw Error('Bad joint '+obj.name);
     obj.parent!.add(guide);
     meshes.push(guide);
   }
   const base=obj.clone(false);
  base.name='fixed_'+obj.name.slice(6)+'_jamb';
  base.userData={part:'fixed',owner:'body',source:obj.name};
  base.geometry=subset(src,fixed);
  obj.parent!.add(base);
  meshes.push(base);
  obj.geometry=subset(src,moving);
  src.dispose();
 }
 // Original mesh is still in body space. Object3D.attach preserves world space.
 if(parent!=='body')parts.get(parent)!.attach(obj);
 if(obj.name==='front_0_1')obj.userData.part='fixed';
 meshes.push(obj);
}
