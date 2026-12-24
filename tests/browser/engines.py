from pathlib import Path
from statistics import median
ev=p.evaluate
press=p.keyboard.press
def until(expr,ms=38000):
 wait("()=>{let m=auroraMeasurement,v=m.vehicle;return "+expr+"}",timeout=ms)
def still():
 until('!m.assistant.busy&&v.pending===0&&m.samples===8')
def close():
 press('Escape');p.wait_for_timeout(260)
def command(cmd):
 press('/');p.fill('#sayText',cmd,timeout=5200);press('Enter')
 until('m.speech==="SUCCESS"');close()
report=[]
def save(obj):
 print(obj['mode'],obj['code'],obj['recognized'],obj['left'],obj['right'],flush=True);report.append(obj)
 (d/(label+'.json')).write_text(json.dumps(report,ensure_ascii=False,indent=1),'utf8')
ev("""()=>{window.states=[];window.tracks=[];
const api=navigator.mediaDevices,get=api.getUserMedia.bind(api);
api.getUserMedia=async o=>{let stream=await get(o);tracks.push(...stream.getAudioTracks());return stream};
new MutationObserver(()=>{const u=document.querySelector('#speech'),s=[u.dataset.state,vTop.innerText,vDetail.innerText];if(states.at(-1)?.join()!=s.join())states.push(s)}).observe(document.querySelector('#speech'),{attributes:true,subtree:true,childList:true})}""")
modes=ev("Array.from(document.querySelectorAll('#engine option'),e=>e.value)")
assert 'replay' in flags
print('prerecorded only, available',modes)
def expect(opt,manual=False):
 press('/');click('#vPrefs')
 p.select_option('#engine',opt)
 if manual:
  hold=p.locator('#hold');box=hold.bounding_box();p.mouse.move(box['x']+box['width']/2,box['y']+box['height']/2);p.mouse.down()
 else:click('#talk')
 until('m.speech==="LISTENING"||m.speech==="ERROR"',95000)
 if manual:
  p.wait_for_timeout(3640);p.mouse.up()
 until('m.speech==="SUCCESS"||m.speech==="ERROR"',95000)
 m=get();kind=opt+('-hold' if manual else '')
 info=dict(mode=kind,code=m['speech'],left=m['parts']['windowL'],right=m['parts']['windowR'],message=ev('vTop.textContent'),
            recognized=ev('heard.textContent'),steps=ev('states.splice(0)'),device=ev("tracks.map(t=>t.readyState)"),testInput='bundled prerecorded half.wav (Chromium file device)')
 save(info);snap(kind,50)
 assert all(t=='ended' for t in info['device'])
 assert m['parts']['windowR']==0
 assert info['code']=='SUCCESS' and info['left']==.5, (kind,info['code'],info['message'],info['recognized'])
 assert info['device'] and info['recognized']
 close()
 if info['left']:command("把主驾车窗关上")
 still()
for opt in ['sensevoice','paraformer','dual','local']:
 if opt in modes:expect(opt)
if 'sensevoice' in modes:expect("sensevoice",True)
assert 'local' in modes and len(report)==len(modes)+int('sensevoice' in modes)
print("browser voice finished",[(r['mode'],r['code'],r['left']) for r in report])