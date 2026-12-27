import * as T from 'three';
import {Droplets,maskW,maskH,width,height,atlasH,sideScale} from './droplets';
import {base,rake} from './sweep';
import {quality} from './quality';
import {paneTravel,sillGLSL} from './glass';

export const dropScale=()=>quality.msaa===4?1:quality.msaa?.7:.396;

/** The first pass paints a changing water height field on three local panes.
 * The second reprojects the actual glass triangles at the current window
 * position, including the original UVs on a deforming window. Only the last
 * lens pass reads colour. Never sample a texture while rendering into it. */
export function wetGlass(gl:T.WebGLRenderer,water:Droplets,parts:T.Mesh[]){
 const atlas=new T.WebGLRenderTarget(1,1,{format:T.RedFormat,depthBuffer:false});
 const cover=new T.WebGLRenderTarget(1,1,{depthBuffer:false});
 const film=new T.DataTexture(water.wet,maskW,maskH,T.RedFormat);
 film.minFilter=film.magFilter=T.LinearFilter;film.needsUpdate=true;
 const flat=new T.Scene(),view=new T.Scene();
 const texel=new T.Vector2(),screen=new T.Vector2();
 const grains=new T.InstancedBufferGeometry();
 const plane=new T.PlaneGeometry(2,2);
 grains.setAttribute('position',plane.getAttribute('position'));grains.setIndex(plane.index);
 const total=water.beads.length+water.tails.length;
 const spot=new T.InstancedBufferAttribute(new Float32Array(total*4),4).setUsage(T.DynamicDrawUsage);
 grains.setAttribute('spot',spot);
 const puddles=new T.Mesh(grains,new T.ShaderMaterial({
  transparent:true,depthWrite:false,depthTest:false,blending:T.CustomBlending,
  blendEquation:T.MaxEquation,blendSrc:T.OneFactor,blendDst:T.OneFactor,
  vertexShader:`attribute vec4 spot;varying vec2 radius;varying float power;
   void main(){
    radius=position.xy;power=spot.w;
    vec2 uv=(spot.xy+radius*spot.z*vec2(1.,1.155))/vec2(${width},${atlasH});
    gl_Position=vec4(2.*uv-1.,.0,1.);
   }`,
  fragmentShader:`varying vec2 radius;varying float power;
   void main(){
    vec2 p=radius;
    p.x*=1.+.163*p.y;
    float h=max(0.,1.-dot(p,p));
    gl_FragColor=vec4(h*(1.753-.753*h)*power,0.,0.,1.);
   }`
 }));
 puddles.frustumCulled=false;flat.add(puddles);
 const live={heights:{value:atlas.texture},sweepMask:{value:film},sceneDepth:{value:null as null|T.Texture},
   texel:{value:texel},screen:{value:screen},sideWater:{value:0}};
 const front=parts.find(p=>p.name==='glass_23_53')!;
 const index=front.geometry.getIndex()!;
 // Berlinetta and the subdivided Silk replacement both preserve seed 555.
 // Walk that island, including all new mid-edge vertices. Other transparent
 // sections in this mesh include headlights and must never receive droplets.
 const active=new Uint8Array(front.geometry.attributes.position.count);
 active[555]=1;
 let changed=true;
 while(changed){
  changed=false;
  for(let k=0;k<index.count;k+=3){
   const a=index.getX(k),b=index.getX(k+1),c=index.getX(k+2);
   if(active[a]+active[b]+active[c]===0||active[a]*active[b]*active[c])continue;
   active[a]=active[b]=active[c]=1;changed=true;
  }
 }
 const triangles=Array.from(index.array).filter(i=>active[i]);
 if(![205*3,820*3].includes(triangles.length)){
  console.warn('Unknown windshield revision. Front droplets disabled.');triangles.length=0;
 }
 const sync=[front,parts.find(p=>p.name==='windowL_23_54')!,parts.find(p=>p.name==='windowR_23_55')!].map((part,side)=>{
  const g=new T.BufferGeometry();
  g.setAttribute('position',part.geometry.getAttribute('position'));
  g.setAttribute('lensRest',part.geometry.getAttribute('lensRest'));
  g.setIndex(side?part.geometry.index:triangles);
  const mat=new T.ShaderMaterial({side:T.DoubleSide,depthWrite:false,depthTest:false,
   uniforms:{...live,which:{value:side},dropY:paneTravel[part.userData.part]??{value:0}},
   vertexShader:`attribute vec3 lensRest;varying vec3 pane;
    void main(){
     pane=lensRest;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
   fragmentShader:`varying vec3 pane;
    uniform vec2 texel,screen;
    uniform float which,sideWater,dropY;
    ${sillGLSL}
    uniform sampler2D sceneDepth,heights,sweepMask;
    vec2 hash(vec2 id){
     vec3 p3=fract(id.xyx*vec3(.1031,.1030,.0973));
     p3+=dot(p3,p3.yzx+33.33);
     return fract((p3.xx+p3.yz)*p3.zy);
    }
    void main(){
     vec2 at=gl_FragCoord.xy/screen;
     if(texture2D(sceneDepth,at).r<gl_FragCoord.z-.000027)discard;
     bool front=which<.5;
     if(!front&&pane.y+dropY<belt(pane.z))discard;
     vec2 metres=front?vec2(pane.x+.724,(${base}-pane.z)*${rake}):vec2(pane.z+.502,pane.y-.755);
     vec2 st=metres/vec2(${width},${height});
     vec2 address=front?metres:metres*${sideScale}+vec2(.006+(which-1.)*.724,.958);
     vec2 uv=address/vec2(${width},${atlasH});
     float mist=front?texture2D(sweepMask,st).r:sideWater;
     float h=texture2D(heights,uv).r;
     float west=texture2D(heights,uv-vec2(texel.x,0.)).r;
     float east=texture2D(heights,uv+vec2(texel.x,0.)).r;
     float bottom=texture2D(heights,uv-vec2(0.,texel.y)).r;
     float top=texture2D(heights,uv+vec2(0.,texel.y)).r;
     vec2 slope=vec2(west-east,bottom-top);
     float weight=clamp(h*.723+.125*(west+east+bottom+top),0.,1.);
     // A second population of pinned microbeads. Their wetting field is
     // cleared by the same motor, including the untouched edges of the pane.
     vec2 cell=metres*vec2(158.,144.);
     vec2 jitter=hash(floor(cell));
     vec2 radius=(fract(cell)-.203-.594*jitter)*3.63;
     float r2=dot(radius,radius);
     float chance=fract(jitter.x*19.238+jitter.y*3.852);
     float edge=front?smoothstep(.56,.71,abs(pane.x))+.53*smoothstep(.661,.844,metres.y):.19;
     float cap=smoothstep(chance,chance+.19,mist*(.69+.23*edge));
     float micro=cap*(1.-smoothstep(.09,1.,r2));
     micro*=1.-smoothstep(.39,1.42,max(fwidth(cell.x),fwidth(cell.y)));
     slope+=radius*micro*1.18;
     weight=max(weight,micro*.46);
     // Convert the local gradient to screen directions. The passenger and
     // driver panes face opposite directions as the driver looks sideways.
     vec2 tx=dFdx(metres),ty=dFdy(metres);
     vec2 normal=vec2(dot(slope,tx),dot(slope,ty))/max(.00001,.5*(length(tx)+length(ty)));
     // A thin comb of hydrophobic streaks follows both rubber blades.
     // The field already accounts for the passing edge and evaporation.
     float radialA=length(metres-vec2(1.20,.19078));
     float radialB=length(metres-vec2(.589,.058536));
     float radial=metres.x>.701?radialA:radialB;
     float endDist=min(abs(radialA-.615),abs(radialB-.566));
     float line=1.-smoothstep(.53,1.69,fwidth(radial)*226.);
     float wipeArc=exp(-43.*endDist);
     float comb=pow(max(0.,sin(radial*379.+2.*sin(61.*radial))),7.)*line;
     float smear=front?max(wipeArc,.41*comb):.08;
     float ringing=smear*mist*(1.-smoothstep(.33,.865,mist));
     weight=max(weight,ringing*.28);
     gl_FragColor=vec4(.5+normal*.53,weight,clamp(mist*(.43+.30*edge+.29*smear),0.,1.));
    }`});
  const mesh=new T.Mesh(g,mat);mesh.matrixAutoUpdate=false;mesh.frustumCulled=false;view.add(mesh);
  return {part,mesh};
 });
 const clear=new T.Color();
 let revision=-1;
 function draw(camera:T.PerspectiveCamera,depth:T.DepthTexture,w:number,h:number){
  const high=quality.msaa===4;
  const baseW=high?1728:quality.msaa?1280:896;
  const f=high?1:quality.msaa?.86:.717;
  const cw=Math.ceil(w*f),ch=Math.ceil(h*f);
  if(atlas.width!==baseW){
   atlas.setSize(baseW,Math.ceil(baseW*atlasH/width));
   texel.set(1/atlas.width,1/atlas.height);revision=-1;
  }
  if(cover.width!==cw||cover.height!==ch)cover.setSize(cw,ch);
  screen.set(cw,ch);live.sceneDepth.value=depth;
  const alpha=gl.getClearAlpha();
  gl.getClearColor(clear);gl.setClearColor(0,0);
  try{
   if(revision!==water.revision){
    revision=water.revision;let i=0;
    const floor=width/baseW;
    for(let k=0;k<water.count;k++){
     const b=water.beads[k],s=b.s,r=b.r*(s?sideScale:1);
     const u=s?.006+(s-1)*.724+(b.u+.502)*sideScale:b.u+.724;
     const v=s?.958+(b.v-.755)*sideScale:b.v;
     spot.setXYZW(i++,u,v,Math.max(floor*1.05,r*1.127),Math.min(1,r*674));
    }
    for(const b of water.tails){
     if(!b.r)continue;
     const s=b.s,r=b.r*(s?sideScale:1);
     const u=s?.006+(s-1)*.724+(b.u+.502)*sideScale:b.u+.724;
     const v=s?.958+(b.v-.755)*sideScale:b.v;
     spot.setXYZW(i++,u,v,Math.max(floor*1.15,r*1.32),.34*(1.-b.age/.8));
    }
    grains.instanceCount=i;spot.clearUpdateRanges();if(i)spot.addUpdateRange(0,i*4);spot.needsUpdate=true;
    film.needsUpdate=true;live.sideWater.value=water.residue;
    gl.setRenderTarget(atlas);gl.render(flat,camera);
   }
   for(const {part,mesh} of sync){
    mesh.matrix.copy(part.matrixWorld);mesh.matrixWorldNeedsUpdate=true;
    mesh.visible=part.visible&&part.parent!.visible;
   }
   gl.setRenderTarget(cover);gl.render(view,camera);
   return cover.texture;
  }finally{gl.setClearColor(clear,alpha);}
 }
 return {draw,get active(){return water.count>0||water.water>.003||water.residue>.005;},
  warm:async(camera:T.PerspectiveCamera)=>{await Promise.all([gl.compileAsync(view,camera),gl.compileAsync(flat,camera)]);},
  stats:()=>({map:atlas.width,projection:[cover.width,cover.height],sprites:grains.instanceCount})};
}
