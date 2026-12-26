import {ease} from './powertrain';
import type {testDrive} from './drive';

type Drive=ReturnType<typeof testDrive>;
const rise=(t:number,a:number,b:number)=>ease(a,b,t);
const pulse=(t:number,a:number,b:number,c:number,d:number)=>rise(t,a,b)*(1-rise(t,c,d));
/** Camera directions are additive to the normal seat integrator. The main
 * take and the stand-alone run share a single clock from the approach onward. */
export function cockpitTake(d:Drive,t:number){
 const sun=pulse(t,68.9,70.6,71.6,73.31);
 const left=pulse(t,72.81,74.55,76.76,78.62);
 const right=pulse(t,78.62,80.46,81.36,83.66);
 const cluster=pulse(t,83.64,85.33,85.81,86.81);
 const after=pulse(t,86.63,87.24,90.15,93.27);
 const sky=pulse(t,96.24,99.74,101.83,105.85);
 const wet=pulse(t,108.65,111.71,113.42,116.67);
 const portal=pulse(t,116.67,119.5,122.62,125.5);
 const finger=pulse(t,125.68,127.13,128.68,130.74);
 const release=pulse(t,131.88,132.86,133.34,134.8);
 const out=pulse(t,135.85,137.38,138.62,141.22);
 const stop=rise(t,141.23,144.47);
 const pan=-.208*sun+.878*left-.83*right-.734*sky-.072*wet-.034*portal+.049*finger-.028*release-.162*stop;
 const lift=.019+.038*sun+.029*left+.046*right-.146*cluster-.034*after+.058*sky+
   .096*wet+.06*portal-.143*finger-.038*release+.024*out+.021*stop;
 const zoom=3.6*sun+1.7*left+1.31*right+17.8*cluster+6.4*after+2.7*sky+
   18.6*wet+9.1*portal+12.2*finger+3.8*release+4.7*out+2.08*stop;
 const insert=t>=85.94&&t<87.26?-1:0;
 d.follow(t);
 d.detail(zoom,lift,pan,insert);
}

/** A nine-second rain montage takes three real sections of the same road.
 * Heading, cockpit vibration, steering and pedal demand still come from the drive. */
export function quickTake(d:Drive,t:number){
 if(t<33){
   const tilt=pulse(t,28.75,29.91,30.5,31.15);
   const glance=pulse(t,25.74,26.81,27.11,28.62);
   d.follow(t<29?t+42.18:t+54.1);
   d.detail(2.8*glance+16.7*tilt,.026+.032*glance-.143*tilt,-.18*glance,t>=30.98&&t<32.19?-1:0);
 }else if(t<37.62){
   const rain=1-rise(t,33.6,35.45),rev=pulse(t,35.15,36.02,36.53,37.44);
   d.follow(t+87.95);
   d.detail(13.6*rain+11.7*rev,.019+.075*rain-.105*rev,-.032*rain);
 }else if(t<40.64){
   d.follow(t+94.75);
   d.detail(3.5,.024);
 }else{
   d.follow(t+101.69);
   d.detail(2.08,.04,-.155);
 }
}
