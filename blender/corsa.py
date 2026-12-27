import bpy,math
from mathutils import Vector as V
sc=bpy.data.scenes.new('AURORA 3 | Corsa / articulated shifting')
bpy.context.window.scene=sc
def loft(name,path,ref=(0,1,0),n=18):
 vs=[];fs=[]
 for i,(x,y,z,a,b) in enumerate(path):
  p=V((x,y,z))
  t=(V(path[min(len(path)-1,i+1)][:3])-V(path[max(0,i-1)][:3])).normalized()
  v=t.cross(V(ref)).normalized();u=v.cross(t)
  for j in range(n):
   q=2*math.pi*j/n
   r=p+u*(a*math.cos(q))+v*(b*math.sin(q))
   vs.append((r.x*.001,-r.z*.001,r.y*.001))
   if i:
    k=i*n+j;l=i*n+(j+1)%n
    fs.append((k-n,l-n,l,k))
 fs.extend([list(reversed(range(n))),list(range(len(vs)-n,len(vs)))])
 m=bpy.data.meshes.new(name);m.from_pydata(vs,[],fs);m.update()
 for f in m.polygons:f.use_smooth=True
 ob=bpy.data.objects.new(name,m);sc.collection.objects.link(ob);ob.select_set(True)
 bpy.context.view_layer.objects.active=ob
 mod=ob.modifiers.new('Soft','SUBSURF');mod.levels=2;mod.render_levels=2
 bpy.ops.object.modifier_apply(modifier=mod.name)
 return ob
loft('Palm',[(200,-48,-107,33,28),(196,-39,-85,34,29),(189,-31,-68,32,25),(184,-28,-61,34,26),(178,-20,-53,37,25),(175,-14,-44,45,28),(176,-8,-31,50,29),(182,-5,-19,51,24),(188,-2,-8,46,17),(191,-1,1,37,12),(188,-1,6,31,9)])
for j in (1,2,3):
 h=33.6-20.65*j;o=[-5.1,.3,-.6,-5.4][j];r=[10.4,11.1,10.4,9.0][j]
 loft('GripFinger'+str(j),[(179+o,h-8,-26,r,11),(188+o,h-1,-18,r*1.11,12),(194+o,h,-8,r*1.09,11),(194+o,h,4,r,10),(190+o,h,14,r,10),(181+o,h,23,r,9),(170+o,h,27,r,9),(161+o,h,26,r,9),(151+o,h,22,r*.97,9),(145+o,h-2,15,r*.9,8),(144+o,h-4,8,r*.62,6),(144+o,h-4,5,2,2)])
loft('Thumb',[(186,-29,-54,17,16),(167,-20,-45,23,18),(156,-9,-35,21,19),(145,3,-30,20,17),(136,16,-25,17,15),(130,28,-21,16,14),(126,37,-15,14,13),(125,44,-6,13,12),(127,48,3,11,10),(131,49,9,7,7),(133,48,12,2,2)],(0,0,1))
# Build the leather as one blended surface so the thumb has a web and the base
# of each finger folds into the palm. Units in the drawing helpers are mm.
palm=sc.objects['Palm']
for o in sc.objects:o.select_set(True)
bpy.context.view_layer.objects.active=palm
bpy.ops.object.join()
palm.data.remesh_voxel_size=.00138
bpy.ops.object.voxel_remesh()
smooth=palm.modifiers.new('Relax leather','SMOOTH')
smooth.factor=.66;smooth.iterations=4
bpy.ops.object.modifier_apply(modifier=smooth.name)
# Shape the dorsal leather over the four flexed knuckle joints and inset
# shallow valleys between them. Keep the gripping face of the hand untouched.
for v in palm.data.vertices:
 x,z,y=v.co.x*1000,-v.co.y*1000,v.co.z*1000
 if z>=-5 or x<139:continue
 ridge=sum(math.exp(-((y-(31-20.5*j))/8.)**2-((x-183+1.8*j)/16)**2) for j in range(4))
 recess=sum(math.exp(-((y-(20-20.5*j))/3.2)**2-((x-185)/14)**2) for j in range(3))
 wrinkles=math.cos(1.42*y+.29*x+math.sin(x*.4))*.26*math.exp(-((y+32)/14)**2)
 v.co.y+=.001*(2.5*ridge-1.32*recess+wrinkles)*min(1,(-z-5)/17)
palm.data.update()
for f in palm.data.polygons:f.use_smooth=True

# Match the index finger to the paddle section measured in wheel space.
# Keep the metacarpal fixed. The knuckle rolls upward while the distal
# arc curls 18 mm around the back of the blade. The thin leather welt is
# ray-cast against every pose rather than left floating above the glove.
def index(state):
 reach=state!='Ready'
 pull=state=='Pull'
 z=-10.8 if pull else 0 if reach else 8.1
 u=5 if reach else 0
 y=-3 if pull else 0
 r=.78 if pull else 1 if reach else 0
 knots=[
  (176,18,-35,9.6,10.9),(183+r*.8,28+r*2,-29-r,12.6,12.8),(189+r*3.2,34+r*5.8,-18-r*2,12.7,13),
  (193+r*4.4,36+r*8,-7-r,11.9,12.1),(194+r*4,37+r*8,2-r,11.6,11.5),
  (195+r*3,40+u*1.38,14+z*.1,11.7,11.7),(195+r*1.4,43+u,29+z*.34,10.8,10.4),
  (193,44+u,42+z*.55,11.6,10.7),(188,45+u,54+z*.7,11.4,10.9),
  (180,45+u+y/2,62+z*.89,10.4,9.6),(173,45+u+y/2,65+z,10.2,9.8),
  (166,44+u+y,66+z,10.9,10.1),(157,43+u+y,67+z,10.2,9.7),
  (151,43+u+y,68+z,8.6,8.7),(147,43+u+y,68+z,5.6,5.4),
  (146,43+u+y,68+z,1.7,2.1)]
 # Three knuckles roll around the rim before the tip may close on the blade.
 # Phases are exported as absolute shapes with a shared vertex order. The
 # knuckle is fixed in the palm. +Y up, +Z away from the eye in these tables.
 if state=='Ready':
  path=[(176,18,-35),(183,28,-29),(189,33,-18),(193,34,-7),(194,35,2),
        (193,35,10),(189,35,18),(184,35,24),(177,35,28),
        (170,35,29),(162,35,28),(154,35,26),(148,34,20),
        (145,33,13),(144,33,9),(144,33,6)]
 elif state=='Unfold':
  path=[(176,18,-35),(184,29,-30),(192,38,-19),(198,43,-8),(202,49,2),
        (204,55,10),(204,62,19),(203,69,26),(201,76,30),
        (198,81,31),(193,85,32),(188,88,32),(182,90,32),
        (176,91,31),(172,91,30),(169,91,29)]
 elif state=='Clear':
  path=[(176,18,-35),(184,30,-30),(192,40,-20),(198,48,-9),(201,53,1),
        (203,58,11),(204,62,23),(203,65,35),(200,67,47),
        (197,68,56),(194,69,63),(190,69,69),(186,69,74),
        (181,69,78),(177,69,80),(174,69,81)]
 else:
  lift=.83 if pull else 1
  path=[(x+dx*lift,h+dh*lift,z) for (x,h,z,radius,width),(dx,dh) in zip(knots,
   [(0,0),(0,1),(1,3),(1.6,6),(2,9),(2.1,11.8),(1.6,10),(1.1,7),(0,3)]+[(0,0)]*7)]
 knots=[(*pt,*k[3:]) for pt,k in zip(path,knots)]
 finger=loft('Index' if state=='Ready' else state,knots,n=14)
 vs=[];fs=[]
 def position(point):
  x,y,z=point[:3]
  return .001*V((x,-z,y))
 def on_skin(p,n):
  ok,pt,normal,_=finger.ray_cast(p+n*.037,-n)
  assert ok,'Index seam must rest on the surface'
  return pt,normal
 for step in range(65):
  sample=1.46+step*.104
  k=int(sample)
  t=sample-k
  start=position(knots[k]);end=position(knots[k+1])
  p=start.lerp(end,t)
  direction=V((.53,.32*(1-min(1,step/32)),.83)).normalized()
  centre,normal=on_skin(p,direction)
  lateral=(end-start).normalized().cross(normal).normalized()
  taper=.00084+.00178*math.sin(math.pi*step/64)**.48
  for j in range(7):
   off=(j-3)/3.
   hit,surface=on_skin(p+lateral*taper*off,direction)
   vs.append(hit+surface*(.00024+.00048*(1-off*off)))
   if j and step:
    i=len(vs)-1
    fs.append((i-8,i-7,i,i-1))
 m=bpy.data.meshes.new('RubyIndex');m.from_pydata(vs,[],fs);m.update()
 for f in m.polygons:f.use_smooth=True
 welt=bpy.data.objects.new('RubyIndex',m);sc.collection.objects.link(welt)
 return finger,welt
finger,index_welt=index('Ready')
for part in [finger,index_welt]:part.shape_key_add(name='Basis')
for state in ['Unfold','Clear','Reach','Pull']:
 for part,target in zip([finger,index_welt],index(state)):
  key=part.shape_key_add(name=state,from_mix=False)
  assert len(key.data)==len(target.data.vertices)
  for j,v in enumerate(target.data.vertices):key.data[j].co=v.co
  bpy.data.objects.remove(target,do_unlink=True)

# The near knuckle remains fixed. This extra centimeter of travel is
# weighted from the live steering angle. Reach and Pull already describe
# the curl. Adjust only the pad as it meets the curved, fixed column blade.
for obj in (finger,index_welt):
 key=obj.shape_key_add(name='Pad',from_mix=False)
 key.slider_min=-1
 for dst,src in zip(key.data,obj.data.shape_keys.key_blocks['Reach'].data):
  t=max(0,min(1,(-src.co.y+.007)/.056))
  dst.co.y-=.01*t*t*(3-2*t)

def strap(name,z0,z1,scale):
 return loft(name,[(194-(z+85)*.26,-40+(z+85)*.37,z,scale+(z1-z)*.1,scale-6+(z1-z)*.08) for z in [z0,z0+1,z1-1,z1]])
cuff=strap('Cuff',-133,-84,38)
strap('RubyBand',-125,-115,41.9)
strap('SilverLine',-116,-114.4,41)
strap('WeltRib',-95,-91,39.6)
strap('WeltEnd',-89,-86,39)
# Compressed creases at wrist; a woven sleeve with a gradual elbow taper.
sleeve=loft('Sleeve',[(197,-46,-105,36,29),(202,-51,-117,37,32),(206,-55,-126,38,32),(208,-57,-132,49,40),(208,-58,-135,45,38),(211,-60,-142,48,44),(214,-64,-149,45,38),(218,-68,-158,53,45),(222,-69,-165,44,41),(224,-72,-170,48,45),(226,-73,-177,54,48),(228,-76,-186,48,42),(232,-80,-204,54,51),(241,-90,-240,57,49),(242,-91,-247,60,53),(242,-91,-254,57,49),(251,-104,-312,62,54),(263,-125,-400,62,59)],n=20)
for vert in sleeve.data.vertices:
 x,y,z=vert.co
 phase=math.atan2((z+.073)*1.06,x-.22)
 a=math.exp(-((y-.165)/.075)**2)
 vert.co.y+=.008*a*math.sin(phase*3.+70*y)
 vert.co.x+=.0021*a*math.cos(2*phase+44*y)
 vert.co.z+=.0017*a*math.sin(phase*6.-35*y)
sleeve.data.update()
layers={}
def cast(x,z,depth,body=palm):
 ok,loc,no,_=body.ray_cast(V((x*.001,.25,z*.001)),V((0,-1,0)))
 if not ok:return None
 return loc+no*(depth*.001)
def curve(kind,t):
 key,j=kind
 if key=='pad':return (194+j-6*math.sin(2*t),-40+64*t)
 if key=='back':return (174-5.5*math.sin(t*2.95)+j,-43+72*t)
 if key=='rib':return (166+15*t,9+j*4.9+1.8*math.sin(t*math.pi))
 if key=='mark':return (168+j*4.6-2.7*t,-21+9*t)
 if key=='thumb':return (155+j-37*t+8*t*t,-14+63*t-5*t*t)
 if key=='welt':return (164+36*t,29-j*20-8*t+4*math.sin(t*3.14))
 if key=='guard':return (183+j*.72+13*t,33-20.6*j-5*t+2.1*math.sin(t*3.14))
 return (186+14*t,22-j*19-3.4*t)
def ribbon(name,kind,w,bottom,raiseBy,steps=64,body=palm,dash=0):
 vs,fs=layers.setdefault(name,([],[]))
 last=None
 for i in range(steps+1):
  t=i/steps
  if dash and i%dash>=dash-1:
   last=None;continue
  x,z=curve(kind,t)
  ax,az=curve(kind,t+.0001);dx,dz=ax-x,az-z
  span=math.hypot(dx,dz)
  row=[]
  for j in range(7):
   u=j/3-1
   v=cast(x+dz/span*u*w,z-dx/span*u*w,bottom+raiseBy*(1.-u*u),body)
   if v is None:break
   row.append(v)
  if len(row)<7 or any((p-q).length>.01 for p,q in zip(row,row[1:])) or any(p.y>.086 for p in row):
   last=None;continue
  if last is not None and (row[3]-vs[last+3]).length>.009:last=None
  k=len(vs)
  if last is not None:
   for j in range(6):fs.append((last+j,last+j+1,k+j+1,k+j))
  vs.extend(row);last=k
def along(offset):
 return ('back',offset)
ribbon('Shield',along(3.6),10.4,.36,1.38)
ribbon('RubySpine',('pad',8),4.2,.5,.8,84)
ribbon('Stitch',('pad',2),.43,.56,.39,73,dash=5)
for j in [-6.4,13.6]:
 ribbon('RubyPiping',along(j),1.38,.92,1.13)
 ribbon('Stitch',along(j+(-2.1 if j<0 else 2.1)),.43,.6,.43,96,dash=5)
# Three dimensional ribbed gussets with contrasting borders.
for j in range(4):
 ribbon('Armor',('rib',j),1.51,2.18,1.5,18)
for j in range(3):
 ribbon('SilverMark',('mark',j),1.48,2.5,.4,12)
ribbon('WeltThumb',('thumb',0),2.6,.25,.81)
ribbon('RubyThumb',('thumb',0),1.28,1.15,.54)
ribbon('Stitch',('thumb',-5),.5,.34,.41,88,dash=5)
for j in range(4):
 ribbon('WeltFinger',('finger',j),1.04,.46,.76,20)
 ribbon('Knuckle',('guard',j),5.25,.65,1.24,22)
 ribbon('RubyFin',('guard',j),1.61,1.91,.76,22)
 ribbon('Thread',('welt',j),.31,1.46,.37,40,dash=4)
for name,(vs,fs) in layers.items():
 if not fs:continue
 m=bpy.data.meshes.new(name);m.from_pydata(vs,[],fs);m.update()
 for f in m.polygons:f.use_smooth=True
 ob=bpy.data.objects.new(name,m);sc.collection.objects.link(ob)
def swatch(name,color,rough):
 m=bpy.data.materials.new(name);m.use_nodes=True;m.diffuse_color=(*color,1)
 bs=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
 bs.inputs['Base Color'].default_value=(*color,1);bs.inputs['Roughness'].default_value=rough
 return m
materials=[swatch('Nappa',(.045,.044,.049),.44),swatch('Rosso',(.69,.013,.021),.48),swatch('Graphite',(.009,.01,.012),.52),swatch('Aramid',(.022,.023,.028),.82),swatch('Pearl',(.62,.6,.55),.54)]
for o in sc.objects:
 idx=0 if o in (palm,finger) else 1 if o.name.startswith('Ruby') else 4 if o.name.startswith(('Silver','Stitch')) else 3 if o==sleeve else 2
 o.data.materials.append(materials[idx])
 o.select_set(True)
print([(o.name,len(o.data.vertices)) for o in sc.objects])
from pathlib import Path
path=Path(DEST) if 'DEST' in globals() else Path(__file__).resolve().parent if '__file__' in globals() else Path(bpy.path.abspath('//'))
bpy.ops.export_scene.gltf(filepath=str(path.parent/'public/assets/Corsa3.glb'),use_active_scene=True,use_selection=True,export_format='GLB')
bpy.data.libraries.write(str(path/'Corsa3.blend'),{sc},fake_user=True,compress=True)
