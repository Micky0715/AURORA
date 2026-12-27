import {Powertrain,ratios,redline,profiles} from '../powertrain.ts';
import {factoryRoad,gearedModes as modes} from '../road-state.ts';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';

function pull(mode,hz,gas,wet=0){
 const changes=[],curve=[],r={...factoryRoad(),mode};
 const p=new Powertrain((cue,s)=>{
  if(cue==='engage')changes.push({t:+p.clock.toFixed(3),to:s.target,start:Math.round(s.startRPM),rpm:Math.round(p.rpm)});
  assert.notEqual(cue,'contact');
 });
 p.reset(0,1,mode);
 let distance=0;
 for(let i=0;i<12*hz;i++){
  distance+=p.step(1/hz,gas,0,i<.5*hz?.4:0,r,{wet,grade:0});
  if((i+1)%(hz/2)===0)curve.push([+p.clock.toFixed(1),+(p.speed*3.6).toFixed(2),p.gear,Math.round(p.rpm),+p.load.toFixed(3),+p.steer.toFixed(3)]);
  assert.ok(p.rpm<=redline&&p.rpm>900&&p.speed<=57&&p.gear<=8);
 }
 assert.ok(changes.length>=1);
 assert.equal(p.finger,0);
 return {mode,gas,wet,curve,changes,distance:+distance.toFixed(2)};
}
const results=modes.map(m=>pull(m,120,.77));
for(const [i,m] of modes.entries()){
 const r=results[i];
 console.log(m,'3s/6s/12s km/h',...[5,11,23].map(i=>r.curve[i][1]),'first shift',r.changes[0].start,'rpm, distance',r.distance,'m');
 for(const hz of [30,60,144]){
  const v=pull(m,hz,.77);
  assert.ok(Math.abs(r.distance-v.distance)<2.5);
  assert.deepEqual(v.changes.map(s=>s.to),r.changes.map(s=>s.to));
 }
}
for(const idx of [1,2]){
 const values=[3,0,1,2].map(i=>idx===1?results[i].curve[5][1]:results[i].changes[0].start);
 for(let i=1;i<4;i++)assert.ok(values[i]>values[i-1]);
}
const e=[],road={...factoryRoad(),mode:'sport',transmission:'manual'};
const p=new Powertrain((cue,s)=>e.push([cue,p.gear,+p.clock.toFixed(4),s.direction,p.finger]));
p.reset();assert.ok(p.request(1,'sport'));assert.ok(p.request(-1,'sport'));
p.reset(53,8);assert.ok(p.request(1,'sport'));
p.reset(36,4);assert.match(p.request(-1,'sport'),/过高/);
p.reset(26,4,'sport');assert.equal(p.request(-1,'sport'),'');assert.ok(p.request(-1,'sport'));
function shift(direction){
 const before=p.rpm;let maxPull=0,high=0,low=1;
 for(let i=0;i<80;i++){
  p.step(1/120,.28,0,0,road);
  maxPull=Math.max(maxPull,p.pull);high=Math.max(high,p.blip);low=Math.min(low,1-p.cut);
  if(p.shift)assert.equal(p.finger,-direction);
 }
 assert.equal(maxPull,1);assert.equal(low,0);
 assert.equal(high,direction===-1?1:0);
 assert.equal(p.finger+p.pull+p.reach,0);
 assert.equal(Math.sign(p.rpm-before),direction*-1);
}
shift(-1);assert.equal(p.gear,3);
assert.equal(p.request(1,'sport'),'');shift(1);assert.equal(p.gear,4);
assert.deepEqual(e.map(x=>x[0]),['contact','blip','engage','release','contact','engage','release']);
const check=e.slice();
for(const mode of modes){
 const speed=p.speed,rpm=p.rpm;
 p.step(1/60,.28,0,0,{...road,mode});
 assert.ok(Math.abs(p.speed-speed)<.23&&Math.abs(p.rpm-rpm)<40);
}
for(let i=0;i<120;i++)p.step(.05,0,1,0,road);
assert.equal(p.speed,0);assert.equal(p.gear,1);
for(let g=1;g<8;g++){
 p.reset(4200/ratios[g-1],g,road.mode);assert.equal(p.request(1,'sport'),'');
 for(let i=0;i<12;i++)p.step(.075,0,0,0,road);
 assert.equal(p.gear,g+1);
}
if(process.argv.includes('--write'))writeFileSync('docs/v2/powertrain.json',JSON.stringify({ratios,profiles,columns:['seconds','km/h','gear','rpm','load','steer'],results,manual:check,wet:modes.map(m=>pull(m,60,.77,1))},null,1));
console.log(check);console.log('PASS');
