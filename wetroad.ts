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
export function wetReflection(objects:T.Object3D[]){
 const local=new T.PerspectiveCamera(),ahead=new V(),up=new V();local.layers.set(9);
 const target=new T.WebGLRenderTarget(1,1,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,type:T.HalfFloatType});
 for(const o of objects)o.layers.enable(9);
 let next=0,ticks=0;
 function render(gl:T.WebGLRenderer,world:T.Scene,eye:T.PerspectiveCamera,wet:number,dt:number,force=false){
  spec.value.set(0,quality.msaa);
  if(!quality.msaa||(!force&&wet<.003)){next=0;return;}
  const w=quality.msaa===4?832:480,h=Math.max(48,Math.ceil(w/eye.aspect));
  if(target.width!==w||target.height!==h){target.setSize(w,h);next=0;}
  next-=dt;
  if(next>0&&!force&&dt>0){
   spec.value.x=1;return;
  }
  next=quality.msaa===4?.022:.054;
  eye.updateMatrixWorld();
  local.position.copy(eye.position);local.position.y*=-1;
  eye.getWorldDirection(ahead);ahead.y*=-1;
  up.set(0,1,0).applyQuaternion(eye.quaternion);up.y*=-1;
  local.up.copy(up);local.lookAt(ahead.add(local.position));
  local.projectionMatrix.copy(eye.projectionMatrix);
  local.projectionMatrixInverse.copy(eye.projectionMatrixInverse);local.updateMatrixWorld();
  projection.value.multiplyMatrices(local.projectionMatrix,local.matrixWorldInverse);
  const old=gl.getRenderTarget(),was=gl.shadowMap.autoUpdate,dirty=gl.shadowMap.needsUpdate;
  gl.shadowMap.autoUpdate=false;gl.shadowMap.needsUpdate=false;
  try{
   gl.setRenderTarget(target);gl.clear();gl.render(world,local);
   reflected.value=target.texture;spec.value.x=1;ticks++;
  }finally{gl.setRenderTarget(old);gl.shadowMap.autoUpdate=was;gl.shadowMap.needsUpdate=dirty;}
 }
 return {render,warm:(gl:T.WebGLRenderer,world:T.Scene)=>gl.compileAsync(world,local),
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
  float film=coating*clamp(.53+.57*spread+.32*wet+.547*sealWet-.074*lane,0.,1.);
  float puddleWet=smoothstep(.56,1.,film)*clamp(.22+.62*spread+.72*sealWet+.122*grit2,0.,1.);
  float roadWet=film*(1.-smoothstep(3.94,4.65,edge));
  diffuseColor.rgb*=mix(vec3(1.),vec3(.221,.266,.315),roadWet*(1.-.74*line));
  roughnessFactor=clamp(roughnessFactor*(1.-.195*lane-.107*wet)+.09*line,.42,1.);
  roughnessFactor=mix(roughnessFactor,.316-.246*puddleWet+.051*(1.-wet),roadWet);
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
    float dxRay=lateral+(coarse*.37+waveWet*.009);
    float forwardWet=abs(roadAt.z);
    float logfall=smoothstep(2.2,5.7,forwardWet)*(1.-smoothstep(21.,47.,forwardWet));
    float rnd=clamp(.354+2.13*fineWet+.965*fleck,.12,1.16);
    float lampTrail=0.;
    for(int j=-1;j<=1;j++){
     float nextLamp=lampNo+float(j);
     float rise=507.+27.*nextLamp-chain;
     float sidePole=mod(nextLamp,2.)*2.-1.;
     float stationPole=chain+rise;
     float delta=dxRay-sidePole*(2.53+4.3*bay*(1.-step(0.,sidePole)));
     float distanceLamp=rise*sign(roadAt.z);
     float rangeLamp=smoothstep(-2.,4.,distanceLamp)*(1.-smoothstep(18.,39.,distanceLamp));
     float slope=distanceLamp/max(1.,forwardWet);
     float cone=1./(1.+.009*rise*rise);
     if(boreDepth(stationPole)<-8.){
      float coord=delta-roadAt.x*slope*.56;
      lampTrail+=rangeLamp*cone/(1.+coord*coord*4.7);
     }
    }
    vec3 glint=vec3(1.028,.69,.378)*lampTrail*dayCycle.w*vicinity;
    glint+=vec3(.82,.727,.623)*tunnelFade*lightPool*.41*exp(-.824*abs(abs(dxRay)-2.1));
    float headWet=wetRoad.z*eye*exp(-.36*pow(abs(abs(roadAt.x)-.736),2.));
    glint+=headWet*vec3(.057,.073,.095)*(1.+.49*puddleWet);
    float mirrorRatio=specularWet*(.54+.46*rnd);
    outgoingLight=outgoingLight*(1.-mirrorRatio*.47)+sheen*mirrorRatio;
    outgoingLight+=glint*logfall*roadWet*(.393+.817*puddleWet)*rnd;
   }
   #include <opaque_fragment>`);
}
