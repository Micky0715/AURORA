import bpy,sys,math
from pathlib import Path
from mathutils import Vector
base=Path(__file__).resolve().parent
args=sys.argv[sys.argv.index('--')+1:]
small='draft' in args
out=base.parent/('renders' if small else 'public/renders')
out.mkdir(exist_ok=True)
s=bpy.context.scene
s.render.engine='CYCLES';s.render.image_settings.file_format='PNG'
s.render.resolution_x=800 if small else 2560
s.render.resolution_y=450 if small else 1440
s.render.resolution_percentage=100
s.cycles.samples=5 if small else 96
s.cycles.use_denoising=True
s.cycles.use_adaptive_sampling=True;s.cycles.adaptive_threshold=.018
s.cycles.max_bounces=6;s.cycles.transparent_max_bounces=12;s.cycles.sample_clamp_indirect=3
s.view_settings.view_transform='AgX'
s.view_settings.look='AgX - Medium High Contrast'
s.view_settings.exposure=-.9
s.view_settings.view_transform='Khronos PBR Neutral'
s.view_settings.look='None'
floor=bpy.data.objects['Dark plinth']
floor.scale*=60
surface=floor.active_material.node_tree.nodes.get('Principled BSDF')
surface.inputs['Specular IOR Level'].default_value=.085
surface.inputs['Roughness'].default_value=.46
surface.inputs['Metallic'].default_value=.045
surface.inputs['Base Color'].default_value=(.004,.005,.008,1)
for ob in s.objects:
 if ob.type=='LIGHT':ob.data.energy*=.6
pref=bpy.context.preferences.addons['cycles'].preferences
try:
 pref.compute_device_type='OPTIX';pref.refresh_devices()
 for device in pref.devices:device.use=device.type=='OPTIX'
 if any(d.use for d in pref.devices):s.cycles.device='GPU'
except Exception as e:print(e)
print('BACKEND',s.cycles.device)
def point(ob,xyz,target):
 ob.location=xyz;ob.rotation_euler=(Vector(target)-ob.location).to_track_quat('-Z','Y').to_euler()
def light(name,p,target,w,h,power,c):
 l=bpy.data.lights.new(name,'AREA');l.shape='RECTANGLE';l.size=w;l.size_y=h;l.energy=power;l.color=c
 ob=bpy.data.objects.new(name,l);s.collection.objects.link(ob);point(ob,p,target)
 return l
light('Blade',(-2.3,4,2),(0,0,.55),6,.32,800,(.53,.68,1))
light('Ribbon',(4,2,1.2),(0,0,.41),3,.16,220,(.75,.84,1))
light('Front',(-3,-3,2.5),(0,0,.6),3,.48,360,(1,.88,.74))
s.world.color=(.013,.019,.032)
light('Lower edge',(3.7,-3,.64),(0,-1,.45),3,.12,62,(.7,.86,1))
# A thin side window must transmit the interior without solid-glass refraction.
glass=bpy.data.materials['Tinted glass']
shader=glass.node_tree.nodes.get('Principled BSDF')
shader.inputs['IOR'].default_value=1.14
shader.inputs['Base Color'].default_value=(.55,.68,.78,1)
shader.inputs['Metallic'].default_value=.03
shader.inputs['Roughness'].default_value=.048
shader.inputs['Alpha'].default_value=.47
for obj in bpy.data.objects:
 if obj.type=='MESH' and obj.name.startswith(('seat_','brakes_')):
  name='Nero' if obj.name.startswith('seat_') else 'Giallo'
  m=bpy.data.materials.get(name)
  if not m:
   m=bpy.data.materials.new(name);m.use_nodes=True
   bs=m.node_tree.nodes.get('Principled BSDF')
   bs.inputs['Base Color'].default_value=(.036,.039,.047,1) if name=='Nero' else (1,.43,.002,1)
   bs.inputs['Roughness'].default_value=.62 if name=='Nero' else .29
   bs.inputs['Metallic'].default_value=.05 if name=='Nero' else .33
  obj.data.materials[0]=m
for m in bpy.data.materials:
 if not m.use_nodes:continue
 bs=m.node_tree.nodes.get('Principled BSDF')
 if not bs:continue
 if m.name in ['Rosso | studio','Forged','Ceramic','Nero','Satin floor']:
  nodes=m.node_tree.nodes;links=m.node_tree.links
  tex=nodes.new('ShaderNodeTexNoise');tex.inputs['Scale'].default_value=480 if m.name!='Satin floor' else 230
  tex.inputs['Detail'].default_value=2
  bump=nodes.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.13
  bump.inputs['Distance'].default_value=.00009 if m.name=='Rosso | studio' else .00035
  links.new(nodes.new('ShaderNodeTexCoord').outputs['Object'],tex.inputs['Vector'])
  links.new(tex.outputs['Fac'],bump.inputs['Height']);links.new(bump.outputs[0],bs.inputs['Normal'])
camera=s.camera;camera.data.clip_start=.008
views={'Studio':((6.3,-6.35,2.25),(0,0,.57),54),'Forged':((2.23,-1.63,.65),(.935,-1.16,.37),54),'Cockpit':((.11,.33,.982),(.245,-.49,.71),19)}
for name,(origin,target,lens) in views.items():
 if len(args)>1 and name not in args:continue
 point(camera,origin,target);camera.data.lens=lens
 if name=='Cockpit':
  s.view_settings.exposure=.1
  light('Instruments',(.27,.178,.86),(.33,-.36,.68),.29,.19,5.3,(.74,.86,1))
  light('Cabin',(-.21,.05,1.059),(.34,-.5,.6),.48,.12,4,(1,.95,.88))
  light('Footwell',(.45,.27,.56),(.33,-.44,.6),.34,.17,3.2,(.66,.82,1))
 s.render.filepath=str(out/(name+('-draft' if small else '')+'.png'))
 bpy.ops.render.render(write_still=True)
