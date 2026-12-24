import bpy,random,math
from math import sin,cos,pi,sqrt
from mathutils import Vector
sc=bpy.data.scenes.new('Lario | Bosco')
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
from mathutils import noise
for obj in bpy.data.scenes['Lario | October'].objects:
 if obj.name.startswith('Asphalt') or obj.name in ['Verge','Como','Litter']:
  sc.collection.objects.link(obj);obj.select_set(True)
def tint(o,cs):
 a=o.data.color_attributes.new(name='Tint',type='BYTE_COLOR',domain='POINT')
 o.data.color_attributes.active_color=a;o.data.color_attributes.default_color_name=a.name
 a.data.foreach_set('color',[v for c in cs for v in (*c,1.)])
def ridged(x,y,k):
 return abs(noise.noise(Vector((x*k,y*k,2.5)),noise_basis='PERLIN_NEW'))
def rangePt(i,j,l):
 a=i*2*pi/1152
 t=j/23
 r=298+l*126+t*123+8*cos(a*14+l)
 x=r*cos(a);y=-r*sin(a)
 spine=1-.65*abs(t-.71)
 amp=(58+52*l)*(1+.24*sin(a*8+l)+.18*cos(15*a-l)+.12*sin(31*a+l))
 h=amp*spine*(1-.64*ridged(x,y,.019)-.28*ridged(x,y,.056)-.14*ridged(x,y,.117)-.07*ridged(x,y,.29))
 return (x,y,-13+min(1,t*1.7)*h)
for l in range(3):
 vs=[];fs=[]
 for i in range(1152):
  for j in range(24):
   vs.append(rangePt(i,j,l));k=i*24+j;z=((i+1)%1152)*24+j
   if j:fs.append((k-1,z-1,z,k))
 mesh('Sierra'+str(l),vs,fs)
# Unbroken canopy from the foot of the slope to the skyline
sites=[]
for i in range(1040):
 for j in range(12):
  t=i+R(0,1);x=7.3+j*4.75+R(0,3.6)
  if j<2 and R(0,1)<.43:continue
  q=pos(t,x,height(t,x)-.88)
  sites.extend([q.x,q.z,-q.y,R(.65,1.27),R(0,6.28),R(0,1)])
 for j in range(4):
  q=rangePt(i*1152/1040,R(3,16),0)
  sites.extend([q[0],q[2]-2,-q[1],R(.66,1.66),R(0,6.28),R(0,1)])
sc.objects['Sierra0']['silva']=sites
# Irregular layered pine and deciduous crowns, in two levels of detail
def plant(name,kind,far):
 vs=[];fs=[];cs=[]
 def tube(start,end,w,b,n,color):
  v=(end-start).normalized();ax=v.orthogonal().normalized();ay=v.cross(ax)
  k=len(vs)
  for q,r in [(start,w),(end,b)]:
   for i in range(n):
    a=i*2*pi/n;vs.append(q+(ax*cos(a)+ay*sin(a))*r);cs.append(color)
  for i in range(n):
   j=(i+1)%n;fs.append((k+i,k+j,k+j+n,k+i+n))
 def crown(q,r,h,n,light):
  k=len(vs)
  def add(v,g):
   vs.append(v);cs.append((g,g*.94,g*.78))
  add(q-Vector((0,0,h*.36)),.12*light)
  for j in range(2):
   for i in range(n):
    a=(i+j*.31)*2*pi/n;w=r*R(.73,1.24)*(1 if not j else .55)
    add(q+Vector((w*cos(a),w*sin(a),h*(j*.54+R(-.23,.18)))),light*R(.24,.59)*(1+j*.5))
  add(q+Vector((0,0,h)),.97*light)
  for i in range(n):
   a=k+i+1;b=k+1+(i+1)%n
   fs.extend([(k,b,a),(a,b,b+n,a+n),(a+n,b+n,k+2*n+1)])
 v=Vector((0,0,0))
 tube(v,Vector((.1,.13,9.2)),.32,.057,5,(.092,.055,.032))
 if kind==0:
  for i in range(4 if far else 10):
   t=i/(4 if far else 10);z=2.9+8.3*t
   crown(Vector((.1,.13,z)),2.42*(1-.69*t),3.4 if far else 2.39,6 if far else 13,.84)
   if not far:
    for j in range(12):
     a=j*2.4+t*21;rad=2.3*(1-.68*t)
     crown(Vector((rad*cos(a),rad*sin(a),z+R(-.57,.56))),rad*.45,.85,4,R(.46,.92))
 else:
  for i in range(4 if far else 17):
   a=i*2.4;t=i/(4 if far else 17);r=R(1.62,3.28)*(1-t*.56)
   q=Vector((r*cos(a),r*sin(a),5.8+t*4.91+R(-.6,.8)))
   if kind==2:q.x*=.45;q.y*=.45;q.z*=1.32
   tube(Vector((.05,.08,q.z*.48)),q,.119,.042,4,(.095,.049,.023))
   crown(q,2.49 if far else 1.53,2.72,5 if far else 8,R(.62,1))
   if not far:
    for j in range(9):
     b=j*2.39
     crown(q+Vector((1.38*cos(b),1.38*sin(b),R(-.57,1.78))),R(.44,.94),R(.63,1.37),5,R(.53,.96))
 o=mesh(name,vs,fs);tint(o,cs)
for name,k,far in [('Abies',0,False),('Fagus',1,False),('Populus',2,False),('Spire',0,True),('Thicket',1,True)]:plant(name,k,far)
print('Samples',len(sites)//6)
bpy.ops.export_scene.gltf(filepath=bpy.path.abspath('//../public/assets/Bosco.glb'),use_active_scene=True,use_selection=True,export_extras=True,export_vertex_color='ACTIVE',export_materials='NONE',export_format='GLB')
