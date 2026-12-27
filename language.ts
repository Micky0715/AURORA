import {roadIntent} from './road-language.ts';
import {factoryRoad,type DriveMode} from './road-state.ts';
import {action,paintIds,partAction,shutParts,validate,type Action,type Part,type Vehicle} from './vehicle.ts';

type Snapshot=Vehicle['data'];
export type Context={
 last?:Action; previousPaint?:string; lastRain?:number; lastMode?:DriveMode; priorWindows?:[number,number]; pending?:'wet'|'vent'|'side'|'object'|'colour'|'indicator'|
  {part:'door'|'window';side:Side}|{verb:'打开'|'关闭'}|
  {windowStep:'driver'|'passenger';from:number;to:number};stamp?:number;
};
export type Plan={normalized:string;groups:Action[][];message:string;pending?:Context['pending']};
const refuse=(message:string,pending?:Context['pending'])=>({groups:[],message,pending});
const digits='零一二三四五六七八九';
export const paints=['赛车红','经典黄','冰川白','海湾蓝','石墨灰','曜石黑','钛银'];
const colorWords=[/红色?|rosso(corsa)?/,/黄|金色车漆/,/白/,/蓝/,/灰/,/黑/,/银|silver/];
export function normalizeText(text:string){
 return text.normalize('NFKC').toLowerCase().replace(/[\s“”‘’"《》]+/gu,'')
  .replace(/[，。！!,?？；;、]+/g,'，').replace(/^(?:你好|您好|嘿|嗨|小助手|aurora|奥罗拉|欧若拉|阿洛拉|，)+/,'')
  // Whole-utterance suggestions only. Never strip negation or turn reported
  // speech, a state query or a list of alternatives into an actuator command.
  .replace(/^换个颜色看看，?(?:换成)?(银|红|白|蓝|黑|黄|灰)色怎么样，?$/,'换成$1色')
  .replace(/^还是(红|银|白|蓝|黑|黄|灰)色(?:好看|好|吧|最漂亮|更好看)?，?$/,'换成$1色')
  .replace(/(晚上|夜晚|夜间)再下(?=点|一|雨)/,'$1，再下')
  .replace(/(想|想要|让我)看一看(?=.+(?:内部|结构|内饰|轮毂|车尾|展车|风景))/g,'$1看看')
  .replace(/(?:拜托|能不能|可不可以|能否|可以帮我|请问|麻烦你?|帮我|给我|请(?!勿)|劳驾)/g,'')
  .replace(/(谢谢你?|好吗|一下子?|吧|嘛|可以吗|呢|呀|啊|，)+$/,'')
  // Match the full passenger seat before the driver's shorter 驾驶位 / 驾驶座.
  .replace(/(副驾驶(?:座位?|位|员)?|副驾(?:座位?|位)|右前(?:方)?|右边|右侧)/g,'副驾')
  .replace(/(主驾驶位?|驾驶员(?:这边|一侧|侧)?|驾驶座位?|驾驶位|我这边|我这侧|司机(?:一侧|这边)?|左前(?:方)?|左侧|左边)/g,'主驾')
  .replace(/(?:主架|主假|主家|暑假)(?=的?(?:车|玻璃|窗))/g,'主驾')
  .replace(/(?:副架|附加|副家)(?=的?(?:车|窗|玻璃))/g,'副驾')
  .replace(/(?:车床|车创|车川|车闯|车穿)(?=打开|开|关|降|升|$|，)/g,'车窗')
  .replace(/((?:车窗|窗户|车玻璃)(?:打?开|降|开到|打开到|降到))一[板般伴](?=，|$)/g,'$1一半')
  .replace(/(主驾|副驾|车窗)开个?半(?=，|$)/g,'$1开一半')
  .replace(/^(我想|想要|让我|我想要)做进去$/,'$1坐进去')
  .replace(/前背箱/g,'前备箱').replace(/后背箱/g,'后备箱').replace(/引擎改/g,'引擎盖')
  .replace(/((?:车)?窗户|侧窗|侧边玻璃|车玻璃)/g,'车窗')
  .replace(/打开一下/g,'打开')
  .replace(/^(?:把|将)车门(?:给)?打开(?:了)?$/,'全部车门打开')
  .replace(/^(?:把|将)车门(?:给)?(?:关上|关闭|关好)$/,'全部车门关闭').replace(/(主驾|副驾)的/g,'$1')
  .replace(/(主驾(?:和|跟|与|及)副驾|副驾(?:和|跟|与|及)主驾|主副驾|左和右|左右|两扇|两个|两侧|两边|全车|所有的?|全部的?)/g,'全部')
  .replace(/(关上|关掉|关好|关闭掉|合上|收起|升起来?|升上[去来]?|升回去|摇上[去来]?|抬起来?)/g,'关闭')
  .replace(/(开启|降下来?|降下去|降到底|摇下来?|摇下去|放下来?|放下去|拉下来?)/g,'打开')
  .replace(/^(?:有点闷了?|太闷了?)(?:，|所以)*(?=把|打|开|降|主驾|副驾|全部|车窗)/,'')
  .replace(/^(?:嗯|对了|那个|好的?)，(?=.+)/,'')
  .replace(/^(?:不是|不对|说错了)，?(?:我说的是|是|改成|换成)(主驾|副驾)(?:(?:那个|那边)?车窗)?$/, '改到$1')
  .replace(/^(?:我想|想要|想)?回去(?:了)?$/,'返回展厅')
  .replace(/^(?:停止|取消)降雨$/,'停止下雨')
  .replace(/再开大一[些点儿]+$/,'再开大一点')
  .replace(/(先|再)(?=把|将)/g,'$1').replace(/，{2,}/g,'，').replace(/^，|，$/g,'');
}
export function numberCN(raw:string):number{
 const v=raw.replace(/两/g,'二').replace(/〇/g,'零');
 if(/^\d{1,3}$/.test(v))return Number(v);
 if(v==='一百'||v==='百')return 100;
 if(/^[零一二三四五六七八九]{1,2}$/.test(v))return Number([...v].map(ch=>digits.indexOf(ch)).join(''));
 const t=v.match(/^([一二三四五六七八九])?十([一二三四五六七八九])?$/);
 if(t)return (t[1]?digits.indexOf(t[1]):1)*10+(t[2]?digits.indexOf(t[2]):0);
 return NaN;
}
function ratio(s:string){
 // The 零 in “零件” is a noun, not an explicit request for 0%.
 s=s.replace(/零件/g,'部件');
 if(/[负\-]|[.点]\d/.test(s))return NaN;
 if(/一半|半开|开半|二分之一/.test(s))return /[%\d]|百分|成/.test(s)?NaN:.5;
 if(/(?:[一二三四五六七八九十百\d]+)点[零一二三四五六七八九〇\d]|一[半板般伴]|一段|一点五/.test(s))return NaN;
 if((s.match(/(?:百分之)?[零一二三四五六七八九十百两〇\d]+(?:%|成)?/g)||[]).length>1&&!/一边|一侧|一下/.test(s))return NaN;
 const fragment=s.match(/(?:百分之)?([零一二三四五六七八九十百两〇\d]+)(?:%|成)?/);
 if(fragment&&!/一点|一些|一次|一条|一下|一小|一丝|一样|一边|一侧|一扇/.test(s)){
  const n=numberCN(fragment[1]);
  return n/(fragment[0].endsWith('成')?10:100);
 }
 if(/百分之|%|成$/.test(s))return NaN;
 if(/微开|一点|一些|一条缝|透气|通风|一小|一丝|开个缝/.test(s))return .15;
 return undefined;
}
type Side='driver'|'passenger'|'both';
export const sides:Record<Side,string>={driver:'主驾',passenger:'副驾',both:'两侧'};
const sideOf=(s:string):Side=>/全部|都|双边|双侧/.test(s)||(/主驾/.test(s)&&/副驾/.test(s))?'both':/副驾|右/.test(s)?'passenger':'driver';
const toggle=(s:string)=>/关闭|关|熄灭|熄掉|收回|灭掉|熄掉/.test(s)?false:/打开|开|点亮|亮起|降|通风|透气|降落/.test(s)?true:undefined;
const windowAction=(side:Side,n:number)=>action('set_window',{side,openRatio:Math.round(n*1000)/1000});
const engineOn=()=>action('start_engine'),stop=()=>action('stop_vehicle'),restore=()=>action('restore_vehicle');
const camera=(view:string)=>action('set_camera',{view});
const askSide=()=>refuse('要操作哪一边？','side');
const askObject=()=>refuse('想操作车窗、车门，还是灯光？','object');
export function interpret(raw:string,snapshot:Snapshot,context:Context={}):Plan{
 const normalized=typeof raw==='string'?normalizeText(raw):'';
 const rejected=(msg:string,pending?:Context['pending']):Plan=>({normalized,...refuse(msg,pending)});
 if(!normalized||normalized.length>130)return rejected('没听清，请换个说法');
 // Negation and reported speech take precedence over all actuator aliases.
 const negated=/不要|不用|不能|不许|不想|别|否认|没有|并非|不需要|勿|禁止|取消|算了|不打开|不开|不关|不对|不一样|不一致|不相同|不同|不必|不跟|也不|打住|没(?:说|让|叫|要|想|打算|同意)|不(?:把|让|要|再|去|准|可以|应该)|说错|并不/.test(normalized);
 if(negated||/(?:^|[^是])不是/.test(normalized))return rejected('已取消，不改变车辆状态');
 if(/(?:请勿|不打算|不太想|没必要|别再|误触|不希望|不要再|没让|不用管)|(?:^(?:假如|如果)|[问说]我?能开吗$)/.test(normalized))
  return rejected('请直接说出要执行的操作');
 if(/(?:他|她|别人|有人|朋友|司机|乘客|同学|家人)(?:刚才|刚刚|刚|曾经)?(?:问|说|叫|让|提到)|听说|听见.*说/.test(normalized))
  return rejected('这是转述或询问，请直接说出要执行的操作');
 if(/后排|后座|左后|右后|天窗|空调|充电|车锁|锁车|导航|油门|播放歌曲|关机|风挡|挡风|避震|车顶|后备箱|后行李箱/.test(normalized))return rejected(/后备箱|后行李箱/.test(normalized)?'这辆车提供前备箱和后部发动机盖。请选择其中一个':'当前车辆不支持这项操作');
 // A question about a previous action, a negated command and a torn-off
 // percentage are not a request to move a component.
 if(/(?:是(?:不是|否)|为什么|为啥|怎么(?:会|能|才能|样|打开|关闭|开|关)|什么时候|刚才.*吗|(?:昨天|今天).*(?:门|窗|灯|启动|熄火|开车)|已经|之前.*吗|有没有|[开关]了没|了[吗么]|多少[了呢吗]?$|[开关]着[吗么]|如何|开关在哪|教我|一样[吗么]|一样的[吗么])/.test(normalized))
  return rejected('这是在询问状态，请明确说出要执行的操作');
 if(/或者|还是.*(?:窗|门)|开还是关|关还是开|开关$/.test(normalized))return rejected('请只选择一种操作');
 if(/[负\-]\d|负[零一二三四五六七八九十]|[.点]\d|百分之[零一二三四五六七八九十百]+点/.test(normalized))return rejected('请给出 0 到 100 之间的整数百分比');
 const next:Snapshot={...snapshot,road:{...factoryRoad(),...snapshot.road},positions:{...snapshot.positions},targets:{...snapshot.targets},selected:{...snapshot.selected}};
 const ctx={...context};
 const groups:Action[][]=[];
 function predict(a:Action){
  const q=a.arguments;
  switch(a.tool){
   case 'set_drive_mode':next.road.mode=q.mode;break;
   case 'set_time':next.road.time=q.time;break;
   case 'set_rain':next.road.rain=q.intensity;break;
   case 'set_wiper':next.road.wiper=q.speed;break;
   case 'set_car_color':ctx.previousPaint=paintIds[next.selected.paint];next.selected.paint=paintIds.indexOf(q.color);break;
   case 'set_window':case 'set_door':{
    const window=a.tool==='set_window',k=window?'window':'door',n=window?q.openRatio:+q.open;
    for(const side of q.side==='both'?['L','R']:[q.side==='driver'?'L':'R']){
     const id=(k+side) as Part;next.positions[id]=next.targets[id]=n;
    }break;
   }
   case 'stop_vehicle':next.speed=0;break;
   case 'start_engine':next.power='on';break;
   case 'stop_engine':next.power='off';break;
   case 'restore_vehicle':next.spread=0;break;
   case 'set_exploded_view':next.spread=q.amount;break;
   case 'return_showroom':next.active=false;break;
   case 'start_test_drive':next.active=true;break;
  }
  ctx.last=a;
 }
 const single=(a:Action)=>({groups:[[a]],message:''});
 const order=(...steps:Action[])=>({groups:steps.map(a=>[a]),message:''});
 function drivePlan(){
  const steps:Action[][]=[];
  if(next.spread)steps.push([restore()]);
  const panels:Action[]=[];
  if(next.positions.doorL||next.positions.doorR||next.targets.doorL||next.targets.doorR)panels.push(action('set_door',{side:'both',open:false}));
  for(const k of ['front','engine'] as const)if(next.positions[k]||next.targets[k])panels.push(partAction(k,0));
  if(panels.length)steps.push(panels);
  if(next.power!=='on')steps.push([engineOn()]);
  steps.push([action('start_test_drive')]);
  return {groups:steps,message:''};
 }
 function clause(input:string):Omit<Plan,'normalized'>{
  let s=input.replace(/^(?:那就|那|先|也|把|将|这个|车子给|再把|再将)+/,'').replace(/(?:一下|一下子|可以吗|吧|呀|吗|谢谢)$/,'');
  // Only resolve a terse follow-up after an explicit question and never
  // silently extend it to another clause or a different part.
  const pending=ctx.pending;
  ctx.pending=undefined;
  if(typeof pending==='object'&&pending){
   if('windowStep' in pending){
    // Only a complete, standalone confirmation or an explicit repetition of
    // the same adjustment can commit the proposal, and only if still current.
    const repeated=pending.to>pending.from?/^(?:再)?(?:开大|开多)一点儿?$/:/^(?:再)?(?:关小|开小)一点儿?$/;
    if(/^(?:确认|确定|确认调整)$/.test(normalized)||repeated.test(normalized)){
     const part=pending.windowStep==='driver'?'windowL':'windowR';
     if(next.positions[part]!==pending.from||next.targets[part]!==pending.from||next.spread)
      return refuse('车况已改变，请重新说出要调的车窗');
     return single(windowAction(pending.windowStep,pending.to));
    }
   }
   if('part' in pending&&/^(?:打开|开|关|关闭|降)(?:到?(?:一半|一点|(?:百分之)?[零一二三四五六七八九十百两〇0-9]+%?))?$/.test(s))
    s=(pending.side==='both'?'全部':sides[pending.side])+(pending.part==='door'?'车门':'车窗')+s;
   if('verb' in pending&&/^(?:副驾|主驾|左|右|全部)?(?:车窗|玻璃|车门|车灯|前大灯|日行灯|尾灯)$/.test(s))
    s=pending.verb+s;
  }
  if(pending==='indicator'&&/^(?:主驾|副驾|左|右|左方|右方|全部)(?:的|那个)?$/.test(s))
   return single(action('set_indicator',{side:sideOf(s),enabled:true}));
  if(/(?:主驾|左)/.test(s)&&/(?:副驾|右)/.test(s)&&!/全部|双侧|都/.test(s))return askSide();
  const last=ctx.last;
  const q=last?.arguments;
  if(/^(?:换成|切到|调到|切换到?|改成|来个|变成)?(?:雨夜|夜雨|下雨的晚上)(?:模式)?$/.test(s)){
   return {groups:[[action('set_time',{time:1}),action('set_rain',{intensity:.91}),action('set_wiper',{speed:'auto'})]],message:''};
  }
  if(/^(?:看看|让我看看|想看看|我想看看|看一下|我想看|让我看)(?:车子?|这辆车)?(?:的)?里面$/.test(s))
   return single(camera(next.active?'inside':'seats'));
  if(/^(?:我想|让我|想)?(?:看看|看一看|查看|看)(?:车的)?(?:发动机|引擎)(?:舱|盖)?$/.test(s)&&!next.spread)
   return next.active?refuse('请先回展厅查看发动机'):order(camera('rear'),partAction('engine',1));
  if(/^(?:进去坐坐|进去坐一坐|坐进去看看|进去坐一下|坐进去体验)$/.test(s))s='坐进去';
  if(/^(?:它|这辆车|这车)?能开$/.test(s)&&/能开吗$/.test(normalized)){
   if(next.active)return refuse('已经在车里了，按 W 可以起步');
   return drivePlan();
  }
  if(/^(?:它|这辆车|车子?|这些零件)?拆了(?:看看|试试)?$/.test(s))s='拆开';
  if(s==='恢复'||s==='恢复一下')return single(restore());
  const drive=roadIntent(s,next.road,last,pending==='wet');
  if(drive==='wet')return refuse('帮你切到湿地模式？','wet');
  if(drive==='wiper')return refuse('雨刮用自动、间歇、低速还是高速？');
  if(drive)return single(drive);
  if(/^(?:改到|改成|换成|我说的是|我要的是)(主驾|副驾)(?:那边|车窗|的车窗)?$/.test(s)){
   if(last?.tool!=='set_window'||!q||q.side==='both')return askObject();
   const side=sideOf(s),i=q.side==='driver'?0:1;
   if(q.side===side)return single(windowAction(side,q.openRatio));
   const to=windowAction(side,q.openRatio);
   if(!ctx.priorWindows||next.positions[i?'windowR':'windowL']!==q.openRatio)return single(to);
   return {groups:[[windowAction(q.side,ctx.priorWindows[i]),to]],message:''};
  }
  if(/(?:雨刮|雨刷|雨量|雨天|下雨|降雨|模式|换档|换挡|升挡|降挡|升档|降档|黄昏|夜晚|远光)/.test(s)&&!/工程|拆解|退出驾驶模式|退出试驾|车灯|远光灯|关闭远光|再开大雨/.test(s))
   return refuse('请明确说出一项驾驶设置');
  if(pending==='vent'&&/^(好|好的|是|是的|行|确认|可以|打开|开吧|通风)$/.test(s))return single(windowAction('driver',.18));
  if(/^(?:有点|有些|真的|车内有点|太)?(?:闷|热)(?:了|得慌)?$/.test(s))return refuse('需要把主驾车窗打开一点吗？','vent');
  if(/(?:风|噪音|声音)(?:有点|太|好|很)大/.test(s)&&!s.includes('音量')){
   const panes=(['driver','passenger'] as const).flatMap((side,i)=>{
    const n=next.positions[i?'windowR':'windowL'];
    return n>0?[windowAction(side,n<=.25?0:n-.25)]:[];
   });
   return panes.length?{groups:[panes],message:''}:refuse('车窗已全部关闭');
  }
  if(/另一(?:侧|边)|换一边|对面也|另外一边|那边也|也一样|一样的开度|照刚才/.test(s)){
   if(!q||!q.side||!last||q.side==='both')return askSide();
   const side=/副驾|主驾|左|右/.test(s)?sideOf(s):q.side==='driver'?'passenger':'driver';
   const op=toggle(s);
   if(op===undefined&&!/也?一样(?:的|的开度)?$|照刚才(?:的)?$|换一边$/.test(s))
    return refuse('没听完整，请说“另一边也一样”或明确左右侧');
   if(last.tool==='set_window'){
    const actual=next.positions[q.side==='driver'?'windowL':'windowR'];
    return single(windowAction(side,op===false?0:actual));
   }
   if(last.tool==='set_door')return single(action('set_door',{side,open:op??q.open}));
   if(last.tool==='set_indicator')return single(action('set_indicator',{side,enabled:op??q.enabled}));
   return askObject();
  }
  if(/^(?:再)?(?:开大|开多|关小|开小)一$/.test(s)&&s===normalized&&last?.tool==='set_window'&&
     (q?.side==='driver'||q?.side==='passenger')&&!next.spread){
   const side:'driver'|'passenger'=q.side;
   const part=side==='driver'?'windowL':'windowR',from=next.positions[part];
   const to=Math.max(0,Math.min(1,Math.round((from+(/小/.test(s)?-.2:.2))*1000)/1000));
   if(next.targets[part]===from&&to!==from&&q.openRatio===from)
    return refuse('没听完整。'+sides[side]+' '+Math.round(from*100)+'% → '+Math.round(to*100)+'%？',{windowStep:side,from,to});
  }
  if(/再(?:开大|开多|打开|开|降|关小|关|小|大|升)|开大一点|开小一点|开多一?点|缩小一点|调大一点|继续开/.test(s)&&!/车门|灯|音量/.test(s)){
   if(!/窗|玻璃/.test(s)&&last?.tool!=='set_window')return askObject();
   const side=/副驾|主驾|左|右|全部/.test(s)?sideOf(s):q?.side??'driver';
   // Keep verb and quantity separate. '一小点' describes magnitude, not
   // direction, and an isolated 一 is usually an unfinished 一点 or 一半.
   const bare=s.replace(/把|将|主驾|副驾|左|右|全部|都|车窗|窗|玻璃|的|再|继续|往/g,'');
   const parts=/^(开大|开多|开小|打开|关闭|关小|缩小|调大|调小|开|关|大|小|降|升)(.*)$/.exec(bare);
   const verb=parts?.[1],arg=parts?.[2]??'';
   const exact=arg.startsWith('到');
   const tail=exact?arg.slice(1):arg;
   const relative=/^(?:一小?点点?儿?|些|一些|点儿?|一点点|一点儿|些许)?$/.test(tail);
   const number=/^(?:(?:百分之)?[零一二三四五六七八九十百两〇\d]+(?:%|成)?|一半|二分之一)$/.test(tail);
   if(!verb||tail==='一'||(!number&&(!relative||exact)))return refuse('开度没听完整，请再说一次');
   const delta=number?ratio(tail):undefined;
   if(number&&!(typeof delta==='number'&&delta>=0&&delta<=1))return refuse('开度需在 0% 到 100% 之间');
   if(exact&&delta!==undefined)return single(windowAction(side,delta));
   const change=(delta??.2)*(/关|小|升/.test(verb)?-1:1);
   const more=(side:Side)=>windowAction(side,Math.max(0,Math.min(1,next.positions[side==='passenger'?'windowR':'windowL']+change)));
   return side==='both'?{groups:[[more('driver'),more('passenger')]],message:''}:single(more(side));
  }
  if(/^(?:它|全部都?|都)?(?:关|关闭)(?:全部|所有|所有部件|所有设备)?$/.test(s)){
   const all=/全部|都|所有/.test(s);
   if(last?.tool==='set_window')return single(windowAction(all?'both':last.arguments.side,0));
   if(last?.tool==='set_door')return single(action('set_door',{side:all?'both':last.arguments.side,open:false}));
   return all?{groups:[shutParts()],message:''}:refuse('想关闭车窗、车门，还是灯光？',{verb:'关闭'});
  }
  if(/刚才.*(?:颜色|车漆)|上一(?:个|种).*颜色|换回去/.test(s)){
   return ctx.previousPaint?single(action('set_car_color',{color:ctx.previousPaint})):refuse('还没有可恢复的车漆颜色','colour');
  }
  if(/(?:恢复|换回|回到|默认)(?:默认|最初|原来)?(?:车身)?(?:颜色|车漆|涂装)/.test(s))return single(action('set_car_color',{color:'red'}));
  if(/轮毂|轮圈|轮辋|座椅|卡钳|缝线|内饰颜色|空气动力套件/.test(s)&&!/看看|查看|观察/.test(s)){
   const n=s.match(/第?([一二三四1234])(?:款|套|号|种)/);
   if(n)return single(action('configure',{key:/座椅/.test(s)?'seatDesign':'wheelDesign',index:numberCN(n[1])-1}));
   const opts:[RegExp,string,string[]][]=[[/卡钳/,'brakes',['黄','红','灰','蓝']],[/座椅|内饰/,'seat',['黑','红','棕','白']],[/轮毂|轮圈|轮辋/,'rim',['银','灰','黑','金']],[/缝线/,'detail',['红','黄','白','灰']],[/空气动力套件/,'accent',['橙','同色','黑','黄']]];
   for(const [re,key,colors] of opts)if(re.test(s)){
    const index=colors.findIndex(k=>s.includes(k));
    if(index>=0)return single(action('configure',{key,index}));
   }
   if(!/亮灯/.test(s))return refuse('请说一个可用的款式或颜色');
  }
  if(/颜色|漆|涂装|红|黄|白|蓝|灰|黑|银|silver/.test(s)&&!/灯|车门|车窗|玻璃|内饰|座椅|轮毂|方向盘/.test(s)){
   const ids=colorWords.map((re,i)=>re.test(s)?i:-1).filter(i=>i>=0);
   if(ids.length!==1||!/换|切|改|涂|变|看|选|用|要|刷|漆|^(经典|赛车|曜石|冰川|海湾|石墨|钛)?[黑红白蓝灰黄银]色?$/.test(s))return refuse('想选哪种车漆？','colour');
   return single(action('set_car_color',{color:paintIds[ids[0]]}));
  }
  if(/音量/.test(s)){
   const value=ratio(s);
   const channel=/引擎|发动机/.test(s)?'engine':/配乐|音乐/.test(s)?'music':/环境/.test(s)?'ambient':/助手/.test(s)?'assistant':'master';
   return typeof value==='number'&&value>=0&&value<=1?single(action('set_volume',{channel,value})):refuse('音量需要 0 到 100 的百分比');
  }
  if(/(?:回|返回|回到|退出|结束|离开)(?:到)?(?:展厅|试驾|驾驶模式|驾驶舱|座舱|车内)|带我回(?:去|来)/.test(s)){
   return order(...(next.active&&next.speed>0?[stop()]:[]),...(next.spread?[restore()]:[]),action('return_showroom'),...(next.active&&next.power!=='off'?[action('stop_engine')]:[]));
  }
  if(/^(?:先)?(?:停下|停车|停住|刹车|停稳|停车吧|减速停车|车停下|停一下车|停到路边)(?:来|车|去)?$/.test(s))return single(stop());
  if(/试驾|兜(?:兜|个)?风|开出去|出发|带我出去|开上公路/.test(s))return drivePlan();
  if(/熄火|关闭(?:发动机|引擎)$|停止(?:发动机|引擎)|引擎熄灭/.test(s))return single(action('stop_engine'));
  if(/听.*(?:声音|引擎|发动机|排气|声浪)|轰(?:一下)?油|轰鸣|升转|踩一脚油门|给点油|声浪/.test(s))return order(...(next.power!=='on'?[engineOn()]:[]),action('rev_engine'));
  if(/启动(?:车辆|汽车|发动机|引擎|车子)|打火|点火|发动车子|打开发动机$|引擎启动|发动机启动/.test(s))return single(engineOn());
  if(/复原|还原|装回|重组|组装|退出拆解|退出工程|恢复原状/.test(s))return single(restore());
  if(/拆解|拆开|分解|是怎么组成|内部结构|里面的?结构|^(?:我想|想|让我)看看(?:[它他]|车子|这辆车|车辆)的?内部$|拆到|工程(?:探索)?模式|展开(?:汽车|整车)|分离零件/.test(s)){
   const amount=ratio(s)??1;
   if(!(amount>=0&&amount<=1))return refuse('拆解比例需在 0% 到 100% 之间');
   return order(...(next.power!=='off'&&!next.active?[action('stop_engine')]:[]),action('set_exploded_view',{amount}));
  }
  if(/看.*风景|观景|看看湖|欣赏风景/.test(s)){
   if(next.active)return single(camera('scenic'));
   const plan=drivePlan();plan.groups.push([camera('scenic')]);return plan;
  }
  if(/坐进去|坐进车里|进车里|上车|坐进驾驶舱/.test(s)){
   const needDoor=!next.active&&next.positions.doorL!==1;
   return order(...(needDoor?[partAction('doorL',1)]:[]),action('enter_cockpit'));
  }
  if(/切换到?车外|车外视角|看(?:看)?车外|看外观|离开车内|跟车|第三人称/.test(s))return single(action('exit_cockpit'));
  if(/驾驶视角|驾驶席|驾驶舱|驾驶室|看内饰|看看内饰|查看内饰|进(?:入)?(?:车内|座舱)|车内视角|第一人称|切到车内|看车内/.test(s))return single(action('enter_cockpit'));
  if(/看|切换|焦点|聚焦|特写|视角|正面|侧面|车尾|车头/.test(s)&&!/(?:打开|关闭|降|升)/.test(s)){
   if(next.spread){
    const name=/轮毂|轮胎/.test(s)?'wheel':/车门/.test(s)?'door':/车窗/.test(s)?'window':/座椅/.test(s)?'seat':/灯/.test(s)?'lights':/车身/.test(s)?'body':/前备/.test(s)?'front':/引擎|发动机/.test(s)?'engine':'';
    if(name)return single(action('focus_component',{part:name+(/door|window/.test(name)?(sideOf(s)==='passenger'?'R':'L'):'')}));
   }
   const view=/车头|正面|前脸/.test(s)?'face':/车尾|后面|尾部|正后/.test(s)?'back':/侧面|侧身/.test(s)?'side':/轮毂|轮圈/.test(s)?'wheel':/座椅/.test(s)?'seats':/全景|整车|全车/.test(s)?'front':'';
   if(view)return single(camera(view));
  }
  const op=toggle(s),side=sideOf(s);
  if(/窗|玻璃|透气|通风/.test(s)){
   if(/开|降/.test(s)&&/关|升/.test(s))return refuse('请只选择打开或关闭');
   if(/(?:开|开到|降到|开了|降)(?:个?一|百(?:分(?:之)?)?|到|个)$|百分(?:之)?$/.test(s))return refuse('开度没听完整，请再说一次');
   if(/(?:窗帘|百叶窗|纱窗|落地窗|橱窗|阳台|推拉窗|浏览器|电脑|应用|微信|屋|房间|页面|桌面|系统|聊天|卧室|房子|厨房|软件|弹窗|屏幕|窗口|视频|电影|电视)/.test(s))return refuse('只支持车辆侧窗');
   if(/门|车灯|舱盖|引擎|发动机/.test(s))return refuse('请用“然后”分开两个操作');
   const amount=ratio(s);
   if(amount!==undefined&&!(amount>=0&&amount<=1))return refuse('开度需在 0% 到 100% 之间');
   if(op===undefined&&amount===undefined)return refuse('要打开还是关闭'+sides[side]+'车窗？',{part:'window',side});
   if(op===false&&amount!==undefined&&amount!==0)return refuse('请说希望保留的车窗开度');
   const generic=!/主驾|副驾|左|右|全部/.test(s);
   const pair=generic&&((/也/.test(s)&&last?.tool==='set_door'&&q?.side==='both')||
     (!op&&next.positions.windowL>0&&next.positions.windowR>0));
   const sameDoor=generic&&/也/.test(s)&&last?.tool==='set_door'&&q?.side==='passenger';
   return single(windowAction(pair?'both':sameDoor?'passenger':side,amount??(op?1:0)));
  }
  if(/(?:门帘|大门|后门|前门锁|车库|房门|冰箱|电梯|家门|门禁|尾门|卧室门|院门|防盗门|教室门|商店|办公室|门店)/.test(s))return refuse('只支持车辆左右车门');
  // A bare “门” is a car door only with an explicit vehicle qualifier
  // or a bare verb. A folded door, valve or other compound is not one.
  if(/门/.test(s)&&!/车门|(?:主驾|副驾|左|右|全部|两扇|这边|那边)(?:这边|那边|侧|的|两扇|的那扇)*门|^(?:我想|想|能|可以|给|把|替我|麻烦|让|打开|关|关闭|开|一下)*门(?:打开|开|关|关闭|了)?$/.test(s))
   return refuse('请指明主驾或副驾车门');
  if(/门|^(?:打开|关|关闭|开)(?:副驾|主驾)$/.test(s)){
   if(/开/.test(s)&&/关/.test(s))return refuse('请只选择打开或关闭');
   if(op===undefined)return refuse('想打开还是关闭'+sides[side]+'车门？',{part:'door',side});
   if(/半|一点|百分|[%0-9]|几度/.test(s))return refuse('车门支持完全打开或关闭');
   return single(action('set_door',{side,open:op}));
  }
  if(/前舱|前备箱|前盖|行李箱|引擎盖|后盖|发动机(?:舱|盖)|动力舱|后舱/.test(s)&&op!==undefined)
   return single(action('set_cover',{cover:/前|行李/.test(s)?'front':'engine',open:op}));
  if(/灯|双闪/.test(s)&&op!==undefined){
   if(/转向|转弯|双闪|闪灯/.test(s)){
    if(op&&!/主驾|副驾|左|右|全部|双闪/.test(s))return refuse('要打开哪一边的转向灯？','indicator');
    return single(action('set_indicator',{side:/双闪/.test(s)||(!op&&!/主驾|副驾|左|右/.test(s))?'both':side,enabled:op}));
   }
   if(/日行|日间/.test(s))return single(action('set_drl',{enabled:op}));
   if(/尾灯|后灯/.test(s))return single(action('set_tail',{enabled:op}));
   if(/雾灯|车内灯|阅读灯|远光灯|氛围灯/.test(s))return refuse('当前没有独立的这组灯');
   if(/车灯|头灯|大灯|前灯|近光|灯光|^(打开|关闭|开|关)灯$/.test(s))return single(action('set_headlights',{enabled:op}));
  }
  if(/^(打开|开)$/.test(s))return refuse('想打开车窗、车门，还是灯光？',{verb:'打开'});
  if(/^都打开$/.test(s))return askObject();
  return refuse('没听清，请试试“主驾车窗开一半”');
 }
 // Validate the complete utterance before dispatching the first operation.
 const text=normalized.replace(/^(开|关)(?=车门和|车窗和)/,word=>word==='开'?'打开':'关闭').replace(/(打开|关闭)([^，]+?)(?:和|及)(?=(?:车门|车窗|车灯|尾灯|日行灯|前备箱|引擎盖))/g,'$1$2同时$1');
 const joined=text.replace(/(车窗|车门|雨刮器?|大灯|车灯)(打开|关闭|开到一半|开一半)?(?=切换到?(?:湿地|舒适|运动|赛道|纯电|混动|性能|排位|自动|手动|黄昏|夜晚|夜间|白天))/g,'$1$2，');
 const items=joined.split(/(，?(?:然后|接着|之后|接下来|再帮我|再把|并且|同时|顺便|并|再(?=打开|关闭|坐|启动|切换|让|带|停|熄火|开门|关门))，?|，)/g).filter(Boolean);
 let parallel=false;
 for(const piece of items){
  if(/^(?:，|然后|接着|之后|接下来|再帮我|再把|并且|同时|顺便|并|再)+$/.test(piece)){
   parallel=/同时|并/.test(piece);continue;
  }
  const item=clause(piece);
  if(!item.groups.length)return rejected(item.message,items.length===1?item.pending:undefined);
  for(const group of item.groups){
   for(const a of group){
    const bad=validate(a);if(bad)return rejected(bad);
    predict(a);
   }
   const prior=groups[groups.length-1];
   if(prior&&parallel&&group.every(a=>['set_window','set_door','set_headlights','set_car_color','configure','set_cover','set_drl','set_tail','set_drive_mode','set_time','set_rain','set_wiper'].includes(a.tool)&&
      prior.every(prev=>prev.tool!==a.tool&&!(['set_headlights','set_tail'].includes(prev.tool)&&['set_headlights','set_tail'].includes(a.tool))&&/^set_|^configure/.test(prev.tool)))){
     prior.push(...group);
   }else groups.push(group);
   parallel=false;
  }
 }
 return groups.length?{normalized,groups,message:''}:rejected('请说出想操作的对象');
}
