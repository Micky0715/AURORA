"""Time the first photography overlay and social title on a real chapter clock."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from functools import partial
from http.server import ThreadingHTTPServer
import sys,threading,json,time
import argparse,hashlib
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root))
import serve
def test(pw,port,out,mode,previous):
    css=previous if previous else root/'dist/film.css'
    result={'mode':mode,'cssSha256':hashlib.sha256(css.read_bytes()).hexdigest(),'rounds':[],'errors':[]}
    dest=out/(mode+'.json')
    if dest.exists():raise FileExistsError(dest)
    b=pw.chromium.launch(channel='msedge',args=['--use-fake-device-for-media-stream'])
    try:
        page=b.new_page(viewport={'width':1920,'height':1080})
        ev=page.evaluate
        result["browser"]=b.version
        page.on("pageerror",lambda e:result["errors"].append(str(e)))
        page.route("**/film.css",lambda r:r.fulfill(path=css,content_type="text/css"))
        page.goto('http://127.0.0.1:'+str(port)+'/?quality=high&director=1',timeout=180000)
        page.wait_for_function('window.auroraMeasurement?.samples===8',timeout=160000)
        page.mouse.click(260,135)
        ev("""()=>{
            window.hits=[];
            new PerformanceObserver(q=>q.getEntries().forEach(e=>hits.push([e.startTime,e.duration]))).observe({type:'longtask'});
            window.take3=(short)=>new Promise((resolve,reject)=>{
               const key=short?'loop':'finish',result=[];
               const begin=performance.now();
               let visible=false;
               const grid=document.getElementById('plateGuide');
               const end=document.getElementById('filmEnd');
               const next=(ts)=>{
                const a=window.auroraMeasurement.tour;
                if(a.error){reject(Error(a.error));return}
                const elapsed=performance.now()-begin;
                if(a.running&&!a.preparing){
                 visible=true;
                 result.push([ts,performance.now(),a.now,grid.hidden,+end.style.opacity]);
                }
                if(visible&&!a.running){
                  resolve({begin,elapsed,result,hits:hits.splice(0)});return
                }
                if(elapsed>60000){reject(Error('shot timeout'));return}
                requestAnimationFrame(next)
               };
               auroraDirector.start(short,key,true);
               requestAnimationFrame(next)
            })
        }""")
        for short in [False,True,False,True]:
            movie=ev('x=>take3(x)',short)
            frames=movie.pop('result')
            centre=35.08 if short else 40.74
            deltas=[]
            for j,r in enumerate(frames[1:],1):
                prev=frames[j-1];ms=round(r[0]-prev[0],2)
                deltas.append([round(prev[2],4),round(r[2],4),ms,prev[3],round(prev[4],3),round(r[1]-prev[1],2)])
            selected=[r for r in deltas if centre-.06<r[0]<centre+.53]
            visible=next((r for r in frames if (r[4]>0 if short else not r[3])),None)
            assert visible and selected and not result['errors'],result['errors']
            movie.update(scene='loop' if short else 'finish',n=len(frames),at=round(visible[2],4),region=selected,
                  worst=max(selected,key=lambda v:v[2]),peaks=sorted(deltas,key=lambda v:-v[2])[:6])
            result['rounds'].append(movie)
            print(mode,movie['scene'],movie['n'],movie['worst'],'overall',movie['peaks'][0][:3],flush=True)
            dest.write_text(json.dumps(result,indent=1),'utf8')
            page.wait_for_function('window.auroraMeasurement?.samples===8',timeout=42000)
        result["passed"]=True
        dest.write_text(json.dumps(result,indent=1),"utf8")
    finally:b.close()
if __name__=='__main__':
    cli=argparse.ArgumentParser()
    cli.add_argument('output',type=Path)
    cli.add_argument('--old-css',type=Path)
    args=cli.parse_args()
    args.output.mkdir(parents=True,exist_ok=True)
    assert (root/'public/film.css').read_bytes()==(root/'dist/film.css').read_bytes()
    ThreadingHTTPServer.request_queue_size=64
    with ThreadingHTTPServer(('127.0.0.1',0),partial(serve.StaticFiles,directory=str(root/'dist'))) as local, sync_playwright() as pw:
        threading.Thread(target=local.serve_forever,daemon=True).start()
        try:
            if args.old_css:test(pw,local.server_port,args.output,'before',args.old_css)
            test(pw,local.server_port,args.output,'release',None)
        finally:local.shutdown()
