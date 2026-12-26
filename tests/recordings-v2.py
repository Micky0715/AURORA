"""Exercise installed recognition models using the 15 new driver cues.
Not a human mic test. Usage: python tests/recordings-v2.py [path/to/ffmpeg]
Then node tests/dialogue-v2.mjs --recordings
"""
from pathlib import Path
import json, subprocess, sys, re, platform

root = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(root))
import recognition
ff = sys.argv[1] if len(sys.argv) > 1 else 'ffmpeg'
models = recognition.available()
if not models:
    raise SystemExit('No local ASR model, recording evaluation skipped.')
lines = re.findall(r"(\w+):\['driver','([^']+)'", (root/'dialogue.ts').read_text('utf-8').split('export const lines')[0])
def simple(t):
    return re.sub(r'[\s。！？、，,.!?]', '', t.lower().replace('aurora','奥罗拉'))
def distance(src, tgt):
    prev = list(range(len(tgt)+1))
    for a in src:
        row = [prev[0]+1]
        for j, b in enumerate(tgt):
            row.append(min(prev[j+1]+1, row[-1]+1, prev[j]+(a!=b)))
        prev = row
    return prev[-1]

runs = []
for rate in [1, 1.2, 1.4]:
    for k, phrase in lines:
        src = root/'public/assets/acoustics/voice2'/(k+'.wav')
        pcm = subprocess.check_output([ff,'-v','error','-i', str(src),
            *(['-af',f'atempo={rate}'] if rate != 1 else []),
            '-ac','1','-ar','16000','-f','s16le','-'])
        for model in models:
            result = recognition.recognize(model, bytes(6400)+pcm+bytes(9600))
            a, b = simple(phrase), simple(result['text'])
            rec = dict(clip=k, expected=phrase, rate=rate, **result,
                       chars=len(a), errors=distance(a,b), exact=a==b)
            runs.append(rec)
            if not rec['exact']:
                print(rate, model, k, result['text'],flush=True)
out = root/'docs/v2/recorded.json'
out.write_text(json.dumps(dict(platform=platform.platform(),models=models,
    note='Direct real model decoding of prerecorded generated Mandarin. No live mic.',
    runs=runs),indent=1,ensure_ascii=False),'utf8')
print(len(runs), 'decodes',sum(r['exact'] for r in runs),'exact')
