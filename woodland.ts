import * as T from 'three';
import {dither,type Specimen,type ForestRange} from './forest.ts';

// Far stands keep the surveyed positions from Bosco. The crown silhouettes and
// baked branch detail come from the three transparent renders in blender/forest.py.
// Compute the horizontal tangent separately for each reflection or main camera.
export function hillsideStands(track:T.Group,trees:Specimen[],sun:T.Vector3,range:ForestRange,loader:T.TextureLoader){
 const wood:T.InstancedMesh[]=[];
 const [crown0,crown1,crown2]=[0,1,2].map(i=>{
  const crown=loader.load('./assets/Forest'+i+'.png');
  crown.colorSpace=T.SRGBColorSpace;
  return {value:crown};
 });
 // The three species share a draw call within each visible terrain sector.
 // A zero-depth card leaves its z scale available to hold a discrete index.
 const cards=new T.ShaderMaterial({
   uniforms:{crown0,crown1,crown2,sun:{value:sun},driverAt:range.observer,standLOD:range.limits},
   side:T.DoubleSide,
   vertexShader:`
    varying vec2 tex;
    varying vec3 dye;
    varying float haze,scatter,pattern,kind,amount;
    uniform vec3 sun;
    uniform vec2 driverAt;
    uniform vec4 standLOD;
    void main(){
     vec4 base=modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
     vec2 toward=normalize(((cameraPosition-base.xyz)*mat3(modelMatrix)).xz);
     vec3 tangent=vec3(toward.y,0.,-toward.x);
     vec3 sunAxis=mat3(modelMatrix)*sun;
     vec3 delta=base.xyz-cameraPosition;
     vec3 offset=tangent*position.x*instanceMatrix[0].x;
     offset.y=(position.y-.012)*instanceMatrix[1].y;
     float dist=length(delta);
     float slot=instanceMatrix[2].z-1.;
     amount=slot>2.5?smoothstep(standLOD.z,standLOD.w,distance(driverAt,instanceMatrix[3].xz)):1.;
     vec4 p=base+vec4(mat3(modelMatrix)*offset,0.);
     scatter=pow(max(0.,dot(normalize(delta),sunAxis)),14.);
     haze=min(.85,.012+.66*smoothstep(35.,686.,dist)+.13*smoothstep(44.,187.,dist)*exp(-max(p.y,0.)*.045));
     float side=dot(tangent,sun);
     float lit=clamp(.28+side*(uv.x-.5)*1.37+uv.y*.67,.18,1.24);
     pattern=fract(sin(dot(instanceMatrix[3].xz,vec2(.237,.103)))*721.57);
     kind=mod(slot,3.);
     tex=vec2(pattern>.5?uv.x:1.-uv.x,uv.y);
     dye=instanceColor*lit;
     gl_Position=projectionMatrix*viewMatrix*p;
     if(amount<=0.)gl_Position=vec4(2.,2.,2.,1.);
    }`,
   fragmentShader:`
    ${dither}
    uniform sampler2D crown0,crown1,crown2;
    varying vec2 tex;
    varying vec3 dye;
    varying float haze,scatter,pattern,kind,amount;
    void main(){
     // Vary crown spread and crown lean without moving the foot or
     // stretching the ground edge. Shape is per specimen in all views.
     vec2 at=tex;
     float canopy=smoothstep(.14,.59,tex.y);
     at.x+=canopy*((pattern-.5)*.118+.018*sin(18.*tex.y+pattern*39.));
     at.x=.5+(at.x-.5)*(1.+.16*canopy*sin(7.*tex.y+pattern*26.));
     at.y+=.019*sin(tex.x*25.+pattern*19.)*canopy*(1.-tex.y);
     vec2 ux=dFdx(at),uy=dFdy(at);
     vec4 sampleTree=kind<.5?textureGrad(crown0,at,ux,uy):
       kind<1.5?textureGrad(crown1,at,ux,uy):textureGrad(crown2,at,ux,uy);
     float grain=sin(at.x*37.+at.y*71.+pattern*26.)*sin(at.y*53.-at.x*96.+pattern*15.);
     float spray=grain*(1.-smoothstep(.003,.021,max(length(ux),length(uy))));
     if(sampleTree.a<.315+.112*spray||coverage()>=amount)discard;
     float luma=dot(sampleTree.rgb,vec3(.29,.61,.10));
     float shading=(.21+clamp(luma*5.63,.0,1.52))*smoothstep(-.26,.67,tex.y);
     float sideLight=smoothstep(-.18,.67,.3+sin(1.13+tex.x*4.1+pattern-.35*tex.y)*.53);
     shading*=.694+.39*sideLight+.108*spray;
     vec3 leaf=dye*shading*(.87+.048*spray+.19*pattern);
     leaf*=1.-.42*(1.-smoothstep(.13,.88,tex.y));
     vec3 mist=mix(vec3(.142,.176,.201),vec3(.351,.426,.49),haze);
     vec3 c=mix(leaf,mist,haze)+vec3(.53,.324,.147)*scatter*(.21+haze*.74);
     gl_FragColor=vec4(c,1.);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
    }`
  });
 const cells=new Map<number,Specimen[]>();
 for(const tree of trees){
  const {x,z}=tree.origin;
  const key=Math.floor(x/96)*2048+Math.floor(z/96);
  let set=cells.get(key);if(!set)cells.set(key,set=[]);
  set.push(tree);
 }
 const plane=new T.PlaneGeometry(1,1).translate(0,.5,0);
 const m=new T.Matrix4();
 for(const [key,set] of cells){
  const objects=new T.InstancedMesh(plane,cards,set.length);
  objects.name='Timberline '+key;
  const bounds=new T.Box3();
  for(const [i,t] of set.entries()){
   // Measure the UV-support of the actual Forest PNGs. The occupied
   // silhouette starts at 1.2% above the base. Keep that point on soil.
   const height=t.scale.y*4.55/[.866,.893,.844][t.type];
   const width=t.scale.x*3.15/[.68,.81,.52][t.type];
   m.makeScale(width,height,t.type+1+(t.detail?3:0)).setPosition(t.origin);
   objects.setMatrixAt(i,m);objects.setColorAt(i,t.colour);
   const {x,y,z}=t.origin,w=width*.51;
   bounds.expandByPoint(new T.Vector3(x-w,y-.015*height,z-w));
   bounds.expandByPoint(new T.Vector3(x+w,y+height,z+w));
  }
  // The card rotates around its root in each camera. Bound all azimuths.
  objects.boundingBox=bounds;objects.boundingSphere=bounds.getBoundingSphere(new T.Sphere());
  objects.renderOrder=18;
  track.add(objects);wood.push(objects);
 }
 return wood;
}
