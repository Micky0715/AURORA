import {ease} from './powertrain.ts';
import {zone,grade} from './road-layout.ts';
import type {RoadSettings} from './road-state.ts';

type Transition={from:number;to:number;t:number;seconds:number};
const still=(value:number)=>({from:value,to:value,t:0,seconds:0});
function follow(old:Transition,value:number,target:number,dt:number,seconds:number){
 if(old.to!==target){
  old.from=value;old.to=target;old.t=0;
  old.seconds=Math.max(.27,Math.pow(Math.abs(target-value),.64)*seconds);
 }
 old.t+=dt;
 return old.t>=old.seconds?target:old.from+(target-old.from)*ease(0,old.seconds,old.t);
}
/** Conditions have no reference to a chapter, camera or renderer. Water in
 * the open persists independently of the current rainfall and cover inside the tunnel. */
export class Conditions {
 time=0;rainIntensity=0;roadWetness=0;windshieldWetness=0;
 windStrength=.24;visibility=1;elapsed=0;
 cover=0;rain=0;wet=0;grade=0;tunnel=0;bore=0;
 dawn=0;night=0;dark=0;lamps=0;exposure=1;
 private sun=still(0);private drizzle=still(0);
 reset(r:RoadSettings,wet?:number,s=0){
  this.time=r.time;this.rainIntensity=r.rain;this.roadWetness=wet??r.rain;
  this.sun=still(r.time);this.drizzle=still(r.rain);this.elapsed=0;
  this.windshieldWetness=0;this.exposure=1;
  this.advance(r,s,0);
 }
 advance(r:RoadSettings,s:number,dt:number,cinematic:boolean|'cinematic'|'social'=false){
  this.elapsed+=dt;
  this.time=follow(this.sun,this.time,r.time,dt,cinematic==='social'?2.74:cinematic?6.62:3.28);
  this.rainIntensity=follow(this.drizzle,this.rainIntensity,r.rain,dt,r.rain>this.rainIntensity?(cinematic==='social'?2.23:cinematic?3.65:4.23):2.72);
  const zoneAt=zone(s);
  this.cover=zoneAt.cover;this.tunnel=zoneAt.tunnel;this.bore=zoneAt.shade;
  this.grade=grade(s);
  const cloud=this.rainIntensity;
  this.rain=cloud*(1-this.cover);
  this.windStrength=.26+.39*cloud+.095*Math.sin(.56*this.elapsed)+.061*Math.sin(1.542*this.elapsed);
  const target=Math.min(1,Math.pow(cloud,.78)*1.17);
  // Residual water remains visible long after the cloud has cleared.
  this.roadWetness+=(target-this.roadWetness)*(1-Math.exp(-dt*(target>this.roadWetness?(cinematic==='social'?.97:.375):.035)));
  this.wet=this.roadWetness*zoneAt.water;
  this.visibility=(1-.65*Math.pow(cloud,1.53)*(1-this.bore));
  // Once the daylight has warmed, crossfade that sunset into the blue hour.
  // Fading this weight out again brought the noon sky back before night.
  this.dawn=ease(.09,.508,this.time);
  this.night=ease(.388,.97,this.time);
  this.lamps=ease(.398,.657,this.time);
  this.dark=1-(1-this.night)*(1-this.bore);
  const opening=ease(-7,3,-zoneAt.depth)*(1-ease(3,21,-zoneAt.depth));
  const targetEV=1+.127*this.night+.119*this.bore-.068*opening;
  this.exposure+=(targetEV-this.exposure)*(1-Math.exp(-dt*3.8));
 }
 snapshot(){const {time,rainIntensity,roadWetness,windshieldWetness,windStrength,visibility,cover,rain,wet,tunnel,bore,night,lamps,grade,elapsed,exposure}=this;
  return {time,rainIntensity,roadWetness,windshieldWetness,windStrength,visibility,cover,rain,wet,tunnel,bore,night,lamps,grade,elapsed,exposure};}
}
