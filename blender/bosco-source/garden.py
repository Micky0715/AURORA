import bpy,math
from mathutils import Vector
sc=bpy.data.scenes['Lario | Bosco']
bpy.context.window.scene=sc
prev=bpy.data.scenes['Lario | October']
for o in prev.objects:
 if o.type=='MESH' and o.name.startswith(('Bough','Canopy','fern_02')):sc.collection.objects.link(o)
def mat(name,c):
 m=bpy.data.materials.new(name);m.diffuse_color=(*c,1);return m
for j in range(3):
 sc.objects['Sierra'+str(j)].data.materials.append(mat('Dolomite '+str(j),(.11+.09*j,.137+.10*j,.16+.12*j)))
sites=sc.objects['Sierra0']['silva']
classes=['Abies','Fagus','Populus','Spire','Thicket']
colors=[(.07,.13,.049),(.66,.193,.022),(.78,.36,.061),(.078,.128,.061),(.37,.162,.04)]
bins=[[] for name in classes]
for i in range(0,len(sites),6):
 x,h,z,r,a,t=sites[i:i+6]
 pine=t<.27+.135*math.sin(x*.069+z*.054)
 if h<6.6:
  bins[0 if t<.31 else 1 if t<.78 else 2].append((x,-z,h))
 elif t<=.77:bins[3 if pine else 4].append((x,-z,h))
for j,name in enumerate(classes):
 template=sc.objects[name]
 template.data.materials.append(mat(name,colors[j]));template.hide_set(True);template.hide_render=True
 data=bpy.data.meshes.new(name+' sites');data.from_pydata(bins[j],[],[]);data.update()
 obj=bpy.data.objects.new(name+' woodland',data);sc.collection.objects.link(obj)
 mod=obj.modifiers.new('Grove','NODES')
 tree=bpy.data.node_groups.new(name+' scattering','GeometryNodeTree');mod.node_group=tree
 tree.interface.new_socket(name='Geometry',in_out='INPUT',socket_type='NodeSocketGeometry')
 tree.interface.new_socket(name='Geometry',in_out='OUTPUT',socket_type='NodeSocketGeometry')
 src=tree.nodes.new('NodeGroupInput');src.location=(-460,100)
 dest=tree.nodes.new('NodeGroupOutput');dest.location=(260,100)
 info=tree.nodes.new('GeometryNodeObjectInfo');info.location=(-460,-90);info.inputs['Object'].default_value=template
 ins=tree.nodes.new('GeometryNodeInstanceOnPoints')
 tree.links.new(src.outputs[0],ins.inputs['Points']);tree.links.new(info.outputs['Geometry'],ins.inputs['Instance']);tree.links.new(ins.outputs[0],dest.inputs[0])
print('Plants', [len(t) for t in bins])
bpy.ops.object.light_add(type='SUN',location=(254,0,15))
sun=bpy.context.object;sun.rotation_euler=Vector((.435,.895,-.208)).to_track_quat('-Z','Y').to_euler()
sun.data.energy=4;sun.data.color=(1,.76,.49)
bpy.ops.object.camera_add(location=(252.,2.,1.25))
cam=bpy.context.object;cam.rotation_euler=Vector((-.21,-1,.065)).to_track_quat('-Z','Y').to_euler()
cam.data.lens=23;cam.data.clip_end=1500;sc.camera=cam
sc.world=prev.world
for area in bpy.context.screen.areas:
 if area.type=='VIEW_3D':
  sp=area.spaces.active;sp.clip_end=1500
  sp.shading.color_type='MATERIAL';sp.overlay.show_overlays=False
  sp.region_3d.view_perspective='CAMERA'
bpy.ops.wm.save_as_mainfile(filepath=bpy.path.abspath('//Bosco.blend'),copy=True,compress=True)
