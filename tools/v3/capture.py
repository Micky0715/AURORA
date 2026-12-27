"""Deterministic, tab-only master. Run npm run build first. Requires Python + Playwright."""
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer
from playwright.sync_api import sync_playwright,Error as PlaywrightError
from contextlib import contextmanager
import argparse,base64,hashlib,json,sys,time,threading

folder=Path(__file__).resolve().parent
root=folder.parent.parent
sys.path.insert(0,str(root))

@contextmanager
def local_site():
    from serve import StaticFiles,ROOT
    assert (ROOT/'index.html').is_file(),'npm run build'
    ThreadingHTTPServer.request_queue_size=64
    with ThreadingHTTPServer(('127.0.0.1',0),partial(StaticFiles,directory=str(ROOT))) as server:
        thread=threading.Thread(target=server.serve_forever,daemon=True)
        thread.start()
        try:yield f'http://127.0.0.1:{server.server_port}/'
        finally:server.shutdown()

def rendition(edition):
    portrait=edition in ('douyin','clean')
    return (115 if edition=='cinematic' else 38),(1080,1920) if portrait else (1920,1080)

def ram_pause(page):
    # A commit-limited system can lose both WebGL and the browser's surface.
    # Delay the next offline tick if another application temporarily owns
    # the memory. No frames pass and the OfflineAudioContext stays suspended.
    if sys.platform!='win32':return 0.
    import ctypes
    class Status(ctypes.Structure):
        _fields_=[('size',ctypes.c_uint32),('load',ctypes.c_uint32)]+[
            (name,ctypes.c_uint64) for name in ('physical','available','limit','commitFree','address','free','ext')]
    status=Status()
    status.size=ctypes.sizeof(status)
    now=time.monotonic()
    for i in range(480):
        if not ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(status)):return 0.
        if status.commitFree>=(940 if i else 620)*1024*1024 and status.available>(770 if i else 510)*1024*1024:
            if not i:return 0.
            print('Surface available again',round(time.monotonic()-now,1),flush=True)
            return time.monotonic()-now
        if i%45==0:print('Offline clock suspended for memory',status.commitFree,flush=True)
        page.wait_for_timeout(1000)
    raise RuntimeError('Waiting for memory timed out. Continue this take with --resume.')

def plan(out,edition,fps,extras,version,draft,resume):
    # Identify the exact code, assets, renderer and shot configuration.
    stamp=hashlib.sha256()
    files=[folder/'transport.js',Path(__file__)]
    files+=[v for v in sorted((root/'dist').rglob('*')) if v.is_file() and not
            v.relative_to(root/'dist').parts[0].startswith(('compare','changes3'))]
    for file in files:
        stamp.update(str(file.relative_to(root)).encode('utf8'))
        with file.open('rb') as f:
            for b in iter(lambda:f.read(1<<19),b''):stamp.update(b)
    data=dict(edition=edition,fps=fps,extras=sorted(extras),browser=version,
              draft=draft,sha256=stamp.hexdigest())
    receipt=out/'recipe.json'
    if not resume:
        receipt.write_text(json.dumps(data,indent=1),'utf8')
        return []
    if (out/'take.json').exists() or draft or json.loads(receipt.read_text('utf8'))!=data:
        raise ValueError('Need a matching, interrupted full-resolution recording')
    # Keep the longest complete log in case the earlier retry also stopped.
    old=[]
    for label in ('checkpoint.jsonl','frames.jsonl'):
        f=out/label
        if not f.exists():continue
        rows=[]
        for s in f.read_bytes().splitlines():
            try:q=json.loads(s)
            except (ValueError,UnicodeDecodeError):break
            if q.get('frame')!=len(rows) or not q.get('sha'):break
            rows.append(q)
        if len(rows)>len(old):
            old=rows
            if label=='frames.jsonl':
                (out/'checkpoint.jsonl').write_bytes(f.read_bytes())
    # Re-capture the last second. Re-render every previous state in order
    # for physics, dialogue, rain, exposure and the entire audio stream.
    end=max(0,len(old)-fps)
    for n,r in enumerate(old[:end]):
        f=out/'frames'/f'{n:05d}.jpg'
        if not f.is_file() or hashlib.sha256(f.read_bytes()).hexdigest()[:20]!=r['sha']:
            end=n
            break
    print('Verified prefix',end,flush=True)
    return old[:end]

def verify_match(prior,current):
    from PIL import Image,ImageChops,ImageStat
    import io
    with Image.open(prior) as a,Image.open(io.BytesIO(current)) as b:
        err=max(ImageStat.Stat(ImageChops.difference(a.convert('RGB'),b.convert('RGB'))).mean)
    if err>1.5:raise RuntimeError(f'Inconsistent render at join ({err:.4f}). Start a fresh take.')
    return err

def zip_flat(a,b):
    if not isinstance(a,list):return [(a,b)]
    assert len(a)==len(b)
    return zip(a,b)

def image_at(cdp,page,kind,n,retried):
    # A compositor can transiently lose a surface (power transition or display
    # resize). The app and the offline mixer stay stopped on this exact tick.
    # Never write a previous picture, skip this tick, or accept a lost context.
    for attempt in range(7):
        try:
            data=cdp.send('Page.captureScreenshot',dict(format=kind,quality=98,
                optimizeForSpeed=attempt<2,fromSurface=True,captureBeyondViewport=False))
            raw=base64.b64decode(data['data'])
            assert len(raw)>1000 and page.evaluate('!window.__auroraLost'),('Empty or lost surface',n)
            return raw
        except PlaywrightError as error:
            if 'Unable to capture screenshot' not in str(error) or attempt>=6:raise
            if page.evaluate('window.__auroraLost'):raise RuntimeError('GPU context lost')
            retried.append([n,attempt+1])
            print('Surface retry',n,attempt+1,flush=True)
            page.wait_for_timeout(min(2100,120*2**attempt))
    raise RuntimeError('Cannot recover surface')

def export(page,destination,edition='social',fps=60,draft=False,limit=None,extras=(),checkpoints=(),resume=False):
    seconds,size=rendition(edition)
    destination=Path(destination)
    destination.mkdir(parents=True,exist_ok=True)
    frames=destination/'frames'
    frames.mkdir(exist_ok=True)
    history=plan(destination,edition,fps,extras,page.context.browser.version,draft,resume)
    cdp=page.context.new_cdp_session(page)
    source=(folder/'transport.js').read_text('utf8')
    ev=page.evaluate
    retried=[];matches=[];paused=0.
    ev("""()=>{window.__auroraLost=false;window.addEventListener('webglcontextlost',()=>{window.__auroraLost=true},true)}""")
    start=ev(source,{'seconds':seconds,'fps':fps})
    print('Start',start,flush=True)
    assert start['clean']==(edition=='clean')
    assert tuple(start['pixels'])==size,(size,start)
    page.keyboard.press('t' if seconds==115 else 'Shift+t')
    assert ev('auroraExport.started()')
    ev('document.fonts.ready.then(()=>true)')
    print('Ready',edition,size,'at',fps,'fps',flush=True)
    last=seconds*fps
    t0=time.monotonic()
    seen=set()
    with (destination/'frames.jsonl').open('w',encoding='utf8') as f:
        for n in range(last+1):
            if not n%10:paused+=ram_pause(page)
            data=ev('n=>auroraExport.frame(n)',n)
            if n==last:break
            cut=data['scene']
            if cut not in seen or n%(fps*5)==0:
                f.flush()
                print(n,round(data['t'],3),cut,data['status'],round(time.monotonic()-t0,1),flush=True)
            snap=not draft or n in checkpoints or n%(fps//2)==0 or cut not in seen or n==last-1
            seen.add(cut)
            if n<len(history):
                record=history[n]
                for k in ('t','mix','scene','status','lens','speech','paint','mode','gear','shiftCount','cycles','road'):
                    if data[k]!=record[k]:raise ValueError('Cannot resume '+str((k,n,data[k],record[k])))
                for k in ('s','kph','spread','rain','wiper','angle','pull','reach','windows','doors','seat','covers'):
                    if any(abs(x-y)>.00005 for x,y in zip_flat(data[k],record[k])):
                        raise ValueError('State mismatch '+str((n,k)))
                if n in (len(history)-1,len(history)-2,max(0,len(history)-9)):
                    path=frames/f'{n:05d}.jpg'
                    matches.append([n,verify_match(path,image_at(cdp,page,'jpeg',n,retried))])
                data=record
            elif snap:
                kind='png' if n in extras else 'jpeg'
                raw=image_at(cdp,page,kind,n,retried)
                if kind=='png':
                    (destination/f'plate-{n:05d}.png').write_bytes(raw)
                    raw=image_at(cdp,page,'jpeg',n,retried)
                (frames/f'{n:05d}.jpg').write_bytes(raw)
                data['sha']=hashlib.sha256(raw).hexdigest()[:20]
            f.write(json.dumps(data,separators=(',',':'),ensure_ascii=False)+'\n')
            if limit and n+1>=limit:
                print('Pilot only',n+1,'frames',flush=True)
                return
    with page.expect_download(timeout=120000) as item:
        final=ev('auroraExport.end()')
    final.update(edition=edition,surfaceRetries=retried,memoryPause=paused,resumedFrames=len(history),joinChecks=matches,viewport=size,fps=fps,draft=draft,
                 elapsed=time.monotonic()-t0,browser=page.context.browser.version)
    pcm=destination/'post-master.f32'
    item.value.save_as(pcm)
    assert pcm.stat().st_size==seconds*48000*2*4
    (destination/'take.json').write_text(json.dumps(final,indent=1,ensure_ascii=False),'utf8')
    assert len(seen)==(12 if seconds==115 else 10)
    assert len(final['tour']['played'])==(13 if seconds==115 else 9)
    assert not final['microphones'] and not final['clipped']
    assert not final['audio']['missing'] and final['audio']['contexts']==1
    assert final['audio']['shifts']==(9 if seconds==115 else 4)
    print('Mastered',final['frames'],'frames, peak',final['peak'],'rms',final['rms'],
          'audio nodes still live',final['audio']['live'],flush=True)

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('edition',choices=['cinematic','social','douyin','clean'])
    parser.add_argument('destination',type=Path)
    parser.add_argument('--fps',type=int,default=60,choices=[30,60])
    parser.add_argument('--browser',default='msedge',choices=['msedge','chrome','chromium'])
    parser.add_argument('--draft',action='store_true')
    parser.add_argument('--resume',action='store_true',help='verify and continue an interrupted full take')
    parser.add_argument('--frames',type=int)
    parser.add_argument('--plates',type=int,nargs='*',default=[])
    args=parser.parse_args()
    seconds,(w,h)=rendition(args.edition)
    if not args.resume and args.destination.exists() and any(args.destination.iterdir()):
        parser.error('Pick a new empty directory for each take')
    with local_site() as address,sync_playwright() as pw:
        browser=pw.chromium.launch(channel=args.browser)
        try:
            p=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=1,reduced_motion='no-preference')
            errors=[]
            p.on('pageerror',lambda e:errors.append(str(e)))
            p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
            p.goto(address+'?record=1&quality=high'+('&clean=1' if args.edition=='clean' else ''),timeout=150000)
            p.wait_for_function('window.auroraMeasurement?.samples===8',timeout=185000)
            assert not errors,errors
            export(p,args.destination,args.edition,args.fps,args.draft,args.frames,args.plates,resume=args.resume)
            assert not errors,errors
        finally:browser.close()
if __name__=='__main__':main()
