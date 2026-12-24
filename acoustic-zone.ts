/** A side-chain for reflections. Speech, music, the servo, the cabin and the
 * direct path stay outside it. Closing both windows filters the return too. */
export class AcousticZone {
 private send:GainNode;
 private tyres:GainNode;
 private late:ConvolverNode;
 private filter:BiquadFilterNode;
 private returnBus:GainNode;
 private generation=0;
 private level=0;
 private amount=0;
 private scale=0;
 constructor(private ctx:AudioContext,engine:AudioNode,mix:AudioNode){
  this.send=ctx.createGain();this.send.gain.value=0;
  this.tyres=ctx.createGain();this.tyres.gain.value=0;
  this.filter=ctx.createBiquadFilter();this.filter.Q.value=-2.7;
  const low=ctx.createBiquadFilter();low.type='highpass';low.frequency.value=85;
  this.returnBus=ctx.createGain();this.returnBus.gain.value=.8;
  engine.connect(this.send);
  this.send.connect(low);
  this.tyres.connect(low);
  low.connect(this.filter);
  // Parallel, non-recursive wall returns. The dense tail uses a single stereo IR.
  for(const [ms,azimuth,volume] of [[27,-.56,.356],[44,.69,.326],[87,-.12,.17]]){
   const delay=ctx.createDelay(.12),pan=ctx.createStereoPanner(),gain=ctx.createGain();
   delay.delayTime.value=ms/1000;pan.pan.value=azimuth;gain.gain.value=volume;
   this.filter.connect(delay).connect(pan).connect(gain).connect(this.returnBus);
  }
  this.late=ctx.createConvolver();this.late.normalize=false;
  this.filter.connect(this.late).connect(this.returnBus).connect(mix);
 }
 tyre(node:AudioNode){node.connect(this.tyres);}
 async install(data:AudioBuffer){
  if(this.generation)return;
  const attempt=++this.generation,rate=this.ctx.sampleRate;
  let decoded=data;
  if(data.sampleRate!==rate){
   const down=new OfflineAudioContext(2,Math.ceil(rate*data.duration),rate);
   const sample=down.createBufferSource();sample.buffer=data;
   sample.connect(down.destination);sample.start();
   decoded=await down.startRendering();
  }
  if(attempt!==this.generation)return;
  const b=this.ctx.createBuffer(2,decoded.length,rate);
  // Make convolution energy consistent at 44.1, 48 and 96 kHz.
  for(let i=0;i<2;i++){
   const x=decoded.getChannelData(i),y=b.getChannelData(i);
   let energy=0;for(const v of x)energy+=v*v;
   const gain=.98/Math.sqrt(Math.max(.001,energy));
   for(let j=0;j<x.length;j++)y[j]=x[j]*gain;
  }
  this.late.buffer=b;
 }
 update(amount:number,load:number,rpm:number,open:number,running:boolean){
  const t=this.ctx.currentTime;
  this.level=amount;
  this.amount=running?amount*(.452+.183*load+.09*open+.095*Math.min(1,rpm/6900)):0;
  this.scale=running?amount*.23:0;
  this.send.gain.setTargetAtTime(this.amount,t,.082);
  this.tyres.gain.setTargetAtTime(this.scale,t,.104);
  this.filter.frequency.setTargetAtTime(2100+950*load+2200*open,t,.095);
  this.returnBus.gain.setTargetAtTime(running?.88:0,t,running?.24:.054);
 }
 stats(){return {response:!!this.late.buffer,rate:this.late.buffer?.sampleRate,
  amount:this.level,gain:this.send.gain.value,tyres:this.tyres.gain.value};}
}
