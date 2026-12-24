import bpy
sc=bpy.data.scenes.new('Lario | Plant nursery')
bpy.context.window.scene=sc
for src in ['wood','fern_02']:
 bpy.ops.import_scene.gltf(filepath=bpy.path.abspath('//lario-source/'+src+'.gltf'))
for o in sc.objects:print(o.name,len(o.data.polygons),o.dimensions[:])
