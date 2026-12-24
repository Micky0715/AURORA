import * as T from 'three';
import {angle,blades,paneHeight,base,rake,type Blade} from './sweep';

// Each span is a flexible rib with a four-corner section. Offsets are along
// the pane normal approximation (y) and the tangent perpendicular to the rib.
type Rib=[Blade,number,number,number];
export function wiperRig(parent:T.Group){
 const ribs:Rib[]=[],tri:number[]=[],col:number[]=[];
 function bar(b:Blade,r1:number,r2:number,w1:number,w2:number,foot:number,h:number,c:number,segments:number,arch=0){
  const shade=new T.Color(c),start=ribs.length;
  for(let i=0;i<=segments;i++){
   const f=i/segments,half=T.MathUtils.lerp(w1,w2,f)*.5;
   const top=foot+arch*Math.sin(f*Math.PI);
   const j=ribs.length;
   for(const side of [-half,half,half,-half]){
    const ring=ribs.length-j;
    ribs.push([b,T.MathUtils.lerp(r1,r2,f),side,top+(ring>=2?h:0)]);
    col.push(shade.r,shade.g,shade.b);
   }
   if(i)for(let k=0;k<4;k++){
    const a=j+k,d=j+(k+1)%4;
    tri.push(a-4,d-4,d,d,a,a-4);
   }
  }
  const end=ribs.length-4;
  tri.push(start,start+2,start+1,start,start+3,start+2,end,end+1,end+2,end,end+2,end+3);
 }
 for(const b of blades){
  const middle=(b.from+b.to)*.5;
  bar(b,-.013,.019,.03,.029,-.008,.026,0x131517,1);
  bar(b,-.007,.013,.017,.015,.017,.007,0x55575c,1);
  bar(b,.007,middle,.0165,.009,.014,.0065,0x31343a,22,.0055);
  bar(b,b.from,b.to,.005,.005,.00094,.00626,0x0b0c10,40);
  bar(b,b.from-.003,b.to+.003,.0102,.009,.006,.0055,0x26292b,40);
  bar(b,b.from+.011,b.to-.011,.0055,.0037,.0113,.0018,0x3b3c3c,36);
  bar(b,middle-.026,middle+.021,.018,.015,.008,.014,0x181a1e,4);
  for(const r of [b.from,b.to])bar(b,r-.005,r+.005,.012,.012,.003,.01,0x131415,1);
 }
 const pos=new T.BufferAttribute(new Float32Array(ribs.length*3),3).setUsage(T.DynamicDrawUsage);
 const g=new T.BufferGeometry();g.setIndex(tri);g.setAttribute('position',pos);
 g.setAttribute('color',new T.Float32BufferAttribute(col,3));
 const wipers=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.56,metalness:.18,side:T.DoubleSide}));
 wipers.name='Twin beam | sprung rail, pin and squeegee';
 wipers.frustumCulled=false;wipers.receiveShadow=true;
 parent.add(wipers);
 let previous=-1;
 function pose(t:number){
  if(t===previous)return;
  previous=t;
  let last:Blade|undefined,sn=0,cs=0;
  for(let k=0;k<ribs.length;k++){
   const [b,r,e,up]=ribs[k];
   if(b!==last){const a=angle(b,t);sn=Math.sin(a);cs=Math.cos(a);last=b;}
   const x=b.u-r*cs+sn*e;
   const z=base-(b.v+r*sn+cs*e)/rake;
   pos.setXYZ(k,x,paneHeight(x,z)+up,z);
  }
  pos.needsUpdate=true;g.computeVertexNormals();
 }
 pose(0);
 return pose;
}
