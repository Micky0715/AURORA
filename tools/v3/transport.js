// Loaded by capture.py in one clean, isolated local browser tab. The renderer,
// actions, DOM and sound graph all belong to the Vite production application.
// No change to speed, pedals, input permissions or the regular site.
async ({seconds,fps})=>{
 const director=window.auroraDirector;
 if(!director?.offline||!window.auroraMeasurement||!window.isSecureContext)
   throw Error('Open a fresh local ?record=1 page first');
 // Run the last wet engine bed past the edit for a continuous loop seam.
 // No engine transient or speech occurs here. All picture frames and all
 // their matching audio samples remain on the original clock.
 const rate=48000,lead=0,frames=Math.round(seconds*fps),tail=seconds===38?.112:0;
 const ctx=director.offline(seconds+.15);
 if(ctx.sampleRate!==rate)throw Error('48 kHz offline context required');
 let microphones=0,now=performance.now(),serial=0,expected=0;
 const queue=new Map();
 if(navigator.mediaDevices){
  const fn=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
  navigator.mediaDevices.getUserMedia=opts=>{microphones++;return fn(opts);};
 }
 // Take over the next Three.js RAF only after normal preloading. During
 // preparation there can be other RAF requests e.g. for the first wet view.
 const pulse=()=>{
   const group=Array.from(queue.values());queue.clear();
   for(const callback of group)callback(now);
 };
 window.requestAnimationFrame=cb=>{queue.set(++serial,cb);return serial;};
 window.cancelAnimationFrame=k=>queue.delete(k);
 const stop=ctx.suspend(0);
 const pcmReady=ctx.startRendering();
 await stop;
 await new Promise(r=>setTimeout(r,105));
 if(!queue.size)throw Error('Animation loop was not acquired');
 const zero=now=performance.now();
 performance.now=()=>now;
 pulse();
 const started=async()=>{
   for(let i=0;i<160;i++){
    pulse();
    await Promise.resolve();
    const q=director.stats();
    if(q.error)throw Error(q.error);
    if(q.running&&!q.preparing&&q.now===0)return true;
    await new Promise(done=>setTimeout(done,30));
   }
   throw Error('Cannot prime the first frame');
 };
 const frame=async n=>{
   if(n!==expected++)throw Error('Frames must be requested in order');
   const t=lead+n/fps;
   const sampleTime=t+(n===frames?tail:0);
   if(n){
    // Round to the nearest 128-sample Web Audio render quantum. Request
    // just past its first sample because suspend() rounds down.
    const point=(Math.round(sampleTime*rate/128)*128+.25)/rate;
    const wait=ctx.suspend(point);await ctx.resume();await wait;
   }
   now=zero+1000*t;pulse();
   // Let sequential groups finish their Promise chain at this exact clock.
   for(let i=0;i<16;i++)await Promise.resolve();
   const m=auroraMeasurement,q=m.tour,v=m.vehicle,d=m.drive,z=d.climate,p=d.powertrain,a=m.audio;
   if(microphones||q.error||q.held||q.paused||q.preparing||m.cinema.collisions||d.external||
      Math.abs(q.now-t)>.00002||n<frames&&!q.running||q.subtitleOnly||a.missing.length||
      document.body.classList.contains('filmControls'))throw Error('Transport failed at '+n+' '+JSON.stringify([q,v,microphones,m.cinema,a.missing]));
   if(Math.abs(ctx.currentTime-sampleTime)>.00276)throw Error('Mix clock diverged at '+n);
   const isVisible=id=>{const el=document.getElementById(id);return !!el.getClientRects().length&&+getComputedStyle(el).opacity>.1};
   if(isVisible('tourBar')||isVisible('tourProgress')||q.clean&&['filmHeadline','filmParts','filmBrand','filmEnd','caption','labelMode'].some(isVisible))
    throw Error('Unwanted overlay at '+n);
   return {frame:n,t:+q.now.toFixed(5),mix:ctx.currentTime,scene:q.chapter,lens:m.cinema.id,windows:[m.parts.windowL,m.parts.windowR],
    doors:[m.parts.doorL,m.parts.doorR],covers:[m.parts.front,m.parts.engine],paint:m.selected.paint,spread:m.spread,
    speech:isVisible('caption')?document.getElementById('castLine').textContent:'',status:q.lastSuccess,road:d.active,seat:d.camera.position,
    yaw:d.lookX,angle:d.wheel,grip:d.grips,s:d.travel,kph:d.speed*3.6,gear:d.gear,rpm:v.rpm,direction:p.side,reach:p.reach,pull:p.pull,blip:p.blip,
    mode:d.road.mode,tunnel:z.tunnel,wet:z.wet,rain:z.rain,sky:z.time,light:d.lightPass,wiper:d.rain.position,
    cycles:d.rain.cycles,washed:d.rain.erased,ir:a.zone?.amount,volume:a.live,voice:a.ducking,shiftCount:a.shifts,
    score:a.scorePosition,draws:m.refractions};
 };
 const end=async()=>{
   if(expected!==frames+1||director.stats().running||microphones)throw Error('Timeline was incomplete');
   await ctx.resume();const mix=await pcmReady;
   const left=mix.getChannelData(0),right=mix.getChannelData(1);
   const temporary=new Float32Array(rate*seconds*2);
   let peak=0,clipped=0,sum=0;
   const count=seconds*rate,overlap=Math.floor((tail-.003)*rate);
   for(let i=0;i<count;i++){
     let l=left[i],r=right[i];
     if(i<overlap){
       const phase=Math.PI*.5*i/(overlap-1),a=Math.cos(phase),b=Math.sin(phase);
       l=left[count+i]*a+l*b;r=right[count+i]*a+r*b;
     }else if(!tail&&count-i<rate*.18){
       const fade=.5-.5*Math.cos(Math.PI*(count-1-i)/(rate*.18));
       l*=fade;r*=fade;
     }
     temporary[i*2]=l;temporary[i*2+1]=r;
     const t=Math.max(Math.abs(l),Math.abs(r));
     peak=Math.max(peak,t);sum+=l*l+r*r;if(t>=1)clipped++;
   }
   if(!(peak>.02&&peak<1))throw Error('Empty or clipped mix '+peak);
   const a=document.createElement('a');a.download='aurora.f32';
   a.href=URL.createObjectURL(new Blob([temporary.buffer],{type:'application/octet-stream'}));
   a.click();
   return {peak,clipped,loopSamples:Math.max(0,overlap),rms:Math.sqrt(sum/temporary.length),microphones,rate,seconds,frames,
     channels:2,events:director.events(),audio:auroraMeasurement.audio,tour:director.stats()};
 };
 window.auroraExport={started,frame,end};
 return {rate,frames,pixels:auroraMeasurement.pixels,clean:director.stats().clean};
}
