# Run in the AURORA workshop file. The web loader checks the source indices.
import bpy, math
from mathutils import Vector
source=bpy.context.scene
view=bpy.context.window
review=bpy.data.scenes.new('AURORA | Coachwork')
view.scene=review
targets=[ob for ob in source.objects if '_21_' in ob.name or '_23_' in ob.name]
print('Source panels',len(targets))
for ob in targets:
 glass='_23_' in ob.name
 m=ob.data
 p=[v.co.copy() for v in m.vertices]
 n=[Vector((0,0,0)) for pt in p]
 for loop,norm in zip(m.loops,m.corner_normals):n[loop.vertex_index]+=norm.vector
 n=[a.normalized() for a in n]
 faces=[tuple(f.vertices) for f in m.polygons]
 adj=[set() for x in p]
 counts={}
 def key(a,b):return (min(a,b),max(a,b))
 def locus(a):return tuple(round(d,5) for d in p[a])
 for a,b,c in faces:
  for i,j in [(a,b),(b,c),(c,a)]:
   adj[i].add(j);adj[j].add(i)
   t=key(locus(i),locus(j));counts[t]=counts.get(t,0)+1
 # Dampen local oscillation using pairs on opposite sides of a vertex.
 smooth=[]
 for i,hood in enumerate(adj):
  neighborhood=[]
  for j in hood:
   d=p[j]-p[i];r=d.length
   if .001<r<.23 and n[i].dot(n[j])>.968 and abs(d.dot(n[i]))<.16*r:
    neighborhood.append((j,d.normalized(),r))
  fit=Vector((0,0,0));w=0
  for j,d,r in neighborhood:
   for k,e,s in neighborhood:
    if j>=k or d.dot(e)>-.8:continue
    wt=(-d.dot(e)-.8)**2
    fit+=(n[j]*s+n[k]*r)*(wt/(r+s));w+=wt
  delta=fit.normalized()-n[i] if w else Vector((0,0,0))
  smooth.append((n[i]+delta*min(.48,.018/max(delta.length,.0001))).normalized())
 n=smooth
 parents=[(i,i,0) for i in range(len(p))]
 edges={};tri=[];moved=0
 def mid(i,j):
  k=key(i,j)
  if k in edges:return edges[k]
  idx=len(p);edges[k]=idx
  d=p[j]-p[i];r=d.length
  pt=(p[i]+p[j])*.5
  nm=(n[i]+n[j]).normalized()
  if r>.001 and n[i].dot(n[j])>.69 and max(abs(n[i].dot(d)),abs(n[j].dot(d)))<.38*r:
   # Only displace intact edges. Preserve crease junctions and shared trim.
   if counts[key(locus(i),locus(j))]==2 and len(adj[i])>=4 and len(adj[j])>=4:
    lift=(n[j]*n[j].dot(d)-n[i]*n[i].dot(d))*.125
    pt+=lift*min(1.,min(.042*r,.004)/max(lift.length,.00001))
   # Quadratic PN edge normal, corrected for uneven triangle spacing.
   v=d.normalized()
   correction=-2*v.dot(nm)
   nm=(nm+v*max(-.024,min(.024,correction))*.36).normalized()
  p.append(pt);n.append(nm);parents.append((i,j,0))
  return idx
 for a,b,c in faces:
  x,y,z=mid(a,b),mid(b,c),mid(c,a)
  tri.extend([(a,x,z),(x,b,y),(z,y,c),(x,y,z)])
 mesh=bpy.data.meshes.new('Surface '+ob.name)
 mesh.from_pydata(p,[],tri);mesh.update()
 for face in mesh.polygons:face.use_smooth=True
 mesh.normals_split_custom_set_from_vertices(n)
 attr=mesh.attributes.new('_PAIR','FLOAT_VECTOR','POINT')
 attr.data.foreach_set('vector',[float(v) for pair in parents for v in pair])
 obj=bpy.data.objects.new('Silk'+ob.name,mesh);review.collection.objects.link(obj)
 obj.select_set(True)
 print(obj.name,len(p),len(tri))
out=bpy.path.abspath('//../public/assets/Silk.glb')
bpy.ops.export_scene.gltf(filepath=out,use_active_scene=True,use_selection=True,export_attributes=True,export_format='GLB',export_materials='NONE',export_yup=True)
for ob in review.objects:
 ob.data.materials.append(source.objects[ob.name[4:]].active_material)
print('Surface export complete',out)

