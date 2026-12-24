"""Render original branch/leaf impostors for instanced trackside trees."""
import bpy,random,math
from mathutils import Vector as V
from pathlib import Path
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene
s.render.engine='CYCLES';s.cycles.samples=5;s.cycles.max_bounces=1
s.cycles.use_denoising=False
s.render.film_transparent=True;s.render.resolution_x=s.render.resolution_y=768
s.render.resolution_percentage=100;s.render.image_settings.color_mode='RGBA'
s.world=bpy.data.worlds.new('Ambient');s.world.color=(.65,.77,.92)
s.view_settings.view_transform='Standard'
bpy.ops.object.camera_add(location=(0,-20,5.85),rotation=(math.pi/2,0,0))
s.camera=bpy.context.object;s.camera.data.type='ORTHO';s.camera.data.ortho_scale=12
bpy.ops.object.light_add(type='SUN',rotation=(.48,-.76,0));bpy.context.object.data.energy=3.7
mats=[]
for col in [(.091,.06,.043),(.07,.125,.035),(.112,.177,.036),(.138,.201,.063),(.052,.113,.049)]:
 m=bpy.data.materials.new('Woodland');m.diffuse_color=(*col,1);mats.append(m)
for species in range(3):
 rng=random.Random(21+species);R=rng.uniform
 vs=[];fs=[];ids=[]
 def poly(points,k):
  fs.append(tuple(range(len(vs),len(vs)+len(points))));vs.extend(points);ids.append(k)
 def stem(p,q,w,depth):
  d=(q-p).normalized();a=d.orthogonal().normalized()*w;b=d.cross(a)
  ring=[a,b,-a,-b,a]
  for i,j in zip(ring,ring[1:]):poly([p+i,p+j,q+j*.56,q+i*.56],0)
  if depth:
   for j in range(4):
    u=(d*.63+V((R(-1,1),R(-1,1),R(-.38,.87)))).normalized()
    start=p.lerp(q,R(.45,1.))
    stem(start,start+u*(q-p).length*R(.45,.73),w*.49,depth-1)
  else:
   shade=rng.choice([1,1,2,3,4] if species!=1 else [1,4,4,4,2])
   for _ in range(45):
    pt=q+V((R(-.41,.41),R(-.36,.36),R(-.38,.38)))
    a=V((R(-.115,.115),R(-.09,.09),R(-.135,.135)))
    b=V((R(-.084,.084),R(-.065,.065),R(-.082,.082)))
    poly([pt-a,pt-b,pt+a,pt+b],shade)
 height=[8.6,9.9,8.85][species]
 stem(V((0,0,0)),V((0,0,height)),.185,0)
 for i in range(32):
  a=i*2.4;f=i/32
  z=height*(.22+.75*f);w=[2.2,2.65*(1-f)+.28,1.32][species]*R(.64,1)
  stem(V((0,0,z)),V((w*math.cos(a),w*math.sin(a),z+R(.46,1.33)*(1-f*.61))),.086,3)
 mesh=bpy.data.meshes.new('Tree');mesh.from_pydata(vs,[],fs);mesh.update()
 ob=bpy.data.objects.new('Tree',mesh);s.collection.objects.link(ob)
 for m in mats:mesh.materials.append(m)
 mesh.polygons.foreach_set('material_index',ids)
 s.render.filepath=str(Path(__file__).resolve().parent.parent/'public/assets'/('Forest%d.png'%species))
 bpy.ops.render.render(write_still=True)
 bpy.data.objects.remove(ob,do_unlink=True)
