import {Conditions} from './conditions';
import {dayCycle,shapeHeadlamps,finishCliff,finishBore,roadLight,duskSky,applyLandscape,embers,roadIllumination} from './night';
import {cabinNight} from './trim';
import {groveDraws,sparseCanopy} from './groves';
import {realign,noPlants,hardShoulder} from './road';
import {infrastructure} from './infrastructure';
import {wrap,zone,tunnel,bridge,deckJoints,bay,height,section,grade,bankAngle} from './road-layout';
import {cluster} from './instruments';
import {quality as renderQuality,shadowSize} from './quality';
import {roadProbe} from './roadprobe';
import {optics} from './glass';
import {seatCamera} from './driver';
import {action,type Action,type Vehicle} from './vehicle';
import {Powertrain} from './powertrain';
import {targetDrive} from './ride';
import {modes,wipers,skyName} from './road-state';
import {precipitation} from './precipitation';
import {wetReflection,wetFinish,puddle} from './wetroad';
import {Droplets} from './droplets';
import {wetGlass,dropScale} from './wetglass';
import {wiperRig} from './wipers';
import {drivingLens} from './lens';
import {hillsideStands} from './woodland';
import {buildSurvey,rootShade,forestDraws,forestRange,transition} from './forest';
import {surfaceMap} from './terrain';
import {gloveRig} from './gauntlet';
import {columnAngle} from './grip';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import * as T from 'three';
const V=T.Vector3;
const el=(id:string)=>document.getElementById(id)!;
const clamp=T.MathUtils.clamp;
import type {Soundstage} from './sound';
const lightDir=new V(-.331,.19,.895).normalize();
function circuit(track:T.Group,biome:T.Group){
 const mesh=(name:string)=>track.getObjectByName(name) as T.Mesh;
 const asphalt=track.children.find(o=>o.userData.line) as T.Mesh;
 const bank=mesh('Verge'),litter=mesh('Litter');
 const {sites,pose,length,station,alignForest,terrain}=realign(asphalt,bank,litter);
 // Keep the map batch local to the course. A shader can link before its
 // textures have even decoded. Rehearsing that version only warms empty slots.
 const manager=new T.LoadingManager();
 const loaded=new Promise<void>(resolve=>{manager.onLoad=()=>resolve();});
 const loader=new T.TextureLoader(manager);
 function tex(id:string,color=false,repeat=1){
   const a=loader.load('./assets/lake/'+id+'.jpg');
   if(color)a.colorSpace=T.SRGBColorSpace;
   a.wrapS=a.wrapT=T.RepeatWrapping;a.anisotropy=6;
   a.repeat.setScalar(repeat);a.flipY=false;return a;
 }
 const works=infrastructure(track,pose,length,tex);
 const soilShade={value:null as T.DataTexture|null};
 finishBore(works.lining);finishCliff(works.cutStone,soilShade);
 const paint=new T.MeshStandardMaterial({map:tex('asphalt_02Diffuse',true),normalMap:tex('asphalt_02nor_gl'),roughnessMap:tex('asphalt_02Rough'),roughness:.856,normalScale:new T.Vector2(.65,.65),color:0xb9b8b6,side:T.DoubleSide});
 paint.onBeforeCompile=s=>{
  s.vertexShader='varying vec2 street;\n'+s.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nstreet=uv;');
  s.fragmentShader='varying vec2 street;\n'+s.fragmentShader;
  s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor*(1.-.195*lane-.107*wet)+.09*line,.42,1.);');
  for(const key of ['map','normalMap','roughnessMap']){
   const u='v'+key[0].toUpperCase()+key.slice(1)+'Uv';
   s.vertexShader=s.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\n'+u+'=uv*vec2(2.15,.25);');
  }
  s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
   float d=abs(street.x-.5)*8.6;
   float grit=texture2D(map,street*vec2(.49,.038)).r;
   float wet=smoothstep(.035,.23,texture2D(map,street*vec2(.89,.057)+.19).r);
   float fleck=texture2D(map,street*vec2(9.73,1.1)).r;
   float lane=1.-smoothstep(.09,.54,abs(abs(d-1.94)-.86)+.31*grit-.08*wet);
   vec2 miles=vec2((street.x-.5)*8.6,street.y);
   float aaLine=min(.26,.53*fwidth(miles.x));
   float roughEdge=.009*(fleck*6.-.56)+.006*(grit*6.-.5);
   float dashDistance=abs(mod(street.y,7.)-5.4);
   float dashWidth=clamp(fwidth(street.y)*.5,.015,1.45);
   float dash=1.-smoothstep(1.6-dashWidth,1.6+dashWidth,dashDistance);
   float line=max(1.-smoothstep(.049-aaLine,.064+aaLine,abs(d-3.87)+roughEdge),
     (1.-smoothstep(.051-aaLine,.074+aaLine,d+roughEdge))*dash);
   diffuseColor.rgb*=.74+clamp(grit*4.,0.,.64)+.23*smoothstep(.45,1.,abs(d-1.85))-.14*lane-.18*wet+.23*(fleck-.09);
   float irregular=texture2D(map,miles*.031).g;
   float repairTone=smoothstep(.066,.19,irregular);
   float grit2=texture2D(map,vec2(.47*miles.x+.17*miles.y,-.19*miles.x+.49*miles.y)).g;
   float river=sin(4.7*miles.x+.87*miles.y+15.*irregular+.062*sin(13.*miles.y)+.61*grit2);
   float crack=(1.-smoothstep(.003,.029+fwidth(river),abs(river)))*step(.145,grit2)*repairTone;
   diffuseColor.rgb*=vec3(1.08,1.055,1.02)*(.96+.26*repairTone+.53*(grit2-.12)-.45*crack);
   // Repaired rectangles have width, longitudinal position and age
   // belonging to a survey chainage. No camera-locked noise or tiling decal.
   float region=floor(street.y/21.7);
   vec2 seed=fract((region+11.)*vec2(.75487766,.56984029));
   vec2 localPatch=vec2(miles.x-(seed.y>.62?1.91:-1.87)+.68*sin(region*7.72),mod(street.y,21.7)-5.6-9.*seed.x);
   localPatch.x+=localPatch.y*(.015+.049*seed.y);
   vec2 patchEdge=abs(localPatch)-vec2(.24+.86*seed.y,.59+2.81*seed.x);
   float joint=max(patchEdge.x,patchEdge.y)+.042*grit2+.085*(irregular-.09);
   float mended=1.-smoothstep(.02,.025+min(1.,fwidth(joint)),joint);
   float works=mended*smoothstep(.16,.33,seed.x)*(1.-smoothstep(3.51,4.1,d));
   float seamRim=(1.-smoothstep(.011,.046+min(.23,fwidth(joint)),abs(joint)))*works;
   float repairDark=.78+.115*seed.x+.17*grit2;
   diffuseColor.rgb*=1.+works*(repairDark-1.)-.41*seamRim;
   diffuseColor.rgb*=1.-.085*lane*(.5+.65*seed.x);
   float shoulderDust=smoothstep(3.13,4.14,d+.47*grit2);
   diffuseColor.rgb+=vec3(.037,.028,.016)*shoulderDust*(.37+3.33*fleck);
   float chips=smoothstep(.033,.144,fleck+grit*.14+.06*irregular);
   diffuseColor.rgb+=line*vec3(.462,.449,.395)*(.22+.78*chips)*(.778+.222*repairTone)*(1.-.23*works);
   float bay=miles.y>1518.&&miles.y<1680.?smoothstep(1518.,1543.,miles.y)*(1.-smoothstep(1654.,1679.,miles.y)):0.;
   float edge=d-4.3*bay*(1.-step(0.,miles.x));
   float gravel=smoothstep(3.85,4.35,edge+grit*.67);
   diffuseColor.rgb+=vec3(.39,.38,.34)*bay*(1.-smoothstep(.03,.08,abs(edge-3.94)))*(1.-step(0.,miles.x));
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.14,.105,.075)*(.31+3.2*fleck+grit2*1.51),gravel*.74);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.23,.118,.036),smoothstep(4.,4.47,edge+grit));`);
  roadLight(s);wetFinish(s);
  // Beyond the cascaded near shadow, attenuate the high-frequency solar
  // reflection with low-frequency canopy cover in the same route space.
  s.uniforms.roadShade=soilShade;
  s.vertexShader='varying vec2 treeUV;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n treeUV=position.xz/700.+.5;');
  s.fragmentShader='varying vec2 treeUV;uniform sampler2D roadShade;\n'+s.fragmentShader
    .replace('#include <opaque_fragment>',`
    float foliage=textureLod(roadShade,treeUV+vec2(-.0055,.0146),4.).r
        +textureLod(roadShade,treeUV+vec2(-.0113,.0312),4.).r;
    float coverSun=smoothstep(.048,.42,foliage)*smoothstep(22.,44.,length(roadAt))*(1.-tunnelFade)*(1.-dayCycle.y);
    outgoingLight*=1.-.628*coverSun;
    #include <opaque_fragment>`);
 };
 asphalt.material=paint;asphalt.receiveShadow=true;

 bank.material=new T.MeshStandardMaterial({map:tex('forest_leaves_04Diffuse',true),normalMap:tex('forest_leaves_04nor_gl'),roughness:1,side:T.DoubleSide});
 bank.receiveShadow=true;
 // Preserve the distant wooded shoreline through the aerial perspective.
 bank.material.onBeforeCompile=s=>{
  s.uniforms.rootField=soilShade;s.uniforms.bankRock={value:works.stone};s.uniforms.dayCycle=dayCycle;
  s.vertexShader='varying vec3 bankAt;\n'+s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nbankAt=position;');
  s.fragmentShader='varying vec3 bankAt;uniform vec4 dayCycle;uniform sampler2D bankRock,rootField;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
    vec3 qBank=bankAt;
    vec2 bankUV=qBank.xz+vec2(.33,.49)*qBank.y;
    vec3 coarse=texture2D(map,bankUV*.063).rgb;
    vec3 cliff=texture2D(bankRock,bankUV*vec2(.132,.169)).rgb;
    vec3 seam=texture2D(bankRock,bankUV*vec2(.031,.074)).rgb;
    float sap=smoothstep(.27,.78,abs(normalize(cross(dFdx(qBank),dFdy(qBank))).y));
    vec3 foliage=mix(vec3(.058,.057,.033),vec3(.108,.07,.046),smoothstep(.06,.25,coarse.g+seam.g*.42));
    diffuseColor.rgb=mix(diffuseColor.rgb,foliage,.61);
    diffuseColor.rgb*=.67+min(1.,coarse.g*2.25);
    float groundAO=texture2D(rootField,qBank.xz/700.+.5).r;
    diffuseColor.rgb*=1.-.66*groundAO;
    diffuseColor.rgb=mix(diffuseColor.rgb,cliff*(.19+seam.r*1.28),max(1.-sap,.55*smoothstep(.05,.21,seam.g)));
   `);
  s.fragmentShader=s.fragmentShader.replace('#include <fog_fragment>',`
    float haze=smoothstep(35.,610.,vFogDepth);
    vec3 bankFog=mix(vec3(.045,.058,.065),vec3(.25,.31,.39),haze);
    gl_FragColor.rgb=mix(gl_FragColor.rgb,bankFog*(1.-dayCycle.y*.975),.43*smoothstep(58.,195.,vFogDepth)+.47*haze);
  `);
 };


 litter.material=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.91,vertexColors:true});
 const colors=[],uv=litter.geometry.attributes.uv,c=new T.Color();
 for(let i=0;i<uv.count;i++){const k=uv.getX(i);c.setHSL(.025+.09*k,.79,.31+.32*k,T.SRGBColorSpace);colors.push(c.r,c.g,c.b)}
 litter.geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));litter.receiveShadow=true;
 (litter.material as T.MeshStandardMaterial).emissive.setRGB(.081,.023,.002);
 // Use the four Blender corners as a leaf-local basis for lobes, serration and veins.
 for(let i=0;i<uv.count;i+=4){
  uv.setXY(i,1,0);uv.setXY(i+1,0,1);uv.setXY(i+2,-1,0);uv.setXY(i+3,0,-1);
 }
 litter.material.onBeforeCompile=s=>{
  s.vertexShader='varying vec2 blade;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nblade=uv;');
  s.fragmentShader='varying vec2 blade;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    float u=blade.x,v=abs(blade.y);
    float width=(1.-abs(u))*(.71+.16*sin(17.*u)+.09*sin(52.*u));
    if(v>max(.021,width)||u<-.79&&v>.017)discard;
    float vein=1.-smoothstep(.012,.038,v);
    float edge=smoothstep(.05,.81,v);
    diffuseColor.rgb*=.66+.29*blade.y+.22*vein+.15*sin(33.*(u-v*.43))+.12*edge;
   `);
 };
 const leafPoints=litter.geometry.attributes.position;
 for(let i=0;i+3<leafPoints.count;i+=4){
  let x=0,z=0;
  for(let j=i;j<i+4;j++){x+=leafPoints.getX(j)*.25;z+=leafPoints.getZ(j)*.25}
  for(let j=i;j<i+4;j++)leafPoints.setXYZ(j,x+(leafPoints.getX(j)-x)*1.42,leafPoints.getY(j)+((j%4===0)?.019:(j%4===3)?.009:0),z+(leafPoints.getZ(j)-z)*1.42);
 }
 // Ragged banks of fallen leaves. Keep the wheel tracks clear.
 const drifts=new T.InstancedMesh(litter.geometry,litter.material,4);
 const shift=new T.Matrix4();
 for(let j=0;j<4;j++)drifts.setMatrixAt(j,shift.makeTranslation(.28*Math.cos(2.38*j),.002*j,.41*Math.sin(2.38*j)));
 drifts.receiveShadow=true;track.add(drifts);
 const time={value:0};
 const mirror=new T.WebGLRenderTarget(768,432,{type:T.HalfFloatType});
 const reflectionVP=new T.Matrix4();
 const projection={value:reflectionVP},reflected={value:mirror.texture};
 const water=mesh('Como');
 // Query the lake only after the near opaque occluders have filled depth.
 // Never synchronously read pixels. If no result is ready, use the last
 // one and keep a low-rate refresh in case the driver turns their head.
 water.renderOrder=18;
 let test:WebGLQuery|null=null,live=false,issued=false,visibleLake=true;
 let measured=-100;
 const token=WebGL2RenderingContext.ANY_SAMPLES_PASSED;
 water.onBeforeRender=(renderer,scene,eye)=>{
  if(eye.layers.mask!==1||issued||performance.now()-measured<46)return;
  const gl=renderer.getContext() as WebGL2RenderingContext;
  if(!test)test=gl.createQuery();
  if(!test)return;
  gl.beginQuery(token,test);live=true;
 };
 water.onAfterRender=renderer=>{
  if(!live)return;
  const gl=renderer.getContext() as WebGL2RenderingContext;
  gl.endQuery(token);live=false;issued=true;measured=performance.now();
 };
 water.material=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{time,sun:{value:lightDir},reflected,project:projection},
 vertexShader:`varying vec3 pt;varying vec3 ray;varying vec4 hit;uniform mat4 project;
 void main(){pt=position;vec4 w=modelMatrix*vec4(position,1.);ray=(w.xyz-cameraPosition)*mat3(modelMatrix);hit=project*vec4(position,1.);gl_Position=projectionMatrix*viewMatrix*w;}`,
 fragmentShader:`varying vec3 pt;varying vec3 ray;varying vec4 hit;uniform vec3 sun;uniform float time;uniform sampler2D reflected;
 float hash(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 float noise(vec2 x){vec2 i=floor(x),a=fract(x);a=a*a*(3.-2.*a);return mix(mix(hash(i),hash(i+vec2(1,0)),a.x),mix(hash(i+vec2(0,1)),hash(i+1.),a.x),a.y);}
 void main(){
 vec3 d=normalize(ray);vec2 p=pt.xz;
 p+=.41*vec2(noise(p*.16+time*.04),noise(p*.3-time*.06));
 float r=noise(p*vec2(1.25,5.)+time*.44)-.5;
 float q=noise(p*vec2(4.,1.1)-time*.38)-.5;
 float t=noise(p*vec2(7.1,11.7)+time*.89)-.5;
 // Longer waves persist in the distance. Let the subpixel capillary
 // pattern roll off instead of shimmering under forward motion.
 float close=1.-smoothstep(14.,160.,length(ray));
 float swell=noise(p*vec2(.37,1.93)+vec2(time*.12,time*.46))-.5;
 float ripple=(r*.58+q*.21+t*.36)*close+swell*.83;
 // At the edge of a cube face the lake can be behind the projection.
 // Never stretch the last texel of a shore across the entire water plane.
 vec2 uv=hit.xy/max(.0001,hit.w)*.5+.5;uv+=vec2(.0026*q,.012*ripple);
 vec2 edge=min(uv,1.-uv);
 float coverage=step(.001,hit.w)*smoothstep(-.002,.022,min(edge.x,edge.y));
 vec3 horizon=mix(vec3(.18,.22,.24),vec3(.43,.54,.62),smoothstep(.018,.24,abs(d.y)));
 vec3 m=mix(horizon,texture2D(reflected,clamp(uv,.004,.996)).rgb,coverage);
 vec3 col=mix(vec3(.014,.069,.093),min(m,vec3(3.2)),.4+.55*pow(1.-abs(d.y),6.));
 col+=vec3(.018,.045,.064)*(.67+ripple+.2*q);
 col*=1.+.14*ripple+.084*swell;
 float glint=pow(max(0.,dot(normalize(d.xz),normalize(sun.xz))),127.);
 col+=vec3(1.,.72,.37)*glint*(.04+(1.7+3.3*close)*smoothstep(.30,.60,ripple+.23*t));
 gl_FragColor=vec4(col,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});
 const ridges=[];
 for(let i=0;i<3;i++){
  const mountain=mesh('Sierra'+i);ridges.push(mountain);
  mountain.material=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{layer:{value:i},sun:{value:lightDir}},
  vertexShader:`varying vec3 v;varying vec3 n;varying vec3 ray;
  void main(){v=position;n=normal;vec4 w=modelMatrix*vec4(position,1.);ray=(w.xyz-cameraPosition)*mat3(modelMatrix);gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader:`varying vec3 v;varying vec3 n;varying vec3 ray;uniform float layer;uniform vec3 sun;
  float h(vec2 p){vec3 a=fract(p.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
  float f(vec2 p){vec2 i=floor(p),q=fract(p);q=q*q*(3.-2.*q);return mix(mix(h(i),h(i+vec2(1,0)),q.x),mix(h(i+vec2(0,1)),h(i+1.),q.x),q.y);}
  void main(){
   vec2 p=vec2(v.x+v.z*.91,v.y-.47*v.z);
   vec2 face=vec2(atan(v.z,v.x)*length(v.xz),v.y);
   face.x+=.21*face.y+11.*f(face*.021)+3.3*f(face*.093);
   float ravine=abs(2.*f(face*vec2(.065,.013))-1.);
   float stratum=f(vec2(.032*face.x,.32*face.y+.037*face.x+2.1*ravine));
   float erosion=.59*ravine+.27*stratum+.14*f(.68*face);
   float steep=1.-smoothstep(.1,.76,n.y);
   float grit=.33*f(p*.17)+.31*f(p*.73)+.18*f(p*2.)+.18*f(p*vec2(.55,.092));
   float lit=max(0.,dot(normalize(n),sun));
   float air=pow(max(0.,dot(normalize(ray),sun)),12.);
   float rock=smoothstep(42.,125.,v.y+grit*43.-n.y*24.);
   vec3 albedo=mix(vec3(.05,.071,.047),vec3(.195,.174,.164),max(rock,steep*.69));
   albedo*=.59+.86*erosion+.13*stratum;
   albedo+=vec3(.091,.082,.07)*smoothstep(.38,.74,erosion)*smoothstep(43.,117.,v.y)*lit;
   vec3 c=albedo*(.54+grit*.8+lit*1.3);
   float haze=clamp(.063+.12*layer+.156*smoothstep(130.,770.,length(ray))+.31*exp(-max(v.y,0.)*.026),0.,.83);
   c=mix(c,vec3(.35,.452,.553),haze)+vec3(.83,.50,.27)*air*(.157+.075*layer);
   gl_FragColor=vec4(c,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`});
 }
 const proto=(n:string)=>(biome.getObjectByName(n) as T.Mesh).geometry;
 const bark=new T.MeshLambertMaterial({map:tex('tree_small_02_diff_1k',true),color:0xb8aba1,side:T.DoubleSide});
 const leaves=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,emissive:0x151308});
 // Sample the twig silhouette from the leaf atlas on each 3D cluster.
 const crown=proto('Canopy').toNonIndexed(),coords=[];
 for(let i=0;i<crown.attributes.position.count;i+=3)coords.push(.48,.18,.87,.18,.76,.72);
 crown.setAttribute('uv',new T.Float32BufferAttribute(coords,2));
 leaves.alphaMap=tex('tree_small_02_alpha');leaves.alphaTest=.31;leaves.alphaToCoverage=true;
 // Warm transmission on thin backlit leaves, without lifting dark trunks.
 leaves.onBeforeCompile=s=>{
   s.uniforms.lightAxis={value:lightDir};s.uniforms.dayCycle=dayCycle;
   s.uniforms.breeze=time;
   s.vertexShader='uniform float breeze;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    #ifdef USE_INSTANCING
    float phase=breeze*1.37+dot(instanceMatrix[3].xz,vec2(.13,.17));
    float crownFlex=smoothstep(.8,6.4,position.y);
    transformed.xz+=crownFlex*vec2(.057*sin(phase)+.021*sin(phase*2.31+position.z),.043*cos(phase*1.42+position.x));
    #endif`);
   s.vertexShader='varying float through;uniform vec3 lightAxis;\n'+s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
     vec3 toward=normalize(mvPosition.xyz);
     vec3 beam=normalize(mat3(viewMatrix)*mat3(modelMatrix)*lightAxis);
     through=pow(max(dot(toward,beam),0.),4.5);`);
   s.fragmentShader='varying float through;uniform vec4 dayCycle;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`outgoingLight+=diffuseColor.rgb*vec3(1.119,.941,.435)*through*(1.-dayCycle.y)*(1.-.68*dayCycle.z);
     #include <opaque_fragment>`);
 };
 const fern=new T.MeshStandardMaterial({map:tex('fern_02_diff_1k',true),normalMap:tex('fern_02_nor_gl_1k'),
   normalScale:new T.Vector2(.64,.64),roughness:.68,alphaMap:tex('fern_02_alpha'),alphaTest:.42,
   alphaToCoverage:true,side:T.DoubleSide,color:0xbba878});
 const object=new T.Object3D();
 function group(g:T.BufferGeometry,m:T.Material,n:number,cast:boolean){
   const o=new T.InstancedMesh(g,m,n);o.frustumCulled=false;o.castShadow=cast;o.receiveShadow=true;
   o.instanceMatrix.setUsage(T.DynamicDrawUsage);track.add(o);return o;
 }
 // Bend grass in local space, and vary the wind phase with the placement matrix.
 const herb=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true});
 herb.onBeforeCompile=s=>{
  s.uniforms.wind=time;s.uniforms.sunAxis={value:lightDir};
  s.vertexShader='uniform float wind; uniform vec3 sunAxis; varying vec2 blade;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   vec2 base=instanceMatrix[3].xz;
   float flex=pow(max(position.y,0.),2.);
   float gust=sin(wind*1.67+dot(base,vec2(.38,.71)));
   transformed.x+=flex*(.187*gust+.046*cos(4.2*wind+base.y));
   transformed.z+=flex*.092*gust;
   vec3 eye=normalize((modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz-cameraPosition);
   float transmission=pow(max(0.,dot(eye,mat3(modelMatrix)*sunAxis)),5.);
   blade=vec2(smoothstep(-.04,.275,position.y),transmission);`);
  s.uniforms.dayCycle=dayCycle;
  s.fragmentShader='uniform vec4 dayCycle;varying vec2 blade;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    outgoingLight*=.47+.57*blade.x;
    outgoingLight+=diffuseColor.rgb*vec3(1.06,.844,.435)*blade.x*blade.y*(1.-dayCycle.y)*(1.-.81*dayCycle.z);
    #include <opaque_fragment>`);
 };
 const grass=['Meadow','Oats','Sorrel'].map(id=>group(proto(id),herb,1450,false));
 const meadowTint=[0x8e824c,0xb2a16a,0x67733e,0x9e723e,0x566940].map(v=>new T.Color(v));
 function sow(p:T.Vector3){
  grass.forEach(g=>g.count=0);
  let seed=127;const pick=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  // Sample the exported cross sections, including elevation, rather than placing grass on a flat ring.
  const ground=bank.geometry.attributes.position;
  for(let i=0;i<ground.count-22;i+=22){
   if(noPlants(station[i/22])||bay(station[i/22])>.01)continue;
   if((ground.getX(i+10)-p.x)**2+(ground.getZ(i+10)-p.z)**2>renderQuality.grass**2)continue;
   for(const k of [6,7,9,10,11,12,13,14]){
    seed=7919*(i+k)+113;
    for(let n=0;n<(k===9||k===7?9:5);n++){
     const u=k===7?.47*pick():k===9?.53+.47*pick():pick(),v=pick();
     const at=(a:number)=>ground.getX(a),height=(a:number)=>ground.getY(a),depth=(a:number)=>ground.getZ(a);
     const point=(get:(j:number)=>number)=>T.MathUtils.lerp(T.MathUtils.lerp(get(i+k),get(i+k+1),u),T.MathUtils.lerp(get(i+k+22),get(i+k+23),u),v);
     const idx=Math.floor(pick()*3),g=grass[idx],r=(.56+.93*pick())*(k===7||k===9?.76:1);
     object.position.set(point(at),point(height)-.016,point(depth));object.rotation.y=pick()*6.283;
     object.scale.set(r,r*(.86+.55*pick()),r);object.updateMatrix();
     if(g.count>=g.instanceMatrix.count)continue;
     g.setColorAt(g.count,meadowTint[Math.floor(pick()*meadowTint.length)]);g.setMatrixAt(g.count++,object.matrix);
    }
   }
  }
  for(const g of grass){g.instanceMatrix.needsUpdate=true;if(g.instanceColor)g.instanceColor.needsUpdate=true}
 }
 const ferns=Array.from('abcd',k=>group(proto('fern_02_'+k),fern,256,false));
 const palette=[0x805639,0x9e894c,0x867648,0x83432d,0x677541,0x994c32,0x6d753d].map(v=>new T.Color(v));
 const stones=group(new T.DodecahedronGeometry(1,1),new T.MeshStandardMaterial({map:works.stone,roughness:.94,color:0x817e75}),640,true);
 const posts=group(new T.BoxGeometry(.115,1,.14),new T.MeshLambertMaterial({color:0xdedbd0}),100,true);
 const caps=group(new T.BoxGeometry(.12,.23,.145),new T.MeshLambertMaterial({color:0x212324}),100,false);
 const marks=group(new T.BoxGeometry(.075,.118,.149),new T.MeshBasicMaterial({color:0xffac38}),100,false);
 const forest:number[]=ridges[0].userData.silva;
 const {seeds,nearSites,detailed}=alignForest(forest);
 // Survey the actual rock envelopes. Plants behind these are dormant, not
 // projected onto a hypothetical slope from the original road alignment.
 const rock=surfaceMap(5);
 for(const o of works.strata)if(o.name==='Promontory'||o.name.startsWith('Abutment '))rock.add(o.geometry);
 const cliffTrees:number[]=[];
 for(let j=0;j<works.outcrop.length;j+=6){
  const [x,y,z,r,a,t]=works.outcrop.slice(j,j+6);
  const top=rock.sample(x,z);
  if(Number.isFinite(top)&&Math.abs(y-top)<.15&&top>=terrain.sample(x,z)-.03)cliffTrees.push(x,top,z,r,a,t);
 }
 // Break up bare planar runs in the lower escarpment. Re-project
 // every shrub onto the uppermost *rendered* triangle, never a height
 // inferred by interpolating the nearest mountainside.
 let scree=327701;
 const scatter=()=>((scree=Math.imul(scree,1664525)+1013904223>>>0)/4294967296);
 for(let j=0;j<3250;j++){
  const s=tunnel.start+11+scatter()*(tunnel.end-tunnel.start-22);
  const d=(scatter()>.28?-1:1)*(9.4+22.6*scatter());
  const q=pose(s,d).p;
  const y=rock.sample(q.x,q.z);
  if(!Number.isFinite(y)||y< -1.28||y<terrain.sample(q.x,q.z)-.03)continue;
  const r=.179+.427*scatter()**1.5;
  cliffTrees.push(q.x,y,q.z,r,6.28*scatter(),.531+.282*Math.sin(s*.182)+.22*scatter());
 }
 rock.release();
 const survey=buildSurvey(sites,seeds,detailed,cliffTrees);
 // Old low-poly placeholders stay in the source GLB for compatibility.
 for(const id of ['Abies','Fagus','Populus','Spire','Thicket'])mesh(id).visible=false;
 soilShade.value=rootShade(survey.trees);
 const range=forestRange(),scrubRange=forestRange();
 const lightCrown=sparseCanopy(crown),sparse=sparseCanopy(lightCrown);
 const canopy=forestDraws({track,survey,range,wood:proto('StemVerge'),twig:proto('StemSlope'),mirror:proto('StemMirror'),
  leaf:crown,sparse,echo:sparseCanopy(sparse),bark,leaves});
 const far=hillsideStands(track,survey.trees,lightDir,range,loader);
 const scrub=sparse.clone();
 scrub.computeBoundingBox();scrub.translate(0,-scrub.boundingBox!.min.y-.04,0);
 const undergrowth=group(scrub,transition(leaves,scrubRange,'edge'),768,false);
 undergrowth.layers.enable(7);
 const shade=(s:number,pine:boolean)=>palette[pine?4:Math.floor(s*palette.length)%palette.length];
 const distribute=[groveDraws(track,undergrowth,'Scrub'),...grass.map((o,i)=>groveDraws(track,o,'Grass '+i))];
 const inspectTrees=import.meta.env.DEV&&new URLSearchParams(location.search).has('vegetation');
 if(inspectTrees)void import('./vegetation-debug').then(m=>m.vegetationDebug(track,survey,canopy.sectors,range));
 terrain.release();
 // Small groups of windblown leaves, anchored in the lake coordinate system.
 const fall=new T.BufferGeometry(),edges=[.21,.89,.55,.96,.71,1.14,.76,1.21,.67,1.,.5,.93,.24,.18];
 const outline=[0,.085,0],fan:number[]=[];
 edges.forEach((r,i)=>{
  const a=(i-6.5)*.433;
  outline.push(r*Math.sin(a),Math.abs(Math.sin(a))*.22+.087*(i%2),r*Math.cos(a));
  fan.push(0,i+1,(i+1)%edges.length+1);
 });
 fall.setAttribute('position',new T.Float32BufferAttribute(outline,3));fall.setIndex(fan);fall.computeVertexNormals();
 const blown=new T.InstancedMesh(fall,new T.MeshLambertMaterial({side:T.DoubleSide}),42);
 blown.frustumCulled=false;track.add(blown);
 const flutter=new T.Object3D(),gusts:Array<{p:T.Vector3,station:number,phase:number,size:number}>=[];
 for(let i=0;i<42;i++){
   gusts.push({p:new V(),station:0,phase:-1,size:.047+.043*Math.abs(Math.sin(33.1*i))});
   blown.setColorAt(i,new T.Color([0xae430c,0xe99d25,0x944312,0xd77a16][i%4]));
 }
 function drift(travel:number){
  for(let i=0;i<gusts.length;i++){
   const g=gusts[i],t=(time.value*(.11+.035*(i%3))+.618034*i)%1;
   if(g.phase<0||t<g.phase||Math.abs(travel-g.station)>88){
    const s=travel+5+(i*17.73+Math.floor(time.value)*1.826)%65;
    g.p.copy(pose(s,4.4+Math.sin(i*7.12)*1.3).p);g.station=s;
   }
   g.phase=t;
   flutter.position.copy(g.p);
   flutter.position.x+=Math.sin(i+time.value*1.9)*.62-t*2.7;
   flutter.position.z+=Math.cos(i+time.value*1.3)*.53;
   flutter.position.y=g.p.y+.04+(1-t)*(4.7+i%4)+.13*Math.sin(32*t+i);
   flutter.rotation.set(i+t*10,26*t+i,19*t+i);
   const a=(noPlants(wrap(g.station,length))||bay(wrap(g.station,length))>.01?0:g.size)*Math.min(1,t*7,(1-t)*12);
   flutter.scale.set(a,a*.69,a*.88);flutter.updateMatrix();blown.setMatrixAt(i,flutter.matrix);
  }
  blown.instanceMatrix.needsUpdate=true;
 }
 // Only ground clutter uses a small reusable buffer. Trees keep permanent
 // transforms and a separate distance stream shared by every camera.
 let count=0,last=new V(1e5,0,0),lastPreset:typeof renderQuality|undefined;
 function update(p:T.Vector3,dt:number,travel:number){
   time.value+=dt;drift(travel);
   canopy.update(p,renderQuality.msaa);
   scrubRange.observer.value.set(p.x,p.z);
   scrubRange.limits.value.set(renderQuality.scrub*.62,renderQuality.scrub-3,1e4,2e4);
   if(lastPreset===renderQuality&&last.distanceToSquared(p)<6.25)return;
   lastPreset=renderQuality;
   last.copy(p);sow(p);count=0;
   for(const m of [undergrowth,stones,...ferns,posts,caps,marks])m.count=0;
   const shrub=(x:number,y:number,z:number,a:number,t:number,r:number)=>{
    if((p.x-x)**2+(p.z-z)**2>renderQuality.scrub**2||undergrowth.count>=undergrowth.instanceMatrix.count)return;
    object.position.set(x,y,z);object.rotation.y=a;object.scale.set(1.32*r,r,r*.94);
    object.updateMatrix();undergrowth.setColorAt(undergrowth.count,shade(Math.abs((t*5)%1),t<.48));
    undergrowth.setMatrixAt(undergrowth.count++,object.matrix);
   };
   for(let i=0;i<sites.length;i+=7){
    const x=sites[i],y=sites[i+1],z=sites[i+2],kind=sites[i+3],r=sites[i+4]*(kind?1.54:1.),t=sites[i+6];
    if((p.x-x)**2+(p.z-z)**2>Math.max(renderQuality.scrub,renderQuality.ferns)**2)continue;
    if(!kind||t<.38)shrub(x,y,z,sites[i+5],t,(.21+.44*t)*(y<-.12?.56:1.));
    if(kind&&(p.x-x)**2+(p.z-z)**2<renderQuality.ferns**2){
     object.position.set(x,y,z);object.rotation.y=sites[i+5];object.scale.set(r*1.18,r*(.94+t*.19),r*1.18);object.updateMatrix();
     const a=ferns[kind-1];if(a.count<a.instanceMatrix.count)a.setMatrixAt(a.count++,object.matrix);
    }
    if(t<.74&&stones.count<stones.instanceMatrix.count){
     object.rotation.y=sites[i+5];
     object.position.set(x,y-.047,z);object.scale.set(.087+r*.096,.082+t*.289,.107+r*.089);
     object.updateMatrix();stones.setMatrixAt(stones.count++,object.matrix);
    }
    count++;
   }
   for(let j=0;j<nearSites.length;j+=6){
     const x=nearSites[j],y=nearSites[j+1],z=nearSites[j+2],t=nearSites[j+5];
     if(y>14.5||t>.57)continue;
     shrub(x,y,z,nearSites[j+4],t,.24+t*.74);
   }
   object.scale.setScalar(1);
   const spacing=length/69;
   for(let i=Math.floor(travel/spacing)-6;i<Math.floor(travel/spacing)+7;i++){
    const place=wrap(i*spacing+7,length);
    if(hardShoulder(place)||bay(place)>.01)continue;
    const q=pose(place,-4.83,.39);object.rotation.y=q.yaw;
    for(const o of [posts,caps,marks]){
     object.position.copy(q.p);if(o!==posts)object.position.y+=.31;
     object.updateMatrix();o.setMatrixAt(o.count++,object.matrix);
    }
   }
   for(const refresh of distribute)refresh(p);
   for(const m of [stones,...ferns,posts,caps,marks]){
    if(m.count>m.instanceMatrix.count)throw Error('Verge batch over capacity');
    m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;
    m.computeBoundingSphere();m.computeBoundingBox();m.frustumCulled=true;
   }
 }
 const stands={update,survey,sectors:canopy.sectors,batches:canopy.batches,range,stats:()=>({count,grass:grass.map(g=>g.count),
   trees:canopy.stats().count,near:[canopy.stats().high,canopy.stats().mid],lod:canopy.stats(),far:survey.trees.length,passes})};
 const skyline=new T.Group();
 const sky=new T.Mesh(new T.SphereGeometry(1200,48,24),new T.ShaderMaterial({
  uniforms:{dome:{value:null},loaded:{value:0},sun:{value:lightDir}},side:T.BackSide,depthWrite:false,
  vertexShader:'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec3 dir;uniform sampler2D dome;uniform float loaded;uniform vec3 sun;
  void main(){vec3 v=normalize(dir);float a=max(0.,dot(v,sun));
   vec2 uv=vec2(fract(atan(v.z,-v.x)*.159154943+.5+.121),asin(v.y)*.318309886+.5);
   vec3 cloud=min(vec3(2.35),texture2D(dome,uv).rgb);
   vec3 c=mix(vec3(1.06,1.06,1.03),vec3(.154,.312,.525),smoothstep(.025,.67,v.y))*(.65+cloud*.63*loaded);
   c+=vec3(1.,.69,.38)*(pow(a,15.)*.8+pow(a,196.)*1.64+smoothstep(.99994,.99998,a)*38.+pow(a,2200.)*3.);
   gl_FragColor=vec4(c,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`}));
 // Soft aureole in scene space. Opaque branches, pillars and terrain mask the glow.
 const aureole=new T.Mesh(new T.PlaneGeometry(205,205),new T.ShaderMaterial({
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 v;void main(){float d=length(v-.5);
  gl_FragColor=vec4(vec3(1.,.655,.258),.48*pow(max(0.,1.-d*2.),3.)+.39*exp(-d*25.)+.81*(1.-smoothstep(.015,.022,d)));}`
 }));
 aureole.position.copy(lightDir).multiplyScalar(180);aureole.lookAt(0,0,0);skyline.add(aureole);
 // Let the opaque car and road fill depth first. On the cockpit camera
 // most mountain and sky pixels would otherwise be overwritten immediately.
 ridges.forEach((r,i)=>r.renderOrder=22+i);
 sky.name='Sky';sky.renderOrder=29;skyline.add(sky);
 duskSky(sky.material);
 applyLandscape(water.material as T.ShaderMaterial,ridges,far);
 const shorelinePins=embers(track,pose,length);
 shapeHeadlamps(track);
 const wetView=wetReflection(track,[sky,...ridges,...far,posts,marks,shorelinePins,...works.strata]);
 function trimLight(sun:number){
  (litter.material as T.MeshStandardMaterial).emissive.setRGB(.081*sun,.023*sun,.002*sun);
  canopy.shade(sun);(undergrowth.material as T.MeshLambertMaterial).emissive.setHex(0x100c04).multiplyScalar(sun);
  marks.material.color.setRGB(.93+.79*dayCycle.value.y,.47+.21*dayCycle.value.y,.053+.087*dayCycle.value.y);
 }
 // The reflection layer deliberately excludes the vehicle, water and undersides of the bank.
 const mirrorEye=new T.PerspectiveCamera(),ahead=new V(),up=new V();
 const shoreline=bank.clone();shoreline.geometry=bank.geometry.clone();
 const y=shoreline.geometry.attributes.position;
 const ix=shoreline.geometry.index!,dry=[];
 for(let i=0;i<ix.count;i+=3){
  const a=ix.getX(i),b=ix.getX(i+1),c=ix.getX(i+2);
  if(Math.max(y.getY(a),y.getY(b),y.getY(c))>-1.52)dry.push(a,b,c);
 }
 shoreline.geometry.setIndex(dry);
 for(let i=0;i<y.count;i++)y.setY(i,Math.max(-1.52,y.getY(i)));
 shoreline.layers.set(6);track.add(shoreline);
 for(const o of [sky,...ridges,...far])o.layers.enable(6);
 mirrorEye.layers.set(6);
 let passes=0;
 let refreshAt=-1,insideRock=false;
 const outside=[...ridges,...far,bank,sky,water,shoreline,litter,drifts];
 function enclosure(depth:number){
  // Even the longest outer-to-inner chord of this bend is shorter than
  // 160 metres. Exclude only the distant terrain, never the road or trim.
  const hidden=depth>162;
  if(hidden===insideRock)return;
  insideRock=hidden;
  for(const o of outside)o.visible=!hidden;
  if(!hidden)refreshAt=-1;
 }
 function reflect(renderer:T.WebGLRenderer,scene:T.Scene,eye:T.PerspectiveCamera,roadDrawn=false,force=false){
  const now=performance.now();
  if(mirror.width!==renderQuality.water){mirror.setSize(renderQuality.water,Math.round(renderQuality.water*.5625));refreshAt=-1;}
  const gl=renderer.getContext() as WebGL2RenderingContext;
  if(test&&issued&&gl.getQueryParameter(test,gl.QUERY_RESULT_AVAILABLE)){
   const on=!!gl.getQueryParameter(test,gl.QUERY_RESULT);
   if(on&&!visibleLake)refreshAt=-1;
   visibleLake=on;issued=false;
  }
  if(!force&&(now<refreshAt||refreshAt>0&&(!visibleLake&&now<refreshAt+128||roadDrawn&&now<refreshAt+16)))return;
  refreshAt=now+renderQuality.rate;
  const target=renderer.getRenderTarget(),refresh=renderer.shadowMap.autoUpdate,dirty=renderer.shadowMap.needsUpdate;
  const plane=new V(0,1,0).applyQuaternion(track.quaternion);
  mirrorEye.position.copy(eye.position);
  mirrorEye.position.addScaledVector(plane,-2*(eye.position.dot(plane)-track.position.dot(plane)+1.5));
  eye.getWorldDirection(ahead).reflect(plane);
  up.set(0,1,0).applyQuaternion(eye.quaternion).reflect(plane);
  mirrorEye.up.copy(up);mirrorEye.lookAt(ahead.add(mirrorEye.position));
  mirrorEye.projectionMatrix.copy(eye.projectionMatrix);
  mirrorEye.projectionMatrixInverse.copy(eye.projectionMatrixInverse);mirrorEye.updateMatrixWorld();
  // Keep the reflected image anchored to the sampled world, even on a
  // frame where only the car-relative transform has moved.
  water.updateWorldMatrix(true,false);
  reflectionVP.multiplyMatrices(mirrorEye.projectionMatrix,mirrorEye.matrixWorldInverse).multiply(water.matrixWorld);
  renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=false;
  try{renderer.setRenderTarget(mirror);renderer.clear();renderer.render(scene,mirrorEye);passes++}
  finally{renderer.setRenderTarget(target);renderer.shadowMap.autoUpdate=refresh;renderer.shadowMap.needsUpdate=dirty}
 }
 // Render only the surroundings. The three physical glass inserts are excluded to prevent recursion.
 function rearViews(gl:T.WebGLRenderer,world:T.Scene,carMeshes:T.Mesh[]){
  for(const o of [sky,water,bank,asphalt,...ridges,...far,posts,caps,marks,stones])o.layers.enable(7);
  // All three mirrors face backwards. Reprojecting the driver's forward
  // reflection there caused hard seams across the lake as the eye turned.
  // The fixed car rig lets them share one shallow rear-facing reflection.
  const rearLake=new T.WebGLRenderTarget(320,128,{type:T.HalfFloatType});
  const rearSky=new T.PerspectiveCamera(56,2.5,.16,1450);
  rearSky.layers.set(8);
  for(const o of [sky,shoreline,...ridges,...far])o.layers.enable(8);
  rearSky.position.set(0,-4.08,-.19);
  rearSky.up.set(0,-1,0);rearSky.lookAt(0,-3.952,-1.19);
  rearSky.updateMatrixWorld();
  const rearVP=new T.Matrix4().multiplyMatrices(rearSky.projectionMatrix,rearSky.matrixWorldInverse);
  let lakeTravel=-1,lastLake=-1,lakeSky=-1;
  const frustum=new T.Frustum(),vp=new T.Matrix4(),dir=new V();
  const views=['fixed_4_17','doorL_4_18','doorR_4_19'].map((name,i)=>{
   const surface=carMeshes.find(m=>m.name===name)!;
   const g=surface.geometry;g.computeBoundingBox();
   const local=g.boundingBox!.getCenter(new V()),size=g.boundingBox!.getSize(new V());
   const original=surface.material;
   const rt=new T.WebGLRenderTarget(i?240:480,i?128:144,{type:T.HalfFloatType});
   const eye=new T.PerspectiveCamera(i?37:21,i?1.91:3.65,.1,1450);eye.layers.set(7);
   // The glass is a curved insert with atlas UVs. Use its object-space bounds instead.
   const glass=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{frame:{value:rt.texture},origin:{value:local},extent:{value:size}},
    vertexShader:`varying vec2 coords;uniform vec3 origin,extent;
     void main(){coords=.5+(position.xy-origin.xy)/extent.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform sampler2D frame;varying vec2 coords;
     void main(){vec2 q=coords-.5;vec2 sampleUV=.5+vec2(-q.x,q.y)*(.935+.12*dot(q,q));
     vec3 c=texture2D(frame,sampleUV).rgb;
     c*=vec3(.89,.95,1.)*(.97-.44*dot(q,q));
     gl_FragColor=vec4(c+vec3(.012,.016,.021),1.);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
     }`});
   return {surface,local,original,rt,eye,glass,count:0,last:-1,sign:i===0?0:i===1?1:-1};
  });
  function enable(on:boolean){lastLake=-1;for(const v of views){v.surface.material=on?v.glass:v.original;v.last=-1}}
  function update(eye:T.PerspectiveCamera,scenic:boolean,travel:number){
   if(scenic)return;
   eye.updateMatrixWorld();vp.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse);frustum.setFromProjectionMatrix(vp);
   const now=performance.now(),target=gl.getRenderTarget(),refresh=gl.shadowMap.autoUpdate,dirty=gl.shadowMap.needsUpdate;
   gl.shadowMap.autoUpdate=false;gl.shadowMap.needsUpdate=false;
   try{
    // Draw a newly visible mirror immediately. Thereafter service the
    // oldest visible insert first so they do not spike on the same frame.
    let painted=false;
    const queue=[...views].sort((a,b)=>a.last-b.last);
    for(const v of queue){
     v.surface.updateWorldMatrix(true,false);
     if(!frustum.intersectsObject(v.surface)){v.last=-1;continue}
     if(v.last>=0&&now-v.last<renderQuality.mirrors&&travel!==0)continue;
     if(v.last>=0&&travel===0&&now-v.last<50)continue;
     if(v.last>=0&&painted)continue;
     painted=true;
     if(!insideRock&&(lastLake<0||lakeSky!==sky.material.uniforms.loaded.value||
        (now-lastLake>=Math.max(145,renderQuality.mirrors*5)&&Math.abs(lakeTravel-travel)>.85))){
       const normal=new V(0,1,0).applyQuaternion(track.quaternion);
       rearSky.position.set(0,1.08,-.19);rearSky.position.addScaledVector(normal,-2*(rearSky.position.dot(normal)-track.position.dot(normal)+1.5));
       rearSky.up.set(0,1,0).reflect(normal);
       rearSky.lookAt(new V(0,-.11,-1).reflect(normal).add(rearSky.position));rearSky.updateMatrixWorld();
       water.updateWorldMatrix(true,false);
       rearVP.multiplyMatrices(rearSky.projectionMatrix,rearSky.matrixWorldInverse).multiply(water.matrixWorld);
       gl.setRenderTarget(rearLake);gl.clear();gl.render(world,rearSky);
       lastLake=now;lakeTravel=travel;lakeSky=sky.material.uniforms.loaded.value;
     }
     projection.value=rearVP;reflected.value=rearLake.texture;
     v.eye.position.copy(v.local).applyMatrix4(v.surface.matrixWorld);
     dir.set(v.sign*.35,v.sign?-.115:-.068,-1).applyQuaternion(v.surface.getWorldQuaternion(new T.Quaternion()));
     v.eye.lookAt(dir.add(v.eye.position));
     gl.setRenderTarget(v.rt);gl.clear();gl.render(world,v.eye);v.count++;v.last=now;
    }
   }finally{
    projection.value=reflectionVP;reflected.value=mirror.texture;
    gl.setRenderTarget(target);gl.shadowMap.autoUpdate=refresh;gl.shadowMap.needsUpdate=dirty;
   }
  }
  return {enable,update,stats:()=>views.map(v=>v.count)};
 }
 // Off-screen views use linear colour and only the lights on their layer.
 // Queue just the visible environment materials, never the whole cockpit.
 function warmViews(renderer:T.WebGLRenderer,world:T.Scene){
  const target=renderer.getRenderTarget(),subset=new T.Group();
  const eye=new T.PerspectiveCamera();
  eye.layers.set(7);
  for(const group of [track,skyline])group.traverse(o=>{
   if((o as T.Mesh).isMesh&&o.layers.test(eye.layers))subset.children.push(o);
  });
  try{
   renderer.setRenderTarget(mirror);
   return renderer.compileAsync(subset,eye,world);
  }finally{renderer.setRenderTarget(target);}
 }
 return {loaded,track,skyline,wetView,aureole,trimLight,pose,length,works,stands,enclosure,survey:{sites,seeds,nearSites,station},reflect,rearViews,warmViews,skyMaterial:sky.material};
}

export function testDrive(scene:T.Scene,camera:T.PerspectiveCamera,renderer:T.WebGLRenderer,route:T.Group,biome:T.Group,instrument:T.BufferGeometry,carMeshes:T.Mesh[],grip:T.Group,vehicle:Vehicle,audio:Soundstage,dispatch:(a:Action)=>unknown,enter:(active:boolean)=>void){
 const seating=seatCamera(vehicle);
 let course:ReturnType<typeof circuit>;
 let lastShade=0;
 let guided=0,braking=false,gasInput=0,brakeInput=0,external=false;
 let exitAction=()=>{};
 const sim=new Powertrain((cue,s)=>audio.transmission(cue,s,sim.rpm,sim.exhaust,sim.combustion));
 const climate=new Conditions();
 const water=new Droplets((up,seconds,wet)=>audio.sweep(up,seconds,wet));
 let illumination:ReturnType<typeof roadIllumination>;
 let lampState=0,autoLit=false,lastBeam=false,armAuto=false;
 function atmosphere(wet?:number){
  climate.reset(vehicle.road,wet,course?wrap(travel,course.length):0);
  lampState=0;armAuto=true;
  water.reset(climate.rain,speed,dropScale());
 }
 function motion(){return {active,speed,gear,rpm,scenic,external,paused,gas:gasInput,brake:brakeInput,
   station:active&&course?wrap(travel,course.length):0,combustion:sim.combustion,electric:sim.electric,regen:sim.regen,
   throttle:sim.throttle,load:sim.load,exhaust:sim.exhaust,cut:sim.cut,blip:sim.blip,
   engineBrake:sim.engineBrake,mode:vehicle.road.mode,rain:climate.rain,wet:climate.wet,tunnel:climate.tunnel};}
 function paddle(direction:1|-1,showcase=false){return sim.request(direction,vehicle.road.mode,true,showcase);}
 function shifting(){return !!sim.shift;}
 function brake(on:boolean){braking=on;if(on){pressed.clear();guide=null;pause(false);}}
 function viewpoint(id:string){
   const startYaw=clamp(lookX+autoYaw,-1.82,1.82),startPitch=lookY;
   setScenic(id==='scenic');
   glance=id==='leftGlass'?1:id==='rightGlass'?-1:0;
   lookX=startYaw;lookY=startPitch;orient=true;
 }

 // Auto showcase supplies normalized inputs to the same steering, audio and
 // vehicle integrator as the pedals. Returning to manual clears every input.
 const roadGloss=roadProbe(renderer,scene);
 let directRoad:(()=>void)|undefined;
 function releasePilot(){guide=null;pressed.clear();braking=false;autoUntil=autoYaw=0;}
 function place(distance:number,velocity:number,stage?:number,across=-1.53,waterFilm?:number){
   if(!active)return;
   travel=distance;speed=velocity;offset=across;heading=steer=guided=0;
   gear=stage??(speed>42?5:speed>31?4:speed>22?3:speed>15?2:1);
   sim.reset(speed,gear,vehicle.road.mode);rpm=sim.rpm;
   seating.reset(speed,gear);hands.finger(0,0,0);atmosphere(waterFilm);
   autoYaw=lookX=lookY=0;previewUntil=0;
   pause(false);
 }
 let guide:{gas:number,brake:number,turn:number}|null=null;
 function pilot(gas:number,brake:number,turn:number,yaw=0){
  guide={gas,brake,turn};lookX=yaw;autoUntil=autoYaw=0;
 }
 function splice(metres:number){if(active)travel+=metres;}
 function follow(time:number,yaw=0,social=false){
  const {gas,brake,turn}=targetDrive(time,sim,vehicle.road,travel,climate.wet,offset,heading,social);
  pilot(gas,brake,turn,yaw);
 }
 let rear:ReturnType<ReturnType<typeof circuit>['rearViews']>|undefined;
 let active=false,paused=false,speed=0,travel=0,offset=0,heading=0,steer=0,rpm=900,gear=1;
 const pressed=new Set<string>();
 const rainfall=wetGlass(renderer,water,carMeshes);
 const lens=drivingLens(renderer,rainfall);
 let angularSpeed=0,roadAngle=0;
 const runningGear:T.Object3D[]=[],culled:T.Object3D[]=[];
 scene.traverse(o=>{
  if(['rim','brakes'].includes(o.userData.assembly)||carMeshes.includes(o as T.Mesh)&&/^(wheel|brakes|rim)_/.test(o.name))runningGear.push(o);
 });
 function draw(){
  // The cabin and closed arches occlude the running gear. Do not submit
  // the detailed rotor and spokes in this one pass, including its shadows.
  // Spin is still updated and the inset, open-door and exterior keep it.
  if(!priming&&!external&&!scenic&&!vehicle.positions.doorL&&!vehicle.positions.doorR){
   for(const o of runningGear)if(o.visible){o.visible=false;culled.push(o);}
  }
  try{
   lens.render(scene,camera,sunVector.subVectors(daylight.position,daylight.target.position).normalize(),paused?0:speed,paused?0:angularSpeed,external,climate.exposure);
  }finally{
   for(const o of culled)o.visible=true;
   culled.length=0;
  }
 }
 const surface=document.querySelector('canvas')!;
 let lookX=0,lookY=0,autoYaw=0,autoUntil=0,side=1,previewUntil=0;
 let pinned=0,scenic=false,glance=0,orient=false;
 function setScenic(value:boolean){
   external=false;scenic=value;center();
   for(const id of ['liveScenic','scenic']){
    el(id).textContent=scenic?'驾驶席 · H':'观景 · H';
    el(id).setAttribute('aria-pressed',String(scenic));
   }
 }
 el('liveScenic').onclick=el('scenic').onclick=()=>vehicle.execute({tool:'set_camera',arguments:{view:scenic?'inside':'scenic'}});
 function pin(value:number){
  pinned=value;
  el('livePin').textContent=value===0?'侧窗 · B':value===1?'主驾近景':'副驾近景';previewUntil=0;
  document.querySelectorAll<HTMLButtonElement>('[data-pin]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.pin)===value)));
 }
 document.querySelectorAll<HTMLButtonElement>('[data-pin]').forEach(b=>b.onclick=()=>pin(Number(b.dataset.pin)));
 let drag:{id:number,x:number,y:number}|null=null;
 el('livePin').onclick=()=>pin(pinned===0?1:pinned===1?-1:0);
 function center(){glance=lookX=lookY=autoYaw=autoUntil=0;drag=null;orient=false;}
 function showWindow(name:string){
   if(!active||document.body.classList.contains('touring'))return;
   side=name==='windowL'?1:-1;
   previewUntil=3.55;
   if(!scenic&&speed<.1&&!drag)autoUntil=2.2;
 }
 surface.addEventListener('pointerdown',e=>{
   if(!active||!e.isPrimary||e.button!==0)return;
   surface.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY};
   lookX+=autoYaw;autoYaw=glance=0;orient=false;
 });
 surface.addEventListener('pointermove',e=>{
   if(!active||drag?.id!==e.pointerId)return;
   const scale=3.7/surface.clientWidth;
   lookX=clamp(lookX-(e.clientX-drag.x)*scale,-1.82,1.82);
   lookY=clamp(lookY-(e.clientY-drag.y)*scale,-.47,.49);
   drag.x=e.clientX;drag.y=e.clientY;
 });
 surface.addEventListener('lostpointercapture',()=>drag=null);
 surface.addEventListener('dblclick',center);
 el('centerView').onclick=center;
 const preview=new T.PerspectiveCamera(60,1.6,.02,450);
 function inset(renderer:T.WebGLRenderer,left:number,right:number){
   const label=el('windowView');
   if(document.body.classList.contains('touring')||!active||(!pinned&&previewUntil<=0)){label.hidden=true;return;}
   if(previewUntil<=0)side=pinned;
   const width=surface.clientWidth,height=surface.clientHeight;
   const w=Math.floor(Math.min(pinned?428:375,width*(pinned?.43:.39))),h=Math.round(w*.62);
   const x=side>0?15:width-w-15,y=guide?Math.round(height*.15):height-h-15;
   label.style.top=height-y-h+'px';
   label.hidden=false;
   label.style.left=x+'px';label.style.width=w+'px';label.style.height=h+'px';
   label.textContent=(side>0?'主驾':'副驾')+'车窗　'+Math.round((side>0?left:right)*100)+'%';
   // A glance through the moving glass from the same seat. Never
   // mount the inset outside the car, including with the door open.
   preview.position.copy(camera.position);
   preview.lookAt(.343+side*.9,.834,.046);
   preview.fov=side>0?65:39;
   preview.aspect=w/h;preview.updateProjectionMatrix();
   // This is the same instant as the main view. Reuse the sun map we just
   // rendered instead of drawing all of the trees a second time.
   const shadows=renderer.shadowMap,refresh=shadows.autoUpdate,dirty=shadows.needsUpdate;
   shadows.autoUpdate=false;shadows.needsUpdate=false;
   try{
    lens.renderSide(scene,preview,x,y,w,h);
   }finally{
    shadows.autoUpdate=refresh;shadows.needsUpdate=dirty;
   }
 }
 const sun=new T.HemisphereLight(0xe4efff,0x988569,1.43);
 // Car is stationary in render space. Rotate sunlight with the road, so its
 // shadows don't turn across a facade as the player steers around a bend.
 const daylight=new T.DirectionalLight(0xffdfb4,7.18);
 daylight.castShadow=true;
 daylight.shadow.camera.layers.enable(10);
 daylight.shadow.mapSize.set(renderQuality.shadow,renderQuality.shadow);
 Object.assign(daylight.shadow.camera,{left:-38,right:38,top:37,bottom:-37,near:1,far:215});
 daylight.shadow.camera.updateProjectionMatrix();
 daylight.shadow.normalBias=.022;daylight.shadow.bias=-.00005;
 daylight.shadow.radius=2.52;
 const solarDirection=lightDir.clone().multiplyScalar(106);
 const vertical=new V(0,1,0);
 daylight.target.position.set(0,0,28);
 const driveGroup=new T.Group();scene.add(driveGroup);driveGroup.visible=false;
 const blades=wiperRig(driveGroup);
 const airRain=precipitation(driveGroup);
 let crossings=0;
 const skylight=new T.PointLight(0xd4e8ff,.58,1.48,2);
 skylight.position.set(.305,1.14,.002);
 // Local bounce from the sill, kept short so there is no additional light on the road.
 const sill=new T.PointLight(0xffc8a3,.18,.84,2);
 sill.position.set(.365,.824,-.026);
 driveGroup.add(sill);
 driveGroup.add(sun,daylight,daylight.target,skylight);
 // Integrate scattering at depth-tested slices. Shadow comparisons use the live sun map.
 for(const source of [sun,daylight]){source.layers.enable(6);source.layers.enable(7);source.layers.enable(8);source.layers.enable(9);}
 const invView=new T.Matrix4(),invP=new T.Matrix4(),sunVector=new V();
 const shafts=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  uniforms:{zMap:{value:null},sunVP:{value:daylight.shadow.matrix},invView:{value:invView},invP:{value:invP},source:{value:sunVector}},
  vertexShader:`uniform mat4 invView,invP,sunVP;varying vec3 shadow,ray;varying float weight;
   void main(){
    float i=float(gl_InstanceID);float z=1.9+.63*i+.061*i*i;
    vec4 eye=invP*vec4(position.xy,0.,1.);eye=vec4(eye.xyz*(-z/eye.z),1.);
    vec4 at=invView*eye;ray=at.xyz-cameraPosition;
    shadow=(sunVP*at).xyz;weight=(.71+i*.165)*exp(-z*.057);
    gl_Position=projectionMatrix*eye;
   }`,
  fragmentShader:`precision highp sampler2DShadow;
   uniform sampler2DShadow zMap;uniform vec3 source;varying vec3 shadow,ray;varying float weight;
   void main(){
    float mu=max(dot(normalize(ray),source),0.);
    float bright=texture(zMap,shadow-vec3(0.,0.,.00016));
    float phase=.00053+.008*pow(mu,8.)+.031*pow(mu,30.)+.018*pow(mu,140.);
    gl_FragColor=vec4(1.,.732,.426,weight*phase*bright);
   }`});
 const air=new T.InstancedMesh(new T.PlaneGeometry(2,2),shafts,16);
 air.frustumCulled=false;air.renderOrder=-2;driveGroup.add(air);
 air.onBeforeRender=(_,__,eye)=>{
  shafts.uniforms.zMap.value=daylight.shadow.map?.depthTexture;
  invView.copy(eye.matrixWorld);invP.copy(eye.projectionMatrixInverse);
  sunVector.subVectors(daylight.position,daylight.target.position).normalize();
 };
 const hands=gloveRig(grip,scene);
 let focus=0,down=0,azimuth=0,shoulder=0;
 function detail(zoom=0,pitch=0,yaw=0,macro=0){focus=zoom;down=pitch;azimuth=yaw;shoulder=macro;}
 const calm=matchMedia('(prefers-reduced-motion: reduce)');
 const panel=cluster();
 optics.dashScreen.value=panel.map;
 const display=new T.Mesh(instrument,new T.MeshBasicMaterial({map:panel.map,toneMapped:false}));
 display.position.set(.343,.792,.465);display.rotation.y=Math.PI;display.rotation.x=.28;
 scene.add(display);display.visible=false;
 function instruments(lights:number){
  return panel.draw(speed,gear,rpm,lights,active?0:selfCheck,vehicle,active,active?climate.dark:0,sim.electric-sim.regen,sim.combustion);
 }
 let selfCheck=0,wasInside=false;
 let testPanel=false;
 function checkInstruments(){testPanel=true;}
 function dashboard(inside:boolean,dt:number,lights:number,atWheel=true,angle=0){
  if(active){display.visible=true;return false;}
  hands.finger(0,0,0);
  hands.pose(angle,!inside||!atWheel,seating.preferences.driver);
  display.visible=inside;
  if(!inside){wasInside=false;testPanel=false;selfCheck=0;return false;}
  if(testPanel||!wasInside&&!document.body.classList.contains('touring'))selfCheck=1.25;
  testPanel=false;
  wasInside=true;
  selfCheck=Math.max(0,selfCheck-dt);
  rpm=selfCheck>0?7800*Math.sin(Math.PI*selfCheck/1.25):vehicle.idleRPM;
  return instruments(lights);
 }
 const fog=new T.Fog(0xa49e90,22,186);
 const fields=['roadMode','roadShift','roadTime','roadRain','roadWiper','roadLamp'].map(k=>el(k) as HTMLInputElement);
 const [modeField,shiftField,timeField,rainField,wiperField,lampField]=fields;
 modeField.onchange=()=>dispatch(action('set_drive_mode',{mode:modeField.value}));
 shiftField.onchange=()=>dispatch(action('set_transmission',{mode:shiftField.value}));
 timeField.oninput=()=>dispatch(action('set_time',{time:+timeField.value/100}));
 rainField.oninput=()=>dispatch(action('set_rain',{intensity:+rainField.value/100}));
 wiperField.onchange=()=>dispatch(action('set_wiper',{speed:wiperField.value}));
 lampField.onchange=()=>dispatch(lampField.value==='off'?action('set_headlights',{enabled:false}):action('set_beam',{beam:lampField.value}));
 el('gearDown').onclick=()=>dispatch(action('shift_gear',{direction:'down'}));
 el('gearUp').onclick=()=>dispatch(action('shift_gear',{direction:'up'}));
 function readSelections(){
  if(!document.body.classList.contains('roadPanel'))return;
  const q=vehicle.road,values=[q.mode,q.transmission,String(Math.round(100*q.time)),String(Math.round(100*q.rain)),q.wiper,vehicle.targets.lights?q.beam:'off'];
  for(const [i,input] of fields.entries())if(input.value!==values[i])input.value=values[i];
  const direct=q.mode==='electric';
  if(shiftField.disabled!==direct)shiftField.disabled=direct;
  for(const id of ['gearDown','gearUp']){
   const b=el(id) as HTMLButtonElement;
   if(b.disabled!==direct)b.disabled=direct;
  }
  const time=skyName(q.time),rain=values[3]+'%';
  if(timeField.nextElementSibling!.textContent!==time)timeField.nextElementSibling!.textContent=time;
  if(rainField.nextElementSibling!.textContent!==rain)rainField.nextElementSibling!.textContent=rain;
 }
 const actions:Record<string,string>={KeyW:'gas',ArrowUp:'gas',KeyS:'brake',ArrowDown:'brake',Space:'brake',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right'};
 function pause(value:boolean){
  paused=value;pressed.clear();
  el('pause').textContent=value?'继续试驾':'暂停';
  el('roadPause').textContent=value?'继续':'暂停';
  document.body.classList.toggle('roadPaused',value&&active&&!priming);
 }
 function reset(){
   braking=false;gasInput=brakeInput=0;center();previewUntil=0;el('windowView').hidden=true;
   sim.reset(0,1,vehicle.road.mode);seating.reset();hands.finger(0,0,0);
   speed=travel=heading=steer=guided=0;offset=-1.53;gear=1;rpm=900;pause(false);atmosphere();
 }
 const indoor=scene.environment;
 let outdoor:T.Texture|null=null,skyReady:Promise<void>|undefined;
 function buildRoad(){
  if(!course){
    course=circuit(route,biome);
    illumination=roadIllumination({sun,daylight,skylight,sill,scene,fog,air,lightDir},course.pose,course.works,course.aureole);
    rear=course.rearViews(renderer,scene,carMeshes);driveGroup.add(course.track,course.skyline);
    // Use the actual sky dome as the reflection source. Keep the studio
    // environment intact, and turn the daylight probe with the fixed road.
    const probe=new T.Scene();
    probe.add(course.skyline.getObjectByName('Sky')!.clone());
    const generator=new T.PMREMGenerator(renderer);
    const initial=generator.fromScene(probe,.03);outdoor=initial.texture;
    generator.dispose();
    const skyMaterial=course.skyMaterial;
    skyReady=new HDRLoader().loadAsync('./assets/kloppenheim_03_puresky_2k.hdr').then(hdr=>{
     hdr.wrapS=T.RepeatWrapping;
     skyMaterial.uniforms.dome.value=hdr;skyMaterial.uniforms.loaded.value=1;
     const pm=new T.PMREMGenerator(renderer);
     const next=pm.fromScene(probe,.025);
     pm.dispose();
     initial.dispose();outdoor=next.texture;
     if(active)scene.environment=outdoor;
    }).catch(()=>console.warn('Driving with procedural sky'));
    el('routeLength').textContent=(course.length/1000).toFixed(2)+' km';
  }
 }
 let warming:Promise<unknown>|undefined;
 function warm(){
  if(warming||active)return warming;
  buildRoad();
  // Compile the road and cockpit variants without entering drive mode, opening
  // audio, or moving the visitor's camera. Three snapshots the variants before
  // returning a promise. The showroom can keep rendering while the GPU works.
  const lights=scene.children.filter((o):o is T.DirectionalLight=>o instanceof T.DirectionalLight&&o.castShadow);
  const before=scene.environment,atmosphere=scene.fog,hasDisplay=display.visible;
  try{
   driveGroup.visible=display.visible=true;
   scene.fog=fog;scene.environment=outdoor;
   lights.forEach(o=>o.castShadow=false);rear?.enable(true);
   warming=Promise.all([course.warmViews(renderer,scene),course.wetView.warm(renderer,scene),lens.warm(scene,camera)]).catch(()=>undefined);
  }finally{
   driveGroup.visible=false;display.visible=hasDisplay;
   scene.fog=atmosphere;scene.environment=before;
   lights.forEach(o=>o.castShadow=true);rear?.enable(false);
  }
  return warming;
 }
 let priming=false;
 async function prime(beforeRehearsal?:()=>void){
  // Warm a real depth/bloom pass, the planar reflections and the side view.
  // The temporary target is never displayed. Restore the showroom before
  // handing controls to the visitor. No microphone or speaker is opened.
  // The cluster uses different output and shadow settings in the showroom.
  // Compile that actual material while the indoor lights are still selected.
  const indoorPanel=renderer.compileAsync(display,camera,scene);
  // Indoor light counts, fog and the shadowed key differ from the road.
  // Include both morph variants. Warming only the gauge left a first-use stall.
  const indoorHands=renderer.compileAsync(hands.rig,camera,scene);
  await Promise.all([indoorPanel,indoorHands,warm(),course.loaded,skyReady]);
  beforeRehearsal?.();
  const old=renderer.getRenderTarget(),auto=renderer.shadowMap.autoUpdate;
  const scratch=new T.WebGLRenderTarget(32,32,{depthBuffer:true});
  const settings={...vehicle.road};
  priming=true;
  try{
   // Warm gauge numerals and the self-test gradient in the same context as
   // the first offscreen pass. Never start the engine just to prewarm the HUD.
   panel.draw(0,1,7350,0,1,vehicle,false);
   renderer.initTexture(panel.map);
   renderer.setRenderTarget(scratch);
   renderer.shadowMap.autoUpdate=true;
   toggle(true);pause(true);pin(-1);display.visible=true;
   update(0,0,0,0);draw();inset(renderer,0,0);
   pin(1);inset(renderer,0,0);
   // A stationary dry camera never sees the first bend, the wet glass map
   // or the highway at night. Exercise both real render paths offscreen.
   pin(0);place(18,14,2);
   update(0,0,0,0);draw();
   // The first frame after the water pass and a subsequent cockpit-only
   // frame also exercise distinct cached shadow programs in Three r187.
   course.reflect(renderer,scene,camera,false,true);
   draw();draw();
   Object.assign(vehicle.road,{time:1,rain:.72});
   rear?.enable(true); // Force the reverse bridge view even during the mirror throttle.
   place(1004,24,4,-1.53,.81);
   update(0,0,1,0);draw();
  }finally{
   Object.assign(vehicle.road,settings);
   renderer.setRenderTarget(old);
   renderer.shadowMap.autoUpdate=auto;
   scratch.dispose();
   if(active)toggle(false);
   display.visible=false;priming=false;
  }
 }
 function toggle(value:boolean,destination?:GainNode){
  if(active===value)return;
  seating.reset();detail();
  if(value)buildRoad();
  if(value&&!priming&&!vehicle.ready)vehicle.restorePower(true);
  roadGloss.clear();guide=null;rear?.enable(value);active=value;setScenic(false);pin(0);reset();
  document.querySelector('header span')!.textContent=active?'第一人称试驾':'私人展厅';
  if(active&&!priming&&!document.body.classList.contains('touring'))audio.sound('buckle',.34,-.25);
  document.body.classList.toggle('driving',active);
  driveGroup.visible=active;
  optics.lampBrake.value=0;optics.drivingGlass.value=0;
  cabinNight.value=0;autoLit=false;
  if(!active)dayCycle.value.set(0,0,0,0);
  scene.fog=active?fog:null;
  scene.environment=active?outdoor:indoor;
  scene.environmentRotation.y=0;
  camera.far=active?1450:85;
  el('drive').textContent=active?'退出试驾':'进入试驾';
  enter(active);
 }
 el('pause').onclick=()=>pause(!paused);
 el('restart').onclick=reset;
 window.addEventListener('keydown',e=>{
  if(e.target instanceof HTMLInputElement&&e.target.type==='text'||e.target instanceof HTMLTextAreaElement)return;
  if(!active||e.ctrlKey||e.altKey||e.metaKey||document.body.classList.contains('handoff'))return;
  if(e.isComposing||document.body.classList.contains('touring'))return;
  if(e.code==='Escape'){exitAction();return;}
  const r=vehicle.road;
  if(!e.repeat&&!(e.target instanceof HTMLSelectElement)){
   const a=/^Digit[1-8]$/.test(e.code)?action('set_drive_mode',{mode:modes[Number(e.code.at(-1))-1]}):
    e.code==='KeyM'?action('set_transmission',{mode:r.transmission==='auto'?'manual':'auto'}):
    e.code==='KeyQ'||e.code==='KeyE'?action('shift_gear',{direction:e.code==='KeyE'?'up':'down'}):
    e.code==='KeyR'?action('set_wiper',{speed:wipers[(wipers.indexOf(r.wiper)+1)%wipers.length]}):
    e.code==='KeyL'?(vehicle.targets.lights<.5?action('set_beam',{beam:'low'}):r.beam==='low'?action('set_beam',{beam:'high'}):action('set_headlights',{enabled:false})):null;
   if(a){e.preventDefault();dispatch(a);return;}
  }
  if((e.target instanceof HTMLSelectElement||e.target instanceof HTMLInputElement)&&e.code.startsWith('Arrow'))return;
  if(e.code==='KeyH'&&!e.repeat){el('scenic').click();return;}
  if(e.code==='KeyB'&&!e.repeat){el('livePin').click();return;}
  if(e.code==='KeyC'){center();return;}
  if(e.code==='KeyP'&&!e.repeat){pause(!paused);return;}
  if(actions[e.code] && !(e.code==='Space'&&e.target===el('hold'))){
   e.preventDefault();if(!paused)pressed.add(actions[e.code]);
  }
 });
 window.addEventListener('keyup',e=>pressed.delete(actions[e.code]));
 window.addEventListener('blur',()=>{if(active&&!document.body.classList.contains('touring'))pause(true);});
 document.querySelectorAll<HTMLButtonElement>('[data-pedal]').forEach(btn=>{
  btn.onpointerdown=e=>{btn.setPointerCapture(e.pointerId);if(!paused)pressed.add(btn.dataset.pedal!);};
  btn.onlostpointercapture=()=>pressed.delete(btn.dataset.pedal!);
 });
 function update(dt:number,windows:number,lights:number,right:number){
  if(!active)return false;
  const gas=gasInput=!braking&&vehicle.closed&&vehicle.ready&&!vehicle.revving?(guide?.gas??+pressed.has('gas')):0;
  const brake=brakeInput=braking?1:guide?.brake??+pressed.has('brake');
  const dir=guide?.turn??(+pressed.has('left')- +pressed.has('right'));
  const {track,skyline,pose,length}=course;
  const lastStation=wrap(travel,length);
  climate.grade=grade(lastStation);
  if(!paused){
   const distance=sim.step(dt,gas,brake,dir,vehicle.road,climate);
   speed=sim.speed;gear=sim.gear;rpm=sim.rpm;steer=sim.steer;
   heading=T.MathUtils.damp(heading,steer*.27,5,dt);
   offset+=Math.sin(heading)*distance;
   const rightEdge=-3.21-4.3*bay(wrap(travel,length));
   if(offset>3.21||offset<rightEdge){
    offset=clamp(offset,rightEdge,3.21);heading=0;sim.speed=speed*=Math.exp(-dt*1.75);
   }
   travel+=distance*Math.cos(heading);
  }
  if(speed<.22&&!gas)rpm=vehicle.idleRPM;
  const station=wrap(travel,length),bore=zone(station);
  const {p,yaw,shade,gold}=pose(travel,offset);lastShade=shade;
  if(!paused&&speed>2&&station>lastStation&&station-lastStation<9){
   for(const s of deckJoints)if(lastStation<s&&station>=s)audio.expansion(speed);
  }
  const onRoad=section(station);
  if(el('roadSection').textContent!==onRoad)el('roadSection').textContent=onRoad;
  climate.advance(vehicle.road,station,paused?0:dt,document.body.dataset.reel==='social'?'social':
   document.body.classList.contains('touring')?'cinematic':false);
  if(!paused&&!priming)water.advance(dt,vehicle.road.wiper,climate.rain,speed,climate.windStrength,dropScale());
  climate.windshieldWetness=water.water;
  blades(water.motor.position);
  if(!priming&&!paused){
   const need=climate.time>.582||bore.depth>-21;
   if(need&&(!lampState||armAuto)&&!vehicle.targets.lights){
    autoLit=true;lastBeam=vehicle.road.beam==='high';
    void vehicle.execute(action('set_headlights',{enabled:true}),{source:'timeline'});
   }else if(!need&&lampState&&autoLit&&vehicle.targets.lights){
    void vehicle.execute(action('set_headlights',{enabled:false}),{source:'timeline'});autoLit=false;
   }else if(need&&autoLit&&(!vehicle.targets.lights||lastBeam!==(vehicle.road.beam==='high')))autoLit=false;
   if(armAuto&&!vehicle.targets.day)void vehicle.execute(action('set_drl',{enabled:true}),{source:'timeline'});
   armAuto=false;lampState=+need;
  }
  airRain.update(paused?0:dt,climate,station,travel,speed,lights,vehicle.road.beam==='high');
  if(!paused&&!priming&&climate.wet>.2&&speed>5){
   const contact=puddle(station);
   if(contact.s<=station&&contact.s>lastStation&&station-lastStation<12&&
      Math.abs(Math.abs(offset-contact.x)-.836)<.573){
    audio.splash(speed,climate.wet,Math.sign(offset-contact.x));crossings++;
   }
  }
  course.stands.update(p,paused?0:dt,travel);
  illumination.light(climate,station,offset,yaw,shade,gold,external,lights,vehicle.road.beam==='high',heading);
  course.trimLight((1-climate.night)*(1-.57*climate.dawn));
  solarDirection.copy(lightDir).multiplyScalar(106);
  const angle=-yaw-heading;
  const deltaAngle=Math.atan2(Math.sin(angle-roadAngle),Math.cos(angle-roadAngle));
  angularSpeed=dt>0&&speed>1?deltaAngle/dt:0;roadAngle=angle;
  const roll=bankAngle(station),slope=climate.grade;
  // Transform the world about the tyres. On a grade, points ahead and
  // behind the player remain aligned with the surface below all four wheels.
  track.rotation.set(Math.atan(slope*Math.cos(heading)+roll*Math.sin(heading)),angle,
    -Math.atan(roll*Math.cos(heading)-slope*Math.sin(heading)),'ZXY');
  skyline.rotation.copy(track.rotation);
  scene.environmentRotation.y=track.rotation.y;
  daylight.position.copy(solarDirection).applyQuaternion(track.quaternion).add(daylight.target.position);
  track.position.copy(p).applyQuaternion(track.quaternion).negate();
  // Derive the hands and steering wheel from one angle, including bend assistance.
  const curve=pose(travel+7).yaw-yaw;
  const assist=clamp(Math.atan2(Math.sin(curve),Math.cos(curve))*3.45,-.47,.47);
  if(!paused)guided=T.MathUtils.damp(guided,steer*.84+assist*Math.min(1,speed*.17)*(1-Math.abs(steer)),10,dt);
  const rimAngle=columnAngle(guided);
  hands.finger(sim.finger,sim.reach,sim.pull,rimAngle);
  hands.pose(rimAngle,false,seating.preferences.driver);
  if(orient){
   lookX=T.MathUtils.damp(lookX,glance*1.28,5.85,dt);
   lookY=T.MathUtils.damp(lookY,glance?.024:0,6,dt);
  }
  previewUntil=Math.max(0,previewUntil-dt);autoUntil=Math.max(0,autoUntil-dt);if(speed>.15)autoUntil=0;
  autoYaw=T.MathUtils.damp(autoYaw,autoUntil>0?side*1.45-lookX:0,7,dt);
  const roadCamera=glance>0?'leftGlass':glance<0?'rightGlass':scenic?'scenic':'inside';
  if(document.body.dataset.roadCamera!==roadCamera){
   document.body.dataset.roadCamera=roadCamera;
   el('roadAngle').textContent=glance>0?'右侧窗':glance<0?'看前方':'左侧窗';
  }
  const path=pose(travel+Math.min(29,6+.48*speed)).yaw-yaw;
  const aim=clamp(Math.atan2(Math.sin(path),Math.cos(path)),-.36,.36);
  seating.apply(camera,paused?0:dt,travel,speed,steer,gear,lookX+autoYaw,lookY,roadCamera,aim,focus,down,azimuth,sim.feedback);
  if(shoulder&&!external&&!scenic)seating.insert(camera,shoulder,sim.pull,hands.angle);
  if(directRoad)directRoad();
  roadGloss.update(external,travel,dt>0&&!paused);
  // All auxiliary eyes share the same transforms. Refresh the full graph
  // once, then restore Three's normal behaviour for the final cockpit pass.
  course.enclosure(bore.depth);
  const auto=scene.matrixWorldAutoUpdate;
  scene.updateMatrixWorld();
  scene.matrixWorldAutoUpdate=false;
  try{
   const roadDrawn=course.wetView.render(renderer,scene,camera,climate.wet,paused?0:dt,priming);
   if(bore.depth<58||priming)course.reflect(renderer,scene,camera,!!roadDrawn&&!priming);
   rear?.update(camera,false,travel);
  }finally{scene.matrixWorldAutoUpdate=auto;}
  optics.beam.value.copy(solarDirection).applyQuaternion(track.quaternion).normalize().multiplyScalar(1-.41*climate.dark-.32*climate.rainIntensity);
  optics.drivingGlass.value=1;
  optics.lampBrake.value=T.MathUtils.damp(optics.lampBrake.value,brake,18,dt);
  const listening=document.body.classList.contains('micLive');
  instruments(lights);readSelections();
  const speedText=String(Math.round(speed*3.6));if(el('speed').textContent!==speedText)el('speed').textContent=speedText;
  const direct=vehicle.road.mode==='electric',usingMotor=direct||vehicle.road.mode==='hybrid'&&sim.combustion<.26;
  const shiftLabel=direct?'EV':(vehicle.road.transmission==='manual'?'M':'D')+gear;
  const value=Math.round(speed*3.6)+' km/h   '+shiftLabel;
  if(el('readout').textContent!==value)el('readout').textContent=value;
  if(el('livePause').textContent!==(paused?'继续':'暂停'))el('livePause').textContent=paused?'继续':'暂停';
  if(el('gear').textContent!==shiftLabel)el('gear').textContent=shiftLabel;
  const unit=usingMotor?(sim.regen>.12?'% REC':'% PWR'):'RPM';
  if(el('revUnit').textContent!==unit)el('revUnit').textContent=unit;
  const rev=String(usingMotor?Math.round(100*Math.max(sim.regen,sim.electric)):Math.round(rpm/10)*10);if(el('rev').textContent!==rev)el('rev').textContent=rev;
  const level=(usingMotor?rev:Math.round(rpm/85))+'%';if(el('tach').style.width!==level)el('tach').style.width=level;
  const distanceText=(travel/1000).toFixed(2)+' km';
  if(el('distance').textContent!==distanceText)el('distance').textContent=distanceText;
  const lapText=String(Math.floor(travel/length)+1).padStart(2,'0');
  if(el('lap').textContent!==lapText)el('lap').textContent=lapText;
  const status=paused?'已暂停':listening?'聆听中 · 引擎已降音':speed<.05?'准备就绪':'试驾中';if(el('driveState').textContent!==status)el('driveState').textContent=status;
  const carStatusText='主驾窗 '+Math.round(windows*100)+'%　副驾窗 '+Math.round(right*100)+'%　车灯 '+(lights>.5?'开':'关');
  if(el('carStatus').textContent!==carStatusText)el('carStatus').textContent=carStatusText;
  return true;
 }
 return {sim,climate,water,atmosphere,paddle,shifting,get course(){return course;},detail,quality:()=>shadowSize(daylight),motion,place,splice,follow,releasePilot,direct:(fn?:()=>void)=>directRoad=fn,brake,dashboard,checkInstruments,camera:viewpoint,exit:(f:()=>void)=>exitAction=f,get active(){return active;},get motionEnabled(){return seating.preferences.feedback&&!calm.matches;},get distance(){return travel;},get steering(){return guided;},get view(){return glance>0?'leftGlass':glance<0?'rightGlass':scenic?'scenic':'inside';},get wheelAngle(){return hands.angle;},toggle,update,draw,showWindow,inset,pilot,pin,setScenic,pause,reset,warm,prime,
   stats:()=>({section:course?section(wrap(travel,course.length)):null,length:course?.length,climate:climate.snapshot(),rain:{...water.stats(),...rainfall.stats(),...airRain.stats(),crossings,reflection:course?.wetView.stats()},lightPass:illumination?.stroke,road:{...vehicle.road},powertrain:{combustion:sim.combustion,electric:sim.electric,regen:sim.regen,load:sim.load,throttle:sim.throttle,acceleration:sim.acceleration,
      pull:sim.pull,reach:sim.reach,side:sim.finger,dial:sim.dial,feedback:sim.feedback,exhaust:sim.exhaust,cut:sim.cut,blip:sim.blip,
      engineBrake:sim.engineBrake,shift:sim.shift&&{...sim.shift}},roadProbe:roadGloss.stats(),shade:lastShade,selfCheck,camera:{position:camera.position.toArray(),vfov:camera.fov,...seating.preferences},external,lens:lens.stats(),grips:hands.visible,finger:hands.stats(),wheel:hands.angle,scenic,mirrors:rear?.stats(),woodland:course?.stands.stats(),sky:course?.skyMaterial.uniforms.loaded.value,pinned,...audio.stats(),lookX,lookY,glance,autoYaw,preview:!el('windowView').hidden,active,paused,speed,travel,offset,heading,gear,rpm})};
}
