import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {pores,handPresence,cabinNight} from './trim';
import {paddleReturns} from './paddle';
import {padCorrection} from './grip';

// Grain follows the leather as the steering column turns. A second, woven
// response belongs to the sleeve. Filter fine detail in the small mirror view.
function textile(base:number,roughness:number,cloth=false){
 const m=new T.MeshPhysicalMaterial({color:base,roughness,side:T.DoubleSide,
   sheen:cloth?.36:.15,sheenRoughness:cloth?.84:.58,sheenColor:cloth?0x434149:0xa89f91,
   clearcoat:cloth?0:.086,clearcoatRoughness:.56});
 m.customProgramCacheKey=()=>cloth?'twill':'glove';
 m.onBeforeCompile=s=>{
  s.uniforms.corsaGrain={value:pores};s.uniforms.nightCluster=cabinNight;
  s.vertexShader='varying vec3 grain;\n'+s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ngrain=position;');
  s.fragmentShader='uniform float nightCluster;uniform sampler2D corsaGrain; varying vec3 grain;\n'+s.fragmentShader.replace('#include <roughnessmap_fragment>',`
   #include <roughnessmap_fragment>
   vec2 at=grain.xy+grain.z*vec2(.39,.67);
   vec3 pebble=texture2D(corsaGrain,at*5.8).rgb-.5;
   vec3 grainWide=texture2D(corsaGrain,at*.85).rgb-.5;
   vec2 tile=at*302.+grainWide.xy*.104;
   // Darken enclosed folds and the knuckle side nearest the rim.
   float wheelGap=abs(length(grain.xy)-.162);
   float gripShade=(1.-smoothstep(.018,.046,wheelGap))*(1.-smoothstep(.013,.049,abs(grain.z)));
   diffuseColor.rgb*=1.+grainWide.g*.142+pebble.r*.16-.45*gripShade;
   roughnessFactor+=.082*grainWide.b;
   float keep=1.-smoothstep(.22,1.5,max(fwidth(tile.x),fwidth(tile.y)));
   vec3 p3=fract(floor(grain*820.)*.1031);
   p3+=dot(p3,p3.yzx+33.33);
   float fleck=fract((p3.x+p3.y)*p3.z)-.5;
   ${cloth?`
    float thread=sin(4.1*(tile.x+tile.y))*sin(3.8*(tile.x-tile.y));
    float pleat=sin(grain.z*520.+sin(grain.x*79.)+grain.y*71.);
    diffuseColor.rgb*=.99+.066*pleat;
    diffuseColor.rgb*=.89+.18*thread*keep;
    roughnessFactor+=.094*thread*keep;`:`
    tile.x+=.5*mod(floor(tile.y),2.);
    float pores=1.-smoothstep(.06,.26,length(fract(tile)-.5));
    float fold=sin(524.*grain.y+sin(grain.x*172.)*1.3+sin(49.*grain.z));
    float crease=pow(abs(fold),9.)*smoothstep(.033,.083,-grain.z);
    roughnessFactor+=.095*fleck*keep+.14*pores*keep+.063*crease;
    diffuseColor.rgb*=1.-(.61*pores+.12*fleck)*keep-.17*crease;`}
   `).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
     vec3 tuft=vec3(.13*pebble.rg+.066*grainWide.gb,.01*pebble.b);
     normal=normalize(normal+tuft-dot(normal,tuft)*normal);`).replace('#include <opaque_fragment>',`
   // Soft falloff from the instrument panel at the back of the wheel.
   // Keep the dark side of the fingertip readable through alternating lamps.
   vec3 axle=vec3(.343,.725,.362);
   vec3 toHub=axle-cameraPosition;
   vec3 palmPoint=-(vec4(vViewPosition,0.)*viewMatrix).xyz-toHub;
   vec3 toDisplay=vec3(.0,.088,.21)-palmPoint;
   vec3 glN=inverseTransformDirection(normal,viewMatrix);
   float dashSide=max(0.,dot(glN,normalize(toDisplay)));
   float glEdge=pow(1.-saturate(abs(dot(normal,geometryViewDir))),2.35);
   float falloff=1.-smoothstep(.235,.418,length(toDisplay));
   float grainAO=(1.-.74*gripShade)*clamp(dot(diffuseColor.rgb,vec3(17.)),.31,1.);
   outgoingLight+=nightCluster*falloff*grainAO*vec3(.024,.031,.048)*(.135+.68*dashSide+.59*glEdge);
   #include <opaque_fragment>`);
 };
 return m;
}

export function gloveRig(model:T.Group,parent:T.Object3D){
 const rig=new T.Group(),hub=new T.Group();
 rig.position.set(.343,.723,.354);rig.rotation.x=Math.atan(.27);
 parent.add(rig);rig.add(hub);rig.visible=false;rig.name='Corsa';
 const stroke=paddleReturns(rig);
 const hide=textile(0x282629,.59),fabric=textile(0x202124,.81,true);
 const ruby=textile(0xc51620,.57);
 const pearl=new T.MeshStandardMaterial({color:0xd2c8b8,metalness:.15,roughness:.53,side:T.DoubleSide});
 const trim=textile(0x18171b,.48);
 const pads=textile(0x25252a,.49);
 const thread=textile(0x88807d,.76,true);
 const sleeves:T.Mesh[]=[],fingers:T.Mesh[]=[];
 // The welt and piping pieces are authored separately in Blender.
 // Batch only rigid pieces with the same original surface. Keep skin,
 // sleeve and both moving layers of the index finger independent.
 const batches=new Map<T.Material,T.Mesh[]>();
 const variants:{id:string,geometry:T.BufferGeometry,m:T.Material,part:T.Mesh}[]=[];
 for(const part of model.children){
   if(!(part instanceof T.Mesh))continue;
   const id=part.name;
   const sleeve=id==='Sleeve';
   const m=sleeve?fabric:id==='Palm'||id==='Index'?hide:id.startsWith('Ruby')?ruby:
     id==='Stitch'||id.startsWith('Silver')?pearl:id==='Thread'?thread:id==='Armor'||id==='Knuckle'?pads:trim;
   if(sleeve||id==='Palm'||id==='Index'||id==='RubyIndex')variants.push({id,geometry:part.geometry,m,part});
   else{
    if(!batches.has(m))batches.set(m,[]);
    batches.get(m)!.push(part);
   }
 }
 for(const [m,pieces] of batches){
  const part=pieces[0],id=pieces.map(p=>p.name).join('+');
  const geometry=pieces.length===1?part.geometry:mergeGeometries(pieces.map(o=>o.geometry));
  variants.push({id,geometry,m,part});
 }
 for(const hand of [1,-1]){
  for(const {id,geometry,m,part} of variants){
   const sleeve=id==='Sleeve';
   const o=new T.Mesh(sleeve?geometry.clone():geometry,m);
   o.name=id+(hand===1?'L':'R');o.scale.x=hand;o.receiveShadow=true;o.castShadow=id==='Palm'||id==='Index';o.frustumCulled=false;
   if(id==='Index'||id==='RubyIndex'){
    // GLTFLoader assigns Blender's target names to the source Mesh, not BufferGeometry.
    o.morphTargetDictionary={...part.morphTargetDictionary};
    if(o.morphTargetDictionary?.Pull==null||o.morphTargetDictionary.Unfold==null||o.morphTargetDictionary.Pad==null)throw Error('Missing authored index pose');
    fingers.push(o);
   }
   if(sleeve){
    o.userData.bind=o.geometry.attributes.position.array.slice();
    o.userData.norm=o.geometry.attributes.normal.array.slice();
    sleeves.push(o);rig.add(o);
   }else hub.add(o);
  }
 }
 const sections=variants.length*2;
 let reach=0,load=0,active=0,fitPad=0;
 function finger(side:number,extension:number,pull:number,angle=hub.rotation.z){
  stroke(side,pull);
  // The index has to clear the outer radius before curling behind the blade.
  // The same samples drive the red welt. Contact correction belongs strictly
  // to the final hook, so no vertex cuts across the column on approach.
  const phase=extension*3;
  const folded=Math.max(0,1-Math.abs(phase-1));
  const clear=Math.max(0,1-Math.abs(phase-2));
  const hook=Math.max(0,phase-2);
  fitPad=padCorrection(side,angle,hook,pull);
  reach=extension;load=pull;active=side;
  for(const f of fingers){
    const amount=f.scale.x===side?1:0;
    const d=f.morphTargetDictionary!,w=f.morphTargetInfluences!;
    w[d.Unfold]=amount*folded;
    w[d.Clear]=amount*clear;
    w[d.Reach]=amount*Math.max(0,hook-pull);
    w[d.Pull]=amount*pull;
    w[d.Pad]=amount*fitPad;
  }
 }
 function pose(angle:number,scenic:boolean,fit:'compact'|'full'|'none'='compact'){
   rig.visible=!scenic&&fit!=='none';handPresence.value=+rig.visible;
   if(!rig.visible||Math.abs(hub.rotation.z-angle)<.0001&&rig.userData.ready&&rig.userData.fit===fit)return;
   rig.userData.fit=fit;
   hub.rotation.z=angle;rig.userData.ready=true;
   for(const o of sleeves){
    const g=o.geometry,p=g.attributes.position,n=g.attributes.normal;
    const a=o.userData.bind,b=o.userData.norm,c=Math.cos(angle),s=Math.sin(angle)*o.scale.x;
    for(let i=0,j=0;i<p.count;i++,j+=3){
     const z=a[j+2],mix=1-T.MathUtils.smoothstep(-z,.134,.363);
     const bend=T.MathUtils.smoothstep(-z,.128,fit==='full'?.308:.268),u=1+mix*(c-1),v=s*mix;
     const drop=fit==='full'?.058:.147+.071*Math.max(0,s);
     p.setXYZ(i,u*a[j]-v*a[j+1]+.014*bend,v*a[j]+u*a[j+1]-drop*bend,z);
     n.setXYZ(i,u*b[j]-v*b[j+1],v*b[j]+u*b[j+1],b[j+2]);
    }
    p.needsUpdate=n.needsUpdate=true;
   }
 }
 return {rig,pose,finger,stats:()=>({active,reach,load,pad:fitPad,fit:rig.userData.fit}),get visible(){return rig.visible?sections:0},get angle(){return hub.rotation.z}};
}
