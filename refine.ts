import * as T from 'three';
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js';

// Accumulate the displayed pixels after MSAA, glass compositing and tone mapping.
// No history is used in motion. The mirror is already blurred over several pixels.
export function stillPass(renderer:T.WebGLRenderer,camera:T.PerspectiveCamera,scene:T.Scene){
 const offsets=[[1,-3],[-1,3],[5,1],[-5,-1],[-3,-5],[3,5],[7,-7],[-7,7]];
 let n=0,ready=0,frame:T.FramebufferTexture,mean:T.WebGLRenderTarget;
 const uniforms={source:{value:null as T.Texture|null},weight:{value:1}};
 const blend=new T.ShaderMaterial({uniforms,transparent:true,depthTest:false,depthWrite:false,toneMapped:false,
  vertexShader:'varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:'varying vec2 v;uniform sampler2D source;uniform float weight;void main(){gl_FragColor=vec4(texture2D(source,v).rgb,weight);}'});
 const quad=new FullScreenQuad(blend);
 function reset(now:number){n=0;ready=now+320;}
 function step(now:number){
  if(n>=offsets.length||now<ready)return;
  const {width:w,height:h}=renderer.domElement;
  if(!w||!h||w*h>4500000)return;
  if(!frame||frame.image.width!==w||frame.image.height!==h){
   frame?.dispose();mean?.dispose();
   frame=new T.FramebufferTexture(w,h);
   mean=new T.WebGLRenderTarget(w,h,{depthBuffer:false});
  }
  const p=camera.projectionMatrix, x=p.elements[8],y=p.elements[9];
  const [dx,dy]=offsets[n];
  p.elements[8]+=dx/(8*w);p.elements[9]+=dy/(8*h);
  camera.projectionMatrixInverse.copy(p).invert();
  const clear=renderer.autoClear;
  try{
   renderer.render(scene,camera);
   renderer.copyFramebufferToTexture(frame);
   renderer.autoClear=false;
   renderer.setRenderTarget(mean);
   uniforms.source.value=frame;uniforms.weight.value=1/(n+1);quad.render(renderer);
   renderer.setRenderTarget(null);
   uniforms.source.value=mean.texture;uniforms.weight.value=1;quad.render(renderer);
   n++;
  }finally{
   renderer.setRenderTarget(null);renderer.autoClear=clear;
   p.elements[8]=x;p.elements[9]=y;camera.projectionMatrixInverse.copy(p).invert();
  }
 }
 function present(){
   if(!mean||n!==offsets.length)return false;
   // WebGL clears the default framebuffer between animation frames.
   // Replay the settled accumulation only on a shutter request.
   uniforms.source.value=mean.texture;uniforms.weight.value=1;quad.render(renderer);
   return true;
 }
 return {reset,step,present,get samples(){return n;}};
}
