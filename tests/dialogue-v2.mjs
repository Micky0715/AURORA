// Pure controller checks. Does not open a microphone or exercise WebGL.
// node tests/dialogue-v2.mjs [--recordings]
import {Vehicle,action as A} from '../vehicle.ts';
import {Assistant} from '../assistant.ts';
import {lines} from '../dialogue.ts';
import {isDeepStrictEqual as same} from 'node:util';
import {writeFileSync,readFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
const dir=new URL('../docs/v2/',import.meta.url);
mkdirSync(dir,{recursive:true});
const R=process.argv.includes('--recordings');
const rows=[];
const glass=(openRatio,side='driver')=>A('set_window',{side,openRatio});
const door=(side,open=true)=>A('set_door',{side,open});
const mode=mode=>A('set_drive_mode',{mode});
const time=time=>A('set_time',{time});
const rain=intensity=>A('set_rain',{intensity});
const wiper=speed=>A('set_wiper',{speed});
const gear=mode=>A('set_transmission',{mode});
const move=direction=>A('shift_gear',{direction});
const beam=beam=>A('set_beam',{beam});
const paint=color=>A('set_car_color',{color});
const on={power:'on'},drive={...on,active:true,gear:4,speed:22,view:'inside'};
const item=(text,expect,start={},context={},fail=false,record)=>rows.push({text,expect:Array.isArray(expect)?expect:[expect],start,context,fail,record});
const both='both',left='driver',right='passenger';
const cues={
 black:[paint('black')],doors:[door(both)],panes:[glass(.5,both),{doorL:1,doorR:1},{last:door(both)}],
 engineering:[A('set_exploded_view',{amount:1})],
 enter:[[door(left),A('enter_cockpit')]],start:[A('start_engine')],
 rev:[A('rev_engine'),on],drive:[A('start_test_drive'),on],
 half:[glass(.5),drive],more:[glass(.7),{...drive,windowL:.5},{last:glass(.5)}],
 match:[glass(.7,right),{...drive,windowL:.7},{last:glass(.7)}],
 sport:[[glass(0,both),mode('sport')],{...drive,windowL:.7,windowR:.7},{last:glass(.7,right)}],
 night:[time(1),drive],rain:[rain(.4),drive],heavier:[rain(.72),{...drive,rain:.4},{last:rain(.4)}]
};
if(R){
 for(const r of JSON.parse(readFileSync(new URL('recorded.json',dir))).runs){
  const [target,start,context]=cues[r.clip];item(r.text,target,start,context,false,r);
 }
}else{
 for(const [k,settings] of Object.entries(cues))item(lines[k][1],...settings);
 for(const [name,id] of Object.entries({舒适:'comfort',运动:'sport',赛道:'race',湿地:'wet'}))
  for(const prefix of ['切换','切换到','换成','打开','选择','改为','进入'])item(prefix+name+'模式',mode(id),drive);
 for(const s of ['现在是什么模式','当前是什么模式','现在用的什么模式','哪个动力模式'])item(s,A('get_drive_mode'),drive);
 for(const [n,t] of [['黄昏',.5],['傍晚',.5],['白天',0],['日间',0],['夜间',1],['夜晚',1],['晚上',1]]){
  for(const a of ['切换到','恢复','看看'])item(a+n,time(t),drive);
 }
 item('天黑一点',time(.25),drive);item('天再暗一点',time(.75),{...drive,time:.5});item('天亮一点',time(.75),{...drive,time:1});
 for(const [s,level] of [['来点雨',.4],['来一点雨',.4],['来点儿雨',.4],['开始下雨',.4],['开始降雨',.4],['下大雨',.85],['下暴雨',1],['下小雨',.21],['下中雨',.5],['大雨',.85],['雨量调到65%',.65],['雨再大一点',.72],['雨小一点',.15],['雨再小一点',.15],['停止下雨',0],['停止降雨',0],['雨停了',0],['恢复晴天',0]])item(s,rain(level),{...drive,rain:.4});
 for(const [s,n] of [['再大一点',.72],['小一点',.15],['停吧',0],['再小一些',.15],['再强一点',.72]])item(s,rain(n),{...drive,rain:.4},{last:rain(.4)});
 for(const [s,n] of [['打开雨刮器','low'],['雨刮器慢一点','intermittent'],['雨刮器快一点','high'],['切换自动雨刮','auto'],['关闭雨刮器','off'],['高速雨刷','high'],['雨刮切到低速','low'],['间歇雨刮','intermittent'],['雨刮器自动','auto'],['关掉雨刷','off'],['切换到自动雨刷','auto'],['启动雨刮','low']])item(s,wiper(n),{...drive,wiper:'low'});
 for(const [s,n] of [['快一点','high'],['再慢一点','intermittent'],['停吧','off']])item(s,wiper(n),{...drive,wiper:'low'},{last:wiper('low')});
 for(const s of ['雨有点大了','雨太大了','外面的雨下得太大了'])item(s,[],drive,{},true);
 for(const s of ['好','可以','行','嗯','确认'])item(s,mode('wet'),drive,{pending:'wet'});
 for(const s of ['升挡','升一挡','右手拨片升挡','升一档','加一挡'])item(s,move('up'),drive);
 for(const s of ['降挡','降一档','左手拨片降挡','退一挡','降一个挡'])item(s,move('down'),drive);
 for(const x of ['手动','自动'])for(const y of ['挡','档','换挡','换档','模式'])item('切换'+x+y,gear(x==='自动'?'auto':'manual'),drive);
 for(const s of ['切换近光灯','切到近光','换成近光','关闭远光灯','打开近光灯'])item(s,beam('low'),drive);
 for(const s of ['打开远光灯','远光灯','切到远光','换成远光'])item(s,beam('high'),drive);
 item('打开车灯',A('set_headlights',{enabled:true}),drive);
 item('把车窗关上切换运动模式',[glass(0,both),mode('sport')],{...drive,windowL:.5,windowR:.5});
 item('我想做进去',[door(left),A('enter_cockpit')]);
 item('不是我想做进去',[],{}, {},true);
 item('我想回去了',[A('stop_vehicle'),A('return_showroom'),A('stop_engine')],drive);
 item('风太大了',[glass(.45),glass(.25,right)],{...drive,windowL:.7,windowR:.5});
 item('不对，是右边',[glass(0),glass(.5,right)],{windowL:.5},{priorWindows:[0,0],last:glass(.5)});
 item('右边也一样',glass(.7,right),{windowL:.7},{last:glass(.7)});
 item('全部关上',glass(0,both),{windowL:.7,windowR:.7},{last:glass(.7,right)});
 item('还是刚才那个颜色吧',paint('red'),{paint:5},{last:paint('black'),previousPaint:'red'});
 item('来点雨，然后再大一点',[rain(.4),rain(.72)],drive);
 item('切换运动模式，同时打开雨刮器',[mode('sport'),wiper('low')],drive);
 item('关闭两边车窗，切换到湿地模式，再切换到黄昏',[glass(0,both),mode('wet'),time(.5)],drive);
 item('打开车门',door(left),drive,{},true);
 item('降挡',move('down'),{...drive,gear:1},{},true);
 item('升挡',move('up'),{...drive,gear:8},{},true);
 item('升一挡',move('up'),{}, {},true);
 for(const s of ['不要打开雨刮器','不用开灯','不用切换赛道模式','他刚才说下大雨','为什么开车窗','来大鱼','雨量调到110%','雨刮器','升四挡','降十档','不要降挡','不要切换到夜间','雨量调到-2%','再开大一','切换到飞行模式','把门锁上','朋友说打开远光灯','我没说要打开车窗','开一半','今天会下雨吗','车窗','随便聊聊','好','带我到机场','大雨或者中雨','来点雨，再打开天窗','打开一半车门','一样','打开后座车窗','打开天窗','车窗开200%'])item(s,[],drive,{},true);
}

function bench(start={},ctx={}){
 const v=new Vehicle(),s={speed:0,gear:1,rpm:950,scenic:false,external:false,active:false,paused:false,gas:0,brake:0,spread:0,view:'front',...start};
 for(const k in start)for(const o of [v.positions,v.targets,v.road,v.selected])if(k in o)o[k]=start[k];
 let braking=false,shift=0;
 v.restorePower(s.power==='on');
 v.connect({motion:()=>s,view:()=>s.view,settled:()=>true,stopCamera(){},camera:id=>s.view=id,
   focus:()=>true,spread:()=>s.spread,explode:n=>s.spread=n,paint:(key,index)=>v.selected[key]=index,part(){},
   drive:on=>{s.active=on;s.view=on?'inside':'front';},event(){},brake:on=>braking=on,
   paddle:dir=>{if(s.gear+dir<1||s.gear+dir>8)return '已到挡位边界';shift=dir*12;return '';},shifting:()=>!!shift});
 const feedback=[];
 const assistant=new Assistant(v,e=>{if(e.cue)feedback.push(e.cue)});
 assistant.setContext(ctx);
 const step=async()=>{if(braking)s.speed=Math.max(0,s.speed-.25);
  if(shift){const sign=Math.sign(shift);shift-=sign;if(!shift)s.gear+=sign;}
  v.step(20);await Promise.resolve();
 };
 const run=async text=>{
  const now=performance.now();
  let result,ticks=0;
  assistant.executeText(text).then(x=>result=x);
  for(;!result&&ticks<750;ticks++)await step();
  if(!result)throw Error(text);
  return {result,ticks,ms:+(performance.now()-now).toFixed(4)};
 };
 return {assistant,v,step,run,feedback};
}
const results=[];
for(const {expect,text,start,context,fail,record} of rows){
 const {v,run,feedback}=bench(start,context);
 const before=v.data;
 const {result,ticks,ms}=await run(text);
 const actual=result.plan.groups.flat();
 const actions=actual.map(a=>a.tool),refs=expect.map(a=>a.tool);
 const intent=same(actions,refs),tool=same([...new Set(actions)],[...new Set(refs)]),args=same(actual,expect);
 const handled=fail?!result.ok&&same(v.data,before):result.ok&&same(result.finished,expect);
 const pass=handled&&intent&&tool&&args&&!v.data.pending&&feedback.length<=1;
 if(!pass)console.log(text,JSON.stringify(actual),result.message,feedback);
 results.push({text,record,start,context,expect,fail,actual,finished:result.finished,feedback,answer:result.message,intent,tool,args,pass,controllerWallMs:ms,scheduledTicks:ticks});
}
const sum=(rs,k)=>rs.filter(r=>r[k]).length;
function summarize(rs){
 const qs=rs.map(r=>r.controllerWallMs).sort((a,b)=>a-b);
 const dec=rs.map(r=>r.record?.decodeMs).sort((a,b)=>a-b);
 return {count:rs.length,intent:sum(rs,'intent'),tool:sum(rs,'tool'),args:sum(rs,'args'),pass:sum(rs,'pass'),
   controllerMedianMs:qs[qs.length>>1],decodeMedianMs:dec[dec.length>>1],decodeP95Ms:dec[Math.floor(.95*dec.length)]};
}
const groups=R?[...new Set(results.map(r=>r.record.provider+r.record.rate))]:[];
const stats=summarize(results);
const split=Object.fromEntries(groups.map(g=>[g,summarize(results.filter(r=>r.record.provider+r.record.rate===g))]));
console.log(stats);
if(R)console.table(split);
if(!R){
 const {assistant:a,v,run,step}=bench();
 for(const [words,val] of [['左边车窗开一半',.5],['再开大一点',.7],['右边也一样',.7],['全部关上',0]]){
  assert.ok((await run(words)).result.ok);assert.equal(v.positions.windowL,val);
  if(words.includes('右边')||!val)assert.equal(v.positions.windowR,val);
 }
 for(const words of ['换成黑色','还是刚才那个颜色吧'])assert.ok((await run(words)).result.ok);
 assert.equal(v.selected.paint,0);
 for(const [words,val] of [['来点雨',.4],['再大一点',.72],['小一点',.47],['停吧',0]]){
  assert.ok((await run(words)).result.ok);assert.equal(v.road.rain,val);
 }
 await run('雨有点大了');assert.equal(a.context.pending,'wet');
 await run('好');assert.equal(v.road.mode,'wet');
 const pending=a.executeText('把车窗打开');
 for(let i=0;i<24;i++)await step();
 const w=v.positions.windowL;
 assert.ok(w>.1&&w<.9);a.cancel();
 assert.ok((await pending).cancelled);
 assert.equal(v.targets.windowL,w);
 await run('把车窗关上');assert.equal(v.positions.windowL,0);
 await run('有点闷');assert.equal(a.context.pending,'vent');
 await run('好');assert.equal(v.positions.windowL,.18);
 await run('主驾车窗开一半');await run('不对，是右边');
 assert.equal(v.positions.windowL,.18);assert.equal(v.positions.windowR,.5);
}
writeFileSync(new URL(R?'recorded-execution.json':'../v3/text-execution.json',dir),JSON.stringify({source:R?'prerecorded → installed ASR → controller with a test scene port':'typed commands → controller with a test scene port',tickMs:20,stats,split,results},null,1));
if(!R&&stats.pass!==stats.count)process.exitCode=1;
