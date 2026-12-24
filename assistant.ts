import {interpret,paints,sides,type Context,type Plan} from './language.ts';
import {abortReply,fail,partNames,paintIds,type Action,type Source,type Reply,type Vehicle} from './vehicle.ts';

export type Feedback={state:'UNDERSTANDING'|'EXECUTING'|'SUCCESS'|'ERROR'|'CANCELLED',source:Source,text:string,
 message:string,object?:string,progress?:number,actual?:number,plan?:Plan};
type Result=Reply&{plan:Plan,finished:Action[]};
export function describe(a:Action){
 const q=a.arguments;
 const side=sides[q.side as keyof typeof sides]||'';
 const object=({
  set_window:side+'车窗',set_door:side+'车门',set_car_color:'车漆',set_cover:q.cover==='front'?'前备箱':'发动机盖',
  set_headlights:'前大灯',set_drl:'日行灯',set_tail:'尾灯',set_indicator:side+'转向灯',start_engine:'发动机',
  stop_engine:'发动机',rev_engine:'发动机声浪',set_camera:'观察视角',configure:'个性化选配',stop_vehicle:'停车',
  enter_cockpit:'驾驶席',exit_cockpit:'车外视角',start_test_drive:'秋日湖岸',return_showroom:'展厅',restore_vehicle:'整车复原',
  set_exploded_view:'工程探索',focus_component:'部件',set_volume:'声音'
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
 get context(){return {...this.history};}
 get busy(){return !!this.request;}
 private recent():Context{
  const p=this.history.pending;
  const limit=typeof p==='object'&&p&&'windowStep' in p?15000:60000;
  const expired=this.history.stamp!==undefined&&performance.now()-this.history.stamp>limit;
  return expired?{}:this.history;
 }
 preview(text:string){return interpret(text,this.vehicle.data,this.recent());}
 cancel(){this.request?.abort();this.request=undefined;}
 reset(){this.cancel();this.history={};this.last=undefined;}
 setContext(context:Context){this.history={...context,stamp:performance.now()};}
 async executeText(text:string,opts:{source:Source,signal?:AbortSignal,snap?:boolean,beforeGroup?:(index:number)=>Promise<void>}={source:'text'}):Promise<Result>{
  this.cancel();
  const req=new AbortController(),source=opts.source;
  this.request=req;
  const notify=(event:Omit<Feedback,'text'|'source'>)=>{if(this.request===req)this.observe({...event,text,source});};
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
    notify({state:reply.ok?'SUCCESS':reply.cancelled?'CANCELLED':'ERROR',plan,message:reply.message});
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
     notify({state:'EXECUTING',plan,message:status,object:group.length>1?group.map(a=>describe(a).object).join(' · '):object,progress:x,actual});
    };
    report(0);
    const answers=await Promise.all(group.map((a,i)=>this.vehicle.execute(a,{source,signal:req.signal,snap:opts.snap,progress:i?undefined:report})));
    if(req.signal.aborted)return end(abortReply());
    const error=answers.find(r=>!r.ok);
    if(error)return end(error);
    for(const [i,a] of group.entries()){
     finished.push(a);unchanged=unchanged&&!!answers[i].unchanged;
     this.history={...this.history,last:a,pending:undefined,stamp:performance.now()};
     if(a.tool==='set_car_color'&&previous!==this.vehicle.selected.paint)this.history.previousPaint=paintIds[previous];
    }
   }
   const a=finished.at(-1)!;
   const feedback=describe(a);
   const message=unchanged?'已处于目标状态':finished.length>1&&a.tool!=='enter_cockpit'&&a.tool!=='start_test_drive'&&a.tool!=='stop_engine'&&a.tool!=='rev_engine'?
    (finished.every(e=>e.tool==='set_window')?'已更新两侧车窗':finished.every(e=>e.tool==='set_door'||e.tool==='stop_vehicle')?feedback.done:'已完成 '+finished.length+' 项操作'):feedback.done;
   return end({ok:true,message,unchanged});
  }catch{return end(fail('操作未完成，请检查当前车况后重试'));}
  finally{
   opts.signal?.removeEventListener('abort',abort);
   if(this.request===req)this.request=undefined;
  }
 }
}