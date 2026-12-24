import bpy
sc=bpy.data.scenes['AURORA | Alpine loop']
for o in sc.objects:
 if o.type=='MESH' and o.dimensions.z>500:o.hide_set(True);o.hide_render=True
bpy.context.window.scene=bpy.data.scenes['AURORA | Coachwork']
for area in bpy.context.screen.areas:
 if area.type=='VIEW_3D':
  sp=area.spaces.active
  sp.shading.color_type='MATERIAL';sp.overlay.show_overlays=False
  sp.region_3d.view_perspective='PERSP'
print('Scenes',[(s.name,len(s.objects)) for s in bpy.data.scenes])
bpy.ops.wm.save_as_mainfile(filepath=bpy.path.abspath('//AlpineStudio.blend'),copy=True,compress=True)
