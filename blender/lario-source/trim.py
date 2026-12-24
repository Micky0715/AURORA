from pathlib import Path
import json,numpy as np,shutil
d=Path('blender/lario-source')
j=json.loads((d/'tree_small_02.gltf').read_bytes())
p=j['meshes'][0]['primitives'].pop(1)
a=j['accessors'][p['attributes']['POSITION']]
v=np.memmap(d/'tree_small_02.bin',dtype='float32',mode='r',offset=j['bufferViews'][a['bufferView']]['byteOffset'],shape=(a['count'],3))
rng=np.random.default_rng(71)
c=v[rng.integers(len(v),size=4900)]
n=rng.normal(size=c.shape);n[:,1]+=.8;n/=np.linalg.norm(n,axis=1)[:,None]
u=np.cross(n,rng.normal(size=c.shape));u/=np.linalg.norm(u,axis=1)[:,None]
w=np.cross(n,u)
r=rng.uniform(.044,.106,(len(c),1))
tri=np.stack([c+r*u,c+r*(-.55*u+.76*w),c+r*(-.55*u-.76*w)],axis=1).reshape(-1,3).astype('float32')
(d/'crowns.bin').write_bytes(tri.tobytes())
j['buffers'].append({'uri':'crowns.bin','byteLength':tri.nbytes})
j['bufferViews'].append({'buffer':1,'byteLength':tri.nbytes,'target':34962})
j['accessors'].append({'bufferView':len(j['bufferViews'])-1,'componentType':5126,'count':len(tri),'type':'VEC3','min':tri.min(0).tolist(),'max':tri.max(0).tolist()})
j['meshes'].append({'name':'Canopy','primitives':[{'attributes':{'POSITION':len(j['accessors'])-1}}]})
j['nodes'].append({'mesh':1,'name':'Canopy'})
j['scenes'][0]['nodes'].append(1)
(d/'wood.gltf').write_text(json.dumps(j))
for n in ['tree_small_02_diff_1k','fern_02_diff_1k','fern_02_nor_gl_1k']:shutil.copyfile(d/'textures'/(n+'.jpg'),Path('public/assets/lake')/(n+'.jpg'))
