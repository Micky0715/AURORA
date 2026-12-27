import {action,type Action} from './vehicle.ts';
import {type RoadSettings,type DriveMode,type Wiper} from './road-state.ts';

const motor:Record<string,DriveMode>={纯电:'electric',电动:'electric',混合动力:'hybrid',混动:'hybrid',性能:'performance',高性能:'performance',排位:'qualifying',排位赛:'qualifying',electric:'electric',hybrid:'hybrid',performance:'performance',qualifying:'qualifying',舒适:'comfort',运动:'sport',赛道:'race',湿地:'wet',湿滑:'wet',雨天:'wet',comfort:'comfort',sport:'sport',race:'race',wet:'wet'};
const stops=/^(?:停|暂停|停下|停了|停掉|停一下|停止|关|关闭|关了|收了)$/;
const increase=/^(?:再)?(?:调|加|变|下)?(?:大|强|多)(?:一?点儿?|一点点|一些|些)$/;
const decrease=/^(?:再)?(?:调|减|变|下)?(?:小|弱|少)(?:一?点儿?|一点点|一些|些)$/;
const faster=/^(?:再)?(?:快|调快|快上|加快)(?:一?点儿?|一点点|一些|些)?$/;
const slower=/^(?:再)?(?:慢|调慢|放慢|慢上)(?:一?点儿?|一点点|一些|些)?$/;
const gears:Wiper[]=['off','intermittent','low','high'];
const rain=(intensity:number)=>action('set_rain',{intensity:Math.round(Math.min(1,Math.max(0,intensity))*100)/100});
const time=(time:number)=>action('set_time',{time:Math.min(1,Math.max(0,time))});
const wiper=(speed:Wiper)=>action('set_wiper',{speed});
const mode=(mode:DriveMode)=>action('set_drive_mode',{mode});
const request=/^(?:请|我想(?:体验|试试|看看|换)?|让我|用|换成|切到|调成|打开|试试|切换到?|转到|设为|调到|换到|进入|选择|启动|改成|来个|换个|启用|变成|恢复|返回|改为|设置为|转为|看看|给我)*(?:驾驶|动力)?/;

export function roadIntent(input:string,road:RoadSettings,last?:Action,askWet=false):Action|'wet'|'wiper'|undefined{
 const s=input.replace(/(?:一点点儿?|一丢丢)$/,'一点').replace(/(?:一点儿|点儿)/g,'一点').replace(/^一点一点/,'一点');
 if(askWet&&/^(好|好的|行|确认|可以|切换|是|嗯|好啊|就这样|试试)$/.test(s))return mode('wet');
 if(/^(?:(?:现在|当前|我|车子|车辆|这辆车|咱们|我们|在用|用的|开着|开|是|的|处于|用)+)?(?:什么|哪个|哪种|哪一个)(?:驾驶|动力)?模式$/.test(s))return action('get_drive_mode');
 const bare=s.replace(request,'').replace(/了$/,'');
 const m=/^(舒适|运动|赛道|湿地|湿滑|雨天|纯电|电动|混动|混合动力|性能|高性能|排位|排位赛|electric|hybrid|performance|qualifying|comfort|sport|race|wet)(?:驾驶|动力)?模式$/.exec(bare)??/^(electric|hybrid|performance|qualifying|comfort|sport|race|wet)$/.exec(bare);
 if(m)return mode(motor[m[1]]);
 if(/^(?:自动|手动)(?:挡|档|模式|换挡|换档|驾驶模式|变速箱)$/.test(bare))return action('set_transmission',{mode:bare.startsWith('手')?'manual':'auto'});
 if(/^(?:拨片|右拨片|右手拨片|向上|再)?(?:升|加|进)(?:高|一|个|一个|一格)?[挡档]$|^高一[挡档]$/.test(bare))return action('shift_gear',{direction:'up'});
 if(/^(?:拨片|左拨片|左手拨片|向下|再)?(?:降|减|退)(?:低|一|个|一个|一格)?[挡档]$|^低一[挡档]$/.test(bare))return action('shift_gear',{direction:'down'});
 if(/^(?:打开|开|开一下|切换到?|切到|换成|用|调到|切回|换回|换到|启用|变成|恢复)?(?:车灯|前灯|大灯)?[远近]光灯?$/.test(s))return action('set_beam',{beam:s.includes('远')?'high':'low'});
 if(/^关闭远光灯?$/.test(s))return action('set_beam',{beam:'low'});
 if(/^关闭近光灯?$/.test(s))return action('set_headlights',{enabled:false});
 const sky=bare.replace(/(?:的样子|的效果|场景|风景|景色|模式|时分|的景色)$/,'');
 if(/^(?:白天|日间|白昼|下午|白日|晴天白天)$/.test(sky))return time(0);
 if(/^(?:黄昏|傍晚|夕阳|日落|落日|暮色|日暮|晚霞)$/.test(sky))return time(.5);
 if(/^(?:夜间|晚上|夜晚|夜景|入夜|黑夜|深夜|夜色|夜里|天黑)$/.test(sky))return time(1);
 if(/^(?:(?:让|把)?天(?:色|空)?|环境|光线)(?:变|调|再)?(?:黑|暗)(?:一?点|一点点|一些)$/.test(s))return time(road.time+.25);
 if(/^(?:(?:让|把)?天(?:色|空)?|环境|光线)(?:变|调|再)?亮(?:一?点|一点点|一些)$/.test(s))return time(road.time-.25);
 const blade=/(?:雨刮器?|雨刷器?|刮水器|雨挂器|雨瓜器)/;
 if(blade.test(s)||last?.tool==='set_wiper'&&(faster.test(s)||slower.test(s)||stops.test(s))){
  const arg=s.replace(blade,'').replace(/^调到|^切到|^切换到?|^设置为|^设为|^换成|^改成|^开到|^启用/,'').replace(/模式|档|挡|速度/g,'').replace(/^(?=打开.+)打开/,'');
  if(stops.test(arg))return wiper('off');
  if(/^(?:自动|感应|智能)$/.test(arg))return wiper('auto');
  if(/^(?:慢速|低速|低|开|打开|启动|刮起来|开始)$/.test(arg))return wiper('low');
  if(/^(?:高速|快速|高|最快|最大)$/.test(arg))return wiper('high');
  if(/^(?:间歇|间隔|最低|最慢)$/.test(arg))return wiper('intermittent');
  if(faster.test(arg)||slower.test(arg)){
   const current=road.wiper==='auto'?(road.rain>.6?3:road.rain>.3?2:road.rain>0?1:0):gears.indexOf(road.wiper);
   return wiper(gears[Math.min(3,Math.max(0,current+(faster.test(arg)?1:-1)))]);
  }
  return 'wiper';
 }
 if(/^(?:这场|外面的|这|外边的)?雨(?:下得|下的|下|量)?(?:有点|有些|太|好|很|挺|真)大(?:了|啊)?$/.test(s))return 'wet';
 if(/^(?:来|下|开始|打开|模拟|切换到?|切到|开始下|再来|再下|想要|我想要)(?:一点|点|一场|点小|些|一些|点儿)?(?:小雨|雨|雨天|下雨|降雨)(?:天|模式)?$|^让它下雨$/.test(s))return rain(s.includes('小雨')?.21:.4);
 if(/^(?:来|来场|来点|一场|来一场|下|下点|打开|切换到?|换成|变成|调成|切到|再下|开始下|模拟)?(?:大雨|中雨|小雨|暴雨|毛毛雨|细雨|瓢泼大雨)(?:模式)?$/.test(s))return rain(/暴|瓢/.test(s)?1:/小|毛|细/.test(s)?.21:/中/.test(s)?.5:.85);
 if(/^(?:停止|停|关闭|取消|暂停|停下|停掉)(?:下雨|降雨|雨|雨天)$|^雨(?:停|停了|停止|关掉|停一下|关闭|收了)$|^(?:恢复|切换到?|切到|换成)晴天$/.test(s))return rain(0);
 const relative=s.replace(/^(?:让)?(?:雨量|降雨量?|雨势|雨)(?:下得|下的|下|调得)?/,'');
 if(last?.tool==='set_rain'||relative!==s){
  if(stops.test(relative))return rain(0);
  if(increase.test(relative))return rain(road.rain+.32);
  if(decrease.test(relative))return rain(road.rain-.25);
 }
 const pct=/^(?:雨量|雨|降雨量?)(?:调到|改成|到|调为|设为)?(\d{1,3})%$/.exec(s);
 if(pct&&Number(pct[1])<=100)return rain(Number(pct[1])*.01);
}
