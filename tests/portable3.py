"""Exercise the running portable launcher, including a prerecorded speech command
in a moving vehicle. The automated browser has no access to a physical microphone."""
from playwright.sync_api import sync_playwright
from pathlib import Path
from urllib.parse import urlsplit
from tempfile import TemporaryDirectory
import argparse,json,time,wave,hashlib

def run(folder,address,target,channel):
    addr=urlsplit(address)
    assert addr.scheme=='http' and addr.hostname=='127.0.0.1' and 4210<=addr.port<4230
    target.mkdir(exist_ok=True,parents=True)
    root=folder/'AURORA_3.0'
    build=json.loads((root/'build.json').read_text('utf8'))
    data=dict(source='Chromium file device, bundled voice2/half.wav',core=build['core'],server=address,
              speech=[],tested=[],external=[],errors=[],requested=[],engines=[])
    media=root/'dist/assets/acoustics/voice2/half.wav'
    def save():
        (target/'portable.json').write_text(json.dumps(data,ensure_ascii=False,indent=1),'utf8')
    with TemporaryDirectory(dir=target) as temp,sync_playwright() as pw:
        audio=Path(temp)/'sample.wav'
        with wave.open(str(media),'rb') as src,wave.open(str(audio),'wb') as dest:
            assert src.getnchannels()==1 and src.getsampwidth()==2
            rate=src.getframerate()
            dest.setnchannels(1);dest.setsampwidth(2);dest.setframerate(rate)
            dest.writeframes(bytes(rate*2)+src.readframes(src.getnframes())+bytes(rate*2*42))
        flags=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-file-for-fake-audio-capture='+str(audio.resolve())]
        b=pw.chromium.launch(channel=channel,args=flags)
        data['browser']=b.version
        try:
            p=b.new_page(viewport=dict(width=1600,height=900))
            def check(route):
                req=route.request
                uri=urlsplit(req.url)
                if uri.scheme in ('http','https') and uri.netloc!=addr.netloc:
                    data['external'].append(uri.hostname)
                    route.abort()
                else:
                    if uri.path.startswith('/api/voice/'):data['requested'].append([req.method,uri.path])
                    route.continue_()
            p.route('**/*',check)
            p.on('pageerror',lambda err:data['errors'].append(str(err)))
            result=p.goto(address,timeout=160000)
            assert result.ok and result.headers['x-aurora']=='experience-3.0'
            assert result.body()==(root/'dist/index.html').read_bytes()
            def wait(expr,ms=48000):
                p.wait_for_function('()=>{const m=window.auroraMeasurement;if(!m)return false;const d=m.drive,v=m.vehicle,t=m.tour;return '+expr+'}',timeout=ms)
            def capture(name):
                p.screenshot(path=str(target/(name+'.jpg')),quality=92,timeout=25000)
                data['tested'].append(name);save()
            ev=p.evaluate
            wait('m.samples===8',180000)
            core=p.request.get(address+'assets/'+build['core']).body()
            assert hashlib.sha256(core).hexdigest()==next(f['sha256'] for f in build['files'] if f['name']=='dist/assets/'+build['core'])
            data['engines']=p.request.get(address+'api/voice').json()['engines']
            assert set(data['engines'])=={'sensevoice','paraformer'}
            capture('home')
            # Only interact through the shipped canvas. A double click should reset
            # the angle without also opening the part below the pointer.
            angle=ev('auroraMeasurement.azimuth')
            p.mouse.move(820,466)
            p.mouse.down()
            p.mouse.move(1005,438,steps=16)
            p.mouse.up()
            wait(f"Math.abs(m.azimuth-({angle}))>.14")
            turned=ev('auroraMeasurement.azimuth')
            p.mouse.dblclick(824,482,delay=35)
            wait(f"m.view==='front'&&!m.gliding&&m.samples===8&&Math.abs(m.azimuth-({angle}))<.02")
            p.wait_for_timeout(440)
            assert ev("!auroraMeasurement.vehicle.pending&&Object.values(auroraMeasurement.parts).every(n=>n===0)")
            data['viewReset']=[angle,turned,ev('auroraMeasurement.azimuth')]
            capture('reset')
            ev("""()=>{
             const api=navigator.mediaDevices,get=api.getUserMedia.bind(api);
             window.tracks=[];window.phases=[];window.transcripts=[];
             api.getUserMedia=async opts=>{const stream=await get(opts);tracks.push(...stream.getAudioTracks());return stream};
             const el=document.querySelector('#speech');
             el.addEventListener('aurora-transcript',e=>transcripts.push(e.detail));
             new MutationObserver(()=>{
              const m=auroraMeasurement,q=el.dataset.phase;
              if(q!==phases.at(-1)?.[0])phases.push([q,m.parts.windowL,m.parts.windowR,m.vehicle.pending,m.drive.speed,m.drive.travel,el.querySelector('#vTop')?.textContent])
             }).observe(el,{attributes:true,attributeFilter:['data-phase']})
            }""")
            press=p.keyboard.press
            def check_speech(name):
                ev('()=>{phases.length=0;transcripts.length=0}')
                press('v')
                wait("phases.some(x=>x[0]==='Listening')",65000)
                wait("phases.some(x=>['Completed','Error'].includes(x[0]))",65000)
                result=ev("""()=>{const m=auroraMeasurement;return {phases,transcripts,tracks:tracks.map(t=>t.readyState),active:m.drive.active,metres:m.drive.travel,left:m.parts.windowL,right:m.parts.windowR,pending:m.vehicle.pending}}""")
                data['speech'].append(result)
                capture(name)
                print(name,result['left'],result['right'],result['tracks'],result['metres'],flush=True)
                assert result['left']==.5 and result['right']==0 and not result['pending'],result
                assert len(result['transcripts'])==1 and result['tracks'] and set(result['tracks'])=={'ended'}
                for phase in result['phases']:
                    if phase[0] in ('Speaking','Completed'):assert phase[1:4]==[.5,0,0],phase
                if result['active']:
                    assert result['metres']>10 and any(q[4]>0 for q in result['phases'])
                wait("document.querySelector('#speech').hidden",18000)
            check_speech('voice-showroom')
            press('/');p.fill('#sayText','把主驾车窗全关上');press('Enter')
            wait('m.parts.windowL===0&&!m.assistant.busy&&!v.pending')
            if not ev("document.querySelector('#speech').hidden"):press('Escape')
            p.click('#goDrive')
            wait('d.active&&d.sky===1',90000)
            p.keyboard.down('w')
            try:wait('d.speed>17',20000)
            finally:p.keyboard.up('w')
            check_speech('voice-driving')
            press('x');wait('d.glance===1&&!d.external')
            p.wait_for_timeout(610)
            capture('window')
            p.keyboard.down('s')
            try:wait('d.speed===0')
            finally:p.keyboard.up('s')
            press('Escape');wait('!d.active&&v.power==="off"&&!v.pending&&m.samples===8')
            before=ev("tracks.length")
            p.click('#startTour')
            assert p.locator('#cutList:visible button').count()==2
            p.click('#cutQuick')
            wait('t.running&&!t.preparing&&t.now>.32')
            capture('social')
            press('Escape');wait('!t.running&&!d.active&&!v.pending&&m.samples===8&&!m.audio.live')
            assert ev("tracks.length")==before
            capture('returned')
            assert len(data['requested'])>=2 and not data['external'] and not data['errors'],data
            data['passed']=True
            print('PASS',data['core'],data['engines'],data['browser'],flush=True)
        except Exception:
            try:
                data['failure']=ev("()=>({phases:window.phases,transcripts:window.transcripts,latest:window.auroraMeasurement})")
                capture('failure')
            except Exception:pass
            raise
        finally:
            b.close();save()

if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('folder',type=Path)
    ap.add_argument('url')
    ap.add_argument('target',type=Path)
    ap.add_argument('--channel',choices=['msedge','chrome'],default='chrome')
    opts=ap.parse_args()
    run(opts.folder,opts.url,opts.target,opts.channel)
