"""BHP3D Suzuki Ciaz, CC BY 4.0. Pass the original GLB after --."""
import bpy as b
import bmesh
import sys
from pathlib import Path
from mathutils import Vector, Matrix

out = Path(__file__).resolve().parents[1] / "public/ciaz.glb"
b.ops.wm.read_factory_settings(use_empty=True)
b.ops.import_scene.gltf(filepath=str(Path(sys.argv[-1]).resolve()))
ops=b.ops.object
ops.select_all(action='DESELECT')
body=[]
wheels=[]
from math import pi
for img in b.data.images:
    if max(img.size)>512:
        img.scale(*(round(i*512/max(img.size)) for i in img.size))
for mat in b.data.materials:
    mat.name={'primary':'paint','right_rear_light':'TailLights','right_front_light':'Headlights'}.get(mat.name,mat.name)
align=Matrix.Rotation(pi,4,'Z') @ Matrix.Translation(Vector((0,.0285,.0035)))
for obj in list(b.context.scene.objects):
    if obj.type!='MESH' or not obj.data.polygons: continue
    if obj.data.users>1: obj.data=obj.data.copy()
    obj.data.transform(align @ obj.matrix_world)
    obj.parent=None
    obj.matrix_world=Matrix.Identity(4)
    (wheels if obj.name.startswith('wheel_rf') else body).append(obj)
    if len(obj.data.polygons)>400:
        m=obj.modifiers.new('Road LOD','DECIMATE')
        m.ratio=.23 if obj.name.startswith('chassis_primary') else .105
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
    export_copyright="2021 Suzuki Ciaz by BHP3D, adapted for Apex Riot, CC BY 4.0")
