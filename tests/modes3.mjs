import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {factoryRoad,modes} from '../road-state.ts';
import {surroundings} from '../acoustic-zone.ts';
import {Powertrain,profiles,ratios,redline} from '../powertrain.ts';
import {roadIntent} from '../road-language.ts';

const types=modes.slice(-4),trials=[];
for(const hz of [30,60,120]){
 const stats=[];
 for(const mode of types){
  const r={...factoryRoad(),mode},changes=[];
  const train=new Powertrain((type,s)=>{
   if(type==='engage')changes.push({rpm:Math.round(s.startRPM),gate:s.target,time:+train.clock.toFixed(4)});
  });
  train.reset(0,1,mode);
  let distance=0;
  const frames=[];
  for(let i=1;i<=hz*12;i++){
   distance+=train.step(1/hz,.77,0,0,r);
   assert.ok(train.speed<=57&&Number.isFinite(train.speed)&&train.rpm<=redline);
   if(i%(hz/2)===0)frames.push({s:i/hz,kmh:+(train.speed*3.6).toFixed(3),throttle:+train.throttle.toFixed(4),
    gear:train.gear,ICE:+train.combustion.toFixed(3),rpm:Math.round(train.rpm),assist:+train.electric.toFixed(3)});
  }
  if(mode==='electric'){
   assert.equal(train.request(-1,mode),'纯电直驱，无需换挡');
   assert.equal(train.combustion+train.rpm+train.blip+train.exhaust+train.finger+changes.length,0);
   assert.ok(train.electric>.2&&distance>110);
  }else assert.ok(changes.length>1&&train.combustion>.99);
  const before=train.speed;
  for(let i=0;i<hz;i++)train.step(1/hz,0,.3,0,r);
  assert.ok(before>train.speed);
  if(mode==='electric'||mode==='hybrid')assert.ok(train.regen>.32);
  stats.push({hz,mode,distance:+distance.toFixed(3),regen:+train.regen.toFixed(4),changes,frames});
  console.log(hz,mode,frames[5].kmh,frames.at(-1).kmh,changes[0]?.rpm??'direct');
 }
 for(let i=1;i<4;i++){
  assert.ok(stats[i].distance>stats[i-1].distance);
  if(i>1){
   assert.ok(stats[i].changes[0].rpm>stats[i-1].changes[0].rpm);
   assert.ok(profiles[types[i]].shift<profiles[types[i-1]].shift);
  }
 }
 if(trials.length)stats.forEach((s,i)=>assert.ok(Math.abs(s.distance-trials[i].distance)<1.2));
 trials.push(...stats);
}
for(const speed of [0,6,17,34,44,57]){
 const p=new Powertrain(),r=factoryRoad();
 p.reset(speed,1,'electric');
 r.mode='performance';
 p.step(1/120,.1,0,0,r);
 assert.ok(p.speed*ratios[p.gear-1]<=redline&&Math.abs(speed-p.speed)<.13);
 for(let i=0;i<72;i++)p.step(1/120,.1,0,0,r);
 assert.ok(p.combustion>.95);
 r.mode='electric';
 for(let i=0;i<180;i++)p.step(1/120,0,0,0,r);
 assert.ok(p.rpm===0&&p.combustion<.001&&p.gear===1&&!p.shift);
}
const p=new Powertrain(),r={...factoryRoad(),mode:'hybrid'};
p.reset(0,1,'hybrid');
for(let i=0;i<360;i++)p.step(1/120,.25,0,0,r);
assert.equal(p.combustion,0);
assert.ok(p.speed>1&&p.electric>.1);
for(let i=0;i<180;i++)p.step(1/120,.92,0,0,r);
assert.ok(p.combustion>.99);
for(let i=0;i<760;i++)p.step(1/120,0,.54,0,r);
assert.ok(p.speed===0&&p.combustion<.002);
for(const [i,s] of ['纯电','混动','性能','排位'].entries())
 assert.equal(roadIntent('切到'+s+'模式',r).arguments.mode,types[i]);
assert.equal(surroundings(630).deck,1);
assert.equal(surroundings(205).wood,1);
assert.equal(surroundings(428).gorge,1);
if(process.argv.includes('--write'))writeFileSync('docs/v3/power.json',JSON.stringify({profiles,trials},null,1)+'\n');
console.log('PASS electric torque, shift gates, energy source, braking, transitions, road profiles and language');
