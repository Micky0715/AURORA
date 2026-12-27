"""Run with Python 3 + numpy/scipy. Export the reviewed parts for this specific revision.
Indices refer to complete welded islands across all material batches, independently per
side. Never use the material title alone to bind geometry. A mesh change fails closed.
"""
from pathlib import Path
import struct,hashlib,json
from collections import defaultdict
import numpy as np
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components

ROOT=Path(__file__).resolve().parent.parent
hashes={'Berlinetta':'6fe23018183db1355cf22cb7c2d493b378181ea4c5f2e63a91cc276af69d9318',
        'Silk':'2f90581aa874602268b00ac05aaf511e2df21cdf826a3359f5b3eb8d35b4c7a0'}
def load(name):
 b=(ROOT/'public/assets'/(name+'.glb')).read_bytes()
 assert hashlib.sha256(b).hexdigest()==hashes[name], 'Re-audit required'
 n=struct.unpack_from('<I',b,12)[0]
 g=json.loads(b[20:20+n])
 def attr(i):
  a=g['accessors'][i];v=g['bufferViews'][a['bufferView']]
  dtype={5126:'<f4',5125:'<u4',5123:'<u2',5121:'u1'}[a['componentType']]
  return np.frombuffer(b,dtype,offset=n+28+v.get('byteOffset',0)+a.get('byteOffset',0),
                      count=a['count']*(3 if a['type']=='VEC3' else 1)).reshape(-1,3)
 for node in g['nodes']:
  if 'mesh' not in node:continue
  pr=g['meshes'][node['mesh']]['primitives'][0]
  a=pr['attributes']
  yield node['name'].removeprefix('Silk'),(attr(a['POSITION']),attr(pr['indices']).astype(np.int32),
            attr(a['_PAIR']).astype(np.int32)[:,:2] if '_PAIR' in a else None)

def connected(v,f,weld=False):
 x,y=f.flatten(),np.roll(f,1,1).flatten()
 if weld:
  a,b=cKDTree(v).query_pairs(.00012,output_type='ndarray').T
  x,y=np.r_[x,a],np.r_[y,b]
 g=coo_matrix((np.ones(len(x)),(x,y)),shape=(len(v),)*2)
 return connected_components(g,directed=False)[1]

# Islands were reviewed against fixed seams, mirrored fixtures, silhouettes and materials.
fixed={
 'L':{
  'sill':[0,3,4,5,6,7,103],
  'aperture':[31,49,80,24,102,104,105],
  'dash':[*range(8,23),30,45,46,47,48,54,55,*range(58,69),71,72,73,74],
  'seat_and_belt':[39,40,41,43,44,51,52,53,56,88],
  'striker':[25,26,27,69,70,89,93],
  'hinge_plate':[23,28,29,32,38,57,94,95,96,97],
  'spindles':[99,101]},
 'R':{
  'sill':[0,3,4,5,6,7,79],
  'aperture':[34,59,11,78,80,81],
  'dash':[12,*range(19,34),45,46,47,48],
  'seat_and_belt':[8,9,10,43,44,49,51,66],
  'striker':[13,14,15,53,54,65,68],
  'hinge_plate':[16,17,18,35,41,50,69,70,71,72],
  'spindles':[74,76]}
}
assembly={
 'doorL':[3,6,9,15,18,23,25,29,34,39,46],
 'doorR':[2,5,10,16,19,22,26,28,33,40,47,51],
 'windowL':[54],'windowR':[55],'front':[8,14,24,43,45,49],'engine':[11,48,52,56]
}
stock=dict(load('Berlinetta'));silk=dict(load('Silk'))
owner={n:next((a for a,q in assembly.items() if n!='rim_25_backing' and int(n.split('_')[-1]) in q),'body') for n in stock}
assert sum(n!='body' for n in owner.values())==35
def pack(flags):
 edges=np.flatnonzero(np.diff(np.r_[0,flags.astype(np.int8),0])).tolist()
 return edges
data={}
pins={}
links={}
for side in ('L','R'):
 mesh={n:v for n,v in stock.items() if owner[n]=='door'+side}
 offset=0;ff=[];vv=[]
 for n,(p,t,_) in mesh.items():
  vv.append(p);ff.append(t+offset)
  offset+=len(p)
 clusters=connected(np.vstack(vv),np.vstack(ff),True)
 assert clusters.max()+1=={'L':106,'R':82}[side]
 # The two 15 mm diameter pins are stationary. Use the centres of the two
 # rings, not their transform origins, to recover each door's actual axis.
 ends=[]
 for k in fixed[side]['spindles']:
  points=np.vstack(vv)[clusters==k]
  assert len(points)==24 and .037<np.ptp(points[:,1])<.041
  ends.append(((points.min(0)+points.max(0))*.5).astype(float).round(6).tolist())
 pins['door'+side]=sorted(ends,key=lambda p:p[1])
 keep=[j for q in fixed[side].values() for j in q]
 offset=0
 for n,(p,t,_) in mesh.items():
  labels=clusters[offset:offset+len(p)]
  mask=np.isin(labels,keep)
  # The limiter and rubber wiring bellows span the fixed and moving leaf.
  # Extract entire original islands, preserving all welded UV seams.
  for kind,k in zip(('stop','boot'),[37,50] if side=='L' else [40,52]):
   tied=labels==k
   if not tied.any():continue
   assert n not in silk and not np.any(tied&mask)
   assert (tied[t].max(1)==tied[t].min(1)).all()
   assert n not in links
   links[n]=[kind,int(tied.sum()),pack(tied[t[:,0]])]
  if n=='doorR_16_40':
   # 61 vertices of the right upper seal touch the door at a seam. Disjoin on
   # original indexed connectivity, independently of the left side.
   local=connected(p,t)
   for key,count in [(83,36),(77,22),(82,3)]:
    ids=local==local[key]
    assert ids.sum()==count
    mask[ids]=True
  offset+=len(p)
  if n in silk:
   dst,t,pairs=silk[n]
   assert (mask[pairs[:,0]]==mask[pairs[:,1]]).all()
   anchors=pairs[:,0]==pairs[:,1]
   assert np.max(np.abs(dst[anchors]-p[pairs[anchors,0]]))<1e-5
   mask=mask[pairs[:,0]]
  assert (mask[t].max(1)==mask[t].min(1)).all()
  bind=mask[t[:,0]]
  print(n,int(bind.sum()),'fixed /',len(t),'faces')
  if bind.all():owner[n]='body'
  elif bind.any():data[n]=[len(mask),len(t),pack(bind)]
# Inverse error: the two belt rails, door perimeter seals and triangular corner
# trims sit in a body material. Original unwelded components by first source vertex.
rails={
 'doorL':[13176,13177,13178,13191,13216,13220,13288,13298,13299,13300,13301,13309,13312,13316,13336],
 'doorR':[13495,13498,13499,13500,13529,13550,13560,13633,13634,13636,13641,13643,13646,13650,13744]
}
p,t,_=stock['fixed_3_13']
local=connected(p,t)
moving={}
for key,seeds in rails.items():
 flags=np.isin(local,local[seeds])
 assert all(np.flatnonzero(local==local[j])[0]==j for j in seeds)
 print(key,'belt',flags.sum(),'vertices',int(flags[t[:,0]].sum()),'faces')
 moving[key]=pack(flags[t[:,0]])
def fmt(d):
 return '{\n'+',\n'.join('  '+k+':'+json.dumps(v,separators=(',',':')) for k,v in d.items())+'\n}'
out='// Generated by blender/ownership.py from the reviewed Berlinetta + Silk meshes.\n'
out+='export const ownership:Record<string,string>='+fmt(owner)+';\n'
out+='// Vertex count, triangle count, half-open fixed face intervals. Post-Silk indices.\n'
out+='export const mixed:Record<string,[number,number,number[]]>='+fmt(data)+';\n'
out+='export const rails:Record<string,number[]>='+fmt(moving)+';\n'
assert len(links)==4
out+='export const pins:Record<string,[number[],number[]]>='+fmt(pins)+';\n'
out+='export const links:Record<string,["boot"|"stop",number,number[]]>='+fmt(links)+';\n'
(ROOT/'component-map.ts').write_text(out,'utf8')
