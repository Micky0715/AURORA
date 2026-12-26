import * as T from 'three';
import {alignment,bankAngle,height,grade,wrap,section,along,bay,tunnel,bridge} from './road-layout.ts';
import {ease} from './powertrain.ts';
export type Pose={p:T.Vector3,yaw:number,shade:number,gold:number};
export type PoseAt=(metres:number,x?:number,h?:number)=>Pose;
export const noPlants=(s:number)=>s>bridge.start-8&&s<bridge.end+8||s>tunnel.start-13&&s<tunnel.end+13;
export const hardShoulder=(s:number)=>s>bridge.start-10&&s<bridge.end+10||s>tunnel.start-1&&s<tunnel.end+1;
export function realign(asphalt:T.Mesh,bank:T.Mesh,litter:T.Mesh){
 const {line,grove,bounce}=asphalt.userData;
 const {x,z,n,length,marks,reference}=alignment(line);
 // Arc-length stations are kept linear between survey stakes. Smooth the
 // tangent by interpolating the two measured normals rather than a 3D offset.
 const tx=new Float64Array(n+1),tz=new Float64Array(n+1);
 for(let i=0;i<=n;i++){
  const l=(i+n-1)%n,r=(i+1)%n;
  const dx=x[r]-x[l],dz=z[r]-z[l],scale=1/Math.hypot(dx,dz);
  tx[i]=dx*scale;tz[i]=dz*scale;
 }
 function lookup(s:number){
  let a=0,b=n;
  while(b>a+1){const k=(a+b)>>>1;if(s<marks[k])b=k;else a=k;}
  return a;
 }
 const pose:PoseAt=(at,offset=0,h=0)=>{
  const s=wrap(at,length),i=lookup(s),j=(i+1)%n,u=(s-marks[i])/(marks[i+1]-marks[i]);
  const dx=tx[i]+(tx[j]-tx[i])*u,dz=tz[i]+(tz[j]-tz[i])*u;
  const k=1/Math.sqrt(dx*dx+dz*dz),nx=dx*k,nz=dz*k;
  const p=new T.Vector3(x[i]+(x[j]-x[i])*u+offset*nz,height(s)+offset*bankAngle(s)+h,z[i]+(z[j]-z[i])*u-offset*nx);
  const shade=bounce[2*i]*(1-u)+bounce[2*j]*u,gold=bounce[2*i+1]*(1-u)+bounce[2*j+1]*u;
  return {p,yaw:Math.atan2(nx,nz),shade:noPlants(s)?.035:shade,gold};
 };
 const widen=(s:number)=>4.3*bay(s);
 function finish(g:T.BufferGeometry){
  g.attributes.position.needsUpdate=true;g.computeVertexNormals();
  g.computeBoundingSphere();g.computeBoundingBox();
 }
 const pavement=asphalt.geometry,earth=bank.geometry;
 if(pavement.attributes.position.count!==3*(n+1)||earth.attributes.position.count!==22*(n+1))throw Error('Route survey mismatch');
 const station=new Float32Array(n+1);
 for(let i=0;i<=n;i++){
  const s=marks[i],k=i%n;station[i]=s;
  const v=earth.attributes.position;
  const widenBy=widen(s);
  // Rebuild each bank cross-section normal to the new tangent. The bridge
  // opens onto real water and the bore receives a separate rock envelope.
  const lake=along(s,bridge.start+7,bridge.end-7,17);
  const rock=along(s,tunnel.start,tunnel.end,28);
  const dx=x[k],dz=z[k];
  for(let j=0;j<22;j++){
   const index=i*22+j;
   const deltaX=v.getX(index)-line[2*k],deltaZ=v.getZ(index)-line[2*k+1];
   const original=Math.hypot(deltaX,deltaZ)*(j<9?-1:1);
   const d=original-(j<9?widenBy*(1-ease(10,27,-original)):0);
   const y=v.getY(index);
   let rise=height(s)*(1-ease(17,64,Math.abs(d)))+bankAngle(s)*T.MathUtils.clamp(d,-5,5);
   if(d<0)rise*=1-ease(11,29,-d);
   let elev=y+rise;
   if(rock)elev=T.MathUtils.lerp(elev,height(s)-.23+Math.min(y-.1,0),rock*(1-ease(6.2,13,Math.abs(d))));
   if(lake)elev=T.MathUtils.lerp(elev,-5.22+Math.min(0,y),lake*(1-ease(12,58,d)));
   v.setXYZ(index,dx+d*tz[k],elev,dz-d*tx[k]);
  }
  for(let j=0;j<3;j++){
   const index=i*3+j,d=(j-1)*4.3-(j===0?widenBy:0);
   pavement.attributes.position.setXYZ(index,dx+d*tz[k],height(s)+bankAngle(s)*d,dz-d*tx[k]);
   pavement.attributes.uv.setXY(index,.5+d/8.6,s);
  }
 }
 pavement.attributes.uv.needsUpdate=true;
 finish(pavement);finish(earth);
 // Solve local surface membership close to the road. This is a startup-only
 // lookup shared by the litter bed and trees exported with the old alignment.
 function near(px:number,pz:number){
  const q=reference(px,pz);
  let s=q.s;
  for(let i=0;i<3;i++){
   const {p,yaw}=pose(s);
   s=wrap(s+Math.sin(yaw)*(q.x-p.x)+Math.cos(yaw)*(q.z-p.z),length);
  }
  const {p,yaw}=pose(s);
  const lateral=(q.x-p.x)*Math.cos(yaw)-(q.z-p.z)*Math.sin(yaw);
  return {...q,s,lateral,floor:p.y+bankAngle(s)*lateral};
 }
 function land(q:ReturnType<typeof near>,original:number){
  const d=q.lateral;
  let rise=original+q.rise;
  if(Math.abs(d)>4.4&&Math.abs(d)<55){
   // Interpolate the same stepped bank profile used by the ground mesh.
   const index=lookup(q.s),f=(q.s-marks[index])/(marks[index+1]-marks[index]);
   const elev=(i:number)=>{
    const v=earth.attributes.position;let l=i*22+(d>0?9:0);
    const dist=(id:number)=>(d>0?1:-1)*Math.hypot(v.getX(id)-x[i%n],v.getZ(id)-z[i%n]);
    while(l<i*22+(d>0?20:7)&&dist(l+1)<d)l++;
    return T.MathUtils.lerp(v.getY(l),v.getY(l+1),(d-dist(l))/(dist(l+1)-dist(l)));
   };
   rise=T.MathUtils.lerp(elev(index),elev(index+1),f)-.078;
  }
  return rise;
 }
 const sites:number[]=[];
 for(let i=0;i<grove.length;i+=7){
  const q=near(grove[i],grove[i+2]),d=q.lateral;
  // Keep the sightline to the portal warning and lay-by marker open.
  if(d<0&&d>-10.6&&((q.s>tunnel.start-78&&q.s<tunnel.start-58)||
     (q.s>tunnel.end+7&&q.s<tunnel.end+21)))continue;
  if(noPlants(q.s)||Math.abs(d)<(grove[i+3]?4.75:6.1)+(d<0?widen(q.s):0))continue;
  const rise=land(q,grove[i+1]);
  sites.push(q.x,rise,q.z,...grove.slice(i+3,i+7));
 }
 const g=litter.geometry,a=g.attributes.position;
 const keep:number[]=[],indices=g.index!;
 const skip=new Set<number>();
 for(let i=0;i<a.count;i+=4){
  const q=near(a.getX(i),a.getZ(i));
  if(noPlants(q.s)||widen(q.s)>.05){skip.add(i>>2);continue;}
  const dx=q.x-a.getX(i),dz=q.z-a.getZ(i);
  for(let j=i;j<i+4;j++)a.setXYZ(j,a.getX(j)+dx,a.getY(j)+q.floor,a.getZ(j)+dz);
 }
 for(let i=0;i<indices.count;i+=3)if(!skip.has(indices.getX(i)>>2))keep.push(indices.getX(i),indices.getX(i+1),indices.getX(i+2));
 g.setIndex(keep);finish(g);
 function alignForest(forest:number[]){
 const seeds:number[]=[],nearSites:number[]=[];
 for(let i=0;i<forest.length;i+=6){
  const x=forest[i],y=forest[i+1],z=forest[i+2];
  if(x*x+z*z<333*333){
   const q=near(x,z),d=q.lateral;
   if(d<8.85||noPlants(q.s)&&d<43)continue;
   const base=land(q,y);
   const stand=[q.x,base,q.z,...forest.slice(i+3,i+6)];
   seeds.push(...stand);
   if(d<28&&base-height(q.s)<9.63)nearSites.push(...stand);
  }else seeds.push(...forest.slice(i,i+6));
 }
  // Small stands rooted on the newly cut faces. The waterline on the
  // inside of the bend must stay open, with the opposite slope fully wooded.
  let seed=73881;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let i=0;i<1650;i++){
   const shore=i<655;
   const s=shore?bridge.start-13+rnd()*(bridge.end-bridge.start+22):rnd()*length;
   const d=shore?21+33*rnd():-(7.8+19*rnd());
   if(!shore&&(noPlants(s)||bay(s)>.001||s<260||s>476))continue;
   const p=pose(s,d).p;
   const y=land({s,lateral:d,d,x:p.x,z:p.z,rise:0,floor:p.y},0);
   if(y< -1.36||y>27)continue;
   const t=.53*rnd()+.235+.22*Math.sin(.141*s);
   const tree=[p.x,y-.12,p.z,(shore?.64:.26)+rnd()*(shore?.66:.3),rnd()*Math.PI*2,t];
   seeds.push(...tree);nearSites.push(...tree);
  }
  return {seeds,nearSites};
 }
 return {pose,sites,length,station,reference,near,grade,section,land,alignForest};
}
