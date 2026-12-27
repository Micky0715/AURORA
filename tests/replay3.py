"""Play all four local releases using the shipping UI, without any canvas readback.
Run separately from WebGL tests, encoding and unpacking. No real input devices.
"""
from pathlib import Path
from urllib.parse import unquote,urlsplit
from playwright.sync_api import sync_playwright
import argparse,hashlib,json

def play(folder,output,channel):
    player=folder/'开始观看.html'
    output.parent.mkdir(parents=True,exist_ok=True)
    result=dict(source=player.name,sha256=hashlib.sha256(player.read_bytes()).hexdigest(),files=[],errors=[])
    def save():
        output.write_text(json.dumps(result,ensure_ascii=False,indent=1)+'\n','utf8')
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel=channel)
        try:
            result['browser']=b.version
            result['renderer']=b.new_browser_cdp_session().send('SystemInfo.getInfo')['gpu']['auxAttributes'].get('glRenderer')
            page=b.new_page(offline=True,viewport={'width':1440,'height':900})
            page.on('pageerror',lambda e:result['errors'].append(str(e)))
            page.on('request',lambda r:result['errors'].append(r.url) if r.url.startswith(('http:','https:')) else None)
            page.goto(player.as_uri())
            page.wait_for_function("document.querySelector('#player').readyState>=1")
            buttons=page.locator('#cuts button')
            assert buttons.count()==4
            page.evaluate("""()=>{
             const v=document.getElementById('player');
             window.state=null;
             for(const type of ['loadstart','error','playing','waiting','seeking','stalled','ended']){
              v.addEventListener(type,()=>{
               if(!window.state)return;
               state.events.push([type,performance.now()-state.begin,v.currentTime]);
               if(type==='ended'||type==='error'){
                const q=v.getVideoPlaybackQuality();
                Object.assign(state,{finished:true,elapsed:(performance.now()-state.begin)/1000,
                  uri:v.currentSrc,duration:v.duration,seconds:v.currentTime,rate:v.playbackRate,
                  presented:q.totalVideoFrames-q.droppedVideoFrames,
                  total:q.totalVideoFrames,dropped:q.droppedVideoFrames,
                  size:[v.videoWidth,v.videoHeight],ended:v.ended,code:v.error?.code||0});
               }
              })
             }
            }""")
            for j,duration in enumerate([115,38,38,38]):
                page.evaluate("()=>{window.state={events:[],begin:performance.now()}}")
                buttons.nth(j).click()
                page.wait_for_function("window.state.finished===true",timeout=(duration+50)*1000,polling=350)
                row=page.evaluate("window.state")
                uri=urlsplit(row.pop('uri'))
                assert uri.scheme=='file'
                media=unquote(uri.path.rsplit('/',1)[-1])
                row['name']=media
                row.pop('begin')
                result['files'].append(row)
                save()
                print(media,round(row['elapsed'],3),row['total'],row['dropped'],row['code'],flush=True)
                assert row['ended'] and row['code']==0 and row['rate']==1
                assert abs(row['duration']-duration)<.01 and abs(row['seconds']-duration)<.01
                assert row['elapsed']>=duration-.45 and row['total']>=duration*60-10
                assert (folder/media).is_file() and not result['errors']
            assert len({r['name'] for r in result['files']})==4
            result['passed']=True
        finally:
            b.close()
            save()

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('folder',type=Path)
    parser.add_argument('output',type=Path)
    parser.add_argument('--channel',choices=('chrome','msedge'),default='chrome')
    args=parser.parse_args()
    play(args.folder.resolve(),args.output,args.channel)
