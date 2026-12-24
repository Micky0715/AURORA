import {canRetry, compatibleRetry} from './commands.js';
import {stretch} from './stretch.js';

let loading;
export function chineseModel() {
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const model = new window.Vosk.Model(new URL('./cn-0.22.tar.gz', import.meta.url).href, -1);
      let pending = true;
      const failed = () => {
        if (!pending) return;
        pending = false;
        clearTimeout(timer);
        model.terminate();
        reject(new Error('model-load'));
      };
      const timer = setTimeout(failed, 90000);
      model.addEventListener('error', failed, {once:true});
      model.on('load', message => {
        clearTimeout(timer);
        if (!message.result) return failed();
        pending = false;
        resolve(model);
      });
    }).catch(error => { loading = undefined; throw error; });
  }
  return loading;
}

export function localChineseRecognition(emit,resolve=()=>false) {
  let stopped = false, draining = false;
  let stream, context, input, node, recognizer;
  const samples = new Float32Array(16000 * 5);
  let used = 0;
  function releaseMic() {
    stream?.getTracks().forEach(track => track.stop());
    input?.disconnect();
    node?.disconnect();
    if (node) node.port.onmessage = null;
    if (context && context.state !== 'closed') context.close().catch(()=>{});
  }
  function abort() {
    stopped = true;
    releaseMic();
    samples.fill(0);
    recognizer?.remove();
    recognizer = null;
  }
  return {
    abort,
    stop() {
      if (!node || stopped || draining) return;
      draining = true;
      node.port.postMessage('flush');
    },
    async start() {
      emit('preparing');
      context = new AudioContext({sampleRate:16000});
      await context.resume();
      const model = await chineseModel();
      if (stopped) return;
      await context.audioWorklet.addModule(new URL('./pcm-worklet.js', import.meta.url));
      if (stopped) return;
      emit('permission');
      const acquired = await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true}});
      if (stopped) { acquired.getTracks().forEach(track=>track.stop()); return; }
      stream = acquired;
      const retry = first => {
        releaseMic();
        emit('retry',first);
        recognizer.remove();
        recognizer = new model.KaldiRecognizer(16000);
        recognizer.on('error', () => emit('error','decoder-error'));
        recognizer.on('result', ({result}) => {
          if (stopped) return;
          const second = result?.text?.trim() || '';
          if (!compatibleRetry(first,second)) emit('error','uncertain');
          else emit('final',second);
        });
        const slower = stretch(samples.subarray(0,used),1.32);
        recognizer.acceptWaveformFloat(slower,16000);
        recognizer.retrieveFinalResult();
      };
      recognizer = new model.KaldiRecognizer(context.sampleRate);
      recognizer.on('result', ({result}) => {
        if (stopped) return;
        const raw = result?.text?.trim();
        if (raw && used > 3200 && used < samples.length && !resolve(raw) && canRetry(raw)) retry(raw);
        else if (raw) emit('final', raw);
        else if (draining) emit('error', 'no-speech');
      });
      recognizer.on('partialresult', ({result}) => {
        if (!stopped && result?.partial) emit('interim', result.partial);
      });
      recognizer.on('error', () => emit('error','decoder-error'));
      input = context.createMediaStreamSource(stream);
      node = new AudioWorkletNode(context,'microphone-pcm');
      node.port.onmessage = ({data}) => {
        if (stopped) return;
        if (data === 'end') { recognizer.retrieveFinalResult(); return; }
        // Skip only leading quiet blocks, keeping a short pre-roll for initial consonants.
        let peak = 0;
        for (const sample of data) peak = Math.max(peak,Math.abs(sample));
        if (used === 2048 && peak < .008 && !samples.some(x=>Math.abs(x) >= .008)) used = 0;
        const count = Math.min(data.length,samples.length-used);
        samples.set(data.subarray(0,count),used);
        used += count;
        recognizer.acceptWaveformFloat(data,context.sampleRate);
        emit('level',peak);
      };
      input.connect(node);
      node.connect(context.destination); // Worklet outputs silence.
      emit('ready');
    }
  };
}
