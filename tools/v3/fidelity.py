"""Compare every decoded picture against the exact incoming frame.
Measures compression in the master's BT.709 4:2:0 domain. Does not score art direction."""
from pathlib import Path
import argparse,hashlib,json,statistics,subprocess,re
from master import FILES,binpath,sha

def reference(folder,meta,chrome):
    count=0
    fps=meta['fps']
    native=meta['edition'] in ('social','douyin')
    if native:
        assert chrome
        proof=json.loads((chrome/'proof.json').read_text('utf8'))
    with (folder/'frames.jsonl').open(encoding='utf8') as f:
        for i,line in enumerate(f):
            data=json.loads(line)
            assert i==data['frame']
            root=folder
            no=i
            if native and round(2.8*fps)<=i<fps*5:
                root=chrome
                no=i-round(2.8*fps)
                data=proof['sequence'][no]
            raw=(root/'frames'/f'{no:05d}.jpg').read_bytes()
            assert hashlib.sha256(raw).hexdigest()[:20]==data['sha']
            yield raw
            count+=1
    assert count==meta['frames']

def process(folder,release,native,executable):
    meta=json.loads((folder/'encode.json').read_text('utf8'))
    name='AURORA_3.0_'+FILES[meta['edition']]+'.mp4'
    film=release/name
    assert sha(film)==meta['sha256']
    fps=str(meta['fps'])
    # Use the exact conversion used at encoding. One comparison per pair.
    convert='scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709:flags=lanczos+accurate_rnd+full_chroma_int,format=yuv420p,setsar=1'
    graph='[1:v]'+convert+'[src];[0:v][src]ssim=stats_file=ssim.log[out]'
    cmd=[executable,'-hide_banner','-nostdin','-loglevel','error','-xerror','-threads','2','-i',str(film),
         '-f','image2pipe','-framerate',fps,'-vcodec','mjpeg','-threads','2','-i','pipe:0',
         '-filter_complex_threads','2','-filter_complex',graph,'-map','[out]','-an','-f','null','-']
    with subprocess.Popen(cmd,stdin=subprocess.PIPE,cwd=folder) as proc:
        for data in reference(folder,meta,native):proc.stdin.write(data)
        proc.stdin.close()
        if proc.wait()!=0:raise RuntimeError('SSIM calculation failed')
    rows=(folder/'ssim.log').read_text('utf8').splitlines()
    val=[float(re.search(r'All:([.0-9-]+)',line)[1]) for line in rows]
    assert len(val)==meta['frames']
    ids=sorted(range(len(val)),key=val.__getitem__)
    summary=dict(file=name,sha256=meta['sha256'],samples=len(val),metric='FFmpeg SSIM All against incoming YUV420p frames',
                 mean=statistics.mean(val),p01=val[ids[len(val)//100]],median=statistics.median(val),
                 worst=[[j,round(j/meta['fps'],4),val[j]] for j in ids[:10]])
    (folder/'fidelity.json').write_text(json.dumps(summary,indent=1),'utf8')
    print(name,summary['samples'],'mean',summary['mean'],'p01',summary['p01'],'worst',summary['worst'][0])
if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('take',type=Path);parser.add_argument('release',type=Path)
    parser.add_argument('--native',type=Path)
    parser.add_argument('--ffmpeg',type=Path)
    args=parser.parse_args()
    process(args.take.resolve(),args.release.resolve(),args.native and args.native.resolve(),
            binpath(args.ffmpeg.resolve() if args.ffmpeg else None))
