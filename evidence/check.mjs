import {strict as assert} from 'node:assert';
import {parseCommand,canRetry,compatibleRetry} from '../public/asr/commands.js';
import fs from 'node:fs';
const report=JSON.parse(fs.readFileSync(new URL('voice-3.json',import.meta.url)));
for (const [engine,data] of Object.entries(report.engines)){
  for(const r of data.rows){
    const c=parseCommand(r.raw);
    const actual=c?.view||(c?.all?'all':c?c.part+c.value:null);
    assert.equal(actual,r.actual,engine+' '+r.id);
    if(engine!=='vosk')assert.equal(actual,r.expected);
  }
}
for(const text of ['别开车窗','不要打开车窗','打开右后车窗','关闭左后车门','把车窗开到百分之一百一十','开车门然后关车窗','开灯关灯','不拆开整车','不要打开副驾车窗'])assert.equal(parseCommand(text),null,text);
assert.deepEqual(parseCommand('帮我把副驾的车窗放下来'),{part:'windowR',value:1});
assert.deepEqual(parseCommand('把车窗降到一半'),{part:'windowL',value:.5});
assert.deepEqual(parseCommand('把副驾驶位的车窗开到30%'),{part:'windowR',value:.3});
assert.deepEqual(parseCommand('拆开整车'),{assembly:1});
assert.deepEqual(parseCommand('复原整车'),{assembly:0});
assert.equal(canRetry('别打开车窗'),false);
assert.equal(compatibleRetry('打开附加车门','打开主驾车门'),false);
assert.equal(compatibleRetry('打开车床','关闭车窗'),false);
console.log('Transcript replay and command checks passed');

for(const [text,expected] of [
 ['有点闷，帮我开一下窗户。',{part:'windowL',value:1}],
 ['把我这边的玻璃降一半',{part:'windowL',value:.5}],
 ['打开附加车门',{part:'doorR',value:1}],
 ['帮我看看车里面',{view:'inside'}],
 ['把轮毂换成第二款',{option:'wheelDesign',index:1}],
 ['把车漆换成法拉利红',{option:'paint',index:0}],
 ['让我看看这辆车的内部结构',{assembly:1}],
 ['不要打开车床',null],['别把轮毂换成第二款',null],['把车漆换成蓝色然后关窗',null]
])assert.deepEqual(parseCommand(text),expected,text);
console.log('Additional colloquial, option and negation checks passed');
