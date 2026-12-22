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
for i,id in enumerate('1mkmFkAz5v unqqkULtRU Cz6yDaUcM9 BwwnUrWGmV xsMtZhBkxL qn4grQgHm8 OyqKvX9xNh Gzj704DXdr'.split()):
 init('/tmp/'+id+'.glb')
 obs=list(b.context.scene.objects)
 body=next(o for o in obs if 'wheel' not in o.name.lower())
 def bounds(obs):
  pts=[v.co for o in obs for v in o.data.vertices]
  return [Vector([fn(v[k] for v in pts) for k in range(3)]) for fn in [min,max]]
 lo,hi=bounds(obs)
 front=next(o for o in obs if 'front' in o.name.lower())
 sign=-1 if sum(v.co.y for v in front.data.vertices)>0 else 1
 print('CAR',i,lo,hi,sign)
 scale=2.02/(hi.x-lo.x)
 for o in obs:
  for v in o.data.vertices:
   v.co-=(Vector(((lo.x+hi.x)/2,(lo.y+hi.y)/2,lo.z)))
   v.co*=scale;v.co.x*=sign;v.co.y*=sign
  if o==body:
   if i==3:
    bm=bmesh.new();bm.from_mesh(o.data)
    bmesh.ops.delete(bm,geom=[v for v in bm.verts if v.co.z>(hi.z-lo.z)*scale-.14],context='VERTS')
    bm.to_mesh(o.data)
   continue
  if 'back' in o.name.lower():
   other=o.copy();other.data=o.data.copy();b.context.collection.objects.link(other)
   for ob,s in [(o,1),(other,-1)]:
    bm=bmesh.new();bm.from_mesh(ob.data)
    bmesh.ops.delete(bm,geom=[v for v in bm.verts if v.co.x*s<0],context='VERTS');bm.to_mesh(ob.data)
 O.select_all(action='SELECT');O.origin_set(type='ORIGIN_GEOMETRY',center='BOUNDS')
 for o in list(b.context.scene.objects):
  if o!=body:
   o.name='wheel';o.scale.x=1.36;o.location.x*=1.06
  else:o.name='body'
 for m in b.data.materials:
  if m.name in ['White','Orange','Blue','LightBlue','DarkOrange']:m.name='paint'
 # Aerofoil and rear diffuser
 def bar(pos,size):
  b.ops.mesh.primitive_cube_add(size=1,location=pos);o=b.context.object;o.dimensions=size
  O.transform_apply(location=False,rotation=False,scale=True)
  o.data.materials.append(b.data.materials['Black']);mod=o.modifiers.new('edge','BEVEL');mod.width=.015;mod.segments=2;O.modifier_apply(modifier=mod.name)
 if i in [0,1,2,6]:
  rear=(hi.y-lo.y)*scale/2
  top=[1.13,1.45,1.16,0,0,0,1.1][i]
  for x in [-.61,.61]:bar((x,rear-.26,top-.16),(.045,.135,.32))
  bar((0,rear-.24,top),(1.96,.22,.055))
  for x in [-.98,.98]:bar((x,rear-.24,top),(.035,.3,.14))
 save('car'+str(i))
