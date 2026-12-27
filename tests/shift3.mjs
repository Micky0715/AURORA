import {strict as assert} from 'node:assert';
import {writeFileSync} from 'node:fs';
import {Powertrain,ratios} from '../powertrain.ts';
import {factoryRoad} from '../road-state.ts';

const captures=[];
for(const hz of [10,12,15,20,24,30,50,60,90,120]){
 for(const direction of [1,-1]){
  for(const showcase of [true,false]){
   const events=[],frames=[];
   const p=new Powertrain((cue,s)=>events.push({cue,via:s.via,gear:p.gear,ms:+(s.time*1000).toFixed(2),pull:p.pull}));
   const road={...factoryRoad(),mode:'sport',transmission:'manual'};
   p.reset(22,4,road.mode);
   const start=p.rpm;
   assert.equal(p.request(direction,road.mode,true,showcase),'');
   assert.notEqual(p.request(-direction,road.mode,true),'');
   for(let i=0;i<hz;i++){
    p.step(1/hz,.21,0,0,road);
    if(p.shift)assert.equal(p.finger,-direction);
    frames.push([p.reach,p.pull,p.gear,p.rpm]);
   }
   assert.equal(p.gear,4+direction);
   assert.equal(p.count,1);
   assert.deepEqual(events.map(e=>e.cue),direction>0?['contact','engage','release']:['contact','blip','engage','release']);
   assert.ok(events.every(e=>e.via===(showcase?'showcase':'paddle')));
   assert.ok(events[0].ms>=120&&events[0].ms<=129&&events[0].pull>.68);
   assert.equal(events[0].ms,events.at(-2).ms);
   assert.equal(events.at(-2).gear,p.gear);
   assert.ok((start-p.rpm)*direction>500);
   const changed=frames.filter(e=>e[0]>0),travel=Math.max(...frames.map(e=>e[1]));
   assert.ok(changed.length>=3&&travel>=.18);
   assert.equal(p.finger+p.reach+p.pull,0);
   captures.push({hz,direction,showcase,ms:events[0].ms,visible:changed.length,maxStroke:+travel.toFixed(3),rpm:[start,Math.round(p.rpm)]});
  }
 }
}
const p=new Powertrain((cue,s)=>{
 assert.equal(s.via,'automatic');
 assert.ok(cue!=='contact');
});
p.reset(8050/ratios[0],1,'sport');
for(let i=0;i<50;i++){
 p.step(.02,.75,0,0,{...factoryRoad(),mode:'sport',transmission:'auto'});
 assert.equal(p.finger+p.pull+p.reach,0);
}
assert.ok(p.count>=1);
if(process.argv.includes('--write'))writeFileSync('docs/v3/shift.json',JSON.stringify(captures,null,1)+'\n');
console.log('PASS',captures.length,'paddle traces and automatic separation');
