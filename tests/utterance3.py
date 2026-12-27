"""Exercise the shipped Mandarin decoders with bundled recorded speech.
The background file is a 4s excerpt from this build's Web Audio output.
Does not open a microphone or conflate text accuracy with task completion.
"""
from pathlib import Path
import argparse, tempfile, re, json, subprocess, sys
import road_speech as mix
import recognition
root=Path(__file__).resolve().parents[1]
args=argparse.ArgumentParser()
args.add_argument('--ffmpeg',default='ffmpeg')
args.add_argument('--write',action='store_true')
mix.args=args.parse_args()
mix.assets=root/'public/assets/acoustics'
bed=mix.pcm(root/'docs/v3/road-mask.wav')
takes={k:v[1] for k,v in json.loads(subprocess.check_output(
 ['node','--input-type=module','-e',"import {takes3} from './dialogue.ts';console.log(JSON.stringify(takes3))"],cwd=root).decode()).items() if v[0]=='driver'}
assert recognition.available()
rows=[]
for rate,noise in [(1,None),(1.35,None),(1.35,8),(1.5,4)]:
 for key,words in takes.items():
  pcm=mix.mix(mix.pcm('voice3/'+key+'.wav',rate),bed,noise)
  for provider in recognition.available():
   data=recognition.recognize(provider,pcm)
   rows.append(dict(key=key,rate=rate,snr=noise,words=words,exact=mix.simple(data['text'])==mix.simple(words),**data))
with tempfile.TemporaryDirectory()as folder:
 t=Path(folder)/'texts.json';t.write_text(json.dumps(rows,ensure_ascii=False),'utf8')
 subprocess.run(['node','tests/language3.mjs','--audio',*(['--write']if mix.args.write else []),str(t)],cwd=root,check=True)
 if mix.args.write:
  result=json.loads((root/'docs/v3/recorded.json').read_text('utf8'))['report']
  for provider,rate,snr in dict.fromkeys((r['provider'],r['rate'],r['snr']) for r in rows):
   group=[r for r in result if (r['provider'],r['rate'],r['snr'])==(provider,rate,snr)]
   print(provider,rate,snr,len(group),'exact, pass, wrong',*[sum(r[k] for r in group) for k in ['exact','pass','wrong']])
