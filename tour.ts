import {cockpitTake,quickTake} from './film-drive';
import {experience,sprint,cuts38,cuts115,type Chapter,type Place,type Event as Cue} from './score';
import {action,validate,type Action,type Vehicle,type Reply} from './vehicle';
import {lines} from './dialogue';
import {stages} from './ride';
import {tunnel} from './road-layout';
import {ease,type CameraDirector} from './cinema';
import {screenText} from './titles';
import type {Soundstage} from './sound';
import type {Assistant} from './assistant';
import type {testDrive} from './drive';

type Hooks={
 drive:ReturnType<typeof testDrive>,camera:CameraDirector,audio:Soundstage,vehicle:Vehicle,assistant:Assistant,
 save:()=>()=>void,reset:()=>void,refresh:()=>void,notice:(s:string)=>void,
 light:(level:number,scan:number,brand:boolean,day:number)=>void,photo:(on:boolean)=>void,
 highlight:(name:string)=>void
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
 const seated=s.active&&!s.external&&!s.scenic&&s.speed>0&&v.ready;
 const closed=v.closed&&!p.windowL&&!p.windowR;
 switch(c.id){
  case 'wake':return p.day===1&&p.lights===1;
  case 'design':return s.selected.paint===0&&!p.lights;
  case 'hook':return seated&&d.climate.tunnel>.76&&s.gear===5;
  case 'browser':return !s.active&&closed&&s.selected.paint===0;
  case 'interaction':return quick?p.doorL*p.doorR*p.windowL*p.windowR===1:closed;
  case 'service':return closed;
  case 'finish':return s.selected.paint===0&&closed&&!body.classList.contains('plate');
  case 'assembly':return s.spread===0;
  case 'enter':return s.active&&v.ready&&v.closed;
  case 'drive':return seated&&s.gear===(quick?5:3);
  case 'performance':return seated&&s.road.mode==='performance'&&s.road.transmission==='manual'&&s.gear===4;
  case 'storm':return seated&&d.climate.time>.98&&p.lights===1&&d.climate.rainIntensity>.64&&d.water.motor.cycles>0;
  case 'tunnel':return seated&&s.road.mode==='performance'&&s.gear===(quick?5:6)&&d.distance>tunnel.end;
  case 'return':return !s.active&&closed&&p.lights===1;
  case 'loop':return seated&&s.gear===4&&d.distance<tunnel.start;
 }
 return false;
}
// Snapshot only for explicit seeks. Real-time cuts in the long drive never
// re-place the car. Stations are checked against the 60 Hz physics in route.mjs.
const chapters:Record<string,Place>={
 drive:[184,0,1],performance:[492.2,25.98,3],storm:[774.74,25.29,4],
 tunnel:[1021.23,37.13,5,-1.53,.806],return:[1541.4,48.46,6,-1.53,.948]
};
const social:Record<string,Place>={
 hook:[stages.teaser,38,4,-1.53,.93],drive:[682.57,28.02,4],
 storm:[824.25,40.56,5],tunnel:[972.84,36.05,5,-1.53,.834],loop:[1531.22,47.67,5,-1.53,.971]
};
type Format='auto'|'landscape'|'portrait';
export function exhibition(h:Hooks){
 const {drive,vehicle:v,assistant,camera,audio}=h;
 const query=new URLSearchParams(location.search);
 const recording=query.get('record')==='1',debug=recording||query.get('director')==='1';
 const clean=debug&&query.get('clean')==='1';
 let captions=!clean&&query.get('cc')!=='0',single=false;
 let format:Format=query.get('frame')==='9x16'?'portrait':query.get('frame')==='16x9'?'landscape':'auto';
 let sheet=experience,quick=false,length=115,cuts=cuts115;
 const titles=screenText(audio);
 let suspendedAt=0;
 const stage=$('tour'),progress=$('tourProgress').firstElementChild as HTMLElement;
 const options=$('cutList');
 const cutName=()=>quick?'social-showcase':'cinematic-showcase';
 const portrait=()=>camera.camera.aspect<.96;
 function reframe(){
   if(!active)return;
   body.dataset.frame=format;
   h.refresh();
   $('tourAspect').textContent=portrait()?'横屏':'竖屏';
 }
 function flip(){
   format=portrait()?'landscape':'portrait';
   reframe();compose();controls();
 }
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
 let now=0,localTime=0,index=0,active=false,preparing=false,paused=false,loop=false;
 let rollback:(()=>void)|undefined,full=false,round=0,sequence=0,failReason='',held=false;
 let idle=0,captionEnd=0,subtitleOnly=false,sceneLock=-1,remainder=0;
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
   options.hidden=true;for(const k of ['pickCut','startTour'])$(k).setAttribute('aria-expanded','false');
 }
 function press(el:HTMLElement,value:boolean){el.setAttribute('aria-pressed',String(value));}
 function controls(){
   if(!active||recording)return;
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
   press($('tourMusic'),audio.musicEnabled);press($('tourCC'),captions);press($('tourLoop'),loop);
   volume.value=String(Math.round(audio.settings.master*100));screenState();
 }
 function freeze(value:boolean){
   if(!active||paused===value||preparing)return;
   if(!value&&now===sheet[index].start)sceneLock=-1;
   paused=value;
   if(value)suspendedAt=performance.now();
   else assistant.shiftClock(performance.now()-suspendedAt);
   audio.pause(value);
   body.classList.toggle('filmPaused',value);
   log('pause',String(value));controls();
 }

 function clearJobs(){
   flow.abort();for(const w of waits)w.resolve();
   jobs=new Map();waits=[];remainder=0;flow=new AbortController();
   assistant.cancel();v.cancel();audio.stopGuide();audio.silenceEffects();audio.stage(1);
   camera.clear();drive.releasePilot();drive.detail();h.highlight('');h.photo(false);
   titles.clear();captionEnd=0;
 }
 function leave(){
   if(!active)return;
   preparing=false;active=false;paused=false;sequence++;loop=false;
   clearJobs();audio.pause(false);
   if(drive.active)drive.toggle(false);
   h.light(1,0,true,0);stage.hidden=true;
   body.classList.remove('touring','filmControls','filmPaused','cleanCapture','recording');
   delete body.dataset.chapter;delete body.dataset.reel;delete body.dataset.frame;
   $('curtain').style.opacity='0';
   document.querySelectorAll<HTMLElement>('main,header,footer').forEach(n=>n.inert=false);
   rollback?.();rollback=undefined;assistant.reset();
   audio.mute(savedAudio.mute);audio.music(savedAudio.music);
   if(full&&document.fullscreenElement)void document.exitFullscreen().catch(()=>{});
   full=false;h.refresh();
   if(!recording)btn('startTour').focus({preventScroll:true});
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
   const voice=!clean&&!subtitleOnly&&audio.dialogue(id);
   if(!voice&&!clean)subtitleOnly=true;
   captionEnd=now+(audio.duration(id)||seconds);
   titles.speech(id,role,text,now,captionEnd,subtitleOnly);
   played.push(id);log('speech',id+(clean?' · 仅动作':voice?'':' · 字幕'));
 }
 function task(e:Cue){
   const signal=flow.signal,local=jobs;
   local.set(e.id,'running');log(e.id,'begin');
   async function perform():Promise<Reply>{
    const timing={assemblyMs:e.assemblyMs,motionScale:e.motionScale,pairDelay:e.pairDelay,snap:e.snap};
    if(e.voice){
      caption(e.voice);
      const [role,text]=lines[e.voice];
      if(role==='driver')return assistant.executeText(text,{source:'demo',signal,...timing,
        beforeGroup:i=>waitFor(e.dispatch?.[i]??e.at)});
      return {ok:true,message:text};
    }
    if(e.acts){
      const result=await Promise.all(e.acts.map(a=>v.execute(a,{source:'timeline',signal,...timing})));
      const failure=result.find(r=>!r.ok);
      if(failure)return failure;
      if(e.id==='obsidian'||e.id==='rosso')audio.sound('tick',.46,.08,e.id==='rosso'?1.19:1);
      return {ok:true,message:e.acts.map(a=>a.tool).join(' + ')};
    }
    switch(e.fx){
     case 'chime':audio.sound('ignis',.48,0,.95);break;
     case 'arrival':audio.sound('unlock',.27,0,.9);break;
     case 'belt':audio.sound('buckle',.36,-.21);break;
     case 'instrument':drive.checkInstruments();break;
     case 'photo':h.photo(true);break;
     case 'shutter':audio.sound('tick',.55,0,.85);audio.sound('tock',.21,0,1.24,'ambient','curtain',0,.065);break;
     case 'release':h.photo(false);break;
     case 'catch':audio.sound('tock',.29,-.26,.84);break;
     case 'lock':audio.sound('latch',.54,0,.86);break;
     case 'bridgeCut':drive.splice(stages.matchCut);break;
     case 'gallery':{
       // Film cut to the existing studio. Never issue a request to open
       // something on the moving car or carry the storm into the next drive.
       drive.releasePilot();drive.toggle(false);h.reset();assistant.reset();
       return v.sequence(settings(),{source:'timeline',signal,snap:true});
     }
     case 'restart':{
       const result=await v.sequence(settings(true,true),{source:'timeline',signal,snap:true});
       if(result.ok&&!signal.aborted)drive.place(...social.hook);
       return result;
     }
    }
    return {ok:true,message:e.id};
   }
   void perform().then(r=>{
    if(signal.aborted||!active||local!==jobs)return;
    if(!r.ok){failure(e.id,r.message);return;}
    if(e.place){
     if(!drive.active){failure(e.id,'试驾场景未激活');return;}
     drive.place(...e.place);
    }
    if(e.voice==='silver3'||e.voice==='fancy'||e.voice==='red3')audio.sound('tick',.42,-.06,1.09);
    local.set(e.id,'ok');lastSuccess=e.id;log(e.id,'done · '+r.message);
   }).catch(err=>{if(!signal.aborted)failure(e.id,String(err));});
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
     if(quick)quickTake(drive,t,portrait());
     else cockpitTake(drive,t,portrait());
     camera.clear();return;
   }
   for(let i=c.shots.length-1;i>=0;i--){
     const [start,from,to,d]=c.shots[i];
     if(t<start)continue;
     const length=d??(c.shots[i+1]?.[0]??c.end)-start;
     camera.aim(from,to,(t-start)/Math.max(length,.01));
     return;
   }
   camera.clear();
 }
 function compose(){
   const t=now,c=sheet[index];
   cameraTrack(c);
   let fade=0;
   for(const [at,seconds] of cuts){
    const s=Math.abs(t-at)/seconds;
    if(s<1)fade=Math.max(fade,1-ease(s));
   }
   if(sceneLock>=0){fade=Math.max(fade,1-ramp(t,sceneLock,sceneLock+.21));if(t>sceneLock+.22)sceneLock=-1;}
   $('curtain').style.opacity=String(fade);
   const dark=quick?pulse(t,10.85,11.15,11.68,11.97):0;
   const silver=quick?pulse(t,10.05,10.32,10.91,11.07):pulse(t,36.32,36.72,40.24,40.53);
   const level=quick?1:t<5?.131+.869*ramp(t,.48,4.13):t<109.4?1:.76+.22*ramp(t,109.4,110.9);
   h.light(level*(1-.083*silver+.112*dark),quick?0:pulse(t,.64,3.68,3.68,4.56),
    quick?t>=2.8&&t<6.18||t>=9.85&&t<12.94:t>=12.13&&t<14.44||t>=34&&t<40.64,
    !quick&&t<2.52?pulse(t,.33,.89,1.41,2.52):0);
   const gain=quick?pulse(t,2.77,3.1,19.02,20.41)*.676+pulse(t,20.5,21.1,25,29)*.275:
    (.76-.45*ramp(t,54.67,59.96))*(1-ramp(t,78.2,87.5))*(1-.62*pulse(t,60.3,61.69,64.64,67.16));
   // Keep the rain and motor together through the last exterior sound
   // perspective. Let the final piano chord land on the showroom reveal.
   const outro=quick?0:pulse(t,107.13,109.53,113.48,114.96);
   const road=quick?1:1-pulse(t,107.01,109.15,109.56,110.49);
   audio.stage(gain+.86*outro,road);
   titles.frame(t,c.id,v.data.spread,quick,captions,clean);
   progress.style.transform='scaleX('+Math.min(1,t/length)+')';
   const time=mm(t)+' / '+mm(length);
   if($('tourTime').textContent!==time)$('tourTime').textContent=time;
 }
 function scoreTime(){
   if(clean)return -1;
   if(!quick&&now>=107&&now<114.8)return now-24.89;
   return now<(quick?29.08:87.62)?now:-1;
 }
 function music(){
   const offset=scoreTime();
   if(offset<0){if(audio.scorePosition>0)audio.endScore();return;}
   audio.score(quick?45:90,offset);
 }
 function tick(ms:number){
   if(!active||preparing||paused)return;
   const delta=Math.min(.1,Math.max(0,ms*.001))+remainder;remainder=0;
   if((idle+=delta)>2.15&&!paused)body.classList.remove('filmControls');
   const c=sheet[index];
   localTime+=delta;
   const next=now+delta;
   now=next>=c.end-1e-7?c.end:next;
   release();
   for(const e of c.events){
    if(jobs.has(e.id)||e.at>now+1e-7||e.after?.some(id=>jobs.get(id)!=='ok'))continue;
    if(e.voice&&captionEnd>now+.012)continue;
    task(e);
   }
   compose();
   if(localTime>c.limit){failure(c.id,'等待车辆响应超时，已恢复展厅');return;}
   if(now===c.end){
    held=c.events.some(e=>jobs.get(e.id)!=='ok')||!verify(c,v,quick,drive);
    if(held)return;
    const carry=Math.max(0,next-c.end);
    if(!single&&index+1<sheet.length){
     chapter(index+1);
     remainder=carry;
     // The first frame of a new cut uses its own composition, even when
     // its first camera and cues are on the exact frame boundary.
     tick(0);return;
    }
    if(loop){
     round++;
     if(quick&&!single){
      // The last half second is the real approach, including wiper phase.
      // Continue the same simulation. No black frame or double ignition.
      jobs.clear();played=[];chapterMarks=[];now=0;captionEnd=0;lastSuccess='';
      assistant.reset();chapter(0);music();remainder=carry;tick(0);
     }else void jump(single?index:0,false,true);
     return;
    }
    log('end','complete');leave();return;
   }
   const musicAt=scoreTime();
   if(audio.scorePosition>0&&musicAt>=0)audio.followScore(musicAt);
   if(audio.scorePosition>0&&(musicAt<0||Math.abs(audio.scorePosition-musicAt)>.38)||
      !quick&&!clean&&musicAt>=0&&now>=107&&!audio.scorePosition&&!jobs.has('coda')){
     if(!quick&&now>=107)jobs.set('coda','ok');
     music();
   }
 }
 function settings(wet=false,fast=false):Action[]{
   return [
    action('set_drive_mode',{mode:fast?'performance':'comfort'}),action('set_transmission',{mode:'manual'}),
    action('set_time',{time:+wet}),action('set_rain',{intensity:wet?(quick?.91:.86):0}),
    action('set_wiper',{speed:wet&&fast&&quick?'high':'auto'}),action('set_headlights',{enabled:wet})];
 }
 async function seed(i:number,signal:AbortSignal){
   h.reset();
   const id=sheet[i].id;
   const place=(quick?social:chapters)[id];
   const wet=['hook','tunnel','return','loop'].includes(id);
   const fast=id==='hook'||id==='loop'||!quick&&(wet||id==='storm');
   const list=settings(wet,fast);
   if(id!=='wake')list.push(action('set_drl',{enabled:true}));
   if(id==='design')list.push(action('set_headlights',{enabled:true}));
   if(id==='finish'&&quick)list.push(action('set_door',{side:'both',open:true}),action('set_window',{side:'both',openRatio:1}));
   if(place)list.push(action('enter_cockpit'),action('start_engine'),action('start_test_drive'));
   const result=await v.sequence(list,{source:'timeline',signal,snap:true});
   if(result.ok&&place&&!signal.aborted){
    drive.place(...place);
    if(id==='hook'){
      // Prime the same 500 ms driven after the closing title. Fixed physics
      // steps align the blades, acoustic space and seat at a cold start.
      for(let n=1;n<=30;n++){quickTake(drive,37.5+n/60,portrait());drive.update(1/60,0,1,0);}
    }
   }
   return result;
 }
 async function jump(i:number,first=false,repeat=false){
   if(!active||preparing&&!first)return;
   const wasPaused=paused;
   // While seeking from pause the Web Audio clock must stay stopped.
   // A resume/suspend pair in one task races the audio renderer in Chromium.
   if(!first)clearJobs();
   i=Math.max(0,Math.min(sheet.length-1,Math.floor(i)));
   const signal=flow.signal;
   paused=false;preparing=true;
   $('curtain').style.opacity='1';
   try{
    if(drive.active)drive.toggle(false);
    assistant.reset();const init=await seed(i,signal);
    if(!active||signal.aborted)return;
    if(!init.ok){failure('初始化',init.message);return;}
    now=sheet[i].start;
    lastSuccess='';played=[];chapterMarks=[];
    chapter(i);h.refresh();
    sceneLock=first||recording||wasPaused||repeat?-1:now;
    audio.silenceEffects();
    if(drive.active&&(first||repeat)){
     cameraTrack(sheet[index]);
     for(let frames=0;frames<4;frames++){
      await new Promise<void>(done=>requestAnimationFrame(()=>done()));
      if(!active||signal.aborted)return;
      if(frames<3)h.refresh();
     }
    }
    audio.silenceEffects();music();preparing=false;tick(0);
    if(wasPaused){freeze(true);$('curtain').style.opacity='0';}
    if(!first&&!repeat)controls();
   }catch(e){if(!signal.aborted)failure('章节切换',String(e));}
 }
 function check(){
   if(!camera.ready)throw Error('当前模型无法匹配镜头');
   const known=new Set<string>();
   for(const chapter of sheet){
    for(const [,from,to] of chapter.shots)if(!camera.shots[from]||!camera.shots[to])throw Error('缺少镜头');
    for(const cue of chapter.events){
     if(cue.at<chapter.start||cue.at>=chapter.end)throw Error('动作越界 '+cue.id);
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

 async function start(short=false,anchor='',only=false){
   if(active||preparing||drive.active||document.querySelector('dialog[open]')||btn('startTour').disabled)return;
   closeOptions();failReason='';quick=short;single=only;
   sheet=quick?sprint:experience;cuts=quick?cuts38:cuts115;length=sheet.at(-1)!.end;
   const entry=anchor?sheet.findIndex(c=>c.id===anchor):0;
   if(entry<0){h.notice('无此镜头');return;}
   const session=++sequence;
   savedAudio={mute:audio.muted,music:audio.musicEnabled};rollback=h.save();
   if(!quick&&!debug&&!full&&document.fullscreenEnabled&&!document.fullscreenElement){
     full=true;
     void document.documentElement.requestFullscreen().catch(()=>full=false);
   }
   active=true;preparing=true;round++;trail=[];played=[];chapterMarks=[];
   now=0;lastSuccess='';index=0;subtitleOnly=false;idle=3;
   screenState();volume.value=String(Math.round(audio.settings.master*100));
   stage.hidden=false;titles.clear();
   body.classList.remove('filmControls');
   body.classList.add('touring');body.classList.toggle('cleanCapture',clean);
   body.classList.toggle('recording',recording);
   body.dataset.reel=quick?'social':'cinematic';
   document.querySelectorAll<HTMLElement>('main,header,footer').forEach(n=>n.inert=true);
   $('curtain').style.opacity='1';
   stage.focus({preventScroll:true});reframe();
   try{
     const [sound]=await Promise.all([audio.readyForFilm(flow.signal),ready]);
     if(session!==sequence||!active)return;
     subtitleOnly=!sound;
     if(clean||query.get('music')==='0')audio.music(false);
     check();clearJobs();idle=3;
     await jump(entry,true);
   }catch(e){if(session===sequence)failure('准备',String(e));}
 }
 function cut(direction:number){
   if(index===sheet.length-1&&direction>0)return;
   void jump(Math.max(0,index+direction));
 }
 function toggleAudio(){audio.mute();controls();}
 function toggleCaption(){captions=!captions;compose();controls();}
 $('startTour').onclick=$('pickCut').onclick=()=>{
   options.hidden=!options.hidden;
   for(const id of ['pickCut','startTour'])$(id).setAttribute('aria-expanded',String(!options.hidden));
 };
 const launch=(quick:boolean)=>start(quick,debug?query.get('shot')??'':'',debug&&query.get('single')==='1');
 $('cutFull').onclick=()=>launch(false);
 $('cutQuick').onclick=()=>launch(true);
 $('tourCC').onclick=toggleCaption;
 $('tourAspect').onclick=flip;
 document.addEventListener('pointerdown',e=>{if(!(e.target as Element).closest('#experienceButton'))closeOptions();});
 playButton.onclick=()=>freeze(!paused);
 $('tourNext').onclick=()=>cut(1);$('tourPrev').onclick=()=>cut(-1);
 $('tourExit').onclick=leave;$('tourMute').onclick=toggleAudio;
 $('tourLoop').onclick=()=>{loop=!loop;controls();};
 $('tourMusic').onclick=()=>{audio.music(!audio.musicEnabled);controls();};
 $('tourRestart').onclick=()=>{round++;void jump(single?index:0);};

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

   if(!active){
     if(e.target instanceof HTMLInputElement||e.target instanceof HTMLTextAreaElement)return;
     if(e.code==='Escape')closeOptions();
     if(e.code==='KeyT'&&!drive.active&&!e.repeat){e.preventDefault();e.stopImmediatePropagation();void launch(e.shiftKey);}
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
   if(key==='KeyC')toggleCaption();
   if(key==='KeyO')flip();
   if(key==='KeyR')void jump(single?index:0);
   if(key==='KeyL'){loop=!loop;controls();}
   if(key==='KeyF')screen();
   if(key==='ArrowLeft')cut(-1);
   if(key==='ArrowRight')cut(1);
   if(key==='Escape')leave();
   controls();
 },true);

 const stats=()=>({running:active,paused,preparing,held,quick,single,clean,recording,round,chapter:sheet[index].id,index,now,length,
    reel:cutName(),portrait:portrait(),format,captions,
    lastSuccess,events:[...jobs],played:[...played],visited:[...chapterMarks],error:failReason,subtitleOnly,loop,
    trail:trail.slice(-8)});
 if(debug)Object.defineProperty(window,'auroraDirector',{value:Object.freeze({
   offline:recording?(seconds:number)=>audio.offline(seconds):undefined,
   start,stop:leave,pause:freeze,replay:()=>jump(single?index:0),
   seek:(id:string)=>{const i=sheet.findIndex(c=>c.id===id);if(i>=0)return jump(i);},
   captions:(on:boolean)=>{if(on!==captions)toggleCaption();},
   music:(on:boolean)=>{if(!clean)audio.music(on);},
   frame:(value:Format)=>{format=value;reframe();},
   stats,events:()=>trail.slice(),cuts:()=>sheet.map(({id,start,end})=>({id,start,end}))
 })});
 return {ready,get running(){return active;},get elapsed(){return now;},get paused(){return paused||preparing;},tick,stats};
}
