import bpy as b,glob,bmesh
from mathutils import Vector
O=b.ops.object
def init(f):
 b.ops.wm.read_factory_settings(use_empty=True)
 b.ops.import_scene.gltf(filepath=f)
 for o in list(b.context.scene.objects):
  if o.type=='MESH':
   mat=o.matrix_world.copy();o.parent=None;o.matrix_world=mat
 for o in list(b.context.scene.objects):
  if o.type!='MESH':b.data.objects.remove(o,do_unlink=True)
 O.select_all(action='SELECT');O.transform_apply()
def save(n):
 b.ops.export_scene.gltf(filepath='/workspace/public/'+n+'.glb',export_cameras=False,export_animations=False)
for f in glob.glob('/tmp/models/*/*.glb'):
 if 'road-' not in f:
  init(f);save(f.split('/')[-1][:-4])
