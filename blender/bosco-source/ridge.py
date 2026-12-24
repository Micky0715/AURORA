import bpy
sc=bpy.data.scenes['Lario | Bosco']
bpy.context.window.scene=sc
bpy.ops.object.select_all(action='DESELECT')
for j in range(3):
 obj=sc.objects['Sierra'+str(j)]
 v=obj.data.vertices
 raw=[pt.co.z for pt in v]
 for i in range(1152):
  for k in range(1,24):
   a=i*24+k
   long=sum(raw[(a+24*t)%len(v)]*(11-abs(t)) for t in range(-10,11))/121
   short=sum(raw[(a+24*t)%len(v)] for t in range(-2,3))/5
   v[a].co.z=(raw[a]*.16+.29*short+.55*long)*[1.05,.97,.94][j]
 obj.data.update()
for obj in sc.objects:
 if obj.name.startswith('Asphalt') or obj.name in ['Como','Litter','Verge','Sierra0','Sierra1','Sierra2','Fagus','Abies','Populus','Thicket','Spire']:
  obj.hide_set(False);obj.hide_render=False;obj.select_set(True)
print('Exporting',len(bpy.context.selected_objects))
bpy.ops.export_scene.gltf(filepath=bpy.path.abspath('//../public/assets/Bosco.glb'),use_active_scene=True,use_selection=True,export_extras=True,export_vertex_color='ACTIVE',export_materials='NONE',export_format='GLB')
for name in ['Fagus','Abies','Populus','Thicket','Spire']:
 sc.objects[name].hide_set(True);sc.objects[name].hide_render=True
bpy.ops.wm.save_as_mainfile(filepath=bpy.path.abspath('//Bosco.blend'),copy=True,compress=True)
