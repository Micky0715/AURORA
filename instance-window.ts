import * as T from 'three';

// Instances in the survey never move. The buffer below is only a compact
// draw list for ONE view, built from *copies* of those immutable poses.
// r187 calls intersectsFrustum before WebGLObjects updates the buffer. Do
// this here, not in onBeforeRender (which would upload one camera too late).
export type InstancePose={matrix:T.Matrix4;colour:T.Color;bounds:T.Box3};
export function instanceWindow<P extends InstancePose>(source:P[],capacity:number){
 const local=new T.Frustum(),seen=new T.Frustum(),inverse=new T.Matrix4(),normal=new T.Matrix3();
 const model=new T.Matrix4(),slots:P[]=[],draws:T.InstancedMesh[]=[];
 const bounds=new T.Sphere(new T.Vector3(),0);
 const buffer=new T.InstancedBufferAttribute(new Float32Array(16*capacity),16).setUsage(T.DynamicDrawUsage);
 const pigment=new T.InstancedBufferAttribute(new Float32Array(3*capacity),3).setUsage(T.DynamicDrawUsage);
 let count=0,valid=false,mutated=false;
 function overlaps(this:T.InstancedMesh,view:T.Frustum){
  // Trunk and crown always select exactly the same specimens, even along
  // a mirror edge. Reflections reuse the same Frustum object in Three, so
  // compare the planes by value. The track moves in camera-relative space.
  if(valid&&model.equals(this.matrixWorld)&&seen.planes.every((plane,i)=>plane.equals(view.planes[i])))return count>0;
  model.copy(this.matrixWorld);
  inverse.copy(model).invert();normal.getNormalMatrix(inverse);
  seen.copy(view);valid=true;
  for(let i=0;i<6;i++)local.planes[i].copy(view.planes[i]).applyMatrix4(inverse,normal);
  let first=capacity,last=-1;
  count=0;
  for(let i=0;i<source.length;i++){
   const t=source[i];
   if(!local.intersectsBox(t.bounds))continue;
   if(mutated||slots[count]!==t){
    slots[count]=t;
    t.matrix.toArray(buffer.array,count*16);
    t.colour.toArray(pigment.array,count*3);
    first=Math.min(first,count);last=count;
   }
   count++;
  }
  mutated=false;
  if(last>=first){
   for(const a of [buffer,pigment]){
    a.clearUpdateRanges();a.addUpdateRange(first*a.itemSize,(last+1-first)*a.itemSize);a.needsUpdate=true;
   }
  }
  for(const o of draws)o.count=count;
  return count>0;
 }
 function draw(parent:T.Group,name:string,g:T.BufferGeometry,m:T.Material,tinted:boolean){
  const n=new T.InstancedMesh(g,m,0);
  n.instanceMatrix=buffer;if(tinted)n.instanceColor=pigment;
  n.name=name;n.receiveShadow=true;n.boundingSphere=bounds;
  n.intersectsFrustum=overlaps;
  parent.add(n);draws.push(n);return n;
 }
 function refresh(p:T.Vector3,changed=false){
  valid=false;mutated=mutated||changed;
  // Sorting bound only. Culling uses exact per-instance model-space boxes.
  bounds.center.copy(p);bounds.radius=180;
  for(const n of draws)n.visible=source.length>0;
 }
 return {draw,refresh,source,slots,draws,get count(){return count;}};
}
