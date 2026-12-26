import * as T from 'three';
import {tunnel} from './road-layout';
import type {PoseAt} from './road';

// One indexed section through the two collars. The inner arris follows
// the lining, including its straight plinths. No intersecting radial boxes.
export function portalCollars(pose:PoseAt,concrete:T.MeshStandardMaterial){
 const wall=concrete.clone();
 wall.color.set(0xb0aaa3);wall.vertexColors=true;
 wall.normalScale.set(.91,.91);
 wall.roughness=.88;
 const p:number[]=[],uv:number[]=[],rgb:number[]=[],index:number[]=[];
 // Axial depth, offset from lining, moulding shade, unwrapped profile.
 const section=[
  [-.08,-.008,.24,0],[.55,-.008,.52,.63],[.81,-.008,.84,.89],
  [.928,.081,1.1,1.04],[.943,.213,1.1,1.18],[.917,.233,.49,1.21],
  [.903,.246,.31,1.23],[.904,.291,.34,1.27],[.94,.326,.78,1.32],
  [.952,.408,1,1.41],[.952,1.178,.81,2.18],[.948,1.203,.61,2.21],
  [.87,1.229,.26,2.28],[.877,1.277,.38,2.33],[1.02,1.283,.81,2.47],
  [1.062,1.321,.95,2.52],[1.06,1.46,.78,2.66],[.962,1.52,.73,2.77],
  [-.98,1.52,.6,4.71],[-.99,.52,.44,5.71]
 ];
 for(const [s,sign] of [[tunnel.start,-1],[tunnel.end,1]]){
  for(let i=-1;i<=65;i++){
   const a=Math.max(0,Math.min(64,i))*Math.PI/64;
   const plinth=i<0||i>64;
   const light=(plinth?.38:1)*(.964+.044*Math.cos(a*10)+.033*Math.sin(17*a));
   for(const [j,[z,r,value,u]] of section.entries()){
    const x=-(6.1+r)*Math.cos(a),y=plinth?-.24:1.58+(5.11+r)*Math.sin(a);
    const k=p.length/3,l=k-section.length;
    p.push(...pose(s+z*sign,x,y).p.toArray());
    uv.push(((i===-1?-1.82:i===65?21.44:a*6.25)+s)/3.54,u/3.54);
    const c=value*light;
    rgb.push(c,c*.993,c*.985);
    if(i>=0&&j)index.push(k-1,l-1,l,k-1,l,k);
   }
  }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
 g.setIndex(index);g.computeVertexNormals();g.computeBoundingSphere();
 return new T.Mesh(g,wall);
}

// Six fans share a lathed shell, rolled lips, centre hub, vanes and cage.
// Keep the mouth very dark behind the blades, even under the headlamps.
export const fanStations=[tunnel.start+45,tunnel.start+197,tunnel.start+356];
export function ventilation(pose:PoseAt){
 const p:number[]=[],rgb:number[]=[],index:number[]=[];
 const ring=[
  [.01,1.05,.018],[.408,1.05,.021],[.433,1.44,.073],[.46,1.54,.079],[.485,1.56,.74],
  [.522,1.53,.73],[.526,1.48,.41],[.503,1.42,.43],[.503,1.23,.57],
  [.517,1.2,.27],[.517,1.165,.28],[.503,1.14,.44],[.503,.068,.57],[.53,.036,.21],[.53,0,.22]
 ];
 const profile=ring.concat(ring.slice(0,-1).reverse().map(([r,z,c])=>[r,-z,c]));
 const hub=[[.001,1.435,.32],[.077,1.43,.42],[.113,1.39,.44],[.124,1.36,.23],[.124,1.03,.13]];
 const point=(r:number,a:number,z:number,c:number)=>{
  p.push(Math.cos(a)*r,Math.sin(a)*r,z);
  rgb.push(c*.93,c*.973,c);
 };
 for(const curve of [profile,hub,hub.map(([r,z,c])=>[r,-z,c])]){
  for(let i=0;i<=24;i++){
   for(const [j,[r,z,c]] of curve.entries()){
    const k=p.length/3,l=k-curve.length;
    point(r,i*Math.PI/12,z,c);
    if(i&&j)index.push(k-1,l-1,l,k-1,l,k);
   }
  }
 }
 for(const d of [-1,1])for(let i=0;i<11;i++){
  const base=p.length/3,a=i*Math.PI*2/11;
  point(.116,a,1.273*d,.26);point(.115,a+.38,1.217*d,.059);
  point(.457,a+.23,1.26*d,.29);point(.457,a+.47,1.15*d,.069);
  index.push(base,base+1,base+3,base,base+3,base+2);
 }
 const shape=new T.BufferGeometry();
 shape.setAttribute('position',new T.Float32BufferAttribute(p,3));
 shape.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
 shape.setIndex(index);shape.computeVertexNormals();
 const steel=new T.MeshStandardMaterial({color:0xb3bac5,vertexColors:true,metalness:.46,roughness:.365,side:T.DoubleSide});
 const mesh=new T.InstancedMesh(shape,steel,fanStations.length*2);
 const base=new T.Object3D();
 let i=0;
 for(const at of fanStations)for(const dir of [-1,1]){
  base.position.copy(pose(at,dir*.726,5.75).p);
  base.lookAt(pose(at+1,dir*.726,5.75).p);
  base.updateMatrix();mesh.setMatrixAt(i++,base.matrix);
 }
 mesh.computeBoundingSphere();
 return mesh;
}
