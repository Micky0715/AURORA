import type {wetGlass} from './wetglass';
import {quality} from './quality';
import * as T from 'three';
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js';

// Both the colour and depth taps are from this exposure. No previous frame
// texture is retained, so cuts between the cockpit and the bonnet cannot ghost.
export function drivingLens(gl:T.WebGLRenderer,rain:ReturnType<typeof wetGlass>){
 const hdr=gl.extensions.has('EXT_color_buffer_float');
 const type=hdr?T.HalfFloatType:T.UnsignedByteType;
 const depth=new T.DepthTexture(1,1,T.UnsignedIntType);
 const frame=new T.WebGLRenderTarget(1,1,{type,depthTexture:depth,samples:Math.min(4,gl.capabilities.maxSamples)});
 const glow=new T.WebGLRenderTarget(1,1,{type,depthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
 // The rear-facing side-window monitor needs the same linear road shaders
 // as the driver view. Drawing the road straight to the canvas would compile
 // an extra display transform on every material at the first window command.
 // Apply that transform once to a reused, small image instead.
 const side=new T.WebGLRenderTarget(1,1,{type});
 const sidePrint=new FullScreenQuad(new T.MeshBasicMaterial({
  map:side.texture,depthTest:false,depthWrite:false,toneMapped:true
 }));
 const saveViewport=new T.Vector4(),saveScissor=new T.Vector4();
 function renderSide(scene:T.Scene,camera:T.PerspectiveCamera,x:number,y:number,w:number,h:number){
  const old=gl.getRenderTarget(),test=gl.getScissorTest();
  gl.getViewport(saveViewport);gl.getScissor(saveScissor);
  const width=quality.msaa===0?384:quality.msaa===2?480:576;
  side.setSize(width,Math.round(width*.62));
  try{
   gl.setRenderTarget(side);
   gl.render(scene,camera);
   gl.setRenderTarget(old);
   gl.setScissorTest(true);gl.setViewport(x,y,w,h);gl.setScissor(x,y,w,h);
   sidePrint.render(gl);
  }finally{
   if(gl.getRenderTarget()!==old)gl.setRenderTarget(old);
   gl.setScissorTest(test);gl.setViewport(saveViewport);gl.setScissor(saveScissor);
  }
 }
 const size=new T.Vector2();
 const uniforms={
  exposure:{value:1},rainMap:{value:null as null|T.Texture},wet:{value:0},simple:{value:0},chase:{value:0},cameraWorld:{value:new T.Matrix4()},sceneMap:{value:frame.texture},zMap:{value:depth},lightMap:{value:glow.texture},
  px:{value:new T.Vector2()},lens:{value:new T.Vector4()},shift:{value:new T.Vector3()},
  sunPoint:{value:new T.Vector3()},yaw:{value:0},cut:{value:hdr?1.14:.74}
 };
 const screen=(body:string,display:boolean)=>new FullScreenQuad(new T.ShaderMaterial({
  uniforms,depthTest:false,depthWrite:false,toneMapped:display,
  vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`varying vec2 v;uniform sampler2D sceneMap,zMap,lightMap,rainMap;
   uniform float wet,simple;
   uniform vec2 px; uniform vec4 lens; uniform vec3 shift,sunPoint; uniform float yaw,cut,chase,exposure;uniform mat4 cameraWorld;
   `+body
 }));
 // Pack local contact attenuation into the unused alpha of the glow pass.
 // Opposite rays cancel an inclined but flat road. Reject distant geometry
 // and silhouettes so there is no dark halo around the windshield pillars.
 const extract=screen(`
 float distanceAt(vec2 uv){return lens.z/(1.-texture2D(zMap,uv).r*(1.-lens.z/lens.w));}
 float side(vec2 uv,float z,float radius){
   float delta=(z-distanceAt(uv))/radius;
   return clamp(delta,-1.,1.)*(1.-smoothstep(1.,3.7,abs(delta)));
 }
 float occlusion(vec2 uv,vec2 o,float z,float r){
   return max(0.,side(uv+o,z,r)+side(uv-o,z,r)-.095);
 }
 vec3 bright(vec2 uv){
   vec3 c=max(vec3(0.),texture2D(sceneMap,uv).rgb);
   float l=dot(c,vec3(.25,.66,.09));
   return min(c,vec3(9.))*smoothstep(cut*.61,cut*1.6,l);
 }
 void main(){
  vec2 d=px*1.06;
  float z=distanceAt(v);
  float focus=smoothstep(1.8,3.,z)*(1.-smoothstep(14.,44.,z));
  float ao=0.;
  if(focus>0.&&simple<.5){
   float r=.19;
   vec2 p=clamp(lens.xy*r/z,px*2.5,px*18.);
   ao=occlusion(v,vec2(p.x,0.),z,r)+occlusion(v,vec2(0.,p.y),z,r);
   ao+=occlusion(v,p*.65,z,r)+occlusion(v,p*vec2(.65,-.65),z,r);
  }
  gl_FragColor=vec4(.25*(bright(v+d)+bright(v-d)+bright(v+vec2(d.x,-d.y))+bright(v+vec2(-d.x,d.y))),min(ao*.091,.31)*focus);
 }`,false);
 const print=screen(`
 float distanceAt(vec2 uv){
   return lens.z/(1.-texture2D(zMap,uv).r*(1.-lens.z/lens.w));
 }
 vec3 scatter(vec2 uv,float mip){
  vec2 o=px*exp2(mip)*2.;
  return .25*(textureLod(lightMap,uv+o,mip).rgb+textureLod(lightMap,uv-o,mip).rgb+
              textureLod(lightMap,uv+vec2(o.x,-o.y),mip).rgb+textureLod(lightMap,uv+vec2(-o.x,o.y),mip).rgb);
 }
 void main(){
  vec3 c=texture2D(sceneMap,v).rgb;
  float z=distanceAt(v);
  vec2 uv=v-.5;
  // Project a short displacement down the road into the current view.
  // Local cabin geometry and dashboard stay fixed relative to the viewer.
  vec2 travel=(shift.xy*lens.xy-uv*shift.z)/max(z,1.);
  travel.x+=yaw*(lens.x+uv.x*uv.x/lens.x);
  travel*=smoothstep(1.6,3.6,z);
  // Reproject the visible depth sample. In chase shots the car and
  // camera move together; only scenery should pick up road speed.
  if(chase>.5&&z<12.){
    vec3 pos=(cameraWorld*vec4(uv*z/lens.xy,-z,1.)).xyz;
    vec3 carBounds=abs(pos-vec3(0.,.654,0.))/vec3(1.19,.65,2.49);
    float chassis=max(max(carBounds.x,carBounds.y),carBounds.z);
    travel*=smoothstep(.992,1.05,chassis);
  }
  float width=length(travel/px);
  if(width>.55&&simple<.5){
    travel*=min(1.,11.5/width);
    vec3 accum=c;float total=1.;
    for(int i=1;i<=4;i++){
     for(int j=-1;j<=1;j+=2){
      vec2 p=v+travel*(.122*float(i*j));
      float d=distanceAt(p);
      float a=smoothstep(1.4,2.7,d)*(1.-smoothstep(.49,1.3,abs(d-z)/max(z,.1)));
      float w=a*(1.-float(i)*.104);
      accum+=texture2D(sceneMap,p).rgb*w;total+=w;
     }
    }
    c=accum/total;
  }
  c*=1.-textureLod(lightMap,v,0.).a*smoothstep(1.9,3.5,z);
  vec3 tight=textureLod(lightMap,v,1.).rgb,wide=vec3(0.),veil=vec3(0.);
  if(simple<.5){tight=scatter(v,.55);wide=scatter(v,2.45);veil=scatter(v,4.42);}
  vec3 glare=tight*.085+wide*.11+veil*.085;
  // The solar disk only contributes a lens ghost when it is actually
  // exposed in the scene. Trees and the window frame occlude the source.
  if(sunPoint.z>0.){
    vec2 toSun=sunPoint.xy-.5;
    float visible=smoothstep(1.65,5.2,textureLod(lightMap,sunPoint.xy,.65).r)*sunPoint.z;
    vec2 q=(uv+toSun*.59)*vec2(px.y/px.x,1.);
    vec2 d=(uv-toSun)*vec2(px.y/px.x,1.);
    glare+=visible*(vec3(.024,.041,.029)*(1.-smoothstep(.03,.067,length(q)))+
      vec3(.32,.15,.052)*exp(-length(d)*6.1)+vec3(.15,.086,.041)*exp(-abs(d.y)*170.-abs(d.x)*6.));
  }
  vec3 col=max(vec3(0.),c+glare*mix(.28,1.,smoothstep(.95,3.,z)));
  // A drop refracts the HDR scene first. Broad glints borrow colour from
  // in-frame light sources. The opaque depth comparison is on the glass pass.
  if(wet>.5){
    vec4 rain=texture2D(rainMap,v);
    if(rain.a>.001||rain.b>.002){
     vec2 n=(rain.rg-.5)*2.;
     float h=rain.b;
     float mist=rain.a;
     float steep=clamp(length(n),0.,1.);
     vec2 offset=n*vec2(px.x/px.y,1.);
     vec2 refractUv=v-offset*(.008+.022*h);
     vec3 refracted=texture2D(sceneMap,refractUv).rgb;
     vec3 wash=textureLod(sceneMap,v+offset*.032,0.).rgb;
     vec3 prism=min(vec3(3.),mix(refracted,wash,.296));
     vec3 pin=textureLod(lightMap,v+offset*.106,1.376).rgb;
     vec3 spot=textureLod(lightMap,v,3.87).rgb;
     vec3 sky=texture2D(sceneMap,clamp(v+vec2(.012,.089),.0,1.)).rgb;
     float cap=smoothstep(.095,.59,dot(n,vec2(-.47,.88)));
     float scale=.173+min(1.,dot(sky+spot,vec3(.27,.56,.17)));
     vec3 rim=vec3(.79,.895,1.)*scale*(.037+.481*cap*cap);
     vec3 highlight=pin*1.3+spot*.448+rim;
     float catchLight=pow(clamp(dot(n,vec2(-.335,.942)),0.,1.),6.);
     highlight+=catchLight*min(vec3(.65),vec3(.114,.14,.179)+wide*.61+spot*1.5);
     float bend=clamp(h*1.31+.77*steep,0.,1.)*smoothstep(.003,.105,h);
     float strength=.638+.172*steep;
     col=mix(col,prism*(.893-.47*steep)+highlight,bend*strength);
     col+=mist*(vec3(.0011,.0017,.00237)+spot*.058+wide*.029);
    }
  }
  float luma=dot(col,vec3(.2126,.7152,.0722));
  col=mix(vec3(luma),col,.909);
  col*=mix(vec3(.92,.974,1.053),vec3(1.032,1.003,.945),smoothstep(.035,.73,luma));
  col*=1.033-.35*dot(uv,uv);
  gl_FragColor=vec4(col*exposure,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  // Sub-LSB dither on the display signal softens gradients in the sky.
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  gl_FragColor.rgb+=(grain-.5)/255.;
  gl_FragColor.rgb+=vec3(.006,-.001,.0)+vec3(.005,.01,.017)*(1.-smoothstep(.0,.27,luma));
 }`,true);
 const forward=new T.Vector3(),reduced=matchMedia('(prefers-reduced-motion: reduce)');
 function warm(scene:T.Scene,camera:T.PerspectiveCamera){
  const old=gl.getRenderTarget();
  // The offscreen rehearsal compiles a linear target. The first on-screen
  // composite needs its own output colour transform and tone mapping. Queue it
  // against the default framebuffer without drawing over the showroom.
  // FullScreenQuad uses only position and UV. A normal attribute creates a
  // different HAS_NORMAL variant and still stalls on the first drive frame.
  const plane=new T.PlaneGeometry(2,2);
  plane.deleteAttribute('normal');
  const preview=new T.Mesh(plane,print.material);
  try{
   gl.setRenderTarget(null);
   const display=gl.compileAsync(preview,camera);
   gl.setRenderTarget(frame);
   const visible=new T.Group();
   scene.traverseVisible(o=>{if((o as T.Mesh).isMesh&&o.layers.test(camera.layers))visible.children.push(o);});
   return Promise.all([display,gl.compileAsync(visible,camera,scene),rain.warm(camera)]).finally(()=>plane.dispose());
  }catch(error){plane.dispose();throw error;}
  finally{gl.setRenderTarget(old)}
 }
 function render(scene:T.Scene,camera:T.PerspectiveCamera,sun:T.Vector3,speed:number,turn:number,chase=false,exposure=1){
  uniforms.exposure.value=exposure;
  uniforms.simple.value=+(quality.msaa===0);
  gl.getDrawingBufferSize(size);
  const scale=Math.min(1,Math.sqrt(quality.drive/(size.x*size.y)));
  const w=Math.max(2,Math.round(size.x*scale)),h=Math.max(2,Math.round(size.y*scale));
  const targetSamples=Math.min(quality.msaa,gl.capabilities.maxSamples);
  if(frame.samples!==targetSamples){frame.dispose();frame.samples=targetSamples;}
  if(frame.width!==w||frame.height!==h){
   frame.setSize(w,h);glow.setSize(Math.max(2,w>>2),Math.max(2,h>>2));
   uniforms.px.value.set(1/w,1/h);
  }
  camera.updateMatrixWorld();
  const p=camera.projectionMatrix.elements;
  uniforms.lens.value.set(.5*p[0],.5*p[5],camera.near,camera.far);
  uniforms.cameraWorld.value.copy(camera.matrixWorld);uniforms.chase.value=+chase;
  const shutter=reduced.matches?0:chase?.008:.0105;
  uniforms.shift.value.copy(forward.set(0,0,-1).transformDirection(camera.matrixWorldInverse)).multiplyScalar(shutter*speed);
  uniforms.yaw.value=T.MathUtils.clamp(turn,-.8,.8)*shutter;
  const s=uniforms.sunPoint.value.copy(sun).transformDirection(camera.matrixWorldInverse);
  if(s.z<-.01){
   s.x=.5-.5*p[0]*s.x/s.z;s.y=.5-.5*p[5]*s.y/s.z;
   s.z=T.MathUtils.smoothstep(Math.min(s.x,s.y,1-s.x,1-s.y),0,.072);
  }else s.z=0;
  const old=gl.getRenderTarget();
  try{
   gl.setRenderTarget(frame);gl.render(scene,camera);
   uniforms.wet.value=+rain.active;
   if(rain.active)uniforms.rainMap.value=rain.draw(camera,depth,w,h);
   gl.setRenderTarget(glow);extract.render(gl);
  }finally{gl.setRenderTarget(old)}
  print.render(gl);
 }
 return {render,renderSide,warm,stats:()=>({hdr,msaa:frame.samples,width:frame.width,height:frame.height,shutterDistance:uniforms.shift.value.length()})};
}
