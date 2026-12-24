import json,subprocess,concurrent.futures as cf,hashlib
from pathlib import Path
d=Path('blender/lario-source'); dest=Path('public/assets/lake');dest.mkdir(exist_ok=True)
jobs=[]
for n in ('fern_02','tree_small_02','asphalt_02','forest_leaves_04'):
 j=json.loads((d/(n+'.json')).read_bytes())
 if n in ['fern_02','tree_small_02']:
  a=j['gltf']['1k']['gltf']
  for k,v in {n+'.gltf':a,**a['include']}.items():jobs.append((d/k,v))
  for k in (['Alpha'] if n=='fern_02' else ['leaves_alpha']):
   v=j[k]['1k']['jpg'];jobs.append((dest/(n+'_alpha.jpg'),v))
 else:
  for k in ['Diffuse','nor_gl','Rough'] if n=='asphalt_02' else ['Diffuse','nor_gl']:jobs.append((dest/(n+k+'.jpg'),j[k]['1k']['jpg']))
def get(job):
 p,v=job;p.parent.mkdir(exist_ok=True)
 if not p.exists():subprocess.run(['curl.exe','-fsSL','--retry','2','-A','AuroraStudy/1.0',v['url'],'-o',str(p)])
 print(p,p.exists() and hashlib.md5(p.read_bytes()).hexdigest()==v['md5'],flush=True)
with cf.ThreadPoolExecutor(5) as t:list(t.map(get,jobs))
