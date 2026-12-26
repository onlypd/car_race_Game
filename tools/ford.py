"""Ford Police Interceptor Utility. Pass uploaded lights GLB after --."""
import bpy as b
import bmesh
import sys
from pathlib import Path
from mathutils import Vector, Matrix

out = Path(__file__).resolve().parents[1] / "public/ford.glb"
b.ops.wm.read_factory_settings(use_empty=True)
b.ops.import_scene.gltf(filepath=str(Path(sys.argv[-1]).resolve()))
ops=b.ops.object
ops.select_all(action='DESELECT')
body=[]
wheels=[]
align=Matrix.Scale(1.126,4) @ Matrix.Translation(Vector((0,-.09,.003)))
for obj in list(b.context.scene.objects):
    if obj.name.startswith('glow') or obj.type!='MESH' or not obj.data.polygons: continue
    if obj.data.users>1: obj.data=obj.data.copy()
    obj.data.transform(align @ obj.matrix_world)
    obj.parent=None
    obj.matrix_world=Matrix.Identity(4)
    (wheels if obj.name.startswith(('Mesh_132','Mesh_133','Mesh_134')) else body).append(obj)
    if len(obj.data.polygons)>400:
        m=obj.modifiers.new('Road LOD','DECIMATE')
        m.ratio=.42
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
b.ops.export_scene.gltf(filepath=str(out),use_selection=True,export_cameras=False,export_animations=False)
