import * as T from 'three';

// The belt line is in the door's rest coordinates. An inclined hinge must
// never alter the glass opening or clip the edge strip as the door swings.
export const paneTravel:Record<string,{value:number}>={windowL:{value:0},windowR:{value:0}};
export const beltLine=(z:number)=>.790-.011*z+.618*Math.max(0,-z-.021)**2;
export const sillGLSL=`float belt(float z){float rise=max(0.,-z-.021);return .79-.011*z+.618*rise*rise;}`;
export const optics={
 roadCapture:{value:null as T.CubeTexture|null},roadGloss:{value:0},
 tailLevel:{value:0},dayLevel:{value:0},signals:{value:new T.Vector2()},
 lampBrake:{value:0},beam:{value:new T.Vector3(0,0,0)},
 dashScreen:{value:null as T.Texture|null},drivingGlass:{value:0},welcome:{value:0}
};
export function addPolishedEdge(mesh:T.Mesh){
 // Follow the crown of the measured glass, including the front bevel.
 // The original Berlinetta pane is only 71 vertices. Use its actual open
 // boundary and upper hull so the line can't cut across an interior face.
 const geometry=mesh.geometry;
 const pos=geometry.getAttribute('position'),indices=geometry.index!.array;
 const counts=new Map<number,number>();
 for(let i=0;i<indices.length;i+=3)for(let j=0;j<3;j++){
  const a=indices[i+j],b=indices[i+(j+1)%3];
  const key=Math.min(a,b)*pos.count+Math.max(a,b);
  counts.set(key,(counts.get(key)||0)+1);
 }
 const selected=new Set<number>();
 for(const [k,t] of counts)if(t===1){selected.add(Math.floor(k/pos.count));selected.add(k%pos.count);}
 const verts=Array.from(selected,i=>new T.Vector3().fromBufferAttribute(pos,i))
  .filter(p=>p.y>beltLine(p.z)+.04&&p.z<.484&&(p.z>-.419||p.y>1.055))
  .sort((a,b)=>a.z-b.z);
 const crown:T.Vector3[]=[];
 for(const p of verts){
  const prev=crown[crown.length-1];
  if(!prev||p.z-prev.z>.014)crown.push(p);
  else if(p.y>prev.y)prev.copy(p);
 }
 if(crown.length<3)return;
 const path=new T.CatmullRomCurve3(crown,false,'centripetal');
 const rim=new T.TubeGeometry(path,48,.00148,6,false);
 const polish=new T.MeshPhysicalMaterial({color:0x829da0,metalness:.21,roughness:.21,clearcoat:1,
  clearcoatRoughness:.09,transparent:true,opacity:.81,depthWrite:false,emissive:0x142326});
 polish.onBeforeCompile=s=>{
  s.uniforms.dropY=paneTravel[mesh.userData.part];
  s.vertexShader='uniform float dropY; varying float doorZ,doorH;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\ndoorZ=position.z;doorH=position.y+dropY;');
  s.fragmentShader='varying float doorZ,doorH;'+sillGLSL+'\n'+s.fragmentShader.replace('#include <opaque_fragment>','if(doorH<belt(doorZ)+.004)discard;\n#include <opaque_fragment>');
 };
 const edge=new T.Mesh(rim,polish);edge.renderOrder=5;
 mesh.add(edge);
}
export function lampRig(scene:T.Scene){
 const pair=[1,-1].map(side=>{
  const light=new T.SpotLight(0xffefdb,0,58,.285,.65,1.09);
  light.position.set(side*.726,.57,2.085);
  light.target.position.set(side*.94,.04,14.65);
  scene.add(light,light.target);return light;
 });
 return (value:number,active:boolean,spread:number,high=false)=>{
  for(const lamp of pair){
    lamp.intensity=value*(active?(high?1290:510):4.3)*(1-spread);
    lamp.distance=high&&active?112:58;
    lamp.angle=high&&active?.235:.285;
    lamp.color.setHex(active?0xe3edff:0xffefdb);
    lamp.target.position.z=active&&high?37:14.65;
    lamp.target.position.y=active&&high?.23:.04;
  }
 };
}
