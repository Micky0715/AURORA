// Only plays after a successful action or an explicit clarification.
// All scripted lines use packaged recordings. Never send live transcripts to
// a remote synthesizer and never start listening from a playback callback.
export function replyProvider(audio) {
  let revision=0, ownUtterance, finish;
  const synthesis=globalThis.speechSynthesis;
  function cancel() {
    revision++;
    audio.stop('dialogue',.018);
    if(ownUtterance){ownUtterance=null;synthesis?.cancel();audio.speak(false);}
    finish=undefined;
  }
  function play(cue,answer,done) {
    cancel();
    if(audio.muted||!audio.settings.assistant||!audio.settings.master)return false;
    const id=revision;
    finish=()=>{
      if(id!==revision)return;
      revision++;ownUtterance=null;finish=undefined;
      audio.speak(false);done();
    };
    if(cue&&audio.dialogue(cue,0,finish))return true;
    // Explicit local Mandarin only. Browsers without one stay text-only.
    if(!answer||!synthesis||synthesis.speaking||!globalThis.SpeechSynthesisUtterance)return false;
    const available=synthesis.getVoices().filter(v=>v.localService&&/^zh[-_]CN/i.test(v.lang));
    const voice=available.find(v=>/natural|自然/i.test(v.name))||available[0];
    if(!voice)return false;
    const u=ownUtterance=new SpeechSynthesisUtterance(answer);
    u.lang='zh-CN';u.voice=voice;u.volume=audio.settings.assistant*audio.settings.master;
    u.onend=u.onerror=finish;audio.speak(true);
    try{synthesis.speak(u);return true;}
    catch{cancel();return false;}
  }
  return {cancel,play};
}
