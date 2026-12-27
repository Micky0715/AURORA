import * as T from 'three';
import {action,type Action,type Vehicle} from './vehicle';

const el=(id:string)=>document.getElementById(id)!;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
type DriverMode='compact'|'full'|'none';
const defaults={height:.014,forward:.065,pitch:-8.6*Math.PI/180,horizontal:94,driver:'compact' as DriverMode,feedback:true};
export function seatCamera(vehicle:Vehicle){
 const preferences={...defaults};
 const current=()=>document.body.classList.contains('touring')||document.body.classList.contains('handoff')?defaults:preferences;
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
 let exitLook=0;
 let framing=0,velocityFov=0;
 let clock=0,sway=0,pitchOffset=0,previous=0,gear=1,pulse=0,startPulse=0;
 function reset(velocity=0,stage=1){
  clock=framing=velocityFov=0;exitLook=sway=pitchOffset=pulse=0;previous=velocity;gear=stage;
  startPulse=vehicle.ready?1:0;
 }
 function apply(camera:T.PerspectiveCamera,dt:number,travel:number,speed:number,turn:number,stage:number,yaw:number,look:number,mode:'leftGlass'|'rightGlass'|'scenic'|'inside',bend=0,zoom=0,down=0,angle=0,feedback=1){
  if(dt>0){
   clock+=dt;
   framing=T.MathUtils.damp(framing,+(mode==='scenic'),5,dt);
   velocityFov=T.MathUtils.damp(velocityFov,2.35*T.MathUtils.smoothstep(speed,24,56),3.5,dt);
   if(stage!==gear&&speed>1)pulse=1;
   gear=stage;
   pulse=Math.max(0,pulse-dt*4.7);startPulse=Math.max(0,startPulse-dt*1.47);
   const acceleration=T.MathUtils.clamp((speed-previous)/dt,-15,9);previous=speed;
   pitchOffset=T.MathUtils.damp(pitchOffset,acceleration*.00132,7,dt);
   exitLook=T.MathUtils.damp(exitLook,bend*Math.min(.31,speed*.016),4.6,dt);
   sway=T.MathUtils.damp(sway,-(turn+bend*.94)*Math.min(speed,37)*.00077*feedback,8,dt);
  }
  const preferences=current();
  const response=preferences.feedback&&!reduced.matches;
  const impulse=Math.sin(pulse*Math.PI)*.009;
  const bodyPitch=response?(pitchOffset-impulse)*feedback:0;
  const bump=response?Math.min(1,speed/34)*(.00082*Math.sin(travel*.86)+.00061*Math.sin(1.79*travel+.62)+.00018*Math.sin(travel*4.37)):0;
  const idle=response&&vehicle.ready?.00016*Math.sin(clock*54.8)+startPulse*.00094*Math.sin(clock*38):0;
  const aspect=camera.aspect,vertical=1-T.MathUtils.smoothstep(aspect,.61,1.29);
  const hfov=preferences.horizontal-zoom+(response?velocityFov:0)-framing*7;
  const vfov=T.MathUtils.clamp(Math.atan(Math.tan(Math.PI*hfov/360)/aspect)*360/Math.PI,42,81)-vertical*(.63*zoom+framing*5);
  if(Math.abs(camera.fov-vfov)>.0001){camera.fov=vfov;camera.updateProjectionMatrix();}
  const full=preferences.driver==='full';
  const slide=full?Math.min(preferences.forward,.005):preferences.forward;
  camera.position.set(.342+(response?sway*.55:0),.964+preferences.height+idle+bump+framing*.009-vertical*.025,
    -.148+slide-bodyPitch*.55-vertical*.073+framing*.01);
  const lookX=yaw+angle+exitLook*(1-T.MathUtils.smoothstep(Math.abs(yaw),.22,.9));
  const pitch=look+down+preferences.pitch-(full?.082:0)+bodyPitch+framing*.092-vertical*.049;
  camera.lookAt(viewRay.set(Math.sin(lookX),Math.tan(pitch),Math.cos(lookX)).add(camera.position));
  if(response)camera.rotateZ(sway);
 }
 // Short reverse over the glove, with the camera entirely inside the door.
 // A shoulder insert is a separate lens. The continuous tunnel view uses apply().
 function insert(camera:T.PerspectiveCamera,side:number,pull:number,steering:number){
   const k=side>0?1:-1,shift=Math.abs(side)-1;
   // The fingers follow the rotating rim. The column-mounted blade stays still.
   const rise=.135*Math.sin(steering)*k;
   camera.position.set(.343+(.289+shift*.015)*k,.839+shift*.012+rise*.45,.217+shift*.029);
   camera.lookAt(.343+.163*k,.758+rise,.398-pull*.001);
   const portrait=1-T.MathUtils.smoothstep(camera.aspect,.59,1.15);
   camera.fov=40.7+shift*3+portrait*21.7;camera.updateProjectionMatrix();
 }
 return {apply,insert,get preferences(){return current();},reset};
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
  dispatch(action('set_camera',{view:v==='leftGlass'?'rightGlass':v==='rightGlass'?'inside':'leftGlass'}));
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
