import bpy,math
from mathutils import Vector as V
sc=bpy.data.scenes.new('AURORA | Club driver / short gauntlet')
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
loft('Palm',[(200,-48,-107,33,28),(196,-39,-85,34,29),(189,-31,-68,32,25),(184,-28,-61,34,26),(179,-23,-53,34,24),(176,-18,-44,42,28),(176,-10,-31,50,30),(180,-4,-19,51,26),(185,-1,-8,47,21),(191,-1,1,37,12),(188,-1,6,31,9)])
for j in range(4):
 h=33.6-20.65*j;o=[-5.1,.3,-.6,-5.4][j];r=[10.4,11.1,10.4,9.0][j]
 loft('GripFinger'+str(j),[(179+o,h-8,-26,r,11),(188+o,h-1,-18,r*1.11,12),(194+o,h,-8,r*1.09,11),(194+o,h,4,r,10),(190+o,h,14,r,10),(181+o,h,23,r,9),(170+o,h,27,r,9),(161+o,h,26,r,9),(151+o,h,22,r*.97,9),(145+o,h-2,15,r*.9,8),(144+o,h-4,8,r*.62,6),(144+o,h-4,5,2,2)])
loft('Thumb',[(186,-29,-54,17,16),(167,-20,-45,23,18),(157,-9,-34,22,19),(148,5,-27,19,16),(140,17,-22,16,14),(134,25,-18,15,13),(131,34,-12,13,12),(129,41,-5,12,11),(130,44,3,10,9),(132,43,10,6,6),(134,42,12,2,2)],(0,0,1))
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
 v.co.y+=.001*(1.95*ridge-1.18*recess+wrinkles)*min(1,(-z-5)/17)
palm.data.update()
for f in palm.data.polygons:f.use_smooth=True

def strap(name,z0,z1,scale):
 return loft(name,[(194-(z+85)*.26,-40+(z+85)*.37,z,scale+(z1-z)*.1,scale-6+(z1-z)*.08) for z in [z0,z0+1,z1-1,z1]])
cuff=strap('Cuff',-133,-84,38)
strap('RubyBand',-121,-116,41.8)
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
 if key=='back':return (174-7*math.sin(t*2.95)+j,-52+82*t)
 if key=='rib':return (166+15*t,9+j*4.9+1.8*math.sin(t*math.pi))
 if key=='mark':return (168+j*4.6-2.7*t,-21+9*t)
 if key=='thumb':return (156+j-31*t+6*t*t,-14+55*t-5*t*t)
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
  if len(row)<7:last=None;continue
  k=len(vs)
  if last is not None:
   for j in range(6):fs.append((last+j,last+j+1,k+j+1,k+j))
  vs.extend(row);last=k
def along(offset):
 return ('back',offset)
ribbon('Shield',along(3.6),10.4,.36,1.38)
for j in [-6.4,13.6]:
 ribbon('RubyPiping',along(j),.92,.92,.85)
 ribbon('Stitch',along(j+(-2.1 if j<0 else 2.1)),.43,.6,.43,96,dash=5)
# Three dimensional ribbed gussets with contrasting borders.
for j in range(4):
 ribbon('Armor',('rib',j),1.51,2.18,1.5,18)
for j in range(3):
 ribbon('SilverMark',('mark',j),1.48,2.5,.4,12)
ribbon('WeltThumb',('thumb',0),2.6,.25,.81)
ribbon('RubyThumb',('thumb',0),.62,1.15,.54)
ribbon('Stitch',('thumb',-5),.5,.34,.41,88,dash=5)
for j in range(4):
 ribbon('WeltFinger',('finger',j),1.04,.46,.76,20)
 ribbon('Knuckle',('guard',j),5.21,.50,1.12,22)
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
 idx=0 if o==palm else 1 if o.name.startswith('Ruby') else 4 if o.name.startswith(('Silver','Stitch')) else 3 if o==sleeve else 2
 o.data.materials.append(materials[idx])
 o.select_set(True)
print([(o.name,len(o.data.vertices)) for o in sc.objects])
from pathlib import Path
path=Path(DEST) if 'DEST' in globals() else Path(__file__).resolve().parent if '__file__' in globals() else Path(bpy.path.abspath('//'))
bpy.ops.export_scene.gltf(filepath=str(path.parent/'public/assets/Club.glb'),use_active_scene=True,use_selection=True,export_format='GLB')
bpy.data.libraries.write(str(path/'Club.blend'),{sc},fake_user=True,compress=True)

