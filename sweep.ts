import type {Wiper} from './road-state.ts';
import {ease} from './powertrain.ts';

// Windshield coordinates in metres. Positive u points towards the driver,
// positive v up the centreline of the raked glass. Both render and simulation
// use the same resting geometry, pivots, angular limits and linkage phase.
export const rake=1.084,base=1.144;
export const blades=[
 {u:.476,v:(base-.968)*rake,from:.051,to:.615,park:-.143,end:1.701},
 {u:-.135,v:(base-1.09)*rake,from:.065,to:.566,park:.536,end:1.879}
] as const;
export type Blade=typeof blades[number];
export const angle=(b:Blade,t:number)=>b.park+(b.end-b.park)*t;
export function paneHeight(x:number,z:number){
 const u=x*x;
 return 1.190609-.081704*u-.153148*z-.270120*z*z-.154306*z*u-.181423*u*u+
   .087045*z*z*z-.001603*z*z*u-.041203*u*u*z;
}
export function crossing(b:Blade,u:number,v:number,edge=0){
 const x=b.u-u,y=v-b.v,r2=x*x+y*y;
 if(r2<(b.from-edge)**2-1e-10||r2>(b.to+edge)**2+1e-10)return -2;
 return (Math.atan2(y,x)-b.park)/(b.end-b.park);
}
export type Stroke=(up:boolean,seconds:number,water:number)=>void;
const silent:Stroke=()=>{};
export class WiperMotor {
 position=0;previous=0;cycles=0;direction=0;
 from=0;to=0;half=.604;private idle=0;private t=0;
 private fire:Stroke;
 constructor(play:Stroke=silent){this.fire=play;}
 reset(){
  this.position=this.previous=this.from=this.to=this.cycles=this.direction=this.t=this.idle=0;
 }
 advance(dt:number,mode:Wiper,rain:number,speed:number,water:number){
  this.previous=this.position;
  if(!dt)return false;
  if(!this.direction){
   this.idle+=dt;
   const intake=rain*(.76+.44*ease(1,33,speed));
   const wait=mode==='off'?Infinity:mode==='auto'?
     (intake<.016?Infinity:.083+2.49*(1-ease(.045,.643,intake))**1.45):
     mode==='intermittent'?2.35:.018;
   const primed=this.cycles===0&&mode!=='off'&&(mode!=='auto'||(intake>.055&&water>.081));
   if(!primed&&this.idle<wait||mode==='auto'&&water<.038)return false;
   this.direction=1;this.t=0;
   this.half=mode==='auto'?.653-.286*ease(.24,1.067,intake):mode==='high'?.347:.603;
   this.fire(true,this.half,water);
  }
  this.t+=dt/this.half;
  if(this.t>=1&&this.direction===1){
   this.direction=-1;this.fire(false,this.half,water);
  }
  if(this.t>=2){
   this.position=this.direction=this.idle=0;this.cycles++;
  }else this.position=.5-.5*Math.cos(this.t*Math.PI);
  this.from=Math.min(this.position,this.previous)-.009;
  this.to=(this.direction===-1&&this.t-dt/this.half<1)?1.009:Math.max(this.position,this.previous)+.009;
  return true;
 }
 hits(u:number,v:number,r=0){
  for(const b of blades){
   const p=crossing(b,u,v,r);
   if(p>=this.from&&p<=this.to)return true;
  }
  return false;
 }
}
