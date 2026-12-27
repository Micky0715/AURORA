import {AcousticZone,surroundings} from './acoustic-zone';
import type {Shift,ShiftCue} from './powertrain';
type Motion={
 active:boolean;paused:boolean;speed:number;gear:number;rpm:number;gas:number;brake:number;
 throttle:number;load:number;engineBrake:number;exhaust:number;cut:number;blip:number;
 rain:number;wet:number;tunnel:number;station:number;combustion:number;electric:number;regen:number;
};
import {lines,speechFile} from './dialogue';
import type {EventName,Vehicle} from './vehicle';

const motor=['idle','low','mid','pull','high','coast'];
const palette=['starter','flare','lift','lowRelease','highRelease','shiftUp','shiftDown','cutout','exhaust',
 'latch','unseal','thunk','insideClose','unlock','liftStart','liftRun','liftEnd','forest','lake','tires','wind','room','tick','tock','buckle','paddle','ignis'];
const clips:Record<string,string>={};
for(const k of ['roof','drops','shower','spray','wipeUp','wipeBack','splash','servo','vault'])clips[k]='acoustics/road/'+k+'.wav';
for(const k of motor)clips[k]='motor-'+k+'.wav';
// Two CC0 beds retain the same RPM anchors with the recorded sweep removed.
clips.pull='acoustics/road/thrust.wav';
clips.cruise='acoustics/road/cruise.wav';
for(const [id,base] of Object.entries({low:'low',mid:'mid',coast:'roll',high:'high',rotor:'rotor',induction:'induction',joint:'joint'})){
 clips[id]='acoustics/traction/'+base+'.wav';
}
for(const k of palette)clips[k]='acoustics/'+k+'.wav';
for(const k of ['Score90','Score45'])clips[k]='acoustics/'+k+'.mp3';

for(const k of Object.keys(lines))clips['speech/'+k]=speechFile(k);

type Bus='engine'|'ambient'|'assistant'|'music';
type Destination=Bus|'external'|'effects';
type NodePair={source:AudioBufferSourceNode,volume:GainNode,pan:StereoPannerNode};
const clamp=(n:number,min=0,max=1)=>Math.min(max,Math.max(min,n));
const ramp=(p:AudioParam,value:number,now:number,t=.04)=>p.setTargetAtTime(value,now,t);
const tune=[1050,1650,2730,4500,7170];
// One decoder shared by the preload queue. This never opens an output device.
const decoder=typeof OfflineAudioContext==='undefined'?null:new OfflineAudioContext(2,1,48000);
export class Soundstage {
 readonly settings:Record<string,number>={master:.84,engine:.68,ambient:.68,assistant:.96,music:.54};
 readonly buffers=new Map<string,AudioBuffer>();
 readonly unavailable=new Set<string>();
 readonly ready:Promise<void>;
 private context?:AudioContext|OfflineAudioContext;
 private master!:GainNode;
 private analyser!:AnalyserNode;
 private scratch=new Float32Array(1024);
 private buses={} as Record<Destination,GainNode>;
 private live=new Map<string,NodePair>();
 private loops=new Map<string,NodePair>();
 private room!:GainNode;
 private motorEQ!:BiquadFilterNode;
 private lows!:BiquadFilterNode;
 private outsideEQ!:BiquadFilterNode;
 private enginePan!:StereoPannerNode;
 private lastTime=-1;private lastLift=-10;
 private space?:AcousticZone;
 private blipAt=-10;
 private oldGas=0;private throttle=0;
 private shut=false;private pauseAudio=false;private silent=false;
 private inside=false;
 private duck=false;private mic=false;private speaking=false;
 private counters:Record<string,number>={};
 private previousLatch=-1;
 private activeScore='';private scoreTime=0;private scoreStart=0;
 private scoreEnabled=true;
 private tempo=1;
 private queued?:[number,number];
 private filmMix=1;private roadMix=1;
 private started=0;
 private isCoasting=false;
 private sideMix=[0,0];
 constructor(){
  this.ready=this.preload(clips);
 }
 async preload(map:Record<string,string>){
  const entries=Object.entries(map);
  const worker=async()=>{
   while(entries.length){
    const [key,file]=entries.shift()!;
    if(this.buffers.has(key))continue;
    try{
     if(!decoder)throw Error('Web Audio');
     const response=await fetch('./assets/'+file);
     if(!response.ok)throw Error(file);
     const data=await decoder.decodeAudioData(await response.arrayBuffer());
     this.buffers.set(key,data);this.unavailable.delete(key);
    }catch{this.unavailable.add(key);}
   }
  };
  await Promise.all(Array.from({length:4},worker));
  this.connectLoops();
 }
 duration(id:string){return this.buffers.get('speech/'+id)?.duration??0;}
 get ctx(){return this.context;}
 get muted(){return this.silent;}
 get musicEnabled(){return this.scoreEnabled;}
 get unlocked(){return this.context?.state==='running';}
 get playingVoice(){return this.live.has('dialogue');}
 get scorePosition(){return this.context&&this.live.has('music')?this.scoreTime+(this.context.currentTime-this.scoreStart)*this.tempo:this.queued?.[1]??0;}
 private graph(c:BaseAudioContext){
  this.started++;
  this.master=c.createGain();this.master.gain.value=.001;
  const limiter=c.createDynamicsCompressor();
  limiter.threshold.value=-9;limiter.knee.value=9;limiter.ratio.value=8;
  limiter.attack.value=.003;limiter.release.value=.16;
  this.analyser=c.createAnalyser();this.analyser.fftSize=this.scratch.length;
  this.master.connect(limiter).connect(this.analyser).connect(c.destination);
  for(const key of ['engine','ambient','assistant','music','external','effects'] as Destination[]){
   const bus=this.buses[key]=c.createGain();
   if(!['external','effects'].includes(key))bus.connect(this.master);
  }
  this.motorEQ=c.createBiquadFilter();this.motorEQ.type='lowpass';this.motorEQ.Q.value=.27;
  this.lows=c.createBiquadFilter();this.lows.type='lowshelf';this.lows.frequency.value=205;
  this.enginePan=c.createStereoPanner();
  this.buses.effects.connect(this.motorEQ).connect(this.lows).connect(this.enginePan).connect(this.buses.engine);
  this.space=new AcousticZone(c,this.enginePan,this.buses.engine);
  this.outsideEQ=c.createBiquadFilter();this.outsideEQ.type='lowpass';this.outsideEQ.Q.value=.23;
  this.buses.external.connect(this.outsideEQ).connect(this.buses.ambient);
  // Short studio wall returns. No feedback loop and no extra context on re-entry.
  this.room=c.createGain();this.room.gain.value=.09;
  this.buses.effects.connect(this.room);
  for(const [pan,time] of [[-.67,.039],[.72,.067]]){
   const delay=c.createDelay(.15),p=c.createStereoPanner(),soft=c.createBiquadFilter();
   delay.delayTime.value=time;p.pan.value=pan;soft.frequency.value=3400;
   this.room.connect(delay).connect(soft).connect(p).connect(this.buses.engine);
  }
  this.balance();this.connectLoops();
 }
 // Same buffers, EQ, automation, IR sends and dynamics as the live graph.
 // Only a dedicated, fresh recording page can bind an offline destination.
 offline(duration:number){
  if(this.context||!Number.isFinite(duration)||duration<1||duration>120||new URLSearchParams(location.search).get('record')!=='1')
    throw Error('Use a fresh recording page');
  const c=new OfflineAudioContext(2,Math.ceil(duration*48000),48000);
  this.context=c;this.graph(c);return c;
 }
 async unlock(){
  try{
   if(!this.context){
    this.context=new AudioContext({latencyHint:'interactive'});
    this.graph(this.context);
   }
   if(this.context instanceof OfflineAudioContext)return true;
   if(this.context.state==='suspended'&&!this.pauseAudio)await this.context.resume();
   return this.unlocked;
  }catch{return false;}
 }
 // Context.state may say 'running' even though the physical output clock
 // is still at zero. Do not drop the opening chime on a cold audio device.
 async readyForFilm(signal:AbortSignal){
  void this.unlock();
  const c=this.context;
  if(!c||signal.aborted)return false;
  if(c instanceof OfflineAudioContext)return true;
  if(c.state==='running'&&c.currentTime>0)return true;
  return new Promise<boolean>(resolve=>{
   let polls=0;
   const finish=(result:boolean)=>{
    clearInterval(timer);signal.removeEventListener('abort',cancel);resolve(result);
   };
   const cancel=()=>finish(false);
   const timer=window.setInterval(()=>{
    if(c.state==='running'&&c.currentTime>0)finish(true);
    else if(++polls>=90||c.state==='closed'||signal.aborted)finish(false);
   },20);
   signal.addEventListener('abort',cancel,{once:true});
  });
 }
 private connectLoops(){
  if(!this.context||!this.buses.engine||this.shut)return;
  const tail=this.buffers.get('vault');
  if(tail)void this.space?.install(tail).catch(()=>this.unavailable.add('vault'));
  for(const key of [...motor,'cruise','rotor','induction','roof','drops','shower','spray','lowRelease','highRelease','exhaust','liftRunL','liftRunR','tires','windL','windR','room','forest','lake']){
   if(this.loops.has(key))continue;
   const id=key.replace(/(liftRun|wind)[LR]$/,'$1');
   const bus=['liftRun','roof','drops'].includes(id)?'ambient':['shower','spray','tires','wind','room','forest','lake'].includes(id)?'external':'effects';
   const node=this.create(id,bus,0,key.endsWith('L')?-.78:key.endsWith('R')?.78:id==='induction'?-.21:id==='exhaust'?.19:0,1);
   if(!node)continue;
   if(id==='tires'||id==='spray')this.space?.tyre(node.pan);
   node.source.loop=true;
   node.source.start(0,key.endsWith('R')?.47:0);
   this.loops.set(key,node);
  }
 }
 private create(id:string,bus:Destination,gain:number,pan:number,pitch:number){
  const c=this.context,b=this.buffers.get(id);
  if(!c||!b||!this.buses[bus])return;
  const source=c.createBufferSource(),volume=c.createGain(),p=c.createStereoPanner();
  source.buffer=b;source.playbackRate.value=pitch;volume.gain.value=gain;p.pan.value=clamp(pan,-1,1);
  source.connect(volume).connect(p).connect(this.buses[bus]);
  return {source,volume,pan:p};
 }
 private disconnect(node:NodePair){node.source.disconnect();node.volume.disconnect();node.pan.disconnect();}
 stop(slot:string,fade=.018){
  const node=this.live.get(slot),c=this.context;
  if(!node||!c)return;
  this.live.delete(slot);
  node.volume.gain.cancelScheduledValues(c.currentTime);
  node.volume.gain.setTargetAtTime(0,c.currentTime,Math.max(.001,fade/4));
  try{node.source.stop(c.currentTime+fade+.006);}catch{}
 }
 sound(id:string,gain=.55,pan=0,pitch=1,bus:Destination='ambient',slot=id,offset=0,delay=0){
  const c=this.context,b=this.buffers.get(id);
  if(!c||!b||offset>=b.duration||this.shut||this.pauseAudio)return false;
  this.stop(slot);
  const node=this.create(id,bus,0,pan,pitch);
  if(!node)return false;
  this.live.set(slot,node);
  const at=c.currentTime+delay;
  node.volume.gain.setValueAtTime(0,at);
  node.volume.gain.linearRampToValueAtTime(gain,at+(bus==='music'?.037:.006));
  node.source.onended=()=>{
   if(this.live.get(slot)===node)this.live.delete(slot);
   this.disconnect(node);
   if(slot==='dialogue')this.balance();
  };
  node.source.start(at,Math.max(0,offset));
  this.counters[id]=(this.counters[id]||0)+1;
  return true;
 }
 private balance(){
  const c=this.context;
  if(!c||!this.master)return;
  const t=c.currentTime;
  const soft=this.mic||this.speaking||this.playingVoice;
  this.duck=soft;
  ramp(this.master.gain,this.silent?0:this.settings.master,t,.018);
  for(const key of ['engine','ambient','assistant','music'] as Bus[]){
   const scale=key==='assistant'?1:this.mic?.035:soft?(key==='engine'?.285:.34):1;
   ramp(this.buses[key].gain,this.settings[key]*scale*(key==='music'?(this.scoreEnabled?this.filmMix:0.0):key==='assistant'?1:this.roadMix),t,soft?.035:.18);
  }
 }
 volume=(key:string,value:number)=>{
  if(!(key in this.settings))return;
  this.settings[key]=clamp(value);
  this.balance();
  document.querySelectorAll<HTMLInputElement>('[data-mix="'+key+'"]').forEach(i=>i.value=String(Math.round(this.settings[key]*100)));
 };
 mute(v=!this.silent){
  this.silent=v;this.balance();
  document.querySelectorAll<HTMLElement>('[data-mute]').forEach(el=>{el.setAttribute('aria-pressed',String(v));el.textContent=v?'取消静音':'静音';});
 }
 stage(level:number,traffic=1){
  if(this.filmMix===level&&this.roadMix===traffic)return;
  this.filmMix=level;this.roadMix=traffic;this.balance();
 }
 music(v:boolean){this.scoreEnabled=v;this.balance();}
 listenIfChanged(v:boolean){if(this.mic!==v)this.listen(v);}
 listen(v:boolean){this.mic=v;if(v)this.stop('dialogue');this.balance();}
 speak(v:boolean){this.speaking=v;this.balance();}
 dialogue(id:string,offset=0,ended?:()=>void){
  if(this.mic)return false;
  const ok=this.sound('speech/'+id,1.1,0,1,'assistant','dialogue',offset);
  if(ok&&ended)this.live.get('dialogue')?.source.addEventListener('ended',ended,{once:true});
  this.balance();return ok;
 }
 // rAF clamps a long gap for the physics. Correct *only the score*,
 // leaving speech and mechanical transients on their original clocks.
 // Keep each change under 0.15% and avoid chasing audio-quantum jitter.
 followScore(at:number){
  const c=this.context,pair=this.live.get('music');
  if(!c||!pair||this.pauseAudio||c instanceof OfflineAudioContext)return;
  const now=c.currentTime;
  const span=now-this.scoreStart;
  if(span<.038)return;
  const pos=this.scoreTime+span*this.tempo;
  const error=at-pos;
  const desired=Math.abs(error)<.032?1:1+clamp(error*.36,-.028,.028);
  const rate=clamp(desired,this.tempo-.0015,this.tempo+.0015);
  if(rate===this.tempo&&rate===1)return;
  this.scoreTime=pos;this.scoreStart=now;this.tempo=rate;
  pair.source.playbackRate.setValueAtTime(rate,now);
 }
 score(duration:number,offset=0){
  if(this.pauseAudio){this.queued=[duration,offset];return true;}
  this.queued=undefined;this.tempo=1;
  this.activeScore='Score'+duration;
  this.scoreTime=offset;this.scoreStart=this.context?.currentTime??0;
  return this.sound(this.activeScore,.77,0,1,'music','music',offset);
 }
 endScore(){
  this.queued=undefined;this.stop('music',.14);this.activeScore='';
 }
 stopGuide(){
  this.stop('dialogue');this.endScore();this.speak(false);
 }
 silenceEffects(){
  for(const k of this.live.keys())if(k!=='music')this.stop(k);
 }
 pause(value:boolean){
  if(value===this.pauseAudio)return;
  this.pauseAudio=value;
  const c=this.context;
  if(c&&!(c instanceof OfflineAudioContext)){
   // If another key press overtakes this promise, reconcile once with
   // the last requested state. Never resume just to seek a paused cut.
   const apply=()=>(this.pauseAudio?c.suspend():c.resume());
   void apply().then(()=>{
    if(c.state!=='closed'&&this.pauseAudio!==(c.state==='suspended'))return apply();
   }).catch(()=>{});
  }
  if(!value&&this.queued)this.score(...this.queued);
 }
 private gain(key:string,value:number,pitch=1,time=.045){
  const n=this.loops.get(key),c=this.context;
  if(!n||!c)return;
  const t=c.currentTime;
  ramp(n.volume.gain,value,t,time);
  // Keep the inaudible neighbouring band already in tune before it fades
  // in. Avoid re-triggering an old playback rate on a brisk gear change.
  if(value>.001||Math.abs(1-pitch)<.58)ramp(n.source.playbackRate,clamp(pitch,.655,1.515),t,.026);
 }
 event=(ev:EventName,k:string,value:number)=>{
  if(!this.context||this.pauseAudio)return;
  const pan=k.endsWith('R')?.68:k.endsWith('L')?-.68:0;
  const side=k.endsWith('R')?'R':'L';
  if(k.startsWith('window')){
   const slot='motor'+side;
   if(ev==='move')this.sound('liftStart',.27,pan,1,'ambient',slot);
   if(ev==='finish')this.sound('liftEnd',.46,pan,value===0?1.05:.93,'ambient',slot);
   if(ev==='interrupt')this.stop(slot);
   this.gain('liftRun'+side,ev==='move'?.27:0,value?.96:1.07,.023);
  }else if(k.startsWith('door')||k==='front'||k==='engine'){
   const weight=k.startsWith('door')?1:k==='front'?.61:.69;
   const shift=k==='engine'?.868:k==='front'?1.071:k==='doorL'?1.025:.978;
   if(ev==='move'&&value){
    this.sound('latch',.76*weight,pan,1.04*shift,'ambient',k+'-latch');
    this.sound('unseal',.54*weight,pan,.93*shift,'ambient',k+'-seal',0,.175);
   }else if(ev==='finish'&&!value){
    // Keep each endpoint tied to its own hinge. Trim coincident
     // transients instead of stacking four copies at full level.
     const coincident=this.context.currentTime-this.previousLatch<.095;
     this.previousLatch=this.context.currentTime;
     this.sound(this.inside?'insideClose':'thunk',weight*(coincident?.39:this.inside?.85:.71),pan,.937*shift,'ambient',k+'-thunk');
   }else if(ev==='interrupt'){this.stop(k+'-seal');this.stop(k+'-latch');}
  }else if(ev==='tick')this.sound(value?'tick':'tock',.43);
  else if(ev==='spread')this.sound('unseal',.58,0,.78);
  else if(ev==='ignition'){this.stop('cutout');if(k==='electric'||k==='hybrid')this.sound('ignis',.26,0,1.035);else this.sound('starter',.92,0,1.025,'effects');}
  else if(ev==='shutdown'){this.stop('starter');this.stop('flare');if(k==='electric'||k==='hybrid')this.sound('tock',.29);else this.sound('cutout',.71,0,.96,'effects');}
  else if(ev==='rev')this.sound('flare',1.02,0,1.066,'effects');
  else if(ev==='select')this.sound('unlock',.25,0,1.08);
  else if(ev==='dial')this.sound('tick',.36,.17,k==='mode'?.84:1.16,'ambient','dial');
 };
 transmission(cue:ShiftCue,s:Shift,rpm:number,exhaust:number,combustion=1){
  const c=this.context;
  if(!c||this.shut||this.pauseAudio)return;
  const up=s.direction>0;
  if(cue==='contact')this.sound('paddle',.48,up?.39:-.39,up?1.055:.98,'ambient','paddle');
  if(combustion<.08)return;
  if(cue==='blip'){
   this.blipAt=c.currentTime;
   this.sound('shiftDown',(.18+rpm/23900)*exhaust*combustion,0,clamp(.81+rpm/16800,.8,1.24),'effects','downstroke');
  }
  if(cue==='engage'&&up)this.sound('shiftUp',(.22+.16*exhaust)*combustion,0,clamp(.82+rpm/22600,.89,1.22),'effects','upstroke');
 }
 sweep(up:boolean,duration:number,water:number){
  const k=up?'wipeUp':'wipeBack',time=Math.max(.26,duration);
  this.sound(k,.138+.09*water,up?-.16:.08,clamp(.737/time,1,2.38),'ambient','rubber');
  this.sound('servo',.061,.04,clamp(.502/time,.77,1.52),'ambient','motorArm');
 }
 expansion(speed:number){
  const strength=.066+.106*clamp(speed/41);
  this.sound('joint',strength,-.14,.92,'external','frontAxle');
  this.sound('joint',strength*.87,.16,.81,'external','rearAxle',0,Math.min(.44,2.66/speed));
 }
 splash(speed:number,wet:number,side:number){
  if(speed>5&&wet>.2)this.sound('splash',(.12+.29*clamp(speed/36))*wet,side*.6,.85+speed/125,'external','water');
 }
 // External panning is camera-relative. Independent side wind follows the glass.
 update(vehicle:Vehicle,m:Motion,inside:boolean,pan:number){
  this.inside=inside;
  const c=this.context;
  if(!c||this.pauseAudio||this.shut)return;
  if(this.duck!==(this.mic||this.speaking||this.playingVoice))this.balance();
  const t=c.currentTime,dt=clamp(t-this.lastTime,0,.12);
  if(dt<.011)return;
  this.lastTime=t;
  const s=vehicle.positions;
  const left=Math.max(s.windowL*.76,s.doorL),right=Math.max(s.windowR*.76,s.doorR);
  const aperture=inside?Math.max(left,right):1,road=+m.active;
  this.sideMix[0]=left;this.sideMix[1]=right;
  const quiet=m.active&&m.paused?0:1;
  const gas=m.active?m.gas:0;
  const speed=m.active?m.speed:0;
  const running=vehicle.power!=='off';
  const rpm=running?(m.active&&(speed>.24||m.throttle>.025)?m.rpm:vehicle.idleRPM):0;
  this.throttle=m.active?m.throttle:0;
  const outside=1-m.tunnel,weather=road*quiet;
  const land=surroundings(m.station),mode=vehicle.road.mode;
  const combustion=m.active?m.combustion:mode==='electric'||mode==='hybrid'&&!vehicle.revving?0:1;
  this.space?.update(m.tunnel,m.load,rpm,aperture,!!weather,land);
  const winding=weather*(.112*m.electric+.067*m.regen+.035*clamp(speed/22)*(1-combustion));
  this.gain('rotor',running?winding:0,.72+speed/49+m.electric*.076,.079);
  if(!combustion&&this.live.has('starter'))this.stop('starter',.18);
  if(combustion>.65&&gas<this.oldGas-.34&&speed>9&&rpm>3500&&t>this.lastLift+.65){
   this.sound('lift',.27,0,clamp(rpm/6370,.8,1.1),'effects');this.lastLift=t;
  }
  this.oldGas=gas;
  if(!vehicle.revving&&this.live.has('flare'))this.stop('flare',.09);
  if(!running&&this.live.has('starter'))this.stop('starter');
  const boost=m.active?Math.max(m.blip,.68*clamp(1-(t-this.blipAt)/.24)):0;
  const cut=1-.51*m.cut*(1-boost);
  const coasting=clamp((1-this.throttle)*clamp((speed-1.1)/5)*.76+m.engineBrake*.33)*(1-boost);
  this.isCoasting=coasting>.25;
  const envelope=combustion*clamp((rpm-130)/720)*quiet*cut*(vehicle.revving?.32:1);
  const load=m.active?clamp(m.load+.45*boost):0;
  const volume=envelope*(.54+.406*load+.08*aperture+.14*boost)*(1-.012*m.tunnel);
  const pitch=clamp(rpm,tune[0],tune[4]);
  for(const [i,anchor] of tune.entries()){
   const edge=pitch<anchor?tune[i-1]:tune[i+1];
   const delta=pitch===anchor?0:clamp(Math.log(pitch/anchor)/Math.log(edge/anchor));
   const gain=clamp(delta*delta*(3-2*delta));
   const band=volume*Math.cos(gain*Math.PI*.5)*Math.sqrt(1-.77*coasting**2);
   if(i===3){
    // The steady-load recording and the faster pull share an RPM anchor.
    // Crossfade them by torque, including the throttle blip on a downshift.
    const attack=clamp((load-.21)/.491);
    const mix=.241+1.229*attack*attack*(3-2*attack);
    this.gain('cruise',band*Math.cos(mix),rpm/anchor,.044);
    this.gain('pull',band*Math.sin(mix),rpm/anchor,.044);
   }else this.gain(motor[i],band,rpm/anchor,.031);
  }
  const high=clamp((rpm-3820)/2030);
  this.gain('lowRelease',coasting*volume*clamp((4050-rpm)/1340)*.45,rpm/3130);
  this.gain('coast',coasting*volume*(1-high)*.59,rpm/2720);
  this.gain('highRelease',coasting*volume*high*.87,rpm/6375);
  const intake=clamp((rpm-1630)/3470)*(.16+.73*load+.3*boost)*(1-.78*coasting);
  this.gain('induction',volume*intake*(inside?.205:.166)*(.78+.28*m.exhaust),.69+rpm/11200,.052);
  this.gain('exhaust',volume*clamp((rpm-3210)/2400)*(.105+load*.31+aperture*.105+.19*boost)*(m.active?m.exhaust:1),rpm/6220);
  ramp(this.motorEQ.frequency,inside?1280+load*(1190+2020*m.exhaust)+aperture*6380+boost*2100:8150+2700*load,t,.073);
  ramp(this.lows.gain,inside?2.45-aperture*1.72-m.tunnel*.66:.6,t,.08);
  ramp(this.enginePan.pan,inside?(right-left)*.26:clamp(pan,-.69,.69),t,.07);
  ramp(this.room.gain,m.active?0:inside?.021:.087,t,.09);
  ramp(this.outsideEQ.frequency,inside?1050+aperture*9700:10500,t,.055);
  const opening=.23+.77*aperture;
  const roadGain=road*quiet*opening;
  const rush=(speed/47)**1.58*quiet*(1-.56*m.tunnel+.34*land.deck-.16*land.wood);
  const wet=weather*m.wet,fall=weather*Math.pow(m.rain,.78);
  this.gain('roof',fall*(inside?.3:.072),.981+m.rain*.082,.115);
  this.gain('drops',fall*(inside?.248:.153)*(.81+speed/46),.925+speed/180,.116);
  this.gain('shower',fall*(.198+.54*aperture),1,.187);
  this.gain('spray',wet*(.38+.36*opening)*clamp(speed/29)**.72,.819+speed/115,.138);
  this.gain('forest',roadGain*(.169+.21*land.wood+.038*land.gorge)*(1-.92*land.deck)*outside*(1-.68*m.rain));
  this.gain('lake',roadGain*(.216+.193*land.deck)*(1-.72*land.wood-.29*land.gorge)*outside*(1-.68*m.rain));
  this.gain('tires',road*quiet*(.12+.16*opening+.069*land.deck+.081*m.brake)*(1-.51*wet)*clamp(speed/28)**.72,.81+speed/105+.075*land.deck);
  this.gain('windL',rush*(inside?.076+.49*left:.34),.88+speed/159);
  this.gain('windR',rush*(inside?.076+.49*right:.34),.91+speed/168);
  this.gain('room',(1-road)*.046*opening);
  const ambient=this.loops.get('forest');
  if(ambient)ramp(ambient.pan.pan,inside?(right-left)*.44:0,t,.1);
 }
 stats(){
  let peak=0;
  if(this.analyser){
   this.analyser.getFloatTimeDomainData(this.scratch);
   for(const v of this.scratch)peak=Math.max(peak,Math.abs(v));
  }
  return {peak,layers:Object.fromEntries([...this.loops].map(([k,node])=>[k,+node.volume.gain.value.toFixed(5)])),zone:this.space?.stats(),loops:this.loops.size,samples:motor.filter(id=>this.buffers.has(id)).length,
   live:this.live.size,clips:this.buffers.size,missing:[...this.unavailable],contexts:this.started,
   state:this.context?.state||'locked',levels:{...this.settings},muted:this.silent,
   events:{...this.counters},ducking:this.duck,load:this.throttle,coasting:this.isCoasting,
   windows:[...this.sideMix],shifts:(this.counters.shiftUp||0)+(this.counters.shiftDown||0),
   score:this.activeScore,scorePosition:this.scorePosition};
 }
}
