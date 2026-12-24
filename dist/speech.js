import {replay} from './asr/detector.js';
import {parseCommand} from './asr/commands.js';
import {configure,localEngine} from './asr/accelerated.js';
const el = id => document.getElementById(id);
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const records = [];
let active;

// Only annotate known whole utterances. Always retain the unmodified transcript.
function compareCommand(text) {
  const cmd=parseCommand(text);
  if (!cmd) return '';
  if(cmd.option)return (cmd.option==='paint'?'车漆':'轮毂')+'第'+(cmd.index+1)+'款';
  if (cmd.assembly!==undefined) return cmd.assembly?'展开整车':'复原整车';
  if (cmd.view) return cmd.view==='inside'?'进入驾驶席':'返回展厅';
  if (cmd.all) return '全部关闭';
  const label={doorL:'主驾车门',doorR:'副驾车门',windowL:'主驾车窗',windowR:'副驾车窗',front:'前备箱',engine:'发动机盖',lights:'车灯'}[cmd.part];
  return label+' '+Math.round(cmd.value*100)+'%';
}

// Recognition providers only emit events. The probe owns the session and its evidence.
function nativeChineseRecognition(emit) {
  const engine = new Recognition();
  engine.lang = 'zh-CN';
  engine.continuous = false;
  engine.interimResults = true;
  engine.onstart = () => emit('ready');
  engine.onspeechend = () => emit('speechend');
  engine.onresult = event => {
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const result = event.results[i];
      emit(result.isFinal ? 'final' : 'interim', result[0].transcript);
    }
  };
  engine.onerror = event => emit('error', event.error);
  engine.onend = () => emit('end');
  return engine;
}
const hints = {
  'not-allowed':'请在站点设置允许麦克风后重试',
  'service-not-allowed':'请检查浏览器识别服务与组织策略',
  'audio-capture':'请检查系统输入设备',
  'capture-limit':'录音达到上限，未执行，请分句重试',
  'no-speech':'未检测到人声，请靠近麦克风再试',
  network:'浏览器识别服务返回网络错误。请选择“本机中文识别”重试。',
  'model-load':'模型加载失败，请检查本地模型文件，再点击重试。',
  'uncertain':'未得到一致的有效指令。',
  'decoder-error':'本地解码失败，请重试。',
  NotAllowedError:'请检查系统和站点的麦克风权限。',
  NotFoundError:'没有可用的麦克风，请检查输入设备。',
  NotReadableError:'麦克风无法读取，请检查设备占用后重试。'
};
function finish(session, outcome, value = '') {
  if (active !== session) return;
  active = undefined;
  clearTimeout(session.timeout);
  session.engine?.abort();
  const end = performance.now();
  const suggestion = outcome === 'final' ? compareCommand(value) : '';
  const entry = {timings:session.timings,capture:session.capture,started:session.started, prompt:session.prompt, comparison:session.comparison, firstPass:session.firstPass, provider:session.provider, outcome, value, suggestion,
    network:session.network, browser:navigator.userAgent, language:'zh-CN',
    elapsedMs:Math.round(end-session.begin),
    speechEndToFinalMs:outcome==='final' && session.speechEnd ? Math.round(end-session.speechEnd) : null};
  records.push(entry);
  const row = document.createElement('li');
  row.textContent = session.provider+' · 提示句「'+session.prompt+'」';
  const result = document.createElement('div');
  result.textContent = outcome === 'final' ? '原始转写「'+value+'」' : outcome+' · '+(value || '无终稿');
  row.append(result);
  if(session.comparison)row.append('SenseVoice / Paraformer · '+session.comparison.join(' / '));
  if (outcome === 'final') {
    const comparison = document.createElement('div');
    comparison.textContent = suggestion ? '可能的口令「'+suggestion+'」' : '未匹配已验证的句式';
    row.append(comparison);
  }
  if(session.capture)row.append(' · '+session.capture.detector+' / '+session.capture.durationMs+' ms / 峰值 '+session.capture.peak);
  el('log').append(row);
  el('status').textContent = hints[value] || ({final:'已收到识别终稿',cancel:'已取消',timeout:'等待超时，可重新开始',end:'识别结束，未收到终稿'}[outcome] || value);
  el('provider').disabled = false;
  el('done').disabled = true;
  el('level').value = 0;
  updateSupport();
  el('cancel').disabled = true;
  el('save').disabled = false;
  el('interim').textContent = '';
}
function updateSupport() {
  const local = el('provider').value !== 'native';
  const supported = local ? !!(window.Vosk && navigator.mediaDevices && window.AudioWorkletNode) : !!Recognition;
  el('support').textContent = '安全上下文 ' + (isSecureContext?'可用':'缺失') + ' · 当前识别接口 ' + (supported?'可用':'缺失');
  el('level').parentElement.hidden = !local;
  el('patient').disabled=!['sensevoice','paraformer','dual'].includes(el('provider').value);
  el('start').disabled = !supported || !isSecureContext;
}
el('provider').onchange = updateSupport;
el('start').disabled=true;
el('provider').disabled=true;
configure(el('provider')).then(()=>{el('provider').disabled=false;updateSupport();});
el('start').onclick = async () => {
  if (active) return;
  replay(el('playback'),null);
  const prompt = records.length % 2 ? '把主驾车窗关上' : '打开主驾车窗';
  const session = {begin:performance.now(), started:new Date().toISOString(), prompt, network:el('network').value,provider:el('provider').value};
  active = session;
  el('patient').disabled=true;
  el('start').disabled = true;
  el('cancel').disabled = false;
  el('provider').disabled = true;
  el('status').textContent = '正在启动识别…';
  function limit(ms) {
    clearTimeout(session.timeout);
    session.timeout = setTimeout(()=>finish(session,'timeout'),ms);
  }
  try {
    const factory=session.provider==='native'?nativeChineseRecognition:emit=>localEngine(session.provider,emit);
    session.engine = factory((kind, value) => {
      if (active !== session) return;
      if (kind === 'preparing') el('status').textContent='正在加载本机中文模型…';
      else if (kind === 'permission') el('status').textContent='请允许使用麦克风…';
      else if (kind === 'ready') {
        el('status').textContent='请说“'+prompt+'”';
        el('done').disabled=false;
        limit(20000);
      }
      else if(kind==='decode') (session.timings??=[]).push(value);
      else if(kind==='capture'){session.capture=value.stats;replay(el('playback'),value.pcm);}
      else if (kind === 'comparison') session.comparison=value;
      else if (kind === 'retry') {
        session.firstPass = value;
        el('interim').textContent = '初次「'+value+'」';
        el('status').textContent = '正在放慢语音重新识别…';
        el('done').disabled = true;
        limit(10000);
      }
      else if (kind === 'level') el('level').value=value;
      else if (kind === 'interim') el('interim').textContent = value;
      else if (kind === 'speechend') {session.speechEnd = performance.now();el('done').disabled=true;limit(15000);}
      else finish(session, kind, value);
    });
    limit(100000);
    await session.engine.start();
  } catch (error) {finish(session,'error',error.message==='model-load'?'model-load':error.name);}
};
el('done').onclick = () => {
  if (!active) return;
  el('done').disabled = true;
  el('status').textContent='正在整理终稿…';
  active.engine.stop();
};
el('cancel').onclick = () => {
  const session = active;
  if (session) finish(session,'cancel');
};
el('save').onclick = () => {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([JSON.stringify(records,null,2)],{type:'application/json'}));
  link.download = 'aurora-speech.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href),1000);
};
