"""Rebuild the studio, interior kits and circuit with Blender 4.5 LTS in background."""
import bpy, bmesh, random, math, json
from mathutils import Vector,Matrix
from math import pi,tau,sin,cos
from pathlib import Path
import numpy as np
base=Path(__file__).resolve().parent
assets=base.parent/'public'/'assets'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
scene=bpy.context.scene
def collection(name):
 c=bpy.data.collections.new(name);scene.collection.children.link(c);return c
stage=collection('01 | Noir gallery')
seats=collection('02 | Cockpit')
road=collection('03 | Circuit')
def material(name,hexcolor,metal=0,rough=.6):
 m=bpy.data.materials.new(name);m.use_nodes=True
 c=tuple(((v/255+.055)/1.055)**2.4 for v in bytes.fromhex(hexcolor))+(1,)
 m.diffuse_color=c
 bs=m.node_tree.nodes.get('Principled BSDF')
 for k,v in [('Base Color',c),('Metallic',metal),('Roughness',rough)]:bs.inputs[k].default_value=v
 return m
def mesh(name,vs,faces,m,col,smooth=False):
 data=bpy.data.meshes.new(name)
 data.from_pydata(vs,[],faces);data.update()
 data.materials.append(m)
 if smooth:
  for p in data.polygons:p.use_smooth=True
 o=bpy.data.objects.new(name,data);col.objects.link(o);return o
def uv(o,width,height,axis=1):
 uv=o.data.uv_layers.new()
 for l in o.data.loops:
  v=o.data.vertices[l.vertex_index].co
  uv.data[l.index].uv=(v.x/width+.5,v[axis]/height+.5)
def export(name,groups):
 bpy.ops.object.select_all(action='DESELECT')
 for group in groups:
  for o in group.objects:
   if o.type=='MESH':o.select_set(True)
 bpy.ops.export_scene.gltf(filepath=str(assets/(name+'.glb')),export_apply=True,use_selection=True,export_format='GLB',export_yup=True,export_extras=True)
def quad(name,w,h,m,col):
 o=mesh(name,[(x*w/2,y*h/2,0) for x,y in [(-1,-1),(1,-1),(1,1),(-1,1)]],[(0,1,2,3)],m,col)
 uv(o,w,h);return o
satin=material('Basalt','101218',.11,.82)
inlay=material('Brushed steel','6b737d',.79,.32)
light=material('Opal','ffffff')
quad('Softbox',1,1,light,stage).location.z=10
quad('Contact',3.45,6.8,satin,stage).location.z=.004
def disc(name,inner,outer,h,m):
 n=224
 if not inner:
  vs=[(0,0,0)]+[(outer*cos(j*tau/n),outer*sin(j*tau/n),0) for j in range(n)]
  fs=[(0,j+1,(j+1)%n+1) for j in range(n)]
 else:
  vs=[(r*cos(j*tau/n),r*sin(j*tau/n),0) for j in range(n) for r in [inner,outer]]
  fs=[(j,j+1,(j+3)%(2*n),(j+2)%(2*n)) for j in range(0,2*n,2)]
 o=mesh(name,vs,fs,m,stage);o.location.z=h
disc('Slate',0,24,0,satin)
disc('Mirror',0,3.56,.001,satin)
disc('Lip',3.568,3.592,.002,inlay)
disc('Trim',3.644,3.656,.002,inlay)
vs=[];fs=[]
for j in range(288):
 a=tau*j/288
 for h in [-7,7]:vs.append((13*cos(a),13*sin(a),h))
 i=j*2;fs.append((i,(i+2)%576,(i+3)%576,i+1))
mesh('Cyclorama',vs,fs,satin,stage).location.z=7
# Actual fluted wall fins and slotted bronze finish.
class Geometry:
 def __init__(self):self.v=[];self.f=[]
 def join(self,points,faces):
  k=len(self.v);self.v.extend(points)
  self.f.extend(tuple(k+i for i in face) for face in faces)
 def box(self,c,w,d,h,a=0):
  x,y,z=c
  self.join([(x+(u*w*cos(a)-v*d*sin(a))*.5,y+(u*w*sin(a)+v*d*cos(a))*.5,z+t*h*.5) for t in [-1,1] for u,v in [(-1,-1),(1,-1),(1,1),(-1,1)]],
   [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)])
 def done(self,name,m,col):return mesh(name,self.v,self.f,m,col)
fins=Geometry()
for i in range(144):
 a=i*tau/144
 fins.box((12.92*cos(a),12.92*sin(a),3.55),.13,.04,6.6,a)
fins.done('Fins',material('Patina','151921',.63,.5),stage)
# Leather, seat piping and six-point webbing. Local +Z is vertical in Blender.
hide=material('Nappa','67332a',.01,.56)
thread=material('Stitch','db2734',0,.6)
belt=material('Webbing','ae102a',0,.73)
shell=material('Alcantara','18191d',.02,.91)
def pad(name,xyz,size,r,m,angle=0,curve=False):
 g=Geometry();g.box((0,0,0),*size);o=g.done(name,m,seats)
 o.location=xyz;o.rotation_euler.y=angle
 bpy.context.view_layer.objects.active=o
 b=o.modifiers.new('Cushion edge','BEVEL');b.width=r;b.segments=5
 bpy.ops.object.modifier_apply(modifier=b.name)
 for p in o.data.polygons:p.use_smooth=True
 if curve:
  for v in o.data.vertices:v.co.y-=1.24*v.co.x**2
 uv(o,.08,.08,2)
 n=o.modifiers.new('Panel normals','WEIGHTED_NORMAL')
 return o
for j in range(7):
 h=(j-3)*.066
 pad('ComfortPad%02d'%j,(0,.012,h),(.216+.034*abs(h)/.198,.068,.064),.017,hide,curve=True)
pad('SportBack',(0,.012,-.004),(.249,.047,.411),.02,hide,curve=True)
for series,m in [('Comfort',hide),('Sport',shell)]:
 g=Geometry()
 for sign in [-1,1]:
  vs=[];fs=[]
  for j in range(29):
   t=j/14-1
   for k in range(24):
    a=k*tau/24
    vs.append((sign*(.151+.025*t*t-.011*t)+.038*(1-.31*t*t)*cos(a),-.024+.017*t*t+.049*sin(a),t*.207))
    if j:
     x=24*(j-1)+k;y=24*(j-1)+(k+1)%24;fs.append((x,y,y+24,x+24))
  fs.append(tuple(reversed(range(24))));fs.append(tuple(range(672,696)))
  o=mesh(series+'Bolster'+str(sign),vs,fs,m,seats,True);uv(o,.09,.09,2)
  if series=='Comfort':
   for n in range(45):
    t=n/22-1
    for line in [0,.004]:
     g.box((sign*(.124+.024*t*t-.011*t+line),-.059+.017*t*t,t*.195),.0014,.002,.005)
  else:
   pad('SportHarness'+str(sign),(sign*.079,-.052,-.007),(.054,.013,.54),.005,belt,.102*sign)
   for z in [.057,.098]:pad('SportLock'+str(sign)+str(z),(sign*.088,-.066,z),(.066,.014,.009),.0025,inlay)
   for x in [-.028,.028]:pad('SportLink'+str(sign)+str(x),(sign*.088+x,-.066,.077),(.009,.014,.05),.0025,inlay)
   for n in range(62):
    t=n/61-.5
    for edge in [-.021,.021]:g.box((sign*(.079+.055*t)+edge,-.059,t*.527-.007),.001,.0013,.0055)
 g.done(series+'Seams',thread if series=='Comfort' else shell,seats)
pad('SportBuckle',(0,-.06,-.238),(.129,.04,.069),.014,shell)
pad('SportLatch',(0,-.082,-.238),(.055,.02,.046),.008,inlay)
quad('Instrument',.185,.058,shell,seats)
export('Gallery',[seats,stage])
# Editable Bezier guide, baked centreline for both road meshing and driving.
curve=bpy.data.curves.new('Racing line','CURVE');curve.dimensions='3D';curve.resolution_u=80
sp=curve.splines.new('BEZIER')
plan=[(0,0),(0,125),(48,232),(180,262),(300,182),(292,60),(224,-34),(306,-166),(230,-288),(76,-272),(0,-148)]
sp.bezier_points.add(len(plan)-1);sp.use_cyclic_u=True
for p,(x,z) in zip(sp.bezier_points,plan):
 p.co=(x,-z,0);p.handle_left_type=p.handle_right_type='AUTO'
guide=bpy.data.objects.new('Route',curve);road.objects.link(guide)
bpy.context.view_layer.update()
raw=guide.to_mesh()
line=[v.co.copy() for v in raw.vertices];guide.to_mesh_clear()
start=min(range(len(line)),key=lambda i:line[i].length)
line=line[start:]+line[:start]
line.append(line[0])
arc=np.cumsum([0]+[(b-a).length for a,b in zip(line,line[1:])])
length=float(arc[-1])
from bisect import bisect_right
def point(s):
 s%=length;i=bisect_right(arc,s)-1
 return line[i].lerp(line[i+1],(s-arc[i])/(arc[i+1]-arc[i]))
def pose(s,x=0,h=0):
 p=point(s);v=(point(s+.4)-point(s-.4)).normalized()
 return (p.x-x*v.y,p.y+x*v.x,h),math.atan2(v.x,-v.y)
N=960
def strip(name,x1,x2,h,m):
 vs=[];fs=[]
 for j in range(N+1):
  for x in [x1,x2]:vs.append(pose(j*length/N,x,h)[0])
  i=j*2
  if j:fs.append((i-2,i,i+1,i-1))
 o=mesh(name,vs,fs,m,road)
 layer=o.data.uv_layers.new()
 for l in o.data.loops:
  i=l.vertex_index;layer.data[l.index].uv=((x1 if i%2==0 else x2)/5,i//2*length/N/5)
 return o
asphalt=material('Aggregate','515560',0,.93)
track=strip('Asphalt',-6.8,6.8,0,asphalt)
track['line']=[round(c,5) for v in line[:-1] for c in (v.x,-v.y)]
strip('Gravel',-10,10,-.026,material('Sand','817c65'))
for x in [-6.1,6.1]:strip('WhiteLine',x-.08,x+.08,.012,light)
quad('Meadow',2000,2000,material('Grass','6a753e'),road).location.z=-.12
mats={
 'Red':('cc1326',.15,.45),'Rail':('939ca8',.72,.37),'Posts':('343d46',.42,.58),'Line':('e5e6e1',0,.66),
 'Reflectors':('ffae24',.1,.28),'Garage':('838b94',.17,.7),'Glazing':('20364f',.5,.24),'Black':('11161e',.26,.47),
 'Bark':('46392e',0,.8),'Pine':('284631',0,.84),'Leaf':('4b693f',0,.72),'Crown':('395a35',0,.8)}
batches={k:Geometry() for k in mats}
def block(k,s,x,z,w,h,d):
 pos,a=pose(s,x,z);batches[k].box(pos,w,d,h,a)
rng=random.Random(619)
# Layered crowns and branching profiles. One batch per leaf colour.
foliage=random.Random(752)
def crown(pos,r,h,k,name,conifer):
 x,y,z=pos
 vs=[];fs=[]
 rings=[(-.49,.15),(-.38,1),(-.08,.68),(.55,.024)] if conifer else [(-.49,.3),(-.23,.91),(.12,1),(.37,.65),(.52,.13)]
 phase=foliage.random()*tau
 for j,(dz,w) in enumerate(rings):
  for i in range(k):
   a=tau*i/k+phase+.17*j
   rad=w*r*foliage.uniform(.74,1.23)
   vs.append((x+rad*cos(a),y+rad*sin(a),z+h*(dz+foliage.uniform(-.087,.087))))
   if j:
    u=(j-1)*k+i;v=(j-1)*k+(i+1)%k
    fs.extend([(u,v,u+k),(v,v+k,u+k)])
 fs.append(tuple(range(k-1,-1,-1)));fs.append(tuple(range(len(vs)-k,len(vs))))
 batches[name].join(vs,fs)
def tree(s,x):
 h=rng.uniform(6,15);block('Bark',s,x,h*.26,.27,h*.52,.27)
 pos,_=pose(s,x);pine=rng.random()<.4
 # Stagger the canopy to break up the silhouette along the straight.
 for layer in range(5):
  if pine:
   crown((pos[0],pos[1],(.38+layer*.115)*h),h*(.218-.028*layer),h*.41,11,['Pine','Pine','Crown','Crown','Leaf'][layer],True)
  else:
   a=layer*2.39+x
   d=h*.148 if layer<4 else 0
   crown((pos[0]+d*cos(a),pos[1]+d*sin(a),(.51+layer*.075)*h),h*.202,h*.41,8,['Pine','Crown','Crown','Leaf','Leaf'][layer],False)
 # Ground cover at the base of the tree line.
 if foliage.random()<.62:
  p,_=pose(s,math.copysign(foliage.uniform(10.8,14.1),x))
  crown((p[0],p[1],.48),foliage.uniform(1.1,2.9),foliage.uniform(1.4,2.6),7,'Crown',False)
n=math.ceil(length/4);step=length/n
for j in range(n):
 s=j*step
 if j%3==0:block('Line',s,0,.014,.135,.012,4)
 for sign in [-1,1]:
  block('Red' if j%2 else 'Line',s,sign*6.56,.027,.67,.046,step+.08)
  for h in [.41,.68]:block('Rail',s,sign*8.41,h,.19,.22,step+.12)
  block('Posts',s,sign*8.47,.38,.16,.9,.19)
  if j%4==0:block('Reflectors',s,sign*8.43,.88,.16,.11,.15)
  if j%10==0:
   block('Posts',s,sign*10,4,.16,8,.15)
   block('Posts',s,sign*9.1,8,2,.12,.16)
   block('Line',s,sign*8.55,7.88,.91,.13,.48)
  if sign<0 or s>148:tree(s,sign*rng.uniform(12.5,27))
  if j%2==0:
   block('Posts',s,sign*8.94,1.36,.046,2.74,.06)
  for level in [1.01,2.55]:block('Rail',s,sign*8.94,level,.035,.045,step+.06)
for i in range(16):
 s=10+8*i
 block('Garage',s,18,3,11,6,7.94)
 block('Glazing',s,12.42,3.84,.2,2.38,7.8)
 block('Line',s,12.1,6,3,.26,8)
 block('Red',s,12.24,2.19,.32,.28,7.93)
 for z in [1.72,1.4,1.08,.76,.44]:block('Rail',s,12.4,z,.23,.24,6.8)
 for j in [-3,-1,1,3]:block('Posts',s+j,12.25,3.85,.15,2.42,.09)
for s in [36,length*.53]:
 for sign in [-1,1]:block('Posts',s,sign*7.4,3,.45,6,.56)
 block('Black',s,0,6,15.4,1.9,.58)
 pos,a=pose(s-.33,0,6);o=quad('Banner',15.3,1.89,light,road);o.location=pos;o.rotation_euler=(pi/2,0,a+pi)
for j in range(2):
 for k in range(24):block('Line' if (j+k)%2 else 'Black',36+j*.5,(k-11.5)*.5,.03,.5,.015,.5)
for k,(c,m,r) in mats.items():
 ob=batches[k].done(k,material(k,c,m,r),road)
 if k in ['Pine','Leaf','Crown']:
  for f in ob.data.polygons:f.use_smooth=True
  paint=ob.data.color_attributes.new(name='Canopy',domain='POINT',type='BYTE_COLOR')
  for i,v in enumerate(ob.data.vertices):
   value=.75+.16*sin(.82*v.co.x+.45*v.co.y)+.08*sin(2.32*v.co.z)
   paint.data[i].color=(value,value,min(1,value*1.03),1)

for layer in range(2):
 vs=[];fs=[]
 for j in range(512):
  a=tau*j/512;r=220+layer*36
  h=19+layer*14+10*sin(6*a+layer)+7*sin(11*a)+3*sin(29*a)+rng.uniform(-1,1)
  for y in [-12,h]:vs.append((r*sin(a),-r*cos(a),y))
  i=2*j;fs.append((i,i+1,(i+3)%1024,(i+2)%1024))
 mesh('Ridge'+str(layer),vs,fs,material('Haze'+str(layer),'96adbf' if layer else '708994'),road)
bpy.ops.mesh.primitive_uv_sphere_add(segments=48,ring_count=24,radius=360)
sky=bpy.context.object;sky.name='Sky';road.objects.link(sky);scene.collection.objects.unlink(sky)
sky.data.materials.append(light)
export('Autodrome',[road])
stage.hide_viewport=True;seats.hide_viewport=True;sky.hide_set(True)
bpy.ops.wm.save_as_mainfile(filepath=str(base/'Environment.blend'),compress=True)
print('LENGTH',length)
