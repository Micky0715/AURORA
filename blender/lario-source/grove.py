import bpy,random
sc=bpy.data.scenes['Lario | Plant nursery']
bpy.context.window.scene=sc
tree=sc.objects['tree_small_02_LOD0'];tree.name='Bough'
bpy.context.view_layer.objects.active=tree
m=tree.modifiers.new('Branch budget','DECIMATE');m.ratio=.045
bpy.ops.object.modifier_apply(modifier=m.name)
rng=random.Random(51)
canopy=sc.objects['Canopy']
a=canopy.data.color_attributes.new(name='Color',type='BYTE_COLOR',domain='POINT')
canopy.data.color_attributes.active_color=a
canopy.data.color_attributes.default_color_name=a.name
for f in canopy.data.polygons:
 k=rng.uniform(.26,1)*min(1,.27+max(0,f.center.z-1.55)*.36)
 tone=(k,k*rng.uniform(.45,.96),k*.43,1.)
 for i in f.vertices:a.data[i].color=tone
for o in sc.objects:
 print(o.name,len(o.data.polygons))
 o.select_set(True)
bpy.ops.export_scene.gltf(filepath=bpy.path.abspath('//../public/assets/Grove.glb'),use_active_scene=True,use_selection=True,export_vertex_color='ACTIVE',export_materials='NONE',export_format='GLB')
