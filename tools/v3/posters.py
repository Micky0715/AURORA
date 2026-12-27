"""Typeset posters directly from high-quality browser shots. No stock imagery."""
from playwright.sync_api import sync_playwright
import argparse,base64,json,hashlib
from pathlib import Path

def asset(path):
    mime='image/png' if path.suffix.lower()=='.png' else 'image/jpeg'
    return 'data:'+mime+';base64,'+base64.b64encode(path.read_bytes()).decode()

def plate(where,k):
    png=where/f'plate-{k:05d}.png'
    return png if png.exists() else where/'frames'/f'{k:05d}.jpg'

def posters(args):
    target=args.out
    target.mkdir(parents=True,exist_ok=True)
    template=Path(__file__).with_name('poster.html').read_text('utf8')
    inputs=[plate(args.cinematic,args.car),plate(args.clean,args.gate),plate(args.clean,args.road)]
    sources={}
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='msedge')
        pg=browser.new_page(viewport={'width':1080,'height':1920},device_scale_factor=1)
        for i,name in enumerate(('A','B')):
            files=[inputs[0],inputs[1+i]]
            html=template.replace('STYLE',name).replace('STUDIO',asset(files[0])).replace('INSIDE',asset(files[1]))
            pg.set_content(html)
            pg.evaluate('()=>Promise.all(Array.from(document.images,t=>t.decode())).then(()=>document.fonts.ready).then(()=>true)')
            box=pg.evaluate("""()=>{const r=document.querySelector('body.B .salon,body.A .hook'),s=document.createRange();s.selectNodeContents(r);return s.getBoundingClientRect().toJSON()}""")
            print(name,box)
            assert box['left']>6 and box['right']<1074 and box['top']>240
            dest=target/('AURORA_3.0_Cover'+('' if name=='A' else '_B')+'.png')
            pg.screenshot(path=str(dest),type='png')
            sources[name]=dict(title=pg.locator('.hook' if i==0 else '.salon').text_content(),box=box,
                inputs=[dict(frame=f.name,sha=hashlib.sha256(f.read_bytes()).hexdigest()) for f in (files if i else files[1:])])
        browser.close()
    (target/'posters.json').write_text(json.dumps(sources,ensure_ascii=False,indent=1),'utf8')
if __name__=='__main__':
    p=argparse.ArgumentParser()
    for n in ('cinematic','clean','out'):p.add_argument(n,type=Path)
    p.add_argument('--car',type=int,default=780);p.add_argument('--gate',type=int,default=22)
    p.add_argument('--road',type=int,default=8)
    posters(p.parse_args())
