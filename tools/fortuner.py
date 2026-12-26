"""David_Holiday's Fortuner Legender (CC BY 4.0), see public/CREDITS.txt.
blender -b --disable-autoexec -P tools/fortuner.py -- /path/to/2020_toyota_fortuner_legender.glb
"""
import bpy as b
import bmesh
import sys
from pathlib import Path
from mathutils import Vector, Matrix

out = Path(__file__).resolve().parents[1] / "public/fortuner.glb"
b.ops.wm.read_factory_settings(use_empty=True)
b.ops.import_scene.gltf(filepath=str(Path(sys.argv[-1]).resolve()))
ops=b.ops.object
ops.select_all(action='DESELECT')
body=[]
wheels=[]
scale=4.795/185.569
center=Vector((41.234,92.785,0))
for obj in list(b.context.scene.objects):
    if obj.type!='MESH' or not obj.data.polygons: continue
    mat=obj.material_slots[0].material
    name=mat.name.split('Legender_')[-1]
    if name=='material': continue
    obj.data.transform(Matrix.Scale(scale,4) @ Matrix.Translation(-center) @ obj.matrix_world)
    obj.parent=None
    obj.matrix_world=Matrix.Identity(4)
    if name in ('Wheel_front_L_max5SG','lambert9SG','group43_polySurface1379SG'):
        wheels.append(obj)
    else:
        body.append(obj)
    shader=mat.node_tree.nodes.get("Principled BSDF")
    if name=='parts16SG':mat.name='paint'
    if name=='polySurface3216SG':mat.name='TailLights'
    if shader:
        shader.inputs['Roughness'].default_value=.27 if name!='lambert9SG' else .73
        if name in ('gage_panel_light_front_reflectorS','Wheel_front_L_max5SG','group43_polySurface1379SG'):
            shader.inputs['Metallic'].default_value=.76
    if len(obj.data.polygons)>900:
        m=obj.modifiers.new('Road LOD','DECIMATE')
        m.ratio=.28 if obj in wheels else .19
        m.use_collapse_triangulate=True
def join(group):
    ops.select_all(action='DESELECT')
    for o in group:o.select_set(True)
    b.context.view_layer.objects.active=group[0]
    ops.convert(target='MESH')
    ops.join()
    return b.context.view_layer.objects.active
car=join(body)
car.name='body'
axles=join(wheels)
ops.select_all(action='DESELECT')
car.select_set(True)
for x in [-1,1]:
    for y in [-1,1]:
        bm=bmesh.new()
        bm.from_mesh(axles.data)
        bmesh.ops.delete(bm,geom=[v for v in bm.verts if v.co.x*x<0 or v.co.y*y<0],context='VERTS')
        pivot=Vector([(min(c)+max(c))/2 for c in zip(*(v.co for v in bm.verts))])
        for v in bm.verts:v.co-=pivot
        wheel=b.data.objects.new('wheel',b.data.meshes.new('wheel'))
        b.context.collection.objects.link(wheel)
        wheel.location=pivot
        for mat in axles.data.materials:wheel.data.materials.append(mat)
        bm.to_mesh(wheel.data)
        bm.free()
        wheel.select_set(True)
b.ops.export_scene.gltf(filepath=str(out),use_selection=True,export_cameras=False,export_animations=False,
    export_copyright="2020 Toyota Fortuner Legender by David_Holiday, adapted for Apex Riot, CC BY 4.0")
