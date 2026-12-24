import {quality} from './quality';
import * as T from 'three';
import {optics} from './glass';

// The road moves around the fixed car. The sky PMREM has no information
// about the nearby trees or asphalt. A second probe adds only their sharp
// clearcoat response. Layer 7 excludes the vehicle, mirrors and the probe.
export function roadProbe(renderer:T.WebGLRenderer,world:T.Scene){
 const rt=new T.WebGLCubeRenderTarget(128,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,depthBuffer:true});
 const cube=new T.CubeCamera(.22,1250,rt);
 cube.position.set(0,1.015,-.19);
 cube.layers.set(7);
 for(const eye of cube.children)eye.layers.set(7);
 optics.roadCapture.value=rt.texture;
 let last=-100,frame=0,face=0,count=0,cycles=0,started=false;
 function clear(){optics.roadGloss.value=0;started=false;last=-100;}
 function update(chase:boolean,meters:number,live:boolean){
   if(!chase){if(started)clear();return;}
   if(started&&frame++%quality.probe!==0)return;
   if(started&&(!live||Math.abs(meters-last)<.06))return;
   const target=renderer.getRenderTarget(),prior=renderer.shadowMap.autoUpdate,dirty=renderer.shadowMap.needsUpdate;
   const oldCube=renderer.getActiveCubeFace(),oldMip=renderer.getActiveMipmapLevel();
   try{
    renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=false;
    if(!started||Math.abs(meters-last)>12){
      cube.update(renderer,world);count+=6;cycles++;face=0;started=true;
    }else{
      // Rebuild the reflections over six frames, without six extra draws per frame.
      const side=[0,1,5,4,2,3][face];
      const eye=cube.children[side] as T.PerspectiveCamera;
      rt.texture.generateMipmaps=face===5;
      renderer.setRenderTarget(rt,side);
      renderer.render(world,eye);
      count++;face=(face+1)%6;if(!face)cycles++;
    }
    last=meters;optics.roadGloss.value=1;
   }finally{
    rt.texture.generateMipmaps=true;
    renderer.setRenderTarget(target,oldCube,oldMip);
    renderer.shadowMap.autoUpdate=prior;renderer.shadowMap.needsUpdate=dirty;
   }
 }
 return {clear,update,stats:()=>({faces:count,cycles,active:started})};
}
