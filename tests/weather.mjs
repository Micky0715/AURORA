import assert from 'node:assert/strict';
import {writeFileSync,readFileSync} from 'node:fs';
import {factoryRoad} from '../road-state.ts';
import {Conditions} from '../conditions.ts';
import {Droplets} from '../droplets.ts';
import {blades,crossing,base,rake,paneHeight,angle,WiperMotor} from '../sweep.ts';

function windshield(){
 // Read the exact Silk surface used by the viewer. Its mid-edge vertices
 // refine the Berlinetta surface without renumbering vertex 555.
 const b=readFileSync('public/assets/Silk.glb'),len=b.readUInt32LE(12);
 const g=JSON.parse(b.subarray(20,len+20));
 const prim=g.meshes[g.nodes.find(n=>n.name==='Silkglass_23_53').mesh].primitives[0];
 function read(id,dims){
  const a=g.accessors[id],v=g.bufferViews[a.bufferView];
  const View=a.componentType===5126?Float32Array:a.componentType===5125?Uint32Array:Uint16Array;
  return new View(b.buffer,b.byteOffset+28+len+(v.byteOffset||0)+(a.byteOffset||0),a.count*dims);
 }
 const p=read(prim.attributes.POSITION,3),ind=read(prim.indices,1);
 const ids=new Set(),tri=[];
 for(let i=2144;i<2964;i++){
  const a=ind[i*3],b=ind[i*3+1],c=ind[i*3+2];ids.add(a);ids.add(b);ids.add(c);
  tri.push([a,b,c].map(j=>[p[3*j],p[3*j+1],p[3*j+2]]));
 }
 assert(ids.has(555));assert.equal(ids.size,496);
 let min=Infinity,max=-Infinity,clearance=Infinity,error=0,samples=0;
 for(const j of ids){
  const e=paneHeight(p[j*3],p[j*3+2])-p[j*3+1];error+=e*e;
 }
 for(let i=0;i<=200;i++){
  const t=i/200,paths=[];
  for(const blade of blades){
   const a=angle(blade,t),path=[];
   for(let step=0;step<=50;step++){
    const r=blade.to*step/50;
    const x=blade.u-r*Math.cos(a),v=blade.v+r*Math.sin(a),z=base-v/rake;
    path.push([x,z]);if(r<blade.from)continue;
    assert(Math.abs(crossing(blade,x,v)-t)<.00001);
    let actual=null;
    for(const [[x0,y0,z0],[x1,y1,z1],[x2,y2,z2]] of tri){
     const u=x1-x0,w=x2-x0,q=z1-z0,k=z2-z0,det=u*k-w*q;
     if(Math.abs(det)<1e-9)continue;
     const f=((x-x0)*k-(z-z0)*w)/det,g=((z-z0)*u-(x-x0)*q)/det;
     if(f>=-1e-6&&g>=-1e-6&&f+g<=1.000001){actual=y0+f*(y1-y0)+g*(y2-y0);break;}
    }
    assert.notEqual(actual,null,'blade leaves pane '+[step,i,x,z]);
    const gap=paneHeight(x,z)+.00094-actual;
    samples++;min=Math.min(min,gap);max=Math.max(max,gap);
   }
   paths.push(path);
  }
  for(const p of paths[0])for(const b of paths[1])clearance=Math.min(clearance,Math.hypot(p[0]-b[0],p[1]-b[1]));
 }
 return {vertices:ids.size,samples,rms_mm:1e3*Math.sqrt(error/ids.size),centreline_spacing_mm:1e3*clearance,
   min_vertical_gap_mm:min*1e3,max_vertical_gap_mm:max*1e3};
}
const pane=windshield();console.log(pane);
assert(pane.centreline_spacing_mm>26&&pane.min_vertical_gap_mm>-.3&&pane.max_vertical_gap_mm<5);
const histories={};
for(const mode of ['off','intermittent','low','high','auto']){
 let strokes=[];
 const motor=new WiperMotor((up,seconds,water)=>strokes.push([up,seconds,water]));
 for(let i=0;i<20*60;i++)motor.advance(1/60,mode,.92,27,.76);
 const active=motor.position;
 for(let j=0;j<94;j++)motor.advance(1/60,'off',0,24,.24);
 assert.equal(motor.position,0);
 assert.equal(strokes.length,2*motor.cycles);
 for(let i=0;i<strokes.length;i++)assert.equal(strokes[i][0],i%2===0);
 histories[mode]=motor.cycles;
}
console.log(histories);
assert.equal(histories.off,0);
assert(histories.intermittent>0&&histories.intermittent<histories.low&&histories.high>histories.low);
function run(hz){
 const c=new Conditions(),w=new Droplets(),r=factoryRoad();
 const dt=1/hz,rows=[];
 r.rain=.88;c.reset(r,.63,955);w.reset(.88,25);
 for(let i=0;i<=hz*28;i++){
  const t=i/hz,s=951+t*25;
  if(t>=26)r.rain=0;
  const before=w.hits+w.sideHits;
  c.advance(r,s,dt);w.advance(dt,r.wiper,c.rain,25,c.windStrength);
  if(c.cover===1)assert.equal(before,w.hits+w.sideHits);
  if(i%hz===0)rows.push([t,s,c.rain,c.wet,w.count,w.hits,w.sideHits,w.erased,w.merged,w.runs,w.water,w.motor.cycles,w.motor.position]);
 }
 assert(w.erased>0&&w.merged>0&&w.runs>0&&w.hits>0&&w.sideHits>0);
 assert.equal(rows[21][5],rows[5][5]);assert(rows[24][5]>rows[21][5]);
 assert.equal(rows[21][12],0);assert.equal(rows[21][11],rows[7][11]);
 assert(rows[22][4]<rows[5][4]);
 let after=[];
 for(let i=0;i<90*hz;i++){
  c.advance(r,1620,dt);
  if(i%hz===0)after.push([i/hz,c.rainIntensity,c.roadWetness]);
 }
 assert(after[1][2]>.68&&after.at(-1)[2]<.062);
 return {hz,rows,after};
}
const passes=[30,60,120].map(run);
const mid=passes[1].rows.at(-1)[5];
for(const x of passes)assert(Math.abs(x.rows.at(-1)[5]-mid)<.05*mid);
console.log(passes.map(a=>a.rows.at(-1)));
if(process.argv.includes('--write'))writeFileSync('docs/v3/weather.json',JSON.stringify({pane,histories,fields:['seconds','metres','rain','wet','count','hits','sides','erased','merged','trails','film','cycles','position'],passes},null,1));
