import {ease} from './powertrain.ts';
import type {Wiper} from './road-state.ts';
import {WiperMotor,blades,crossing,type Stroke} from './sweep.ts';

export const width=1.448,height=.93,maskW=201,maskH=129;
export const atlasH=1.22,sideScale=.684;
const reset=()=>({u:0,v:0,r:0,du:0,dv:0,s:0,age:0,trail:0,stick:0});
type Bead=ReturnType<typeof reset>;
const cell=.012,cols=126,rows=82,area=cols*rows;
const tick=1/60;
const contact=(v:number)=>(.5+.5*Math.sin(v*44.)+.21*Math.cos(v*72.))*.00029;
const clamp=(n:number)=>Math.min(1,Math.max(0,n));
/** Physical water on three panes. Positions stay attached to the glass during a
 * head turn, door swing or window movement. The small wetting field below is
 * independent from the resolved drops and receives exactly the same sweep. */
export class Droplets {
 motor:WiperMotor;
 wet=new Uint8Array(maskW*maskH);
 field=new Float32Array(maskW*maskH);
 left=new Float32Array(maskW*maskH);right=new Float32Array(maskW*maskH);
 occupancy=new Int32Array(area*3);
 beads=Array.from({length:6700},reset);
 tails=Array.from({length:1450},reset);
 last=0;count=0;tail=0;revision=0;water=0;residue=0;
 hits=0;erased=0;merged=0;runs=0;sideHits=0;wipedPixels=0;elapsed=0;
 private accumulator=0;private pending=0;private seed=2286;
 constructor(play?:Stroke){
  this.motor=new WiperMotor(play);
  for(let y=0,k=0;y<maskH;y++)for(let x=0;x<maskW;x++,k++){
   const u=((x+.5)/maskW-.5)*width,v=(y+.5)/maskH*height;
   this.left[k]=crossing(blades[0],u,v,.002);this.right[k]=crossing(blades[1],u,v,.002);
  }
 }
 private random(){return (this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0)/4294967296;}
 reset(rain=0,speed=0,scale=1){
  this.water=this.residue=this.count=this.elapsed=this.hits=this.erased=this.merged=this.runs=this.sideHits=this.wipedPixels=0;
  this.accumulator=this.pending=this.tail=0;this.seed=2286;
  this.tails.forEach(x=>x.r=0);
  this.motor.reset();
  const accumulated=rain**.67*.81;
  this.field.fill(accumulated);this.wet.fill(Math.round(255*accumulated));
  this.water=accumulated;this.residue=accumulated;
  for(let i=0;i<Math.floor(3200*scale*accumulated);i++)this.add(rain,speed,true);
  this.revision++;
 }
 private add(rain:number,speed:number,old=false){
  const e=this.beads[this.count++],p=this.random();
  e.s=p<.747?0:p<.88?1:2;
  e.u=e.s?-.482+this.random()*1.011:(this.random()-.5)*width;
  e.v=e.s?.767+this.random()*.341:this.random()*height;
  e.du=e.dv=0;e.age=old?this.random()*3:0;
  e.r=.00067+this.random()**2.92*(.0023+.00187*rain+.00061*ease(2,36,speed))*(e.s?.808:1);
  e.stick=.00166+.0014*this.random();e.trail=0;
  if(!old){if(e.s)this.sideHits++;else this.hits++;}
 }
 private remove(k:number){
  const q=this.beads[k];
  this.beads[k]=this.beads[--this.count];
  this.beads[this.count]=q;
 }
 private mark(e:Bead){
  const p=this.tails[this.tail++%this.tails.length];p.u=e.u;p.v=e.v;p.s=e.s;
  p.r=e.r*(.244+.18*this.random());p.age=0;
 }
 private film(rain:number,speed:number,pass:boolean){
  const {from,to}=this.motor;
  const gain=(.776+speed*.026)*rain*tick,loss=(.046+speed*.0019)*tick;
  let sum=0;
  for(let k=0;k<this.wet.length;k++){
   const p=this.left[k],q=this.right[k];
   let value=this.field[k];
   if(pass&&(p>=from&&p<=to||q>=from&&q<=to)){
    if(value>.048)this.wipedPixels++;
    value=Math.min(value,.014+.046*value);
   }else value=Math.max(0,value+gain*(1-value)-loss*value-tick*.0036);
   this.field[k]=value;this.wet[k]=Math.floor(255*value+.5);
   sum+=value;
  }
  this.water=sum/this.wet.length;
  this.residue=clamp(this.residue+gain*.515*(1-this.residue)-loss*this.residue*.73-tick*.0024);
 }
 private step(mode:Wiper,rain:number,speed:number,wind:number,scale:number){
  this.elapsed+=tick;
  const pass=this.motor.advance(tick,mode,rain,speed,this.water);
  if(!rain&&!this.count&&!this.residue&&!this.water){return;}
  this.film(rain,speed,pass);
  // Only direct precipitation can add new beads. Never spend a fractional
  // outside emission inside a covered zone.
  if(rain>0){
   this.pending+=tick*rain*(1189+speed*43)*scale;
   const n=Math.floor(this.pending);this.pending-=n;
   for(let j=0;j<n&&this.count<Math.floor(this.beads.length*scale);j++)this.add(rain,speed);
  }
  for(const a of this.tails){
   if(!a.r)continue;
   if(pass&&!a.s&&this.motor.hits(a.u,a.v,a.r))a.r=0;
   else if((a.age+=tick)>.791)a.r=0;
  }
  const head=this.occupancy;
  head.fill(-1);
  const draft=ease(4,51,speed),stream=draft*1.82;
  // Semi-implicit drift with capillary pinning. Large drops flow along local
  // gravity. Airflow can reverse them on the front glass or drag them aft.
  for(let k=0;k<this.count;){
   const a=this.beads[k];
   if(pass&&!a.s&&this.motor.hits(a.u,a.v,a.r+.001)){
    this.erased++;this.remove(k);continue;
   }
   const slip=ease(a.stick-.00027,a.stick+.0017,a.r+contact(a.u)+.00047*draft);
   a.age+=tick;
   const flux=Math.min(.336,(.07+a.r*35)*slip);
   const sideways=a.s?-draft*1.98:(wind*.13+a.u*(.586+.54*draft)+.068*Math.sin(a.age*6+a.u*72));
   a.du+=.164*(flux*sideways-a.du);
   a.dv+=.159*(flux*((a.s?-.866+.347*stream:-.78+stream)+.031*Math.sin(a.u*81))-a.dv);
   a.u+=a.du*tick;a.v+=a.dv*tick;
   const dl=tick*(Math.abs(a.du)+Math.abs(a.dv));
   a.trail+=dl;
   if(a.trail>.0041){this.mark(a);this.runs++;a.trail=0;}
   a.r-=tick*(.000096+.000055*draft+.000102*(1-rain))+.0046*dl;
   if(a.r<.00042||a.age>11||(!a.s?(Math.abs(a.u)>.723||a.v<.001||a.v>.928):
     (a.u<-.49||a.u>.532||a.v<.766||a.v>1.11))){this.remove(k);continue;}
   const cellId=a.s*area+Math.floor(((a.s?a.u+.505:a.u+width*.5))/cell+1)+
    cols*Math.floor(((a.s?a.v-.76:a.v))/cell+1);
   // The active prefix never changes order during this step. Earlier beads
   // in the spatial bins can absorb this one while conserving water volume.
   let absorbed=false;
   for(let iy=-cols;iy<=cols&&!absorbed;iy+=cols)for(let ix=-1;ix<=1;ix++){
    const near=head[cellId+iy+ix];
    if(near<0)continue;
    const b=this.beads[near];
    if((a.u-b.u)**2+(a.v-b.v)**2>(a.r+b.r)**2)continue;
    const av=a.r*a.r*a.r,bv=b.r*b.r*b.r,amount=av/(av+bv);
    b.u+=(a.u-b.u)*amount;b.v+=(a.v-b.v)*amount;
    b.du+=(a.du-b.du)*amount;b.dv+=(a.dv-b.dv)*amount;
    b.r=Math.min(.0063,Math.cbrt(av+bv));b.age=Math.min(a.age,b.age);
    absorbed=true;this.merged++;break;
   }
   if(absorbed){this.remove(k);continue;}
   head[cellId]=k++;
  }
  this.revision++;
 }
 advance(dt:number,mode:Wiper,rain:number,speed:number,wind:number,scale=1){
  this.accumulator+=Math.min(.187,dt);
  while(this.accumulator>=tick-1e-9){
   this.step(mode,rain,speed,wind,scale);this.accumulator-=tick;
  }
 }
 stats(){
  const {count,hits,merged,erased,runs,sideHits,wipedPixels,water,residue,elapsed}=this;
  const {position,cycles,direction,half}=this.motor;
  return {count,hits,merged,erased,runs,sideHits,wipedPixels,water,residue,elapsed,position,cycles,direction,half};
 }
}
