// Export the same action schema, cues, transitions, and takes used by Vite.
// Node 24 understands erasable TypeScript and resolves the local .ts imports.
import {writeFileSync} from 'node:fs';
import {schema,validate,configDefaults,partNames} from '../vehicle.ts';
import {lines} from '../dialogue.ts';
import {experience,sprint,cuts38,cuts115} from '../score.ts';
import {stages} from '../ride.ts';
function save(name,data){
 writeFileSync(new URL('../docs/'+name,import.meta.url),typeof data==='string'?data:JSON.stringify(data,null,2)+'\n');
}
save('TOOL_REGISTRY.json',{schema,configDefaults,partNames});
const ticks=s=>'`'+s+'`';
const table=Object.entries(schema).map(([key,[label,args,pre]])=>{
 const fields=Object.entries(args).map(([arg,r])=>ticks(arg)+' '+(Array.isArray(r)?r.join(' / '):r)).join('<br>');
 return '|'+[ticks(key),label,fields||'无',pre].join('|')+'|';
});
save('TOOL_REGISTRY.md',['# 车辆工具注册表','',
'共 '+table.length+' 个工具。源定义见 [vehicle.ts](../vehicle.ts)，可机读版本见 [TOOL_REGISTRY.json](TOOL_REGISTRY.json)。交互端只能提交注册的名称和明确列出的参数。程序拒绝额外字段、缺失字段、非有限数字、越界索引和跨场景机位。','',
'|工具|功能|参数与合法值|执行前检查|','|---|---|---|---|',...table,'',
'## 调用约定','',
'左右均以驾驶员面向车头为准。driver 是主驾，passenger 是副驾，both 同时操作两侧。openRatio 代表车窗已打开的比例，0 为全关，1 为全开。amount 代表拆解比例。主灯联动尾灯，单独切换转向灯会取消另一侧，双闪须传 both。','',
'configure 使用从零开始的整数。paint 为 0–6，seatDesign 为 0–2，wheelDesign、rim、brakes、accent、seat 和 detail 为 0–3。座椅保持原车结构时，额外缝线色板隐藏。','',
'set_time 和 set_rain 的参数范围是 0–1。时段从白天经过黄昏进入夜晚，雨量为零时停止降雨。shift_gear 的 up 对应右拨片，down 对应左拨片。超转、转速过低或越界时可能拒绝。','',
'start_test_drive 还要求已点火。行驶中禁止开门、舱盖、熄火或空挡升转。engine 代表后动力舱盖，front 是前备箱。车辆不含单独的常规后备箱。','',
'示例将主驾车窗降至一半。','','```json',JSON.stringify({tool:'set_window',arguments:{side:'driver',openRatio:.5}},null,2),'```','',
'结果包含 ok 和 message，可带 cancelled 或 unchanged。动作在状态达到目标时完成，取消或超时会停止后续步骤。可用 node tests/export-spec.mjs 从源码重建本表与分镜。',''].join('\n'));
const edition=(length,chapters,cuts=[])=>({length,chapters,cuts});
const full=edition(115,experience,cuts115),quick=edition(38,sprint,cuts38);
const sheets={full,quick};
const rows=c=>c.chapters.flatMap(x=>x.events);
const dialogue=Object.fromEntries(Object.values(sheets).flatMap(rows).filter(e=>e.voice).map(e=>[e.voice,lines[e.voice]]));
const rounded=n=>Number(n.toFixed(4));
const show=s=>s==null?'—':rounded(s);
const titles={115:'完整展示',38:'精彩速览'};
const speechCount={115:13,38:9};
const fx={belt:'驾驶位安全带锁扣',chime:'迎宾声',instrument:'仪表上电自检',arrival:'短转场',
 photo:'开启实时摄影',shutter:'快门反馈，不下载文件',release:'退出摄影',lock:'机构扣合',catch:'完全展开反馈',
 gallery:'切回展厅，关闭试驾',bridgeCut:'右手特写内省略隧道中段 '+stages.matchCut+' 米',restart:'回到入口前，为首帧预留 0.5 秒'};
for(const [key,{length,chapters,cuts}] of Object.entries(sheets)){
 const intro=length===115?'入座后从起步连续行驶至隧道外。':'开场、湖畔和结尾是三个行车段。纯净版使用相同动作，关闭配乐、对白、宣传字幕及演示波形。';
 const body=['# AURORA EXPERIENCE 3.0 / '+length+' 秒'+titles[length],'',
 '由 [编排](../score.ts) 生成。另见 [时间轴数据](TIMELINE.json)。秒数自本版放映开始计算。'+intro,'',
 '展示不请求麦克风。动作须满足前置条件和依赖。入点表示最早允许触发的时间。章末核对事件和车辆状态，超时则退出展示，恢复展厅。','',
 '|章|时段 / 秒|标题|目标|','|---|---|---|---|',
 ...chapters.map((c,i)=>'|'+[String(i+1).padStart(2,'0'),c.start+'–'+c.end,c.title+' · '+c.cn,c.goal].join('|')+'|'),''];
 const seen=new Set();
 let last=0,voices=0;
 for(const [i,c] of chapters.entries()){
  if(c.start!==last||c.end<=c.start)throw Error(key+' clock '+c.id);
  last=c.end;
  body.push('## '+String(i+1).padStart(2,'0')+'　'+c.title+' / '+c.cn,'',
   '入场条件为'+c.needs+'。本章限时 '+c.limit+' 秒。','',
   '|秒|起始镜头|终点镜头|移动时长 / 秒|','|---|---|---|---|');
  for(const [j,[at,l,r,sec]] of c.shots.entries())body.push('|'+[at,l,r,show(sec??(c.shots[j+1]?.[0]??c.end)-at)].join('|')+'|');
  if(!c.shots.length)body.push('|'+c.start+'|驾驶员眼点|随路况与手部动作调整|'+(c.end-c.start)+'|');
  body.push('','|秒|事件|对白、动作或声音|允许执行 / 秒|依赖完成|','|---|---|---|---|---|');
  for(const e of [...c.events].sort((a,b)=>a.at-b.at)){
   if(seen.has(e.id)||e.after?.some(x=>!seen.has(x))||e.at<c.start||e.at>=c.end)throw Error(e.id);
   seen.add(e.id);
   const items=[];
   if(e.voice){
    const [role,text,sec]=lines[e.voice];
    items.push((role==='driver'?'驾驶者':'AURORA')+'「'+text+'」 · '+sec+' 秒');voices++;
   }
   for(const a of e.acts??[]){
    if(validate(a))throw Error(a.tool);
    items.push(schema[a.tool][0]+' '+ticks(a.tool+(Object.keys(a.arguments).length?' '+JSON.stringify(a.arguments):'')));
   }
   if(e.place){
    const [m,s,g,l,w]=e.place;
    items.push('起始位置 '+m+' m，'+s+' m/s，M'+g+'，横向 '+(l??-1.53)+' m，湿度 '+(w??0));
   }
   if(e.fx)items.push(fx[e.fx]);
   if(e.motionScale)items.push('动作时长 × '+e.motionScale);
   if(e.assemblyMs)items.push('机构行程 '+e.assemblyMs+' ms');
   if(e.pairDelay)items.push('右门延迟 '+e.pairDelay+' ms');
   if(!items.length||items.some(x=>!x))throw Error(e.id);
   body.push('|'+[show(e.at),ticks(e.id),items.join('<br>'),e.dispatch?.length?e.dispatch.join(' → '):show(e.at),e.after?.join('、')||'—'].join('|')+'|');
  }
  body.push('');
 }
 if(last!==length||voices!==speechCount[length])throw Error(key+' coverage');
 body.push('## 转场与接管','',cuts.length?'压暗的中心点 / 单边秒数依次为 '+cuts.map(([t,w])=>t+' / '+w).join('，')+'。':'全程无切镜。','',
  '放映结束或按 Esc 后恢复进入前的展厅状态。使用 T 或 Shift + T 可直接回放，播放中用 R 重播。','');
 save('SCRIPT_'+length+'.md',body.join('\n'));
 console.log(key,length,chapters.length,'chapters,',seen.size,'events,',voices,'lines');
}
save('TIMELINE.json',{units:'seconds',clock:'tour.tick',lines:dialogue,...sheets});
console.log(table.length,'tools exported.');
