// A still is sampled from the live render after the same jittered composite
// shown to the visitor. No DOM, proxy thumbnail or Cycles still is captured.
export function livePhoto(surface:HTMLCanvasElement,stage:()=>void,blocked:()=>boolean){
 const button=document.getElementById('photoMode') as HTMLButtonElement;
 const shutter=document.getElementById('shutter') as HTMLButtonElement;
 const exit=document.getElementById('exitPlate')!;
 let active=false,request=0,epoch=0;
 const close=()=>{
  request=0;epoch++;active=false;shutter.disabled=false;
  button.setAttribute('aria-pressed','false');
  document.body.classList.remove('plate');
  stage();
 };
 function open(){
  active=true;epoch++;
  document.body.classList.add('plate');
  button.setAttribute('aria-pressed','true');
  shutter.textContent='保存 PNG';stage();
 }
 button.onclick=()=>{if(!blocked())open();};
 // Same live optics and frameless mode. No unsolicited file download.
 function showcase(on:boolean){
  if(active===on)return;
  // Director already owns a frameless viewport. Reuse the live photo flag
  // and optics without rebuilding the layout or interrupting dialogue.
  request=0;epoch++;active=on;
  button.setAttribute('aria-pressed',String(on));
 }
 exit.onclick=close;
 shutter.onclick=()=>{
  if(active&&!request&&!shutter.disabled){
   request=performance.now();shutter.disabled=true;shutter.textContent='采样中…';
  }
 };
 function key(e:KeyboardEvent){
  if(e.isComposing||e.repeat||e.altKey||e.ctrlKey||e.metaKey||
    e.target instanceof HTMLInputElement||e.target instanceof HTMLTextAreaElement||
    document.querySelector('dialog[open]')||blocked())return;
  if(!active&&e.code!=='KeyP')return;
  if(active&&e.code==='Tab')return;
  if(e.code==='KeyP')active?close():button.click();
  else if(e.code==='Escape')close();
  else if(e.code==='Space'||e.code==='Enter')e.target===exit?close():shutter.click();
  else if(e.code==='KeyF'){
   const promise=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.();
   void promise?.catch(()=>{});
  }
  e.preventDefault();e.stopImmediatePropagation();
 }
 window.addEventListener('keydown',key,true);
 function capture(){
  if(!request||!active)return;
  request=0;
  const id=epoch;
  surface.toBlob(blob=>{
   if(!active||id!==epoch)return;
   shutter.disabled=false;
   if(!blob){shutter.textContent='重试保存';return;}
   const link=document.createElement('a');
   link.href=URL.createObjectURL(blob);
   link.download='AURORA-'+new Date().toISOString().replace(/[^0-9]/g,'')+'.png';
   link.click();
   shutter.textContent='已导出';
   window.setTimeout(()=>{if(active&&id===epoch&&!request)shutter.textContent='保存 PNG';},1400);
   window.setTimeout(()=>URL.revokeObjectURL(link.href),4000);
  },'image/png');
 }
 return {get active(){return active;},get pending(){return request>0;},get late(){return !!request&&performance.now()-request>1700;},capture,close,showcase};
}
