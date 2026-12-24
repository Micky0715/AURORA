const targets = new Map([
  ['车门','doorL'],['门','doorL'],['车窗','windowL'],['窗户','windowL'],['窗','windowL'],['玻璃','windowL'],
  ['前备箱','front'],['前舱盖','front'],['前盖','front'],['行李箱','front'],['后备箱','front'],
  ['发动机盖','engine'],['引擎盖','engine'],['后盖','engine'],['发动机舱','engine'],
  ['灯','lights'],['车灯','lights'],['大灯','lights'],['前灯','lights']
]);

function clean(raw) {
  return raw.replace(/[\s。！!，,？?、]/gu,'')
    .replace(/^(?:你好|小助手|奥罗拉)(?=请|帮我|把|打开|关闭)/,'')
    .replace(/(?:司机|驾驶员)(?:这边|一侧|侧)?(?:的)?(?=窗户|车窗|玻璃)/,'主驾')
    .replace(/(?:降下去|摇下去|放下去)$/,'降下')
    .replace(/(?:升上来|摇上来|升回去)$/,'升起')
    .replace(/^(?:有点闷|太闷了)(?=帮我|请|打开|开一下)/,'')
    .replace(/^(?:能不能|能否|可不可以|可以|麻烦|请)?(?:帮我|给我|请)?/,'')
    .replace(/(?:一下)?(?:吧|好吗|可以吗|谢谢|嘛|吗)?$/,'')
    .replace(/(?:我这边|我这侧)(?:的)?(?=车窗|车门|玻璃|窗户)/,'主驾')
    .replace(/(?:附加|副架)(?:的)?(?=车窗|车门|玻璃)/,'副驾')
    .replace(/车床(?=打开|关闭|关上|降|升|$)/,'车窗')
    .replace(/引擎改/,'引擎盖').replace(/后背箱/,'后备箱')
    .replace(/^(打开|关闭|关上|开启|开|关)一下/,'$1')
    .replace(/(主驾驶位|主驾驶|主驾|主架|主假|暑假|驾驶位|副驾驶位|副驾驶|副驾|左前|右前|左边|右边|左侧|右侧)的(?=车窗|车门|门|窗|玻璃)/,'$1');
}

const blocked = /不|没|别|勿|禁止|取消|停止|算了|右后|左后|后排|后座|所有|顺便|然后|再|又|以及|同时|和|或者|还是/;
const sidePattern = /^(主驾车(?=车窗)|主驾驶位|主驾驶|主驾|驾驶位|主家|主假|主架|暑假|左前|左边|左侧|左|副驾驶位|副驾驶|副驾|右前|右边|右侧|右)/;
function partFor(noun) {
  const side = noun.match(sidePattern)?.[0] || '';
  const part = targets.get(noun.slice(side.length));
  if (!part || (side && part !== 'windowL' && part !== 'doorL')) return null;
  return /^(副|右)/.test(side) ? part.replace('L','R') : part;
}
function percentage(number) {
  if (/^\d{1,3}$/.test(number)) return Number(number);
  if (number === '一百') return 100;
  const digits = '零一二三四五六七八九';
  if (number.length===1 && digits.includes(number)) return digits.indexOf(number);
  if (!/^[一二三四五六七八九]?十[一二三四五六七八九]?$/.test(number)) return NaN;
  const [a,b]=number.split('十');
  return (a?digits.indexOf(a):1)*10+(b?digits.indexOf(b):0);
}

export function parseCommand(raw) {
  const text = clean(raw);
  if (!text || blocked.test(text)) return null;
  if (/^(?:让我)?(?:看看|查看)(?:这辆车的|车辆的|汽车的)?内部结构$/.test(text))return {assembly:1};
  const paint=text.match(/^(?:把)?(?:车漆|车身|颜色)(?:换成|改成|切换到)(法拉利红|赛车红|红色|黄色|白色|蓝色|灰色|黑色)$/);
  if(paint)return {option:'paint',index:Math.max(0,['红色','黄色','白色','蓝色','灰色','黑色'].indexOf(paint[1]))};
  const wheel=text.match(/^(?:把)?轮毂(?:换成|改成|切换到)第([一二三四1234])款$/);
  if(wheel)return {option:'wheelDesign',index:'一二三四1234'.indexOf(wheel[1])%4};
  if (/^(?:拆开|拆解|展开)(?:整车|车辆|汽车|车子|这辆车|车)$/.test(text)) return {assembly:1};
  if (/^(?:还原|复原|组装|装回)(?:整车|车辆|汽车|车子|这辆车|车)$/.test(text)) return {assembly:0};
  if (/^(?:进入|查看|切换到|看看|我想看看|看)?(?:驾驶席|驾驶室|驾驶舱|内饰|车里面|车内)$/.test(text)) return {view:'inside'};
  if (/^(?:返回|回到|退出)(?:展厅|外观|内饰|驾驶舱)$/.test(text)) return {view:'front'};
  if (/^(全部关闭|关闭全部)$/.test(text)) return {all:true,value:0};
  const percent = text.match(/^(?:把|将)?(.+?)(?:打开到|开到|降到|开)(?:百分之)?([零一二三四五六七八九十百0-9]+)%?$/);
  if (percent) {
    const part=partFor(percent[1]), n=percentage(percent[2]);
    if (!part?.startsWith('window') || !Number.isFinite(n) || n>100) return null;
    return {part,value:n/100};
  }
  const half=text.match(/^(?:把|将)?(.+?)(?:打开一半|开到一半|降到一半|降一半)$/) || text.match(/^打开一半(.+)$/);
  if(half){
    const part=partFor(half[1]);
    return part?.startsWith('window')?{part,value:.5}:null;
  }
  const phrase = text==='答主假车窗关上'?'把主驾车窗关上':text;
  const prefix=phrase.match(/^(打开|开启|关闭|关上|降下|摇下|放下|升起|升上|摇上|开|关)(.+)$/);
  const suffix=phrase.match(/^(?:把|将)?(.+?)(打开|开启|关闭|关上|开|关|降下来|降下|摇下来|放下来|放下|升起来|升起|升上去|摇上去|开一半)$/);
  if (!prefix && !suffix) return null;
  const action = prefix ? prefix[1] : suffix[2];
  const part = partFor(prefix ? prefix[2] : suffix[1]);
  if (!part || (/降|升|摇|放|一半/.test(action) && !part.startsWith('window'))) return null;
  return {part,value:action==='开一半' ? .5 : /^(打开|开启|开|降|放下|摇下)/.test(action) ? 1 : 0};
}

export function canRetry(raw) {
  const text = clean(raw);
  return !!text && !parseCommand(raw) && !blocked.test(text) &&
    !/全部|两边|后车窗|后车门|百分|%|一半/.test(text) &&
    !(/开|降/.test(text) && /关|升/.test(text));
}

// A second pass may repair a homophone but must preserve every explicit constraint.
export function compatibleRetry(first,second) {
  const text = clean(first);
  const cmd = parseCommand(second);
  if (!canRetry(first) || !cmd?.part || ![0,1].includes(cmd.value)) return false;
  if (/右|副|附加/.test(text) && !cmd.part.endsWith('R')) return false;
  if (/左|主驾|主架|主假|驾驶位/.test(text) && !cmd.part.endsWith('L')) return false;
  if (/窗|车床|玻璃/.test(text) && !cmd.part.startsWith('window')) return false;
  if (/门/.test(text) && !cmd.part.startsWith('door')) return false;
  if (/灯/.test(text) && cmd.part!=='lights') return false;
  if (/前备|后备|行李|前盖/.test(text) && cmd.part!=='front') return false;
  if (/引擎|发动机|后盖/.test(text) && cmd.part!=='engine') return false;
  if (/关|升|摇上/.test(text) && cmd.value===1) return false;
  if (/开|降|摇下/.test(text) && cmd.value===0) return false;
  return true;
}
