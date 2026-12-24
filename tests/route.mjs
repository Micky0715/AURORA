import {alignment,bankAngle,grade,zone,tunnel,height,wrap} from '../road-layout.ts';
import {targetDrive,marks,roadWater} from '../ride.ts';
import {factoryRoad} from '../road-state.ts';
import {Powertrain} from '../powertrain.ts';
import {readFileSync,writeFileSync} from 'node:fs';
const file=readFileSync('public/assets/Bosco.glb');
const glb=JSON.parse(file.subarray(20,20+file.readUInt32LE(12)));
const points=glb.nodes.find(o=>o.extras?.line).extras.line;
const path=alignment(points);
const gradeMax=Math.max(...path.marks.map(i=>Math.abs(grade(i))));
console.log(path.length,gradeMax);
export function perform(fps,verbose=false,start=67,s=-0,speed=0,gear=1){
 const road=factoryRoad();let time=start,offset=-1.53,heading=0;
 const changes=[],data=[];
 const p=new Powertrain((cue,sh)=>{if(cue==='engage')changes.push([+time.toFixed(3),Math.round(s),sh.target,Math.round(p.rpm),sh.manual]);});
 if(time>=85)road.mode='sport';
 if(time>=marks.lock)road.transmission='manual';
 p.reset(speed,gear,road.mode);
 let enter,leave,last=-1;
 const shift=direction=>{const r=p.request(direction,road.mode,true);if(r)console.log('ERR',time,r)};
 const dt=1/fps;
 for(let i=0;i<=(145-start)*fps;i++){
  time=start+i*dt;const crosses=t=>time>=t&&time-dt<t-1e-8;
  if(crosses(84))road.mode='sport';
  if(crosses(marks.lock))road.transmission='manual';
  if(crosses(marks.up))shift(1);
  if(crosses(marks.down))shift(-1);
  if(crosses(marks.exitUp))shift(1);
  if(crosses(marks.summit))shift(1);
  const wet=roadWater(time,s),turns=targetDrive(time,p,road,s,wet,offset,heading);
  const d=p.step(dt,turns.gas,turns.brake,turns.turn,road,{wet,grade:grade(s)});
  heading+=(p.steer*.27-heading)*(1-Math.exp(-5*dt));
  offset+=Math.sin(heading)*d;
  s+=Math.cos(heading)*d;
  if(s>=tunnel.start&&!enter)enter=time;
  if(s>=tunnel.end&&!leave)leave=time;
  if(last!==Math.floor(time)){
   last=Math.floor(time);
   const row=[time,Math.round(s),+p.speed.toFixed(2),p.gear,Math.round(p.rpm),+offset.toFixed(2)];
   if(verbose&&([71,76,82,84,86,88,92,95,102,107,117,122,127,131,132,135,138,139,141,143,144].includes(last)))console.log(...row);
   data.push(row);
  }
 }
 return {fps,enter,leave,changes,data,s,speed:p.speed,offset};
}
const result=perform(60,true);
console.log(result.enter,result.leave,result.s,result.offset,result.changes);
const cases=[perform(30),result,perform(120)];
if(process.argv.includes('--write'))writeFileSync('docs/v2/route.json',JSON.stringify({length:path.length,gradeMax,cases},null,1))
