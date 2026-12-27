"""Independent checks on the shipped H.264 file, including time tables, every
decoded picture, audio duration, level, channel delay and sample alignment."""
import argparse,json,subprocess
from pathlib import Path
import numpy as np
from master import binpath,sha,FILES

def tracks(path):
    def integer(data,i,n=4):
        return int.from_bytes(data[i:i+n],'big')
    def boxes(data,start=0):
        out={}
        while len(data)-start>=8:
            size=integer(data,start)
            kind=data[start+4:start+8].decode('latin1')
            assert size>=8 and start+size<=len(data)
            out[kind]=data[start+8:start+size]
            start+=size
        return out
    with path.open('rb') as f:
        while True:
            hdr=f.read(8)
            assert len(hdr)==8 and hdr[4:]!=b'mdat','moov not at front'
            size=integer(hdr,0)
            if hdr[4:]==b'moov':
                moov=f.read(size-8)
                break
            f.seek(size-8,1)
    mvhd=boxes(moov)['mvhd']
    timescale=integer(mvhd,12);duration=integer(mvhd,16)/timescale
    output=dict(duration=duration)
    pos=0
    while pos<len(moov):
        end=pos+integer(moov,pos)
        name=moov[pos+4:pos+8]
        if name==b'trak':
            trak=boxes(moov[pos+8:end])
            info=boxes(trak['mdia'])
            kind=info['hdlr'][8:12].decode()
            mdhd=info['mdhd']
            hz=integer(mdhd,12)
            media=boxes(boxes(info['minf'])['stbl'])
            stss=media.get('stss',b'')
            codec=media['stsd'][12:16].decode()
            stat=media['stts']
            st=[(integer(stat,k),integer(stat,k+4)) for k in range(8,len(stat),8)]
            result=dict(timebase=hz,codec=codec,length=integer(trak['tkhd'],20)/timescale,
                        units=integer(media['stsz'],8),seconds=integer(mdhd,16)/hz,steps=st)
            if stss:result['keyframes']=integer(stss,4)
            output[kind]=result
        pos=end
    return output

def check(root,path,exe):
    ex=json.loads((root/'encode.json').read_text('utf8'))
    assert sha(path)==ex['sha256']
    t=tracks(path)
    n=ex['frames'];rate=ex['fps'];seconds=ex['seconds']
    video=t['vide'];sound=t['soun']
    assert video['codec']=='avc1' and sound['codec']=='mp4a'
    assert video['units']==n and video['steps']==[(n,video['timebase']//rate)]
    assert sound['timebase']==48000 and abs(t['duration']-seconds)<.003
    assert all(abs(t[key]['length']-seconds)<.002 for key in ['vide','soun'])
    with subprocess.Popen([exe,'-nostdin','-v','error','-xerror','-threads','4','-i',str(path),'-an','-fps_mode','passthrough',
         '-filter_threads','2','-vf','scale=96:54:flags=area,format=gray','-f','rawvideo','-'],stdout=subprocess.PIPE) as p:
        previous=None;same=0;holds=[];runs=[];dark=[];maximum=0;mean=[];deltas=[]
        i=0
        while True:
            raw=p.stdout.read(96*54)
            if not raw:break
            frame=np.frombuffer(raw,dtype=np.uint8).astype(np.int16)
            assert len(frame)==96*54
            m=float(frame.mean());mean.append(m)
            change=float(np.mean(np.abs(frame-previous))) if previous is not None else 255.
            deltas.append(change)
            if m<4:dark.append(i)
            if change<=.011:
                same+=1
            else:
                if same>=4:holds.append([i-same-1,i-1])
                maximum=max(maximum,same);same=0
            previous=frame
            i+=1
        assert not p.wait() and i==n
    assert mean[0]>6 and (seconds>38 or min(mean[:40])>7)
    ref=np.memmap(root/'post-master.f32',dtype='<f4',mode='r').reshape(-1,2)
    decode=subprocess.check_output([exe,'-nostdin','-v','error','-xerror','-i',str(path),'-vn','-ar','48000','-ac','2','-f','f32le','-'])
    audio=np.frombuffer(decode,dtype='<f4').reshape(-1,2)
    assert abs(len(audio)-len(ref))<1024 and np.isfinite(audio).all() and float(np.max(np.abs(audio)))<1
    from scipy.signal import correlate
    delays=[]
    for s in range(0,seconds-1,2):
        pos=48000*s
        x=ref[pos:pos+48000].mean(axis=1)
        y=audio[pos:pos+48000].mean(axis=1)
        if np.max(np.abs(x))<.014:continue
        c=correlate(y,x,mode='full',method='fft')
        index=int(c.argmax())
        delays.append([s,index-len(x)+1,round(float(c[index]/np.sqrt(np.sum(x*x)*np.sum(y*y))),5)])
    assert delays and all(abs(lag)<=2 and corr>.88 for _,lag,corr in delays),delays
    result=dict(name=path.name,sha256=ex['sha256'],frames=i,container=t,firstLuma=mean[0],lastLuma=mean[-1],nearlyBlack=dark,
                longestStill=maximum,static=holds,cutPoints=[round(j/rate,4) for j,v in enumerate(deltas) if v>=16],
                digitalPeak=float(np.abs(audio).max()),audioSamples=len(audio),audioAlignment=delays,decoder='FFmpeg')
    (root/'decoded.json').write_text(json.dumps(result,indent=1),'utf8')
    print(path.name,video,sound,'near black',dark,'holds',holds[:6],'luma',round(mean[0],2),'delay',max(abs(row[1]) for row in delays),'samples',flush=True)

if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('source',type=Path)
    ap.add_argument('release',type=Path)
    ap.add_argument('--ffmpeg',type=Path)
    args=ap.parse_args()
    key=json.loads((args.source/'take.json').read_text('utf8'))['edition']
    check(args.source,args.release/('AURORA_3.0_'+FILES[key]+'.mp4'),binpath(args.ffmpeg))
