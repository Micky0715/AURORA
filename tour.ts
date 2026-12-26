import {cockpitTake,quickTake} from './film-drive';
import {experience,sprint,rainFeature,cuts45,cuts150,type Chapter,type Event as Cue} from './score';
import {action,validate,type Action,type Vehicle,type Reply} from './vehicle';
import {lines} from './dialogue';
import {ease,type CameraDirector} from './cinema';
import type {Soundstage} from './sound';
import type {Assistant} from './assistant';
import type {testDrive} from './drive';

type Hooks={
 drive:ReturnType<typeof testDrive>,camera:CameraDirector,audio:Soundstage,vehicle:Vehicle,assistant:Assistant,
 save:()=>()=>void,reset:()=>void,refresh:()=>void,notice:(s:string)=>void,
 light:(level:number,scan:number,brand:boolean,day:number)=>void,hand:(ownsScreen:boolean)=>void,
 highlight:(name:string)=>void,voice:()=>void,manual:()=>void,
 suggest:(t:string)=>void
};
const $=(id:string)=>document.getElementById(id)!;
const btn=(id:string)=>$(id) as HTMLButtonElement;
const body=document.body;
const mm=(t:number)=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
const ramp=(t:number,from:number,to:number)=>ease((t-from)/(to-from));
const pulse=(t:number,a:number,b:number,c:number,d:number)=>ramp(t,a,b)*(1-ramp(t,c,d));
const counter=(i:number)=>String(i+1).padStart(2,'0');

function verify(c:Chapter,v:Vehicle,quick:boolean,d:Hooks['drive']){
 const s=v.data,p=v.positions;
 switch(c.id){
  case 'wake':return p.day===1;
  case 'design':return s.selected.paint===0;
  case 'interaction':return Object.values(p).every(n=>n===0);
  case 'assembly':return s.spread===0;
  case 'enter':return v.closed&&s.view==='inside';
  case 'ignition':return v.ready&&!s.revving;
  case 'drive':return s.active&&!s.external&&s.speed>0&&(quick?d.distance>10:p.windowL===p.windowR&&p.windowL>.5);
  case 'performance':return !p.windowL&&!p.windowR&&s.road.mode==='sport'&&s.road.transmission==='manual'&&s.gear===(quick?3:4);
  case 'night':return d.climate.time>=.99&&p.lights===1;
  case 'rain':return d.climate.rain>.6&&d.water.motor.cycles>0;
  case 'tunnel':return s.active&&!s.external&&s.speed===0&&d.distance>1552&&d.distance<1678&&d.stats().offset<-4;
  case 'turn':return s.active&&s.speed===0;
 }
 return false;
}
export function exhibition(h:Hooks){
 const {drive,vehicle:v,assistant,camera,audio}=h;
 let sheet=experience,quick=false,solo=false,clean=false,length=150,cuts=cuts150;
 let suspendedAt=0;
 const stage=$('tour'),cc=$('caption'),progress=$('tourProgress').firstElementChild as HTMLElement;
 const end=$('handoff'),options=$('cutList');
 const volume=$('tourVolume') as HTMLInputElement;
 const screenButton=btn('tourFullscreen');
 const playButton=btn('tourPlay'),glyph=playButton.querySelector('path')!;
 function screenState(){
  const enabled=!!document.fullscreenElement;
  screenButton.hidden=!document.fullscreenEnabled&&!enabled;
  screenButton.setAttribute('aria-pressed',String(enabled));
  screenButton.setAttribute('aria-label',enabled?'退出全屏':'进入全屏');
  screenButton.title=(enabled?'退出全屏':'进入全屏')+' (F)';
 }
 function screen(){
  if(document.fullscreenElement){full=false;void document.exitFullscreen().catch(screenState);}
  else if(document.fullscreenEnabled){
   full=true;void document.documentElement.requestFullscreen().catch(()=>{full=false;screenState();});
  }
 }
 volume.oninput=()=>{
  void v.execute(action('set_volume',{channel:'master',value:volume.valueAsNumber*.01}),{source:'ui'});
  if(audio.muted&&volume.valueAsNumber>0)audio.mute(false);
  controls();
 };
 screenButton.onclick=()=>{screen();controls();};
 let now=0,localTime=0,index=0,active=false,preparing=false,paused=false,loop=false,transferred=false;
 let rollback:(()=>void)|undefined,full=false,round=0,sequence=0,failReason='',held=false;
 let idle=0,captionStart=0,captionEnd=0,hideCaption=0,subtitleOnly=false,sceneLock=-1;
 let flow=new AbortController();
 let jobs:Map<string,'running'|'ok'>=new Map();
 let waits:{at:number,resolve:()=>void}[]=[];
 let trail:{time:number,id:string,note:string}[]=[];
 let played:string[]=[],chapterMarks:string[]=[],lastSuccess='';
 let savedAudio={mute:false,music:true};
 const ready=audio.ready;
 function log(id:string,note:string){
  trail.push({time:+now.toFixed(3),id,note});if(trail.length>160)trail.shift();
 }
 function closeOptions(){
   options.hidden=true;$('pickCut').setAttribute('aria-expanded','false');
 }
 function press(el:HTMLElement,value:boolean){el.setAttribute('aria-pressed',String(value));}
 function controls(){
   if(!active)return;
   body.classList.add('filmControls');idle=0;
   // focusin can run between pointerdown on the triangle and pointerup.
   // Replacing that path would detach the original hit target and lose click.
   const label=paused?'继续展示':'暂停展示';
   if(playButton.getAttribute('aria-label')!==label){
     playButton.setAttribute('aria-label',label);
     glyph.setAttribute('d',paused?'M6 4v16l14-8z':'M8 6v12M16 6v12');
     if(paused){glyph.removeAttribute('stroke-width');glyph.setAttribute('fill','currentColor');}
     else{glyph.removeAttribute('fill');glyph.setAttribute('stroke-width','4');}
   }
   const mute=$('tourMute'),muteLabel=audio.muted?'取消静音':'静音';
   press(mute,audio.muted);
   if(mute.textContent!==muteLabel)mute.textContent=muteLabel;
   press($('tourMusic'),audio.musicEnabled);press($('tourLoop'),loop);
   volume.value=String(Math.round(audio.settings.master*100));screenState();
 }
 function freeze(value:boolean){
   if(!active||paused===value||preparing)return;
   if(!value&&now===sheet[index].start&&now>0){sceneLock=-1;}
   paused=value;
   if(value)suspendedAt=performance.now();
   else assistant.shiftClock(performance.now()-suspendedAt);
   audio.pause(value);
   body.classList.toggle('filmPaused',value);
   log('pause',String(value));controls();
 }
 function clearJobs(keepCabin=false){
   flow.abort();for(const w of waits)w.resolve();
   jobs=new Map();waits=[];
   flow=new AbortController();
   assistant.cancel();v.cancel();
   audio.stopGuide();if(!keepCabin)audio.silenceEffects();audio.stage(1);
   camera.clear();drive.releasePilot();drive.detail();h.highlight('');
   cc.hidden=true;captionEnd=hideCaption=0;
 }
 function cleanStage(keepCabin=false){
   preparing=false;active=false;paused=false;sequence++;
   audio.pause(false);clearJobs(keepCabin);$('tourMusic').hidden=false;
   h.light(1,0,true,0);$('tour').hidden=true;
   body.classList.remove('touring','filmControls','filmPaused','cleanCapture');
   delete body.dataset.chapter;
   $('curtain').style.opacity='0';
   btn('startTour').disabled=false;btn('pickCut').disabled=false;
   document.querySelectorAll<HTMLElement>('main,header,footer').forEach(n=>n.inert=false);
   h.refresh();
 }
 function fullscreenExit(){
   if(full&&document.fullscreenElement)void document.exitFullscreen().catch(()=>{});
   full=false;
 }
 function leave(){
   if(!active&&!transferred)return;
   end.hidden=true;body.classList.remove('handoff');transferred=false;loop=false;
   cleanStage();
   if(drive.active)drive.toggle(false);
   rollback?.();rollback=undefined;assistant.reset();
   audio.mute(savedAudio.mute);audio.music(savedAudio.music);
   fullscreenExit();h.refresh();
 }
 function failure(id:string,message:string){
   if(!active)return;
   failReason=id+' · '+message;log(id,message);
   leave();h.notice('展示已中止 · '+message);
 }
 function waitFor(at:number){
   if(now>=at)return Promise.resolve();
   return new Promise<void>(resolve=>waits.push({at,resolve}));
 }
 function release(){
   for(let i=waits.length-1;i>=0;i--)if(waits[i].at<=now)waits.splice(i,1)[0].resolve();
 }
 function caption(id:string){
   const [role,text,seconds]=lines[id];
   const voice=!subtitleOnly&&audio.dialogue(id);
   if(!voice)subtitleOnly=true;
   $('castName').textContent=role==='driver'?'驾驶者':'AURORA';
   $('castLine').textContent=text;
   cc.dataset.speaker=role;cc.hidden=false;
   captionStart=now;captionEnd=now+(audio.duration(id)||seconds);
   hideCaption=now+Math.max(seconds+.21,1.34);
   played.push(id);log('speech',id+(voice?'':' · 字幕'));
 }
 function task(e:Cue){
   const signal=flow.signal,local=jobs;
   local.set(e.id,'running');
   log(e.id,'begin');
   async function perform():Promise<Reply>{
    if(e.voice){
      caption(e.voice);
      const [role,text]=lines[e.voice];
      if(role==='driver'){
        // Parse the exact scripted text at cue-in. Only release the operator
        // once the listener has heard the subject. All groups share one signal.
        return assistant.executeText(text,{source:'demo',signal,
          assemblyMs:quick?undefined:3690,beforeGroup:i=>waitFor(e.dispatch?.[i]??e.at)});
      }
      return {ok:true,message:text};
    }
    if(e.acts){
      const result=await Promise.all(e.acts.map(a=>v.execute(a,{source:'timeline',signal,snap:!!e.place,assemblyMs:quick?undefined:3260})));
      const failure=result.find(r=>!r.ok);
      if(failure)return failure;
      if(e.place&&!signal.aborted){
       if(!drive.active)return {ok:false,message:'试驾场景未激活'};
       drive.place(...e.place);
       return {ok:true,message:'道路剪接 '+e.place[0]+' m'};
      }
      return {ok:true,message:e.acts.map(a=>a.tool).join(' + ')};
    }
    if(e.fx==='chime')audio.sound('ignis',.73,0,1,'assistant');
    if(e.fx==='belt')audio.sound('buckle',.32,-.21);
    if(e.fx==='instrument')drive.checkInstruments();
    return {ok:true,message:e.id};
   }
   void perform().then(r=>{
    if(signal.aborted||!active||local!==jobs)return;
    if(!r.ok){failure(e.id,r.message);return;}
    local.set(e.id,'ok');lastSuccess=e.id;log(e.id,'done · '+r.message);
   }).catch(e=>{if(!signal.aborted)failure('工具',String(e));});
 }
 function chapter(i:number){
   index=i;localTime=0;held=false;
   const c=sheet[i];
   body.dataset.chapter=c.id;
   chapterMarks.push(c.id);
   $('tourCount').textContent=counter(i)+'  /  '+counter(sheet.length-1);
   $('tourTitle').textContent=c.title;
   $('tourSub').textContent=c.cn;
   $('tourMark').textContent=c.cn;
   log('chapter',c.id);
 }
 function cameraTrack(c:Chapter){
   const t=now;
   if(drive.active){
     if(quick)quickTake(drive,t);
     else cockpitTake(drive,solo?t+117:t);
     camera.clear();return;
   }
   for(let i=c.shots.length-1;i>=0;i--){
     const [start,from,to,d]=c.shots[i];
     if(t<start||drive.active&&camera.shots[from].zone!=='road')continue;
     const length=d??(c.shots[i+1]?.[0]??c.end)-start;
     camera.aim(from,to,(t-start)/Math.max(length,.01));
     return;
   }
   camera.clear();
 }
 function compose(){
   const t=now,c=sheet[index];
   cameraTrack(c);
   const wake=solo?t+117:t/(quick?.55:1);
   let fade=1-ramp(wake,.34,1.68);
   for(const [at,seconds] of cuts){
    const s=Math.abs(t-at)/seconds;
    if(s<1)fade=Math.max(fade,1-ease(s));
   }
   if(sceneLock>=0){fade=Math.max(fade,1-ramp(t,sceneLock,sceneLock+.26));if(t>sceneLock+.28)sceneLock=-1;}
   $('curtain').style.opacity=String(fade);
   const mark=$('filmBrand');
   mark.style.opacity=String(pulse(wake,.15,.72,1.46,2.53));
   mark.style.transform='translate(-50%,-50%) scale('+(1+.045*ramp(wake,0,2.65))+')';
   const start=now-c.start;
   const titles=$('tourHeading');
   const headline=quick?1.7:2.5;
   titles.style.opacity=String((c.id==='wake'||c.id==='turn'||c.id==='tunnel')?0:pulse(start,.12,.57,headline,headline+.47));
   titles.style.transform='translate3d(0,'+((1-ramp(start,0,.58))*10)+'px,0)';
   const p=quick?pulse(t,14,15.85,18.05,19.91):pulse(t,34.91,38.2,41.09,44.44);
   const black=quick?pulse(t,4.1,4.43,4.87,5.05):pulse(t,8.47,8.99,11.06,11.42);
   h.light((.21+.79*ramp(wake,1.36,5.45))*(1-.068*p+.118*black),pulse(wake,1.16,4.91,4.91,5.74),
     !solo&&(quick?t>2.78&&t<5.97||t>7.96&&t<9.42:t>4.39&&t<13.38||t>15.26&&t<21),
     wake<3.35?ramp(wake,1.36,3.12):0);
   const feature=!quick&&t>=38.73&&t<40.92;
   const introspection=c.id==='enter'||c.id==='ignition';
   const drivingGain=solo?0:quick?.62*(1-ramp(t,26.82,32.26)):.51*(1-ramp(t,78.3,87.36));
   audio.stage(c.id==='ignition'?.17:introspection?.49:c.id==='turn'?0:drive.active?drivingGain:c.id==='assembly'?.916:.775);
   const mode=subtitleOnly?'预设语音演示 · 字幕模式':'预设语音演示';
   if($('labelMode').textContent!==mode)$('labelMode').textContent=mode;
   $('labelMode').hidden=c.id==='tunnel'||c.id==='turn';
   $('tourProgress').hidden=c.id==='tunnel'&&!body.classList.contains('filmControls');
   const reveal=!clean&&now>length-(quick?2.35:2.85)&&v.data.speed===0;
   $('filmEnd').style.opacity=String(reveal?ramp(t,length-(quick?2.35:2.85),length-(quick?1.58:1.99)):0);
   $('filmEnd').style.transform='translateY('+(12*(1-ramp(t,length-2.5,length-1.85)))+'px)';
   const total=v.data.spread;
   const component=$('filmParts');
   const hide=c.id!=='assembly'||total<=0;
   if(component.hidden!==hide)component.hidden=hide;
   if(!hide){
    const percent=Math.round(total*100)+'%';
    if($('partPercent').textContent!==percent)$('partPercent').textContent=percent;
    $('partBand').style.transform='scaleX('+total+')';
    const part=feature?'动力总成':'机械结构';
    if($('partName').textContent!==part)$('partName').textContent=part;
   }
   if(t>hideCaption||reveal){if(!cc.hidden)cc.hidden=true;}
   else if(!cc.hidden)cc.style.opacity=String(ramp(t,captionStart,captionStart+.135)*ramp(hideCaption-t,0,.17));
   progress.style.transform='scaleX('+Math.min(1,t/length)+')';
   const time=mm(t)+' / '+mm(length);
   if($('tourTime').textContent!==time)$('tourTime').textContent=time;
 }
 function tick(ms:number){
   if(!active||preparing||paused)return;
   const delta=Math.min(.1,Math.max(0,ms*.001));
   if((idle+=delta)>2.15)body.classList.remove('filmControls');
   const c=sheet[index];
   localTime+=delta;
   now=now+delta>=c.end-.0000001?c.end:now+delta;
   release();
   for(const e of c.events){
    if(jobs.has(e.id)||e.at>now||e.after?.some(id=>jobs.get(id)!=='ok'))continue;
    if(e.voice&&captionEnd>now+.012)continue;
    task(e);
   }
   compose();
   if(localTime>c.limit){failure(c.id,'等待车辆响应超时，已恢复展厅');return;}
   if(now>=c.end){
    held=c.events.some(e=>jobs.get(e.id)!=='ok')||!verify(c,v,quick,drive);
    if(held)return;
    if(index+1<sheet.length)chapter(index+1);
    else if(loop){round++;void jump(0,false,true);}
    else {finish();return;}
   }
   if(!held&&audio.scorePosition>0){
    if(solo||now>(quick?32.65:87.72))audio.endScore();
    else if(Math.abs(audio.scorePosition-now)>.3)audio.score(quick?45:90,now);
   }
 }
 function finish(){
   log('handoff','stopped');
   body.classList.add('handoff');
   cleanStage(true);
   transferred=true;
   end.hidden=false;assistant.reset();
   if(v.positions.windowL>0)assistant.setContext({last:action('set_window',{side:'passenger',openRatio:v.positions.windowR})});
   if(v.road.rain>0)assistant.setContext({last:action('set_rain',{intensity:v.road.rain})});
   audio.stage(.28);
   h.refresh();
 }
 function hand(){
   if(!transferred)return;
   // Leave the captured SPORT theme intact, but let an unprompted W input
   // accelerate normally. The first explicit paddle returns to manual.
   if(v.data.speed===0&&v.road.transmission==='manual')
    void v.execute(action('set_transmission',{mode:'auto'}),{source:'timeline',snap:true});
   transferred=false;end.hidden=true;body.classList.remove('handoff');
   rollback=undefined;loop=false;
   audio.stage(1);h.hand(full);full=false;
 }
 async function seed(i:number,signal:AbortSignal){
   h.reset();
   const id=sheet[i].id;
   const parked=id==='ignition'||id==='drive';
   const road=['performance','night','rain','tunnel','turn'].includes(id);
   const sport=road&&id!=='performance';
   const night=['rain','tunnel','turn'].includes(id);
   const wet=night&&id!=='rain';
   const list:Action[]=[
    action('set_drive_mode',{mode:sport?'sport':'comfort'}),
    action('set_transmission',{mode:sport?'manual':'auto'}),
    action('set_time',{time:+night}),action('set_rain',{intensity:wet?.72:0}),
    action('set_wiper',{speed:'auto'}),action('set_headlights',{enabled:false})];
   if(id==='design'||id==='interaction'||parked||road)list.push(action('set_drl',{enabled:true}));
   if(id==='interaction'||road)list.push(action('set_tail',{enabled:true}));
   if(parked)list.push(action('enter_cockpit'));
   if(road||id==='drive')list.push(action('start_engine'));
   if(road)list.push(action('start_test_drive'));
   if(!quick&&id==='performance')list.push(action('set_window',{side:'both',openRatio:.7}));
   if(night)list.push(action('set_beam',{beam:'low'}));
   const r=await v.sequence(list,{source:'timeline',signal,snap:true});
   if(!signal.aborted&&r.ok&&road){
    switch(id){
     case 'performance':if(quick)drive.place(26,13.77,2);else drive.place(192.9,15.72,3);break;
     case 'night':drive.place(478,24.15,4);break;
     case 'rain':drive.place(745,19.16,4);break;
     case 'tunnel':if(!quick)drive.place(942,21.49,4,-1.53,.734);break;
     case 'turn':drive.place(1631.6,0,1,-5.84,.905);break;
    }
   }
   return r;
 }
 async function jump(i:number,first=false,repeat=false){
   if(!active||preparing&&!first)return;
   const wasPaused=paused;
   if(!first){
     audio.pause(false);clearJobs();
   }
   i=Math.max(0,Math.min(sheet.length-1,i));
   const signal=flow.signal;
   paused=false;preparing=true;
   $('curtain').style.opacity='1';
   try{
    if(drive.active)drive.toggle(false);
    assistant.reset();
    const init=await seed(i,signal);
    if(!active||signal.aborted)return;
    if(!init.ok){failure('初始化',init.message);return;}
    chapter(i);now=sheet[index].start;h.refresh();
    if(i===0){lastSuccess='';played=[];chapterMarks=[sheet[0].id];}
    sceneLock=first||clean||wasPaused?-1:now;
    audio.silenceEffects();
    if(solo&&drive.active&&(first||repeat)){
     // Fullscreen resizes the framebuffer. Rehearse the actual starting
     // camera, shadow, wet lens and mirrors behind the curtain while time,
     // powertrain and soundtrack are held at zero. Avoid skipping the
     // first metres of this continuous take on a cold GPU.
     cameraTrack(sheet[index]);
     for(let frames=0;frames<5;frames++){
      await new Promise<void>(done=>requestAnimationFrame(()=>done()));
      if(!active||signal.aborted)return;
      if(frames<4)h.refresh();
     }
    }
    if(!solo&&now<(quick?32.65:87.72))audio.score(quick?45:90,now);
    preparing=false;tick(0);
    if(wasPaused){
     // A paused seek shows the destination rather than a frozen cut to black.
     freeze(true);$('curtain').style.opacity=i===0&&!solo?'1':'0';
    }
    if(!first&&!repeat)controls();
   }catch(e){if(!signal.aborted)failure('章节切换',String(e));}
 }
 function check(){
   if(!camera.ready)throw Error('当前模型无法匹配镜头');
   const known=new Set<string>();
   for(const chapter of sheet){
    for(const [,from,to] of chapter.shots)if(!camera.shots[from]||!camera.shots[to])throw Error('缺少镜头');
    for(const cue of chapter.events){
     if(known.has(cue.id))throw Error('重复动作 '+cue.id);
     if(cue.after?.some(id=>!known.has(id)))throw Error('未知依赖 '+cue.id);
     known.add(cue.id);
     if(cue.voice){
       if(!lines[cue.voice])throw Error('缺少对白文本');
       if(!audio.duration(cue.voice))log('unavailable',cue.voice);
     }
     for(const act of cue.acts??[]){const wrong=validate(act);if(wrong)throw Error(wrong);}
    }
   }
 }
 async function start(short=false,run=false){
   if(active||preparing||drive.active&&!transferred||document.querySelector('dialog[open]'))return;
   closeOptions();failReason='';quick=short;solo=run;
   clean=solo&&($('cleanCapture') as HTMLInputElement).checked;
   length=solo?30:quick?45:150;cuts=solo?[]:quick?cuts45:cuts150;sheet=solo?rainFeature(clean):quick?sprint:experience;
   const session=++sequence;
   if(!transferred){
     savedAudio={mute:audio.muted,music:audio.musicEnabled};
     rollback=h.save();
   }
   if(!full&&document.fullscreenEnabled&&!document.fullscreenElement){
     full=true;
     void document.documentElement.requestFullscreen().catch(()=>full=false);
   }
   active=true;preparing=true;transferred=false;round++;trail=[];played=[];chapterMarks=[];
   now=0;lastSuccess='';index=0;subtitleOnly=false;
   screenState();volume.value=String(Math.round(audio.settings.master*100));
   stage.hidden=false;end.hidden=true;$('filmEnd').style.opacity='0';
   body.classList.remove('handoff','filmControls');
   body.classList.add('touring');body.classList.toggle('cleanCapture',clean);
   $('tourMusic').hidden=solo;
   document.querySelectorAll<HTMLElement>('main,header,footer').forEach(n=>n.inert=true);
   $('curtain').style.opacity='1';$('filmBrand').style.opacity='0';$('tourHeading').style.opacity='0';
   $('filmParts').hidden=true;cc.hidden=true;
   stage.focus({preventScroll:true});h.refresh();
   try{
     const [sound]=await Promise.all([audio.readyForFilm(flow.signal),ready]);
     if(session!==sequence||!active)return;
     subtitleOnly=!sound;
     check();clearJobs();idle=3;
     await jump(0,true);
   }catch(e){if(session===sequence)failure('准备',String(e));}
 }
 function cut(direction:number){
   if(index===sheet.length-1&&direction>0)return;
   void jump(Math.max(0,index+direction));
 }
 function toggleAudio(){
   audio.mute();controls();
 }
 $('startTour').onclick=()=>start(false);
 $('pickCut').onclick=()=>{
   options.hidden=!options.hidden;$('pickCut').setAttribute('aria-expanded',String(!options.hidden));
 };
 $('cutFull').onclick=()=>start(false);
 $('cutQuick').onclick=()=>start(true);
 $('cutRain').onclick=()=>start(false,true);
 document.addEventListener('pointerdown',e=>{if(!(e.target as Element).closest('#experienceButton'))closeOptions();});
 playButton.onclick=()=>freeze(!paused);
 $('tourNext').onclick=()=>cut(1);$('tourPrev').onclick=()=>cut(-1);
 $('tourExit').onclick=leave;$('tourMute').onclick=toggleAudio;
 $('tourLoop').onclick=()=>{loop=!loop;controls();};
 $('tourMusic').onclick=()=>{audio.music(!audio.musicEnabled);controls();};
 $('tourRestart').onclick=()=>{round++;void jump(0);};
 $('takeWheel').onclick=()=>{hand();h.manual();};
 $('takeVoice').onclick=()=>{hand();h.voice();};
 $('takeHome').onclick=leave;
 $('replayFilm').onclick=()=>start(quick,solo);
 end.querySelectorAll<HTMLButtonElement>('[data-suggest]').forEach(b=>b.onclick=()=>{
   hand();h.suggest(b.dataset.suggest!);
 });
 stage.addEventListener('pointermove',controls,{passive:true});
 stage.addEventListener('pointerdown',e=>{if(e.target===stage)controls();});
 stage.addEventListener('focusin',e=>{if(e.target!==stage)controls();});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&active)freeze(true);});
 document.addEventListener('fullscreenchange',()=>{
  if(!document.fullscreenElement)full=false;
  screenState();
 });
 window.addEventListener('keydown',e=>{
   if(e.ctrlKey||e.metaKey||e.altKey||e.isComposing)return;
   if(transferred){
     if(e.code==='Escape'){e.preventDefault();e.stopImmediatePropagation();leave();return;}
     if(['KeyW','ArrowUp','KeyV','Slash','KeyX','KeyH','KeyG','KeyS','KeyA','KeyD'].includes(e.code))hand();
     else if(e.code==='KeyT'){e.preventDefault();e.stopImmediatePropagation();void start(quick,solo);return;}
     else if(!['Enter','Tab','Space','KeyM'].includes(e.code))e.stopImmediatePropagation();
     return;
   }
   if(!active){
     if(e.target instanceof HTMLInputElement||e.target instanceof HTMLTextAreaElement)return;
     if(e.code==='Escape')closeOptions();
     if(e.code==='KeyT'&&!drive.active&&!e.repeat){e.preventDefault();e.stopImmediatePropagation();void start(e.shiftKey);}
     return;
   }
   e.stopImmediatePropagation();
   if(e.target===volume&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(e.code))return;
   if(e.code==='Tab'||e.code==='Enter'&&stage.contains(e.target as Node)&&e.target!==stage)return;
   e.preventDefault();
   if(e.repeat)return;
   const key=e.code;
   if(key==='Space')freeze(!paused);
   if(key==='KeyM')toggleAudio();
   if(key==='KeyF')screen();
   if(key==='ArrowLeft')cut(-1);
   if(key==='ArrowRight')cut(1);
   if(key==='Escape')leave();
   controls();
 },true);
 return {ready,get running(){return active;},get elapsed(){return now;},get paused(){return paused||preparing;},tick,
  stats:()=>({running:active,paused,preparing,held,transferred,quick,solo,clean,round,chapter:sheet[index].id,index,now,length,
    lastSuccess,events:[...jobs],played:[...played],visited:[...chapterMarks],error:failReason,subtitleOnly,loop,
    trail:trail.slice(-8)})};
}
