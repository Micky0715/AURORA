"""Build the intermediate LOD from the bundled full-resolution source GLBs.
Run with Blender 4.5, --background --factory-startup --python grove_lod.py.
No Blender preferences, source files or existing scenes are modified.
"""
from pathlib import Path
import bpy

assets = Path(__file__).resolve().parents[1] / "public" / "assets"
targets = {"Abies": .245, "Fagus": .239, "Populus": .239, "Bough": .237}
sc = bpy.data.scenes.new("AURORA | Intermediate tree LOD")
bpy.context.window.scene = sc
for tree in ("Grove", "Bosco"):
    bpy.ops.import_scene.gltf(filepath=str(assets / (tree + ".glb")), merge_vertices=True)
bpy.ops.object.select_all(action="DESELECT")
for name, ratio in targets.items():
    obj = sc.objects[name]
    obj.name = obj.data.name = name + "Mid"
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    faces = len(obj.data.polygons)
    reduce = obj.modifiers.new("Retain silhouette", "DECIMATE")
    reduce.ratio = ratio
    reduce.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier=reduce.name)
    # Collapse on small closed boughs can leave coincident fan faces.
    # Remove degeneracies on the derived model and validate a second time.
    obj.data.validate(clean_customdata=True)
    obj.data.update()
    assert not obj.data.validate(clean_customdata=True), name
    print("LOD", name, faces, len(obj.data.polygons))
    if name == "Bough":
        assert obj.data.uv_layers
    else:
        assert obj.data.color_attributes
bpy.ops.export_scene.gltf(filepath=str(assets / "Arboretum.glb"), use_active_scene=True,
    use_selection=True, export_vertex_color="ACTIVE", export_materials="NONE", export_format="GLB")
