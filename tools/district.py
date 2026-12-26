"""Blender street kit, in metres. Run blender -b -P tools/district.py."""
import bpy as b, random, math
from pathlib import Path
b.ops.wm.read_factory_settings(use_empty=True)
random.seed(17)
colors=['99523b','a28763','136478','37465b','adc0c2','16192b','f3c16c','1f80c3','e2dabe','c13532','527767']
materials=[]
for col in colors:
 m=b.data.materials.new(col)
 m.diffuse_color=[(int(col[i:i+2],16)/255)**2.2 for i in [0,2,4]]+[1]
 m.roughness=.46 if col=='adc0c2' else .84
 materials.append(m)
def box(i,x,y,z,w,d,h):
 b.ops.mesh.primitive_cube_add(size=1,location=(x,y,z))
 a=b.context.object
 a.dimensions=(w,d,h)
 a.data.materials.append(materials[i])
 return a
for j in range(4):
 x=j*4-6
 floors=[2,3,2,2][j]
 for k in range(floors):
  z=3*k
  wall=[0,1,2,10][(j+k)%4]
  box(wall,x,0,z+1.5,3.96,4,3)
  for h in [-1,1]:
   y=h*2.07
   box(5,x-.86,y,z+1.12,1.29,.14,2.22)
   for r in range(10):box(3,x-.86,y+h*.085,z+.12+r*.215,1.19,.065,.202)
   box(6 if k else 5,x+.83,y,z+1.59,1.36,.16,1.2)
   for r in range(6):box(3,x+.2+r*.25,y+h*.108,z+1.59,.038,.06,1.23)
   box(8,x+.84,y+h*.1,z+.97,1.52,.23,.083)
   box(4,x,y,z+2.9,4.02,1.5,.089).rotation_euler.x=-h*.16
   for r in range(20):box(3,x-1.92+r*.2,y,z+2.96,.048,1.55,.054).rotation_euler.x=-h*.16
   if k:
    box(3,x,y,z+.03,4,1.7,.12)
    for r in range(9):box(4,x-1.92+r*.48,y+h*.8,z+.49,.048,.048,.98)
    box(3,x,y+h*.8,z+1,4,.06,.06)
    for r in range(4):box(random.choice([7,8,9,10]),x-1.45+r*.85,y+h*.86,z+.72,.62,.057,random.uniform(.55,1.1))
   box(3,x+1.76,y+h*.16,z+1.5,.096,.096,3)
 z=floors*3
 box(7,x,0,z,4.12,4.72,.15)
 for i in range(6):
  b.ops.mesh.primitive_cylinder_add(vertices=48,radius=.74 if i else .68,depth=.06 if i else 1.35,location=(x,.36,z+.82 if not i else z+i*.27))
  b.context.object.data.materials.append(materials[5])
 b.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=16,location=(x+1.23,-1,z+.79))
 a=b.context.object;a.scale=(.57,.12,.57);a.rotation_euler.x=-.58;a.data.materials.append(materials[4])
 box(3,x+1.23,-1,z+.34,.056,.056,.79)
b.ops.object.select_all(action='SELECT')
b.ops.object.transform_apply(location=True,rotation=True,scale=True)
b.ops.object.join()
a=b.context.object
g=a.vertex_groups.new(name='facade'); g.add([v.index for v in a.data.vertices if abs(abs(v.co.y)-2)<0.001 and v.co.z<=9],1.0,'REPLACE')
mod=a.modifiers.new('Rounded edges','BEVEL');mod.width=.018;mod.segments=2;mod.limit_method='VGROUP';mod.vertex_group='facade'
b.ops.export_scene.gltf(filepath=str(Path(__file__).resolve().parents[1]/'public/district.glb'),export_apply=True,export_texcoords=False)
