"""Build three small, rooted roadside perennials. Run with Blender 4.5 -b -P meadow.py."""
import bpy, math, random
from mathutils import Vector
from pathlib import Path
root = Path(__file__).resolve().parent
rng = random.Random(379)
R = rng.uniform
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.name = "Lario | Autumn verge"
up = Vector((0, 0, 1))
for species, name in enumerate(('Meadow', 'Oats', 'Sorrel')):
    points, faces, colours = [], [], []
    def vertex(q, tone):
        points.append(q)
        colours.append((tone, .92*tone, .73*tone, 1))
        return len(points)-1
    def ribbon(path, right, widths, tone):
        for i,(p,w) in enumerate(zip(path,widths)):
            shade = tone * (.13+.87*i/(len(widths)-1))
            j = vertex(p-right*w,shade*.87)
            if w:
                vertex(p+right*w,shade)
                if i: faces.append((j-2,j-1,j+1,j))
            else:
                faces.append((j-2,j-1,j))
    for j in range([46,26,21][species]):
        a=R(0,math.tau)
        d=Vector((math.cos(a),math.sin(a),0))
        r=up.cross(d)
        rootp=d*math.sqrt(rng.random())*.26-up*.07
        height=[.40,.43,.265][species]*R(.55,1.26)
        curl=R(.31,1.08) if species!=2 else R(.24,.86)
        steps=(0,.41,.77,1)
        path=[rootp+up*height*(t-.27*curl*t*t)+d*(.042*t+height*curl*t*t)+r*(.036*math.sin(t*3.1)) for t in steps]
        w=R(.005,.010) if species!=2 else R(.014,.026)
        ribbon(path,r,(w*.65,w, w*(.97 if species==2 else .67),0),R(.63,1))
    if species==1:
        # Attach every seed cluster to a continuous stem. The old flat
        # triangular heads read as detached cones at the lake horizon.
        for j in range(8):
            a=R(0,math.tau)
            d=Vector((math.cos(a),math.sin(a),0));r=up.cross(d)
            base=d*R(.025,.23)-up*.074
            h=R(.42,.69); slope=d*R(.065,.21)
            def tip(t): return base+up*t*h+slope*t*t
            spine=[tip(t) for t in (0,.52,.82,1.03)]
            ribbon(spine,r,(.004,.0036,.0028,.0019),.89)
            ribbon(spine,d,(.004,.0036,.0028,.0019),.79)
            for k in range(8):
                t=.805+.027*k
                p=tip(t)
                direction=(r*(1 if k%2 else -1)*R(.013,.025)+d*R(-.01,.01))
                q=tip(t+.052)+direction
                width=d if k%3 else r
                j0=vertex(p,.60)
                middle=p.lerp(q,.41)
                vertex(middle-width*.0058,.9)
                vertex(q+up*.011,.98)
                vertex(middle+width*.0058,.91)
                faces.append((j0,j0+1,j0+2,j0+3))
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(points,[],faces);mesh.update()
    for face in mesh.polygons:face.use_smooth=True
    tint=mesh.color_attributes.new(name='Tint',type='BYTE_COLOR',domain='POINT')
    mesh.color_attributes.active_color=tint;mesh.color_attributes.default_color_name=tint.name
    tint.data.foreach_set('color',[v for rgba in colours for v in rgba])
    obj=bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(obj)
    obj.location.x=species*1.3
    print(name,len(mesh.vertices),len(mesh.polygons))
bpy.ops.export_scene.gltf(filepath=str(root.parent/'public/assets/Meadow.glb'),use_active_scene=True,
                          export_vertex_color='ACTIVE',export_materials='NONE',export_format='GLB')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(root/'Meadow.blend'),compress=True)
