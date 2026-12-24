"""Build a linear HDR lighting probe only. No car, backplate or camera image."""
from pathlib import Path
import bpy, math
from mathutils import Vector
import numpy as np
base=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene
s.render.engine='CYCLES';s.cycles.samples=12;s.cycles.max_bounces=1
s.cycles.use_denoising=False
s.render.resolution_x=2048;s.render.resolution_y=1024;s.render.resolution_percentage=100
s.render.image_settings.file_format='OPEN_EXR';s.render.image_settings.color_depth='16'
s.render.image_settings.color_mode='RGB';s.render.image_settings.exr_codec='ZIP'
s.world=bpy.data.worlds.new('Night studio');s.world.color=(.012,.016,.026)
bpy.ops.object.camera_add(location=(0,0,.62),rotation=(math.pi/2,0,-math.pi/2))
cam=bpy.context.object;s.camera=cam;cam.data.type='PANO';cam.data.panorama_type='EQUIRECTANGULAR'
pref=bpy.context.preferences.addons['cycles'].preferences
try:
 pref.compute_device_type='OPTIX';pref.refresh_devices()
 for dev in pref.devices:dev.use=dev.type=='OPTIX'
 if any(dev.use for dev in pref.devices):s.cycles.device='GPU'
except Exception:pass
def panel(name,p,w,h,level,tint=(1,1,1),aim=(0,0,.62),roll=0):
 bpy.ops.mesh.primitive_plane_add(size=1,location=p)
 ob=bpy.context.object;ob.name=name;ob.scale=(w,h,1)
 ob.rotation_euler=(Vector(aim)-Vector(p)).to_track_quat('Z','Y').to_euler()
 ob.rotation_euler.rotate_axis('Z',roll)
 m=bpy.data.materials.new(name);m.use_nodes=True
 nodes=m.node_tree.nodes;links=m.node_tree.links;nodes.clear()
 def node(kind):return nodes.new('ShaderNode'+kind)
 uv=node('TexCoord');sep=node('SeparateXYZ');links.new(uv.outputs['UV'],sep.inputs[0])
 ramp=node('ValToRGB');links.new(sep.outputs['Y'],ramp.inputs[0])
 r=ramp.color_ramp;r.interpolation='EASE'
 r.elements[0].color=(.05,.05,.05,1);r.elements[1].color=(.025,.025,.025,1)
 for t,intensity in [(.065,.7),(.28,1.),(.77,.88),(.96,.42)]:
  r.elements.new(t).color=(*(v*intensity for v in tint),1)
 em=node('Emission');em.inputs['Strength'].default_value=level
 links.new(ramp.outputs[0],em.inputs['Color']);links.new(em.outputs[0],node('OutputMaterial').inputs[0])
 ob.data.materials.append(m)
warm=(1,.92,.84);cool=(.65,.81,1)
panel('Ceiling silk',(0,0,6.3),7,10,1.8,(.9,.94,1))
panel('Strip 0',(3,-1,4),6,.55,22,warm)
panel('Strip 1',(-3,1,3),5,.7,26,cool)
panel('Strip 2',(0,-5,2),4,.60,15,warm)
panel('Strip 3',(0,1,5),4,2,6.5)
panel('Rear blade',(-2.3,4,2),6,.32,41,cool,(0,0,.55))
panel('Beltline',(4,2,1.2),3,.16,43,cool,(0,0,.41))
panel('Nose',(-3,-3,2.5),3,.48,32,warm)
panel('Lower edge',(3.7,-3,.64),3,.12,19,(.8,.9,1),(0,-1,.45))
panel('Rim strip',(-5,-1,.82),6,.14,14,cool)
panel('Horizon',(0,6,.98),7,.42,6.4,cool)
for side in [-1,1]:
 panel('Curtain',(side*6,0,1.35),11,3.2,.31,cool)
 panel('Negative fill',(side*4.8,0,1.77),6.9,.68,.009)
 panel('Upright',(side*4,3.2,1.52),.32,2.84,5.8,warm)
panel('Floor',(0,0,-.12),40,40,.078,(.63,.71,.88))
s.render.filepath=str(base.parent/'public/assets/Noir.exr')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(base/'Noir.blend'),compress=True)
bpy.ops.render.render(write_still=True)
image=bpy.data.images.load(s.render.filepath)
pixels=np.empty(len(image.pixels),dtype=np.float32);image.pixels.foreach_get(pixels)
v=pixels.reshape(-1,4)[:,:3];print('HDR',s.cycles.device,v.mean(axis=0),v.max())
