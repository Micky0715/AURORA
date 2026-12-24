"""Local occlusion for the interactive Berlinetta, indexed in the exported vertex order.
Run with Blender after atelier.py. Coordinates are glTF world metres, +Y up.
"""
from pathlib import Path
from mathutils.bvhtree import BVHTree
from mathutils import Vector
from math import pi,sqrt,cos,sin
import numpy as np
import json,struct,hashlib
root=Path(__file__).resolve().parent.parent/'public'/'assets'
source=(root/'Berlinetta.glb').read_bytes()
size=struct.unpack_from('<I',source,12)[0]
g=json.loads(source[20:20+size]);data=memoryview(source)[28+size:]
def array(i):
 a=g['accessors'][i];v=g['bufferViews'][a['bufferView']]
 return np.frombuffer(data,{5126:'<f4',5123:'<u2',5125:'<u4'}[a['componentType']],count=a['count']*(3 if a['type']=='VEC3' else 1),offset=v.get('byteOffset',0)+a.get('byteOffset',0))
verts=[];faces=[];groups=[]
for node in g['nodes']:
 assert not any(k in node for k in ('translation','rotation','scale','matrix'))
 name=node['name']
 if name.split('_')[1]=='23':continue
 m=g['meshes'][node['mesh']]['primitives'][0]
 p=array(m['attributes']['POSITION']).reshape(-1,3)
 normals=array(m['attributes']['NORMAL']).reshape(-1,3)
 triangles=array(m['indices']).astype('int32').reshape(-1,3)
 faces.extend((triangles+len(verts)).tolist());verts.extend(p.tolist())
 groups.append((name,p,normals,triangles))
tree=BVHTree.FromPolygons(verts,faces,all_triangles=True)
samples=[]
for i in range(48):
 r=sqrt((i+.5)/48);a=i*pi*(3-sqrt(5))
 samples.append(Vector((r*cos(a),r*sin(a),sqrt(1-r*r))))
def occlusion(position,n):
 start=position+n*.002
 q=n.to_track_quat('Z','Y')
 occ=0.
 for ray in samples:
  _,_,_,dist=tree.ray_cast(start,q@ray,.34)
  if dist is not None:occ+=(1-dist/.34)**1.65
 return 1-occ/len(samples)
index={};buf=bytearray()
for name,p,normals,tri in groups:
 vals=np.array([occlusion(Vector(pos),Vector(normal)) for pos,normal in zip(p,normals)])
 # Smooth Monte-Carlo noise only across edges of the same surface.
 src=tri.flatten();dst=np.roll(tri,1,axis=1).flatten()
 weights=np.maximum(0,(normals[src]*normals[dst]).sum(axis=1))**4
 sums=np.bincount(src,weights,minlength=len(vals))
 for _ in range(2):
  vals=(vals*5+np.bincount(src,weights*vals[dst],minlength=len(vals)))/(5+sums)
 index[name]=[len(buf),len(vals)]
 buf.extend(np.rint(vals*255).astype('uint8').tobytes())
header=json.dumps(dict(sha256=hashlib.sha256(source).hexdigest(),index=index),separators=(',',':')).encode()
(root/'cavity.bin').write_bytes(struct.pack('<I',len(header))+header+buf)
print('Baked',len(buf),'samples',len(index),'batches')
