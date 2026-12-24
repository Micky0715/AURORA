// A second local decoder may disambiguate a request to *look at* the car.
// Never convert a phonetic guess, a negation, a ratio, a left/right selection
// or an alternative that includes a power or driving command into an action.
function topic(raw) {
  const text=raw.trim().replace(/[\s。！!，,]+$/u,'').replaceAll('看一看','看看');
  const hit=/^(我想|想|让我)看看(它|他|车辆|车子|这辆车)的?([\u4e00-\u9fa5]{2,4})$/.exec(text);
  if(!hit||/不|勿|别|关|启|降|开|停|熄|左|右|主驾|副驾|取消|换|灯|门|窗|么|吗|油/.test(text))return;
  return [hit[1],hit[2]==='他'?'它':hit[2],hit[3]];
}
export function needsSecond(raw,resolve) {
  return !!topic(raw)&&!resolve(raw);
}
export function checkedReading(primary,secondary,resolve) {
  const a=topic(primary),b=topic(secondary);
  if(!a||!b||a[0]!==b[0]||a[1]!==b[1]||a[2].length!==b[2].length)return;
  // The second reading must resolve to exactly one visual operation. No
  // side effects such as automatically stopping the engine are permitted.
  const options=resolve(secondary);
  const actions=Array.isArray(options)?options.flat():undefined;
  if(!actions||actions.length!==1||!['set_camera','enter_cockpit','set_exploded_view','focus_component'].includes(actions[0]?.tool))return;
  if(!/^(?:内部|内部结构|内饰|座椅|轮毂|车头|车尾|侧面|侧身)$/.test(b[2]))return;
  // Require phonetic confirmation on the ambiguous part, not just a match
  // on the boilerplate. E.g. 那部 and 内部 share the final syllable 部.
  if(a[2].slice(1)!==b[2].slice(1))return;
  if(a[2][0]!==b[2][0]&&!(/^那/.test(a[2])&&/^内/.test(b[2])))return;
  return secondary;
}

// A bare "一" after a direction is not a percentage. Retry only the short,
// anchored continuation of a known, single window; never repair a denial,
// change the direction, or synthesize a transcript for execution.
const compact=s=>String(s||'').replace(/\s/g,'').replace(/[。！!，,]+$/u,'');
function pane(plan){
  const a=Array.isArray(plan)?plan.flat():[];
  return a.length===1&&a[0].tool==='set_window'&&['driver','passenger'].includes(a[0].arguments?.side)?a[0]:null;
}
export function clippedAdjustment(raw,resolve){
  const text=compact(raw);
  if(!/^(?:再)?(?:开大|关小|开小|开多)一$/.test(text)||resolve(raw))return false;
  // Use a read-only preview to check that there is an active window context.
  // Only an actual model reading can subsequently enter the command queue.
  return !!pane(resolve(text+'点'));
}
export function slowerWindowPCM(pcm){
  const out=new Int16Array(Math.floor(pcm.length*11/10));
  for(let k=0;k<out.length;k++){
    const x=k*10/11,i=Math.floor(x);
    out[k]=Math.round(pcm[i]+(pcm[Math.min(pcm.length-1,i+1)]-pcm[i])*(x-i));
  }
  return out;
}
export async function recoverAdjustment(primary,resolve,readSlow,readOther){
  if(!clippedAdjustment(primary,resolve))return;
  const stem=compact(primary),expected=pane(resolve(stem+'点'));
  const verify=raw=>{
    // No extra object, amount, suffix or new command is allowed.
    const heard=compact(raw);
    if(!heard.startsWith(stem)||!/^点儿?[呀啊吧]?$/u.test(heard.slice(stem.length)))return;
    const a=pane(resolve(raw));
    if(!a||!expected||a.arguments.side!==expected.arguments.side||
       a.arguments.openRatio!==expected.arguments.openRatio)return;
    return raw;
  };
  const slow=await readSlow();
  const accepted=verify(slow);
  if(accepted)return accepted;
  if(compact(slow)===stem&&readOther)return verify(await readOther());
}
