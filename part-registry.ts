import * as T from 'three';
import {pins} from './component-map.ts';
import {bindComponent} from './ownership.ts';
import {paneTravel} from './glass.ts';

const V=T.Vector3;
type Axis={root:T.Group;rest:T.Matrix4;pivot:T.Vector3;axis:T.Vector3;limit:number;operation:'rotate'|'slide';amount:number};
type Entry={mesh:T.Mesh;owner:string;source:string;mount:T.Object3D;rest:T.Matrix4;joint?:ReturnType<typeof link>};

// Measured in the model's original coordinate system. Keep both ends of
// each conduit attached. The door check strap pivots at the frame clevis
// and slides through its guide in the moving door.
function link(obj:T.Mesh,hinge:Axis){
 const boot=obj.userData.bridge==='boot',side=hinge.pivot.x>0?1:-1;
 const g=obj.geometry,position=g.getAttribute('position'),normal=g.getAttribute('normal');
 const home=position.array.slice(),normals=normal.array.slice();
 const weights=new Float32Array(position.count);
 const pin=new V(.85*side,.475,.686),strap=new V(.87*side,.478,.592);
 const rest=strap.clone().sub(pin).normalize(),end=new V(),tmp=new V(),r=new T.Quaternion();
 for(let j=0;j<weights.length;j++){
  const i=j*3;
  // Arc coordinate along the moulded S bend. All duplicated vertices
  // at a seam must receive identical weights.
  const u=(Math.abs(home[i])-.851)*.63+(.516-home[i+1])*.4;
  weights[j]=T.MathUtils.smoothstep(u,.003,.079);
 }
 let last=0;
 return ()=>{
  if(last===hinge.amount)return;
  last=hinge.amount;
  if(!last){
   position.array.set(home);normal.array.set(normals);
  }else{
   const q=hinge.root.quaternion;
   if(!boot){
    end.copy(strap).sub(hinge.pivot).applyQuaternion(q).add(hinge.pivot).sub(pin).normalize();
    r.setFromUnitVectors(rest,end);
   }
   const origin=boot?hinge.pivot:pin;
   for(let j=0;j<position.count;j++){
    const i=j*3;
    if(boot)r.identity().slerp(q,weights[j]);
    tmp.fromArray(home,i).sub(origin).applyQuaternion(r).add(origin).toArray(position.array,i);
    tmp.fromArray(normals,i).applyQuaternion(r).toArray(normal.array,i);
   }
  }
  position.needsUpdate=normal.needsUpdate=true;
  g.computeBoundingBox();g.computeBoundingSphere();
 };
}

export class PartRegistry{
 readonly parts=new Map<string,T.Group>();
 readonly meshes:T.Mesh[]=[];
 readonly axes=new Map<string,Axis>();
 readonly entries=new Map<string,Entry>();
 private guides:ReturnType<typeof link>[]=[];
 readonly body:T.Group;
 constructor(body:T.Group){
  this.body=body;
  const add=(name:string,pivot:T.Vector3,axis:T.Vector3,limit:number,parent:T.Object3D=body)=>{
   const root=new T.Group();root.name=name;root.position.copy(pivot);
   parent.add(root);root.updateWorldMatrix(true,false);
   this.parts.set(name,root);
   this.axes.set(name,{root,pivot,axis:axis.normalize(),limit,rest:root.matrix.clone(),
    operation:parent===body?'rotate':'slide',amount:0});
   return root;
  };
  for(const side of ['L','R']){
   const sign=side==='L'?1:-1;
   const [a,b]=pins['door'+side].map(p=>new V().fromArray(p));
   const door=add('door'+side,a,b.sub(a),-sign*1.03);
   add('window'+side,new V(),new V(sign*.206,-.31,0),Math.hypot(.206,.31),door);
  }
  add('front',new V(0,.773,1.063),new V(1,0,0),-.77);
  add('engine',new V(0,1.09,-.783),new V(1,0,0),.77);
 }
 bind(mesh:T.Mesh){
  const first=this.meshes.length;
  bindComponent(mesh,this.parts,this.meshes);
  for(let i=first;i<this.meshes.length;i++){
   const m=this.meshes[i],d=m.userData;
   const mount=d.owner==='body'?this.body:this.parts.get(d.owner);
   if(!mount||mount!==m.parent||this.entries.has(m.name))throw Error('Invalid mount '+m.name);
   m.updateMatrix();
   const record:Entry={mesh:m,source:d.source||m.name,owner:d.owner,mount,rest:m.matrix.clone()};
   if(d.bridge){
    record.joint=link(m,this.axes.get(d.anchor)!);
    this.guides.push(record.joint);
   }
   this.entries.set(m.name,record);
  }
 }
 apply(values:Record<string,number>,spread=0){
  let swung=false;
  for(const [id,a] of this.axes){
   const t=spread?0:T.MathUtils.clamp(values[id]??0,0,1);
   if(t===a.amount)continue;
   a.amount=t;
   const node=a.root;
   a.rest.decompose(node.position,node.quaternion,node.scale);
   if(a.operation==='rotate'){
    node.quaternion.setFromAxisAngle(a.axis,t*a.limit);
    swung=true;
   }else{
    const sign=id==='windowL'?1:-1;
    node.position.addScaledVector(a.axis,t*a.limit);
    node.position.x+=sign*.008*t*(1-t);
    paneTravel[id].value=node.position.y;
    node.visible=t<1;
   }
   node.updateMatrix();
  }
  if(swung)for(const update of this.guides)update();
 }
 // Only called from inspection and tests, never traversed in the render loop.
 inspect(){
  let drift=0,loose=0,joints=0;
  for(const item of this.entries.values()){
   const m=item.mesh;
   m.updateMatrix();
   if(m.parent!==item.mount)loose++;
   if(item.joint)joints++;
   for(let i=0;i<16;i++)drift=Math.max(drift,Math.abs(m.matrix.elements[i]-item.rest.elements[i]));
  }
  return {batches:this.entries.size,loose,drift,joints};
 }
}
