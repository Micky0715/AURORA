"""Driver clips heard against two sections of the actual AURORA audio bus.
All sources ship with the project. No microphone, voice synthesis, or HTTP.
Use Python 3.12, Node 24 and FFmpeg: python tests/tunnel_speech.py --ffmpeg <path>
"""
from pathlib import Path
import argparse, hashlib, json, re, shutil, subprocess, tempfile
from statistics import median
import road_speech as t

root = t.root
assets = root / 'public/assets/acoustics'
background = root / 'docs/v2/road-audio/sound3.wav'


def evaluate(records):
    """Run the common gold dataset and controller on raw ASR text without editing real reports."""
    with tempfile.TemporaryDirectory(prefix='aurora-acoustic-') as tmp:
        stage = Path(tmp)
        for name in ['tests/dialogue-v2.mjs', 'dialogue.ts', 'vehicle.ts', 'assistant.ts',
                     'language.ts', 'road-language.ts', 'road-state.ts', 'package.json']:
            (stage/name).parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(root/name, stage/name)
        docs = stage/'docs/v2'
        docs.mkdir(parents=True)
        (docs/'recorded.json').write_text(json.dumps({'runs':records}, ensure_ascii=False), 'utf8')
        subprocess.run(['node', 'tests/dialogue-v2.mjs', '--recordings'], cwd=stage, check=True,
                       stdout=subprocess.PIPE)
        checks = json.loads((docs/'recorded-execution.json').read_text('utf8'))['results']
        assert len(checks) == len(records)
        return checks


def stats(group):
    values = [s['record'] for s in group]
    ms = sorted(r['decodeMs'] for r in values)
    def mismatch(row):
        done = row['finished']
        # A partially completed, correct prefix is counted separately from a wrong action.
        return bool(done) and done != row['expect'][:len(done)]
    return dict(n=len(group), exact=sum(x['exact'] for x in values),
                chars=sum(x['chars'] for x in values), errors=sum(x['errors'] for x in values),
                intent=sum(s['intent'] for s in group), selection=sum(s['tool'] for s in group),
                arguments=sum(s['args'] for s in group), success=sum(s['pass'] for s in group),
                stopped=sum(not s['pass'] and not s['finished'] for s in group),
                wrongAction=sum(mismatch(s) for s in group),
                partial=sum(not s['pass'] and bool(s['finished']) and not mismatch(s) for s in group),
                decodeMedianMs=median(ms), decodeP95Ms=ms[int(.95*(len(ms)-1))],
                controllerMedianMs=round(median(s['controllerWallMs'] for s in group),4))


def run(args):
    t.assets = assets
    t.args = args
    folders = args.output
    folders.mkdir(exist_ok=True, parents=True)
    target = Path(tempfile.mkdtemp(prefix='tunnel-speech-', dir=folders))
    print('Evidence', target, flush=True)
    src = (root/'dialogue.ts').read_text('utf-8-sig').split('export const lines')[0]
    clips = re.findall(r"(\w+):\['driver','([^']+)'", src)
    models = t.recognition.available()
    assert len(clips)==15 and set(models)=={'sensevoice','paraformer'}, (len(clips),models)
    bed = t.pcm(background)
    data = []
    for rate in (1,1.4,1.65):
        for i,(clip,words) in enumerate(clips):
            sample = t.pcm('voice2/'+clip+'.wav', rate)
            # Short, deterministic offsets avoid aligning every phrase to the same wiper stroke.
            # Exterior ends before the portal. Interior spans load and shifting with reverb.
            for environment,at in [('rain',.31+.066*i),('tunnel',9.20+.405*i)]:
                offset = round(at*16000)
                assert (offset + len(sample) + 8000)/16000 < (4.95 if environment=='rain' else 20.2)
                for snr in (12,4):
                    pcm = t.mix(sample, bed[offset:],snr)
                    digest = hashlib.sha256(pcm).hexdigest()
                    for engine in models:
                        res = t.recognition.recognize(engine, pcm)
                        a,b = [t.simple(text).replace('aurora','奥罗拉') for text in (words,res['text'])]
                        data.append(dict(clip=clip,expected=words,rate=rate,zone=environment,
                            offsetSamples=offset,snrDb=snr,pcmSha256=digest,chars=len(a),
                            exact=a==b,errors=t.edit(a,b),**res))
        print(rate,len(data),'model inferences',flush=True)
    results = evaluate(data)
    grouped = []
    for rate in (1,1.4,1.65):
        for zone in ('rain','tunnel'):
            for snr in (12,4):
                subset=[s for s in results if s['record']['rate']==rate and s['record']['snrDb']==snr
                        and s['record']['zone']==zone]
                assert len(subset)==30
                grouped.append(dict(rate=rate,zone=zone,snrDb=snr,**stats(subset)))
    report = dict(source='Original voice2 driver clips mixed with audio from an actual dry-run of the rainy tunnel. No microphone. Simulated scene port.',
        bed=background.relative_to(root).as_posix(),sha256=hashlib.sha256(background.read_bytes()).hexdigest(),
        monoHz=16000,prePaddingSeconds=.2,postPaddingSeconds=.3,metrics=stats(results),split=grouped,
        providers={m:stats([s for s in results if s['record']['provider']==m]) for m in models},results=results)
    (target/'tunnel-speech.json').write_text(json.dumps(report,ensure_ascii=False,indent=1)+'\n','utf8')
    print(report['metrics'],flush=True)


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--ffmpeg',default='ffmpeg')
    p.add_argument('--output',type=Path,default=Path(tempfile.gettempdir())/'AuroraResults')
    run(p.parse_args())
