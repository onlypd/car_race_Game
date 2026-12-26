"""Rebuild rounded body panels from a directory of base GLBs supplied after --."""
from pathlib import Path
import bpy as b,sys,bmesh
source=Path(sys.argv[-1])
for file in sorted(source.glob('car[0-9]*.glb')):
 b.ops.wm.read_factory_settings(use_empty=True)
 b.ops.import_scene.gltf(filepath=str(file))
 for a in list(b.context.scene.objects):
  if a.type!='MESH' or 'wheel' in a.name.lower(): continue
  bm=bmesh.new();bm.from_mesh(a.data)
  bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.00002)
  bm.to_mesh(a.data);bm.free()
  mod=a.modifiers.new('Paint highlight','BEVEL')
  mod.width=.019/max(.001,max(abs(x) for x in a.matrix_world.to_scale()))
  mod.segments=3;mod.limit_method='ANGLE';mod.angle_limit=.38;mod.harden_normals=True
  a.modifiers.new('Panel normals','WEIGHTED_NORMAL')
 b.ops.export_scene.gltf(filepath=str(Path(__file__).resolve().parents[1]/'public'/file.name),export_apply=True,export_yup=True)
