import {profiles,ease,type Powertrain} from './powertrain.ts';
import type {RoadSettings} from './road-state.ts';
import {grade,zone,tunnel} from './road-layout.ts';

// Timeline in seconds of the continuous long take. A set point is a request
// to the pedals. Only the integrator is allowed to move the wheels.
const waypoints=[
 [67,0],[71.5,14],[76,15.3],[82,15.65],[84,17],[88,25.2],[91,22.5],[95,24.2],
 [101,23.2],[107,19.15],[111,18.7],[117,21.4],[122,24.5],[125,25.9],[128,24.6],
 [130,24.85],[133,32.5],[136,37.8],[137.5,39],[139,33.7],[143.6,0]
];
export const marks={lock:85.61,up:86.37,down:127.59,exitUp:132.86,summit:135.83};
export function targetSpeed(now:number){
 for(let i=1;i<waypoints.length;i++){
  const [t,v]=waypoints[i], [t0,v0]=waypoints[i-1];
  if(now<t){
   const p=Math.max(0,(now-t0)/(t-t0));
   return v0+(v-v0)*(.56*ease(0,1,p)+.44*p);
  }
 }
 return 0;
}
export function targetDrive(now:number,p:Powertrain,settings:RoadSettings,metres:number,wet:number,offset=-1.53,heading=0){
 const lead=now+.28;
 const v=targetSpeed(lead),s=p.speed;
 const slope=grade(metres);
 const acceleration=(targetSpeed(lead+.09)-targetSpeed(lead-.09))/.18;
 const drag=.365+.00143*s*s+1.04*p.engineBrake+9.81*slope;
 const demand=acceleration+(v-s)*1.57+drag;
 const profile=profiles[settings.mode];
 const capacity=profile.launch*(9.36-.069*s)*(1-.19*wet)*(.91+.11*Math.sin(Math.PI*p.rpm/8350));
 const gas=Math.pow(Math.min(1,Math.max(0,demand/capacity)),1/profile.pedal);
 const brake=now>143.5?1:Math.min(1,Math.max(0,-demand/(12.5-2.35*wet)));
 const stopArea=ease(tunnel.end+26,tunnel.end+78,metres);
 const aim=-1.53-stopArea*4.38+.052*Math.sin(metres*.024);
 const turn=Math.max(-.51,Math.min(.51,(aim-offset)*.403-heading*2.42));
 return {gas,brake,turn};
}
export function rainReference(t:number){
 return .355*ease(108,111.5,t)+.45*ease(113.4,116.8,t);
}
export const roadWater=(time:number,s:number)=>zone(s).water*(.382*ease(108.13,115,time)+.48*ease(113.6,121,time));
