import bpy,math
from mathutils import Vector
sc=bpy.data.scenes['AURORA | Alpine loop']
bpy.context.window.scene=sc
terrain=sc.objects['AlpineGround']
sites=terrain['sites']
# Keep one editable mesh per species. Every stand shares its mesh datablock.
plants=[sc.objects[x] for x in ['Oak','Fir','Scrub']]
for ob in plants+[terrain]:
 mat=bpy.data.materials.new(ob.name+' | alpine')
 mat.use_nodes=True
 color=mat.node_tree.nodes.new('ShaderNodeVertexColor');color.layer_name='Color'
 bs=mat.node_tree.nodes.get('Principled BSDF')
 bs.inputs['Roughness'].default_value=.89
 mat.node_tree.links.new(color.outputs['Color'],bs.inputs['Base Color'])
 ob.data.materials.append(mat)
for ob in plants:ob.hide_set(True);ob.hide_render=True
for typ in range(3):
 group=bpy.data.collections.new(plants[typ].name+' instances')
 sc.collection.children.link(group)
 for i in range(0,len(sites),6):
  x,h,z,k,scale,theta=sites[i:i+6]
  if int(k)!=typ:continue
  ob=bpy.data.objects.new('Stand',plants[typ].data)
  ob.location=(x,-z,h);ob.rotation_euler.z=theta
  ob.scale=(scale,scale,scale*(.92+.13*abs(math.cos(i))))
  group.objects.link(ob)
bpy.ops.import_scene.gltf(filepath=bpy.path.abspath('//../public/assets/Autodrome.glb'))
for ob in bpy.context.selected_objects:
 if ob.name in ('Bark','Crown','Pine','Leaf','Meadow','Sky') or ob.name.startswith('Ridge'):
  ob.hide_set(True);ob.hide_render=True
bpy.ops.object.light_add(type='SUN',location=(0,0,18))
sun=bpy.context.object;sun.rotation_euler=Vector((1,-.13,-.67)).to_track_quat('-Z','Y').to_euler()
sun.data.energy=3.7
bpy.ops.object.camera_add(location=(-2,6,2.1))
camera=bpy.context.object
camera.rotation_euler=Vector((-.37,-1,.11)).to_track_quat('-Z','Y').to_euler()
camera.data.lens=29;camera.data.clip_end=500;sc.camera=camera
sc.world=bpy.data.worlds.new('Overcast');sc.world.color=(.59,.71,.93)
for area in bpy.context.screen.areas:
 if area.type=='VIEW_3D':
  sp=area.spaces.active
  sp.shading.color_type='VERTEX';sp.overlay.show_overlays=False
  sp.region_3d.view_perspective='CAMERA'
print(len(sc.objects),'scene objects',len(sites)//6,'instances')
