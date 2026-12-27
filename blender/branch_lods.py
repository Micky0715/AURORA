"""Run in an empty Blender 4.5 background session. Source is the licensed
Grove asset, retaining its UVs, axes, and material-free export format."""
from pathlib import Path
import bpy

def branch_lods(assets):
    sc=bpy.data.scenes.new('AURORA 3 | Branch profiles')
    bpy.context.window.scene=sc
    bpy.ops.import_scene.gltf(filepath=assets+'/Grove.glb',merge_vertices=True)
    source=next(o for o in sc.objects if o.name.startswith('Bough'))
    for ob in sc.objects:
        ob.select_set(False)
        ob.hide_set(True)
    decimate=next(i.identifier for i in bpy.types.Modifier.bl_rna.properties['type'].enum_items if 'DECIM' in i.identifier)
    for key,ratio in [('Verge',.684),('Slope',.165),('Mirror',.073)]:
        ob=source.copy()
        ob.data=source.data.copy()
        ob.name=ob.data.name='Stem'+key
        sc.collection.objects.link(ob)
        ob.hide_set(False)
        ob.select_set(True)
        bpy.context.view_layer.objects.active=ob
        mod=ob.modifiers.new('Preserve silhouette',decimate)
        mod.ratio=ratio
        mod.use_collapse_triangulate=True
        bpy.ops.object.modifier_apply(modifier=mod.name)
        geo=ob.data
        geo.validate(clean_customdata=True)
        geo.update()
        assert not geo.validate() and geo.uv_layers
        # Keep the same local coordinates on all tiers. Height is defined
        # by the original canopy, so a lost terminal twig cannot shrink it.
        print(key,len(geo.polygons),min(v.co.z for v in geo.vertices),max(v.co.z for v in geo.vertices))
    prop=bpy.ops.export_scene.gltf.get_rna_type().properties['export_materials']
    omit=next(i.identifier for i in prop.enum_items if i.identifier.endswith('NONE'))
    bpy.ops.export_scene.gltf(filepath=assets+'/Branch.glb',use_selection=True,use_active_scene=True,
                             export_materials=omit,export_animations=False)

if __name__=='__main__':
    branch_lods(str(Path(__file__).resolve().parents[1]/'public'/'assets'))
