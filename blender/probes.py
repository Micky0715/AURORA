"""Bake two view-independent specular probes from the Noir studio, without the car."""
import bpy
from pathlib import Path
base=Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(base/'Noir.blend'))
s=bpy.context.scene
s.render.resolution_x=1024
s.render.resolution_y=512
s.cycles.samples=8
# Broad gradient scrims along the flanks, plus a low return from the pale floor.
from mathutils import Vector
for side in [-1,1]:
 for z,w,h,gain in [(1.85,7,.96,7.5),(.25,5,.38,2.6)]:
  card=bpy.data.objects['Strip 0'].copy()
  s.collection.objects.link(card)
  card.location=(side*3.4,0,z)
  card.rotation_euler=(Vector((0,0,.6))-card.location).to_track_quat('Z','Y').to_euler()
  card.scale=(w,h,1)
  card.data=card.data.copy()
  card.data.materials[0]=card.data.materials[0].copy()
  next(n for n in card.data.materials[0].node_tree.nodes if n.type=='EMISSION').inputs['Strength'].default_value=gain
for name,y in [('Nose',-1.52),('Tail',1.52)]:
 s.camera.location=(0,y,.78)
 s.render.filepath=str(base.parent/'public/assets'/('Probe'+name+'.exr'))
 bpy.ops.render.render(write_still=True)
