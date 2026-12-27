import {factoryRoad,gearboxes,modes,wipers,modeName} from './road-state.ts';
// One command bus for picking, the configurator, speech, and the director.
// Durations are advanced by the scene clock. No delayed "success" callbacks.
export const paintIds=['red','yellow','white','blue','graphite','black','silver'] as const;
export const configDefaults={wheelDesign:3,seatDesign:0,rim:2,brakes:1,accent:2,paint:0,seat:0,detail:0};
const ranges:Record<string,number>={wheelDesign:4,seatDesign:3,rim:4,brakes:4,accent:4,paint:7,seat:4,detail:4};
export const partNames={doorL:'主驾车门',doorR:'副驾车门',windowL:'主驾车窗',windowR:'副驾车窗',front:'前备箱',engine:'发动机盖',lights:'前大灯',day:'日行灯',tail:'尾灯',signalL:'左转向灯',signalR:'右转向灯'};
export type Part=keyof typeof partNames;
export const keys=Object.keys(partNames) as Part[];
const zeros=()=>Object.fromEntries(keys.map(k=>[k,0])) as Record<Part,number>;
export const movingPanels=['doorL','doorR','front','engine'] as Part[];
const side=['driver','passenger','both'],flag='boolean',unit='0..1';
export const schema={
 set_window:['调节侧窗开度',{side,openRatio:unit},'车身已复原'],
 set_door:['开关车门',{side,open:flag},'停车，车身已复原'],
 set_cover:['开关舱盖',{cover:['front','engine'],open:flag},'停车，车身已复原'],
 set_headlights:['开关前照灯与尾灯',{enabled:flag},'车身已复原'],
 set_drl:['开关日间行车灯',{enabled:flag},'车身已复原'],
 set_tail:['开关尾灯',{enabled:flag},'车身已复原'],
 set_indicator:['操作转向灯',{side,enabled:flag},'车身已复原'],
 set_car_color:['切换车漆',{color:paintIds},'已加载'],
 configure:['调整选配',{key:Object.keys(ranges),index:'integer'},'索引在对应选项内'],
 set_camera:['切换观察角度',{view:['front','face','side','rear','back','wheel','seats','inside','cabin','scenic','leftGlass','rightGlass']},'视角属于当前场景'],
 enter_cockpit:['进入驾驶位',{},'车身已复原'],
 exit_cockpit:['从外部观察',{},'车身已复原'],
 set_exploded_view:['移动拆解进度',{amount:unit},'展厅，发动机关闭'],
 restore_vehicle:['复原车体',{},'展厅'],
 focus_component:['查看部件',{part:['doorL','doorR','windowL','windowR','front','engine','wheel','seat','lights','body','rim','brakes','glass']},'已拆解'],
 start_engine:['启动发动机',{},'车身已复原'],
 stop_engine:['熄火',{},'停车'],
 rev_engine:['原地升转速',{},'停车，已点火'],
 start_test_drive:['进入试驾',{},'复原且门盖关闭'],
 stop_vehicle:['平稳制动至静止',{},'已进入驾驶或已停车'],
 return_showroom:['退出试驾并返回展厅',{},'停车'],
 set_drive_mode:['选择动力响应',{mode:modes},'试驾及预设'],
 get_drive_mode:['当前动力模式',{},'已载入'],
 set_transmission:['切换变速箱',{mode:gearboxes},'试驾及预设'],
 shift_gear:['拨片换挡',{direction:['up','down']},'试驾且允许换挡'],
 set_time:['时段过渡',{time:unit},'试驾及预设'],
 set_rain:['调整降雨',{intensity:unit},'试驾及预设'],
 set_wiper:['雨刮速度',{speed:wipers},'试驾及预设'],
 set_beam:['切换远近光',{beam:['low','high']},'车身已复原'],
 set_volume:['调整音量',{channel:['master','engine','ambient','assistant','music'],value:unit},'已载入'],
} as const;
export type Tool=keyof typeof schema;
export type Args=Record<string,any>;
export type Action={tool:Tool,arguments:Args};
export type Source='ui'|'demo'|'text'|'recommendation'|'microphone'|'timeline';
export type Reply={ok:boolean,message:string,cancelled?:boolean,unchanged?:boolean};
export const action=(tool:Tool,args:Args={}):Action=>({tool,arguments:args});
export const fail=(message:string,cancelled=false):Reply=>({ok:false,message,cancelled});
const pass=(unchanged=false):Reply=>({ok:true,message:unchanged?'已处于目标状态':'已完成',unchanged});
export const abortReply=()=>fail('已取消',true);
export function validate(a:Action):string{
 if(!a||!Object.hasOwn(schema,a.tool))return '暂时不支持这项操作';
 const params=a.arguments;
 const fields=schema[a.tool][1];
 if(!params||typeof params!=='object'||Array.isArray(params)||Object.keys(params).length!==Object.keys(fields).length)return '参数不完整';
 for(const [k,rule] of Object.entries(fields)){
  const v=params[k];
  if(!Object.hasOwn(params,k)||(Array.isArray(rule)?!rule.includes(v):rule===unit?!(Number.isFinite(v)&&v>=0&&v<=1):rule==='integer'?!(Number.isSafeInteger(v)&&v>=0&&v<ranges[params.key]):typeof v!==rule))return '请检查操作对象或数值';
 }
 return '';
}
export const partAction=(k:Part,value:number):Action=>{
 const enabled=value===1,side=k.endsWith('L')?'driver':'passenger';
 if(k.startsWith('window'))return action('set_window',{side,openRatio:value});
 if(k.startsWith('door'))return action('set_door',{side,open:enabled});
 if(k.startsWith('signal'))return action('set_indicator',{side,enabled});
 if(k==='front'||k==='engine')return action('set_cover',{cover:k,open:enabled});
 return action(k==='day'?'set_drl':k==='tail'?'set_tail':'set_headlights',{enabled});
};
export type EventName='move'|'finish'|'interrupt'|'ignition'|'rev'|'shutdown'|'spread'|'select'|'tick'|'shift'|'ready'|'accept'|'dial'|'paddle';
type DriveInfo={active:boolean,speed:number,gear:number,rpm:number,scenic:boolean,external:boolean,paused:boolean,gas:number,brake:number};
export type VehiclePort={
 paddle?:(direction:1|-1,showcase?:boolean)=>string; shifting?:()=>boolean;
 motion:()=>DriveInfo;
 view:()=>string;settled:()=>boolean;camera:(name:string,snap:boolean)=>void;stopCamera:()=>void;
 spread:()=>number;explode:(ratio:number)=>void;focus:(id:string)=>boolean;
 paint:(key:string,index:number,snap?:boolean)=>void;paintDone?:()=>boolean;part:(k:Part,to:number)=>void;
 drive:(on:boolean)=>void;brake:(on:boolean)=>void;
 volume:(key:string,value:number)=>void; getVolume:(k:string)=>number;
 event:(name:EventName,k:string,v:number)=>void;
};
export type Timing={assemblyMs?:number,motionScale?:number,pairDelay?:number};
type Options=Timing&{signal?:AbortSignal,snap?:boolean,source?:Source,progress?:(v:number)=>void};
type Running={channels:string[],time:number,limit:number,step:(ms:number)=>number,stop:()=>void,resolve:(v:Reply)=>void};
type Stroke={from:number,to:number,ms:number,duration:number};
const smooth=(x:number)=>x*x*(3-2*x);
// Headlights already include the tail lamps. Use disjoint groups so no
// combined stroke can be interrupted by a duplicate tail/indicator change.
export function shutParts():Action[]{
 return [action('set_window',{side:'both',openRatio:0}),action('set_door',{side:'both',open:false}),
  partAction('front',0),partAction('engine',0),partAction('lights',0),partAction('day',0),
  action('set_indicator',{side:'both',enabled:false})];
}
export class Vehicle {
 road=factoryRoad();
 positions=zeros();
 targets=zeros();
 selected:Record<string,number>={...configDefaults};
 private strokes=new Map<Part,Stroke>();
 private pending=new Set<Running>();
 private rpmClock=0;
 private powerClock=0;
 private revClock=0;
 private blinkClock=0;
 private blinker=false;
 power:'off'|'starting'|'on'|'stopping'='off';
 idleRPM=0;
 changed=false;
 private port!:VehiclePort;
 connect(port:VehiclePort){this.port=port;}
 get ready(){return this.power==='on';}
 get closed(){return movingPanels.every(k=>this.positions[k]===0&&this.targets[k]===0);}
 get signalOn(){return this.blinker;}
 get revving(){return this.revClock>0;}
 get data(){
  const m=this.port.motion();
  return {road:{...this.road},positions:{...this.positions},targets:{...this.targets},selected:{...this.selected},
   spread:this.port.spread(),view:this.port.view(),active:m.active,paused:m.paused,external:m.external,scenic:m.scenic,throttle:m.gas,brake:m.brake,
   power:this.power,speed:m.speed,gear:m.gear,rpm:m.active&&m.speed>.1?m.rpm:this.idleRPM,
   revving:this.revving,blinking:this.signalOn,pending:this.pending.size};
 }
 private emit(event:EventName,key='',v=0){this.port.event(event,key,v);}
 private setPart(k:Part,to:number,snap=false,scale=1,delay=0){
  const old=this.positions[k];
  if(!snap&&this.targets[k]===to&&this.strokes.has(k))return;
  if(this.strokes.delete(k))this.emit('interrupt',k,old);
  this.targets[k]=to;
  this.port.part(k,to);
  if(snap||old===to){
   this.positions[k]=to;
   if(old!==to)this.changed=true;
   return;
  }
  const window=k.startsWith('window'),panel=movingPanels.includes(k);
  const duration=window?150+Math.abs(to-old)*1320:panel?175+Math.abs(to-old)*(to>old?850:705):k.startsWith('signal')?55:355;
  this.strokes.set(k,{from:old,to,ms:-delay,duration:duration*Math.max(.22,scale)});
  if(!delay)this.emit('move',k,to);
 }
 resetParts(values:Record<string,number>={}){
  for(const k of keys)this.setPart(k,values[k]??0,true);
  this.blinkClock=0;this.blinker=false;
  this.changed=true;
 }
 restorePower(on:boolean){
  this.power=on?'on':'off';this.powerClock=this.revClock=0;this.idleRPM=on?950:0;
 }
 private replacing?:string[];
 private cut(other:string[]){
  for(const task of [...this.pending])if(task.channels.some(ch=>other.includes(ch)))task.resolve(abortReply());
 }
 cancel(){
  for(const task of [...this.pending])task.resolve(abortReply());
  for(const k of [...this.strokes.keys()])this.setPart(k,this.positions[k],true);
 }
 private follow(channels:string[],options:Options,step:Running['step'],stop=()=>{},limit=5000,stale?:()=>boolean):Promise<Reply>{
  if(step(0)>=1){options.progress?.(1);return Promise.resolve(pass());}
  return new Promise(resolve=>{
   const abort=()=>task.resolve(abortReply());
   const task:Running={channels,step,stop,time:0,limit,resolve:result=>{
    if(!this.pending.delete(task))return;
    options.signal?.removeEventListener('abort',abort);
    if(!result.ok)stop();
    resolve(result);
   }};
   const iterate=task.step;
   task.step=dt=>{
    if(stale?.()){task.resolve(abortReply());return 0;}
    const progress=iterate(dt);options.progress?.(Math.min(1,Math.max(0,progress)));return progress;
   };
   this.pending.add(task);
   options.signal?.addEventListener('abort',abort,{once:true});
   if(options.signal?.aborted)abort();
  });
 }
 private operate(dest:Partial<Record<Part,number>>,o:Options){
  const channels=Object.keys(dest) as Part[];
  if(channels.every(k=>this.positions[k]===dest[k]&&this.targets[k]===dest[k]))return Promise.resolve(pass(true));
  // Overwriting the left window must not freeze its right sibling half
  // open. Cancel the old combined promise. Independent strokes keep moving.
  // Matching requests share the physical stroke. A follower (e.g. tail
  // while headlights are already rising) has its own completion signal
  // but does not stop or re-start the original owner's motor on abort.
  const owned=channels.filter(k=>o.snap||this.targets[k]!==dest[k]);
  this.replacing=owned;
  try{if(owned.length)this.cut(owned);}finally{this.replacing=undefined;}
  const from={...this.positions};
  for(const k of owned)this.setPart(k,dest[k]!,o.snap,o.motionScale,
   k==='doorR'&&owned.includes('doorL')?o.pairDelay:0);
  return this.follow(channels,o,()=>Math.min(...channels.map(k=>{
   const to=dest[k]!;
   return this.positions[k]===to?1:Math.min(.999,1-Math.abs(to-this.positions[k])/(Math.abs(to-from[k])||1));
  })),()=>{for(const k of owned)if(!this.replacing||this.replacing.includes(k))this.setPart(k,this.positions[k],true);},
   5000,owned.length===channels.length?undefined:()=>channels.some(k=>this.targets[k]!==dest[k]));
 }
 async execute(a:Action,o:Options={}):Promise<Reply>{
  if(o.signal?.aborted)return abortReply();
  const invalid=validate(a);
  if(invalid)return fail(invalid);
  const b=this.port,m=b.motion(),q=a.arguments,tool=a.tool;
  const moving=m.speed>.02,disassembled=b.spread()>0||[...this.pending].some(t=>t.channels.includes('assembly'));
  const stationary='车辆正在行驶，请先停车';
  if(disassembled&&!['restore_vehicle','set_exploded_view','focus_component','set_car_color','configure','set_volume','return_showroom','stop_engine'].includes(tool))return fail('请先复原车辆');
  if(moving&&['set_door','set_cover','stop_engine','rev_engine','return_showroom'].includes(tool))return fail(stationary);
  const both=(name:string,value:number)=>this.operate({
   ...(q.side!=='passenger'?{[name+'L']:value}:{}),...(q.side!=='driver'?{[name+'R']:value}:{})
  },o);
  switch(tool){
   case 'set_window':return both('window',q.openRatio);
   case 'set_door':return both('door',+q.open);
   case 'set_cover':return this.operate({[q.cover]:+q.open},o);
   case 'get_drive_mode':return {ok:true,unchanged:true,message:modeName[this.road.mode]+'模式'};
   case 'set_drive_mode':case 'set_transmission':case 'set_rain':case 'set_time':case 'set_wiper':{
    const [key,value]=tool==='set_drive_mode'?['mode',q.mode]:tool==='set_transmission'?['transmission',q.mode]:
     tool==='set_time'?['time',q.time]:tool==='set_rain'?['rain',q.intensity]:['wiper',q.speed];
    if(key==='transmission'&&this.road.mode==='electric'&&value==='manual')return fail('纯电直驱，无需换挡');
    if(this.road[key]===value)return pass(true);
    if(key==='mode'&&value==='electric'){
     if(b.shifting?.()||this.revving)return fail('请等动力输出稳定后再切换');
     this.road.transmission='auto';
    }
    if(tool==='set_transmission'&&b.shifting?.())return fail('换挡中，请稍候');
    Object.assign(this.road,{[key]:value});this.changed=true;
    if(!o.snap&&['mode','transmission','wiper'].includes(key))this.emit('dial',key);
    return this.road[key]===value?pass():fail('未能应用预设');
   }
   case 'shift_gear':{
    if(!m.active||!this.ready||!b.paddle)return fail('请在试驾时换挡');
    if(m.paused)return fail('请先继续驾驶');
    const dir=q.direction==='up'?1:-1;
    const error=b.paddle(dir,o.source==='demo'||o.source==='timeline');
    if(error)return fail(error);
    this.road.transmission='manual';
    const target=m.gear+dir;
    return this.follow(['gear'],o,()=>b.motion().gear===target&&!b.shifting?.()?1:.5,()=>{},1800);
   }
   case 'set_beam':{
    const old=this.road.beam;
    this.road.beam=q.beam;this.changed=true;
    const result=await this.operate({lights:1,tail:1},o);
    if(!result.ok)return result;
    return this.road.beam===q.beam?pass(old===q.beam&&!!result.unchanged):abortReply();
   }
   case 'set_headlights':
    if(!q.enabled)this.road.beam='low';
    return this.operate({lights:+q.enabled,tail:+q.enabled},o);
   case 'set_drl':return this.operate({day:+q.enabled},o);
   case 'set_tail':return this.operate({tail:+q.enabled},o);
   case 'set_indicator':return q.enabled?this.operate({signalL:+(q.side!=='passenger'),signalR:+(q.side!=='driver')},o):both('signal',0);
   case 'set_car_color':case 'configure':{
    const k=tool==='configure'?q.key:'paint',n=tool==='configure'?q.index:paintIds.indexOf(q.color);
    const same=this.selected[k]===n;
    if(!same){this.cut(['config-'+k]);b.paint(k,n,o.snap);}
    if(this.selected[k]!==n)return fail('选配未生效');
    if(k==='paint'&&b.paintDone&&!b.paintDone())return this.follow(['config-paint'],o,
     ()=>b.paintDone!()?1:.5,()=>{},1800,()=>this.selected.paint!==n);
    return pass(same);
   }
   case 'set_camera':case 'enter_cockpit':case 'exit_cockpit':{
    if(m.active&&tool==='exit_cockpit')return fail('请先结束试驾');
    const name=tool==='enter_cockpit'?'inside':tool==='exit_cockpit'?'front':q.view;
    if(m.active?!['inside','scenic','leftGlass','rightGlass'].includes(name):['scenic','leftGlass','rightGlass'].includes(name))return fail(m.active?'请先回到展厅':'请先进入试驾');
    this.cut(['camera']);
    b.camera(name,!!o.snap);
    return this.follow(['camera'],o,()=>b.view()===name&&b.settled()?1:.5,b.stopCamera,3500);
   }
   case 'set_exploded_view':case 'restore_vehicle':{
    if(m.active)return fail('请先回到展厅');
    const to=tool==='restore_vehicle'?0:q.amount;
    if(to&&this.power!=='off')return fail('请先熄火再拆解');
    this.cut(['assembly','camera']);
    if(to===b.spread())return pass(true);
    if(to>0)this.cut(keys);
    const from=b.spread();
    if(o.snap){b.explode(to);return b.spread()===to?pass():fail('未能移动零件');}
    let t=0;
    this.emit('spread','assembly',to);
    return this.follow(['assembly'],o,dt=>{
     t=Math.min(1,t+dt/(o.assemblyMs??(330+1510*Math.abs(from-to))));
     b.explode(t===1?to:from+(to-from)*smooth(t));
     return b.spread()===to?1:Math.min(.999,t);
    },()=>{
      // A cancelled motion keeps its true intermediate pose. Resolve the
      // sub-percent endpoints so an indicated 0% never locks all controls.
      const value=b.spread(),shown=Math.round(100*value);
      if(shown===0||shown===100)b.explode(shown/100);
    });
   }
   case 'focus_component':return b.spread()&&b.focus(q.part)?pass():fail('当前无法选中该部件');
   case 'start_engine':case 'stop_engine':{
    const on=tool==='start_engine';
    if((on&&this.ready)||(!on&&this.power==='off'))return pass(true);
    this.cut(['power','rev']);
    if(o.snap){this.restorePower(on);return pass();}
    this.power=on?'starting':'stopping';
    this.powerClock=0;
    this.emit(on?'ignition':'shutdown',this.road.mode);
    return this.follow(['power'],o,()=>this.power===(on?'on':'off')?1:this.powerClock/(on?1480:780),()=>this.restorePower(!on));
   }
   case 'rev_engine':{
    if(this.road.mode==='electric')return fail('纯电模式下无法轰油门');
    if(!this.ready)return fail('请先启动发动机');
    this.cut(['rev']);this.revClock=.001;this.emit('rev');
    return this.follow(['rev'],o,()=>this.revClock===0?1:this.revClock/2330,()=>{this.revClock=0;});
   }
   case 'start_test_drive':{
    if(m.active)return pass(true);
    if(!this.closed)return fail('请先关闭车门和舱盖');
    if(!this.ready)return fail('请先启动发动机');
    b.drive(true);return b.motion().active?pass():fail('试驾场景尚未准备好');
   }
   case 'stop_vehicle':{
    if(!moving)return pass(true);
    this.cut(['brake']);
    b.brake(true);
    return this.follow(['brake'],o,()=>{
     const v=b.motion().speed;
     if(v===0){b.brake(false);return 1;}
     return Math.min(.999,1-v/m.speed);
    },()=>b.brake(false),8000);
   }
   case 'return_showroom':{
    this.cut(['camera','brake']);
    if(m.active)b.drive(false);
    else if(!disassembled)b.camera('front',!!o.snap);
    return this.follow(['camera'],o,()=>!b.motion().active&&b.settled()?1:.5,b.stopCamera);
   }
   case 'set_volume':b.volume(q.channel,q.value);return Math.abs(b.getVolume(q.channel)-q.value)<.006?pass():fail('音量设置失败');
  }
  return fail('不支持的动作');
 }
 async sequence(actions:Action[],options:Options={}){
  for(const a of actions){const bad=validate(a);if(bad)return fail(bad);}
  let result=pass(true);
  for(const [i,a] of actions.entries()){
   const r=await this.execute(a,{...options,progress:x=>options.progress?.((i+x)/actions.length)});
   if(!r.ok)return r;
   if(!r.unchanged)result=r;
  }
  return result;
 }
 step(dt:number){
  if(dt<=0)return false;
  let changed=this.changed;this.changed=false;
  for(const [k,s] of this.strokes){
   const delayed=s.ms<0;
   s.ms+=dt;
   if(s.ms<0)continue;
   if(delayed)this.emit('move',k,s.to);
   const p=Math.min(1,s.ms/s.duration);
   const x=k.startsWith('window')?p*.69+smooth(p)*.31:smooth(p);
   this.positions[k]=p===1?s.to:s.from+(s.to-s.from)*x;
   changed=true;
   if(p===1){this.strokes.delete(k);this.emit('finish',k,s.to);}
  }
  const blink=this.positions.signalL+this.positions.signalR>0;
  this.blinkClock=blink?(this.blinkClock+dt)%800:0;
  const next=blink&&this.blinkClock<396;
  if(next!==this.blinker){changed=true;this.blinker=next;if(blink)this.emit('tick','',+next);}
  this.rpmClock+=dt;
  const idle=945+18*Math.sin(.004*this.rpmClock)+11*Math.sin(.014*this.rpmClock);
  if(this.power==='starting'){
   const u=Math.min(1,(this.powerClock+=dt)/1480);
   this.idleRPM=u<.18?200*u/.18:idle+1180*Math.sin(Math.PI*Math.max(0,Math.min(1,(u-.18)/.82)))**2;
   if(u===1)this.power='on';
  }else if(this.power==='stopping'){
   const u=Math.min(1,(this.powerClock+=dt)/780);
   this.idleRPM=idle*(1-smooth(u));
   if(u===1)this.power='off';
  }else if(this.power==='on'){
   this.idleRPM=idle;
   if(this.revClock>0){
    const u=Math.min(1,(this.revClock+=dt)/2330);
    this.idleRPM+=(u<.37?smooth(u/.37):1-smooth((u-.37)/.63))*5240;
    if(u===1)this.revClock=0;
   }
  }else this.idleRPM=0;
  if(this.road.mode==='electric')this.idleRPM=0;
  for(const task of [...this.pending]){
   task.time+=dt;
   if(task.step(dt)>=1)task.resolve(pass());
   else if(task.time>=task.limit)task.resolve(fail('动作超时，已停止'));
  }
  return changed;
 }
}
