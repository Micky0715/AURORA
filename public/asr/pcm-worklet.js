class MicrophonePcm extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buffer = new Float32Array(2048);
    this.used = 0;
    this.ended = false;
    this.tail=-1;
    this.port.onmessage = ({data}) => {
      if(data==='tail'){this.tail=4608;return;}
      this.flush();
    };
  }
  flush(){
      if(this.ended)return;
      this.ended = true;
      if (this.used) this.port.postMessage(this.buffer.slice(0, this.used));
      this.port.postMessage('end');
  }
  process(inputs) {
    const samples = inputs[0]?.[0];
    if (samples && !this.ended) {
      for (const value of samples) {
        this.buffer[this.used++] = value;
        if(this.tail>0 && --this.tail===0){this.flush();break;}
        if (this.used === this.buffer.length) {
          this.port.postMessage(this.buffer);
          this.used = 0;
        }
      }
    }
    return !this.ended;
  }
}
registerProcessor('microphone-pcm', MicrophonePcm);
