import {alignment,grade,zone,tunnel,bridge} from '../road-layout.ts';
import {targetDrive,marks,socialMarks,stages} from '../ride.ts';
import {factoryRoad} from '../road-state.ts';
import {Powertrain} from '../powertrain.ts';
import {Conditions} from '../conditions.ts';
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const file=readFileSync('public/assets/Bosco.glb');
const glb=JSON.parse(file.subarray(20,20+file.readUInt32LE(12)));
const points=glb.nodes.find(o=>o.extras?.line).extras.line;
const path=alignment(points);
const gradeMax=Math.max(...path.marks.map(i=>Math.abs(grade(i))));
const f=x=>+x.toFixed(3);
const all=[];
export function perform(fps,take,override={}){
 const r=factoryRoad(),social=take!=='long',hook=take==='teaser';
 const [start,end,origin,velocity,gear]=hook?[-.5,2.8,stages.teaser,38,4]:social?[20.82,37.5,stages.lake,28,4]:[63.83,109.4,stages.long,0,1];
 const c=new Conditions(),m=social?socialMarks:marks;
 let heading=0,offset=-1.53,t=start,s=origin;
 const changes=[],frames=[],zones={};
 const p=new Powertrain((cue,sh)=>{if(cue==='engage')changes.push([f(t),f(s),sh.target,Math.round(p.rpm),sh.manual]);});
 Object.assign(r,{mode:hook?'performance':'comfort',transmission:'manual',rain:hook?.91:0,time:hook?1:0});
 c.reset(r,undefined,s);p.reset(velocity,gear,r.mode);
 const shift=direction=>{const msg=p.request(direction,r.mode,true,true);assert.equal(msg,'',take+' at '+t+' '+msg)};
 let prev=t-1e-4,step=0;
 while(t<=end+.00001){
  const dt=typeof fps==='number'?1/fps:fps[step%fps.length],cross=at=>t+1e-6>=at&&prev+1e-6<at;
  if(cross(m.mode))r.mode='performance';
  if(hook&&cross(socialMarks.hook))shift(1);
  if(social&&!hook){
   if(cross(m.detail)||cross(m.up))shift(1);
   if(cross(m.down))shift(-1);
   if(cross(m.splice))s+=stages.matchCut;
   if(cross(26.02)){r.time=1;r.rain=.91;}
  }else if(!social){
   if([m.first,m.climb,m.bridgeUp,m.exitBridge,m.approach,m.up,m.summit].some(cross))shift(1);
   if([m.bridgeDown,m.down].some(cross))shift(-1);
   if(cross(89.1))r.time=1;
   if(cross(90.25))r.rain=.4;
   if(cross(92.57))r.rain=.86;
  }
  const inputs=targetDrive(t,p,r,s,c.wet,offset,heading,social);
  const d=p.step(dt,inputs.gas,inputs.brake,inputs.turn,r,{wet:c.wet,grade:grade(s)});
  heading+=(p.steer*.27-heading)*(1-Math.exp(-5*dt));offset+=Math.sin(heading)*d;
  s+=Math.cos(heading)*d;
  c.advance(r,s,dt,social?'social':'cinematic');
  for(const [key,pos] of Object.entries({bridge:bridge.start,land:bridge.end,in:tunnel.start,out:tunnel.end}))
   if(zones[key]==null&&pos>origin&&s>=pos)zones[key]=f(t);
  if(cross(Math.floor(t+1e-6)))frames.push([Math.round(t),f(s),f(p.speed),p.gear,Math.round(p.rpm),f(c.time),f(c.rain),f(c.wet),f(inputs.gas)]);
  assert.ok(p.rpm<=8350&&offset>-2&&offset<-1);
  prev=t;t+=dt;step++;
 }
 console.log(take,fps,zones,'to',Math.round(s),'gears',changes.map(q=>q[2]).join(' '));
 return {take,fps,start,origin,zones,finish:f(s),changes,frames};
}
for(const take of ['long','teaser','lake'])for(const hz of [60,20,30,120,[.016,.033,.05,.019,.01,.08,.014]]){
 const r=perform(hz,take);all.push(r);
 const z=r.zones,g=r.changes;
 assert.deepEqual(g.map(q=>q[2]),take==='long'?[2,3,4,3,4,5,4,5,6]:take==='teaser'?[5]:[5,4,5]);
 assert.ok(g.every(q=>q[4]&&q[3]<8240));
 if(take==='long'){
  assert.ok(z.bridge>77&&z.bridge<78.5&&z.land>86.5&&z.land<88);
  assert.ok(z.in>96.4&&z.in<97.3&&z.out>105.4&&z.out<106.9);
  assert.ok(g[6][1]<tunnel.start-10&&g[7][1]>tunnel.start&&g[8][1]<tunnel.end-80);
 }else if(take==='teaser')assert.ok(z.in>.8&&z.in<1.4&&g[0][1]>tunnel.start);
 else{
  assert.ok(z.in>30.95&&z.in<31.65&&z.out>34&&z.out<34.98);
  assert.ok(g[1][1]<tunnel.start-6&&g[2][1]>tunnel.start&&g[2][1]<tunnel.end-24);
 }
 if(process.argv.includes('--details')&&hz===60){
  console.log(r.changes);
  for(const frame of r.frames)console.log(frame.slice(0,5).join(' '));
 }
}
if(process.argv.includes('--write'))writeFileSync('docs/v3/route.json',JSON.stringify({length:path.length,gradeMax,all},null,1)+'\n');
