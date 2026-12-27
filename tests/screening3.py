"""Run the self-contained player and its links from disk with network access disabled."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from urllib.parse import urlparse
from urllib.request import url2pathname
import argparse,hashlib,json

def local(url,folder):
    item=urlparse(url)
    if item.scheme in ('https','http','mailto'):return
    assert item.scheme=='file',url
    file=Path(url2pathname(item.path)).resolve()
    assert file.is_relative_to(folder) and file.is_file(),file
    return file

def layout(page):
    dims=page.evaluate("""()=>[innerWidth,innerHeight,document.documentElement.scrollWidth,document.documentElement.scrollHeight]""")
    assert dims[0]>=dims[2]-1,dims
    return dims

def evidence(page,output,name,full=False):
    page.screenshot(path=str(output/(name+'.jpg')),quality=90,full_page=full)

def test(folder,output,channel='msedge',preview=False):
    folder=folder.resolve()
    media=folder/'开始观看.html'
    info={'screens':[],'files':{},'checks':[],'documents':[]}
    errors=[]
    def state():
        (output/'test.json').write_text(json.dumps(dict(info,errors=errors),ensure_ascii=False,indent=1),'utf8')
    output.mkdir(parents=True,exist_ok=True)
    if not preview:
        root=folder/'AURORA_3.0'
        build=json.loads((root/'build.json').read_text('utf8'))
        assert build['version']=='3.0.0'
        for spec in build['files']:
            f=(root/spec['name']).resolve()
            assert f.is_relative_to(root) and f.stat().st_size==spec['size']
            with f.open('rb') as handle:
                assert hashlib.file_digest(handle,'sha256').hexdigest()==spec['sha256'],f.name
        info['build']={'checked':len(build['files']),'core':build['core']}
        print(info['build'],flush=True)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel=channel)
        info['browser']=browser.version
        try:
            for w,h in ((1500,930),(1280,720),(390,844),(360,760)):
                tab=browser.new_page(viewport={'width':w,'height':h},offline=True)
                tab.on('pageerror',lambda ex:errors.append(str(ex)))
                tab.on('request',lambda r:errors.append('Unexpected request '+r.url) if r.url.startswith(('http:','https:')) else None)
                tab.goto(media.as_uri())
                tab.wait_for_function("document.querySelector('#player').readyState>=1")
                tab.wait_for_function("[...document.querySelectorAll('img:not([loading=lazy])')].every(i=>i.complete&&i.naturalWidth>0)")
                info['screens'].append(layout(tab))
                ev=tab.evaluate
                assert ev("document.querySelectorAll('#cuts button').length===4 && player.paused && !player.error")
                evidence(tab,output,'selection-'+str(w),True)
                if not preview:
                    for link in ev("[...document.links].map(a=>a.href)"):local(link,folder)
                editions=[(0,115,66.1,.25),(1,38,30.48,.5),(2,38,2.8,1),(3,38,27.4,.25)]
                for i,duration,t,speed in (editions if w in (1500,390) else editions[1:2]):
                    cut=tab.locator('#cuts button').nth(i)
                    cut.click()
                    tab.wait_for_function("x=>Math.abs(player.duration-x)<.05&&player.readyState>=2",arg=duration)
                    tab.locator('.speed button').nth([.25,.5,1].index(speed)).click()
                    target=ev("([k,t])=>sets[k].marks.findIndex(s=>s[0]===t)",[i,t])
                    assert target>=0
                    tab.locator('#chapters button').nth(target).click()
                    tab.wait_for_function("([t,rate])=>!player.paused && !player.seeking && player.currentTime>t+.045 && player.playbackRate===rate",arg=[t,speed],timeout=15000)
                    data=ev("""()=>{const p=document.getElementById('player');return [p.currentSrc,p.duration,p.videoWidth,p.videoHeight,p.currentTime,p.playbackRate,document.getElementById('failure').hidden,document.getElementById('chapter').innerText]}""")
                    f=local(data[0],folder);data[0]=f.name
                    assert ev("source.href===player.currentSrc") and 0<data[4]-t<4 and data[6],data
                    assert data[2:4]==([1080,1920] if i%2 else [1920,1080])
                    if f.name not in info['files']:
                        with f.open('rb') as handle:
                            info['files'][f.name]=hashlib.file_digest(handle,'sha256').hexdigest()
                    ev('player.pause()')
                    info['checks'].append(dict(w=w,i=i,mark=t,result=data))
                    layout(tab)
                    if w in (1500,390):
                        tab.locator('#meter summary').click()
                        tab.wait_for_function("meter.open&&document.querySelector('#timecode').textContent.length>0")
                        if i==2:
                            # End the native insert check early enough for slow test hosts.
                            ev("player.currentTime=3.45")
                            tab.wait_for_function("!player.seeking && document.querySelector('#sample').textContent.includes('未记录车辆数据')")
                        jumps=tab.locator('#indexShift option')
                        assert jumps.count()==(10 if i==0 else 5)
                        frame=int(jumps.nth(1 if i==0 else 2).get_attribute('value'))
                        tab.select_option('#indexShift',str(frame))
                        def aligned(n):
                            tab.wait_for_function("n=>!player.seeking&&player.paused&&indexFrame===n&&Math.abs(player.currentTime*60-n)<.6",arg=n,timeout=5500)
                            assert str(n) in tab.locator('#timecode').inner_text()
                            assert tab.locator('#sample b').count()==8
                            return tab.locator('#sample b').all_inner_texts()
                        after=aligned(frame)
                        assert '右' in after[3] and int(after[4][:-1])>65,after
                        tab.locator('#prevStep').click()
                        before=aligned(frame-1)
                        assert int(after[1])==int(before[1])+1,(before,after)
                        tab.locator('#nextStep').click()
                        assert aligned(frame)==after
                        info['checks'][-1]['step']=[frame,before,after]
                        layout(tab)
                        if i==1 or w==1500:evidence(tab,output,'frame-'+str(w)+'-'+str(i),True)
                        tab.locator('#meter summary').click()
                    if i==1 or w==1500:
                        ev('window.scrollTo(0,0)')
                        evidence(tab,output,'player-'+str(w)+'-'+str(i),True)
                    state()
                if not preview and w in (390,1500):
                    home=folder/'AURORA_3.0'
                    for page in ['REPORT','BASELINE','TOOL_REGISTRY','SCRIPT_115','SCRIPT_38','ASR_LICENSES']:
                        tab.goto((home/'docs/v3'/(page+'.html')).as_uri())
                        tab.wait_for_function("[...document.images].every(i=>i.complete&&i.naturalWidth>0)")
                        sc=layout(tab)
                        report=ev("({sections:document.querySelectorAll('h2').length,imgs:document.images.length,links:[...document.links].map(a=>a.href)})")
                        for link in report['links']:local(link,folder)
                        if page=='REPORT':
                            assert report['sections']>=11 and report['imgs']>=8
                            tab.locator('#nav a').last.click()
                            assert ev('window.scrollY>100')
                            ev('window.scrollTo(0,0)')
                        evidence(tab,output,page+'-'+str(w))
                        info['documents'].append([page,sc,report['sections'],report['imgs'],len(report['links'])])
                tab.close()
                print('ok',w,len(info['checks']),'player checks',flush=True)
                state()
        finally:
            state()
            browser.close()
    assert len(info['files'])==4 and len(info['checks'])==10 and not errors,errors
    print('PASS offline screening',flush=True)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('folder',type=Path)
    parser.add_argument('output',type=Path)
    parser.add_argument('--channel',choices=('chrome','msedge'),default='msedge')
    parser.add_argument('--preview',action='store_true')
    a=parser.parse_args()
    test(a.folder,a.output,a.channel,a.preview)
