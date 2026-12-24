"""Blender 4.5 LTS. Run in background: blender -b -t 6 -P atelier.py
All dimensions in metres. The face is drawn in X,Z with depth toward -Y.
"""
import bpy,bmesh,math,json
from math import sin,cos,pi,tau
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from pathlib import Path
import numpy as np

base=Path(__file__).resolve().parent
assets=base.parent/'public'/'assets'
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
bpy.context.preferences.filepaths.save_version=0
def mat(name,rgb,metal,rough):
 m=bpy.data.materials.new(name);m.use_nodes=True
 shader=m.node_tree.nodes.get('Principled BSDF')
 for k,v in [('Base Color',(*rgb,1)),('Metallic',metal),('Roughness',rough)]:shader.inputs[k].default_value=v
 m.diffuse_color=(*rgb,1)
 return m
forge=mat('Forged',(.47,.5,.56),.83,.255)
cut=mat('Cut',(.73,.75,.79),.92,.19)
graphite=mat('Graphite',(.024,.027,.032),.75,.36)
alloy=mat('Titanium',(.26,.25,.23),.88,.26)
ceramic=mat('Ceramic',(.145,.14,.13),.63,.5)
gold=mat('Enamel',(.96,.43,.018),.28,.23)
black=mat('Recess',(.006,.008,.012),.1,.63)
kit=bpy.data.collections.new('01 | Machined components')
scene.collection.children.link(kit)
def polar(r,a,d):return (r*cos(a),-d,r*sin(a))
class Batch:
 def __init__(self):self.v=[];self.f=[];self.m=[]
 def row(self,v):
  a=len(self.v);self.v.extend(v);return list(range(a,len(self.v)))
 def face(self,f,m):self.f.append(f);self.m.append(m)
 def bridge(self,p,q,m):
  for i in range(len(p)):self.face([p[i-1],p[i],q[i],q[i-1]],m)
 def lathe(self,profile,m,n=96,x=0,y=0,phase=0):
  rows=[]
  for radius,depth in profile:
   rows.append(self.row([(x+radius*cos(phase+tau*j/n),-depth,y+radius*sin(phase+tau*j/n)) for j in range(n)]))
  for i,row in enumerate(rows):self.bridge(rows[i-1],row,m)
 def spoke(self,stations,a,m,edge=None):
  last=None
  for r,w,shift,d,h in stations:
   t=a+shift
   def pt(u,v):return (r*cos(t)-u*sin(t),-d-v,r*sin(t)+u*cos(t))
   ring=self.row([pt(-w*.76,-h),pt(w*.76,-h),pt(w,-.004),pt(w*.78,0),pt(.35*w,.0016),pt(-.42*w,.0016),pt(-.83*w,0),pt(-w,-.004)])
   if last:
    for j in range(8):self.face([last[j-1],last[j],ring[j],ring[j-1]],edge if j in [3,6] and edge else m)
   else:self.face(ring,m)
   last=ring
  self.face(last,m)
 def finish(self,name,bevel=0):
  mesh=bpy.data.meshes.new(name);mesh.from_pydata(self.v,[],self.f);mesh.update()
  mats=list(dict.fromkeys(self.m))
  for m in mats:mesh.materials.append(m)
  for f,m in zip(mesh.polygons,self.m):f.material_index=mats.index(m)
  bm=bmesh.new();bm.from_mesh(mesh)
  bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.000001)
  bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
  for face in bm.faces:face.smooth=True
  for e in bm.edges:
   if e.is_manifold:e.smooth=e.calc_face_angle()<.62
  bm.to_mesh(mesh);bm.free();mesh.update()
  obj=bpy.data.objects.new(name,mesh);kit.objects.link(obj)
  if bevel:
   b=obj.modifiers.new('Machined radius','BEVEL');b.width=bevel;b.segments=3;b.angle_limit=.55;b.harden_normals=True
   n=obj.modifiers.new('Weighted faces','WEIGHTED_NORMAL');n.keep_sharp=True
  return obj

for name,count in [('Strada',5),('Vortex',12),('Monza',7)]:
 b=Batch()
 for i in range(count):
  a=i*tau/count+pi/2
  if name=='Strada':
   b.spoke([(.044,.024,0,-.002,.024),(.082,.031,0,.001,.028),(.116,.023,0,.009,.023),(.13,.015,0,.011,.018)],a,forge,cut)
   for sign in [-1,1]:
    b.spoke([(.094,.014,sign*.09,.005,.022),(.13,.014,sign*.115,.011,.021),(.194,.010,sign*.214,.019,.023),(.244,.011,sign*.252,.017,.024),(.264,.016,sign*.26,.011,.022)],a,forge,cut)
  elif name=='Vortex':
   b.spoke([(.047,.012,0,-.002,.02),(.086,.015,.016,.004,.025),(.162,.014,.08,.017,.031),(.225,.012,.155,.019,.027),(.263,.021,.194,.012,.022)],a,forge,cut)
  else:
   for sign in [-1,1]:
    b.spoke([(.049,.012,sign*.244,-.002,.024),(.084,.011,sign*.219,.003,.022),(.16,.008,sign*.12,.014,.024),(.211,.009,sign*.058,.019,.023),(.262,.015,sign*.043,.013,.022)],a,forge,cut)
   b.spoke([(.19,.007,0,.009,.024),(.22,.012,0,.015,.028),(.26,.023,0,.011,.016)],a,graphite)
 b.finish(name,.00115)

b=Batch()
b.lathe([(.245,-.032),(.247,.004),(.254,.015),(.26,.018),(.266,.014),(.266,-.032)],forge,144)
b.lathe([(.258,.0175),(.262,.0175),(.262,.0186),(.258,.0186)],cut,144)
b.lathe([(.251,.012),(.253,.013),(.253,.015),(.251,.015)],graphite,144)
b.lathe([(.023,-.035),(.066,-.031),(.071,-.013),(.068,-.005),(.059,.001),(.035,.002),(.031,.008),(.023,.008)],forge)
b.lathe([(.001,.001),(.033,.001),(.032,.009),(.03,.011),(.001,.011)],graphite,64)
b.lathe([(.001,.01),(.026,.01),(.025,.012),(.001,.012)],gold,64)
b.lathe([(.025,.011),(.028,.011),(.027,.012),(.025,.012)],cut,64)
for j in range(5):
 a=tau*j/5+pi/2;x=.048*cos(a);y=.048*sin(a)
 b.lathe([(.0005,.0005),(.011,.0005),(.011,.0027),(.0005,.0027)],black,24,x,y)
 b.lathe([(.003,.002),(.008,.002),(.008,.006),(.007,.007),(.003,.007)],alloy,6,x,y,a)
 b.lathe([(.0005,.002),(.0033,.002),(.0033,.005),(.0005,.005)],black,6,x,y)
for j in [-1,1]:
 b.spoke([(-.014,.0028,j*.0,.013,.002),(.016,.0028,0,.013,.002)],pi/2+j*.41,graphite)
b.finish('Hub')
# Perforated two-sided annulus. Each cell is a solid sector with a through bore.
b=Batch()
for row in range(3):
 r0=.123+.025*row;r1=r0+.025;rm=(r0+r1)*.5
 for j in range(40):
  a=(j+row*.5)*tau/40;w=pi/40
  outline=[(r0,-w),(r0,0),(r0,w),(rm,w),(r1,w),(r1,0),(r1,-w),(rm,-w)]
  rims=[];holes=[]
  for depth in [-.076,-.089]:
   rims.append(b.row([polar(r,a+t,depth) for r,t in outline]))
   holes.append(b.row([polar(rm+.0037*cos(pi*1.25-i*pi/4),a+.0037*sin(pi*1.25-i*pi/4)/rm,depth) for i in range(8)]))
   b.bridge(rims[-1],holes[-1],ceramic)
  b.bridge(holes[0],holes[1],black)
  for i in ([1,2] if row==0 else [5,6] if row==2 else []):
   b.face([rims[0][i-1],rims[0][i],rims[1][i],rims[1][i-1]],alloy)
b.lathe([(.069,-.089),(.123,-.089),(.123,-.076),(.114,-.073),(.069,-.073)],graphite,80)
for j in range(12):
 a=tau*j/12
 b.lathe([(.0003,-.074),(.0045,-.074),(.0045,-.071),(.0003,-.071)],alloy,10,.109*cos(a),.109*sin(a))
b.finish('Rotor')
for o in kit.objects:o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(assets/'Atelier.glb'),use_selection=True,export_apply=True,export_yup=True,export_format='GLB',export_cameras=False,export_lights=False)

# Assemble a native editable workshop. Retain original mesh names and source UVs.
bpy.ops.object.select_all(action='DESELECT')
bpy.ops.import_scene.gltf(filepath=str(assets/'SF90XX.glb'))
# The source hides five-spoke backing plates in tyre batches. Separate them
# in Blender so replacing a face also removes its opaque backing.
for original in list(bpy.context.selected_objects):
 if not original.name.startswith('wheel_25_58'):continue
 bm=bmesh.new();bm.from_mesh(original.data)
 for v in bm.verts:v.select=False
 seen=set();group=[]
 for v in bm.verts:
  if v in seen:continue
  todo=[v];island=[]
  while todo:
   a=todo.pop()
   if a in seen:continue
   seen.add(a);island.append(a)
   todo.extend(e.other_vert(a) for e in a.link_edges)
  pos=np.array([tuple(a.co) for a in island])
  extent=np.ptp(pos,axis=0)
  if .41<extent[2]<.5 and .4<extent[1]<.5 and np.min(abs(pos[:,0]))>.84:
   group.extend(island)
 if group:
  print('Backing vertices',len(group))
  stock=original.copy();stock.data=original.data.copy();stock.name='rim_25_backing'
  scene.collection.objects.link(stock);stock.select_set(True)
  ids=set(a.index for a in group)
  bmesh.ops.delete(bm,geom=group,context='VERTS');bm.to_mesh(original.data)
  bm.clear();bm.from_mesh(stock.data)
  bmesh.ops.delete(bm,geom=[a for a in bm.verts if a.index not in ids],context='VERTS')
  bm.to_mesh(stock.data)
 bm.free()
car=list(bpy.context.selected_objects)
# Export clean batches in the original bind pose. Browser animation pivots
# and Blender authoring pivots both use world-space metre coordinates.
for obj in car:
 if obj.type=='MESH':obj.data.validate()
bpy.ops.export_scene.gltf(filepath=str(assets/'Berlinetta.glb'),use_selection=True,export_format='GLB',export_yup=True,export_apply=True,export_image_format='AUTO')

paint=mat('Rosso | studio',(.62,.004,.001),.14,.27)
shader=paint.node_tree.nodes.get('Principled BSDF')
shader.inputs['Coat Weight'].default_value=.92
shader.inputs['Coat Roughness'].default_value=.11
pane=mat('Tinted glass',(.085,.15,.22),.22,.13)
pane.node_tree.nodes.get('Principled BSDF').inputs['Transmission Weight'].default_value=.85
rigs={}
def anchor(name,p,parent=None):
 obj=bpy.data.objects.new(name,None);scene.collection.objects.link(obj)
 obj.empty_display_type='PLAIN_AXES';obj.empty_display_size=.075
 obj.parent=parent;obj.location=p;rigs[name]=obj;return obj
for sign,side in [(1,'L'),(-1,'R')]:
 door=anchor('door'+side,(sign*.887,-.706,.62))
 anchor('window'+side,(0,0,0),door)
anchor('front',(0,-1.063,.773));anchor('engine',(0,.783,1.09))
bpy.context.view_layer.update()
vertices=[];faces=[]
for obj in car:
 if obj.type!='MESH':continue
 part,mid,*_=obj.name.split('_')
 if mid=='21':obj.data.materials[0]=paint
 if mid=='23':obj.data.materials[0]=pane
 if part=='rim':obj.hide_render=True;obj.hide_set(True)
 if part in rigs:
  m=obj.matrix_world.copy();obj.parent=rigs[part];obj.matrix_world=m
 if mid!='23':
  start=len(vertices);vertices.extend(obj.matrix_world@v.co for v in obj.data.vertices)
  faces.extend([start+i for i in f.vertices] for f in obj.data.polygons)
if len(vertices)<50000:raise RuntimeError('Body import incomplete')
# Bake contact underneath the actual floorpan and tyre patches, from below.
tree=BVHTree.FromPolygons(vertices,faces)
size=384
mask=np.zeros((size,size),dtype=np.float32)
for j in range(size):
 for i in range(size):
  _,_,_,dist=tree.ray_cast(((i/size-.5)*3.45,(j/size-.5)*6.8,-.02),(0,0,1),1.1)
  if dist is not None:mask[j,i]=math.exp(-2.75*max(0,dist-.02))
fy=np.fft.fftfreq(size)[:,None]/6.8;fx=np.fft.fftfreq(size)[None,:]/3.45
def blur(width):return np.fft.ifft2(np.fft.fft2(mask)*np.exp(-2*pi*pi*(fx**2+fy**2)*(width*size)**2)).real
alpha=np.clip(.39*blur(.026)+.68*blur(.115)+.63*blur(.29),0,1)
pixels=np.zeros((size,size,4),dtype=np.float32);pixels[:,:,3]=alpha
img=bpy.data.images.new('Contact | chassis',width=size,height=size,alpha=True)
img.pixels.foreach_set(pixels.flatten());img.file_format='PNG';img.filepath_raw=str(assets/'contact.png');img.save()
img.pack()
preview=bpy.data.collections.new('02 | Linked wheels')
scene.collection.children.link(preview)
from mathutils import Euler
for side in [1,-1]:
 for front in [True,False]:
  group=anchor(('Front' if front else 'Rear')+(' left' if side==1 else ' right'),(side*(.971 if front else .964),-1.17 if front else 1.478,.345 if front else .355))
  group.rotation_euler=Euler((0,side*(.026 if front else .035),side*pi/2),'YZX')
  for name in ['Monza','Rotor','Hub']:
   obj=kit.objects[name].copy();preview.objects.link(obj);obj.parent=group
kit.hide_render=True;kit.hide_viewport=True
def aim(ob,xyz,target=(0,0,.6)):
 ob.location=xyz;ob.rotation_euler=(Vector(target)-Vector(xyz)).to_track_quat('-Z','Y').to_euler()
for i,(p,w,h,power) in enumerate([((3,-1,4),6,.55,480),((-3,1,3),5,.7,620),((0,-5,2),4,.6,230),((0,1,5),4,2,420)]):
 light=bpy.data.lights.new('Strip %d'%i,'AREA');light.shape='RECTANGLE';light.size=w;light.size_y=h;light.energy=power
 ob=bpy.data.objects.new(light.name,light);scene.collection.objects.link(ob);aim(ob,p)
bpy.ops.mesh.primitive_plane_add(size=50,location=(0,0,-.008))
floor=bpy.context.object;floor.name='Dark plinth';floor.data.materials.append(mat('Satin floor',(.012,.014,.019),.15,.38))
bpy.ops.object.camera_add()
scene.camera=bpy.context.object;aim(scene.camera,(5.65,-4.84,2.06))
scene.camera.data.lens=54
scene.world=bpy.data.worlds.new('Charcoal');scene.world.color=(.018,.02,.03)
scene.render.engine='CYCLES';scene.cycles.samples=36
scene.render.resolution_x=1600;scene.render.resolution_y=1000
bpy.ops.object.select_all(action='DESELECT')
for area in bpy.context.screen.areas:
 if area.type=='VIEW_3D':area.spaces.active.region_3d.view_perspective='CAMERA'
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(base/'Aurora.blend'),compress=True)
print('WORKSHOP',len(car),len(vertices),alpha.max())
