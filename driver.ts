import * as T from 'three';
import {action,type Action,type Vehicle} from './vehicle';

const el=(id:string)=>document.getElementById(id)!;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
type DriverMode='compact'|'full'|'none';
const defaults={height:.012,forward:.052,pitch:-.163,horizontal:95,driver:'compact' as DriverMode,feedback:true};
export function seatCamera(vehicle:Vehicle){
 const preferences={...defaults};
 const onChange=(id:string,fn:(v:string)=>void)=>{
  const input=el(id) as HTMLInputElement;
  input.oninput=()=>{
   fn(input.value);
   const out=input.parentElement?.querySelector('output');
   if(out)out.textContent=input.value+(id==='seatAngle'||id==='seatPitch'?'°':' cm');
  };
 };
 onChange('seatRise',s=>preferences.height=Number(s)/100);
 onChange('seatSlide',s=>preferences.forward=Number(s)/100);
 onChange('seatPitch',s=>preferences.pitch=Number(s)*Math.PI/180);
 onChange('seatAngle',s=>preferences.horizontal=Number(s));
 onChange('driverFit',v=>preferences.driver=v as DriverMode);
 const feedback=el('feedback') as HTMLInputElement;
 feedback.onchange=()=>preferences.feedback=feedback.checked;
 el('seatDefault').onclick=()=>{
  Object.assign(preferences,defaults);
  for(const id of ['seatRise','seatSlide','seatPitch','seatAngle','driverFit']){
   const input=el(id) as HTMLInputElement;
   input.value=input.dataset.home!;input.dispatchEvent(new Event('input'));
  }
  feedback.checked=true;
 };
 const viewRay=new T.Vector3();
 let clock=0,sway=0,pitchOffset=0,previous=0,gear=1,pulse=0,startPulse=0;
 function reset(){
  clock=0;sway=pitchOffset=previous=pulse=0;gear=1;
  startPulse=vehicle.ready?1:0;
 }
 function apply(camera:T.PerspectiveCamera,dt:number,travel:number,speed:number,turn:number,stage:number,yaw:number,look:number,mode:'chase'|'scenic'|'inside'){
  if(dt>0){
   clock+=dt;
   if(stage!==gear&&speed>1)pulse=1;
   gear=stage;
   pulse=Math.max(0,pulse-dt*4.7);startPulse=Math.max(0,startPulse-dt*1.47);
   const acceleration=T.MathUtils.clamp((speed-previous)/dt,-15,9);previous=speed;
   pitchOffset=T.MathUtils.damp(pitchOffset,acceleration*.00132,7,dt);
   sway=T.MathUtils.damp(sway,-turn*Math.min(speed,36)*.00087,8,dt);
  }
  const response=preferences.feedback&&!reduced.matches;
  const impulse=Math.sin(pulse*Math.PI)*.009;
  const bodyPitch=response?pitchOffset-impulse:0;
  const bump=response?Math.min(1,speed/34)*(.00082*Math.sin(travel*.86)+.00061*Math.sin(1.79*travel+.62)+.00018*Math.sin(travel*4.37)):0;
  const idle=response&&vehicle.ready?.00016*Math.sin(clock*54.8)+startPulse*.00094*Math.sin(clock*38):0;
  const aspect=camera.aspect,ext=mode!=='inside';
  const hfov=preferences.horizontal;
  // At 4:3 and narrower prevent an impractically tall image. Keep the calibrated field at 16:9.
  const vfov=mode==='chase'?42:mode==='scenic'?56:T.MathUtils.clamp(Math.atan(Math.tan(Math.PI*hfov/360)/aspect)*360/Math.PI,42,83);
  if(Math.abs(camera.fov-vfov)>.0001){camera.fov=vfov;camera.updateProjectionMatrix();}
  if(mode==='chase'){
   camera.position.set(1.77+1.9*Math.sin(yaw),1.26+look*1.4,-5.72);
   camera.lookAt(0,.65,.5);
   return;
  }
  const full=preferences.driver==='full';
  const slide=full?Math.min(preferences.forward,.005):preferences.forward;
  if(mode==='scenic')camera.position.set(0,1.25+bump,2.865);
  else camera.position.set(.342+(response?sway*.55:0),.964+preferences.height+idle+bump,-.148+slide-bodyPitch*.55);
  const lookX=yaw-(ext?.16:0);
  const pitch=look+(ext?.022:preferences.pitch-(full?.082:0))+bodyPitch;
  camera.lookAt(viewRay.set(Math.sin(lookX),Math.tan(pitch),Math.cos(lookX)).add(camera.position));
  if(response)camera.rotateZ(sway*(ext?.42:1));
 }
 return {apply,preferences,reset};
}

export function immersion(dispatch:(a:Action)=>unknown){
 let hide=0,hint=0,autoScreen=false;
 const page=document.body;
 const engaged=()=>page.classList.contains('driving')&&!page.classList.contains('touring')&&!page.classList.contains('handoff');
 function wake(){
  if(!engaged())return;
  page.classList.add('awake');
  clearTimeout(hide);hide=window.setTimeout(()=>page.classList.remove('awake'),2650);
 }
 function menu(open:boolean){
  page.classList.toggle('roadPanel',open);
  el('roadSettings').setAttribute('aria-expanded',String(open));
  if(!open)wake();
 }
 function intro(){
  page.classList.add('roadHint');
  clearTimeout(hint);hint=window.setTimeout(()=>page.classList.remove('roadHint'),4350);
 }
 function toggle(active:boolean){
  if(active&&engaged()){intro();wake();}
  if(!active){
   clearTimeout(hide);clearTimeout(hint);page.classList.remove('roadHint','awake','roadPanel');
   if(autoScreen&&document.fullscreenElement)void document.exitFullscreen().catch(()=>{});
   autoScreen=false;
  }
 }
 function fullscreen(on:boolean){
  if(on&&document.fullscreenEnabled&&!document.fullscreenElement){
   void document.documentElement.requestFullscreen().then(()=>autoScreen=true).catch(()=>{});
  }else if(!on&&document.fullscreenElement)void document.exitFullscreen().catch(()=>{});
 }
 el('roadSettings').onclick=()=>menu(!page.classList.contains('roadPanel'));
 el('roadClose').onclick=()=>menu(false);
 el('roadHome').onclick=()=>el('drive').click();
 el('roadPause').onclick=()=>{el('pause').click();wake();};
 el('roadMic').onclick=()=>el('liveVoice').click();
 el('roadAngle').onclick=()=>{
  const v=page.dataset.roadCamera;
  dispatch(action('set_camera',{view:v==='inside'?'chase':v==='chase'?'scenic':'inside'}));
 };
 const move=()=>wake();
 window.addEventListener('pointermove',move,{passive:true});
 window.addEventListener('pointerdown',move,{passive:true});
 window.addEventListener('keydown',e=>{
  if(!engaged()||e.ctrlKey||e.altKey||e.metaKey||e.repeat||e.isComposing||e.target instanceof HTMLInputElement&&e.target.type==='text'||e.target instanceof HTMLTextAreaElement)return;
  if(e.code==='Escape'&&page.classList.contains('roadPanel')){e.preventDefault();e.stopImmediatePropagation();menu(false);}
  if(e.code==='KeyF'){e.preventDefault();e.stopImmediatePropagation();fullscreen(!document.fullscreenElement);}
  if(e.code==='KeyG'){e.preventDefault();e.stopImmediatePropagation();menu(!page.classList.contains('roadPanel'));}
  if(e.code==='KeyX'){e.preventDefault();e.stopImmediatePropagation();el('roadAngle').click();wake();}
 },true);
 document.addEventListener('fullscreenchange',()=>{
  if(!document.fullscreenElement)autoScreen=false;
  if(engaged())wake();
 });
 const adopt=(ownsScreen:boolean)=>{
  autoScreen=!!(ownsScreen&&document.fullscreenElement);
  wake();
 };
 return {toggle,fullscreen,menu,wake,intro,adopt};
}