"""Bake road profiles from the original GLB with Blender -b -P tools/apricot.py."""
import bpy, json, re, math
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from pathlib import Path
root=Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(root/'public/apricot.glb'))
verts=[]; faces=[]
for ob in bpy.context.scene.objects:
    if ob.type!='MESH': continue
    start=len(verts)
    verts.extend(ob.matrix_world @ v.co * (3849/3849.3826) for v in ob.data.vertices)
    faces.extend(tuple(i+start for i in f.vertices) for f in ob.data.polygons)
tree=BVHTree.FromPolygons(verts,faces)
path=[Vector((-x,-z,y)) for x,y,z in json.loads((root/'src/apricot.ts').read_text().split(' = ')[1].replace(',\n];',']'))]
rows=[]
for i,p in enumerate(path):
    t=path[(i+3)%len(path)]-path[i-3]
    n=Vector((t.y,-t.x,0)).normalized()
    edges=[]
    heights={0:0}
    solid=[]
    for side in [-1,1]:
        # Follow the bank while probing the shoulders. A level ray misses
        # barriers on steep bends and can land underneath the road.
        last=0
        delta=0
        distances=[]
        for x in range(0,17,2):
            point=p+n*(x*side)
            if x:
                hit,normal,_,_=tree.ray_cast(point+Vector((0,0,last+delta+.69)),Vector((0,0,-1)),1.45)
                height=hit.z-p.z+.045 if hit and abs(normal.z)>.67 else last+delta
                delta=max(-.32,min(.32,height-last))
                last=height
            heights[x*side]=round(last*100)
            for h in [.4,.77]:
                hit,normal,_,d=tree.ray_cast(point+Vector((0,0,last+h)),n*side,2.1)
                if hit and abs(normal.z)<.65: distances.append(x+d)
        edges.append(round(max(6.35,min(distances or [17])-1.07),2))
        solid.append(bool(distances))
    rows.append(edges+[heights[x] for x in range(-16,17,2)]+[int(v) for v in solid])
# Limit narrowing to 0.4 metres per metre and reject isolated raised decals.
for j in (0,1):
    for direction in (1,-1):
        for k in range(len(rows)*2):
            i=k*direction%len(rows)
            limit=round(rows[(i-direction)%len(rows)][j]+.4,2)
            if rows[i][j]>limit:
                rows[i][j]=limit
                rows[i][19+j]=0
for j in range(2,19):
    values=[r[j] for r in rows]
    for i,r in enumerate(rows):
        r[j]=sorted(values[(i+k)%len(rows)] for k in range(-2,3))[2]
(root/'src/surface.json').write_text(json.dumps(rows,separators=(',',':')))
