import bpy
from mathutils import Vector
view=bpy.context.window
original=bpy.data.scenes['Scene']
review=bpy.data.scenes['AURORA | Coachwork']
ground=bpy.data.scenes['AURORA | Alpine loop']
view.scene=review
mat=bpy.data.materials['Rosso | studio'].copy()
mat.name='Rosso | clear lacquer'
glass=bpy.data.materials['Tinted glass'].copy()
glass.name='Windshield | low iron'
for m,settings in [(mat,{'Base Color':(.62,.006,.002,1),'Roughness':.34,'Metallic':.065,'Coat Weight':.95,'Coat Roughness':.115,'Coat IOR':1.49}),(glass,{'Base Color':(.83,.919,.91,1),'Transmission Weight':.98,'Roughness':.048,'Metallic':0,'IOR':1.51})]:
 bs=m.node_tree.nodes.get('Principled BSDF')
 for k,v in settings.items():bs.inputs[k].default_value=v
for ob in list(review.objects):
 if ob.name.startswith('Silk'):ob.data.materials[0]=glass if '_23_' in ob.name else mat
for ob in original.objects:
 if not ob.name.startswith('Silk') and not review.objects.get('Silk'+ob.name) and not review.objects.get(ob.name):
  review.collection.objects.link(ob)
review.camera=original.camera;review.world=original.world
review.render.engine='CYCLES';review.cycles.samples=32
review.render.resolution_x=1600;review.render.resolution_y=900
for area in bpy.context.screen.areas:
 if area.type=='VIEW_3D':
  space=area.spaces.active;space.overlay.show_overlays=False;space.shading.color_type='MATERIAL'
  region=space.region_3d;region.view_distance=5.5;region.view_location=Vector((0,0,.58))
  region.view_rotation=Vector((-5,6,-1.65)).to_track_quat('-Z','Y')
print('Workshop',len(review.objects),len(ground.objects))
