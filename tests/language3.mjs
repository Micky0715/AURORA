import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {Vehicle,action as a} from '../vehicle.ts';
import {Assistant} from '../assistant.ts';
import {isDeepStrictEqual as same} from 'node:util';

const simulated=JSON.parse(process.argv.includes('--audio')?readFileSync(process.argv.at(-1),'utf8'):'null');
const paint=color=>a('set_car_color',{color}),drive=a('start_test_drive'),start=a('start_engine');
const door=(side='both')=>a('set_door',{side,open:true}), glass=(side='both',openRatio=1)=>a('set_window',{side,openRatio});
const spread=a('set_exploded_view',{amount:1}),restore=a('restore_vehicle');
const night=a('set_time',{time:1}),rain=intensity=>a('set_rain',{intensity});
const trial=[start,drive],exhibit={
 open3:[door()],down3:[glass()],fancy:[paint('silver')],red3:[paint('red')],split3:[spread],join3:[restore],
 ride3:trial,power3:[a('set_drive_mode',{mode:'performance'})],dark3:[night,rain(.4)],
 quick3:[door()],silver3:[paint('silver')],dis3:[spread],can3:trial,
 storm3:[night,rain(.91),a('set_wiper',{speed:'auto'})]
};
const rows=[];
if(simulated){
 for(const q of simulated)rows.push([q.text,exhibit[q.key],q.key,q]);
}else{
 for(const [text,expected] of [
 ['把左边车门打开。',[door('driver')]],['帮我开一下驾驶位的门。',[door('driver')]],['让我看看里面。',[a('set_camera',{view:'seats'})]],
 ['两个门都打开。',[door()]],['车窗降下来一点。',[glass('driver',.15)]],['把车换成银色。',[paint('silver')]],
 ['还是红色好看。',[paint('red')]],['我想看看发动机。',[a('set_camera',{view:'rear'}),a('set_cover',{cover:'engine',open:true})]],
 ['把这些零件拆开看看。',[spread]],['恢复一下。',[restore]],['进去坐坐。',[door('driver'),a('enter_cockpit')]],
 ['带我去兜兜风。',trial],['换成晚上。',[night]],['下点雨吧。',[rain(.4)]],['切到性能模式。',exhibit.power3],
 ['让我听听发动机的声音。',[start,a('rev_engine')]],['回展厅吧。',[a('return_showroom')]],
 ['另一边也打开。',[door('passenger')]],['还是刚才那个颜色吧。',[paint('red')]],['换个颜色看看，银色怎么样？',exhibit.fancy],
 ['能开吗？',trial],['帮我把车门打开。',[door()]],['把车门打开。',[door()]],['换成晚上，再下点雨。',exhibit.dark3],
 ['那把它拆了呢？',[spread]],['换成雨夜。',exhibit.storm3],['车窗也降下来。',[glass()]],['还是红色吧。',exhibit.red3],
 ['关上车窗',[glass('driver',0)]],['车窗开了没',[]],['你说换成银色怎么样',[]],['我不想开车门',[]],['朋友说能开吗',[]],
 ['不要下雨',[]],['打开左后车门',[]],['切到清冷模式',[]],['打开车门然后打开天窗',[]],['帮我打开车库门',[]],
 ['还是开门还是关门',[]],['如果开车窗会怎样',[]],['帮我把折门打开',[]],['关阀门',[]],['打开防火门',[]]
 ])rows.push([text,expected,text==='车窗也降下来。'?'down3':'']);
}
function fixture(){
 const v=new Vehicle(),st={speed:0,gear:1,rpm:0,scenic:false,external:false,active:false,paused:false,gas:0,brake:0,spread:0,view:'front'};
 v.connect({motion:()=>st,view:()=>st.view,settled:()=>true,stopCamera(){},camera:id=>st.view=id,
  focus:()=>true,spread:()=>st.spread,explode:n=>st.spread=n,paint:(key,index)=>v.selected[key]=index,part(){},
  drive:on=>{st.active=on;st.view=on?'inside':'front';},event(){},brake(){}});
 const states=[], cues=[];
 const assistant=new Assistant(v,e=>{
  if(e.cue){
   assert.notEqual(e.state,'EXECUTING');assert.notEqual(e.state,'UNDERSTANDING');
   if(e.state==='SUCCESS')assert.equal(v.data.pending,0);
   cues.push(e.cue);
  }
  if(states.at(-1)!==e.state)states.push(e.state);
 });
 async function run(text){
  let result;
  assistant.executeText(text).then(v=>result=v);
  for(let i=0;i<950&&!result;i++){v.step(12);await Promise.resolve();}
  assert.ok(result);return result;
 }
 return {st,v,assistant,run,cues,states};
}
const report=[];
for(const [text,expected,key,q] of rows){
 assert.ok(expected);
 const {v,assistant,st,run,cues,states}=fixture();
 if(key==='down3'){
  v.resetParts({doorL:1,doorR:1});assistant.setContext({last:door()});
 }else if(text.startsWith('另一边'))assistant.setContext({last:door('driver')});
 else if(key==='join3'||text==='恢复一下。')st.spread=1;
 else if(key==='red3'||text.startsWith('还是')){v.selected.paint=6;assistant.setContext({last:paint('silver'),previousPaint:'red'});}
 else if(['power3','dark3','storm3'].includes(key)){v.restorePower(true);Object.assign(st,{active:true,speed:14,view:'inside'});}
 const before=v.data,result=await run(text),planned=result.plan.groups.flat();
 const pass=same(planned,expected)&&(expected.length?result.ok&&same(result.finished,expected):!result.ok&&same(v.data,before));
 const wrong=!pass&&result.finished.length>0;
 if(!pass)console.log(q?.provider||'',q?.rate||'',text,result.message,planned);
 report.push({...q,text,expected,planned,pass,wrong,states,cues,reply:result.message});
}
if(!simulated){
 const {st,v,assistant,run,cues}=fixture();
 await run('打开左车门');await run('另一边也打开');assert.equal(v.positions.doorR,1);
 await run('换成银色');await run('还是刚才那个颜色吧');assert.equal(v.selected.paint,0);
 const before=cues.length,work=assistant.executeText('车窗降下来');
 v.step(220);assert.ok(v.positions.windowL>0&&v.positions.windowL<1);
 assistant.cancel();assert.equal((await work).cancelled,true);assert.equal(cues.length,before);
 Object.assign(st,{active:true,speed:22,view:'inside'});v.restorePower(true);
 for(const cmd of ['把车门打开','把它拆开看看','看看发动机','打开前备箱','切换到车外']){
  const q=v.data,out=await run(cmd);assert.equal(out.ok,false,cmd);assert.deepEqual(v.data,q);
 }
}
const summary={cases:report.length,passed:report.filter(r=>r.pass).length,wrong:report.filter(r=>r.wrong).length};
console.log(summary);
if(process.argv.includes('--write'))writeFileSync('docs/v3/'+(simulated?'recorded':'dialogue')+'.json',JSON.stringify({summary,report},null,1)+'\n');
if(!simulated)assert.equal(summary.passed,summary.cases);
