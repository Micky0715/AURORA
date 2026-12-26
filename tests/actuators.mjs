import {strict as assert} from 'node:assert';
import {Vehicle,action,shutParts,keys,validate} from '../vehicle.ts';
const v=new Vehicle(), events=[];
let spread=0;
v.connect({motion:()=>({speed:0,active:false}),spread:()=>spread,explode:x=>{spread=x;},view:()=>'front',part(){},event:(e,k,n)=>events.push([e,k,n])});
function elapse(ms){for(let n=0;n<ms;n+=10)v.step(10);}
const move=(side,openRatio)=>v.execute(action('set_window',{side,openRatio}));
const light=on=>v.execute(action('set_headlights',{enabled:on}));
const tail=on=>v.execute(action('set_tail',{enabled:on}));
const expect=(k,n)=>{assert.equal(v.positions[k],n,k);assert.equal(v.targets[k],n,k);};
for(let i=0;i<12;i++){
 v.resetParts(Object.fromEntries(keys.map(k=>[k,1])));
 const closing=shutParts().map(a=>v.execute(a));
 elapse(1520);
 assert((await Promise.all(closing)).every(r=>r.ok));
 for(const k of keys)expect(k,0);
 const full=move('both',1);
 elapse(70+60*i);
 const reverse=move('driver',0);
 elapse(1800);assert((await full).cancelled);assert((await reverse).ok);
 expect('windowL',0);expect('windowR',1);
 const pair=light(true);
 elapse(i*30+10);
 const one=tail(false);
 elapse(500);assert((await pair).cancelled);assert((await one).ok);
 expect('lights',1);expect('tail',0);
 assert.equal(v.data.pending,0);
}
for(const order of [true,false]){
 v.resetParts();events.length=0;
 const a=order?light(true):tail(true);
 elapse(120);
 const b=order?tail(true):light(true);
 elapse(500);
 assert((await a).ok&&(await b).ok);
 assert.equal(events.filter(([e,k])=>e==='move'&&k==='tail').length,1);
 assert.equal(events.filter(([e,k])=>e==='interrupt'&&k==='tail').length,0);
 expect('tail',1);expect('lights',1);
}
for(const cancelFirst of [true,false]){
 v.resetParts();
 const controls=[new AbortController(),new AbortController()];
 const pair=controls.map(c=>v.execute(action('set_window',{side:'driver',openRatio:1}),{signal:c.signal}));
 elapse(225);controls[cancelFirst?0:1].abort();
 elapse(50);
 if(cancelFirst)assert.equal(v.data.pending,0);
 elapse(1540);
 const [a,b]=await Promise.all(pair);
 if(cancelFirst){assert(a.cancelled&&b.cancelled);assert(v.positions.windowL<.4);}
 else{assert(a.ok&&b.cancelled);expect('windowL',1);}
 assert.equal(v.data.pending,0);
}
v.resetParts();
console.log('PASS co-directed tail/headlight, window ownership and independent cancellation');
const pause=move('both',.85);
elapse(270);
const partial=[v.positions.windowL,v.positions.windowR];
v.cancel();elapse(3000);
assert((await pause).cancelled);
expect('windowL',partial[0]);expect('windowR',partial[1]);
const opening=move('both',.85);
elapse(150);const newLeft=move('driver',0);v.cancel();const frozen={...v.positions};
elapse(3000);assert.deepEqual(v.positions,frozen);
assert((await opening).cancelled&&(await newLeft).cancelled);
assert.equal(v.data.pending,0);
for(const openRatio of [-1,NaN,Infinity,null,undefined,.5+'',1.1])
 assert(validate(action('set_window',{side:'driver',openRatio})));
for(const [from,target,ms] of [[0,1,50],[1,0,60],[.3,.8,280]]){
 spread=from;
 const ticket=v.execute(action('set_exploded_view',{amount:target}));
 elapse(ms);const seen=spread;
 assert.notEqual(seen,from);
 v.cancel();elapse(1200);
 assert((await ticket).cancelled);
 assert.equal(spread,from===0||from===1?from:seen);
 assert.equal(v.data.pending,0);
 if(from===0){const next=move('driver',1);elapse(1400);assert((await next).ok);expect('windowL',1);}
}
console.log('PASS 3 assembly cancellations, exact endpoints and partial position');
console.log('PASS 12 cycles · full closure, mid-stroke override, intact mirror side, power lamps, total cancellation, invalid arguments',events.length);
