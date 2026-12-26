"""Repeatable stress check for short window controls. All sources are shipped assets.
The generated speaker is the same at every rate. This does not exercise a mic,
speaker echo or browser endpoint detection. No audio is written out or sent.
Usage: python tests/road_speech.py [--ffmpeg path/to/ffmpeg] [--output folder]
"""
from pathlib import Path
from array import array
import argparse, hashlib, json, math, re, shutil, subprocess, sys, tempfile
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root))
import recognition

def pcm(src,tempo=1):
    code=[args.ffmpeg,'-nostdin','-v','error','-i',str(assets/src)]
    if tempo!=1:code+=['-af',f'atempo={tempo}']
    raw=subprocess.check_output(code+['-ac','1','-ar','16000','-f','s16le','pipe:1'])
    values=array('h',raw)
    if sys.byteorder!='little':values.byteswap()
    return values

def rms(y):
    return math.sqrt(sum(a*a for a in y)/len(y))

def mix(speech,noise,snr):
    pre=3200
    size=pre+len(speech)+4800
    base=[0]*pre+list(speech)+[0]*4800
    # Whole utterance energy including any natural pauses, excluding the padding.
    if snr is not None:
        gain=rms(speech)/rms(noise[pre:pre+len(speech)])*10**(-snr/20)
        base=[a+b*gain for a,b in zip(base,noise[:size])]
    assert len(base)==size
    norm=min(1,31000/max(map(abs,base)))
    data=array('h',(round(x*norm) for x in base))
    if sys.byteorder!='little':data.byteswap()
    return data.tobytes()

def simple(s):
    return re.sub(r'[\s。！？、，,.!?]', '',s.lower())

def edit(x,y):
    l=list(range(len(y)+1))
    for a in x:
        q=[l[0]+1]
        for k,b in enumerate(y):q.append(min(q[-1]+1,l[k+1]+1,l[k]+int(a!=b)))
        l=q
    return l[-1]

def score(records,review=False):
    # Use the exact production planner, actuator scheduler and existing gold
    # actions in a throwaway folder. Never replace the user's original reports.
    with tempfile.TemporaryDirectory(prefix='aurora-validation-') as out:
        w=Path(out)
        for name in ['tests/mandarin.mjs','public/asr/check-reading.js','vehicle.ts','assistant.ts','language.ts',
                     'road-language.ts','road-state.ts','package.json']:
            (w/name).parent.mkdir(parents=True,exist_ok=True)
            shutil.copy2(root/name,w/name)
        logs=w/'docs'
        logs.mkdir()
        (logs/'PRERECORDED_ASR.json').write_text(json.dumps({'runs':records},ensure_ascii=False),'utf8')
        proc=subprocess.run(['node','tests/mandarin.mjs','--window-review' if review else '--recordings'],cwd=w,stdout=subprocess.PIPE,stderr=subprocess.STDOUT)
        report=logs/('WINDOW_REVIEW.json' if review else 'PRERECORDED_TASKS.json')
        if not report.is_file():raise RuntimeError(proc.stdout.decode('utf8','replace'))
        tested=json.loads(report.read_text('utf8'))
        assert tested['stats']['count']==len(records)
        assert proc.returncode==(0 if tested['stats']['passed']==len(records) else 1)
        return tested['results']

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--ffmpeg',default='ffmpeg')
    p.add_argument('--output',type=Path,default=Path(tempfile.gettempdir())/'AuroraResults')
    args=p.parse_args()
    dest=args.output
    dest.mkdir(exist_ok=True,parents=True)
    folder=Path(tempfile.mkdtemp(prefix='road-speech-',dir=dest))
    print('Evidence',folder,flush=True)
    assets=root/'public/assets/acoustics'
    # These five probes use the preserved voice/ assets. Do not compare a V17
    # full-open request to the voice2/ half-open script with the same key.
    lines=dict(re.findall(r"(\w+):\['driver','([^']+)'",(root/'tests/dialogue-v17.txt').read_text('utf-8-sig')))
    speakers=['half','quick','more','match','panes']
    engines=recognition.available()
    assert set(engines)=={'sensevoice','paraformer'},engines
    bed=[0.0]*80000
    layers=['exhaust.wav','tires.wav','wind.wav']
    for name in layers:
        raw=pcm(name)
        scale=1/rms(raw)
        for j in range(len(bed)):bed[j]+=scale*raw[j%len(raw)]
    rec=[]
    for rate in (1,1.4,1.65):
        for key in speakers:
            nominal=lines[key]
            stem=pcm('voice/'+key+'.wav',rate)
            for db in (None,12,4):
                audio=mix(stem,bed,db)
                digest=hashlib.sha256(audio).hexdigest()
                for engine in engines:
                    d=recognition.recognize(engine,audio)
                    x,y=simple(nominal),simple(d['text'])
                    rec.append(dict(clip=key,expected=nominal,rate=rate,snrDb=db,pcmSha256=digest,
                        chars=len(x),errors=edit(x,y),exact=x==y,**d))
                    if re.fullmatch(r'(?:再)?(?:开大|关小|开小|开多)一',y):
                        # Call the real JavaScript resampler, then decode locally.
                        js=("import {slowerWindowPCM} from './public/asr/check-reading.js';"
                            "import fs from 'node:fs';const pcm=fs.readFileSync(0);"
                            "const raw=new Int16Array(pcm.buffer,pcm.byteOffset,pcm.length/2);"
                            "fs.writeFileSync(1,Buffer.from(slowerWindowPCM(raw).buffer));")
                        slow=subprocess.check_output(['node','--input-type=module','-e',js],input=audio,cwd=root)
                        rec[-1]['slow']=dict(pcmSha256=hashlib.sha256(slow).hexdigest(),**recognition.recognize(engine,slow))
        print(rate,len(rec),'real decodes',flush=True)
    direct=score(rec)
    cases=score(rec,True)
    assert len(direct)==len(cases)
    for a,b in zip(direct,cases):
        b['direct']=dict(text=a['text'],passed=a['pass'],executed=a['executed'],message=a['message'])
    groups=[]
    for rate in (1,1.4,1.65):
        for snr in (None,12,4):
            rows=[y for y in cases if y['record']['rate']==rate and y['record']['snrDb']==snr]
            assert len(rows)==len(speakers)*2
            summary=dict(tempo=rate,snrDb=snr,count=len(rows),
                exact=sum(y['record']['exact'] for y in rows),direct=sum(y['direct']['passed'] for y in rows),
                arguments=sum(y['args'] for y in rows),passed=sum(y['pass'] for y in rows),
                wrongExecution=sum(not y['pass'] and bool(y['executed']) for y in rows))
            groups.append(summary)
            print(summary)
    output=dict(source='Pre-recorded generated driver, processed audio, no live input',
        background=layers,rateHz=16000,metrics=groups,results=cases)
    (folder/'road-speech.json').write_text(json.dumps(output,ensure_ascii=False,indent=1),'utf8')
    print('full report',len(cases),'failed cases retained',sum(not r['pass'] for r in cases))
