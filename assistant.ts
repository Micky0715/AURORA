import {modeName,wiperName,skyName,type DriveMode,type Wiper} from './road-state.ts';
import {interpret,paints,sides,type Context,type Plan} from './language.ts';
import {abortReply,fail,partNames,paintIds,type Action,type Timing,type Source,type Reply,type Vehicle} from './vehicle.ts';

export type Feedback={state:'UNDERSTANDING'|'EXECUTING'|'SUCCESS'|'ERROR'|'CANCELLED',source:Source,text:string,
 message:string,cue?:string,object?:string,progress?:number,actual?:number,plan?:Plan};
type Result=Reply&{plan:Plan,finished:Action[]};
export function describe(a:Action){
 const q=a.arguments;
 const side=sides[q.side as keyof typeof sides]||'';
 const object=({
  set_window:side+'车窗',set_door:side+'车门',set_car_color:'车漆',set_cover:q.cover==='front'?'前备箱':'发动机盖',
  set_headlights:'前大灯',set_drl:'日行灯',set_tail:'尾灯',set_indicator:side+'转向灯',start_engine:'发动机',
  stop_engine:'发动机',rev_engine:'发动机声浪',set_camera:'观察视角',configure:'个性化选配',stop_vehicle:'停车',
  enter_cockpit:'驾驶席',exit_cockpit:'车外视角',start_test_drive:'秋日湖岸',return_showroom:'展厅',restore_vehicle:'整车复原',
  set_exploded_view:'工程探索',focus_component:'部件',set_volume:'声音',
  set_rain:'降雨',set_time:'时段',set_wiper:'雨刮',set_beam:'大灯',get_drive_mode:'动力模式',set_drive_mode:'动力模式',
  set_transmission:'变速箱',shift_gear:'拨片'
 })[a.tool];
 let status:string,done:string;
 if(a.tool==='set_window'){
  const target=q.openRatio;
  status=target===0?'正在关闭':'正在调节至 '+Math.round(target*100)+'%';
  done=target===0?object+'已关闭':target===1?object+'已打开':object+'开度 '+Math.round(target*100)+'%';
 }else if(a.tool==='set_car_color'){
  status='正在切换车漆';done='已切换至'+paints[paintIds.indexOf(q.color)];
 }else if('enabled'in q||'open'in q){
  const v=q.enabled??q.open;
  status=v?'正在打开':'正在关闭';done=object+(v?'已打开':'已关闭');
 }else{
  const ok:Partial<Record<Action['tool'],[string,string]>>={
   set_time:['正在调整光照',skyName(q.time)],set_rain:['正在调节降雨',q.intensity?'雨量 '+Math.round(q.intensity*100)+'%':'雨停了，路面会慢慢变干'],
   set_wiper:['正在调整','雨刮 · '+wiperName[q.speed as Wiper]],set_beam:['正在切换',q.beam==='high'?'远光灯':'近光灯'],
   set_drive_mode:['正在切换',modeName[q.mode as DriveMode]+'模式'],set_transmission:['正在切换',q.mode==='manual'?'手动挡':'自动挡'],
   shift_gear:['换挡中',q.direction==='up'?'升挡':'降挡'],get_drive_mode:['读取模式',''],
   set_exploded_view:['正在展开','拆解至 '+Math.round(q.amount*100)+'%'],restore_vehicle:['正在复原','已复原整车'],
   start_engine:['正在点火','发动机已启动'],stop_engine:['正在熄火','已熄火'],rev_engine:['正在升转','已回到怠速'],
   enter_cockpit:['进入驾驶席','已进入驾驶席'],exit_cockpit:['正在切换','已切换至车外'],
   return_showroom:['正在返回','已回到展厅'],stop_vehicle:['正在减速','车辆已停稳'],start_test_drive:['准备出发','已进入试驾'],
   set_camera:['正在切换','已切换视角'],set_volume:['调节音量','音量已调整'],focus_component:['正在选择','已选中部件'],
   configure:['切换选配','已更新选配']
  };
  [status,done]=ok[a.tool]??['正在执行','已完成'];
 }
 return {object,status,done};
}
export class Assistant{
 private vehicle:Vehicle;
 private history:Context={};
 private request?:AbortController;
 private observe:(msg:Feedback)=>void;
 last?:Result;
 constructor(vehicle:Vehicle,observe:(msg:Feedback)=>void=()=>{}){this.vehicle=vehicle;this.observe=observe;}
 get context(){return {...this.recent(),scene:this.vehicle.data.active?'road':this.vehicle.data.view};}
 private lastCue='';
 private response(text:string,plan:Plan,act?:Action):string|undefined{
  if(!act)return plan.pending==='wet'?'wetAsk':plan.pending==='vent'?'air':
   plan.pending==='side'||plan.pending==='indicator'?'clarify':plan.pending==='object'?'which':undefined;
  const q=act.arguments;
  const short=this.lastCue==='ok'?'soft':'ok';
  switch(act.tool){
   case 'set_drive_mode':case 'get_drive_mode':{
    if(/^(好|行|嗯|可以|确认|好的)$/.test(plan.normalized))return;
    const m=q.mode??this.vehicle.road.mode;
    return m==='sport'?'sportMode':m==='electric'?'ev':m==='performance'?'perform':m==='qualifying'?'qual':m;
   }
   case 'set_window':return /风.*大/.test(text)?'wind':q.openRatio===.5?'halfway':short;
   case 'set_car_color':return /刚才|换回|上一个/.test(text)?'old':q.color==='black'?'painted':q.color==='silver'?'try':'changed';
   case 'set_exploded_view':return 'look';
   case 'rev_engine':return 'listen';
   case 'start_test_drive':return /能开吗/.test(text)?'board':'go';
   case 'return_showroom':return 'home';
   case 'set_door':return q.open?this.lastCue==='yes'?'already':'yes':'closed';
   case 'set_wiper':return q.speed==='low'||q.speed==='high'?'wiping':undefined;
   case 'set_rain':case 'set_cover':return short;
  }
 }
 get busy(){return !!this.request;}
 private recent():Context{
  const p=this.history.pending;
  const limit=typeof p==='object'&&p&&'windowStep' in p?15000:60000;
  const expired=this.history.stamp!==undefined&&performance.now()-this.history.stamp>limit;
  return expired?{}:this.history;
 }
 preview(text:string){return interpret(text,this.vehicle.data,this.recent());}
 cancel(){this.request?.abort();this.request=undefined;}
 reset(){this.cancel();this.history={};this.last=undefined;this.lastCue='';}
 // A paused showcase should not use up the conversation's turn timeout.
 shiftClock(ms:number){if(this.history.stamp!==undefined)this.history.stamp+=Math.max(0,ms);}
 setContext(context:Context){this.history={...context,stamp:performance.now()};}
 async executeText(text:string,opts:Timing&{source:Source,signal?:AbortSignal,snap?:boolean,beforeGroup?:(index:number)=>Promise<void>}={source:'text'}):Promise<Result>{
  this.cancel();
  const req=new AbortController(),source=opts.source;
  this.request=req;
  let answered=false;
  const notify=(event:Omit<Feedback,'text'|'source'>)=>{
   if(this.request!==req)return;
   if(event.cue&&!answered){answered=true;this.lastCue=event.cue;}
   else event.cue=undefined;
   this.observe({...event,text,source});
  };
  notify({state:'UNDERSTANDING',message:'正在理解'});
  this.history=this.recent();
  const plan=this.preview(text);
  const abort=()=>req.abort();
  const finished:Action[]=[];
  opts.signal?.addEventListener('abort',abort,{once:true});
  if(opts.signal?.aborted)req.abort();
  const end=(reply:Reply):Result=>{
   const result={...reply,plan,finished};
   if(this.request===req){
    this.last=result;
    const last=finished.at(-1);
    const cue=reply.ok?(!reply.unchanged||last?.tool==='get_drive_mode'?this.response(text,plan,last):undefined):
     reply.cancelled?'cancel':/停车/.test(reply.message)&&/门/.test(text)?'safe':this.response(text,plan);
    notify({state:reply.ok?'SUCCESS':reply.cancelled?'CANCELLED':'ERROR',plan,message:reply.message,cue});
   }
   return result;
  };
  try{
   if(req.signal.aborted)return end(abortReply());
   if(!plan.groups.length){
    // Rejected speech cannot revive a previous control target or renew
    // its expiry time. A clarification remembers just the requested field.
    if(plan.pending)this.history={pending:plan.pending,stamp:performance.now()};
    else delete this.history.pending;
    return end(fail(plan.message,plan.message.startsWith('已取消')));
   }
   const previous=this.vehicle.selected.paint;
   const windows:[number,number]=[this.vehicle.positions.windowL,this.vehicle.positions.windowR];
   let unchanged=true;
   for(const [index,group] of plan.groups.entries()){
    if(opts.beforeGroup)await opts.beforeGroup(index);
    if(req.signal.aborted)return end(abortReply());
    const reporter=group[0],{object,status}=describe(reporter);
    let lastProgress=-1;
    const report=(x:number)=>{
     if(req.signal.aborted)return;
     const q=reporter.arguments,p=this.vehicle.positions;
     const actual=reporter.tool==='set_window'?p[q.side==='passenger'?'windowR':'windowL']:
      reporter.tool==='set_door'?p[q.side==='passenger'?'doorR':'doorL']:
      reporter.tool==='set_exploded_view'||reporter.tool==='restore_vehicle'?this.vehicle.data.spread:undefined;
     const seen=Math.round((actual??x)*100);
     if(lastProgress===seen)return;
     lastProgress=seen;
     if(x>0&&x<1&&reporter.tool==='set_window'&&group.length===1){
      this.history={...this.history,last:reporter,priorWindows:windows,pending:undefined,stamp:performance.now()};
     }
     // A pending actuator is not a confirmation. Only end() may speak.
     notify({state:'EXECUTING',plan,message:status,object:group.length>1?group.map(a=>describe(a).object).join(' · '):object,progress:x,actual});
    };
    report(0);
    const answers=await Promise.all(group.map((a,i)=>this.vehicle.execute(a,{source,signal:req.signal,snap:opts.snap,assemblyMs:opts.assemblyMs,motionScale:opts.motionScale,pairDelay:opts.pairDelay,progress:i?undefined:report})));
    if(req.signal.aborted)return end(abortReply());
    const error=answers.find(r=>!r.ok);
    if(error)return end(error);
    for(const [i,a] of group.entries()){
     finished.push(a);unchanged=unchanged&&!!answers[i].unchanged;
     this.history={...this.history,last:a,pending:undefined,stamp:performance.now()};
     if(a.tool==='set_window')this.history.priorWindows=windows;
     if(a.tool==='set_rain')this.history.lastRain=a.arguments.intensity;
     if(a.tool==='set_drive_mode')this.history.lastMode=a.arguments.mode;
     if(a.tool==='set_car_color'&&previous!==this.vehicle.selected.paint)this.history.previousPaint=paintIds[previous];
    }
   }
   const a=finished.at(-1)!;
   const feedback=describe(a);
   if(a.tool==='start_engine'&&['electric','hybrid'].includes(this.vehicle.road.mode))feedback.done='动力系统已就绪';
   const message=a.tool==='get_drive_mode'?modeName[this.vehicle.road.mode]+'模式':
    a.tool==='shift_gear'?this.vehicle.data.gear+' 挡':
    !this.vehicle.data.active&&['set_drive_mode','set_transmission','set_time','set_rain','set_wiper'].includes(a.tool)?'试驾预设 · '+feedback.done:
    unchanged?'已处于目标状态':finished.length>1&&a.tool!=='enter_cockpit'&&a.tool!=='start_test_drive'&&a.tool!=='stop_engine'&&a.tool!=='rev_engine'?
    (finished.every(e=>e.tool==='set_window')?'已更新两侧车窗':finished.every(e=>e.tool==='set_door'||e.tool==='stop_vehicle')?feedback.done:'已完成 '+finished.length+' 项操作'):feedback.done;
   return end({ok:true,message,unchanged});
  }catch{return end(fail('操作未完成，请检查当前车况后重试'));}
  finally{
   opts.signal?.removeEventListener('abort',abort);
   if(this.request===req)this.request=undefined;
  }
 }
}
