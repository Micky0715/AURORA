import * as T from 'three';
import {blendAt,type ForestRange,type Survey,type forestDraws} from './forest.ts';
import {quality} from './quality.ts';

// This module is dynamically imported only by the Vite development server.
// The selection stays on one survey ID until the operator explicitly changes it.
export function vegetationDebug(track:T.Group,survey:Survey,sectors:ReturnType<typeof forestDraws>['sectors'],range:ForestRange){
 const panel=document.createElement('section'),readout=document.createElement('pre');
 panel.style.cssText='position:fixed;z-index:50000;top:82px;left:16px;background:#081118ef;color:#d1f2e8;padding:14px;border-radius:10px;font:12px monospace;line-height:1.5';
 const form=document.createElement('form'),input=document.createElement('input'),nearest=document.createElement('button');
 input.placeholder='Tree ID';input.style.cssText='color:#fff;width:9em;background:#24343f;border:0;padding:4px';
 nearest.textContent='跟踪最近';nearest.type='button';
 form.append(input,nearest);panel.append('Vegetation Debug',form,readout);document.body.append(panel);
 const eye=range.observer.value;
 let selected=survey.trees.find(t=>t.id===new URLSearchParams(location.search).get('vegetation'));
 function closest(){
  let best=Infinity;
  for(const tree of survey.trees){
   const p=tree.origin,d=(p.x-eye.x)**2+(p.z-eye.y)**2;
   if(d<best&&tree.detail){selected=tree;best=d;}
  }
  input.value=selected?.id||'';
 }
 if(selected)input.value=selected.id;
 nearest.onclick=closest;
 form.onsubmit=e=>{e.preventDefault();selected=survey.trees.find(t=>t.id===input.value.trim().toUpperCase());};
 const box=new T.Sphere(),frustum=new T.Frustum(),vp=new T.Matrix4();
 let camera:T.Camera|undefined;
 const layer=new T.Box3Helper(new T.Box3(),0x29ffbd);
 layer.frustumCulled=false;layer.visible=false;layer.renderOrder=120;
 layer.onBeforeRender=(_r,_s,c)=>{if(c.layers.isEnabled(0)&&(c as T.PerspectiveCamera).isPerspectiveCamera)camera=c;};
 track.add(layer);
 const update=()=>{
  panel.hidden=true;layer.visible=false;
  if(!track.visible||!track.parent||document.body.classList.contains('touring')||!document.body.classList.contains('driving'))return;
  panel.hidden=false;
  if(!selected&&input.value==='')closest();
  if(!selected){readout.textContent='无此 ID';return;}
  const t=selected,p=t.origin,s=sectors.get(t.chunk);
  const distance=Math.hypot(eye.x-p.x,eye.y-p.z);
  const [hi,mid,far]=t.detail?blendAt(distance,quality.msaa):[0,0,1];
  layer.visible=true;layer.box.setFromCenterAndSize(p,new T.Vector3(.5,.12,.5));
  layer.box.max.y+=t.scale.y*4.55;
  box.center.copy(p);box.center.y+=t.scale.y*2.2;
  box.radius=3*t.scale.y;box.applyMatrix4(track.matrixWorld);
  const visible=camera&&frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)).intersectsSphere(box);
  const fmt=(v:T.Vector3)=>v.toArray().map(n=>n.toFixed(3)).join(' ');
  readout.textContent=[
   'Tree ID      '+t.id,'Chunk ID     '+t.chunk,'World (m)    '+fmt(p),
   'Car frame    '+fmt(p.clone().applyMatrix4(track.matrixWorld)),
   'Root height  '+p.y.toFixed(5),'Terrain      '+t.terrain.toFixed(5),
   'LOD H/M/F    '+[hi,mid,far].map(n=>Math.round(100*n)).join('/'),
   'Visibility   '+(visible?'in frustum':'outside frustum'),
   'Distance XZ  '+distance.toFixed(2)+' m','Scale        '+fmt(t.scale),
   'Chunk        '+(!s?'permanent':s.resident?'resident':'dormant')+' / '+(s?.revision||0)
  ].join('\n');
 };
 const handle=setInterval(update,120);
 import.meta.hot?.dispose(()=>{clearInterval(handle);panel.remove();layer.removeFromParent();layer.dispose();});
}
