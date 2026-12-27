import {replyProvider} from './asr/replies.js';
import {replay} from './asr/detector.js';
import {parseCommand} from './asr/commands.js';
import {configure,localEngine} from './asr/accelerated.js';
export {parseCommand};
export {localProviders} from './asr/accelerated.js';

const hints={
 NotAllowedError:'请在站点设置允许麦克风，或改用文字',
 NotFoundError:'未找到麦克风，请连接设备或改用文字',
 NotReadableError:'麦克风正忙，请关闭占用它的应用',
 SecurityError:'请通过 localhost 或 HTTPS 使用麦克风',
 'model-load':'模型载入失败，请切换识别引擎',
 'uncertain':'两个引擎理解不一致，请再说一次',
 'decoder-error':'无法连接本机识别服务，请切换引擎',
 'capture-limit':'录音达到上限，请分句重试',
 'no-speech':'没听清，请靠近麦克风或改用文字'
};
export function bindVoice({assistant,audio,open,blocked}) {
 const $=id=>document.getElementById(id);
 const bar=$('speech'),prefs=$('speechOptions'),top=$('vTop'),detail=$('vDetail');
 const approve=$('vApprove');
 const replies=replyProvider(audio);
 const form=$('sayForm'),input=$('sayText'),select=$('engine'),hold=$('hold'),replayEl=$('playback');
 const initiator=document.querySelector('[data-menu=voice]');
 const bands=Array.from({length:13},()=>{const b=document.createElement('i');$('bands').append(b);return b;});
 const levels=bands.map(()=>0);
 $('micPrefs').append(document.querySelector('.voice'));
 let timer,session,state='IDLE',typing=false,revision=0,configured=false,interim='',pending=false;
 const resolve=raw=>{
   const plan=assistant.preview(raw);
   return plan.groups.length?plan.groups:null;
 };
 const prefsOpen=on=>{
   prefs.hidden=!on;
   $('vPrefs').setAttribute('aria-expanded',String(on));
   if(on)clearTimeout(timer);
   else if(!typing&&!session&&!assistant.busy&&state!=='IDLE')dismiss(1600);
 };
 function adjust(){
   const busy=!!session;
   $('patient').disabled=busy||select.value==='local';
   select.disabled=!configured||busy;
   $('talk').disabled=busy||!configured;
   hold.disabled=!configured||select.value==='local'||(busy&&!session.manual);
   hold.textContent=session?.manual&&session?.ready?'松开识别':'按住说话';
   $('vCommit').hidden=state!=='LISTENING'||!!session?.manual||!session?.ready;
   $('vStart').hidden=busy||!typing&&!['ERROR','SUCCESS','CANCELLED'].includes(state);
   $('vText').hidden=typing;
   $('cancel').hidden=!busy;
   $('liveVoice').textContent=busy?'取消聆听':'语音 · V';
   form.hidden=!typing;
   bar.classList.toggle('write',typing);
   bar.querySelector('.vCaption').hidden=typing;
   document.body.classList.toggle('micLive',busy);
   $('vDismiss').title=busy?'取消聆听  Esc':state==='EXECUTING'?'停止动作  Esc':'关闭  Esc';
 }
 function show(next,h='',t='',progress){
   clearTimeout(timer);
   approve.hidden=true;
   state=bar.dataset.state=next;
   bar.dataset.phase=next==='SUCCESS'?'Completed':next[0]+next.slice(1).toLowerCase();
   bar.classList.remove('leaving');
   const visible=next!=='IDLE'||typing;
   bar.hidden=!visible;
   document.body.classList.toggle('inSpeech',visible);
   initiator.setAttribute('aria-expanded',String(visible));
   if(top.textContent!==h)top.textContent=h;
   if(t!==detail.textContent){
    detail.replaceChildren();
    for(const word of t.split(/(\d+(?:\.\d+)?%|[左右]边车窗|主驾车窗|驾驶位车窗|副驾车窗|一半|百分之[一二三四五六七八九十百]+)/)){
     const span=document.createElement('span');
     span.textContent=word;detail.append(span);
    }
   }
   const line=$('vProgress');
   line.hidden=progress==null;line.style.transform='scaleX('+(progress??0)+')';
   adjust();
 }
 function dismiss(ms){
   clearTimeout(timer);
   if(prefs.hidden&&!typing)timer=setTimeout(()=>{
     if(session||assistant.busy||!prefs.hidden||typing||state==='SPEAKING')return;
     bar.classList.add('leaving');
     timer=setTimeout(()=>show('IDLE'),175);
   },ms);
 }
 function cleanup(){
   const active=session;
   session=null;
   if(active){
     clearTimeout(active.timer);
     active.engine?.abort();
     audio.listen(false);
   }
   replayEl.pause();
   levels.fill(0);bands.forEach(b=>b.style.transform='scaleY(.07)');
   adjust();
 }
 function interrupt(inform=false){
   const wasBusy=!!session||assistant.busy||pending;
   revision++;
   pending=false;
   if(!blocked()){
     const p=assistant.context.pending;
     replies.cancel();
     if(inform&&p)assistant.reset();
     else assistant.cancel();
   }
   typing=false;
   if(document.activeElement===input)input.blur();
   input.value='';
   cleanup();prefsOpen(false);
   if(inform&&wasBusy){show('CANCELLED','已取消');dismiss(800);}
   else show('IDLE');
 }
 function error(message){
   cleanup();
   show('ERROR',message,interim);
   dismiss(4300);
 }
 function feedback(f){
   if(f.source==='demo'||f.source==='timeline')return;
   const receipt=revision;
   if(f.state==='UNDERSTANDING'){
     show(f.state,f.message,f.text);return;
   }
   if(f.state==='EXECUTING'){
     const suffix=f.actual==null?'':'  ·  '+Math.round(f.actual*100)+'%';
     show(f.state,f.object+' · '+f.message+suffix,f.text,f.progress);
     return;
   }
   const confirmStep=f.state==='ERROR'&&f.plan?.pending?.windowStep;
   const complete=()=>{
     if(receipt!==revision||session||blocked())return;
     show(f.state,f.message,confirmStep?'点确认，或按 V 说“确认”':f.text);
     if(confirmStep){approve.hidden=false;dismiss(11500);return;}
     if(f.state==='SUCCESS'&&!f.cue&&!audio.playingVoice&&!/发动机|怠速|挡/.test(f.message))
       audio.event('select','confirmed',.45);
     dismiss(f.state==='SUCCESS'?1450:f.state==='CANCELLED'?930:3800);
   };
   if(f.cue&&!session&&!confirmStep&&replies.play(f.cue,f.message,complete)){
     show('SPEAKING',f.message,f.text);return;
   }
   complete();
 }
 async function submit(raw,source='text'){
   if(blocked()||!raw.trim())return;
   interrupt();open();void audio.unlock();
   const id=revision;
   pending=true;
   show('UNDERSTANDING','正在理解',raw);
   // A fast action can reach EXECUTING before a MutationObserver sees
   // UNDERSTANDING. Mark receipt synchronously, only for actual ASR input.
   if(source==='microphone')bar.dispatchEvent(new CustomEvent('aurora-transcript',{detail:raw}));
   // Begin the action in the same task as the final transcript.
   if(id!==revision||blocked())return;
   pending=false;
   return assistant.executeText(raw,{source});
 }
 function write(initial=''){
   if(blocked())return;
   interrupt();open();
   typing=true;show('IDLE');input.value=initial;input.focus({preventScroll:true});input.select();
 }
 function level(v){
   // History of the actual input level, from oldest to newest.
   levels.shift();levels.push(Math.min(1,Math.max(0,v)));
   for(let i=0;i<levels.length;i++)bands[i].style.transform='scaleY('+(.065+.935*Math.sqrt(levels[i]))+')';
 }
 function deadline(active,ms,message){
   clearTimeout(active.timer);
   active.timer=setTimeout(()=>{if(session===active)error(message);},ms);
 }
 function stop(){
   if(!session)return;
   if(!session.ready){error('请等到“正在聆听”再说话');return;}
   session.engine.stop();
 }
 async function listen(manual=false){
   if(blocked()||session)return;
   const keepOptions=manual;
   if(!keepOptions)interrupt();
   else {assistant.cancel();replies.cancel();revision++;typing=false;pending=false;}
   open();interim='';void audio.unlock();
   if(!navigator.mediaDevices?.getUserMedia||!window.AudioWorkletNode)
    return error('请用桌面 Chrome 或 Edge，或改用文字');
   replay(replayEl,null);
   $('heard').textContent='';
   const active=session={manual};
   audio.listen(true);
   show('RECOGNIZING','准备本机识别');
   await ready;
   if(session!==active)return;
   if(select.value==='local'&&!window.Vosk)return error('浏览器语音模块未载入，请改用文字');
   const receive=(kind,value)=>{
     if(active!==session)return;
     if(kind==='preparing')show('RECOGNIZING','正在加载本机中文模型');
     else if(kind==='permission')show('RECOGNIZING','请允许使用麦克风');
     else if(kind==='ready'){
       active.ready=true;
       show('LISTENING','AURORA 正在聆听','试说「打开主驾车窗」');
       deadline(active,15000,'聆听超时，请再试一次');
     }else if(kind==='speechend'||kind==='retry'){
       active.ready=false;
       show('RECOGNIZING',kind==='retry'?'正在放慢语速复识':'正在本机识别',value||interim);
       deadline(active,15000,'本机识别超时，请切换引擎');
     }else if(kind==='capture')replay(replayEl,value.pcm);
     else if(kind==='level')level(value);
     else if(kind==='interim'){
       interim=value;
       if(state==='LISTENING')show('LISTENING','AURORA 正在聆听',value);
     }else if(kind==='readings'){
       active.comparison=true;
       $('heard').textContent=value.map(([name,read])=>name+'「'+(read||'—')+'」').join(' · ');
     }else if(kind==='comparison'){
       active.comparison=true;
       $('heard').textContent='SenseVoice「'+value[0]+'」 · Paraformer「'+value[1]+'」';
     }else if(kind==='final'){
       if(!active.comparison)$('heard').textContent='听到「'+value+'」';
       if(value?.trim())void submit(value,'microphone');
       else error(hints['no-speech']);
     }else if(kind==='error')error(hints[value]||'识别失败，请改用文字');
   };
   active.engine=localEngine(select.value,receive,manual,resolve);
   deadline(active,select.value==='local'?95000:23000,'准备超时，请重新选择引擎');
   try{await active.engine.start();}
   catch(e){if(active===session)error(hints[e.name]||hints[e.message]||'录音启动失败，请检查麦克风');}
 }
 const toggle=()=>session||assistant.busy?interrupt(true):listen();
 const ready=configure(select).finally(()=>{configured=true;adjust();});
 approve.onclick=()=>{if(!approve.hidden)void submit('确认','text');};
 $('vText').onclick=()=>write(state==='ERROR'?interim:'');
 $('vStart').onclick=$('talk').onclick=()=>listen();
 $('vCommit').onclick=$('stop').onclick=stop;
 $('vDismiss').onclick=$('cancel').onclick=()=>interrupt(true);
 $('vPrefs').onclick=()=>{prefsOpen(prefs.hidden);if(!prefs.hidden)replayEl.pause();};
 select.onchange=adjust;
 form.onsubmit=e=>{e.preventDefault();void submit(input.value);};
 hold.onpointerdown=e=>{
   if(e.button||session)return;
   e.preventDefault();hold.setPointerCapture(e.pointerId);void listen(true);
 };
 hold.onpointerup=()=>{if(session?.manual)stop();};
 hold.onpointercancel=()=>interrupt(true);
 hold.onkeydown=e=>{if(e.code==='Space'&&!e.repeat){e.preventDefault();void listen(true);}};
 hold.onkeyup=e=>{if(e.code==='Space'&&session?.manual)stop();};
 window.addEventListener('blur',()=>{if(session)interrupt(true);});
 window.addEventListener('pagehide',()=>{interrupt();replay(replayEl,null);});
 window.addEventListener('keydown',e=>{
   if(blocked()||e.ctrlKey||e.altKey||e.metaKey)return;
   const capture=()=>{e.preventDefault();e.stopImmediatePropagation();};
   if(!bar.hidden&&e.code==='Escape'&&!e.isComposing){capture();interrupt(true);return;}
   if(e.target===input||e.isComposing){e.stopImmediatePropagation();return;}
   if(e.target instanceof HTMLSelectElement||e.target instanceof HTMLTextAreaElement)return;
   if(e.code==='Slash'){capture();if(!e.repeat)write();}
   if(e.code==='KeyV'){capture();if(!e.repeat)toggle();}
 },true);
 initiator.oncontextmenu=e=>{e.preventDefault();write();prefsOpen(true);};
 return {interrupt,toggle,submit,write,feedback};
}
