"""Fair the exported paint normal field without moving vertices. Run in Blender or with numpy."""
from pathlib import Path
import numpy as np,json,struct
root=Path(__file__).resolve().parent.parent/'public'/'assets'
source=(root/'Berlinetta.glb').read_bytes()
size=struct.unpack_from('<I',source,12)[0]
g=json.loads(source[20:20+size]);data=memoryview(source)[28+size:]
def array(i):
 a=g['accessors'][i];v=g['bufferViews'][a['bufferView']]
 return np.frombuffer(data,{5126:'<f4',5123:'<u2',5125:'<u4'}[a['componentType']],count=a['count']*(3 if a['type']=='VEC3' else 1),offset=v.get('byteOffset',0)+a.get('byteOffset',0))

def unit(a):
 return a/np.maximum(np.linalg.norm(a,axis=-1,keepdims=True),1e-12)

def fair(p,n,tri):
 # Neighbourhoods stay on the same panel. Join duplicate UV seams only at matching normals.
 adj=[set() for _ in p]
 for a,b,c in tri:
  adj[a].update((b,c));adj[b].update((a,c));adj[c].update((a,b))
 seams={}
 for i,key in enumerate(np.round(p,5)): seams.setdefault(tuple(key),[]).append(i)
 for ids in seams.values():
  if len(ids)>1:
   for i in ids:
    for j in ids:
     if n[i]@n[j]>.998:adj[i].update(adj[j])
 out=n.copy()
 for i,first in enumerate(adj):
  ids=list(first.union(*(adj[j] for j in first))-{i})
  if len(ids)<4:continue
  d=p[ids]-p[i];r=np.linalg.norm(d,axis=1)
  # Reject edges, tight radii and vertices across thin folded returns.
  c=n[ids]@n[i]
  mask=(c>.967)&(r>.0001)&(r<.26)&(abs(d@n[i])<r*.16)
  if mask.sum()<4:continue
  u=d[mask];v=n[ids][mask]
  w=np.exp(-((1-c[mask])/.019)**2-(r[mask]/.125)**2)
  if w.sum()<1.25:continue
  # Fit an affine field on the tangent plane to avoid bias on uneven triangles.
  t=(u-np.outer(u@n[i],n[i]))/.08
  avg=np.average(t,axis=0,weights=w)
  h=t-avg
  slope=np.linalg.solve((h.T*w)@h+.014*np.eye(3),(h.T*w)@v)
  delta=unit(np.average(v,axis=0,weights=w)-avg@slope)-n[i]
  out[i]=unit(n[i]+delta*min(.67,.032/max(np.linalg.norm(delta),1e-7)))
 return out

blob=bytearray();index={};angles=[]
for node in g['nodes']:
 name=node['name']
 if name.split('_')[1]!='21':continue
 m=g['meshes'][node['mesh']]['primitives'][0]
 p=array(m['attributes']['POSITION']).reshape(-1,3).astype(float)
 n=unit(array(m['attributes']['NORMAL']).reshape(-1,3).astype(float))
 tri=array(m['indices']).reshape(-1,3)
 new=fair(p,n,tri)
 assert np.isfinite(new).all() and np.min(np.sum(new*n,axis=1))>.999
 angles.extend(np.degrees(np.arccos(np.clip(np.sum(new*n,axis=1),-1,1))))
 index[name]=[len(blob),len(n)]
 blob.extend(np.rint(new*32767).astype('<i2').tobytes())
header=json.dumps(index).encode()
if len(header)%2:header+=b' '
(root/'fair.bin').write_bytes(struct.pack('<I',len(header))+header+blob)
print(len(angles),sum(np.array(angles)>.05),np.percentile(angles,[50,95,100]))
