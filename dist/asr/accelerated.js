import {needsSecond,checkedReading,clippedAdjustment,recoverAdjustment,slowerWindowPCM} from './check-reading.js';
import {detector,warmDetector} from './detector.js';
import {parseCommand} from './commands.js';
import {localChineseRecognition} from './local.js';

let pending;
export async function localProviders() {
  if (!['127.0.0.1','localhost'].includes(location.hostname)) return [];
  // Share the probe between the menu and the film, without relying on the
  // order of dynamic imports. A failed or timed-out probe is retryable.
  if (!pending) pending = fetch('/api/voice',{signal:AbortSignal.timeout(12000)})
    .then(response=>response.json())
    .then(({engines})=>Array.isArray(engines)?engines:[])
    .catch(()=>{pending=undefined;return []});
  return pending;
}

export async function configure(select) {
  try {
    const engines = await localProviders();
    if (!engines.length) return;
    for (const [id,label] of [['paraformer','Paraformer · 低延迟'],['sensevoice','SenseVoice · 默认']]) {
      if (engines.includes(id)) select.prepend(new Option(label,id));
    }
    if(engines.includes('sensevoice') && engines.includes('paraformer'))
      select.prepend(new Option('双引擎 · 一致才执行','dual'));
    if(engines.length)void warmDetector();
    select.value=engines.includes('sensevoice')?'sensevoice':select.options[0].value;
  } catch { /* Static builds use the bundled browser model. */ }
}

export function localEngine(provider,emit,manual=false,resolve=parseCommand) {
  if (provider==='local') return localChineseRecognition(emit,resolve);
  const controller=new AbortController();
  const chunks=[];
  const patient=document.getElementById('patient')?.checked??true;
  let stream,context,node,stopping=false,count=0,vad,peak=0;
  let decoding=false,nextPreview=11200,lastLoud=0;
  let queue=Promise.resolve(),ready=false,reason='manual';
  function release() {
    stream?.getTracks().forEach(t=>t.stop());
    node?.disconnect();
    context?.close().catch(()=>{});
    context=null;
  }
  function stop(why='manual') {
    if (!node || stopping) return;
    stopping=true;reason=why;
    node.port.postMessage(why==='manual'?'tail':'flush');
  }
  function buffer(){
    const pcm=new Int16Array(count);
    let i=0;
    for (const chunk of chunks) for (const sample of chunk)
      pcm[i++]=Math.round(Math.max(-1,Math.min(1,sample))*32767);
    return pcm;
  }
  // These local previews may change and can never trigger an action.
  // Keep only one outstanding request, leaving room for the final pass.
  async function preview(){
    if(decoding||stopping||count<nextPreview||!lastLoud||count-lastLoud>12500)return;
    decoding=true;nextPreview=count+14500;
    try{
      const response=await fetch('/api/voice/'+(provider==='dual'?'sensevoice':provider),{
        method:'POST',headers:{'Content-Type':'application/octet-stream'},
        body:buffer(),signal:controller.signal,redirect:'error'
      });
      if(response.ok){
        const {text}=await response.json();
        if(text&&text.replace(/[^\p{L}0-9]/gu,'').length>1&&!controller.signal.aborted&&!stopping)emit('interim',text);
      }
    }catch{}finally{decoding=false;}
  }
  async function decode() {
    release();
    if (!count) return emit('error','no-speech');
    emit('speechend');
    const pcm=buffer();
    chunks.length=0;
    emit('capture',{pcm,stats:{patient,tailMs:reason==='manual'?288:0,detector:manual?'manual':vad?.mode||'loading',durationMs:Math.round(count/16),peak:Math.round(peak*1000)/1000,reason}});
    if(reason==='limit')return emit('error','capture-limit');
    if(peak<.001)return emit('error','no-speech');
    if(peak<.15){
      const gain=Math.min(.45/peak,6);
      for(let j=0;j<count;j++)pcm[j]=Math.round(pcm[j]*gain);
    }
    try {
      async function transcribe(name,samples=pcm){
        if(controller.signal.aborted)throw new Error('cancelled');
        const response=await fetch('/api/voice/'+name,{
          method:'POST',headers:{'Content-Type':'application/octet-stream'},
          body:samples,signal:controller.signal,redirect:'error'
        });
        if (!response.ok) throw Error();
        const {text,decodeMs}=await response.json();
        emit('decode',{provider:name,decodeMs});
        return text;
      }
      let text=await transcribe(provider==='dual'?'sensevoice':provider);
      if(controller.signal.aborted)return;
      if(provider==='dual'){
        const other=await transcribe('paraformer');
        if(controller.signal.aborted)return;
        emit('comparison',[text,other]);
        if(!resolve(text)||JSON.stringify(resolve(text))!==JSON.stringify(resolve(other)))
          return emit('error','uncertain');
      }else if(clippedAdjustment(text,resolve)){
        const other=provider==='sensevoice'?'paraformer':'sensevoice';
        const variants=[[provider,text]];
        emit('retry',text);
        let better;
        try{
          better=await recoverAdjustment(text,resolve,async()=>{
            const slow=await transcribe(provider,slowerWindowPCM(pcm));
            variants.push(['放慢复识',slow]);
            return slow;
          },async()=>{
            if(!(await localProviders()).includes(other))return;
            const extra=await transcribe(other);
            variants.push([other,extra]);
            return extra;
          });
        }catch{ /* No movement on an inconclusive second pass. */ }
        if(controller.signal.aborted)return;
        emit('readings',variants);
        // A clipped original plans no action. If recovery fails, pass the
        // actual fragment through so the UI can ask for explicit confirmation.
        if(better)text=better;
      }else if(provider==='sensevoice'&&needsSecond(text,resolve)&&(await localProviders()).includes('paraformer')){
        // Keep single-engine behavior for controls. An ambiguous visual
        // request can get a second reading from the original PCM, locally.
        try{
          const other=await transcribe('paraformer');
          if(controller.signal.aborted)return;
          emit('comparison',[text,other]);
          text=checkedReading(text,other,resolve)||text;
        }catch{if(controller.signal.aborted)return;}
      }
      text?emit('final',text):emit('error','no-speech');
    } catch {
      if (!controller.signal.aborted) emit('error','decoder-error');
    }
  }
  async function start() {
    emit('permission');
    context=new AudioContext({sampleRate:16000});
    await context.resume();
    if(controller.signal.aborted)return;
    await context.audioWorklet.addModule(new URL('./pcm-worklet.js',import.meta.url));
    if(controller.signal.aborted)return;
    stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,noiseSuppression:true,echoCancellation:true,autoGainControl:true}});
    if(controller.signal.aborted)return release();
    const detecting=detector(patient);
    node=new AudioWorkletNode(context,'microphone-pcm');
    node.port.onmessage=({data})=>{
      if(controller.signal.aborted)return;
      if(data==='end')return decode();
      chunks.push(data);
      count+=data.length;
      let sum=0;
      for(const v of data)sum+=v*v;
      const rms=Math.sqrt(sum/data.length);
      emit('level',Math.min(1,rms*8));
      if(rms>.004)lastLoud=count;
      void preview();
      for(const v of data)peak=Math.max(peak,Math.abs(v));
      if(!ready){ready=true;emit('ready');}
      if(count>=208000)return stop('limit');
      if(!manual)queue=queue.then(async()=>{
        if(stopping||controller.signal.aborted)return;
        vad=await detecting;
        if(await vad.process(data))stop('silence');
      });
    };
    context.createMediaStreamSource(stream).connect(node).connect(context.destination);
  }
  return {start,stop,abort(){controller.abort();release();chunks.length=0;}};
}
