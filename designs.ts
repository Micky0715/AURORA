import * as T from 'three';



type Finish = T.MeshStandardMaterial;
const metal = (color:number) => new T.MeshStandardMaterial({color,metalness:.84,roughness:.31});
const leather = (color:number) => new T.MeshStandardMaterial({color,roughness:.68,metalness:.02});

// Blender exports in metres, face normal +Z. Share immutable geometry at all hubs.
function hardware(car:T.Group, source:T.Object3D, assembly='rim') {
  const set=new T.Group();
  for(const side of [-1,1])for(const front of [false,true]){
    const wheel=source.clone();
    wheel.position.set(side*(front?.971:.964),front?.345:.355,front?1.17:-1.478);
    wheel.rotation.order='ZXY';
    wheel.rotation.y=side*Math.PI/2;
    wheel.rotation.z=side*(front?.026:.035);
    wheel.userData.assembly=assembly;
    set.add(wheel);
  }
  car.add(set);
  return set;
}

// Shared linear, mip-filtered slope and density field in object space.
function grainMap(){
 const data=new Uint8Array(256*256*4);
 let seed=903;
 for(let i=0;i<data.length;i++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  data[i]=seed>>>24;
 }
 const map=new T.DataTexture(data,256,256);
 map.wrapS=map.wrapT=T.RepeatWrapping;
 map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
 map.needsUpdate=true;return map;
}
const noise=grainMap();

// Microfinish is evaluated in object space. Fade subpixel texture at distance.
export function surfaceDetail(m:Finish,kind:'hide'|'weave'|'paint'|'alloy'|'rubber'){
 m.customProgramCacheKey=()=>kind;
 m.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 finishPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfinishPos=position;');
  const effect={
   hide:'roughnessFactor=clamp(.64+.31*(grain-.5)*fade,.4,.95);diffuseColor.rgb*=1.+.16*(grain-.5)*fade;',
   weave:'float yarn=sin(1250.*(q.x+q.y))*sin(1250.*(q.y-q.x));roughnessFactor+=.105*yarn*fade;diffuseColor.rgb*=1.+.21*yarn*fade;',
   rubber:'roughnessFactor+=.13*(grain-.5);diffuseColor.rgb*=1.+.1*(grain-.5);',
   paint:'roughnessFactor+=.05*(grain-.5);diffuseColor.rgb*=1.+metalness*.27*(grain-.5);',
   alloy:'float ring=length(finishPos.xy)*3000.;roughnessFactor+=.06*sin(ring)*(1.-smoothstep(.5,3.,fwidth(ring)));'
  }[kind];
  shader.uniforms.finishNoise={value:noise};
  shader.fragmentShader='uniform sampler2D finishNoise; varying vec3 finishPos;\n'+shader.fragmentShader.replace('#include <roughnessmap_fragment>',
   `#include <roughnessmap_fragment>
    vec2 q=finishPos.xy+finishPos.z*vec2(.731,.39);
    float grain=texture2D(finishNoise,q*4.).b;
    float fade=1.-smoothstep(.0009,.004,length(fwidth(q)));`+effect);
  if(kind==='paint'){
   shader.vertexShader='varying mat3 finishAxes;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nfinishAxes=mat3(modelViewMatrix);');
   shader.fragmentShader='varying mat3 finishAxes;\n'+shader.fragmentShader
    .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
     vec3 flakes=texture2D(finishNoise,q*5.).rgb-.5;
     normal=normalize(normal+finishAxes*flakes*(.012+.12*metalness));`)
    .replace('#include <clearcoat_normal_fragment_maps>',`#include <clearcoat_normal_fragment_maps>
     vec3 peel=texture2D(finishNoise,q*.82).rgb-.5;
     clearcoatNormal=normalize(clearcoatNormal+finishAxes*peel*.004);`);
  }
 };
}
function upholstery(car:T.Group,gallery:T.Group,prefix:string,finish:Finish,detail:Finish){
 const set=new T.Group(),back=new T.Group();
 for(const obj of gallery.children){
  if(!(obj instanceof T.Mesh)||!obj.name.startsWith(prefix))continue;
  const piece=obj.clone();
  if(piece.material.name==='Nappa')piece.material=finish;
  if(['Stitch','Webbing'].includes(piece.material.name))piece.material=detail;
  back.add(piece);
 }
 back.position.set(0,.547,-.218);back.rotation.x=-.31;
 for(const sign of [-1,1]){
  const seat=new T.Group();
  seat.position.set(sign*.348,0,sign>0?0:-.023);
  seat.userData.assembly='seat';seat.add(back.clone());set.add(seat);
 }
 car.add(set);return set;
}

export function installDesigns(car:T.Group, kit:T.Group, gallery:T.Group, colors:Record<string,Finish[]>) {
  const original=car.children.filter(obj=>obj.name.startsWith('rim_'));
  const finish=new T.MeshPhysicalMaterial({metalness:.88,roughness:.215,clearcoat:.32,clearcoatRoughness:.14});
  surfaceDetail(finish,'alloy');
  kit.traverse(obj=>{
    if(!(obj instanceof T.Mesh))return;
    if(obj.material.name==='Forged')obj.material=finish;
    else if(obj.material.name==='Cut')obj.material.envMapIntensity=1.18;
    obj.castShadow=true;
  });
  const trim=leather(0x343539);
  colors.rim.push(finish);
  colors.seat.push(trim);
  const wheels=['Strada','Vortex','Monza'].map(name=>hardware(car,kit.getObjectByName(name)!));
  const hub=hardware(car,kit.getObjectByName('Hub')!);
  const rotor=hardware(car,kit.getObjectByName('Rotor')!,'brakes');
  const detail=leather(0xc81922);
  colors.detail.push(detail);
  surfaceDetail(trim,'hide');surfaceDetail(detail,'weave');
  const seats=['Comfort','Sport'].map(prefix=>upholstery(car,gallery,prefix,trim,detail));
  return (wheel:number,seat:number)=>{
    hub.visible=rotor.visible=wheel!==0;
    original.forEach(obj=>obj.visible=wheel===0);
    wheels.forEach((group,i)=>group.visible=wheel===i+1);
    seats.forEach((group,i)=>group.visible=seat===i+1);
  };
}
