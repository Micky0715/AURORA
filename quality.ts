import * as T from 'three';

// Explicit modes avoid oscillations between resolutions. High is the desktop
// default. A URL override is session-only and never overwrites a preference.
const presets={
 high:{cap:1.8,budget:4450000,drive:2770000,msaa:4,shadow:2048,water:768,rate:34,mirrors:25,reflector:960,probe:1,
   grass:52,ferns:39,stands:79,trees:129,scrub:72,fadeNear:86,fadeFar:148},
 medium:{cap:1.28,budget:2300000,drive:1630000,msaa:2,shadow:1536,water:576,rate:40,mirrors:38,reflector:768,probe:1,
   grass:34,ferns:30,stands:57,trees:97,scrub:49,fadeNear:54,fadeFar:105},
 low:{cap:1,budget:1210000,drive:960000,msaa:0,shadow:1024,water:384,rate:72,mirrors:67,reflector:480,probe:3,
   grass:21,ferns:21,stands:39,trees:64,scrub:32,fadeNear:29,fadeFar:71}
};
type Level=keyof typeof presets;
const valid=(x:unknown):x is Level=>x==='low'||x==='medium'||x==='high';
const key='aurora.raster';
function initial():Level{
 const pick=new URLSearchParams(location.search).get('quality');
 if(valid(pick))return pick;
 try{const saved=localStorage.getItem(key);if(valid(saved))return saved;}catch{}
 return 'high';
}
export let level=initial();
export let quality=presets[level];
export function resolution(w:number,h:number){
 return Math.min(quality.cap,window.devicePixelRatio,Math.sqrt(quality.budget/Math.max(1,w*h)));
}
export function shadowSize(light:T.DirectionalLight){
 const shadow=light.shadow;
 if(shadow.mapSize.x===quality.shadow)return;
 shadow.mapSize.set(quality.shadow,quality.shadow);
 shadow.map?.dispose();shadow.map=null;
 shadow.mapPass?.dispose();shadow.mapPass=null;
 shadow.needsUpdate=true;
}
export function setupQuality(redraw:()=>void){
 const inputs=document.querySelectorAll<HTMLSelectElement>('[data-quality]');
 function apply(){
   for(const e of inputs)e.value=level;
   redraw();
 }
 inputs.forEach(select=>select.onchange=()=>{
   if(!valid(select.value)||level===select.value)return;
   level=select.value;quality=presets[level];
   try{localStorage.setItem(key,level);}catch{}
   apply();
 });
 apply();
}
