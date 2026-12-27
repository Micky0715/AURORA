"""Evaluate the actual discrete recording clock against physical actions.
Reads the log from the renderer, not the planned timings or video pixels."""
from argparse import ArgumentParser
import itertools,json,math
from pathlib import Path
from master import sha

def readfile(path):
    return json.loads(path.read_text('utf8'))

def spans(events):
    # Input order matters. A second entry is valid after a previous interval.
    return [[part[0],part[-1]] for _,g in itertools.groupby(enumerate(events),lambda p:p[1]-p[0])
            for part in [[x[1] for x in g]]]

def inspection(folder):
    meta=readfile(folder/'take.json')
    raw=folder/'frames.jsonl'
    rows=[json.loads(l) for l in raw.read_text('utf8').splitlines()]
    key=meta['edition']
    quick=key!='cinematic'
    hz=meta['fps']
    assert not meta['draft'] and len(rows)==meta['frames']==hz*(38 if quick else 115)
    assert all(x['frame']==i and abs(x['t']*hz-i)<.001 and abs(x['t']-x['mix'])<.002 for i,x in enumerate(rows))
    assert all(math.isfinite(z) for row in rows for z in row.values() if isinstance(z,float))
    recipe=readfile(folder/'recipe.json')
    report=dict(edition=key,fps=hz,n=len(rows),clock=sha(raw),recipe=recipe['sha256'],
                wallSeconds=meta['elapsed'],browser=meta['browser'],microphones=meta['microphones'],
                memoryPause=meta['memoryPause'],resumedFrames=meta['resumedFrames'],joins=meta['joinChecks'],
                retries=meta['surfaceRetries'],recordedDialogue=meta['tour']['played'] if key!='clean' else [],
                audioEvents=meta['audio']['events'],clipped=meta['clipped'],live=meta['audio']['live'],
                logs=meta['events'])
    def when(times):
        return [[round(start/hz,4),round((end+1)/hz,4)] for start,end in spans(times)]
    def indices(cond):
        return [i for i,x in enumerate(rows) if cond(x)]
    report['chapters']=[dict(key=x['scene'],at=x['t'],frame=k) for k,x in enumerate(rows) if k==0 or x['scene']!=rows[k-1]['scene']]
    report['actions']={}
    for field in ['doors','windows','covers']:
        for side in [0,1]:
            opened=indices(lambda x:x[field][side]>=.999)
            assert bool(opened)==(not quick or field!='covers'),(key,field,side)
            assert all(not x['road'] or x[field][side]<.001 for x in rows)
            report['actions'][field+str(side)]=when(opened)
    report['actions']['fullSpread']=when(indices(lambda x:x['spread']>=.999))
    assert report['actions']['fullSpread'] and all(not x['road'] or x['spread']==0 for x in rows)
    report['actions']['paint']=[[x['t'],x['paint']] for i,x in enumerate(rows) if not i or rows[i-1]['paint']!=x['paint']]
    assert [c for _,c in report['actions']['paint']]==([0,6,5,0] if quick else [0,6,0])
    report['actions']['moving']=when(indices(lambda x:x['road']))
    report['actions']['darkWet']=when(indices(lambda x:x['road'] and x['rain']>.68 and x['wet']>.32 and x['sky']>.93))
    report['actions']['inside']=when(indices(lambda x:x['road'] and x['tunnel']>.5))
    report['actions']['rainOnRoad']=when(indices(lambda x:x['road'] and x['rain']>.2))
    report['actions']['sameAdjacentOnRoad']=[i for i,x in enumerate(rows) if i and x['road'] and rows[i-1]['road'] and rows[i-1]['sha']==x['sha']]
    assert report['actions']['darkWet'] and report['actions']['inside']
    w=[x for x in rows if x['road']]
    report['road']=dict(topKmh=max(x['kph'] for x in w),erasedMax=max(x['washed'] for x in w),
           wiperRange=[min(x['wiper'] for x in w),max(x['wiper'] for x in w)],
           maxReverb=max(x['ir'] or 0 for x in w),musicPlayback=max(x['score'] for x in rows),
           duckFrames=sum(bool(x['voice']) for x in rows))
    assert report['road']['maxReverb']>.9 and report['road']['erasedMax']>1
    assert (key=='clean')==(report['road']['musicPlayback']==0 and report['road']['duckFrames']==0)
    report['shifts']=[]
    report['roadCuts']=[]
    for i,(a,b) in enumerate(zip(rows,rows[1:]),1):
        if a['road'] and b['road'] and abs(b['s']-a['s'])>5:
            report['roadCuts'].append([i,b['t'],a['s'],b['s']])
        if a['shiftCount']==b['shiftCount']:continue
        change=b['gear']-a['gear']
        assert b['road'] and change in (-1,1) and b['shiftCount']==a['shiftCount']+1,(i,a,b)
        assert b['direction']==-change and b['reach']>.90 and b['pull']>.55,(i,b)
        tail=rows[i+round(hz*.36)]
        peak=max(x['blip'] for x in rows[i-2:i+round(hz*.25)])
        assert tail['pull']<.01 and tail['reach']<.01
        assert change!=1 or tail['rpm']<b['rpm'],(b['t'],change,b['rpm'],tail['rpm'])
        assert change!=-1 or peak>.3
        report['shifts'].append(dict(frame=i,sec=b['t'],hand='right' if change>0 else 'left',
                gear=[a['gear'],b['gear']],reach=b['reach'],pull=b['pull'],blip=peak,
                rpmAtChange=round(b['rpm']),rpm360msLater=round(tail['rpm'])))
    assert len(report['shifts'])==report['audioEvents']['paddle']==(4 if quick else 9)
    assert len(report['roadCuts'])==(2 if quick else 0),report['roadCuts']
    if quick:
        report['loop']=dict(metresToStart=rows[0]['s']-rows[-1]['s'],
              predictedStep=rows[-1]['kph']/3.6/hz,kmh=[rows[-1]['kph'],rows[0]['kph']],
              gear=[rows[-1]['gear'],rows[0]['gear']],wiper=[rows[-1]['wiper'],rows[0]['wiper']])
        assert abs(report['loop']['metresToStart']-report['loop']['predictedStep'])<.01
    print(key,len(rows),'states',len(report['shifts']),'shifts',len(report['actions']['sameAdjacentOnRoad']),'identical driving neighbours',flush=True)
    (folder/'continuity.json').write_text(json.dumps(report,indent=1,ensure_ascii=False),'utf8')
    return rows

def compare(reference,other):
    assert len(reference)==len(other)
    # The handoff frame is sampled after drive.place but before the first road
    # physics step. Its hand pose still comes from the live showroom idle
    # phase. scene.ts uses a 0.00043 rad composite tremor in this state, plus
    # the 0.0001 rad dead band of gauntlet.pose. Bound each angle separately.
    # From the first physics tick compare actual poses across recordings.
    angular=[]
    fields='doors windows covers paint spread scene road gear s kph mode tunnel sky wet rain wiper shiftCount reach pull direction'.split()
    for n,(a,b) in enumerate(zip(reference,other)):
        if a['road']:
            angle=abs(a['angle']-b['angle'])
            if n>0 and not reference[n-1]['road']:
                assert a['scene']=='enter' and abs(a['s']-677)<1e-6
                assert max(abs(a['angle']),abs(b['angle']))<=.00043+.0001,(n,a['angle'],b['angle'])
            else:
                assert angle<1e-6,(n,'angle',a['angle'],b['angle'])
            angular.append((angle,n))
        for field in fields+(['rpm'] if a['road'] else []):
            x,y=a[field],b[field]
            if isinstance(x,list):assert all(abs(i-j)<.000001 for i,j in zip(x,y)),(n,field,x,y)
            elif isinstance(x,(int,float)):assert abs(x-y)<.000001,(n,field,x,y)
            else:assert x==y,(n,field,x,y)
    print('Matched',len(reference),'states across editions. Peak visual angle delta in radians and frame',max(angular))

if __name__=='__main__':
    parser=ArgumentParser()
    parser.add_argument('folders',nargs='+',type=Path)
    args=parser.parse_args()
    previous=None
    for path in args.folders:
        rows=inspection(path)
        if rows[-1]['t']<40:
            if previous is not None:compare(previous,rows)
            previous=rows
