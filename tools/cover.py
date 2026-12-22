import bpy as b, math
from mathutils import Vector
b.ops.wm.read_factory_settings(use_empty=True)
b.ops.import_scene.gltf(filepath='/workspace/public/car0.glb')
s=b.context.scene;s.render.engine='CYCLES';s.cycles.samples=16;s.cycles.max_bounces=3;s.cycles.use_denoising=False
s.render.resolution_x=1920;s.render.resolution_y=1080;s.render.resolution_percentage=100
def shade(m,c,metal,rough,e=0):
 m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF').inputs
 p['Base Color'].default_value=(*c,1);p['Metallic'].default_value=metal;p['Roughness'].default_value=rough
 p['Emission Color'].default_value=(*c,1);p['Emission Strength'].default_value=e
 return p
for m in b.data.materials:
 if m.name.startswith('paint'):shade(m,(1,.102,.006),.54,.21)
 if 'Window' in m.name:shade(m,(.025,.032,.048),.85,.09)
 if 'Grey' in m.name:shade(m,(.18,.18,.19),.84,.26)
 if 'Black' in m.name:shade(m,(.009,.01,.014),.16,.43)
 if 'Tail' in m.name:shade(m,(1,.005,.001),.1,.26,8)
for pos,size,c,e in [((0,2.131,.58),(.5,.02,.14),(.015,.015,.015),0),((0,2.138,.785),(1.63,.02,.024),(1,.008,.003),5)]:
 b.ops.mesh.primitive_cube_add(size=1,location=pos);o=b.context.object;o.dimensions=size;m=b.data.materials.new('tag');shade(m,c,.3,.24,e);o.data.materials.append(m)
b.ops.object.text_add(location=(.166,2.145,.546),rotation=(1.5708,0,3.14159));o=b.context.object;o.data.body='A P E X';o.data.size=.105;m=b.data.materials.new('text');shade(m,(1,1,1),.1,.4,1);o.data.materials.append(m)
w=b.data.worlds.new('w');s.world=w;w.use_nodes=True;n=w.node_tree;env=n.nodes.new('ShaderNodeTexEnvironment');env.image=b.data.images.load('/tmp/highway_bridge_sunset.jpg')
n.links.new(env.outputs[0],n.nodes['Background'].inputs[0]);n.nodes['Background'].inputs[1].default_value=.18
b.ops.mesh.primitive_plane_add(size=1500,location=(0,0,-.01))
m=b.data.materials.new('road');b.context.object.data.materials.append(m);p=shade(m,(.036,.044,.063),.78,.225);n=m.node_tree;t=n.nodes.new('ShaderNodeTexImage');t.image=b.data.images.load('/tmp/road.jpg');v=n.nodes.new('ShaderNodeTexCoord');mp=n.nodes.new('ShaderNodeVectorMath');mp.operation='SCALE';mp.inputs[3].default_value=.19;n.links.new(v.outputs['Object'],mp.inputs[0]);n.links.new(mp.outputs[0],t.inputs[0]);bump=n.nodes.new('ShaderNodeBump');bump.inputs['Distance'].default_value=.018;n.links.new(t.outputs[0],bump.inputs['Height']);n.links.new(bump.outputs[0],p['Normal'])
def aim(o,target):o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
def light(pos,c,pow,size):
 b.ops.object.light_add(type='AREA',location=pos);o=b.context.object;o.data.energy=pow;o.data.color=c;o.data.shape='RECTANGLE';o.data.size=size;o.data.size_y=.55;aim(o,(0,0,.5))
light((-3,-3,4),(.4,.68,1),650,6);light((3,2,3),(1,.2,.04),800,5);light((0,2.45,.72),(1,.01,.003),2,1.7)
light((0,0,6),(.65,.82,1),400,5)
for j in range(38):
 x=-20+j*1.6
 b.ops.mesh.primitive_cube_add(size=1,location=(x,-6+x*.78,.38))
 o=b.context.object;o.dimensions=(1.98,.22,.8);o.rotation_euler.z=.662
 m=b.data.materials.new('wall');shade(m,(.04,.05,.08),.2,.45);o.data.materials.append(m)
 for h in [.68,.75]:
  b.ops.mesh.primitive_cube_add(size=1,location=(x,-5.82+x*.78,h));o=b.context.object;o.dimensions=(1.95,.05,.025);o.rotation_euler.z=.662;m=b.data.materials.new('streak');shade(m,(1,.075,.01),.1,.2,5);o.data.materials.append(m)
b.ops.object.camera_add(location=(-3.95,4.55,1.12));cam=b.context.object;s.camera=cam;cam.data.lens=38;aim(cam,(1.1,.74,.93));cam.rotation_euler.rotate_axis('Z',-.052)
s.render.filepath='/tmp/cover.png';b.ops.render.render(write_still=True)
