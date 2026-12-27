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
export function surfaceDetail(m:Finish,kind:'hide'|'weave'|'paint'|'alloy'|'rubber'|'ceramic'){
 m.customProgramCacheKey=()=>kind;
 m.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 finishPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfinishPos=position;');
  const effect={
   hide:`vec2 hideUV=q*vec2(1.25,.78);
    float leather=texture2D(finishNoise,hideUV).r-.5;
    float seam=sin(44.*q.y+2.*sin(q.x*19.)+.57*sin(17.*q.y));
    roughnessFactor=clamp(.592+.22*(grain-.5)*fade+.147*leather+.025*seam,.46,.82);
    diffuseColor.rgb*=1.03+.18*(grain-.5)*fade+.14*leather+.036*seam;`,
   weave:`vec2 tow=vec2(q.x+q.y,q.y-q.x)*208.;
    float twill=step(1.5,mod(floor(tow.x)-floor(tow.y),4.));
    float yarn=sin(3.14159*fract(mix(tow.x,tow.y,twill)))-.62;
    float w=1.-smoothstep(.34,1.09,length(fwidth(tow)));
    roughnessFactor+=w*(.093*yarn+.057*(twill-.5));
    diffuseColor.rgb*=1.+w*(.215*yarn+.149*(twill-.5));`,
   rubber:`float compound=texture2D(finishNoise,q*.55).b-.5;
    roughnessFactor=clamp(.662+.193*(grain-.5)+.132*compound,.49,.83);
    diffuseColor.rgb*=1.19+.14*(grain-.5)+.21*compound;`,
   ceramic:`float rho=length(finishPos.xy);
    float activeTrack=smoothstep(.125,.129,rho)*(1.-smoothstep(.191,.198,rho));
    float groove=rho*3170.;
    float trace=(.54*cos(groove)+.21*cos(groove*1.69)+.22*sin(groove*.29))*(1.-smoothstep(.9,4.,fwidth(groove)));
    float track=texture2D(finishNoise,vec2(rho*3.,.43)).g-.5;
    float wash=activeTrack*(.246*trace+.25*track+.18*(grain-.5));
    roughnessFactor=clamp(.48-.13*activeTrack+wash*.54,.25,.67);
    diffuseColor.rgb*=.86+activeTrack*.38+wash;`,
   paint:'roughnessFactor+=.05*(grain-.5);diffuseColor.rgb*=1.+metalness*.162*(grain-.5)*fade;',
   alloy:'float ring=length(finishPos.xy)*3000.;roughnessFactor+=.06*sin(ring)*(1.-smoothstep(.5,3.,fwidth(ring)));'
  }[kind];
  shader.uniforms.finishNoise={value:noise};
  shader.fragmentShader='uniform sampler2D finishNoise; varying vec3 finishPos;\n'+shader.fragmentShader.replace('#include <roughnessmap_fragment>',
   `#include <roughnessmap_fragment>
    vec2 q=finishPos.xy+finishPos.z*vec2(.731,.39);
    float grain=texture2D(finishNoise,q*4.).b;
    float fade=1.-smoothstep(.0009,.004,length(fwidth(q)));`+effect);
  if(kind==='hide'||kind==='rubber'||kind==='weave'){
   shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
     vec3 detail=texture2D(finishNoise,q*1.8).rgb-.5;
     vec3 bump=mat3(viewMatrix)*(detail*${kind==='rubber'?'.101':kind==='hide'?'.074':'.023'});
     normal=normalize(normal+(bump-dot(normal,bump)*normal)*(.26+.74*fade));`);
  }
  if(kind==='ceramic'){
   shader.fragmentShader=shader.fragmentShader.replace('#include <aomap_fragment>',`#include <aomap_fragment>
     vec2 rdir=normalize(finishPos.xy+vec2(.0001));
     float brush=pow(abs(dot(rdir,vec2(.865,.502))),5.);
     vec3 vreflect=reflect(-geometryViewDir,normal);
     reflectedLight.indirectSpecular+=vec3(.125,.114,.099)*activeTrack*(.29+brush*.87+.23*abs(vreflect.y))*(1.+wash);`);
  }
  if(kind==='paint'){

   shader.vertexShader='varying mat3 finishAxes;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nfinishAxes=mat3(modelViewMatrix);');
   shader.fragmentShader='varying mat3 finishAxes;\n'+shader.fragmentShader
    .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
     vec3 flakes=texture2D(finishNoise,q*5.).rgb-.5;
     float detailWidth=1.-smoothstep(.00048,.0026,length(fwidth(q)));
     vec3 flakeSlope=finishAxes*flakes;
     normal=normalize(normal+(flakeSlope-normal*dot(flakeSlope,normal))*(.005+.046*metalness)*detailWidth);`)
    .replace('#include <clearcoat_normal_fragment_maps>',`#include <clearcoat_normal_fragment_maps>
     vec3 peel=texture2D(finishNoise,q*.82).rgb-.5;
     clearcoatNormal=normalize(clearcoatNormal+finishAxes*peel*.0029);`);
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
    else if(obj.material.name==='Ceramic'){
     obj.material.metalness=.56;surfaceDetail(obj.material,'ceramic');
    }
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
