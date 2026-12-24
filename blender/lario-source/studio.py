import bpy
from mathutils import Vector
sc=bpy.data.scenes['Lario | October']
nursery=bpy.data.scenes['Lario | Plant nursery']
bpy.context.window.scene=sc
def material(n,c):
 m=bpy.data.materials.new(n);m.diffuse_color=(*c,1);return m
amber=[material('Beech',(.65,.18,.029)),material('Ochre',(.8,.37,.043)),material('Maple',(.51,.054,.012))]
for obj in sc.objects:
 c=(.08,.079,.078) if obj.name.startswith('Asphalt') else (.064,.215,.35) if obj.name=='Como' else (.29,.15,.043) if obj.name=='Verge' else (.85,.34,.04) if obj.name=='Litter' else (.18,.22,.29)
 obj.data.materials.append(material(obj.name,c))
road=next(o for o in sc.objects if o.name.startswith('Asphalt'))
sites=road['grove']
nursery.objects['Canopy'].data.materials.append(amber[0])
for i in range(0,len(sites),7):
 x,h,z,kind,r,a,k=sites[i:i+7]
 for n in (['Bough','Canopy'] if kind==0 else ['fern_02_'+('abcd'[int(kind)-1])]):
  o=bpy.data.objects.new(n,nursery.objects[n].data);sc.collection.objects.link(o)
  o.location=(x,-z,h);o.rotation_euler.z=a
  scale=r*(1.54 if kind else 1)
  o.scale=(scale*1.18,scale*1.18,scale*(.94+k*.19))
  if n=='Canopy':
   o.material_slots[0].link='OBJECT';o.material_slots[0].material=amber[int(k*3)%3]
for im in bpy.data.images:
 if ('tree_small_02' in im.name or 'fern_02' in im.name) and not im.packed_file:im.pack()
bpy.ops.object.light_add(type='SUN',location=(254,0,15))
sun=bpy.context.object;sun.rotation_euler=Vector((.42,.895,-.207)).to_track_quat('-Z','Y').to_euler()
sun.data.energy=4;sun.data.color=(1,.76,.49)
bpy.ops.object.camera_add(location=(252.,3.,1.45))
cam=bpy.context.object;cam.rotation_euler=Vector((-.18,-1,.02)).to_track_quat('-Z','Y').to_euler()
cam.data.lens=26;cam.data.clip_end=1400;sc.camera=cam
sc.world=bpy.data.worlds.new('Lake light');sc.world.color=(.51,.63,.88)
for area in bpy.context.screen.areas:
 if area.type=='VIEW_3D':
  sp=area.spaces.active;sp.clip_end=1500
  sp.shading.color_type='MATERIAL';sp.overlay.show_overlays=False
  sp.region_3d.view_perspective='CAMERA'
print(len(sc.objects),'objects')
bpy.ops.wm.save_as_mainfile(filepath=bpy.path.abspath('//Lario.blend'),copy=True,compress=True)
