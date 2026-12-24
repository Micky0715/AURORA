import * as T from 'three';

type Offset = [number, number, number];
// The source has material batches, not a CAD hierarchy. Each connected island
// gets one rigid translation, so a triangle never stretches across two parts.
function offset(part:string, material:string, box:T.Box3): Offset {
  const {x,y,z}=box.getCenter(new T.Vector3());
  const side=x<0?-1:1, end=z<0?-1:1;
  const wide=box.max.x-box.min.x>1.22;
  switch(part) {
    case 'rim':return [side*2.44,.12,0];
    case 'wheel':{
      // The source batches the factory disc and fasteners into the tyre mesh.
      const axle=z>0?1.17:-1.478;
      const r=Math.hypot(y-(z>0?.345:.355),z-axle);
      if(r<.19 && box.max.y-box.min.y<.43 && box.max.z-box.min.z<.43){
        if(Math.abs(x)<.905)return [side*.62,.05,0];
        if(r<.08)return [side*2.44,.12,0];
      }
      return [side*1.52,.09,0];
    }
    case 'brakes':return [side*.62,.05,0];
    case 'seat':return [side*.48,1.63,-.26];
    case 'doorL':case 'doorR':return [part==='doorL'?2.04:-2.04,.72,.07];
    case 'windowL':case 'windowR':return [part==='windowL'?2.04:-2.04,1.63,.07];
    case 'front':return [0,1.18,1.26];
    case 'engine':return [0,1.58,-1.32];
    case 'lights':return [side*.42,.5,end*1.34];
    case 'glass':
      if(Math.abs(z)<1.45)return [0,2.24,.72];
      return [side*.42,.5,end*1.34];
  }
  if(material==='5')return [0,1.14,-.22];
  if(material==='16')return [0,.98,.68];
  if(y>1.04 && z< -1.55)return [0,1,-1.9];
  if(y>.9 && Math.abs(z)<.8)return [0,2.39,-.36];
  if(Math.abs(z)>1.7)return [wide?0:x*.54,.14,end*(y<.32?1.45:.86)];
  if(!wide && Math.abs(x)>.49)return [side*(y<.3?.92:.57),.17,z*.24];
  if(y<.24)return [0,0,0];
  return [0,.42,z*.28];
}

// Normalized launch windows. The kinematic link between a door and its
// own bezel is maintained. Every island in a material batch uses one offset.
function phase(part:string,d:{x:number,y:number,z:number}){
 if(part==='front'||part==='engine'||part==='lights')return 0;
 if(part==='glass'||part.startsWith('window'))return 1;
 if(part.startsWith('door'))return 2;
 if(part==='rim')return 3;
 if(part==='wheel')return Math.abs(d.x)>1.9?3:Math.abs(d.x)<1?5:4;
 if(part==='brakes')return 5;
 if(part==='seat')return 6;
 if(d.y>1.6)return 1;
 if(Math.abs(d.z)>.7||Math.abs(d.x)>.5)return 0;
 return 7;
}
const windows=[[0,.57],[.035,.67],[.096,.715],[.09,.72],[.17,.8],[.29,.87],[.22,.91],[.34,1]];
const advance=new Float32Array(windows.length);
function weights(t:number){
 for(let i=0;i<windows.length;i++){
   const [a,b]=windows[i];
   const x=T.MathUtils.clamp((t-a)/(b-a),0,1);
   advance[i]=x*x*(3-2*x);
 }
}
export function explosion(car:T.Group,meshes:T.Mesh[]){
  const extras:{obj:T.Object3D,base:T.Vector3,delta:T.Vector3,slot:number}[]=[];
  car.traverse(obj=>{
    if(!obj.userData.assembly)return;
    const box=new T.Box3().setFromPoints([obj.position]);
    const delta=new T.Vector3(...offset(obj.userData.assembly,'',box));
    extras.push({obj,base:obj.position.clone(),delta,slot:phase(obj.userData.assembly,delta)});
  });
  const wheelUpdates:((angle:number)=>void)[]=[];
  let lastAngle=0,rolling=0;
  const spinners:((distance:number)=>void)[]=[];
  const xAxis=new T.Vector3(1,0,0);
  for(const {obj,base} of extras){
    if(!['rim','brakes'].includes(obj.userData.assembly))continue;
    const original=obj.quaternion.clone(),radius=base.z>0?.345:.355;
    spinners.push(distance=>obj.quaternion.setFromAxisAngle(xAxis,distance/radius).multiply(original));
  }
  let islands=0;
  const batches=meshes.filter(m=>!m.userData.proxy).map(mesh=>{
    const g=mesh.geometry, p=g.getAttribute('position') as T.BufferAttribute;
    const base=p.array.slice(), delta=new Float32Array(base.length);
    const parent=Int32Array.from({length:p.count},(_,i)=>i);
    function root(i:number){
      while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}
      return i;
    }
    const index=g.index!.array;
    for(let i=0;i<index.length;i+=3){
      const a=root(index[i]);
      parent[root(index[i+1])]=a;
      parent[root(index[i+2])]=a;
    }
    const bounds=new Map<number,T.Box3>(), v=new T.Vector3();
    for(let i=0;i<p.count;i++){
      const id=root(i);
      if(!bounds.has(id))bounds.set(id,new T.Box3());
      bounds.get(id)!.expandByPoint(v.fromBufferAttribute(p,i));
    }
    const [piece,material]=mesh.name.split('_');
    const part=mesh.name==='front_0_1'?'fixed':piece;
    // The OEM sun visors and hinges are independent connected components.
    // Stow the full assembly under the headliner without cutting the A-pillar.
    if(mesh.name==='fixed_16_37'){
      const sunshade=new Set<number>();
      bounds.forEach(({min,max},id)=>{
        if(min.y>1.018&&max.y<1.103&&min.z>.132&&max.z<.282&&
            (min.x>.103||max.x<-.103)&&max.x<.522&&min.x>-.522)sunshade.add(id);
      });
      for(let i=0;i<p.count;i++)if(sunshade.has(root(i))){
        const y=base[i*3+1];
        base[i*3+1]=1.096+(y-1.087)*.51+.01;
        p.setY(i,base[i*3+1]);
      }
      p.needsUpdate=true;
    }
    const translations=new Map<number,Offset>();
    bounds.forEach((box,id)=>translations.set(id,offset(part,material,box)));
    // The steering rim, spokes and hub share batches with the dashboard.
    // Move entire islands about the measured steering column, never cut faces.
    if(part==='wheel'||part==='rim'){
      // Meshes store all four wheels in one material batch. Spin each
      // original vertex around its own axle. Caliper batches stay still.
      const normal=g.getAttribute('normal') as T.BufferAttribute;
      const normals=normal.array.slice();
      spinners.push(distance=>{
        const f=distance/.345,b=distance/.355,cf=Math.cos(f),sf=Math.sin(f),cb=Math.cos(b),sb=Math.sin(b);
        for(let i=0;i<base.length;i+=3){
          const front=base[i+2]>0,axle=front?1.17:-1.478,r=front?.345:.355;
          const c=front?cf:cb,s=front?sf:sb,u=base[i+1]-r,w=base[i+2]-axle;
          p.array[i+1]=u*c-w*s+r;p.array[i+2]=w*c+u*s+axle;
          normal.array[i+1]=normals[i+1]*c-normals[i+2]*s;
          normal.array[i+2]=normals[i+2]*c+normals[i+1]*s;
        }
        p.needsUpdate=normal.needsUpdate=true;
      });
    }
    if(part==='fixed'){
      const ids=new Set<number>();
      bounds.forEach(({min,max},id)=>{
        if(min.x>.142&&max.x<.544&&min.y>.535&&max.y<.904&&min.z>.26&&max.z<.43)ids.add(id);
      });
      const verts=Array.from(parent.keys()).filter(i=>ids.has(root(i)));
      if(verts.length){
        const normal=g.getAttribute('normal') as T.BufferAttribute;
        const normals=normal.array.slice(),axis=new T.Vector3(0,-.27,1).normalize();
        const center=new T.Vector3(.343,.723,.354);
        wheelUpdates.push(angle=>{
          const q=new T.Quaternion().setFromAxisAngle(axis,angle);
          for(const i of verts){
            v.fromArray(base,i*3).sub(center).applyQuaternion(q).add(center);
            p.setXYZ(i,v.x,v.y,v.z);
            v.fromArray(normals,i*3).applyQuaternion(q);
            normal.setXYZ(i,v.x,v.y,v.z);
          }
          p.needsUpdate=normal.needsUpdate=true;
        });
      }
    }
    islands+=bounds.size;
    const slots=new Uint8Array(p.count);
    for(let i=0;i<p.count;i++){
      const d=translations.get(root(i))!;
      delta.set(d,i*3);slots[i]=phase(part,{x:d[0],y:d[1],z:d[2]});
    }
    return {p,base,delta,g,slots};
  });
  return {islands,roll(distance:number){
    if(distance===rolling)return;
    rolling=distance;
    for(const apply of spinners)apply(distance);
  },steer(angle:number){
    if(Math.abs(lastAngle-angle)<.0001&&angle!==0||angle===lastAngle)return;
    lastAngle=angle;wheelUpdates.forEach(update=>update(angle));
  },apply(amount:number){
    weights(amount);
    for(const {obj,base,delta,slot} of extras)obj.position.copy(base).addScaledVector(delta,advance[slot]);
    for(const {p,base,delta,g,slots} of batches){
      if(!amount)p.array.set(base);
      else for(let j=0,i=0;j<slots.length;j++,i+=3){
        const d=advance[slots[j]];
        p.array[i]=base[i]+d*delta[i];
        p.array[i+1]=base[i+1]+d*delta[i+1];
        p.array[i+2]=base[i+2]+d*delta[i+2];
      }
      p.needsUpdate=true;
      g.computeBoundingBox();
      if(!g.boundingSphere)g.boundingSphere=new T.Sphere();
      g.boundingBox!.getBoundingSphere(g.boundingSphere);
    }
  }};
}
