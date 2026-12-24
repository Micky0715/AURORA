import bpy,random,math
from math import sin,cos,pi,sqrt
from mathutils import Vector
sc=bpy.data.scenes.new('Lario | October')
bpy.context.window.scene=sc
rng=random.Random(447)
def R(a,b):return rng.uniform(a,b)
def mesh(name,vs,fs,uvs=[]):
 m=bpy.data.meshes.new(name);m.from_pydata(vs,[],fs);m.update()
 for f in m.polygons:f.use_smooth=True
 if uvs:
  u=m.uv_layers.new()
  u.data.foreach_set('uv',[v for l in m.loops for v in uvs[l.vertex_index]])
 o=bpy.data.objects.new(name,m);sc.collection.objects.link(o);o.select_set(True)
 return o
N=1040
def path(i):
 a=i*2*pi/N;r=259-8.5*cos(8*a)+6*cos(5*a)-3*cos(13*a)
 return Vector((r*cos(a),-r*sin(a),0))
def pos(i,x,h=0):
 t=(path(i+.1)-path(i-.1)).normalized()
 return path(i)+Vector((-t.y*x,t.x*x,h))
def height(i,x):
 a=i*2*pi/N
 if x<0:
  w=max(0,-x-4.85)
  return -.04-w*(.29+.09*sin(a*17)+.055*cos(a*23))+.06*sin(i*.28)*min(1,w)
 w=max(0,x-5)
 return -.04+w*(.42+.13*cos(19*a)+.09*sin(9*a))+.19*min(1,w)*(sin(i*.36+w)+cos(i*.29-w*.57))
def band(name,xs):
 vs=[];fs=[];uv=[];s=0
 for i in range(N+1):
  if i:s+=(path(i)-path(i-1)).length
  for j,x in enumerate(xs):
   k=len(vs);q=pos(i,x,0 if name=='Asphalt' else height(i,x))
   vs.append(q);uv.append(((x+4.3)/8.6,s) if name=='Asphalt' else (q.x/3,q.y/3))
   if i and j:fs.append((k-len(xs)-1,k-1,k,k-len(xs)))
 return mesh(name,vs,fs,uv)
road=band('Asphalt',[-4.3,0,4.3])
road['line']=[v for i in range(N) for v in (path(i).x,-path(i).y)]
bank=band('Verge',[-29,-17,-12,-10,-8,-7,-6,-5,-4.1,4.1,5,5.8,6.5,7.5,9,11,14,18,24,33,45,63])
mesh('Como',[(-90,350,-1.52),(-90,-350,-1.52),(350,-350,-1.52),(350,350,-1.52)],[(0,1,2,3)])
# Water must cover the complete lake
lake=sc.objects['Como']
for v in lake.data.vertices:
 if v.co.x<0:v.co.x=-350
for row in range(3):
 vs=[];fs=[]
 for i in range(721):
  a=i*pi/360
  h=72+row*74+sum((32+row*9)*cos(a*k+row*k*.71)/(k/3)**.72 for k in [3,5,9,14,27,37,71,129,193])
  for j in range(7):
   r=317+row*159+j*16+sin(a*11+row)*14
   vs.append((r*cos(a),-r*sin(a),-9+max(34,h)*(j/6)**.79+sin(38*a+j*.66)*5))
   k=len(vs)-1
   if i and j:fs.append((k-8,k-1,k,k-7))
 mesh('Alps'+str(row),vs,fs)
sites=[]
def plant(i,x,kind,scale):
 q=pos(i,x,height(i,x)-.055)
 sites.extend([q.x,q.z,-q.y,kind,scale,R(0,6.28),R(0,1)])
for i in range(0,N,4):
 plant(i+R(0,1),R(5.6,9),0,R(2.45,4.05))
 plant(i+R(1,3),R(11,22),0,R(2.7,4.6))
 if (sin(i*.078)>.34 or i in [8,28,52]) and not (12<=i<=48):plant(i,R(-7,-5.6),0,R(1.75,3.2))
for i in range(N):
 for x in [R(4.65,6.95),R(-6.7,-4.84)]:plant(i+R(0,1),x,rng.randint(1,4),R(.78,1.92))
road['grove']=sites
# Irradiance samples from foliage and lake visibility along the centreline
probes=[]
for i in range(N):
 q=path(i);shade=0;gold=0
 for j in range(0,len(sites),7):
  if sites[j+3]!=0:continue
  dx=sites[j]-q.x;dz=sites[j+2]+q.y
  if abs(dx)>28 or abs(dz)>28:continue
  scale=sites[j+4];dist=dx*dx+dz*dz
  gold+=scale*scale/(22+dist)*(.55+sites[j+6]*.45)
  shade+=max(0,1-((dx+8)**2+(dz-13)**2)/105)*scale*.21
 probes.extend([min(1,shade),min(1,gold*.66)])
road['bounce']=probes
vs=[];fs=[];uv=[]
for j in range(15700):
 i=R(0,N);x=(-1 if j%2 else 1)*(4.32-R(0,1)**3*(3.7 if j%9==0 else 1.08))
 if abs(x)>4.28:continue
 p=pos(i,x,.009+R(0,.009));a=R(0,6.28);w=R(.034,.093)
 u=Vector((cos(a),sin(a),0))*w;v=Vector((-sin(a),cos(a),0))*w
 k=len(vs);c=R(0,1)
 vs.extend([p+u,p+v*.65,p-u,p-v*.65]);uv.extend([(c,0)]*4);fs.append((k,k+1,k+2,k+3))
mesh('Litter',vs,fs,uv)
print('plants',len(sites)//7)
bpy.ops.export_scene.gltf(filepath=bpy.path.abspath('//../public/assets/Lario.glb'),use_active_scene=True,use_selection=True,export_extras=True,export_materials='NONE',export_format='GLB')
