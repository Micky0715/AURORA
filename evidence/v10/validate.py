from pathlib import Path
import numpy as np,struct,json
def load(f):
 b=(Path('outputs/Studio/public/assets')/f).read_bytes()
 l=struct.unpack_from('<I',b,12)[0];g=json.loads(b[20:20+l])
 def get(i):
  a=g['accessors'][i];v=g['bufferViews'][a['bufferView']]
  return np.frombuffer(b,'<f4',count=a['count']*3,offset=28+l+v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,3)
 return {n['name']:{k:get(i) for k,i in g['meshes'][n['mesh']]['primitives'][0]['attributes'].items() if k in ['POSITION','_PAIR','NORMAL']} for n in g['nodes'] if 'mesh' in n}
a=load('Berlinetta.glb');b=load('Silk.glb')
print(len(b),list(b)[:10])
for k,m in b.items():
 if not k.startswith('Silk'):continue
 j=m['_PAIR'].astype(int);p=a[k[4:]]['POSITION']
 print(k,j.min(0),j.max(0),len(p),np.max(np.linalg.norm(m['POSITION']-p[j[:,:2]].mean(1),axis=1)))
