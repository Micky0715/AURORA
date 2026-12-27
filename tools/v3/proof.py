"""Windows only. Capture *our* clean test browser including its native tabs
and address bar. Never capture the screen or input from another application.
Requires Playwright, pywin32 and Pillow. Starts a real local production build.
"""
from capture import sync_playwright, root
from contextlib import contextmanager
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer
from PIL import Image
from ctypes import windll, c_void_p
from time import monotonic
import argparse,io,hashlib,json,math,threading
import win32con as W,win32gui as user,win32ui as ui,win32process as processes
import serve

def owner(handle):
    return processes.GetWindowThreadProcessId(handle)[1]

def window_of(pid):
    found=[]
    def ours(h,_):
        if owner(h)==pid and user.IsWindowVisible(h) and user.GetClassName(h).startswith('Chrome_WidgetWin') and 'AURORA' in user.GetWindowText(h):
            found.append(h)
        return True
    user.EnumWindows(ours,0)
    assert len(found)==1,found
    return found[0]

def read(pid,h,point=None):
    assert owner(h)==pid and user.IsWindowVisible(h) and 'AURORA' in user.GetWindowText(h)
    left,top,right,bottom=user.GetWindowRect(h)
    width,height=right-left,bottom-top
    original=user.GetWindowDC(h)
    dc=ui.CreateDCFromHandle(original)
    copy=dc.CreateCompatibleDC()
    bm=ui.CreateBitmap()
    bm.CreateCompatibleBitmap(dc,width,height)
    old=copy.SelectObject(bm)
    try:
        status=windll.user32.PrintWindow(c_void_p(h),c_void_p(copy.GetSafeHdc()),2)
        if status!=1:raise RuntimeError('PrintWindow failed')
        if point is not None:
            # Software pointer from the actual trusted mouse event and the
            # system cursor sprite. No changes to the global mouse cursor.
            x,y=point
            icon=user.LoadCursor(0,W.IDC_ARROW)
            user.DrawIconEx(copy.GetSafeHdc(),x-left,y-top,icon,42,42,0,None,W.DI_NORMAL)
        return Image.frombytes('RGB',(width,height),bm.GetBitmapBits(True),'raw','BGRX')
    finally:
        copy.SelectObject(old)
        user.DeleteObject(bm.GetHandle())
        copy.DeleteDC()
        dc.DeleteDC()
        user.ReleaseDC(h,original)

@contextmanager
def site():
    ThreadingHTTPServer.request_queue_size=64
    for port in range(4210,4230):
        try:server=ThreadingHTTPServer(('127.0.0.1',port),partial(serve.StaticFiles,directory=str(serve.ROOT)))
        except OSError:continue
        with server:
            thread=threading.Thread(target=server.serve_forever,daemon=True)
            thread.start()
            try:yield f'http://127.0.0.1:{port}/'
            finally:server.shutdown()
        return
    raise RuntimeError('No free demo port')

def layout(p,pid,h,w,height):
    assert owner(h)==pid
    def metrics():
        return p.evaluate("()=>({sx:screenX,sy:screenY,ow:outerWidth,oh:outerHeight,iw:innerWidth,ih:innerHeight,dpr:devicePixelRatio,hidden:document.hidden})")
    for k in range(5):
        user.SetWindowPos(h,W.HWND_BOTTOM,-4200,-3600,w,height,W.SWP_NOACTIVATE)
        p.wait_for_timeout(310)
        a,b,c,d=user.GetWindowRect(h)
        q=metrics()
        print('Layout',k,(a,b,c,d),q,flush=True)
        if q['dpr']!=1:raise RuntimeError('requires 1:1 CSS pixels')
        if q['iw']==WANTED[0] and d-b>=1020:break
        w+=WANTED[0]-q['iw']
        if k==4:raise RuntimeError('Unsupported browser dimensions')
    return q

def record(p,b,destination,portrait,draft):
    global WANTED
    w,h=WANTED=(1080,1920) if portrait else (1920,1080)
    cdp=b.new_browser_cdp_session()
    pid=next(z['id'] for z in cdp.send('SystemInfo.getProcessInfo')['processInfo'] if z['type']=='browser')
    wnd=window_of(pid)
    size=layout(p,pid,wnd,w,h)
    print('Address',p.url,flush=True)
    p.wait_for_function('window.auroraMeasurement?.samples===8',timeout=180000)
    p.wait_for_timeout(600)
    iw,ih=size['iw'],size['ih']
    sz=p.evaluate("()=>({a:auroraMeasurement.azimuth,dim:auroraMeasurement.pixels,v:auroraMeasurement.view})")
    print('Scene',sz,flush=True)
    initial=read(pid,wnd)
    initial.save(destination/'native.png')
    p.screenshot(path=str(destination/'tab.png'))
    p.evaluate("""()=>{
       window.auditProof=[];
       for (const type of ['pointerdown','pointermove','pointerup']){
        document.addEventListener(type,e=>auditProof.push([e.type,e.clientX,e.clientY,e.screenX,e.screenY,e.buttons,e.isTrusted,e.target.tagName,performance.now()]),true)
       }
    }""")
    x=iw*.602;y=ih*.539
    if draft:
        p.mouse.move(x,y);p.mouse.down()
        p.mouse.move(x-ih*.144,y+ih*.045,steps=12)
        p.wait_for_timeout(620)
        event=p.evaluate('auditProof.at(-1)')
        q=p.evaluate("()=>({a:auroraMeasurement.azimuth,dim:auroraMeasurement.pixels,v:auroraMeasurement.view})")
        print('Pointer',event,'scene',q,flush=True)
        read(pid,wnd,tuple(round(n) for n in event[3:5])).save(destination/'end.png')
        p.mouse.up()
        (destination/'pilot.json').write_text(json.dumps([p.url,size,sz,q,p.evaluate('auditProof')],ensure_ascii=False,indent=1),'utf8')
        return
    fps=60
    assert initial.width==iw==w and initial.height<=h and not size['hidden']
    url=p.url
    phase=lambda t:max(0,min(1,t))
    def ease(t):
        u=phase(t)
        return u*u*(3-2*u)
    capture=destination/'native';capture.mkdir()
    frames=destination/'frames';frames.mkdir()
    seq=[]
    count=round(fps*2.2)
    previous=None
    grab="""async()=>{
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())));
        return [auditProof.at(-1),auroraMeasurement.azimuth,auroraMeasurement.spread,auroraMeasurement.parts.doorL,auroraMeasurement.view];
    }"""
    for n in range(count):
        t=n/fps
        u=ease((t-.134)/1.07);v=ease((t-1.197)/.83)
        mx=x+ih*(.042*(ease(t/.134)-1)-.199*u+.179*v+.065*ease((t-2.05)/.32))
        my=y+ih*(.053*(1-ease(t/.13))+.043*u-.023*v+.11*ease((t-2.05)/.231))
        p.mouse.move(mx,my)
        if n==8:p.mouse.down()
        if n==123:p.mouse.up()
        event,angle,spread,door,view=p.evaluate(grab)
        assert event[6] and event[7]=='CANVAS' and not spread and not door and view=='front',event
        px,py=(round(n) for n in event[3:5])
        shot=read(pid,wnd,(px,py))
        assert shot.size==initial.size
        actual=shot.crop((round(w*.12),round(initial.height*.44),round(w*.34),round(initial.height*.674)))
        sig=hashlib.sha256(actual.tobytes()).hexdigest()[:20]
        if 12<n<121 and sig==previous and abs(angle-seq[-1]['azimuth'])>.002:
            # Wait for compositor presentation, never insert a duplicate.
            for _ in range(4):
                p.wait_for_timeout(26)
                shot=read(pid,wnd,(px,py))
                actual=shot.crop((round(w*.12),round(initial.height*.44),round(w*.34),round(initial.height*.674)))
                sig=hashlib.sha256(actual.tobytes()).hexdigest()[:20]
                if sig!=previous:break
            assert sig!=previous,('unpresented drag',n,angle)
        previous=sig
        shot.save(capture/f'{n:05d}.png',compress_level=1)
        seq.append(dict(n=n,event=event[:3]+event[5:],azimuth=angle,check=sig))
        if n%30==0:print('Native',n,'azimuth',round(angle,3),flush=True)
    events=p.evaluate('auditProof')
    assert sum(e[0]=='pointerdown' for e in events)==sum(e[0]=='pointerup' for e in events)==1
    assert all(e[6] for e in events) and sum(e[5]==1 for e in events)>=100
    arc=max(r['azimuth'] for r in seq)-min(r['azimuth'] for r in seq)
    assert arc>.72 and len({row['check'] for row in seq})>99
    # Caption typeset by Chromium. Browser chrome, perspective projection,
    # all interface elements and mouse motion are from the real instance.
    p.goto('about:blank')
    heading='''<!DOCTYPE html><html lang="zh-CN"><meta charset=utf-8>
    <style>
    html,body{margin:0;background:transparent;color:white}
    div{position:absolute;left:0;top:0;box-sizing:border-box;width:100vw;height:174px;
      font:800 FONTpx/1.3 Arial,"Microsoft YaHei",sans-serif;letter-spacing:.024em;
      display:flex;align-items:center;justify-content:center;padding-right:MARGINvw;
      text-shadow:0 3px 12px #0009;filter:drop-shadow(0 1px 4px #000);-webkit-text-stroke:.012em}
    strong{position:relative;font-weight:900}
    strong:after{content:"";position:absolute;left:.05em;bottom:-.06em;background:#fd2538;width:calc(100% - .85em);height:.064em;transform:skew(-26deg)}
    </style><div><span>打开浏览器，</span><strong>就能玩。</strong></div>'''
    p.set_content(heading.replace('FONT','75' if portrait else '58').replace('MARGIN','8.1' if portrait else '0'))
    title=Image.open(io.BytesIO(p.screenshot(omit_background=True,clip=dict(x=0,y=0,width=w,height=174)))).convert('RGBA')
    top=round((h-initial.height)*.52)
    for n,row in enumerate(seq):
        t=n/fps
        base=Image.new('RGB',(w,h),(9,10,14))
        with Image.open(capture/f'{n:05d}.png') as im:base.paste(im,(0,top))
        op=ease((t-.10)/.208)*(1-ease((t-1.985)/.181))
        if op:
            a=title.getchannel('A').point(lambda a:a*op)
            y0=(top-201 if portrait else round(h*.22)-87)+round(12*(1-op))
            base.paste(title,(0,y0),a)
        dest=frames/f'{n:05d}.jpg'
        base.save(dest,quality=98,subsampling=2)
        row['sha']=hashlib.sha256(dest.read_bytes()).hexdigest()[:20]
    report=dict(url=url,native=initial.size,viewport=[iw,ih],size=[w,h],offset=top,frames=count,fps=fps,arc=arc,
                trusted=True,pointers=len(events),browser=b.version,sequence=seq)
    (destination/'proof.json').write_text(json.dumps(report,ensure_ascii=False,indent=1),'utf8')
    print('Verified',count,'native frames',url,round(arc*180/math.pi,1),'degrees',flush=True)

def main():
    windll.user32.SetProcessDpiAwarenessContext(c_void_p(-4))
    ap=argparse.ArgumentParser()
    ap.add_argument('directory',type=Path)
    ap.add_argument('--portrait',action='store_true')
    ap.add_argument('--pilot',action='store_true')
    args=ap.parse_args()
    args.directory.mkdir(parents=True,exist_ok=False)
    with site() as address,sync_playwright() as pw:
        b=pw.chromium.launch(channel='chrome',headless=False,ignore_default_args=['--enable-automation'],args=[
            '--force-device-scale-factor=1','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding',
            '--disable-background-timer-throttling','--window-position=-4200,-3600','--window-size=1080,900','--force-dark-mode',
            '--no-first-run','--no-default-browser-check','--disable-infobars','--disable-session-crashed-bubble'])
        try:
            p=b.new_page(no_viewport=True,locale='zh-CN',reduced_motion='no-preference')
            failures=[]
            p.on('pageerror',lambda e:failures.append(str(e)))
            p.goto(address,timeout=180000)
            record(p,b,args.directory,args.portrait,args.pilot)
            assert not failures,failures
        finally:b.close()
if __name__=='__main__':main()
