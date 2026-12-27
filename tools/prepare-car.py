"""Bake a user-selected Sketchfab car in game coordinates."""
import bpy
import math
import sys
from mathutils import Matrix, Vector

src, output, length, heading = sys.argv[-4:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
meshes = [m for m in bpy.context.scene.objects if m.type == 'MESH' and m.data.polygons]
if not meshes or any(m.data.shape_keys or m.find_armature() for m in meshes):
    raise ValueError("Expected an unrigged car")
rotation = Matrix.Rotation(math.radians(int(heading)), 4, "Z")
for m in meshes:
    m.data = m.data.copy()
    m.data.transform(rotation @ m.matrix_world)
    m.parent = None
    m.matrix_world = Matrix.Identity(4)
    m.animation_data_clear()
points = [v.co for m in meshes for v in m.data.vertices]
lo, hi = [Vector([op(axis) for axis in zip(*points)]) for op in (min,max)]
scale = float(length)/(hi.y-lo.y)
if not 1.4 < scale*(hi.x-lo.x) < 2.6 or not .75 < scale*(hi.z-lo.z) < 2.4:
    raise ValueError("Check heading, units or extraneous geometry")
center = Vector(((lo.x+hi.x)/2,(lo.y+hi.y)/2,lo.z))
ratio = min(1, 115000 / sum(len(m.data.polygons) for m in meshes))
bpy.ops.object.select_all(action='DESELECT')
for m in meshes:
    m.data.transform(Matrix.Scale(scale,4) @ Matrix.Translation(-center))
    m.name = 'body'
    m.select_set(True)
    if ratio < 1 and len(m.data.polygons)>400:
        m.modifiers.new('Race resolution','DECIMATE').ratio = ratio
for img in bpy.data.images:
    if max(img.size)>1024:
        img.scale(*(max(1,round(v*1024/max(img.size))) for v in img.size))
bpy.ops.export_scene.gltf(filepath=output, export_apply=True, use_selection=True, export_animations=False)
