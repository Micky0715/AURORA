"""Gather playback, clock, encode and visual sample evidence for a local release."""
from pathlib import Path
from argparse import ArgumentParser
import json
from PIL import Image
from master import FILES,sha
from watch import details

def read(path):
    return json.loads(path.read_text('utf8'))

def write(path,item):
    path.write_text(json.dumps(item,indent=1,ensure_ascii=False)+'\n','utf8')

def merge(folder,screenings,release,version):
    encoded=read(folder/'encode.json')
    movie=release/('AURORA_3.0_'+FILES[version]+'.mp4')
    decoded=read(folder/'decoded.json')
    fidelity=read(folder/'fidelity.json')
    real=read(screenings/version/'all.json')
    state=read(folder/'continuity.json')
    assert sha(movie)==encoded['sha256']==decoded['sha256']==real['sha256']==fidelity['sha256']
    assert encoded['bytes']==movie.stat().st_size<512000000 and encoded['edition']==version==state['edition']
    assert encoded['frames']==decoded['frames']==fidelity['samples']==state['n']
    assert state['clock']==sha(folder/'frames.jsonl')
    assert state['live']==state['clipped']==state['microphones']==0
    assert not state['actions']['sameAdjacentOnRoad']
    watch=real['playback']
    assert watch['full']['ended'] and watch['full']['loud']>5
    assert not any(i[0]=='error' for i in real['trace'])
    for name,start,end,_ in details[version]:
        run=watch[name]
        assert run['rate']==.25 and run['last']>=end-.01 and run['first']<start+.22
    assert not decoded['nearlyBlack'] or version=='cinematic'
    lag=max(abs(i[1]) for i in decoded['audioAlignment'])
    den=watch['full']['decoded']
    out=dict(name=movie.name,master=encoded,decode=decoded,fidelity=fidelity,watch=real,
             maxLagSamples=lag,checkedRanges=len(details[version]),fullPlayDropped=watch['full']['dropped'],
             fullPlayDecoded=den,allPlaybackShots=sum(x['shots'] for x in watch.values()))
    # Optional second normal-speed pass, stored separately to preserve the
    # first play-through (including any presentation drops under load).
    recheck=screenings/version/'full.json'
    if recheck.exists():
        extra=read(recheck)
        assert extra['sha256']==out['master']['sha256']
        repeat=extra['playback']['full']
        assert repeat['rate']==1 and repeat['ended'] and repeat['loud']>5
        assert not any(event[0]=='error' for event in extra['trace'])
        out['repeat']=extra
        print(version,'repeat',repeat['dropped'],'of',repeat['decoded'],'dropped')
    print(version,encoded['frames'],movie.stat().st_size,'bytes',round(fidelity['mean'],6),'ssim',
          lag,'lag',out['fullPlayDropped'],'of',den,'dropped in web playback,',out['checkedRanges'],'slow ranges')
    return out,state

def picture(path):
    with Image.open(path) as pic:
        size=pic.size;count=pic.n_frames
        duration=0
        for i in range(count):
            pic.seek(i);pic.load()
            duration+=pic.info.get('duration',0)
        if path.suffix=='.png':
            assert size==(1080,1920) and count==1
        else:
            assert pic.is_animated and pic.info['loop']==0 and count>=175 and duration==12000
    return dict(name=path.name,sha256=sha(path),bytes=path.stat().st_size,dimensions=size,pictures=count,durationMs=duration)

def run(opts):
    release=opts.release
    target=opts.doc
    target.mkdir(exist_ok=True,parents=True)
    scenes={};films={}
    for key in ('cinematic','douyin','social','clean'):
        films[key],scenes[key]=merge(getattr(opts,key),opts.screening,release,key)
    photos={}
    posters=read(opts.posters/'posters.json')
    for code,stem in [('A','Cover.png'),('B','Cover_B.png'),('webp','GitHub_Preview.webp')]:
        photos[code]=picture(release/('AURORA_3.0_'+stem))
        print(code,photos[code]['dimensions'],photos[code]['bytes'],photos[code]['pictures'])
        if code!='webp':
            assert photos[code]['sha256']==sha(opts.posters/photos[code]['name'])
            for ref in posters[code]['inputs']:
                assert any(sha(f)==ref['sha'] for loc in [opts.clean,opts.cinematic] for f in [loc/ref['frame'],loc/'frames'/ref['frame']] if f.is_file())
    natives={}
    for label,src in [('douyin',opts.nativeV),('social',opts.nativeH)]:
        data=read(src/'proof.json')
        assert data['frames']==films[label]['master']['nativeBrowserFrames']==132
        assert data['trusted']
        natives[label]={k:x for k,x in data.items() if k!='sequence'}
        natives[label]['digests']=[s['sha'] for s in data['sequence']]
    write(target/'covers.json',posters)
    write(target/'browser-capture.json',natives)
    write(target/'events.json',scenes)
    write(target/'validation.json',dict(release='3.0.0',media=films,images=photos,
          related=['events.json','browser-capture.json','covers.json','performance.json','browser.json','node.json','recorded.json','lifecycle.json']))

if __name__=='__main__':
    p=ArgumentParser()
    for name in ('release','doc','screening','posters','nativeV','nativeH'):p.add_argument(name,type=Path)
    for key in FILES:p.add_argument('--'+key,type=Path,required=True)
    run(p.parse_args())
