import {experience,sprint,cuts45,cuts90,type Chapter,type Event as Cue} from './score';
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
const icon=(play:boolean)=>play?'<path d="M6 4v16l14-8z" fill="currentColor"/>':'<path d="M8 6v12M16 6v12" stroke-width="4"/>';
const counter=(i:number)=>String(i+1).padStart(2,'0');

function verify(c:Chapter,v:Vehicle,quick:boolean){
 const s=v.data,p=v.positions;
 switch(c.id){
  case 'wake':return p.day===1;
  case 'design':return s.selected.paint===0;
  case 'interaction':return Object.values(p).every(n=>n===0);
  case 'assembly':return s.spread===0;
  case 'enter':return v.closed&&s.view==='inside';
  case 'ignition':return v.ready&&!s.revving;
  case 'drive':return s.active&&!s.external&&s.speed>0&&(!quick||p.windowL===.5);
  case 'intelligence':return p.windowL===p.windowR&&p.windowL>.5;
  case 'turn':return s.active&&s.speed===0;
 }
 return false;
}
export function exhibition(h:Hooks){
 const {drive,vehicle:v,assistant,camera,audio}=h;
 let sheet=experience,quick=false,length=90,cuts=cuts90;
 const stage=$('tour'),cc=$('caption'),progress=$('tourProgress').firstElementChild as HTMLElement;
 const end=$('handoff'),options=$('cutList');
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
   $('tourPlay').setAttribute('aria-label',paused?'继续展示':'暂停展示');
   $('tourPlay').querySelector('svg')!.innerHTML=icon(paused);
   press($('tourMute'),audio.muted);$('tourMute').textContent=audio.muted?'取消静音':'静音';
   press($('tourMusic'),audio.musicEnabled);press($('tourLoop'),loop);
 }
 function freeze(value:boolean){
   if(!active||paused===value||preparing)return;
   paused=value;
   audio.pause(value);
   body.classList.toggle('filmPaused',value);
   log('pause',String(value));controls();
 }
 function clearJobs(){
   flow.abort();for(const w of waits)w.resolve();
   jobs=new Map();waits=[];
   flow=new AbortController();
   assistant.cancel();v.cancel();
   audio.stopGuide();audio.silenceEffects();audio.stage(1);
   camera.clear();drive.releasePilot();h.highlight('');
   cc.hidden=true;captionEnd=hideCaption=0;
 }
 function cleanStage(){
   preparing=false;active=false;paused=false;sequence++;
   audio.pause(false);clearJobs();
   h.light(1,0,true,0);$('tour').hidden=true;
   body.classList.remove('touring','filmControls','filmPaused');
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
          beforeGroup:i=>waitFor(e.dispatch?.[i]??e.at)});
      }
      return {ok:true,message:text};
    }
    if(e.acts){
      const result=await Promise.all(e.acts.map(a=>v.execute(a,{source:'timeline',signal})));
      return result.find(r=>!r.ok)??{ok:true,message:e.acts.map(a=>a.tool).join(' + ')};
    }
    if(e.fx==='chime')audio.sound('unlock',.7,0,.79,'assistant');
    if(e.fx==='belt')audio.sound('buckle',.44,-.21);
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
     let x=0,gas=0,brake=0;
     if(quick){
       gas=.98*pulse(t,34.25,34.78,37.63,38.91);
       brake=.128*ramp(t,38.65,40.26);
       x=.50*pulse(t,37.42,39.05,40.22,41.86)-.18*ramp(t,42.11,43.34);
     }else{
       gas=.92*pulse(t,66.2,67.32,72.46,75.41);
       brake=.069*ramp(t,74.7,79.82);
       x=.54*pulse(t,75.35,77.58,81.27,82.88)-.43*pulse(t,81.88,83.36,84.21,85.94)-.18*ramp(t,86.12,87.68);
     }
     drive.pilot(gas,brake,0,x);
     const instrument=quick?0:pulse(t,68.1,69.9,71.2,73.65);
     drive.detail(13*instrument,-.101*instrument);camera.clear();return;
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
   const wake=t/(quick?.55:1);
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
   titles.style.opacity=String((c.id==='wake'||c.id==='turn')?0:pulse(start,.12,.57,headline,headline+.47));
   titles.style.transform='translate3d(0,'+((1-ramp(start,0,.58))*10)+'px,0)';
   const p=quick?pulse(t,16.26,18.1,20.61,22.72):pulse(t,33.74,35.4,40.72,43.13);
   const black=quick?pulse(t,4.1,4.43,4.87,5.05):pulse(t,8.86,9.37,11.41,11.67);
   h.light((.21+.79*ramp(wake,1.36,5.45))*(1-.26*p+.118*black),pulse(wake,1.16,4.91,4.91,5.74),
     quick?t>2.78&&t<6||t>7.68&&t<10.76:t>4.39&&t<13.38||t>15.26&&t<21,
     wake<3.35?ramp(wake,1.36,3.12):0);
   const feature=quick?t>18.65&&t<20.21:t>36.85&&t<39.74;
   h.highlight(feature?'engine':'');
   const introspection=c.id==='enter'||c.id==='ignition';
   audio.stage(c.id==='ignition'?.22:introspection?.54:c.id==='turn'?.28:drive.active?.77:c.id==='assembly'?.97:.84);
   const mode=subtitleOnly?'预设语音演示 · 字幕模式':'预设语音演示';
   if($('labelMode').textContent!==mode)$('labelMode').textContent=mode;
   const reveal=now>length-(quick?2.35:2.85)&&v.data.speed===0;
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
    const part=feature?'动力舱盖':'机械结构';
    if($('partName').textContent!==part)$('partName').textContent=part;
   }
   if(t>hideCaption){if(!cc.hidden)cc.hidden=true;}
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
    held=c.events.some(e=>jobs.get(e.id)!=='ok')||!verify(c,v,quick);
    if(held)return;
    if(index+1<sheet.length)chapter(index+1);
    else if(loop){round++;void jump(0);}
    else {finish();return;}
   }
   if(!held&&audio.scorePosition>0&&Math.abs(audio.scorePosition-now)>.3)audio.score(length,now);
 }
 function finish(){
   log('handoff','stopped');
   body.classList.add('handoff');
   cleanStage();
   transferred=true;
   end.hidden=false;assistant.reset();
   if(v.positions.windowL>0)assistant.setContext({last:action('set_window',{side:quick?'driver':'passenger',openRatio:v.positions[quick?'windowL':'windowR']})});
   audio.stage(.28);
   h.refresh();
 }
 function hand(){
   if(!transferred)return;
   transferred=false;end.hidden=true;body.classList.remove('handoff');
   rollback=undefined;loop=false;
   audio.stage(1);h.hand(full);full=false;
 }
 async function seed(i:number,signal:AbortSignal){
   h.reset();
   const id=sheet[i].id;
   const parked=id==='ignition'||id==='drive',road=id==='intelligence'||id==='turn';
   const list:Action[]=[];
   if(['design','interaction','ignition','drive','intelligence','turn'].includes(id))list.push(action('set_drl',{enabled:true}));
   if(['interaction','intelligence','turn'].includes(id))list.push(action('set_tail',{enabled:true}));
   if(parked)list.push(action('enter_cockpit'));
   if(road||id==='drive')list.push(action('start_engine'));
   if(road)list.push(action('start_test_drive'));
   if(id==='turn')list.push(action('set_window',{side:quick?'driver':'both',openRatio:quick?.5:.7}));
   const r=await v.sequence(list,{source:'timeline',signal,snap:true});
   if(!signal.aborted&&r.ok&&road)drive.place(id==='intelligence'?159:quick?101:407,id==='intelligence'?33:12);
   return r;
 }
 async function jump(i:number,first=false){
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
    if(i===0){played=[];chapterMarks=[sheet[0].id];}
    sceneLock=first?-1:now;
    audio.silenceEffects();
    audio.score(length,now);
    preparing=false;tick(0);
    if(wasPaused)freeze(true);
    if(!first)controls();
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
 async function start(short=false){
   if(active||preparing||drive.active&&!transferred||document.querySelector('dialog[open]'))return;
   closeOptions();failReason='';quick=short;length=quick?45:90;cuts=quick?cuts45:cuts90;sheet=quick?sprint:experience;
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
   stage.hidden=false;end.hidden=true;$('filmEnd').style.opacity='0';
   body.classList.remove('handoff','filmControls');
   body.classList.add('touring');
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
 document.addEventListener('pointerdown',e=>{if(!(e.target as Element).closest('#experienceButton'))closeOptions();});
 $('tourPlay').onclick=()=>freeze(!paused);
 $('tourNext').onclick=()=>cut(1);$('tourPrev').onclick=()=>cut(-1);
 $('tourExit').onclick=leave;$('tourMute').onclick=toggleAudio;
 $('tourLoop').onclick=()=>{loop=!loop;controls();};
 $('tourMusic').onclick=()=>{audio.music(!audio.musicEnabled);controls();};
 $('tourRestart').onclick=()=>{round++;void jump(0);};
 $('takeWheel').onclick=()=>{hand();h.manual();};
 $('takeVoice').onclick=()=>{hand();h.voice();};
 $('takeHome').onclick=leave;
 $('replayFilm').onclick=()=>start(quick);
 end.querySelectorAll<HTMLButtonElement>('[data-suggest]').forEach(b=>b.onclick=()=>{
   hand();h.suggest(b.dataset.suggest!);
 });
 stage.addEventListener('pointermove',controls,{passive:true});
 stage.addEventListener('pointerdown',e=>{if(e.target===stage)controls();});
 stage.addEventListener('focusin',e=>{if(e.target!==stage)controls();});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&active)freeze(true);});
 document.addEventListener('fullscreenchange',()=>{
  if(!document.fullscreenElement&&full){
   full=false;if(active)leave();
  }
 });
 window.addEventListener('keydown',e=>{
   if(e.ctrlKey||e.metaKey||e.altKey||e.isComposing)return;
   if(transferred){
     if(e.code==='Escape'){e.preventDefault();e.stopImmediatePropagation();leave();return;}
     if(['KeyW','ArrowUp','KeyV','Slash','KeyX','KeyH','KeyG','KeyS','KeyA','KeyD'].includes(e.code))hand();
     else if(e.code==='KeyT'){e.preventDefault();e.stopImmediatePropagation();void start(quick);return;}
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
   if(e.code==='Tab'||e.code==='Enter'&&stage.contains(e.target as Node)&&e.target!==stage)return;
   e.preventDefault();
   if(e.repeat)return;
   const key=e.code;
   if(key==='Space')freeze(!paused);
   if(key==='KeyM')toggleAudio();
   if(key==='ArrowLeft')cut(-1);
   if(key==='ArrowRight')cut(1);
   if(key==='Escape')leave();
   controls();
 },true);
 return {ready,get running(){return active;},get elapsed(){return now;},get paused(){return paused||preparing;},tick,
  stats:()=>({running:active,paused,preparing,held,transferred,quick,round,chapter:sheet[index].id,index,now,length,
    lastSuccess,events:[...jobs],played:[...played],visited:[...chapterMarks],error:failReason,subtitleOnly,loop,
    trail:trail.slice(-8)})};
}
