"""Exercise the optional comparison page with generated audio only.
Example: python tests/voice_check.py --output ... [--edge] [--denied] [--fast FFMPEG]
This script never requests access to any physical microphone.
"""
import argparse
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer
import json, subprocess, tempfile, threading, wave
from playwright.sync_api import sync_playwright
from browser import serve, root, input_device

def check(arg, folder, temp, pw):
    host='msedge' if arg.edge else 'chrome'
    mode='cabin-'+str(round(100*arg.tempo)) if arg.cabin else 'denied' if arg.denied else 'fast' if arg.fast else 'nominal'
    if arg.phrase:mode=arg.phrase
    name='check-'+host+'-'+mode
    args=['--use-fake-device-for-media-stream']
    if not arg.denied:
        audio=input_device(temp,arg.phrase or 'half')
        if arg.cabin:
            import road_speech as mix
            import hashlib
            mix.assets=root/'public/assets/acoustics'
            mix.args=argparse.Namespace(ffmpeg=arg.cabin)
            bed=[0.0]*80000
            for layer in ['exhaust.wav','tires.wav','wind.wav']:
                samples=mix.pcm(layer)
                gain=1/mix.rms(samples)
                for j in range(len(bed)):bed[j]+=gain*samples[j%len(samples)]
            pcm=mix.mix(mix.pcm('voice/more.wav',arg.tempo),bed,4)
            with wave.open(audio,'wb') as out:
                out.setparams((1,2,16000,0,'NONE',''))
                out.writeframes(bytes(19200)+pcm+bytes(32000*48))
        if arg.fast:
            pcm=subprocess.check_output([arg.fast,'-nostdin','-loglevel','error','-i',
                str(root/'public/assets/acoustics/voice/half.wav'),'-af','atempo=1.4',
                '-ac','1','-ar','16000','-f','s16le','pipe:1'])
            with wave.open(audio,'wb') as out:
                out.setparams((1,2,16000,0,'NONE',''))
                out.writeframes(bytes(25600)+pcm+bytes(32000*48))
        args+=['--use-fake-ui-for-media-stream','--use-file-for-fake-audio-capture='+audio]
    data=dict(kind=mode,browser=host,input='permissions rejected' if arg.denied else
        'generated driver '+('voice/half.wav' if arg.fast else 'voice2/half.wav')+', Chromium file input',audioRate=None if arg.denied else 1.4 if arg.fast else 1)
    if arg.cabin:
        data.update(input='generated driver more.wav, Chromium file device, engine, wind and tyre mix',snrDb=4,
            pcmSha256=hashlib.sha256(pcm).hexdigest(),audioRate=arg.tempo)
    if arg.phrase:
        data.update(input='generated driver '+arg.phrase+'.wav, Chromium file input')
    # Match the production queue when the embedded showroom requests its assets.
    ThreadingHTTPServer.request_queue_size=64
    with ThreadingHTTPServer(('127.0.0.1',0),partial(serve.StaticFiles,directory=str(root/'dist'))) as http:
        threading.Thread(target=http.serve_forever,daemon=True).start()
        base=f'http://127.0.0.1:{http.server_port}/'
        b=pw.chromium.launch(channel=host,args=args)
        data['version']=b.version
        try:
            errors=[]
            p=b.new_page(viewport={'width':1536,'height':900},accept_downloads=True)
            if arg.denied:p.context.grant_permissions([],origin=base.rstrip('/'))
            p.on('pageerror',lambda err:errors.append(str(err)))
            p.on('requestfailed',lambda r:data.setdefault('requestFailures',[]).append([r.url.removeprefix(base),r.failure]))
            p.on('response',lambda r:errors.append([r.status,r.url.removeprefix(base)]) if r.status>=400 else None)
            p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
            p.add_init_script("""
;window.voiceTracks=[];window.voiceCalls=0;
if(navigator.mediaDevices){
  const media=navigator.mediaDevices,listen=media.getUserMedia.bind(media)
  media.getUserMedia=async opts=>{
    voiceCalls++
    const stream=await listen(opts)
    voiceTracks.push(...stream.getAudioTracks())
    return stream
  }
}""")
            p.goto(base+'voice-check.html',timeout=150000)
            p.wait_for_selector('#arm:enabled',timeout=150000)
            car=p.locator('#car').element_handle().content_frame()
            car.wait_for_function("auroraMeasurement.samples===8",timeout=90000)
            def count():return car.evaluate("voiceCalls")
            def rows():return p.locator('#rows tr').count()
            def snap(tag):p.screenshot(path=str(folder/(name+'-'+tag+'.png')),full_page=True)
            def until(n):
                p.wait_for_function('(n)=>document.querySelectorAll("#rows tr").length===n',arg=n,timeout=58000)
            def arm(index=0):
                p.select_option('#phrase',str(index))
                p.select_option('#pace',label='预录输入' if not arg.denied else '自然语速')
                p.click('#arm')
                assert p.locator('#arm').get_attribute('aria-pressed')=='true'
            assert count()==0 and rows()==0
            snap('start')
            comparison={'rain':(10,'rain',.4),'heavier':(11,'rain',.72),'night':(7,'time',1)}.get(arg.phrase)
            arm(comparison[0] if comparison else 5 if arg.cabin else 0)
            # A keyboard submission on its own must not be recorded as speech.
            p.keyboard.press('/')
            car.fill('#sayText','来点雨' if arg.phrase=='heavier' else '把左边车窗打开一半' if arg.cabin else '把车换成黑色')
            p.keyboard.press('Enter')
            car.wait_for_function('auroraMeasurement.speech==="SUCCESS"',timeout=18000)
            p.keyboard.press('Escape')
            assert rows()==0 and count()==0
            data.update(typedIgnored=True,noMicOnLoadOrArm=True)
            p.keyboard.press('v')
            until(1)
            print(name,p.locator('#rows').inner_text(),flush=True)
            snap('result')
            if arg.cabin and car.locator('#vApprove').is_visible():
                assert car.evaluate('auroraMeasurement.parts.windowL')==.5
                assert '70%' in car.locator('#vTop').text_content()
                car.click('#vApprove')
                car.wait_for_function('auroraMeasurement.speech==="SUCCESS"&&auroraMeasurement.parts.windowL===.7',timeout=18000)
                data.update(confirmedSeparatelyByClick=True,windowAfterConfirmation=.7)
                assert rows()==1
                snap('manual-confirmed')
            if not arg.denied and not arg.cabin:
                p.keyboard.press('Escape')
                # Intentionally expect 100%, replay 50%. Matching just the
                # success notification would incorrectly mark a pass.
                arm(1)
                p.keyboard.press('v')
                until(2)
                snap('mismatch')
            if mode=='nominal':
                def typed(text,want):
                    p.keyboard.press('/')
                    car.fill('#sayText',text)
                    p.keyboard.press('Enter')
                    car.wait_for_function('auroraMeasurement.speech==="'+want+'"',timeout=15000)
                p.keyboard.press('Escape')
                typed('再开大一','ERROR')
                assert car.locator('#vApprove').is_visible() and car.evaluate('auroraMeasurement.parts.windowL')==.5
                snap('confirm')
                p.keyboard.press('Escape')
                typed('确认','ERROR')
                assert car.evaluate('auroraMeasurement.parts.windowL')==.5 and car.locator('#vApprove').is_hidden()
                p.keyboard.press('Escape')
                typed('把左边车窗打开一半','SUCCESS')
                p.keyboard.press('Escape')
                typed('再开大一','ERROR')
                assert car.locator('#vApprove').is_visible() and car.evaluate('auroraMeasurement.parts.windowL')==.5
                car.click('#vApprove')
                car.wait_for_function('auroraMeasurement.speech==="SUCCESS"&&auroraMeasurement.parts.windowL===.7',timeout=15000)
                assert rows()==2 and count()==2
                data.update(typedCancelBlocksTrue=True,typedClickApprove=True)
            p.click('#groupPanel summary')
            groups=p.locator('#groupRows tr')
            assert groups.count()==1 and groups.first.is_visible()
            snap('group')
            with p.expect_download(timeout=14000) as download:
                p.click('#save')
            exp=json.loads(Path(download.value.path()).read_text('utf8'))
            trials=exp['rows']
            assert len(exp['groups'])==1
            group=exp['groups'][0]
            assert group['attempts']==len(trials)
            counted=[r for r in trials if r['matched'] is not None]
            assert group['scored']==len(counted) and group['excluded']==len(trials)-len(counted)
            for name_in_group,name_in_row in [('exact','exactText'),('intent','intentMatch'),('tools','toolMatch'),('arguments','argumentMatch'),('matched','matched')]:
                assert group[name_in_group]==sum(r[name_in_row] is True for r in counted)
            assert group['requestToResult']['n']==len(counted)
            assert group['needsConfirmation']==sum(bool(r['proposal']) and not r['matched'] for r in counted)
            assert group['input']==('unverified' if arg.denied else 'declared-recording')
            assert groups.first.locator('td').nth(7).text_content()==(str(group['matched'])+'/'+str(len(counted)) if counted else '—')
            data.update(groups=exp['groups'])
            assert exp['audioStored']==False and exp['version']=='AURORA Experience 2.0'
            if comparison:
                prompt,k,target=comparison
                assert len(trials)==2 and trials[0]['matched'] and trials[1]['matched']==False,trials
                assert all(trials[0][s] for s in ['transcript','intentMatch','toolMatch','argumentMatch','toTranscriptMs'])
                assert trials[0]['setting']['key']==k and abs(trials[0]['settingAfter']-target)<1e-6
                assert trials[0]['after']==trials[0]['before'] and not trials[1]['toolMatch']
            elif arg.cabin:
                assert len(trials)==1 and trials[0]['before']==[.5,0]
                assert trials[0]['after'] in ([.5,0],[.7,0]),trials
                assert trials[0]['matched']==(trials[0]['after']==[.7,0])
                print('observed',trials[0]['verdict'],trials[0]['after'])
            elif arg.denied:
                assert len(trials)==1 and trials[0]['matched'] is None and not trials[0]['actions'] and trials[0]['after']==[0,0]
            else:
                assert len(trials)==2 and trials[0]['matched'] and trials[0]['after']==[.5,0]
                assert trials[0]['heard'] and trials[0]['listened'] and trials[0]['toTranscriptMs']>0
                assert trials[1]['matched']==False and trials[1]['target']==[1,0] and trials[1]['after']==[.5,0]
            data.update(trials=trials,micCalls=count(),tracks=car.evaluate('voiceTracks.map(a=>a.readyState)'))
            assert count()==len(trials) and all(s=='ended' for s in data['tracks'])
            p.set_viewport_size(dict(width=390,height=844))
            assert p.evaluate('document.documentElement.scrollWidth')<=390
            snap('narrow-group')
            p.on('dialog',lambda dlg:dlg.accept())
            p.click('#clear')
            assert rows()==0 and p.locator('#save').is_disabled()
            assert groups.count()==0 and not p.locator('#groupPanel').is_visible()
            p.wait_for_timeout(500)
            assert p.evaluate('document.documentElement.scrollWidth')<=390
            snap('narrow')
            assert not errors,errors
            data.update(confirmedClear=True,layout390=True,errors=errors)
            (folder/(name+'.json')).write_text(json.dumps(data,indent=2,ensure_ascii=False),'utf8')
            print('pass',name,'audio files only',flush=True)
        finally:
            b.close()
            http.shutdown()

if __name__=='__main__':
    args=argparse.ArgumentParser(description=__doc__)
    args.add_argument('--output',type=Path,default=Path(tempfile.gettempdir())/'AuroraResults')
    args.add_argument('--edge',action='store_true')
    group=args.add_mutually_exclusive_group()
    group.add_argument('--phrase',choices=['rain','heavier','night'],help='Check a weather cue against actual vehicle settings')
    group.add_argument('--fast',metavar='FFMPEG')
    group.add_argument('--denied',action='store_true')
    group.add_argument('--cabin',metavar='FFMPEG',help='Observe the half-open to 70 percent continuation at +4 dB')
    args.add_argument('--tempo',type=float,choices=[1.4,1.65],default=1.4)
    arg=args.parse_args()
    arg.output.mkdir(exist_ok=True,parents=True)
    folder=Path(tempfile.mkdtemp(prefix='voice-check-',dir=arg.output))
    print('Evidence',folder,flush=True)
    with sync_playwright() as pw,tempfile.TemporaryDirectory() as tmp:
        check(arg,folder,Path(tmp),pw)
