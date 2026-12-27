import * as T from 'three';
import {pins} from './component-map.ts';

type P=[number,number,number];
type Zone='body'|'cockpit'|'road';
type Lens={eye:P,aim:P,fov:number,zone:Zone,wide:boolean};
type Mounts=Map<string,T.Object3D>;
const V=T.Vector3;
const ZERO=new V(),UP=new V(0,1,0);
const lerp=T.MathUtils.lerp,rad=Math.PI/180;
export const ease=(t:number)=>{t=T.MathUtils.clamp(t,0,1);return t*t*(3-2*t);};
export function angular(a:number,b:number){return Math.atan2(Math.sin(b-a),Math.cos(b-a));}
const lens=(eye:P,aim:P,fov:number,zone:Zone='body',wide=false):Lens=>({eye,aim,fov,zone,wide});
const xyz=(v:T.Vector3):P=>[v.x,v.y,v.z];
function measure(meshes:T.Mesh[],mounts:Mounts){
 // Closed, neutral model coordinates in metres. The GLB batches more
 // than one part per material. Measure the selected axle and lamp only.
 const body=new T.Box3(),rim=new T.Box3(),lamp=new T.Box3(),pane=new T.Box3();
 const v=new V();
 for(const mesh of meshes){
   if(mesh.userData.proxy)continue;
   const key=mesh.name.split('_')[0],g=mesh.geometry;
   if(!g.boundingBox)g.computeBoundingBox();
   body.union(g.boundingBox!);
   if(key==='windowL')pane.union(g.boundingBox!);
   if(key!=='rim'&&key!=='lights')continue;
   const vertices=g.getAttribute('position');
   for(let i=0;i<vertices.count;i++){
     v.fromBufferAttribute(vertices,i);
     if(key==='rim'&&v.x>0&&v.z>0)rim.expandByPoint(v);
     if(key==='lights'&&v.x>.5&&v.z>1.5&&v.y>.55)lamp.expandByPoint(v);
   }
 }
 const anchor=(key:string)=>mounts.get(key)?.position.clone()??ZERO.clone();
 const hinge=anchor('doorL'),power=anchor('engine');
 const glass=pane.getCenter(new V());
 const axis=new V().fromArray(pins.doorL[1]).sub(hinge).normalize();
 const openGlass=glass.clone().sub(hinge).applyAxisAngle(axis,-1.03).add(hinge);
 return {lamp:lamp.getCenter(new V()),rim:rim.getCenter(new V()),surface:body,glass,openGlass,hinge,power};
}
function catalog(m:ReturnType<typeof measure>){
 const lamp=m.lamp.clone();lamp.z+=.012;
 const rim=m.rim.clone();rim.x=Math.max(.915,rim.x);
 const window=m.openGlass;
 const normal=new V(1,0,0).applyAxisAngle(UP,-1.03);
 const nearPane=(dist:number,track:number)=>xyz(window.clone().addScaledVector(normal,dist).add(new V(track,.133,-.34*track)));
 const y=m.surface.max.y*.47,centre:P=[0,y,0];
 return {
  CAM_01:lens([1.41,.773,3.05],xyz(lamp),22),
  CAM_02:lens([5.07,1.14,5.83],[-.16,.575,.095],22.55,'body',true),
  CAM_03:lens([7.28,.935,.20],[0,.55,-.06],24.75,'body',true),
  CAM_04:lens([2.36,.49,1.54],xyz(rim),34),
  CAM_05:lens([4.28,1.05,-5.64],[0,.615,-.17],24,'body',true),
  CAM_06:lens([3.04,1.45,6.76],[.038,.66,.1],25.4,'body',true),
  CAM_07:lens(nearPane(1.84,.195),xyz(window.clone().add(new V(0,-.072,0))),24.3),
  CAM_08:lens([4.45,5.64,3.92],[0,.58,.086],35.4,'body',true),
  CAM_09:lens([11.55,10.5,12.49],[0,.96,0],23.1,'body',true),
  CAM_10:lens([2.65,2.73,-3.51],[0,m.power.y-.24,m.power.z-.41],33.8),
  CAM_11:lens([3.18,1.31,-1.02],[m.hinge.x-.42,.808,.10],31),
  CAM_12:lens([.342,.976,-.096],[.342,.812,.904],63,'cockpit',true),
  CAM_13:lens([.342,.941,-.085],[.343,.737,.446],40.8,'cockpit'),
  CAM_14:lens([1.89,1.28,-5.79],[0,.674,.28],42,'road',true),
  CAM_15:lens([.342,.976,-.096],[.122,.862,.879],63,'road',true),
  LOW:lens([3.494,.435,5.027],[.287,.475,.94],24.6),
  PORTRAIT:lens([4.43,1.48,6.45],[-.12,.58,.091],22.58,'body',true),
  WIDE:lens([3.66,1.741,8.45],[-.041,.664,.03],22.2,'body',true),
  STILL:lens([5.29,.947,5.46],[-.12,.591,.062],22.35,'body',true),
  SCOOP:lens([2.74,.717,.55],[.88,.613,-.511],30.4),
  INTAKE:lens([2.91,.839,-.15],[.914,.603,-.757],30.8),
  TAIL:lens([1.41,1.27,-4.537],[.1,.796,-1.693],29.8),
  BACKLIT:lens([3.94,2.41,-5.54],[-.058,.81,-.18],28.71,'body',true),
  VALVES:lens([1.57,2.56,-2.837],[.061,.734,-1.398],27.11),
  WELL:lens([1.35,2.52,4.35],[.068,.598,1.525],36.44),
  DRL:lens([1.27,.742,2.96],xyz(lamp),19),
  REVEAL:lens([3.28,1.04,4.27],[.14,.605,.32],25.2),
  SIDE:lens([6.62,1.17,2.69],centre,24.1,'body',true),
  DARK:lens([6.45,1.3,-2.94],[.04,.635,-.04],24.4,'body',true),
  FORGED:lens([2.47,.62,1.075],xyz(rim),33),
  SPOILER:lens([2.12,1.14,-4.21],[0,.745,-1.84],31),
  REAR:lens([-.21,.935,-6.89],[0,.65,-.18],22.4,'body',true),
  BUTTERFLY:lens([-.35,1.58,7.29],[0,.58,0],24,'body',true),
  ENTRY:lens([4.48,1.21,-.48],[m.hinge.x-.29,.73,.12],34),
  PANE:lens(nearPane(1.73,-.04),xyz(window.clone().add(new V(0,-.072,0))),26.3),
  INGRESS:lens([1.93,1.21,-.505],[.481,.736,.114],40),
  HINGE:lens([4.74,2.02,5.33],[0,.75,.105],29.6,'body',true),
  SERVICE:lens([6.26,3.04,-2.76],[0,.812,-.12],29.8,'body',true),
  NOSE:lens([1.99,2.19,3.98],[0,.774,1.55],39.3),
  STRUCTURE:lens([14.124,10.65,9.59],[0,.89,0],23.6,'body',true),
  POWERTRAIN:lens([5.87,5.18,-6.74],[0,1.48,-1.17],25.2,'body',true),
  MOTOR:lens([3.85,4.17,-4.77],[0,1.53,-1.31],21.6,'body',true),
  SECTION:lens([9.9,11.62,13.15],[0,.9,0],24.1,'body',true),
  ASSEMBLED:lens([5.29,2.82,5.4],[0,.66,0],23.9,'body',true),
  HANDS:lens([.349,.944,-.094],[.34,.718,.461],54,'cockpit',true),
  LATCH:lens([.366,.969,-.105],[.885,.732,.327],67,'cockpit',true),
  IGNI:lens([.343,.921,-.057],[.344,.731,.442],38.6,'cockpit'),
  FOLLOW:lens([-.78,1.51,-5.85],[.0,.754,.16],39.2,'road',true),
  TRACK:lens([2.64,1.02,-5.22],[.04,.594,.02],38.7,'road',true),
  GLIDE:lens([0,1.22,2.865],[-.16,1.25,3.84],56,'road',true),
 };
}
export type Shot=keyof ReturnType<typeof catalog>;
export type Cue={from:Shot,to:Shot,t:number};
const sphere=(a:T.Vector3,b:T.Vector3)=>new T.Spherical().setFromVector3(a.clone().sub(b));
export class CameraDirector{
 readonly camera:T.PerspectiveCamera;
 readonly mounts:ReturnType<typeof measure>;
 readonly shots:ReturnType<typeof catalog>;
 private scratch=new V();private target=new V();
 private rot=new T.Matrix4();
 private a=new T.Quaternion();private b=new T.Quaternion();
 private p=new V();private q=new V();private u=new V();private v=new V();
 cue?:Cue;
 collisions=0;
 constructor(camera:T.PerspectiveCamera,meshes:T.Mesh[],mounts:Mounts){
   this.camera=camera;this.mounts=measure(meshes,mounts);
   this.shots=catalog(this.mounts);
 }
 get id(){return this.cue?.from;}
 get ready(){return Object.values(this.shots).every(x=>[...x.aim,...x.eye,x.fov].every(Number.isFinite))&&this.mounts.rim.x>.8&&this.mounts.lamp.z>1;}
 aim(from:Shot,to:Shot=from,t=0){
   if(!(from in this.shots&&to in this.shots))throw Error('镜头缺失');
   if(this.shots[from].zone!==this.shots[to].zone)throw Error('跨越车体需要遮挡转场');
   this.cue={from,to,t:ease(t)};
 }
 clear(){this.cue=undefined;}
 apply(shake=0){
   if(!this.cue)return;
   const {from,to,t}=this.cue,A=this.shots[from],B=this.shots[to];
   const cam=this.camera;
   this.p.fromArray(A.eye);this.q.fromArray(B.eye);this.u.fromArray(A.aim);this.v.fromArray(B.aim);
   // Vertical lenses are laid out in 3D. Give wide body shots room in depth,
   // including both door arcs, and keep the horizon in the upper half.
   const vertical=1-T.MathUtils.smoothstep(cam.aspect,.6,1.31);
   const project=(eye:T.Vector3,aim:T.Vector3,lens:Lens)=>{
     if(!vertical||lens.zone!=='body')return;
     const wide=lens.wide,split=eye.length()>14;
     const pull=wide?(split?.057:.352):.075;
     if(wide&&!split){
       const angle=Math.atan2(eye.x,eye.z);
       const move=.142*Math.sin(2*angle)*vertical;
       eye.applyAxisAngle(UP,-move);
       aim.x*=1-vertical*.69;aim.z*=1-vertical*.84;
     }
     eye.sub(aim).multiplyScalar(1+pull*vertical).add(aim);
     if(wide)eye.y+=vertical*(split?1.35:.93);
   };
   project(this.p,this.u,A);project(this.q,this.v,B);
   this.target.lerpVectors(this.u,this.v,t);
   const span=Math.abs(angular(Math.atan2(this.p.x,this.p.z),Math.atan2(this.q.x,this.q.z)));
   if(A.zone==='body'&&span>.27){
     // Spherical arcs keep both the bonnet and open doors outside the lens path.
     this.arc(this.p,ZERO,this.q,ZERO,t,cam.position);
   }else cam.position.lerpVectors(this.p,this.q,t);
   if(A.zone==='body'&&this.mounts.surface.containsPoint(cam.position)){
     cam.position.copy(this.p);this.collisions++;
   }
   if(shake)cam.position.y+=shake;
   this.a.setFromRotationMatrix(this.rot.lookAt(this.p,this.u,UP));
   this.b.setFromRotationMatrix(this.rot.lookAt(this.q,this.v,UP));
   cam.quaternion.slerpQuaternions(this.a,this.b,t);
   // Preserve the framing of the real feature through a dolly or arcing move.
   this.a.setFromRotationMatrix(this.rot.lookAt(cam.position,this.target,UP));
   cam.quaternion.slerp(this.a,A.zone==='body'?.945:.67);
   const f=lerp(A.fov,B.fov,t),wide=lerp(Number(A.wide),Number(B.wide),t);
   const factor=A.zone==='cockpit'?1+(.28+.198*wide)*vertical:
    1+wide*(T.MathUtils.clamp(1.7/cam.aspect,1,2.23)-1)+.46*vertical*(1-wide);
   cam.fov=2*Math.atan(Math.tan(f*rad/2)*factor)/rad;
   cam.updateProjectionMatrix();cam.updateMatrixWorld();
 }
 private arc(p:T.Vector3,u:T.Vector3,q:T.Vector3,v:T.Vector3,t:number,out:T.Vector3){
   const a=sphere(p,u),b=sphere(q,v),swing=angular(a.theta,b.theta);
   const r=lerp(a.radius,b.radius,t)+Math.sin(Math.PI*t)*Math.abs(swing)*.18;
   out.setFromSphericalCoords(r,lerp(a.phi,b.phi,t),a.theta+swing*t).add(this.scratch.lerpVectors(u,v,t));
 }
 // Manual views use the same orbit implementation and shortest angular path.
 glide(start:T.Vector3,origin:T.Vector3,end:T.Vector3,focus:T.Vector3,t:number,target:T.Vector3){
   this.arc(start,origin,end,focus,t,this.camera.position);
   target.lerpVectors(origin,focus,t);
   this.camera.lookAt(target);
 }
}
