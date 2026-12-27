"""Visit and pause two actual titles. Optionally compare an older film.css on the same frames."""
from pathlib import Path
import argparse,sys,threading,json,io,hashlib
from http.server import ThreadingHTTPServer
from functools import partial
from playwright.sync_api import sync_playwright
from PIL import Image,ImageChops,ImageStat

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
import serve

def check(folder,previous=None,channel='msedge'):
    folder.mkdir(parents=True,exist_ok=True)
    css=(ROOT/'dist/film.css').read_bytes()
    assert css==(ROOT/'public/film.css').read_bytes()
    report=dict(compiledCss=hashlib.sha256(css).hexdigest(),errors=[],shots=[])
    if previous:
        report['previousCss']=hashlib.sha256(previous.read_bytes()).hexdigest()
    def save():
        (folder/'titles.json').write_text(json.dumps(report,indent=2,ensure_ascii=False),'utf8')
    ThreadingHTTPServer.request_queue_size=64
    stream=partial(serve.StaticFiles,directory=str(ROOT/'dist'))
    with ThreadingHTTPServer(('127.0.0.1',0),stream) as app, sync_playwright() as pw:
        threading.Thread(target=app.serve_forever,daemon=True).start()
        browser=pw.chromium.launch(channel=channel)
        try:
            report['browser']=browser.version
            p=browser.new_page(viewport={'width':1920,'height':1080},device_scale_factor=1)
            ev=p.evaluate
            p.on('pageerror',lambda e:report['errors'].append(str(e)))
            p.goto('http://127.0.0.1:'+str(app.server_port)+'/?quality=high&director=1',timeout=180000)
            p.wait_for_function('window.auroraMeasurement?.samples===8',timeout=170000)
            p.mouse.click(280,340)
            # Keep controls off the still. The app is paused through the public director interface.
            p.add_style_tag(content='#tourBar{display:none!important}')
            if previous:
                ev("""css=>{
                    const runtime=document.querySelector("link[href$='film.css']");
                    const old=document.createElement('style');
                    old.textContent=css;runtime.after(old);old.disabled=true;
                    window.compareStyle=release=>{old.disabled=release;runtime.disabled=!release};
                }""",previous.read_text('utf8'))
            def settle():
                ev("""()=>new Promise(ok=>{
                    let n=0;
                    const step=()=>++n<32 ? requestAnimationFrame(step) : ok(true);
                    requestAnimationFrame(step);
                })""")
            def snap(stem):
                ev("()=>document.fonts.ready.then(()=>true)")
                settle()
                p.wait_for_timeout(270)
                raw=p.screenshot(path=str(folder/(stem+'.png')),type='png')
                return Image.open(io.BytesIO(raw)).convert('RGB')
            for short,key,at in [(False,'finish',41.12),(True,'loop',36.33)]:
                ev('([short,key])=>auroraDirector.start(short,key,true)',[short,key])
                p.wait_for_function("""t=>{
                    const m=auroraDirector.stats();
                    if(m.error)throw new Error(m.error);
                    if(!m.running||m.preparing||m.now<t)return false;
                    auroraDirector.pause(true);return true;
                }""",arg=at,timeout=60000)
                t=ev('auroraDirector.stats().now')
                for frame,w,h in [('landscape',1920,1080),('portrait',1080,1920)]:
                    p.set_viewport_size({'width':w,'height':h})
                    ev('frame=>auroraDirector.frame(frame)',frame)
                    p.wait_for_timeout(1320)
                    settle()
                    stem=key+'-'+frame
                    data=ev("""()=>{
                        const g=document.querySelector('#plateGuide');
                        const e=document.querySelector('#filmEnd');
                        const tour=document.querySelector('#tour');
                        const bg=getComputedStyle(tour,'::before');
                        return {guide:!g.hidden,opacity:+e.style.opacity,shade:+bg.opacity,
                            hasShade:bg.backgroundImage!=='none',header:document.querySelector('#endQuestion').textContent,
                            width:tour.offsetWidth,height:tour.offsetHeight,paused:auroraDirector.stats().paused};
                    }""")
                    assert data['paused'] and data['width']==w and data['height']==h
                    if short:
                        assert data['opacity']==1 and data['shade']==1 and data['hasShade'] and '下一辆' in data['header']
                    else:assert data['guide']
                    shot=dict(cut=key,format=frame,seconds=t,state=data)
                    report['shots'].append(shot)
                    if previous:
                        baseline=snap(stem+'-control')
                        ev("compareStyle(false)")
                        a=snap(stem+'-before')
                        ev("compareStyle(true)")
                    b=snap(stem+'-after')
                    if previous:
                        control=ImageChops.difference(baseline,b)
                        shot['releaseRepeatMeanAbsRgb8']=ImageStat.Stat(control).mean
                        delta=ImageChops.difference(a,b)
                        shot['meanAbsRgb8']=ImageStat.Stat(delta).mean
                        shot['maxAbsRgb8']=[k[1] for k in delta.getextrema()]
                        shot['overFiveLuma']=sum(delta.convert('L').histogram()[6:])
                    assert ev('auroraDirector.stats().now')==t
                    print(stem,t,shot.get('meanAbsRgb8'),flush=True)
                    save()
                ev('auroraDirector.frame("landscape")')
                ev('auroraDirector.stop()')
                p.set_viewport_size({'width':1920,'height':1080})
                p.wait_for_function('!auroraMeasurement.tour.running&&auroraMeasurement.samples===8',timeout=44000)
            assert not report['errors'] and len(report['shots'])==4
            report['passed']=True
        finally:
            save();browser.close();app.shutdown()

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('target',type=Path)
    parser.add_argument('--old-css',type=Path)
    parser.add_argument('--channel',choices=['msedge','chrome'],default='msedge')
    a=parser.parse_args()
    check(a.target,a.old_css,a.channel)
