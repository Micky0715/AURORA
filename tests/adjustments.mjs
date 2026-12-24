// Policy-only regression. Strings in this file are unit test inputs, not ASR outputs.
import assert from 'node:assert/strict';
import {Assistant} from '../assistant.ts';
import {Vehicle,action as make} from '../vehicle.ts';
import {clippedAdjustment,slowerWindowPCM,recoverAdjustment} from '../public/asr/check-reading.js';
const v=new Vehicle();
v.connect({part(){},event(){},motion:()=>({active:false,speed:0}),spread:()=>0,view:()=>'front'});
v.targets.windowL=v.targets.windowR=v.positions.windowL=v.positions.windowR=.5;
const a=new Assistant(v);
const set=side=>a.setContext({last:make('set_window',{side,openRatio:.5})});
const resolve=text=>{const p=a.preview(text);return p.groups.length?p.groups:null;};
const cut='再开大一。';
let n=0;
const expect=(actual,target)=>{assert.deepEqual(actual,target);n++;};
expect(clippedAdjustment(cut,resolve),false);
a.setContext({last:make('set_door',{side:'driver',open:true})});
expect(clippedAdjustment(cut,resolve),false);
set('both');
expect(clippedAdjustment(cut,resolve),false);
set('driver');
for(const t of ['再开大一点','再开大百分之一','再开大1%','再开大二','不要再开大一','再开大一？','再开大一，启动引擎','再开大一副驾','再关车门一','还是再开大一','点火','另一边也不一样']){
  expect(clippedAdjustment(t,resolve),false);
}
for(const text of ['再开大一点','再开大一点儿','再开大一点。']){
  expect(await recoverAdjustment(cut,resolve,()=>text,()=>{throw Error('unneeded second engine')}),text);
  expect(await recoverAdjustment(cut,resolve,()=>cut,()=>text),text);
}
for(const text of ['再开大两点','再关小一点','再开大一','再开大百分之一','再开大一点然后关门','副驾再开大一点','再开大一点？','别再开大一点','再开大一点五','再开大雨','再开启一点','']){
  expect(await recoverAdjustment(cut,resolve,()=>text,()=>undefined),undefined);
}
expect(await recoverAdjustment(cut,resolve,()=>'再关小一点',()=>'再开大一点'),undefined);
expect(await recoverAdjustment(cut,resolve,()=>{set('passenger');return '再开大一点';}),undefined);
expect(await recoverAdjustment(cut,resolve,()=>{a.reset();return '再开大一点';}),undefined);
set('passenger');
expect(await recoverAdjustment('再关小一',resolve,()=>'再关小一点。'),'再关小一点。');
expect(resolve('再关小一点。').flat()[0].arguments,{side:'passenger',openRatio:.3});
expect([v.positions.windowL,v.positions.windowR,v.data.pending],[.5,.5,0]);
const original=Int16Array.from([100,-200,4500,-120,25,3000,-30000,29000,-27000,7]);
const copy=original.slice();
const read=slowerWindowPCM(original);
expect(original,copy);expect(read.length,11);expect(read[0],100);expect(read.at(-1),7);
// These confirmations test the dialogue state machine using text only.
const send=t=>a.executeText(t,{source:'text',snap:true});
const ask=async()=>{set('driver');const r=await send(cut);
  expect(r.ok,false);expect(r.finished.length,0);
  expect(r.plan.pending,{windowStep:'driver',from:.5,to:.7});
  expect([v.positions.windowL,v.positions.windowR],[.5,.5]);
};
await ask();await send('取消');
expect((await send('确认')).ok,false);
await ask();a.history.stamp=performance.now()-15100;
expect((await send('确认')).ok,false);
await ask();v.targets.windowL=.9;
expect((await send('确认')).ok,false);
v.targets.windowL=.5;
await ask();expect((await send('确认吗')).ok,false);
await ask();expect((await send('确认然后开门')).ok,false);
await ask();expect((await send('确认')).ok,true);
expect([v.positions.windowL,v.positions.windowR],[.7,.5]);
expect((await send('确认')).ok,false);
v.positions.windowL=v.targets.windowL=.5;
await ask();expect((await send('再开大一点')).ok,true);
expect([v.positions.windowL,v.positions.windowR],[.7,.5]);
console.log(n,'unit checks passed. No audio was recognized in this test.');
