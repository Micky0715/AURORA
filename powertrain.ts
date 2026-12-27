import type {DriveMode,RoadSettings} from './road-state.ts';

// Demonstration calibration. Ratios include final drive and tyre circumference
// and give rpm per m/s. Motor-only drive bypasses this gearbox.
export const ratios=[464,319,239,188,153,128,109,96];
export const redline=8350;
export const profiles={
 electric:   {pedal:1.38,response:4.45,launch:.585,up:0,stretch:0,down:0,shift:0,exhaust:0,steer:6,gain:.93,camera:.63,tint:'#6bdeff',dial:-.88},
 hybrid:     {pedal:1.09,response:6.75,launch:.946,up:4520,stretch:1740,down:2260,shift:.237,exhaust:.79,steer:7.1,gain:.96,camera:.85,tint:'#70ead4',dial:-.24},
 performance:{pedal:.823,response:10.2,launch:1.026,up:5690,stretch:1770,down:2920,shift:.156,exhaust:1.17,steer:9.4,gain:1.03,camera:1.03,tint:'#ff483c',dial:.39},
 qualifying: {pedal:.645,response:15.3,launch:1.135,up:6440,stretch:1670,down:3540,shift:.105,exhaust:1.386,steer:12.2,gain:1.07,camera:1.19,tint:'#ffb243',dial:.99},
 comfort:{pedal:1.32,response:4.3,launch:.89,up:4280,stretch:1560,down:2050,shift:.294,exhaust:.64,steer:6.3,gain:.94,camera:.74,tint:'#eff3f7',dial:-.45},
 sport:  {pedal:.91,response:8.8,launch:1,up:5320,stretch:1840,down:2820,shift:.182,exhaust:1.08,steer:8.4,gain:1,camera:1,tint:'#ff4439',dial:.14},
 race:   {pedal:.71,response:12.6,launch:1.035,up:6180,stretch:1740,down:3290,shift:.117,exhaust:1.29,steer:11.6,gain:1.07,camera:1.16,tint:'#ffc248',dial:.77},
 wet:    {pedal:1.7,response:3.25,launch:.77,up:3580,stretch:1320,down:1730,shift:.343,exhaust:.51,steer:4.65,gain:.83,camera:.62,tint:'#7fc9ff',dial:-1.06}
} as const;
export const ease=(a:number,b:number,x:number)=>{
 const k=Math.min(1,Math.max(0,(x-a)/(b-a)));return k*k*(3-2*k);
};
const approach=(a:number,b:number,k:number,dt:number)=>a+(b-a)*(1-Math.exp(-k*dt));
const clip=(v:number,hi=1)=>Math.min(hi,Math.max(0,v));
export type Shift={via:'automatic'|'paddle'|'showcase';from:number;target:number;manual:boolean;time:number;contact:number;
 duration:number;direction:-1|1;pressed:boolean;engaged:boolean;startRPM:number};
export type ShiftCue='contact'|'blip'|'engage'|'release';
export interface RoadLoad{grade:number;wet:number;}
export class Powertrain{
 speed=0;gear=1;rpm=945;acceleration=0;throttle=0;load=0;
 steer=0;feedback=1;exhaust=1;dial=0;cut=0;blip=0;engineBrake=0;
 pull=0;reach=0;finger=0;shift?:Shift;clock=0;count=0;
 // ICE coupling and rotor torque are independent of the gear display.
 combustion=1;electric=0;regen=0;
 private stayLit=0;
 private inhibit=0;private lastMode:DriveMode='comfort';
 private cue:(type:ShiftCue,s:Shift)=>void;
 constructor(cue:(type:ShiftCue,s:Shift)=>void=()=>{}){this.cue=cue;}
 reset(speed=0,gear=1,mode:DriveMode='comfort'){
  this.speed=speed;this.gear=gear;this.rpm=Math.max(945,speed*ratios[gear-1]);
  this.gear=mode==='electric'?1:gear;
  this.combustion=mode==='electric'||(mode==='hybrid'&&speed<13)?0:1;
  this.electric=this.regen=this.stayLit=0;
  if(mode==='electric')this.rpm=0;
  this.lastMode=mode;this.shift=undefined;this.throttle=this.steer=this.cut=this.blip=this.load=this.engineBrake=0;
  this.pull=this.reach=this.finger=this.acceleration=this.clock=this.count=0;
  this.feedback=profiles[mode].camera;this.exhaust=profiles[mode].exhaust;this.dial=profiles[mode].dial;
  this.inhibit=.15;
 }
 request(direction:1|-1,mode:DriveMode,manual=true,showcase=false){
  if(mode==='electric')return '纯电直驱，无需换挡';
  if(this.shift)return '正在换挡';
  const target=this.gear+direction;
  if(target<1)return '已在最低挡';
  if(target>ratios.length)return '已在最高挡';
  const next=ratios[target-1]*this.speed;
  if(direction<0&&next>redline-180)return '降挡转速过高';
  if(direction>0&&next<1180)return '车速太低，暂不能升挡';
  const contact=manual?.12:0;
  this.shift={via:!manual?'automatic':showcase?'showcase':'paddle',from:this.gear,target,direction,manual,contact,duration:profiles[mode].shift,
   pressed:false,engaged:false,time:0,startRPM:this.rpm};
  return '';
 }
 private clutch(dt:number){
  const s=this.shift;
  this.blip=this.cut=0;
  if(!s)return;
  s.time+=dt;
  const start=s.contact,progress=(s.time-start)/s.duration;
  const end=start+s.duration;
  if(s.manual){
   this.finger=s.direction<0?1:-1;
   // Touch at 84 ms, cross the detent at 120 ms. The driver releases
   // independently of clutch fill time. Even at the 100 ms render cap
   // at least one frame of contact and a return are visible.
   this.reach=ease(0,.084,s.time)*(1-ease(.238,.352,s.time));
   this.pull=ease(.084,.137,s.time)*(1-ease(.166,.238,s.time));
  }
  if(progress<0)return;
  if(!s.pressed){
   s.pressed=true;
   if(s.manual)this.cue('contact',s);
   if(s.direction<0)this.cue('blip',s);
  }
  const next=ratios[s.target-1]*this.speed;
  this.cut=ease(0,.24,progress)*(1-ease(.61,1,progress));
  if(s.direction<0)this.blip=ease(.015,.285,progress)*(1-ease(.49,.91,progress));
  if(!s.engaged&&(s.manual||progress>=.57)){
   // Re-check after the driver's finger travel. A rejected downshift cannot
   // force the motor beyond its limit if the road load changed in the meantime.
   if(s.direction<0&&next>redline){
    this.shift=undefined;this.reach=this.pull=this.blip=this.finger=0;return;
   }
   s.engaged=true;this.gear=s.target;this.count++;this.cue('engage',s);
  }
  if(s.time>=(s.manual?Math.max(end,.352):end)){
   this.pull=this.reach=this.finger=0;
   this.inhibit=.27;this.shift=undefined;this.cue('release',s);
  }
 }
 // Fixed upper step keeps a frame drop from skipping contact or clutch events.
 step(delta:number,pedal:number,brake:number,turn:number,road:RoadSettings,
      surface:RoadLoad={wet:0,grade:0}){
  let moved=0;
  const profile=profiles[road.mode];
  const ev=road.mode==='electric',hybrid=road.mode==='hybrid';
  if(road.mode!==this.lastMode){
   // Reconnect at an admissible ratio. Never downshift to 1 at road speed.
   if(this.lastMode==='electric'){
    const k=ratios.findIndex(r=>r*this.speed<=profile.up+180);
    this.gear=k<0?ratios.length:k+1;
   }
   if(ev){
    this.gear=1;this.shift=undefined;
    this.pull=this.reach=this.finger=this.cut=this.blip=0;
   }
   this.stayLit=0;this.lastMode=road.mode;this.inhibit=.18;
  }
  while(delta>1e-7){
   const dt=Math.min(delta,1/120);delta-=dt;this.clock+=dt;
   this.feedback=approach(this.feedback,profile.camera,6.6,dt);
   this.exhaust=approach(this.exhaust,profile.exhaust,5.8,dt);
   this.dial=approach(this.dial,profile.dial,14,dt);
   this.inhibit=Math.max(0,this.inhibit-dt);
   const demand=(1-clip(brake*2))*Math.pow(clip(pedal),profile.pedal);
   this.throttle=approach(this.throttle,demand,demand>this.throttle?profile.response:10.7,dt);
   this.steer=approach(this.steer,turn*profile.gain*(1-.11*surface.wet),profile.steer,dt);
   const engaged=ev?0:this.speed*ratios[this.gear-1];
   // A two-second hold prevents hunting near the pedal/speed thresholds.
   if(hybrid&&(this.speed>=13||this.throttle>.53||!!this.shift&&this.shift.manual))this.stayLit=2;
   else this.stayLit=Math.max(0,this.stayLit-dt);
   const firing=ev?0:hybrid?+(this.stayLit>0||this.combustion>.65&&(this.speed>9.5||this.throttle>.31)):1;
   this.combustion=approach(this.combustion,firing,firing?5.6:4.8,dt);
   this.regen=approach(this.regen,(ev||hybrid)?(1-this.throttle)*ease(.45,4,this.speed)*clip(.28+.82*brake):0,9.4,dt);
   const assist=ev?1:hybrid?1-.74*this.combustion:road.mode==='qualifying'?.48:road.mode==='performance'?.26:0;
   this.electric=approach(this.electric,assist*this.throttle*(1-.44*ease(15,45,this.speed)),10,dt);
   if(!ev&&!this.shift&&!this.inhibit){
    if(road.transmission==='auto'){
     const up=profile.up+this.throttle*profile.stretch;
     const kick=this.throttle*(road.mode==='race'||road.mode==='qualifying'?1130:840);
     if(engaged>up&&demand>.08&&this.throttle>.13&&this.gear<ratios.length)this.request(1,road.mode,false);
     else if(this.gear>1&&engaged<profile.down+kick&&this.speed*ratios[this.gear-2]<up-325)
      this.request(-1,road.mode,false);
    }else if(this.speed<.35&&this.gear>1)this.gear=1;
   }
   this.clutch(dt);
   const rpm=clip(engaged,redline);
   const load=clip(this.throttle*(.88+.12*ease(1050,3250,rpm))+.26*surface.grade+.065*this.speed/44);
   const limiter=ev?1-ease(32,39,this.speed):1-ease(redline-210,redline+16,engaged);
   this.load=approach(this.load,clip(load*(1-.87*this.cut)*limiter+.79*this.blip),21,dt);
   this.engineBrake=clip(this.combustion*(1-this.throttle)*ease(1,6,this.speed)*(.37+.63*rpm/redline)*(1-this.cut));
   const grip=1-(road.mode==='wet'?.065:.19)*surface.wet;
   const ice=(.91+.11*Math.sin(Math.PI*rpm/redline))*(1-.84*this.cut);
   const torque=ev?1-.28*ease(10,35,this.speed):hybrid?
      (.616+.18*this.electric)*(1-this.combustion)+this.combustion*(.97*ice+.12*this.electric):ice;
   const push=this.throttle*profile.launch*(9.36-.069*this.speed)*grip*limiter*torque;
   const resistance=.365+.00143*this.speed*this.speed+this.engineBrake*1.04+1.33*this.regen;
   const braking=clip(brake)*(12.5-2.35*surface.wet);
   const force=push-resistance-braking-9.81*surface.grade;
   const previous=this.speed;
   this.speed=clip(this.speed+force*dt,57);
   if(this.speed<.095&&pedal<.01)this.speed=0;
   this.acceleration=approach(this.acceleration,(this.speed-previous)/dt,13,dt);
   moved+=.5*(this.speed+previous)*dt;
   const idle=943+this.throttle*765+13*Math.sin(this.clock*5.37);
   let target=Math.max(idle,this.speed*ratios[this.gear-1]);
   const s=this.shift;
   if(s&&s.time>=s.contact){
    const progress=(s.time-s.contact)/s.duration;
    const transfer=ease(.035,s.direction<0?.61:.86,progress);
    const endRPM=Math.max(idle,this.speed*ratios[s.target-1]);
    target=s.startRPM+(endRPM-s.startRPM)*transfer+this.blip*187;
   }
   this.rpm=approach(this.rpm,ev?0:Math.min(redline,target),ev?6:s?44:18,dt);
   if(ev&&this.rpm<1)this.rpm=0;
  }
  return moved;
 }
}
