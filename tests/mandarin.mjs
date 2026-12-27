// node tests/mandarin.mjs on Node 24. Exercise the same planner and scheduler
// against an isolated actuator port. No browser ASR or microphone is involved.
import {Vehicle,action as a,validate} from '../vehicle.ts';
import {needsSecond,checkedReading,clippedAdjustment,recoverAdjustment} from '../public/asr/check-reading.js';
import {Assistant} from '../assistant.ts';
import {readFileSync,writeFileSync} from 'node:fs';
import {isDeepStrictEqual as same} from 'node:util';

const cases=[];
let group='';
const entry=(text,expect,final={},initial={},context={},failure='')=>cases.push({group,text,expect:Array.isArray(expect)?expect:[expect],final,initial,context,failure});
const d='driver',r='passenger',b='both';
const glass=(n=1,side=d)=>a('set_window',{side,openRatio:n});
const door=(open=true,side=d)=>a('set_door',{side,open});
const cover=(cover,open=true)=>a('set_cover',{cover,open});
const light=(enabled=true)=>a('set_headlights',{enabled});
const day=(enabled=true)=>a('set_drl',{enabled});
const turn=(side=d,enabled=true)=>a('set_indicator',{side,enabled});
const paint=color=>a('set_car_color',{color});
const cam=view=>a('set_camera',{view});
const power=a('start_engine'),off=a('stop_engine'),rev=a('rev_engine'),drive=a('start_test_drive'),stop=a('stop_vehicle'),home=a('return_showroom');
const open=(amount=1)=>a('set_exploded_view',{amount}),restore=a('restore_vehicle'),sit=a('enter_cockpit');
const parked={active:true,power:'on',view:'inside'};
const moving={...parked,speed:16};
group='基础';
entry('打开车门',door(),{doorL:1});
entry('打开左边车门',door(),{doorL:1});
entry('打开副驾驶',door(true,r),{doorR:1});
entry('两边车门都打开',door(true,b),{doorL:1,doorR:1});
entry('关闭所有车门',door(false,b),{doorL:0,doorR:0},{doorL:1,doorR:1});
entry('打开车窗',glass(),{windowL:1});
entry('关闭副驾驶车窗',glass(0,r),{windowR:0},{windowR:.6});
entry('关闭所有车窗',glass(0,b),{windowL:0,windowR:0},{windowL:.3,windowR:.8});
entry('打开车灯',light(),{lights:1,tail:1});
entry('关闭车灯',light(false),{lights:0,tail:0},{lights:1,tail:1});
entry('开启日间行车灯',day(),{day:1});
entry('打开左转向灯',turn(),{signalL:1,signalR:0});
entry('打开右转向灯',turn(r),{signalL:0,signalR:1},{signalL:1});
entry('打开双闪',turn(b),{signalL:1,signalR:1});
entry('打开前备箱',cover('front'),{front:1});
entry('打开后部动力舱盖',cover('engine'),{engine:1});
entry('把车换成黑色',paint('black'),{paint:5});
entry('我想看看白色',paint('white'),{paint:2});
entry('换成经典红色',paint('red'),{paint:0},{paint:5});
entry('恢复默认颜色',paint('red'),{paint:0},{paint:3});
entry('让我看看车头',cam('face'),{view:'face'});
entry('看一下侧面',cam('side'),{view:'side'});
entry('去车尾看看',cam('back'),{view:'back'});
entry('我想坐进去',[door(),sit],{view:'inside',doorL:1});
entry('切换到驾驶视角',sit,{view:'inside'});
// 3.0 keeps the driving camera in the cabin. The showroom still supports exit.
entry('切换到车外',a('exit_cockpit'),{view:'inside'},parked,{},'请先结束试驾');
entry('切换到车外',a('exit_cockpit'),{view:'front'},{view:'inside'});
entry('拆解这辆车',open(),{spread:1});
entry('恢复原状',restore,{spread:0},{spread:.85});
entry('启动发动机',power,{power:'on'});
entry('熄火',off,{power:'off'},{power:'on'});
entry('开始试驾',[power,drive],{active:true,view:'inside',power:'on'});
entry('停车',stop,{speed:0},moving);
entry('回到展厅',[home,off],{active:false,power:'off',view:'front'},parked);
group='同义';
entry('我想看看它的内部。',a('set_exploded_view',{amount:1}),{spread:1});
entry('帮我开一下左侧的门',door(),{doorL:1});
entry('请把右边玻璃降下来',glass(1,r),{windowR:1});
entry('把司机这边的窗户摇下来',glass(),{windowL:1});
entry('降下主驾车窗',glass(),{windowL:1});
entry('打开左右车窗',glass(1,b),{windowL:1,windowR:1});
entry('把车窗升上去',glass(0),{windowL:0},{windowL:.72});
entry('把驾驶员的门合上',door(false),{doorL:0},{doorL:1});
entry('开一下前舱盖',cover('front'),{front:1});
entry('关上引擎盖',cover('engine',false),{engine:0},{engine:1});
entry('打开日行灯',day(),{day:1});
entry('点亮前大灯',light(),{lights:1,tail:1});
entry('请把它换成曜石黑。',paint('black'),{paint:5});
entry('切到车内',sit,{view:'inside'});
entry('车漆换成海湾蓝',paint('blue'),{paint:3});
entry('轮毂换成第三款',a('configure',{key:'wheelDesign',index:2}),{wheelDesign:2});
entry('卡钳换成黄色',a('configure',{key:'brakes',index:0}),{brakes:0});
entry('座椅选干邑棕',a('configure',{key:'seat',index:2}),{seat:2});
entry('我想听听发动机声音',[power,rev],{power:'on',revving:false});
entry('请打火',power,{power:'on'});
entry('AURORA，带我出去兜兜风。',[power,drive],{active:true});
entry('让我看看内部结构',open(),{spread:1});
entry('打开主假车窗',glass(),{windowL:1});
group='比例';
entry('主驾车窗开一板。',glass(.5),{windowL:.5});
entry('把右边车窗打开一半。',glass(.5,r),{windowR:.5});
entry('把两边车窗降下来。',glass(1,b),{windowR:1,windowL:1});
entry('主驾车窗开半',glass(.5),{windowL:.5});
entry('开车门和车窗',[door(),glass()],{doorL:1,windowL:1});
entry('把驾驶位车窗打开一半',glass(.5),{windowL:.5});
entry('车窗开百分之三十',glass(.3),{windowL:.3});
entry('车窗开一点',glass(.15),{windowL:.15});
entry('副驾窗户开到 25%',glass(.25,r),{windowR:.25});
entry('两侧车窗打开百分之七十五',glass(.75,b),{windowL:.75,windowR:.75});
entry('车窗开七成',glass(.7),{windowL:.7});
entry('左侧车窗开到百分之百',glass(),{windowL:1});
entry('主驾窗开到0%',glass(0),{windowL:0},{windowL:1});
entry('拆到一半',open(.5),{spread:.5});
entry('拆解百分之五',open(.05),{spread:.05});
entry('环境音量调到百分之二十',a('set_volume',{channel:'ambient',value:.2}),{ambient:.2});
entry('有点闷，把左边车窗打开一半。',glass(.5),{windowL:.5});
entry('右车窗微开',glass(.15,r),{windowR:.15});
group='上下文';
entry('再开大一点',glass(.7),{windowL:.7},{windowL:.5},{last:glass(.5)});
entry('再关小一点',glass(.3,r),{windowR:.3},{windowR:.5},{last:glass(.5,r)});
entry('再开大一点',glass(1),{windowL:1},{windowL:.95},{last:glass(.95)});
entry('另一边也一样。',glass(.7,r),{windowL:.7,windowR:.7},{windowL:.7},{last:glass(.7)});
entry('另外一边也一样',glass(.38),{windowL:.38,windowR:.38},{windowR:.38},{last:glass(.38,r)});
entry('全部关上',glass(0,b),{windowL:0,windowR:0},{windowL:.5,windowR:.8},{last:glass(.8,r)});
entry('全部关上',door(false,b),{doorL:0,doorR:0},{doorL:1,doorR:1},{last:door()});
entry('另一侧也一样',door(true,r),{doorR:1},{doorL:1},{last:door()});
entry('还是刚才那个颜色好看',paint('red'),{paint:0},{paint:5},{previousPaint:'red',last:paint('black')});
entry('换回去',paint('white'),{paint:2},{paint:3},{previousPaint:'white',last:paint('blue')});
entry('好的',glass(.18),{windowL:.18},{},{pending:'vent'});
entry('再关小一点',glass(0),{windowL:0},{windowL:.15},{last:glass(.15)});
group='复合';
entry('把车换成黑色，打开车灯，然后让我坐进去。',[paint('black'),light(),door(),sit],{paint:5,lights:1,doorL:1,view:'inside'});
entry('打开车门，然后坐进去。',[door(),sit],{view:'inside',doorL:1});
entry('帮我打开车门，我想坐进去。',[door(),sit],{view:'inside',doorL:1});
entry('打开车窗和车门',[glass(),door()],{windowL:1,doorL:1});
entry('打开左车窗，同时打开右车门',[glass(),door(true,r)],{windowL:1,doorR:1});
entry('车窗开到一半，然后另一边也一样',[glass(.5),glass(.5,r)],{windowL:.5,windowR:.5});
entry('先关车门，再启动发动机',[door(false),power],{doorL:0,power:'on'},{doorL:1});
entry('那先停车，再帮我打开车门。',[stop,door()],{speed:0,doorL:1},moving);
entry('先停车然后熄火',[stop,off],{power:'off',speed:0},moving);
entry('车身换成白色，并且打开前大灯',[paint('white'),light()],{lights:1,paint:2});
entry('打开前备箱，接着打开发动机盖',[cover('front'),cover('engine')],{front:1,engine:1});
entry('恢复原状，然后开始试驾',[restore,power,drive],{active:true,spread:0},{spread:.88});
entry('先把副驾车窗开到30%，然后换成白色',[glass(.3,r),paint('white')],{paint:2,windowR:.3});
group='模糊';
entry('有点闷。',[],{windowL:0},{},{},'需要把主驾');
entry('风太大了。',glass(.35),{windowL:.35},{windowL:.6});
entry('我想看看外面的风景。',cam('scenic'),{view:'scenic'},parked);
entry('我想听听它的声音。',[power,rev],{power:'on',revving:false});
entry('我想看看它是怎么组成的。',open(),{spread:1});
entry('带我出去兜兜风。',[power,drive],{active:true});
entry('风太大了',[glass(.15),glass(.55,r)],{windowL:.15,windowR:.55},{windowL:.4,windowR:.8});
group='约束';
entry('打开车门',door(),{doorL:0},moving,{},'请先停车');
entry('打开前备箱',cover('front'),{front:0},moving,{},'请先停车');
entry('熄火',off,{power:'on'},moving,{},'请先停车');
entry('拆解车辆',open(),{spread:0},moving,{},'先回到展厅');
entry('打开主驾车窗',glass(),{windowL:0},{spread:.54},{},'请先复原');
entry('开始试驾',[restore,power,drive],{active:true,spread:0},{spread:.47});
entry('开始试驾',[door(false,b),power,drive],{doorR:0,active:true},{doorR:1});
entry('打开车门',door(),{doorL:1},{doorL:1});
entry('关闭主驾车窗',glass(0),{windowL:0});
entry('我想听听它的声音',rev,{speed:16},moving,{},'请先停车');
group='同义';
entry('我想看一看他的内部',open(),{spread:1});
entry('让我看一看这辆车的内部',open(),{spread:1});
entry('打开这个车窗',glass(),{windowL:1});
entry('麻烦帮我把副驾侧窗开到百分之一',glass(.01,r),{windowR:.01});
entry('可不可以帮我关上副驾车窗',glass(0,r),{windowR:0},{windowR:.31});
group='异常';
for(const [text,reason] of [
 ['我想看看他的那部','没听清'],['车窗开一','开度'],['把主驾车窗降到','开度'],['把左侧车窗打开百分之','开度'],['车窗开关','选择'],
 ['打开车窗关闭','选择'],['我今天开车窗了吗','询问'],['昨天开过车窗吗','询问'],['车窗已经打开了吗？','询问'],['刚才关好车门了吗','询问'],
 ['这车怎么开窗','询问'],['门关了没','询问'],['我想知道车窗开了多少','询问'],['打开浏览器窗口','侧窗'],['打开房间的窗','侧窗'],
 ['帮我打开冰箱门','车门'],['打开车库门','车门'],['打开车门开关','选择'],['不要打开天窗也别开灯','取消']
])entry(text,[],{windowL:0,windowR:0,doorL:0,spread:0},{},{},reason);
for(const [text,reason] of [['车窗开百分之三十点五','百分比'],['主驾车窗开百分三十点五','开度'],['主驾车窗开一半30%','开度'],['把车窗开到20%50%','开度'],['','没听清'],['hi 123','没听清'],['打开天窗','不支持'],['打开左后车窗','不支持'],['车窗开120%','开度'],['开车窗百分之一百二','开度'],['不要开车窗','已取消'],['另一边也一样','哪一边'],['再开大一点','想操作'],['把车窗开到-10%','百分比'],['忽然觉得今天挺好','没听清'],['关闭后备箱','前备箱'],['打开车灯，然后打开天窗','不支持'],['还是刚才那个颜色好看','没有可恢复'],['打开左边车门或者右边车门','选择']])entry(text,[],{doorL:0,windowL:0,lights:0},{},{},reason);

// A seat qualifier can contain the entire name of another seat. Only the
// intended side may change, even with a non-zero starting value on the other.
group='同义';
for(const name of ['副驾驶位','副驾驶座','副驾驶座位','副驾驶员','副驾这边','右前方']){
 entry('把'+name+'的车窗降下来',glass(1,r),{windowL:.34,windowR:1},{windowL:.34});
}
entry('打开副驾驶位的门',door(true,r),{doorL:0,doorR:1});
entry('把副驾驶座的车窗开到百分之四十',glass(.4,r),{windowL:.9,windowR:.4},{windowL:.9});
entry('主驾驶位车窗降下来',glass(),{windowL:1,windowR:.27},{windowR:.27});
entry('主驾跟副驾的窗都打开',glass(1,b),{windowL:1,windowR:1});
entry('把驾驶座的车窗摇上来',glass(0),{windowL:0},{windowL:.85});
entry('请把副驾驶侧车窗升上来',glass(0,r),{windowL:.55,windowR:0},{windowL:.55,windowR:.85});
group='上下文';
entry('副驾车窗',[],{windowR:0},{},{},'要打开还是关闭');
entry('打开一半',glass(.5,r),{windowL:0,windowR:.5},{},{pending:{part:'window',side:r}});
entry('打开一半',glass(.5,b),{windowL:.5,windowR:.5},{},{pending:{part:'window',side:b}});
entry('关上',glass(0,r),{windowL:.32,windowR:0},{windowL:.32,windowR:.88},{pending:{part:'window',side:r}});
entry('打开',door(true,r),{doorR:1},{},{pending:{part:'door',side:r}});
entry('右边',turn(r),{signalR:1},{},{pending:'indicator'});
entry('把它关上',glass(0,r),{windowL:.55,windowR:0},{windowL:.55,windowR:.75},{last:glass(.75,r)});
entry('关上',glass(0,r),{windowL:.4,windowR:0},{windowL:.4,windowR:.75},{last:glass(.75,r)});
entry('关上',door(false),{doorL:0,doorR:1},{doorL:1,doorR:1},{last:door()});
entry('副驾的车窗',glass(1,r),{windowL:0,windowR:1},{},{pending:{verb:'打开'}});
entry('车门',door(false),{doorL:0,doorR:1},{doorL:1,doorR:1},{pending:{verb:'关闭'}});
entry('打开转向灯',[],{signalL:0,signalR:0},{},{},'哪一边');
entry('左边',[],{signalL:0,signalR:0},{},{},'没听清');
group='异常';
for(const [text,reason] of [
 ['我没说要开车窗','取消'],['我说的不是开窗','取消'],['我还没让你开车门','取消'],
 ['还没叫你关掉车窗','取消'],['暂时不把主驾车窗打开','取消'],['不是打开车门，是开窗','取消'],
 ['打开窗帘','侧窗'],['打开落地窗','侧窗'],['打开百叶窗','侧窗'],['把纱窗打开','侧窗'],
 ['打开主驾车窗右边','哪一边'],['副驾车窗左侧打开','哪一边'],['打开左车窗右车窗','哪一边'],
 ['我的朋友问你能不能开车窗','询问'],['他问你能开车窗吗','询问'],['他刚才说开门','询问'],
 ['头灯开关','选择'],['打开转向灯开关','选择'],['车灯开还是关','选择'],
 ['开车窗给我看一下再算了','取消'],['请勿启动发动机','取消'],['给我打开门帘','车门']
])entry(text,[],{windowL:.68,windowR:.25,doorL:0,doorR:0,lights:1},{windowL:.68,windowR:.25,lights:1},{},reason);

// Never turn a chopped quantity, weather or a negative comparison into a
// window command just because a recent adjustable object is available.
group='异常';
for(const [text,reason] of [
 ['再开大一。','没听完整'],['再关小一','没听完整'],['把主驾车窗再开大一','没听完整'],
 ['再开多一','没听完整'],['再开大雨啊','没听完整'],['再开大鱼','没听完整'],
 ['再开大爷','没听完整'],['再开大一点五','没听完整'],['再开大百分之','没听完整'],
 ['另一边也不一样。','已取消'],['另一边不要一样','已取消'],['另一边也不同','已取消'],
 ['另一边不跟着动','已取消'],['另一侧也不','已取消'],['另一边有羊','没听完整'],
 ['另一边也一样吗','询问'],['另一边也','没听完整'],['另一边不必开','已取消']
])entry(text,[],{windowL:.5,windowR:.1},{windowL:.5,windowR:.1},{last:glass(.5)},reason);
group='上下文';
entry('再开大一点儿',glass(.7),{windowL:.7},{windowL:.5},{last:glass(.5)});
entry('再开大一小点',glass(.7),{windowL:.7},{windowL:.5},{last:glass(.5)});
entry('再开大一点点',glass(.7,r),{windowR:.7},{windowR:.5},{last:glass(.5,r)});
entry('把副驾车窗再关小一点',glass(.3,r),{windowR:.3},{windowR:.5},{last:glass(.5,r)});
entry('再开大百分之一',glass(.51),{windowL:.51},{windowL:.5},{last:glass(.5)});
entry('再开大1%',glass(.51),{windowL:.51},{windowL:.5},{last:glass(.5)});
entry('再开大百分之二十',glass(.7),{windowL:.7},{windowL:.5},{last:glass(.5)});
entry('再开到一半',glass(.5),{windowL:.5},{windowL:.2},{last:glass(.2)});
entry('另一边也一样的',glass(.5,r),{windowR:.5},{windowL:.5},{last:glass(.5)});

// Gold actions are explicit. Never derive expected results from the decoder,
// the language model or the scripted text. Context is frozen per recording.
const fallback=process.argv.includes('--checked');
const windowReview=process.argv.includes('--window-review');
const recordings=windowReview||fallback||process.argv.includes('--recordings');
if(recordings){
 cases.length=0;
 const source=JSON.parse(readFileSync(new URL('../docs/PRERECORDED_ASR.json',import.meta.url),'utf8'));
 const expected={
  black:[paint('black'),{paint:5}],
  doors:[door(true,b),{doorL:1,doorR:1}],
  panes:[glass(1,b),{windowL:1,windowR:1},{doorL:1,doorR:1}],
  engineering:[open(),{spread:1}],
  enter:[[door(),sit],{doorL:1,view:'inside'}],
  start:[power,{power:'on'},{view:'inside'}],
  rev:[rev,{power:'on',revving:false},{power:'on',view:'inside'}],
  drive:[drive,{active:true},{power:'on',view:'inside'}],
  half:[glass(.5),{windowL:.5},moving],
  quick:[glass(.5),{windowL:.5},moving],
  more:[glass(.7),{windowL:.7},{...moving,windowL:.5},{last:glass(.5)}],
  match:[glass(.7,r),{windowL:.7,windowR:.7},{...moving,windowL:.7},{last:glass(.7)}],
 };
 for(const record of source.runs){
  if(fallback&&record.provider!=='sensevoice')continue;
  if(windowReview)record.other=source.runs.find(x=>x.provider!==record.provider&&x.rate===record.rate&&x.clip===record.clip&&x.snrDb===record.snrDb)?.text;
  if(fallback)record.secondary=source.runs.find(x=>x.provider==='paraformer'&&x.rate===record.rate&&x.clip===record.clip)?.text;
  group=record.provider+' '+record.rate+'x';
  entry(record.text,...expected[record.clip]);cases.at(-1).record=record;
 }
}
const results=[];
for(const [n,c] of cases.entries()){
 const v=new Vehicle();
 const variables={speed:0,gear:1,rpm:0,scenic:false,external:false,active:false,paused:false,gas:0,brake:0,spread:0,view:'front',...c.initial};
 let braking=false;
 const extra={},events=[];
 const paths=[];
 for(const [k,val] of Object.entries(c.initial)){
  if(k in v.positions)v.targets[k]=v.positions[k]=val;
  if(k in v.selected)v.selected[k]=val;
 }
 v.restorePower(c.initial.power==='on');
 v.connect({motion:()=>variables,view:()=>variables.view,settled:()=>true,
  camera:id=>variables.view=id,stopCamera(){},spread:()=>variables.spread,explode:amount=>variables.spread=amount,
  focus:()=>true,paint:(key,index)=>v.selected[key]=index,part(){},
  drive:on=>{variables.active=on;variables.view=on?'inside':'front';},
  brake:on=>braking=on,volume:(key,val)=>extra[key]=val,getVolume:key=>extra[key],
  event:(...e)=>events.push(e)});
 const state=()=>{const s=v.data;return {...s.positions,...s.selected,power:s.power,speed:s.speed,active:s.active,view:s.view,spread:s.spread,revving:s.revving,...extra};};
 const assistant=new Assistant(v,event=>{if(paths.at(-1)!==event.state)paths.push(event.state);});
 assistant.setContext(c.context);
 const before=state();
 if(windowReview){
  const resolve=raw=>{const plan=assistant.preview(raw);return plan.groups.length?plan.groups:null;};
  if(clippedAdjustment(c.text,resolve)){
   if(!c.record.slow)throw Error('Missing actual second decode');
   c.record.reviewed=true;
   const accepted=await recoverAdjustment(c.text,resolve,()=>c.record.slow.text,()=>{
    c.record.usedOther=true;
    return c.record.other;
   });
   if(accepted)c.text=accepted;
  }
 }
 if(fallback){
  const resolve=raw=>{const plan=assistant.preview(raw);return plan.groups.length?plan.groups:null;};
  if(c.record.secondary&&needsSecond(c.text,resolve))c.text=checkedReading(c.text,c.record.secondary,resolve)||c.text;
 }
 let result;
 assistant.executeText(c.text).then(r=>result=r);
 for(let i=0;!result&&i<900;i++){
  if(braking)variables.speed=Math.max(0,variables.speed-.32);
  v.step(20);await Promise.resolve();
 }
 if(!result)throw Error(c.text);
 const actual=result.plan.groups.flat();
 const expectedTools=c.expect.map(x=>x.tool),tools=actual.map(x=>x.tool);
 const intents=same(tools,expectedTools);
 const args=same(c.expect,actual);
 const selection=same([...new Set(expectedTools)],[...new Set(tools)]);
 const now=state(),changed=Object.keys(now).filter(k=>now[k]!==before[k]);
 const okState=Object.entries(c.final).every(([k,x])=>now[k]===x);
 const correctHandling=c.failure?(!result.ok&&result.message.includes(c.failure)&&!changed.length):result.ok&&same(result.finished,c.expect);
 const pass=intents&&selection&&args&&okState&&correctHandling&&v.data.pending===0;
 const why=pass?'':!args?'工具或参数不符':!correctHandling?'执行反馈或依赖关系不符':!okState?'最终状态不符':'存在未完成动作';
 if(!pass)console.log(n+1,c.text,JSON.stringify(actual),why,result.message,changed);
 results.push({record:c.record,id:n+1,category:c.group,text:c.text,initial:before,context:c.context,expectedIntent:expectedTools,expectedActions:c.expect,expectedFinal:c.final,expectedRefusal:c.failure,
   normalized:result.plan.normalized,actualGroups:result.plan.groups,executed:result.finished,result:now,message:result.message,states:paths,events,unchanged:!!result.unchanged,intents,selection,args,pass,why});
}
const stats={mode:'text · real planner and actuator scheduler · isolated scene port',count:results.length,
 categories:Object.fromEntries([...new Set(cases.map(x=>x.group))].map(k=>[k,results.filter(x=>x.category===k).length])),
 intent:results.filter(x=>x.intents).length,tool:results.filter(x=>x.selection).length,arguments:results.filter(x=>x.args).length,
 allowed:results.filter(x=>!x.expectedRefusal).length,achieved:results.filter(x=>!x.expectedRefusal&&x.pass).length,
 blocked:results.filter(x=>x.category==='约束'&&x.expectedRefusal&&x.pass).length,blockedExpected:results.filter(x=>x.category==='约束'&&x.expectedRefusal).length,
 passed:results.filter(x=>x.pass).length};
if(recordings){
 stats.mode='generated recording → real model → real planner and scheduler · isolated scene port';
 stats.byRate=[];
 for (const key of Object.keys(stats.categories)){
  const rows=results.filter(y=>y.category===key);
  const sum=f=>rows.reduce((a,r)=>a+Number(f(r)),0);
  stats.byRate.push({key,n:rows.length,exact:sum(r=>r.record.exact),err:sum(r=>r.record.errors),chars:sum(r=>r.record.chars),intent:sum(r=>r.intents),tool:sum(r=>r.selection),args:sum(r=>r.args),pass:sum(r=>r.pass)});
 }
 console.table(stats.byRate);
}else console.log(stats);
writeFileSync(new URL(windowReview?'../docs/WINDOW_REVIEW.json':fallback?'../docs/CHECKED_TASKS.json':recordings?'../docs/PRERECORDED_TASKS.json':'../docs/v3/voice-cases.json',import.meta.url),JSON.stringify({stats,results},null,1));
if(stats.passed!==stats.count)process.exitCode=1;
