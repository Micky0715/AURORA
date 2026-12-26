"""Optional UI regression suite. Run with desktop Python/Playwright, not the embedded runtime."""
import argparse
from functools import partial
from http.server import ThreadingHTTPServer
import json
from pathlib import Path
import runpy
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import wave

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
cases = root / 'tests' / 'browser'
sys.path.insert(0, str(root))
import serve

def arguments():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('suite', choices=['showroom','drive','mechanisms','controls','playback','playlist','handoff','voice','engines','conversation','benchmark','road_controls','run_controls'])
    parser.add_argument('--edge', action='store_true')
    film = parser.add_mutually_exclusive_group()
    film.add_argument('--quick', action='store_true', help='45-second film')
    film.add_argument('--rain', action='store_true', help='30-second continuous wet tunnel run')
    parser.add_argument('--clean', action='store_true', help='hide all UI in the rain run')
    parser.add_argument('--tiers', action='store_true', help='compare rain at all 3 settings without reloading, starting on High')
    parser.add_argument('--cycles', action='store_true', help='four further chapter sweeps after benchmark')
    parser.add_argument('--audit', action='store_true', help='temporary Vite renderer telemetry, needs npm ci')
    parser.add_argument('--quality', choices=['high','medium','low'], default='high')
    parser.add_argument('--missing', action='store_true', help='deliberately corrupt dialogue decode, handoff test only')
    parser.add_argument('--denied', action='store_true', help='refuse input in a fresh headless profile')
    parser.add_argument('--output', type=Path, default=Path(tempfile.gettempdir())/'AuroraResults')
    return parser.parse_args()

def stage_audit(stage):
    """Attach read-only test probes and private camera setup only in a fresh staged build."""
    if not (root/'node_modules'/'vite').is_dir():
        raise RuntimeError('The temporary audit build needs npm ci in the project folder first.')
    for f in [*root.glob('*.ts'),root/'index.html',root/'package.json']:
        shutil.copy2(f,stage/f.name)
    file=stage/'scene.ts'
    source=file.read_text('utf8')
    point=' renderer.setAnimationLoop(now=>{'
    assert source.count(point)==1
    probe=""" const log17:any[]=[];
 renderer.info.autoReset=false;let l17=0;
 window.lab={renderer,camera,controls,shot,choose,assistant,vehicle,log:log17,car,occluders,partAction,updateParts,positions,setSpread,drive};
 renderer.setAnimationLoop(now=>{
 if(l17)log17.push([now-l17,renderer.info.render.calls,renderer.info.render.triangles,renderer.info.memory.geometries,renderer.info.memory.textures,renderer.info.programs?.length]);
 l17=now;renderer.info.reset();"""
    file.write_text(source.replace(point,probe),'utf8')
    command="import {build} from 'vite';await build({base:'./',publicDir:"+json.dumps((root/'public').as_posix())+"})"
    subprocess.run(['node','--input-type=module','-e',command],cwd=stage,check=True)
    return stage/'dist'

def input_device(scratch,clip='half'):
    """Pad the bundled generated driver utterance. No real input device is used."""
    path=scratch/'generated-replay.wav'
    with wave.open(str(root/'public/assets/acoustics/voice2'/(clip+'.wav')),'rb') as src:
        assert src.getnchannels()==1 and src.getsampwidth()==2
        rate=src.getframerate()
        with wave.open(str(path),'wb') as dst:
            dst.setnchannels(1)
            dst.setsampwidth(2)
            dst.setframerate(rate)
            dst.writeframes(bytes(int(.8*rate)*2)+src.readframes(src.getnframes())+bytes(rate*2*50))
    return str(path.resolve())

def execute(args, pw, scratch, report):
    label=args.suite
    audit=args.audit or label in ['showroom','drive','mechanisms','controls','voice']
    site=stage_audit(scratch) if audit else root/'dist'
    if not (site/'index.html').is_file():
        raise RuntimeError('Missing dist/index.html. Run npm run build or use the full release.')
    flags={'hd','idle','audit' if audit else 'prod',args.quality}
    for name in ['quick','rain','clean','edge','cycles','missing','tiers']:
        if getattr(args,name):flags.add(name)
    browser_flags=['--use-fake-device-for-media-stream']
    if not args.denied and label in ('voice','handoff','engines'):
        browser_flags+=['--use-fake-ui-for-media-stream','--use-file-for-fake-audio-capture='+input_device(scratch)]
        flags.add('replay')
    ThreadingHTTPServer.request_queue_size=64
    with ThreadingHTTPServer(('127.0.0.1',0),partial(serve.StaticFiles,directory=str(site))) as server:
        worker=threading.Thread(target=server.serve_forever,daemon=True)
        worker.start()
        b=pw.chromium.launch(channel='msedge' if args.edge else 'chrome',args=browser_flags)
        try:
            p=b.new_page(viewport={'width':1920,'height':1080})
            bc=b.new_browser_cdp_session()
            meta=bc.send('SystemInfo.getInfo')['gpu']
            adapter=meta.get('auxAttributes',{}).get('glRenderer','')
            def gpu():
                if sys.platform!='win32':return None
                try:
                    found=next(info for info in bc.send('SystemInfo.getProcessInfo')['processInfo'] if info['type'].lower()=='gpu')
                    return runpy.run_path(str(cases/'gpumem.py'))['get'](found['id'])
                except (OSError,StopIteration,AssertionError):
                    return None
            baseline=gpu() if label=='benchmark' else None
            print(b.version,adapter,sorted(flags),flush=True)
            errors=[]
            p.on('pageerror',lambda err:errors.append(str(err)))
            p.on('console',lambda msg:errors.append(msg.text) if msg.type=='error' else None)
            p.add_init_script("""window._longTasks=[];
new PerformanceObserver(e=>e.getEntries().forEach(i=>window._longTasks.push([Math.round(i.startTime),Math.round(i.duration)]))).observe({type:'longtask',buffered:true});
function check(){if(document.getElementById('loading')?.hidden)performance.mark('first');else requestAnimationFrame(check)}
requestAnimationFrame(check)""")
            p.goto(f'http://127.0.0.1:{server.server_port}/?quality={args.quality}',timeout=150000)
            wait=p.wait_for_function
            def get():return p.evaluate('auroraMeasurement')
            def ready():wait('window.auroraMeasurement?.samples===8',timeout=150000)
            def click(selector):p.click(selector,timeout=50000)
            def view(v):
                click('[data-menu=views]')
                click('[data-view='+v+']')
                ready()
            def snap(name,t=100):
                p.wait_for_timeout(t)
                p.screenshot(path=str(report/(label+'-'+name+'.png')))
            ready()
            if label not in ('benchmark','playback','playlist'):snap('home')
            env=dict(p=p,b=b,d=report,label=label,wait=wait,get=get,ready=ready,click=click,view=view,snap=snap,
                     errors=errors,flags=flags,json=json,time=time,adapter=adapter,baseline=baseline,gpu=gpu,preset=args.quality)
            # Keep failure evidence even when a short-lived UI state expires
            # between two Playwright calls. This observer only runs in a test.
            if label not in ('benchmark','playback','playlist'):
                p.evaluate("""()=>{
                   const box=document.getElementById('speech'),trace=window.testEvents=[];
                   function event(tag){
                      const m=window.auroraMeasurement;
                      trace.push([Math.round(performance.now()),tag,document.visibilityState,
                          m.speech,m.tour.chapter,m.tour.now,m.audio.state,
                          document.getElementById('vTop').textContent,document.getElementById('vDetail').textContent]);
                      if(trace.length>80)trace.shift();
                   }
                   new MutationObserver(()=>event('speech')).observe(box,{attributes:true,attributeFilter:['data-state']});
                   for(let n of ['visibilitychange','fullscreenchange','webglcontextlost','webglcontextrestored'])
                     document.addEventListener(n,()=>event(n),true);
                   window.addEventListener('blur',()=>event('blur'));
                }""")
            try:
                runpy.run_path(str(cases/(label+'.py')),init_globals=env)
                assert not errors,errors
            except Exception:
                print('Page errors:',errors,flush=True)
                try:
                    detail=p.evaluate("""()=>({last:window.auroraMeasurement,events:window.testEvents,
                             pressLog:window.pressLog,focus:document.activeElement?.id,visibility:document.visibilityState,
                             longTasks:window._longTasks.slice(-25),time:performance.now()})""")
                    (report/'failure.json').write_text(json.dumps(detail,ensure_ascii=False,indent=1),'utf8')
                    p.screenshot(path=str(report/'failure.jpg'),quality=86,timeout=7500)
                except Exception as e:
                    print('Could not capture browser failure',str(e)[:180],flush=True)
                raise
        finally:
            b.close()
            server.shutdown()

if __name__=='__main__':
    args=arguments()
    args.output.mkdir(parents=True,exist_ok=True)
    report=Path(tempfile.mkdtemp(prefix=args.suite+'-',dir=args.output))
    print('Evidence',report,flush=True)
    # Staging inside the project makes the checked-in npm versions resolvable by Vite.
    with tempfile.TemporaryDirectory(dir=root,prefix='.aurora-ui-') as tmp, sync_playwright() as pw:
        execute(args,pw,Path(tmp),report)
    print('PASS',args.suite,report)
