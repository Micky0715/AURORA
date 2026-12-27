"""Collect completed desktop QA runs from a release-specific evidence directory."""
from pathlib import Path
import argparse
import hashlib
import json
import shutil

MATRIX=(
    'showroom','mechanisms','drive','road_controls','vegetation',
    'voice','engines','conversation','voice --denied',
    'controls','controls --quick','run_controls','handoff --missing',
    'playback --audit','playback --quick --clean','playlist'
)
OPTIONS=('quick','rain','clean','tiers','cycles','audit','missing','denied')

def read(file):
    return json.loads(file.read_text('utf8'))

def take(path, flags):
    suite=flags.split()[0]
    matches=[]
    for file in path.glob(suite+'-*/passed.json'):
        row=read(file)
        if not row.get('passed') or row['suite']!=suite or not row['edge'] or row['quality']!='high':
            continue
        if all(row[k]==('--'+k in flags.split()) for k in OPTIONS):
            matches.append((row['startedUnix'],file.parent,row))
    if not matches:
        raise FileNotFoundError(flags+' --edge')
    _,folder,test=max(matches)
    assert not (folder/'failure.json').exists()
    item=dict(parameters=test,evidence=folder.name)
    proof=item['records']={}
    for file in sorted(folder.glob('*.json')):
        if file.name in ('progress.json','passed.json'):
            continue
        data=read(file)
        if file.name=='playback.json':
            assert data['endTest'] and not data['micCount'] and len(data['runs'])==3
            for run in data['runs']:
                # The high-frequency frame log stays with the original run.
                run['sampleCount']=len(run.pop('samples'))
                run.pop('stores',None)
                assert not run['held'] and not run['external']
        if file.name=='playlist.json':
            assert len(data['runs'])==3
            assert all(r['partsRestored'] and not r['firstPartyMicRequests'] for r in data['runs'])
            item['memory']=[]
            for row in data['runs']:
                evidence=folder/row['cut']/'playback.json'
                shot=read(evidence)
                item['memory'].append(dict(cut=row['cut'],before=shot['before'],after=shot['after'],
                    sha256=hashlib.sha256(evidence.read_bytes()).hexdigest()))
        if file.name=='vegetation-tracking.json':
            assert len(data)==12 and all(x['expected']>0 and x['missing']==x['bad']==0 for x in data)
            assert {x['kmh'] for x in data}=={20,60,120}
        proof[file.name]=dict(sha256=hashlib.sha256(file.read_bytes()).hexdigest(),data=data)
    assert proof,folder
    print(flags,folder.name,len(proof),'records')
    return item

if __name__=='__main__':
    cli=argparse.ArgumentParser()
    cli.add_argument('directory',type=Path,help='Use a fresh directory for each build.')
    cli.add_argument('dest',type=Path)
    args=cli.parse_args()
    res={test:take(args.directory,test) for test in MATRIX}
    # Retain the unmodified JPEG from each of the twelve speed/angle passes.
    loc=args.directory/res['vegetation']['evidence']
    images={}
    photos=args.dest.parent/'photos'
    photos.mkdir(parents=True,exist_ok=True)
    for speed in (20,60,120):
        for index in range(4):
            name=f'vegetation-{speed}-{index}.jpg'
            src=loc/name
            shutil.copyfile(src,photos/name)
            images[name]=hashlib.sha256(src.read_bytes()).hexdigest()
    report=dict(photos=images,command='python tests/browser.py <key> --edge',viewport=[1920,1080],
                notes='SHA-256 values cover the original evidence files. Playback frame samples and store inventories are omitted in this digest.',
                cases=res)
    control=args.directory/'empty-page-controls.json'
    if control.is_file():
        report['blankPageControl']=read(control)
    args.dest.write_text(json.dumps(report,indent=1,ensure_ascii=False)+'\n','utf8')
