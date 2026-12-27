"""Encode only verified, complete takes. No interpolation, pad frames or speed changes."""
import argparse,hashlib,json,shutil,subprocess,tempfile
from pathlib import Path
from PIL import Image,JpegImagePlugin

FILES={'cinematic':'Cinematic_1080p','douyin':'Douyin_9x16','social':'Social_16x9','clean':'Douyin_Clean'}
def binpath(exe=None):
    if exe:return str(exe)
    f=shutil.which('ffmpeg')
    if f:return f
    import imageio_ffmpeg
    return imageio_ffmpeg.get_ffmpeg_exe()

def loudness(exe,opts):
    p=subprocess.run([str(exe),'-nostdin','-hide_banner',*opts,'-vn','-af','loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json','-f','null','-'],
                     capture_output=True,encoding='utf8',errors='replace',check=True)
    a=json.loads(p.stderr[p.stderr.rindex('{'):p.stderr.rindex('}')+1])
    return {k:float(v) for k,v in a.items() if k.startswith('input_')}

def sha(path):
    digest=hashlib.sha256()
    with path.open('rb') as f:
        for b in iter(lambda:f.read(1<<20),b''):digest.update(b)
    return digest.hexdigest()

def assemble(source,addr,release,exe,crf,preset):
    take=json.loads((source/'take.json').read_text('utf8'))
    version=take['edition'];fps=take['fps'];w,h=take['viewport']
    frames=take['frames'];seconds=take['seconds']
    assert version in FILES and not take['draft'] and fps in (30,60)
    assert frames==seconds*fps and seconds==(115 if version=='cinematic' else 38)
    assert (w,h)==((1080,1920) if version in ('douyin','clean') else (1920,1080))
    assert not (take['microphones'] or take['clipped'] or take['audio']['missing'] or take['audio']['live'])
    act=take['audio']['events']
    if version=='clean':assert all(not k.startswith(('Score','speech/')) for k in act)
    assert act.get('paddle')==act.get('shiftUp',0)+act.get('shiftDown',0)==(9 if version=='cinematic' else 4)
    release.mkdir(parents=True,exist_ok=True)
    out=release/('AURORA_3.0_'+FILES[version]+'.mp4')
    if out.exists():raise FileExistsError(out)
    start=round(2.8*fps)
    studio=version in ('douyin','social')
    if studio:
        if not addr:raise ValueError('A real native browser take is required for this edition')
        browser=json.loads((addr/'proof.json').read_text('utf8'))
        assert browser['size']==[w,h] and browser['fps']==fps and browser['frames']==5*fps-start
        assert browser['trusted'] and browser['arc']>.24
    rows=[json.loads(s) for s in (source/'frames.jsonl').read_text('utf8').splitlines()]
    assert len(rows)==frames
    inputs=[];hashes=[];jitter=0
    with Image.open(source/'frames'/'00000.jpg') as first:sub=JpegImagePlugin.get_sampling(first)
    for k,r in enumerate(rows):
        assert r['frame']==k and abs(r['t']-k/fps)<.00001 and 'sha' in r
        jitter=max(jitter,abs(r['mix']-r['t']))
        use=studio and start<=k<5*fps
        path=addr/'frames'/f'{k-start:05d}.jpg' if use else source/'frames'/f'{k:05d}.jpg'
        with Image.open(path) as im:assert im.size==(w,h) and JpegImagePlugin.get_sampling(im)==sub,(path,im.size)
        if use:
            assert r['scene']=='browser'
            hashes.append(browser['sequence'][k-start]['sha'])
        else:hashes.append(r['sha'])
        inputs.append(path)
    assert jitter<.002
    raw=source/'post-master.f32'
    assert raw.stat().st_size==seconds*48000*2*4
    raw_in=['-f','f32le','-ar','48000','-ac','2','-i',str(raw)]
    measure=loudness(exe,raw_in)
    # Constant gain leaves all Web Audio mix rides and transients intact.
    gain=min(-16.3-measure['input_i'],-1.85-measure['input_tp'])
    bitrate=32500 if seconds>38 else 42100
    filter='scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709:flags=lanczos+accurate_rnd+full_chroma_int,format=yuv420p,setsar=1'
    print(version,'source loudness',measure,'gain',round(gain,2),'sync',jitter,flush=True)
    options=['-hide_banner','-nostdin','-loglevel','error','-n','-f','image2pipe','-framerate',str(fps),'-vcodec','mjpeg','-threads','2','-i','pipe:0',*raw_in,
             '-map','0:v:0','-map','1:a:0','-vf',filter,'-filter_threads','2','-fps_mode','passthrough',
             '-c:v','libx264','-threads','5','-preset',preset,'-crf',str(crf),'-profile:v','high','-level:v','4.2','-g',str(2*fps),
             '-x264-params','aq-mode=3:aq-strength=0.93:ref=4:rc-lookahead=36','-maxrate',str(bitrate)+'k','-bufsize',str(bitrate)+'k',
             '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-color_range','tv',
             '-af',f'volume={gain:.3f}dB','-c:a','aac','-b:a','288k','-ar','48000','-ac','2','-movflags','+faststart',
             '-metadata','title=AURORA 3.0 | '+FILES[version].replace('_',' '),'-metadata','comment=Interactive WebGL capture | SF90 XX Stradale']
    with tempfile.TemporaryDirectory(dir=release,prefix='.render-') as td:
        temp=Path(td)/'render.mp4'
        proc=subprocess.Popen([exe,*options,str(temp)],stdin=subprocess.PIPE)
        try:
            for k,path in enumerate(inputs):
                data=path.read_bytes()
                if hashlib.sha256(data).hexdigest()[:20]!=hashes[k]:raise ValueError('Image changed '+str(path))
                proc.stdin.write(data)
                if k%(5*fps)==0:print('Encode',k,'/',frames,flush=True)
            proc.stdin.close()
            if proc.wait()!=0:raise RuntimeError('FFmpeg did not complete')
        finally:
            if proc.poll() is None:proc.kill();proc.wait()
        size=temp.stat().st_size
        assert 0<size<512000000,size
        measured=loudness(exe,['-i',str(temp)])
        assert measured['input_tp']<-.35,measured
        meta=dict(edition=version,seconds=seconds,frames=frames,fps=fps,size=[w,h],bytes=size,rate=48000,
                   sha256=sha(temp),clockErrorSeconds=jitter,master=measure,constantGain=gain,encoded=measured,
                   nativeBrowserFrames=browser['frames'] if studio else 0,crf=crf,preset=preset,distinctImages=len(set(hashes)))
        (source/'encode.json').write_text(json.dumps(meta,indent=1,ensure_ascii=False),'utf8')
        temp.rename(out)
        print('Encoded',out,meta,flush=True)

if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('source',type=Path)
    ap.add_argument('release',type=Path)
    ap.add_argument('--native',type=Path)
    ap.add_argument('--ffmpeg',type=Path)
    ap.add_argument('--crf',type=float,default=14.5)
    ap.add_argument('--preset',default='slow',choices=['fast','medium','slow'])
    args=ap.parse_args()
    assemble(args.source,args.native,args.release,binpath(args.ffmpeg),args.crf,args.preset)
