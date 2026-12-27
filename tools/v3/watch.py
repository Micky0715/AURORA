"""Decode each local MP4 end-to-end in a real Chromium media element. Also
collect frames of selected passages during actual quarter-speed playback.
No microphone, display capture, clock substitution or system settings.
"""
from pathlib import Path
from http.server import ThreadingHTTPServer,BaseHTTPRequestHandler
from playwright.sync_api import sync_playwright
import argparse,threading,re,json,base64
from master import FILES,sha
from functools import partial

player="""<!doctype html><meta charset=utf-8>
<style>body{margin:0;background:black}video{width:100vw;height:100vh;object-fit:contain}button{position:absolute;top:0;left:0}</style>
<video id="film" playsinline preload="auto" src="/video.mp4"></video><button id="start">Playback</button>
<script>
const v=document.getElementById('film'),button=document.getElementById('start');
let c,an,bus,vec;
window.shots=[];window.log=[];
const thumb=document.createElement('canvas');
let h=thumb.getContext('2d',{alpha:false});
button.onclick=async()=>{
 button.hidden=true;
 c=new AudioContext();an=c.createAnalyser();
 bus=c.createMediaElementSource(v);bus.connect(an);an.connect(c.destination);
 await c.resume();
 vec=new Float32Array(an.fftSize);
 window.ok=true;
};
for(const k of ['stalled','waiting','error','ended','seeking','seeked']){
 v.addEventListener(k,()=>log.push([k,performance.now(),v.currentTime,v.error?.message]));
}
window.playRange=async ([start,end,rate,interval,side])=>{
 const tillEnd=end===0;
 let finished=false;
 v.pause();
 if(Math.abs(v.currentTime-start)>.003){
  v.currentTime=start;
  await new Promise(r=>v.addEventListener('seeked',r,{once:true}));
 }
 v.playbackRate=rate;
 thumb.width=Math.round(side*Math.min(1,v.videoWidth/v.videoHeight));
 thumb.height=Math.round(side*Math.min(1,v.videoHeight/v.videoWidth));
 const t0=performance.now(),q0=v.getVideoPlaybackQuality();
 let last=-1,first=-1,frames=0,motion=0,peak=0,next=start,worst=0,loud=0,id;
 const result=await new Promise(async (resolve,reject)=>{
  const finish=()=>{
   if(finished)return;
   v.pause();
   finished=true;
   clearTimeout(limit);
   v.cancelVideoFrameCallback(id);
   const q=v.getVideoPlaybackQuality();
   resolve({media:v.currentTime,duration:v.duration,elapsed:(performance.now()-t0)/1000,rate,frames,first,last,worst,
       decoded:q.totalVideoFrames-q0.totalVideoFrames,dropped:q.droppedVideoFrames-q0.droppedVideoFrames,
       ended:v.ended,peak,loud,shots:shots.length,dimensions:[v.videoWidth,v.videoHeight]});
  };
  v.onended=finish;
  v.onerror=()=>reject(Error(v.error.message));
  const limit=setTimeout(()=>reject(Error('Playback timeout')),(((end||v.duration)-start)/rate+90)*1000);
  const inspect=(wall,info)=>{
    if(finished)return;
    const t=info.mediaTime;
    if(first<0)first=t;
    if(last>0)worst=Math.max(worst,t-last);
    last=t;frames++;
    if(frames%5===1){
     an.getFloatTimeDomainData(vec);let p=0;
     for(let j=0;j<vec.length;j++)p=Math.max(p,Math.abs(vec[j]));
     if(p>.01)loud++;
     peak=Math.max(peak,p);
    }
    if(t>=next-.004){
      h.drawImage(v,0,0,thumb.width,thumb.height);
      shots.push([Math.round(t*1000),thumb.toDataURL('image/jpeg',.936).split(',')[1]]);
      next=Math.max(next+interval,t+interval*.67);
    }
    if(!tillEnd&&t>=end-.007){finish();return;}
    id=v.requestVideoFrameCallback(inspect);
  };
  id=v.requestVideoFrameCallback(inspect);
  try{await v.play();}catch(e){reject(e)}
 });
 return result;
};
</script>"""
class Local(BaseHTTPRequestHandler):
    def __init__(self,*args,movie,**kw):
        self.movie=movie
        super().__init__(*args,**kw)
    def do_GET(self):
        if self.path=='/':
            payload=player.encode()
            self.send_response(200);self.send_header('Content-Type','text/html')
            self.send_header('Content-Length',str(len(payload)));self.end_headers()
            self.wfile.write(payload);return
        if self.path!='/video.mp4':
            self.send_error(404);return
        total=self.movie.stat().st_size
        span=re.fullmatch(r'bytes=(\d+)-(\d*)',self.headers.get('Range',''))
        left,right=(int(span[1]),min(total-1,int(span[2] or total-1))) if span else (0,total-1)
        if left>right:self.send_error(416);return
        self.send_response(206 if span else 200)
        if span:self.send_header('Content-Range',f'bytes {left}-{right}/{total}')
        size=right-left+1
        self.send_header('Accept-Ranges','bytes')
        self.send_header('Content-Length',str(size))
        self.send_header('Content-Type','video/mp4')
        self.end_headers()
        try:
            with self.movie.open('rb') as f:
                f.seek(left)
                while size:
                    chunk=f.read(min(size,1<<17))
                    if not chunk:break
                    self.wfile.write(chunk);size-=len(chunk)
        except (ConnectionResetError,BrokenPipeError,ConnectionAbortedError):pass
    def log_message(self,*a):pass

# start/end in movie seconds. Slow motion is real in-browser playback, not
# a collection of seeks to selected frames. Samples are evidence only.
details={
 'cinematic':[
  ('door-open',14.42,16.46,.22),('glass',18.36,20.25,.20),('door-close',21.94,23.83,.18),
  ('explode',44.33,48.12,.31),('assemble',50.6,54.45,.31),
  ('right',66.09,66.95,.057),('right2',68.08,68.92,.057),('forest',70.4,76.96,.29),
  ('bridge',77.01,79,.18),('left',83.81,84.63,.052),('sweep',92.1,94.1,.117),
  ('blip',96.1,96.82,.05),('portal',96.82,97.87,.113),('up',98.48,99.27,.053),('exit',105.3,107.96,.157)],
 'douyin':[
  ('hook',0,2.7,.116),('browser',2.71,5.07,.202),('door',5.68,7.27,.154),('parts',13.43,17.45,.294),
  ('up',22.98,23.86,.058),('left',30.42,31.16,.057),('cut',31.75,33.35,.108),('exit',34.1,35.7,.136)],
 'social':[('web',2.68,5.17,.202),('storm',27,28.64,.126),('tunnel',30.43,34.99,.238)],
 'clean':[('zero',0,2.89,.163),('shift',23.05,23.67,.066),('water',28.95,30.02,.121)]
}

def run(browser,key,path,output,mode):
    out=output/key
    out.mkdir(exist_ok=True,parents=True)
    record={'name':path.name,'sha256':sha(path),'browser':browser.version,'playback':{}}
    report=out/f'{mode}.json'
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Local,movie=path)) as server:
        thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
        try:
            p=browser.new_page(viewport={'width':1080,'height':720})
            errors=[]
            p.on('pageerror',lambda e:errors.append(str(e)))
            p.goto(f'http://127.0.0.1:{server.server_port}/')
            p.wait_for_function("document.querySelector('video').readyState>=2",timeout=60000)
            p.click('#start')
            p.wait_for_function('window.ok===true')
            cases=[] if mode=='slow' else [('full',0,0,.678)]
            if mode!='full':cases.extend(details[key])
            for label,a,b,interval in cases:
                rate=1 if label=='full' else .25
                print('Play',key,label,a,b or 'end',rate,flush=True)
                item=p.evaluate('args=>playRange(args)',[a,b,rate,interval,880 if rate==1 else 1280])
                target=out/label;target.mkdir(exist_ok=True)
                print('Done',item,flush=True)
                for j in range(0,item['shots'],12):
                    group=p.evaluate('()=>shots.splice(0,12)')
                    for when,frame in group:
                        (target/f'{when:06d}.jpg').write_bytes(base64.b64decode(frame))
                record['playback'][label]=item
                record['trace']=p.evaluate('log')
                report.write_text(json.dumps(record,indent=1),'utf8')
                assert not errors,errors
                assert item['dimensions']==([1080,1920] if key in ('douyin','clean') else [1920,1080])
                assert abs(item['duration']-(115 if key=='cinematic' else 38))<.01
                assert item['frames']>4 and item['shots']>=3
                if not b:
                    assert item['ended'] and item['loud']>5 and item['peak']>.04 and item['last']>item['duration']-.17
                else:
                    assert item['last']>=b-.01 and item['first']<a+.22 and item['elapsed']>2.55*(b-a)
        finally:
            p.close();server.shutdown()

if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('release',type=Path)
    ap.add_argument('work',type=Path)
    ap.add_argument('--edition',choices=list(FILES)+['all'],default='all')
    ap.add_argument('--mode',choices=['full','slow','all'],default='all')
    ap.add_argument('--browser',choices=['chrome','msedge'],default='msedge')
    a=ap.parse_args()
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel=a.browser)
        try:
            for k,stem in FILES.items():
                if a.edition in ('all',k):run(browser,k,a.release/('AURORA_3.0_'+stem+'.mp4'),a.work,a.mode)
        finally:browser.close()
