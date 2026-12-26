"""Adapt Lionsharp Studios' CC BY-SA 4.0 Carrera 4S. See public/CREDITS.txt.
Unzip with source/ and textures/ intact, then run:
blender -b --disable-autoexec source/*.blend -P /path/to/tools/porsche.py
"""
from pathlib import Path
import bpy
import bmesh
from mathutils import Vector

textures = Path(bpy.data.filepath).parents[1] / "textures"
out = Path(__file__).resolve().parents[1] / "public/car12.glb"
ops = bpy.ops.object
# The source includes an unused studio, baked floor shadow and duplicate clear coat.
parts = [o for o in bpy.context.visible_objects if o.type == 'MESH'
         and o.name not in {'Plane', 'boot.011'}]
ops.select_all(action='DESELECT')
for o in parts:
    o.select_set(True)
    for mod in o.modifiers:
        if mod.type == 'SUBSURF':
            mod.levels = 1
bpy.context.view_layer.objects.active = parts[0]
ops.convert(target='MESH')
ops.transform_apply()
scale = 4.491 / 7.57
for o in parts:
    for v in o.data.vertices:
        v.co = (v.co + Vector((0, .025, 1.078))) * scale
    if o.name.startswith("Cylinder"):
        dec = o.modifiers.new("Wheel budget", 'DECIMATE')
        dec.ratio = .25
        dec.use_collapse_triangulate = True
    elif len(o.data.polygons)>800 and o.name!="Plane.001":
        dec=o.modifiers.new("Body budget", "DECIMATE")
        dec.ratio=.32

# Preserve the original UVs while replacing legacy Blender Internal shaders.
for m in bpy.data.materials:
    m.use_nodes = True
    nodes = m.node_tree.nodes
    nodes.clear()
    shader = nodes.new("ShaderNodeBsdfPrincipled")
    link = m.node_tree.links.new
    link(shader.outputs[0], nodes.new("ShaderNodeOutputMaterial").inputs[0])
    def image(name, size):
        node = nodes.new("ShaderNodeTexImage")
        tex = bpy.data.images.load(str(textures / name))
        tex.scale(size, round(size * tex.size[1] / tex.size[0]))
        node.image = tex
        return node
    file = {"license":"2000px-German_license_plate.svg.png",
            "logo":"porsche_logo_PNG1.png","tex_shiny":"cc0c064f1d5a40b488c273e823c6950e.png"}.get(m.name)
    if file:
        img = image(file, 768 if m.name=="tex_shiny" else 256)
        link(img.outputs[0], shader.inputs['Base Color'])
        if m.name != 'license':
            link(img.outputs[1],shader.inputs['Alpha'])
            m.alpha_threshold = .4
            m.blend_method='CLIP'
    if m.name == 'tex_shiny':
        link(image("ems.png",512).outputs[0],shader.inputs['Emission Color'])
        shader.inputs['Emission Strength'].default_value = 1
        m.name = 'TailLights'
    if m.name == "glass":
        shader.inputs["Alpha"].default_value = .16
        m.blend_method = 'BLEND'
    if m.name == "logo":
        m.use_backface_culling = False
    if m.name == "window": m.name="Windows"
    if m.name == "lights": m.name="Headlights"
    if m.name == "rubber":m.diffuse_color=(.019,.019,.022,1)
    shader.inputs['Base Color'].default_value = m.diffuse_color
    shader.inputs['Metallic'].default_value = .82 if m.name in ('silver','paint') else .06
    shader.inputs['Roughness'].default_value = .72 if m.name=='rubber' else .25

ops.convert(target='MESH')
ops.select_all(action='DESELECT')
body = [o for o in parts if not o.name.startswith("Cylinder")]
for o in body:o.select_set(True)
bpy.context.view_layer.objects.active=body[0]
ops.join()
body[0].name="body"
# Paired wheels are stored on the same mesh. Split at the centreline and
# place each pivot on its axle instead of rotating around the car origin.
for o in parts:
    if o in body:continue
    for sign in (-1,1):
        bm=bmesh.new()
        bm.from_mesh(o.data)
        bmesh.ops.delete(bm,geom=[v for v in bm.verts if sign*v.co.x<0],context='VERTS')
        wheel=bpy.data.objects.new('wheel',bpy.data.meshes.new('wheel'))
        bpy.context.collection.objects.link(wheel)
        coords=list(zip(*(v.co for v in bm.verts)))
        origin=Vector([(max(c)+min(c))/2 for c in coords])
        origin.z=.5675*scale
        origin.y=(2.126 if origin.y>0 else -2.146)*scale+.025*scale
        wheel.location=origin
        for v in bm.verts:v.co-=origin
        for mat in o.data.materials:wheel.data.materials.append(mat)
        bm.to_mesh(wheel.data)
        bm.free()
        wheel.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(out),use_selection=True,export_cameras=False,
                          export_animations=False,export_tangents=False,
                          export_copyright="Porsche 911 Carrera 4S by Lionsharp Studios, adapted for Apex Riot, CC BY-SA 4.0")
