let model;
export function warmDetector(){
  return model??=(async()=>{
    const ort=await import('./ort.wasm.min.mjs');
    ort.env.wasm.numThreads=1;
    ort.env.wasm.wasmPaths=new URL('.',import.meta.url).href;
    const session=await ort.InferenceSession.create(new URL('silero_vad_v5.onnx',import.meta.url).href,{executionProviders:['wasm']});
    return {session,Tensor:ort.Tensor};
  })().catch(()=>null);
}

// Separate recurrent state per utterance. The full PCM, including pre-roll,
// stays intact. Detection only decides when to stop collecting samples.
export async function detector(patient=false){
  const backend=await warmDetector();
  let state,rate,tail=new Float32Array(64),speech=0,quiet=0;
  if(backend){
    const {Tensor}=backend;
    state=new Tensor('float32',new Float32Array(256),[2,1,128]);
    rate=new Tensor('int64',BigInt64Array.of(16000n),[1]);
  }
  let neural=!!backend;
  return {
    get mode(){return neural?'Silero':'energy';},
    async process(chunk){
      for(let i=0;i+512<=chunk.length;i+=512){
        const frame=chunk.subarray(i,i+512);
        let probability=0;
        if(neural){
          const {session,Tensor}=backend;
          const samples=new Float32Array(576);
          samples.set(tail);samples.set(frame,64);tail.set(frame.subarray(448));
          try{
            const result=await session.run({input:new Tensor('float32',samples,[1,576]),state,sr:rate});
            state=result.stateN;
            probability=result.output.data[0];
          }catch{neural=false;}
        }
        if(!neural){
          let energy=0;
          for(const v of frame)energy+=v*v;
          probability=Math.sqrt(energy/512)>.005?1:0;
        }
        if(probability>=.45){speech+=32;quiet=0;}
        else if(probability<.25)quiet+=32;
        else quiet=0;
      }
      return speech>=96 && quiet>=(patient?2240:speech<480?1550:1280);
    }
  };
}

export function replay(audio,pcm){
  if(audio.src)URL.revokeObjectURL(audio.src);
  audio.pause();
  audio.removeAttribute('src');
  audio.hidden=!pcm;
  if(!pcm)return;
  const header=new DataView(new ArrayBuffer(44));
  for(const [offset,s] of [[0,'RIFF'],[8,'WAVEfmt '],[36,'data']])
    for(let i=0;i<s.length;i++)header.setUint8(offset+i,s.charCodeAt(i));
  for(const [i,n] of [[4,36+pcm.byteLength],[16,16],[24,16000],[28,32000],[40,pcm.byteLength]])
    header.setUint32(i,n,true);
  for(const [i,n] of [[20,1],[22,1],[32,2],[34,16]])header.setUint16(i,n,true);
  audio.src=URL.createObjectURL(new Blob([header,pcm],{type:'audio/wav'}));
}
