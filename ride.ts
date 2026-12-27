import {profiles,ease,type Powertrain} from './powertrain.ts';
import type {RoadSettings} from './road-state.ts';
import {grade} from './road-layout.ts';

/** Metres per second. Only the pedals affect the velocity. Road cuts, where
 * required by the short edit, are specified separately in the shot list. */
const tour=[
 [63.83,0],[66.31,14.2],[68.31,23.1],[71.18,31.5],[74.75,30.3],[77.41,25.6],
 [79.1,26],[81.62,32.8],[82.6,33.4],[84.15,26.9],[85.2,27],[87.9,24.7],
 [90.4,25.6],[92.51,25.1],[94.5,31.2],[96.4,38.18],[97.8,40.5],[98.85,42.4],
 [101.21,50.7],[103.18,53.1],[105.54,54.1],[106.9,49.3],[108.95,37.5],[109.6,35.8]
];
const opener=[[-.5,38],[1.56,40.38],[2.8,44.72]];
const short=[
 [20.82,28],[22.4,34.26],[23.33,38.9],[25,40.61],[27.88,35.3],[30.55,37.1],
 [31.74,39.62],[32.74,42.45],[34.58,49.1],[35.8,47.6],[37.5,41]
];
export const stages={long:184,teaser:996.3,lake:677,matchCut:312};
export const marks={first:66.29,climb:68.28,mode:78.59,bridgeUp:80.43,bridgeDown:83.96,
 exitBridge:86.33,approach:94.36,down:96.23,up:98.68,summit:101.88};
export const socialMarks={hook:1.853,detail:23.17,mode:30.46,down:30.64,splice:32.22,up:32.62};
export function targetSpeed(now:number,social=false){
 const frames=social?now<6?opener:short:tour;
 for(let i=1;i<frames.length;i++){
  const [t,v]=frames[i], [t0,v0]=frames[i-1];
  if(now<t){
   const p=Math.max(0,(now-t0)/(t-t0));
   return v0+(v-v0)*(.34*ease(0,1,p)+.66*p);
  }
 }
 return frames.at(-1)![1];
}
export function targetDrive(now:number,p:Powertrain,settings:RoadSettings,metres:number,wet:number,offset=-1.53,heading=0,social=false){
 const lead=now+.081;
 const v=targetSpeed(lead,social),s=p.speed;
 const slope=grade(metres);
 const acceleration=(targetSpeed(lead+.09,social)-targetSpeed(lead-.09,social))/.18;
 const drag=.365+.00143*s*s+1.04*p.engineBrake+9.81*slope;
 const demand=acceleration+(v-s)*2.23+drag;
 const profile=profiles[settings.mode];
 const capacity=profile.launch*(9.36-.069*s)*(1-.19*wet)*(.91+.11*Math.sin(Math.PI*p.rpm/8350));
 const gas=Math.pow(Math.min(1,Math.max(0,demand/capacity)),1/profile.pedal);
 const brake=Math.min(1,Math.max(0,-demand/(12.5-2.35*wet)));
 const aim=-1.53+.052*Math.sin(metres*.024);
 const turn=Math.max(-.51,Math.min(.51,(aim-offset)*.403-heading*2.42));
 return {gas,brake,turn};
}
