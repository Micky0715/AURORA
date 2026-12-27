import * as T from 'three';
import type {Conditions} from './conditions';
import type {PoseAt} from './road';
import type {infrastructure} from './infrastructure';
import {tunnel,bay,along,zone} from './road-layout';
import {cabinNight} from './trim';
import {highwayPitch,lampPitch} from './infrastructure';
import {quality} from './quality';
import {ease} from './powertrain';

export const dayCycle={value:new T.Vector4()}; // afterglow, night, cloud, photocell
export const wetRoad={value:new T.Vector4()}; // residual water, time, lamps, beam
const daylight='uniform vec4 dayCycle;\n';
const schedule=`
 const float tunnelIn=${tunnel.start.toFixed(1)},tunnelOut=${tunnel.end.toFixed(1)};
 float boreDepth(float s){return min(s-tunnelIn,tunnelOut-s);}
 float poolGap(float s){return mod(s-(tunnelIn+4.)+6.,12.)-6.;}
 float sCurve(float k){return k*k*(3.-2.*k);}
`;

// Retain screen-sized detail across the water even beyond the close
// driving fog. Only the crest of the escarpment uses this aerial palette.
export function finishCliff(material:T.MeshStandardMaterial,soilShade:T.IUniform){
 material.customProgramCacheKey=()=>'lacustrine';
 material.onBeforeCompile=s=>{
  s.uniforms.dayCycle=dayCycle;s.uniforms.rockOcclusion=soilShade;
  s.vertexShader='varying vec3 rockPoint;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nrockPoint=position;');
  s.fragmentShader=daylight+'uniform sampler2D rockOcclusion;varying vec3 rockPoint;\n'+s.fragmentShader.replace('#include <fog_fragment>',`
    #ifdef USE_FOG
     vec2 stoneUV=rockPoint.xz+rockPoint.y*vec2(.799,-.286);
     vec3 chip=texture2D(map,stoneUV*vec2(.186,.107)).rgb;
     vec3 patchRock=texture2D(map,stoneUV*vec2(.048,.026)).rgb;
     float stain=smoothstep(.037,.195,chip.g+.64*patchRock.g);
     float crest=clamp(.63+min(1.,chip.g*2.38)+.187*normal.y,.52,1.44);
     vec3 pine=mix(vec3(.027,.038,.041),vec3(.185,.116,.071),stain)*crest;
     float shadowRoot=texture2D(rockOcclusion,rockPoint.xz/700.+.5).r;
     float ledges=sin(rockPoint.y*1.39+.233*rockPoint.x+.078*rockPoint.z+patchRock.b*8.4);
     vec3 earthTone=vec3(.19,.176,.153)*(.54+1.84*chip.g+.218*ledges);
     vec3 rock=mix(gl_FragColor.rgb*.64,mix(pine,earthTone,stain*.375),.694);
     rock*=1.-.76*shadowRoot;
     float air=smoothstep(24.,715.,vFogDepth);
     vec3 horizon=mix(vec3(.225,.287,.357),vec3(.331,.255,.209),dayCycle.x);
     vec3 c=mix(rock,horizon,.18+.51*air);
     c=mix(c,vec3(.163,.184,.211),dayCycle.z*.31);
     c=mix(c,c*vec3(.026,.046,.097)+vec3(.001,.002,.004),dayCycle.y);
     gl_FragColor.rgb=mix(gl_FragColor.rgb,c,smoothstep(23.,168.,vFogDepth));
    #endif
  `);
 };
}

// Spotlights in the road scene are the two headlamps. Keep the beam
// shallow above the horizon and allow a little more reach on the verge.
// Evaluate slopes in the vehicle basis to avoid two projected maps on
// every car and showroom program, on 16-sampler hardware.
export function shapeHeadlamps(track:T.Group){
 const conditioned=new Set<T.Material>();
 const source=T.ShaderChunk.lights_pars_begin;
 const unshaped='float spotAttenuation = getSpotAttenuation( spotLight.coneCos, spotLight.penumbraCos, angleCos );';
 if(!source.includes(unshaped))throw new Error('Unexpected spotlight model');
 const photometry=source.replace(unshaped,unshaped+`
    float beamUp=-dot(light.direction,viewMatrix[1].xyz);
    float beamRight=dot(light.direction,viewMatrix[0].xyz);
    float highBeam=step(80.,spotLight.distance);
    float shoulder=.026*smoothstep(-.022,.19,beamRight);
    float cutoff=mix(-.002,.088,highBeam)+shoulder;
    float width=mix(.028,.058,highBeam);
    float flare=smoothstep(cutoff-width,cutoff+width,beamUp);
    spotAttenuation*=1.-(1.-mix(.042,.109,highBeam))*flare;
 `);
 track.traverse(node=>{
  const mat=(node as T.Mesh).material as T.Material;
  if(!(mat instanceof T.MeshStandardMaterial||mat instanceof T.MeshLambertMaterial)||conditioned.has(mat))return;
  conditioned.add(mat);
  const prepare=mat.onBeforeCompile.bind(mat),key=mat.customProgramCacheKey();
  mat.customProgramCacheKey=()=>key+'-cutoff';
  mat.onBeforeCompile=(s,r)=>{
   prepare(s,r);
   s.fragmentShader=s.fragmentShader.replace('#include <lights_pars_begin>',photometry);
  };
 });
}

export function finishBore(lining:T.MeshStandardMaterial){
 lining.customProgramCacheKey=()=>'limestone';
 lining.onBeforeCompile=s=>{
  s.uniforms.dayCycle=dayCycle;
  s.vertexShader='attribute vec3 route;varying vec3 vault;\n'+s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvault=route;');
  s.fragmentShader=daylight+schedule+'varying vec3 vault;\n'+s.fragmentShader
   .replace('#include <map_fragment>',`#include <map_fragment>
    float chain=vault.x;
    float wallHeight=vault.z;
    float portal=smoothstep(-.52,17.,boreDepth(chain));
    float angleUp=smoothstep(2.09,2.32,wallHeight);
    float dirtyTop=smoothstep(1.45,5.68,wallHeight);
    vec2 coords=vec2(chain*1.37,(wallHeight-.22)*2.44);
    vec2 groove=abs(fract(coords)-.5);
    vec2 aa=fwidth(coords);
    float seamX=smoothstep(.483-aa.x,.494+aa.x,groove.x)*(1.-smoothstep(.04,.31,aa.x));
    float seamY=smoothstep(.478-aa.y,.489+aa.y,groove.y)*(1.-smoothstep(.051,.32,aa.y));
    float grout=1.-max(seamX,seamY)*.63;
    float stain=texture2D(map,vec2(.091*chain,.035*chain+.079*wallHeight)).r;
    float lap=abs(fract((chain-tunnelIn)/6.+.5)-.5);
    float inset=1.-smoothstep(.0007,.007+fwidth(lap),lap);
    // Stagger panel staining on the two walls. Preserve a visible drip
    // line below the vault without projecting it onto the lamp housings.
    float sideSeed=step(0.,vault.y)*53.39;
    float leakage=texture2D(map,vec2(.057*(chain+sideSeed),.092*wallHeight+.16)).g;
    float streak=texture2D(map,vec2(chain*.641+.137*sideSeed,.053*wallHeight+.42)).r;
    float wash=smoothstep(.117,.42,leakage*.86+streak*.31);
    float tide=abs(wallHeight-2.19+.127*(stain-.17));
    float drip=1.-smoothstep(.0,.089+.71*wash,tide);
    vec3 washed=diffuseColor.rgb;
    vec3 tile=mix(washed,vec3(.277,.295,.295),.76)*grout;
    vec3 rock=washed*mix(vec3(.558,.583,.662),vec3(.235,.243,.247),dirtyTop);
    vec3 side=mix(tile,rock,angleUp)*(1.-.52*drip-.165*wash);
    side*=1.-.19*smoothstep(2.27,3.94,wallHeight)*wash;
    float glassEdge=1.-smoothstep(.009,.045,abs(wallHeight-1.965));
    side*=1.-.39*glassEdge;
    side*=1.-.516*inset;
    side*=.74+1.08*stain;
    float band=(1.-smoothstep(.106,.122,abs(wallHeight-1.24)));
    side=mix(side,vec3(.342,.139,.036)*grout*(1.-.32*wash),band*.884);
    float stripe=1.-smoothstep(.016,.04,abs(wallHeight-1.043));
    side=mix(side,vec3(.29,.132,.051),stripe);
    float soot=smoothstep(.23,.68,wallHeight);
    diffuseColor.rgb=side*(.418+.582*soot);
   `)
   .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    roughnessFactor=clamp(mix(.375+stain*.33,roughnessFactor,angleUp),.276,.884);`)
   .replace('#include <opaque_fragment>',`
    // Fluorescent arrays, evaluated in longitudinal surface coordinates.
    float gap=poolGap(chain);
    float ds=max(0.,abs(gap)-1.83);
    float wallLight=exp(-.069*ds*ds);
    float radius=distance(vault.yz*vec2(sign(vault.y),1.),vec2(2.28,6.03));
    float crown=1./(1.+ds*ds*.62+radius*radius*1.59);
    float recess=.86+.08*cos(chain*.56)+.06*sin(chain*1.19);
    vec3 reflectance=diffuseColor.rgb;
    vec3 led=vec3(.992,.867,.721);
    float spill=.5+.5*cos(1.7*chain+.36);
    float mould=1.-.35*exp(-4.8*abs(abs(vault.y)-3.53))*angleUp;
    vec3 diffusePool=led*reflectance*(.107+(.396+.109*spill)*wallLight+5.47*crown)*recess*mould;
    outgoingLight*=1.-.38*portal;
    outgoingLight+=diffusePool+led*pow(crown,3.)*.64;
    #include <opaque_fragment>`);
 };
}

export function roadLight(s:any){
 s.uniforms.dayCycle=dayCycle;s.uniforms.wetRoad=wetRoad;
 s.vertexShader='varying vec3 roadAt;\n'+s.vertexShader.replace('#include <project_vertex>',`
  #include <project_vertex>
  roadAt=(modelMatrix*vec4(transformed,1.)).xyz;`);
 s.fragmentShader=daylight+schedule+'uniform vec4 wetRoad;varying vec3 roadAt;\n'+s.fragmentShader
  .replace('#include <opaque_fragment>',`
   float chain=street.y,forward=roadAt.z;
   float stn=boreDepth(chain);
   float tunnelFade=smoothstep(-1.,2.8,stn);
   float gap=abs(poolGap(chain));
   float overlap=max(0.,gap-1.68);
   float lightPool=exp(-.142*overlap*overlap);
   float lateral=8.6*(street.x-.5);
   float laneLight=.58+.39*exp(-.126*pow(abs(abs(lateral)-2.3),2.));
   vec3 warm=vec3(1.,.854,.693);
   float vicinity=smoothstep(485.,504.,chain)*(1.-smoothstep(1694.,1716.,chain))*(1.-smoothstep(-5.,1.,stn));
   float lampNo=floor((chain-507.)/27.+.5);
   float dx=lateral-(mod(lampNo,2.)*2.-1.)*2.53;
   float dz=chain-507.-27.*lampNo;
   float lantern=dayCycle.w*vicinity*exp(-.019*dz*dz-.024*dx*dx);
   vec3 led=warm*laneLight*(.23+.775*lightPool);
   outgoingLight+=diffuseColor.rgb*(tunnelFade*led+.89*lantern*vec3(1.,.728,.46));
   // Local retroreflection only within the beam, with a high-beam extension.
   float eye=smoothstep(2.,8.5,forward)*(1.-smoothstep(28.+wetRoad.w*28.,54.+wetRoad.w*47.,forward));
   float lateralFall=1.-smoothstep(.126,.34,abs(roadAt.x)/max(forward,2.8));
   outgoingLight+=vec3(.716,.77,.816)*wetRoad.z*eye*lateralFall*line*(.455+.34*chips);
   #include <opaque_fragment>`);
}

export function duskSky(shader:T.ShaderMaterial){
 shader.uniforms.dayCycle=dayCycle;
 shader.fragmentShader=daylight+shader.fragmentShader.replace('gl_FragColor=vec4(c,1.);',`
   float elevation=max(0.,v.y);
   float belt=exp(-elevation*5.67);
   float cirrus=clamp(.11+.46*cloud.r+.26*cloud.g,.08,1.68);
   vec3 warmth=mix(vec3(.081,.132,.204),vec3(1.41,.618,.239),belt);
   warmth+=vec3(1.32,.69,.231)*pow(a,8.)*belt;
   warmth*=.46+.62*cirrus;
   warmth+=vec3(1.,.65,.24)*pow(a,182.)*1.78;
   warmth+=vec3(1.,.712,.352)*smoothstep(.99991,.999983,a)*15.;
   c=mix(c,warmth,.91*dayCycle.x);
   vec3 midnight=mix(vec3(.0028,.0056,.0164),vec3(.032,.058,.115),belt);
   midnight*=.56+.45*cirrus;
   float scatter=pow(max(0.,dot(v,normalize(vec3(.51,.314,-.633)))),28.);
   midnight+=vec3(.016,.032,.055)*scatter;
   c=mix(c,midnight,dayCycle.y);
   float luma=dot(c,vec3(.21,.69,.1));
   c=mix(c,vec3(.665,.777,.872)*(.32+.31*luma)*(.59+.51*cirrus)*(1.-dayCycle.y*.93),dayCycle.z*.864);
   gl_FragColor=vec4(c,1.);`);
}

export function applyLandscape(water:T.ShaderMaterial,mountain:T.Mesh[],forest:T.InstancedMesh[]){
 for(const o of [...mountain,...forest]){
  const shader=o.material as T.ShaderMaterial;shader.uniforms.dayCycle=dayCycle;
  if(shader.fragmentShader.includes('uniform vec4 dayCycle;'))continue;
  shader.fragmentShader=daylight+shader.fragmentShader.replace('gl_FragColor=vec4(c,1.);',`
   vec3 blue=c*vec3(.028,.037,.063)+vec3(.001,.002,.004);
   // Sky fill loses chroma at dusk. Preserve separation in the foliage
   // shadows without a constant blue pedestal beneath every tree.
   vec3 dusk=c*vec3(1.046,.839,.64);
   float reflectedSky=clamp(dot(c,vec3(.21,.69,.1))*1.2,0.,1.);
   dusk+=mix(vec3(.007,.009,.011),vec3(.103,.067,.032),reflectedSky);
   c=mix(c,dusk,.91*dayCycle.x);
   c=mix(c,blue,dayCycle.y);
   c=mix(c,vec3(.186,.202,.21)*(1.-.93*dayCycle.y),.38*dayCycle.z);
   gl_FragColor=vec4(c,1.);`);
 }
 water.uniforms.dayCycle=dayCycle;
 water.fragmentShader=daylight+water.fragmentShader
  .replace('vec3 m=mix(horizon,','horizon*=1.-dayCycle.y*.938;vec3 m=mix(horizon,')
  .replace('gl_FragColor=vec4(col,1.);',`
   vec3 darkLake=mix(vec3(.0017,.0053,.011),min(m,vec3(2.6)),.34+.46*pow(1.-abs(d.y),5.));
   darkLake*=1.+.17*ripple+.071*q;
   col=mix(col,darkLake,dayCycle.y);
   col*=1.-dayCycle.z*.24;
   gl_FragColor=vec4(col,1.);`);
}

export function embers(track:T.Group,pose:PoseAt,length:number){
 // Remote village and navigation lights sit on the far shore. Depth tests
 // occlude them behind the promontory. Both lake views use this geometry.
 const loc:number[]=[],lum:number[]=[],info:number[]=[];
 let seed=2516;
 const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const pin=(p:T.Vector3,c:T.Color,power:number,scale:number,kind:number)=>{
  loc.push(...p.toArray());lum.push(c.r*power,c.g*power,c.b*power);info.push(scale,kind);
 };
 const tints=[0xffb553,0xffd696,0x9ec7ff,0xffefe1,0xee7c3f].map(x=>new T.Color(x));
 for(const site of [42,139,253,406,847,962,1563,1687]){
  for(let k=0;k<53;k++){
   const s=site+(rng()-.5)*74,depth=-8.2-rng()*23;
   const p=pose(s,depth,0).p;
   p.y=-.79+rng()*3.69;
   const c=tints[Math.floor(rng()*tints.length)];
   pin(p,c,1.4+4.1*rng(),.91+.63*rng(),1);
   if(k%3===0)pin(p.clone().add(new T.Vector3(.19,2.22,-.405)),c,1.23,1.06,1);
  }
 }
 for(let i=0,s=507;s<1693;s+=highwayPitch,i++){
  if(s>tunnel.start-8&&s<tunnel.end+7)continue;
  const side=i%2?1:-1,base=side*(5.07+(side===-1?4.3*bay(s):0));
  pin(pose(s,base-side*2.54,8.041).p,tints[1],3.9,1.25,0);
 }
 for(let s=tunnel.start+4;s<tunnel.end;s+=lampPitch){
  for(const side of [-1,1])pin(pose(s,side*2.28,5.979).p,tints[3],.84,.87,2);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(loc,3));
 g.setAttribute('luminance',new T.Float32BufferAttribute(lum,3));
 g.setAttribute('sizeClass',new T.Float32BufferAttribute(info,2));
 const stars=new T.Points(g,new T.ShaderMaterial({depthWrite:false,blending:T.AdditiveBlending,transparent:true,
  uniforms:{dayCycle},
  vertexShader:`attribute vec3 luminance;attribute vec2 sizeClass; uniform vec4 dayCycle;
   varying vec3 lampCol;varying float road;
   void main(){
    vec4 view=modelViewMatrix*vec4(position,1.);
    float r=length(view.xyz);
    float isFar=step(.5,sizeClass.y)*(1.-step(1.5,sizeClass.y));
    float enabled=sizeClass.y>1.5?1.:dayCycle.w;
    if(isFar>.5)enabled*=smoothstep(125.,225.,r)*(1.-.57*dayCycle.z);
    float wide=clamp((878.+238.*dayCycle.z)/max(1.,r),5.,92.);
    float cluster=clamp(2042./max(1.,r),4.,8.);
    gl_PointSize=mix(wide,cluster,isFar)*sizeClass.x;
    lampCol=luminance*enabled;
    road=1.-isFar;
    gl_Position=projectionMatrix*view;
   }`,
  fragmentShader:`varying vec3 lampCol; varying float road;
   void main(){
    float r=2.*length(gl_PointCoord-.5);
    if(r>1.)discard;
    float halo=exp(-3.74*r)*(1.-r)*(.117+.201*dayCycle.z);
    float core=exp(-r*r*35.);
    gl_FragColor=vec4(lampCol*(halo+core*mix(.922,.47,road)),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`.replace('varying vec3 lampCol;', 'uniform vec4 dayCycle; varying vec3 lampCol;')
 }));
 stars.name='Fenestration';stars.renderOrder=1;
 for(const layer of [6,7,8])stars.layers.enable(layer);
 track.add(stars);
 return stars;
}

type Lights={sun:T.HemisphereLight;daylight:T.DirectionalLight;skylight:T.PointLight;sill:T.PointLight;
 scene:T.Scene;fog:T.Fog;air:T.InstancedMesh;lightDir:T.Vector3};
const nightHaze=new T.Color(.006,.0127,.027);
const warmHaze=new T.Color(.418,.264,.161);
const fogDay=new T.Color(0xa49e90);
const cloudColor=new T.Color(.16,.176,.192);
const dimSky=new T.Color(.264,.417,.724);
const warmSky=new T.Color(.821,.644,.512);
const shadeSky=new T.Color(0xe4efff);
const backlight=new T.Color(1,.81,.594);
const lightVec=new T.Vector3();
export function roadIllumination(l:Lights,pose:PoseAt,works:ReturnType<typeof infrastructure>,aureole:T.Mesh){
 const {sun,daylight,skylight,sill,scene,fog,air,lightDir}=l;
 const halo=aureole.material as T.ShaderMaterial;
 halo.uniforms.sunStrength={value:1};
 halo.fragmentShader='uniform float sunStrength;\n'+halo.fragmentShader.replace('gl_FragColor=vec4(', 'gl_FragColor=sunStrength*vec4(');
 const rays=air.material as T.ShaderMaterial;rays.uniforms.sunStrength=halo.uniforms.sunStrength;
 rays.fragmentShader='uniform float sunStrength;\n'+rays.fragmentShader.replace('weight*phase*bright','weight*phase*bright*sunStrength');
 const roadBounce=[0,1,2].map(i=>{
  const lamp=new T.PointLight(0xffdab1,0,23,2);
  air.parent!.add(lamp);lamp.layers.enable(7);return lamp;
 });
 let stroke=0;
 function light(c:Conditions,s:number,offset:number,yaw:number,shade:number,gold:number,external:boolean,lamps:number,high:boolean,heading:number){
  const {dawn,night,rainIntensity:cloud,lamps:twilight,bore,dark}=c;
  const factor=(1-.74*dawn)*(1-night)*(1-cloud*.92)*(1-bore);
  const amber=(1-night)*dawn;
  const day=(1-night)*(1-.41*dawn)*(1-bore);
  const cover=zone(s);
  dayCycle.value.set(dawn,night,cloud,twilight);
  wetRoad.value.set(c.roadWetness,c.elapsed,lamps,+high);
  cabinNight.value=dark;
  lightDir.set(-.33-.196*dawn,.193-.31*ease(.05,.89,c.time),.895-.052*dawn).normalize();
  halo.uniforms.sunStrength.value=Math.max(0,factor*(1-.44*cloud));
  aureole.position.copy(lightDir).multiplyScalar(180);aureole.lookAt(0,0,0);
  air.visible=factor>.003&&quality.msaa!==0;
  const zoneLight=(1-bore)*twilight*cover.lamps;
  const duskHaze=1-.24*cloud;
  fog.color.copy(fogDay).lerp(warmHaze,dawn).lerp(cloudColor,cloud*.74).lerp(nightHaze,night);
  fog.color.multiplyScalar(1-.72*bore);
  fog.near=22-12*cloud*(1-bore);fog.far=(183+night*34)*(.307+.693*c.visibility)+bore*46;
  sun.color.copy(shadeSky).lerp(warmSky,dawn).lerp(dimSky,dark);
  sun.intensity=(1.688-.273*shade-.151*gold)*day*duskHaze+.144*night*(1-bore)+.228*bore;
  sun.groundColor.setRGB(.28+.34*gold,.19+.13*gold,.14+.18*(1-gold)).multiplyScalar(1-.72*dark);
  daylight.intensity=(7.62-.68*shade)*factor;
  // Keep the program and texture bound for a smooth exit to daylight.
  // With zero solar energy there is no sun shadow or shaft contribution.
  daylight.shadow.autoUpdate=factor>0;
  aureole.visible=factor>0;
  daylight.color.setRGB(1,.761+.042*shade-.267*dawn,.548+.071*shade-.29*dawn);
  scene.environmentIntensity=((external?1.21:.73)-.22*shade-.085*gold)*day*(1-.47*cloud)+.046*night*(1-bore)+.088*bore;
  works.roadLamp.color.setRGB(.691+7.21*twilight,.673+5.042*twilight,.592+2.259*twilight);
  works.boreLamp.color.setRGB(5.52,4.64,3.82);
  works.reflectors.color.setRGB(.72+.214*dark,.616+.137*dark,.32+.107*dark);
  works.marks.color.setRGB(.95-.52*night,.95-.54*night,.95-.57*night);
  // Two short-range cabin lights and a single fading road pool take the
  // place of hundreds of overlapping, shadow-casting bulbs on the highway.
  const roofIndex=Math.round((s-tunnel.start-4)/lampPitch);
  const gap=s-(tunnel.start+4+roofIndex*lampPitch);
  const pole=Math.round((s-507)/highwayPitch),delta=s-507-highwayPitch*pole;
  const sign=pole%2===0?-1:1;
  const roadEnergy=zoneLight*(1-ease(3.,13.47,Math.abs(delta)));
  const shadeBand=1-ease(.74,5.97,Math.abs(gap));
  const wave=bore*(.198+.802*shadeBand)+roadEnergy*.503;
  const phase=bore*gap/6.+(1-bore)*delta/13.5;
  stroke=wave;
  skylight.position.set(.305+.156*wave*(bore>.5?.74:sign),1.14+.089*dark,.002-.685*phase*dark);
  skylight.color.setRGB(.56+.44*gold,.68,.93-.55*gold).lerp(dimSky,dark).lerp(backlight,Math.min(1,wave*2));
  skylight.intensity=(1.12-.393*shade)*day*(1-.21*cloud)+.225*dark+1.19*wave;
  // Warm indirect bounce from the tile and cool fill from the cluster.
  // Maintain the twelve-metre travelling key even between the strips.
  const warmth=Math.max(0,Math.cos(yaw+heading+.34));
  sill.intensity=(.132+.263*warmth*(1-.78*shade))*day+.175*dark+.118*bore+.13*wave;
  sill.color.setRGB(.73+.27*warmth,.72,.83-.41*warmth).lerp(dimSky,dark).lerp(backlight,wave*.57+bore*.225);
  sill.position.x=.333+.14*Math.sin(yaw+heading+.34);
  for(const [i,light] of roadBounce.entries()){
   const index=pole+i,at=507+highwayPitch*index;
   const side=index%2===0?-1:1;
   const available=(at<tunnel.start-8||at>tunnel.end+7)&&at>=507&&at<1693;
   const distance=at-s;
   const fade=(1-ease(38,65.8,distance))*ease(-13.48,-3,distance);
   const budget=i>0&&quality.msaa===0?0:1;
   light.intensity=available?twilight*budget*fade*119:0;
   if(!light.intensity)continue;
   const w=pose(at,side*(2.53+(side<0?4.3*bay(at):0)),7.82).p;
   const current=pose(s,offset,0).p;
   light.position.copy(w).sub(current).applyAxisAngle(lightVec.set(0,1,0),-yaw-heading);
  }
  return wave;
 }
 return {light,get stroke(){return stroke;}};
}
