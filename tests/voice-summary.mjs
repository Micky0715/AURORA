// Arithmetic and denominator policy only. Fixtures are never ASR results.
import {strict as assert} from 'node:assert';
import {summarize} from '../public/asr/voice-summary.js';
assert.deepEqual(summarize([]),[]);
const sample={pace:'快速连读',engine:'sensevoice',mode:'showroom',hold:false,
  matched:true,transcript:'仅用于测试',exactText:false,intentMatch:true,toolMatch:true,argumentMatch:true,
  endToTranscriptMs:240,totalMs:1100,actions:[{tool:'set_window'}]};
const failed={...sample,transcript:null,exactText:null,matched:false,toolMatch:false,argumentMatch:false,intentMatch:false,
  endToTranscriptMs:null,totalMs:2200,actions:[]};
const rows=[sample,{...sample,matched:null,totalMs:1},failed,
  {...failed,proposal:{windowStep:'driver'},transcript:'未听完整',exactText:false,totalMs:1200,endToTranscriptMs:300},
  {...sample,exactText:true,matched:false,totalMs:1000},
  {...sample,pace:'预录输入'}, {...sample,engine:'paraformer'}, {...sample,hold:true}, {...sample,mode:'driving'},
  {...sample,engine:'local',matched:null}];
const before=JSON.stringify(rows);
const result=summarize(rows);
assert.equal(result.length,6);
assert.equal(JSON.stringify(rows),before);
assert.deepEqual(result[0],{
  pace:'快速连读',engine:'sensevoice',mode:'showroom',hold:false,input:'unverified',
  attempts:5,scored:4,excluded:1,transcripts:3,exact:1,intent:2,tools:2,arguments:2,matched:1,
  needsConfirmation:1,actionsWithoutMatch:1,
  endpointToText:{n:3,medianMs:240,p95Ms:300},
  requestToResult:{n:4,medianMs:1150,p95Ms:2200},
  requestToSuccess:{n:1,medianMs:1100,p95Ms:1100}
});
assert.equal(result[1].input,'declared-recording');
assert.deepEqual(result.at(-1).requestToResult,{n:0,medianMs:null,p95Ms:null});
assert.equal(result.at(-1).matched,0);
assert.equal(result.at(-1).scored,0);
assert.equal(result.at(-1).excluded,1);
assert(!JSON.stringify(result).includes('仅用于测试'));
const bulk=summarize(Array.from({length:20},(_,i)=>({...sample,totalMs:i+1})));
assert.equal(bulk[0].requestToResult.p95Ms,19);
assert.equal(bulk[0].requestToResult.medianMs,10.5);
console.log('Grouping, skipped rows, confirmations, privacy and latency checked. No ASR input.');
