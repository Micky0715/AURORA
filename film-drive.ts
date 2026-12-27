import {ease} from './powertrain';
import type {testDrive} from './drive';

type Drive=ReturnType<typeof testDrive>;
const pulse=(t:number,a:number,b:number,c:number,d:number)=>ease(a,b,t)*(1-ease(c,d,t));
const insert=(t:number,start:number,end:number,side:number)=>t>=start&&t<end?side*(1+.31*ease(start,end,t)):0;

/** Seat-relative pitch, yaw and optical zoom only. Finger inserts are inside
 * the same interior. Every pose samples the live steering and hand skeleton. */
export function cockpitTake(d:Drive,t:number,portrait=false){
 const left=pulse(t,68.98,70.31,71.13,72.88);
 const right=pulse(t,72.83,74.17,75.06,76.87);
 const dial=pulse(t,77.96,78.7,79.51,80.23);
 const deck=pulse(t,81.06,82.4,82.89,83.85);
 const sky=pulse(t,88.61,90.47,91.27,92.69);
 const glass=pulse(t,91.97,93.69,94.35,95.37);
 const portal=pulse(t,95.4,96.05,96.98,98.06);
 const pull=pulse(t,97.92,98.59,98.97,100.02);
 const fast=pulse(t,100.38,101.86,102.21,103.4);
 const out=pulse(t,104.2,105.9,106.91,108.79);
 const pan=.91*left-.91*right-.255*deck-.214*sky-.046*glass+.04*portal-.081*pull+.021*fast;
 const lift=.007+.045*left+.042*right-.131*dial+.038*deck+.062*sky+.059*glass+
  .014*portal-.106*pull-.024*fast+.027*out;
 const zoom=1.61*left+1.27*right+15.1*dial+1.74*deck+2.57*sky+12.7*glass+
  3.47*portal+10.9*pull+3.4*fast+2.45*out;
 const detail=insert(t,66.115,66.814,-1)||insert(t,83.786,84.513,1);
 d.follow(t);
 d.detail(zoom*(portrait?.58:1),lift*(portrait?.72:1),pan,detail);
}

const SocialPortraitCamera={focal:.54,pitch:-.015,yaw:-.017,island:.612};
const SocialLandscapeCamera={focal:1,pitch:.004,yaw:-.006,island:.685};
export function quickTake(d:Drive,t:number,portrait=false){
 const k=portrait?SocialPortraitCamera:SocialLandscapeCamera;
 const loop=t>=37.5?t-38:t;
 const hook=loop<2.8;
 const glance=pulse(loop,21.2,21.94,22.26,22.96);
 const sun=pulse(loop,25.73,26.56,27.06,28);
 const rain=pulse(loop,27.11,28.35,28.79,29.44);
 const dial=pulse(loop,29.8,30.42,30.72,31.36);
 const pull=pulse(loop,1.39,1.87,2.24,2.75);
 const exit=pulse(loop,33,33.9,34.9,35.44);
 const pan=k.yaw-glance*k.island-.082*pull+.046*dial+.022*exit;
 const lift=k.pitch+(.043*glance+.052*sun+.047*rain-.072*dial-.087*pull+.015*exit)*(portrait?.73:1);
 const zoom=(hook?.84:0)+glance*1.68+sun*1.18+rain*7.08+dial*6.23+pull*9.29+exit*2.3;
 const detail=insert(loop,22.988,23.681,-1)||insert(loop,32.137,33.068,-1);
 d.follow(loop,0,true);
 d.detail(zoom*k.focal,lift,pan,detail);
}
