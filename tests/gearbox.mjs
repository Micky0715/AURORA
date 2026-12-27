import assert from 'node:assert/strict';
import {Powertrain,ratios} from '../powertrain.ts';
import {gearedModes as modes,factoryRoad} from '../road-state.ts';
import {writeFileSync} from 'node:fs';

const road={...factoryRoad()};
const calibration={};
for(const mode of modes){
 const shifts=[],motion=[],p=new Powertrain((type,s)=>{
  assert.notEqual(type,'contact');
  if(type==='engage')shifts.push({direction:s.direction,start:+(p.clock-s.time).toFixed(4),to:s.target,
    rpm:Math.round(s.startRPM),engagedAt:+p.clock.toFixed(4)});
  if(type==='release')Object.assign(shifts.at(-1),{duration:+s.time.toFixed(4),ratio:ratios[p.gear-1],engagedRPM:Math.round(p.rpm)});
 });
 road.mode=mode;p.reset(0,1,mode);
 for(let i=0;i<3600;i++){
  const t=i/120;
  p.step(1/120,t<12?.77:0,t>13?.302:0,t<.65?.52:0,road);
  if(i%30===0)motion.push([+t.toFixed(2),+p.speed.toFixed(3),p.gear,Math.round(p.rpm),+p.throttle.toFixed(4),+p.load.toFixed(4),+p.steer.toFixed(4),+p.exhaust.toFixed(3)]);
 }
 assert.equal(p.speed,0);assert.equal(p.gear,1);
 const high=shifts.filter(s=>s.direction===1);
 assert.ok(high.length>1&&high.at(-1).start<12);
 assert.equal(shifts.length,high.length*2);
 calibration[mode]={shifts,motion:motion.slice(0,motion.findIndex((a,i)=>i>52&&a[1]===0&&a[2]===1)+1)};
 console.log(mode,'automatic',shifts.map(s=>s.to).join(' '),shifts[0].duration,shifts.find(s=>s.direction<0).rpm);
}
const events=[];
const p=new Powertrain((cue,s)=>events.push([cue,+p.clock.toFixed(5),s.direction,p.gear,Math.round(p.rpm),p.finger]));
road.mode='sport';road.transmission='manual';
p.reset(14.7,1,road.mode);
const direct=[];
for(const sign of [1,-1]){
 for(let i=0;i<7;i++){
  const previous=p.gear;
  const error=p.request(sign,road.mode,true);assert.equal(error,'');
  const t0=p.clock;
  do{
   p.step(1/120,.138,0,0,road);
   assert.ok(p.clock-t0<1);
  }while(p.shift);
  assert.equal(p.gear,previous+sign);
  assert.equal(p.finger,0);assert.equal(p.pull,0);
  direct.push([p.gear,Math.round(p.rpm),+p.speed.toFixed(3)]);
 }
 assert.ok(p.request(sign,road.mode));
}
assert.equal(events.filter(e=>e[0]==='contact').length,14);
assert.equal(events.filter(e=>e[0]==='blip').length,7);
const stops=[];
for(let g=2;g<=8;g++){
 p.reset(8260/ratios[g-2],g,'sport');
 assert.match(p.request(-1,'sport'),/过高/);stops.push(g);
}
console.log('Manual',direct.map(x=>x[0]).join(' '));
if(process.argv.includes('--write'))writeFileSync('docs/v2/shifts.json',JSON.stringify({
 input:'120 Hz, all from rest, dry, level, throttle 0.77 for 12 s, lift for 1 s, brake 0.302, constant turn 0.52 for first 650 ms',
 columns:['seconds','m/s','gear','rpm','throttle','load','steer','exhaustMultiplier'],calibration,direct,events,overRevRejection:stops
},null,1));
