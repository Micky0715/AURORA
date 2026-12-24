// Regenerate the registry and both cue sheets from the same TypeScript
// sources used by the Vite build. Node 24+, no dependencies.
import {readFileSync,writeFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import {schema,validate,configDefaults,partNames} from '../vehicle.ts';
import {lines} from '../dialogue.ts';
const source=readFileSync(new URL('../score.ts',import.meta.url),'utf8');
const code=stripTypeScriptTypes(source,{mode:'strip'}).replace("'./vehicle'","'"+new URL('../vehicle.ts',import.meta.url).href+"'");
const {experience,sprint,cuts45,cuts90}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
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
'configure 使用从零开始的整数。paint 为 0–5，seatDesign 为 0–2，wheelDesign、rim、brakes、accent、seat 和 detail 为 0–3。座椅保持原车结构时，额外缝线色板隐藏。','',
'start_test_drive 还要求已点火。行驶中禁止开门、舱盖、熄火或空挡升转。engine 代表后动力舱盖，front 是前备箱。车辆不含单独的常规后备箱。','',
'示例将主驾车窗降至一半。','','```json',JSON.stringify({tool:'set_window',arguments:{side:'driver',openRatio:.5}},null,2),'```','',
'结果包含 ok 和 message，可带 cancelled 或 unchanged。动作在状态达到目标时完成，取消或超时会停止后续步骤。可用 node tests/export-spec.mjs 从源码重建本表与分镜。',''].join('\n'));
save('TIMELINE.json',{units:'seconds',clock:'tour.tick',lines,full:{length:90,chapters:experience,cuts:cuts90},quick:{length:45,chapters:sprint,cuts:cuts45}});
const fx={belt:'座舱安全带锁扣',chime:'解锁迎宾声',instrument:'仪表上电自检，1.25 秒转速扫表'};
const desc={
 wake:'暗场中出现 AURORA。镜头从灯眉后拉到整车，日行灯按左右顺序亮起。',
 design:'前侧绕至侧面，用亮暗车漆对照肩线和门板。近景轮毂变换，落到尾翼和灯带。',
 interaction:'先看左右门，再对准玻璃上沿。前备箱盖与动力舱盖分别打开，灯光切换，部件回到闭合状态。',
 assembly:'机位升高，拉到足以容纳全部零件的位置。真实组件分组展开，强调动力舱盖，复原后再入座。',
 enter:'靠近主驾驶位，经过门框转入座舱。先听关门和安全带锁扣，再看仪表自检。',
 ignition:'下辐启动标识亮起，转速短暂上冲后回落。停稳状态下升转，配乐让位给发动机。',
 drive:'经压暗转场到同一驾驶席。湖畔加速、升挡、短暂跟车，回到驾驶位。',
 intelligence:'视线转向侧窗。左窗开至 50%，再增加 20 个百分点，右窗复制左窗的实际开度。',
 turn:'等待制动完成。低音量保留座舱环境，画面显示「接下来，交给你了。」。到片尾才开放三条示例、语音、试驾、展厅和重播。'
};
for(const [length,sheet,cuts] of [[90,experience,cuts90],[45,sprint,cuts45]]){
 const body=['# AURORA EXPERIENCE / '+length+' 秒'+(length===90?'完整版':'快速版'),'',
 '这份执行稿与 [时间轴](TIMELINE.json)、[编排源文件](../score.ts) 同源。秒数为绝对入点。对白来自双人预录，屏幕明确标为「预设语音演示」。驾驶者说出的文本会进入与手动语音相同的解析器。整个展示不请求麦克风。','',
 '动作依赖执行结果，表中时刻为最早可触发点。每章只有在全部事件和终态验证通过后才放行。超时会终止并恢复展厅。每次切镜采用实景运镜或短暂压暗。','',
 '|章|时段 / 秒|标题|目标|','|---|---|---|---|',
 ...sheet.map((c,i)=>'|'+[String(i+1).padStart(2,'0'),c.start+'–'+c.end,c.title+' · '+c.cn,c.goal].join('|')+'|'),''];
 const seen=new Set();
 for(const [i,c] of sheet.entries()){
  body.push('## '+String(i+1).padStart(2,'0')+'　'+c.title+' / '+c.cn,'',desc[c.id]+(length===45&&c.id==='drive'?' 在左窗侧看镜头中执行一条真实的半开动作。':''),'',
  '入场要求为'+c.needs+'。本章最长等待至开场后 '+c.limit+' 秒。','',
  '|秒|起始镜头|终点镜头|移动时长 / 秒|','|---|---|---|---|');
  for(const [j,[at,l,r,sec]] of c.shots.entries())body.push('|'+[at,l,r,Number((sec??(c.shots[j+1]?.[0]??c.end)-at).toFixed(3))].join('|')+'|');
  if(c.shots.length===0)body.push('|'+c.start+'|驾驶员眼点|侧看与回正由引导曲线控制|'+(c.end-c.start)+'|');
  body.push('','|秒|事件|对白、动作或声音|最早执行时间 / 秒|依赖完成|','|---|---|---|---|---|');
  for(const e of [...c.events].sort((a,b)=>a.at-b.at)){
   if(seen.has(e.id)||e.after?.some(x=>!seen.has(x)))throw Error(e.id);
   seen.add(e.id);
   let prose='';
   if(e.voice){const [role,text,sec]=lines[e.voice];prose=(role==='driver'?'驾驶者':'AURORA')+'「'+text+'」 · '+sec+' 秒';}
   else if(e.acts)prose=e.acts.map(a=>{if(validate(a))throw Error(a.tool);return schema[a.tool][0]+' '+ticks(a.tool+(Object.keys(a.arguments).length?' '+JSON.stringify(a.arguments):''));}).join('<br>');
   else prose=fx[e.fx];
   body.push('|'+[e.at,ticks(e.id),prose,e.dispatch?.length?e.dispatch.join(' → '):e.at,e.after?.join('、')||'—'].join('|')+'|');
  }
  body.push('');
 }
 body.push('## 转场与接管','','各次压暗的中心点 / 单边秒数依次为 '+cuts.map(([t,w])=>t+' / '+w).join('，')+'。','',
 '所有驾驶中的位置与车速来自道路积分器。制动、怠速、恢复手动控制都经过车辆状态。片尾确认静止后，示例指令和接管界面保留在浏览器。视频文件在同一时间轴结尾收束，交互入口见网页。','',
 '自动展示的配音使用两种本项目生成的普通话声线。长句发音不够清楚，工程段以动作和「机械结构」进度说明为主，完整版配简短「好的」。交接段说「车辆已停稳」，「接下来，交给你了」作为画面文案。个别音节带口音。','');
 save('SCRIPT_'+length+'.md',body.join('\n'));
}
console.log('Wrote registry and timeline documents.',experience.length,sprint.length);