"""Run the shipped instructions, comparison slider or Vite-only tree monitor."""
from pathlib import Path
from contextlib import contextmanager
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
import argparse,json,subprocess

root=Path(__file__).resolve().parents[1]

@contextmanager
def development():
    boot="""import {createServer} from 'vite';
const server=await createServer({logLevel:'silent',server:{host:'127.0.0.1',port:0,open:false}});
await server.listen();console.log(server.resolvedUrls.local[0]);
process.stdin.resume();process.stdin.once('data',async()=>{await server.close();process.exit(0)});"""
    with subprocess.Popen(['node','--input-type=module','-e',boot],cwd=root,stdin=subprocess.PIPE,
                          stdout=subprocess.PIPE,text=True,encoding='utf-8') as vite:
        try:
            url=vite.stdout.readline().strip()
            assert url.startswith('http://127.0.0.1:')
            yield url
        finally:
            if vite.poll() is None:
                try:vite.communicate('close',timeout=10)
                except subprocess.TimeoutExpired:vite.terminate();vite.wait(10)

def readout(pg,target):
    pg.wait_for_function('window.auroraMeasurement?.samples===8',timeout=180000)
    pg.click('#goDrive')
    pg.wait_for_function("auroraMeasurement.drive.active&&document.body.classList.contains('driving')",timeout=90000)
    field=pg.locator('[placeholder="Tree ID"]')
    field.wait_for(state='visible',timeout=24000)
    pg.wait_for_function("document.querySelector('pre')?.textContent?.includes('Root height')")
    tree=field.input_value()
    assert tree
    def panel():
        text=pg.locator('pre').inner_text()
        return {k.strip():v.strip() for l in text.splitlines() for k,v in [l.split('  ',1)]}
    a=panel()
    assert a.keys()>={'Tree ID','Chunk ID','World (m)','Root height','Terrain','LOD H/M/F','Visibility','Distance XZ','Scale','Chunk'}
    assert a['Tree ID']==tree
    pg.keyboard.down('w')
    try:pg.wait_for_function('auroraMeasurement.drive.travel>35',timeout=27000)
    finally:pg.keyboard.up('w')
    pg.wait_for_timeout(220)
    b=panel()
    for k in ('World (m)','Root height','Terrain','Scale','Chunk ID','Tree ID'):assert a[k]==b[k],(a,b)
    assert a['Distance XZ']!=b['Distance XZ']
    pg.screenshot(path=str(target/'tree.jpg'),quality=93)
    pg.get_by_text('跟踪最近',exact=True).click()
    pg.wait_for_timeout(240)
    nearby=field.input_value()
    assert nearby and nearby!=tree
    field.fill(tree.lower());field.press('Enter')
    pg.wait_for_function("id=>document.querySelector('pre').textContent.split('\\n')[0].endsWith(id)",arg=tree)
    field.blur();pg.keyboard.press('Escape')
    pg.wait_for_function("!auroraMeasurement.drive.active&&auroraMeasurement.samples===8",timeout=30000)
    field.wait_for(state='hidden')
    pg.keyboard.press('Shift+t')
    pg.wait_for_function("auroraMeasurement.tour.running&&auroraMeasurement.drive.active&&auroraMeasurement.tour.now>.2",timeout=36000)
    assert not field.is_visible()
    pg.keyboard.press('Escape')
    pg.wait_for_function("!auroraMeasurement.tour.running&&auroraMeasurement.samples===8",timeout=30000)
    return dict(first=a,later=b,nearest=nearby)

def publication(pg,target,site):
    rows=[]
    for w,h in ((1500,930),(1280,720),(390,844)):
        pg.set_viewport_size(dict(width=w,height=h))
        pg.goto((site/'开始使用.html').as_uri())
        pg.evaluate('document.fonts.ready.then(()=>true)')
        assert pg.evaluate("document.documentElement.scrollWidth<=innerWidth")
        assert not pg.evaluate("Array.from(document.images).some(x=>x.complete&&!x.naturalWidth)")
        pg.screenshot(path=str(target/f'guide-{w}.jpg'),quality=92)
        pg.locator('nav a').last.click()
        pg.wait_for_url('**/changes3/index.html')
        pg.wait_for_function("document.querySelector('#old').naturalWidth>0")
        picker=pg.locator('#places')
        count=picker.locator('option').count();assert count==18
        for idx in range(count):
            picker.select_option(str(idx))
            pg.wait_for_function("""id=>['old','nextImage'].every((k,n)=>{
                const a=document.getElementById(k);
                return a.src.endsWith(String(id).padStart(2,'0')+'-'+(n+2)+'.webp')&&a.naturalWidth===1920&&a.naturalHeight===1080;
            })""",arg=idx)
        pg.locator('#next').click()
        assert picker.input_value()=='0'
        pg.locator('#prev').click()
        assert picker.input_value()=='17'
        picker.select_option('8')
        pg.wait_for_function("document.querySelector('#title').textContent.includes('115')")
        pg.locator('[data-p="100"]').click()
        assert pg.locator('#blend').input_value()=='100'
        pg.locator('#blend').focus()
        pg.keyboard.press('ArrowLeft')
        assert pg.locator('#blend').input_value()=='99'
        pg.locator('[data-p="50"]').click()
        assert not pg.locator('#issue').is_visible()
        assert pg.evaluate("document.documentElement.scrollWidth<=innerWidth")
        pg.evaluate('window.scrollTo(0,0)')
        pg.screenshot(path=str(target/f'compare-{w}.jpg'),quality=92,full_page=True)
        rows.append([w,h,count])
    return rows

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('mode',choices=['guide','debug'])
    parser.add_argument('target',type=Path)
    parser.add_argument('--site',type=Path,default=root)
    parser.add_argument('--channel',default='msedge')
    args=parser.parse_args()
    args.target.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel=args.channel)
        try:
            pg=b.new_page(viewport=dict(width=1490,height=880))
            errors=[]
            pg.on('pageerror',lambda e:errors.append(str(e)))
            if args.mode=='debug':
                with development() as url:
                    pg.goto(url+'?vegetation=1',timeout=150000)
                    data=readout(pg,args.target)
                    pg.goto('about:blank')
            else:data=publication(pg,args.target,args.site.resolve())
            assert not errors,errors
            (args.target/(args.mode+'.json')).write_text(json.dumps(dict(data=data,browser=b.version),indent=1,ensure_ascii=False),'utf8')
            print('PASS',args.mode,data)
        finally:b.close()
