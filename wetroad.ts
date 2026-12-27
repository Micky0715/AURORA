import * as T from 'three';
import {quality} from './quality';

const base=18.4,spacing=68.7;
export function puddle(s:number){
 const n=Math.round((s-base)/spacing);
 const offset=(n%2===0?-1:1)*.854;
 return {n,s:base+n*spacing,x:-1.53+offset,side:Math.sign(offset)};
}
const projection={value:new T.Matrix4()},reflected={value:null as T.Texture|null};
const spec={value:new T.Vector2()};
const V=T.Vector3;

/** One local plane through the four contact patches. Mip blur plus a broken
 * wetness field avoid a perfect mirror in the pores or on a variable grade. */
export function wetReflection(track:T.Group,objects:T.Object3D[]){
 const local=new T.PerspectiveCamera(),ahead=new V(),up=new V();local.layers.set(9);
 const target=new T.WebGLRenderTarget(1,1,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,type:T.HalfFloatType});
 for(const o of objects)o.layers.enable(9);
 // A held texture stays registered to the world as the car moves and rolls.
 const atCapture=new T.Matrix4(),toTrack=new T.Matrix4();
 let next=0,ticks=0;
 function render(gl:T.WebGLRenderer,world:T.Scene,eye:T.PerspectiveCamera,wet:number,dt:number,force=false){
  spec.value.set(0,quality.msaa);
  if(!quality.msaa||(!force&&wet<.06)){next=0;return;}
  const w=quality.msaa===4?832:480,h=Math.max(48,Math.ceil(w/eye.aspect));
  if(target.width!==w||target.height!==h){target.setSize(w,h);next=0;}
  next-=dt;
  track.updateWorldMatrix(true,false);
  if(next>0&&!force&&dt>0){
   projection.value.multiplyMatrices(atCapture,toTrack.copy(track.matrixWorld).invert());
   spec.value.x=1;return;
  }
  next=quality.msaa===4?.038:.054;
  eye.updateMatrixWorld();
  local.position.copy(eye.position);local.position.y*=-1;
  eye.getWorldDirection(ahead);ahead.y*=-1;
  up.set(0,1,0).applyQuaternion(eye.quaternion);up.y*=-1;
  local.up.copy(up);local.lookAt(ahead.add(local.position));
  local.projectionMatrix.copy(eye.projectionMatrix);
  local.projectionMatrixInverse.copy(eye.projectionMatrixInverse);local.updateMatrixWorld();
  projection.value.multiplyMatrices(local.projectionMatrix,local.matrixWorldInverse);
  atCapture.multiplyMatrices(projection.value,track.matrixWorld);
  const old=gl.getRenderTarget(),was=gl.shadowMap.autoUpdate,dirty=gl.shadowMap.needsUpdate;
  gl.shadowMap.autoUpdate=false;gl.shadowMap.needsUpdate=false;
  try{
   gl.setRenderTarget(target);gl.clear();gl.render(world,local);
   reflected.value=target.texture;spec.value.x=1;ticks++;return true;
  }finally{gl.setRenderTarget(old);gl.shadowMap.autoUpdate=was;gl.shadowMap.needsUpdate=dirty;}
 }
 // Layer 6 and 9 share the same light set and linear colour output. Skip
 // all showroom, car, dashboard and main-only programs for this camera.
 function warm(gl:T.WebGLRenderer,world:T.Scene){
  const before=gl.getRenderTarget(),subset=new T.Group();
  const eye=new T.PerspectiveCamera();eye.layers.set(9);eye.layers.enable(6);
  world.traverse(o=>{if((o as T.Mesh).isMesh&&o.layers.test(eye.layers))subset.children.push(o);});
  try{gl.setRenderTarget(target);return gl.compileAsync(subset,eye,world);}
  finally{gl.setRenderTarget(before);}
 }
 return {render,warm,
  stats:()=>({ticks,resolution:[target.width,target.height]})};
}

export function wetFinish(s:any){
 Object.assign(s.uniforms,{wetVP:projection,roadImage:reflected,planar:spec});
 s.fragmentShader='uniform mat4 wetVP;uniform sampler2D roadImage;uniform vec2 planar;\n'+s.fragmentShader
 .replace('roughnessFactor=clamp(roughnessFactor*(1.-.195*lane-.107*wet)+.09*line,.42,1.);',`
  float depthRain=boreDepth(street.y);
  float coating=wetRoad.x*(1.-.946*smoothstep(-.2,49.,depthRain));
  float indexPool=floor((street.y-${base})/${spacing}+.5);
  vec2 qWet=miles-vec2(-1.53+(mod(indexPool,2.)*2.-1.)*.854,${base}+indexPool*${spacing});
  float grooveWet=texture2D(map,miles*vec2(.37,.123)+vec2(.1,.5)).b;
  float sealWet=1.-smoothstep(.36,1.17,length(qWet*vec2(1.6,.41))+.28*(grit2-.128)+.216*(grooveWet-.114));
  float fineWet=texture2D(map,miles*vec2(1.687,3.23)+vec2(.184,.057)).g;
  float spread=smoothstep(.187,.762,.287+1.87*grit+.98*irregular+1.87*grooveWet+.69*fineWet+.09*lane);
  float film=coating*clamp(.307+.54*spread+.23*wet+.615*sealWet-.091*lane+.087*seamRim+.126*works,0.,1.);
  float puddleWet=smoothstep(.63,1.,film)*clamp(.14+.581*spread+.81*sealWet+.122*grit2,0.,1.);
  float roadWet=film*(1.-smoothstep(3.94,4.65,edge));
  diffuseColor.rgb*=mix(vec3(1.),vec3(.221,.266,.315),roadWet*(1.-.74*line));
  roughnessFactor=clamp(roughnessFactor*(1.-.195*lane-.107*wet)+.09*line,.42,1.);
  roughnessFactor=clamp(roughnessFactor+.038*shoulderDust+.09*line-.084*works+.052*seamRim,.43,1.);
  roughnessFactor=mix(roughnessFactor,.361-.278*puddleWet+.043*(1.-wet),roadWet);
  `)
 .replace('#include <opaque_fragment>',`
   if(roadWet>.001){
    vec3 sight=normalize(cameraPosition-roadAt);
    float grazing=pow(1.-clamp(abs(sight.y),0.,1.),3.);
    float specularWet=roadWet*(.113+.392*grazing+.225*puddleWet);
    float waveWet=sin(17.*miles.x+7.9*miles.y+wetRoad.y*3.9+12.*grit2);
    float coarse=grit2+fineWet-.26+.678*(fleck-.12);
    vec3 sheen=mix(vec3(.124,.163,.22),vec3(.008,.018,.04),dayCycle.y);
    if(planar.x>.5){
     vec4 ip=wetVP*vec4(roadAt,1.);
     vec2 p=ip.xy/max(.0001,ip.w)*.5+.5;
     float on=smoothstep(.0,.063,min(min(p.x,p.y),min(1.-p.x,1.-p.y)))*step(.0,ip.w);
     vec2 da=vec2(coarse*.0112,(fineWet-.125)*.127+(grit2-.103)*.044);
     da*=mix(.81,.207,puddleWet);
     da.y+=waveWet*.0021*dayCycle.z*(1.-tunnelFade);
     float lod=.67+1.67*(1.-puddleWet);
     vec3 colour=textureLod(roadImage,p+da,lod).rgb;
     if(planar.y>3.){
      colour=.58*colour+.21*textureLod(roadImage,p+da*vec2(.764,-1.48),lod+.72).rgb
        +.21*textureLod(roadImage,p+da*vec2(1.09,1.93),lod+.51).rgb;
     }
     sheen=mix(sheen,min(colour,vec3(4.4)),on);
    }
    // Long specular tails from raised road luminaires. The carrier
    // coordinates are the same 27 m poles and 12 m vault bays as geometry.
    // The ballast and thin crosswise ripples break up a reflected strip.
    // Disturb it in road space, so the pattern survives mirror updates.
    float poolRough=clamp(.61+3.41*(grooveWet-.112)+2.38*(grit2-.119)+.64*(wet-.5),0.,1.);
    float tintWet=mix(.813,1.,puddleWet);
    float rippleWet=waveWet*.029+coarse*.76+(grit2-.112)*.38;
    float dxRay=lateral+rippleWet*(1.21-.413*puddleWet);
    float forwardWet=abs(roadAt.z);
    float logfall=smoothstep(2.2,5.7,forwardWet)*(1.-smoothstep(21.,47.,forwardWet));
    float rnd=clamp(.253+2.63*fineWet+1.21*fleck,.084,1.25);
    float lampTrail=0.;
    for(int j=-1;j<=1;j++){
     float nextLamp=lampNo+float(j);
     float rise=507.+27.*nextLamp-chain;
     float sidePole=mod(nextLamp,2.)*2.-1.;
     float stationPole=chain+rise;
     float pullOff=smoothstep(1518.,1543.,stationPole)*(1.-smoothstep(1654.,1679.,stationPole));
     float delta=dxRay-sidePole*(2.53+4.3*pullOff*(1.-step(0.,sidePole)));
     float distanceLamp=rise*sign(roadAt.z);
     float rangeLamp=smoothstep(-.52,4.,distanceLamp)*(1.-smoothstep(22.,39.,distanceLamp));
     float slope=distanceLamp/max(1.,forwardWet);
     float cone=1./(1.+.0046*rise*rise);
     if(boreDepth(stationPole)<-8.){
      // Extend the ray from the driver's eye THROUGH the asphalt.
      // The earlier sign pushed the streak away from the reflected bulb.
      float coord=delta+(roadAt.x-cameraPosition.x)*slope;
      float facet=coord/max(.73,1.+slope*.41);
      float ridge=1./(1.+facet*facet*15.);
      lampTrail+=rangeLamp*cone*(.74/(1.+facet*facet*2.7)+1.16*ridge*ridge);
     }
    }
    vec3 glint=vec3(1.136,.742,.392)*lampTrail*dayCycle.w*vicinity*tintWet*(.364+.842*poolRough);
    // A pair of thinner reflected lines on water carried under the vault.
    // They fall away as soon as the residual film runs out.
    float rayX=roadAt.x-cameraPosition.x;
    float deltaVault=abs(dxRay+rayX*(5.7-gap*.23)/max(3.,forwardWet))-2.28;
    glint+=vec3(.933,.822,.666)*tunnelFade*exp(-3.89*deltaVault*deltaVault)*(.206+.71*lightPool);
    glint+=vec3(.82,.727,.623)*tunnelFade*lightPool*.41*exp(-.824*abs(abs(dxRay)-2.1));
    float headWet=wetRoad.z*eye*exp(-.36*pow(abs(abs(roadAt.x)-.736),2.));
    glint+=headWet*vec3(.057,.073,.095)*(1.+.49*puddleWet);
    float mirrorRatio=specularWet*(.59+.5*rnd);
    outgoingLight=outgoingLight*(1.-mirrorRatio*.47)+sheen*mirrorRatio;
    outgoingLight+=glint*logfall*roadWet*(.437+.916*puddleWet)*rnd;
   }
   #include <opaque_fragment>`);
}
