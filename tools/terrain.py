"""Run with blender -b -P tools/terrain.py. Original alpine geometry."""
import bpy as b,random,math
from mathutils import noise,Vector
from pathlib import Path
out=Path(__file__).resolve().parents[1]/'public'
random.seed(12)
def material(name,col):
 m=b.data.materials.new(name)
 m.diffuse_color=(*col,1);m.roughness=.92;m.use_backface_culling=False
 return m
def save(name):
 b.ops.object.select_all(action='SELECT');b.ops.object.join()
 b.ops.export_scene.gltf(filepath=str(out/(name+'.glb')))
b.ops.wm.read_factory_settings(use_empty=True)
b.ops.mesh.primitive_ico_sphere_add(subdivisions=4)
a=b.context.object
for v in a.data.vertices:
 p=v.co.copy()
 v.co*=1+.29*noise.fractal(p*1.77,.8,2.1,4)
 v.co.z*=.91
for face in a.data.polygons:face.use_smooth=True
a.data.materials.append(material('Granite',(.23,.198,.187)))
save('outcrop')
b.ops.wm.read_factory_settings(use_empty=True)
b.ops.mesh.primitive_cylinder_add(vertices=14,radius=.19,depth=8,location=(0,0,4))
b.context.object.data.materials.append(material('Bark',(.117,.056,.032)))
for snow in [False,True]:
 if snow:
  for m in b.data.materials:
   if m.name.startswith('Fir'):m.diffuse_color=(.6,.78,.96,1) if m.name[-1]!='0' else (.04,.12,.13,1)
  save('snowFir')
  break
 verts=[];faces=[];mats=[]
 for k in range(19):
  z=1+k*.52
  for j in range(11):
   angle=2*math.pi*(j/11+k*.127)+random.random()*.13
   u=Vector((math.sin(angle),math.cos(angle),0))
   v=Vector((u.y,-u.x,0))
   size=(1-k/20)*random.uniform(1.55,2.65)
   for step in range(3):
    start=Vector((0,0,z))+u*(step*.29*size)
    start.z-=step*.055*size
    index=len(verts)
    w=.18*size*(1-step*.2)
    verts.extend([start,start+u*w+v*w,start+u*w-v*w,start+u*w+Vector((0,0,.46)),start+u*w*3-Vector((0,0,.17))])
    for face in [(0,1,3),(0,3,2),(1,4,3),(2,3,4)]:
     faces.append([index+i for i in face]);mats.append(random.choice([0,0,1,2]))
 mesh=b.data.meshes.new('Needles');mesh.from_pydata(verts,[],faces);mesh.update()
 tree=b.data.objects.new('Fir',mesh);b.context.collection.objects.link(tree)
 for i,col in enumerate([(.018,.065,.041),(.053,.156,.089),(.109,.231,.126)]):mesh.materials.append(material('Fir'+str(i),col))
 for f,i in zip(mesh.polygons,mats):f.material_index=i
 b.context.view_layer.objects.active=tree
 save('ridgeFir')
