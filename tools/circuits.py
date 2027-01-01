"""Run node --import tsx tools/circuit-data.ts, then blender -b -P tools/circuits.py.
Metres. Blender XY ground, Z up. Export reusable batches and editable linked scenes.
"""
import bpy, json, math, random, os
from math import pi, sin, cos
from mathutils import Vector, noise
from pathlib import Path

root=Path(__file__).resolve().parents[1]
out=root/'public/circuits'
out.mkdir(exist_ok=True)
sources=Path(os.environ.get('RIOT_BLEND',root.parent/'Blender-Tracks'))
sources.mkdir(exist_ok=True)
routes=json.loads(Path('/tmp/riot-lines.json').read_text())
steel='293649'
iron='121c2b'
alloy='8496a6'
white='f3ecdc'
glass='22516a'
wood='914e2d'
brass='e89d42'
pale='f7d098'
themes=['04e4eb','ffaf23','ef7742','8bdb79','ee54ff','ffaa28','69f4ff','ff4814','ff324b']
inks=['eb492c','ed8423','bc5330','834627','423c94','be593e','237bc6','52243b','e62737']
plans=[]
def rgb(h):
    return tuple((int(h[i:i+2],16)/255)**2.2 for i in (0,2,4))
def add(v,faces,col):
    V,F,C=batches[int(col.startswith('+'))]
    n=len(V)
    V.extend(v)
    F.extend(tuple(n+j for j in face) for face in faces)
    C.extend([col.lstrip('+')]*len(v))
def beam(a,b,w,col,depth=None,n=4):
    a,b=Vector(a),Vector(b)
    d=(b-a).normalized()
    u=d.cross(Vector((0,0,1)) if abs(d.z)<.99 else Vector((0,1,0))).normalized()
    v=d.cross(u)
    if n==4:
        ring=[(u*w*x+v*(depth or w)*y)*.5 for x,y in [(-1,-1),(1,-1),(1,1),(-1,1)]]
    else:
        ring=[(u*cos(2*pi*i/n)+v*sin(2*pi*i/n))*w*.5 for i in range(n)]
    add([p+r for p in (a,b) for r in ring], [tuple(reversed(range(n))),tuple(range(n,n*2))]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)],col)
def box(x,y,z,w,l,h,c):
    beam((x,y,z-h/2),(x,y,z+h/2),w,c,l)
def cable(a,b,w,c):
    beam(a,b,w,c,n=10)
def arc(rx,rz,z,y,start,end,w,c,steps=32):
    pts=[(rx*cos(start+(end-start)*i/steps),y,z+rz*sin(start+(end-start)*i/steps)) for i in range(steps+1)]
    for a,b in zip(pts,pts[1:]):beam(a,b,w,c)
def peak(x,y,z,r,h,c,seed,sharp=False):
    # Tapered strata with ridged, weathered faces.
    random.seed(seed)
    N,K=(8,5) if sharp else (36,26)
    tilt=random.uniform(-.28,.28)
    verts=[];faces=[]
    for j in range(K+1):
        t=j/K
        for k in range(N):
            a=2*pi*k/N
            q=noise.fractal(Vector((cos(a)*2+seed,sin(a)*2,t*5)),.72,2.1,4)
            rad=r*((1-t**4)*.88+.04 if sharp else (.83+.18*cos(t*13)+.12*sin(t*46)+q*.32)*(1-t**3)**.42+.01)
            verts.append((x+rad*cos(a)+tilt*t*r,y+rad*sin(a),z+t*h+(0 if sharp else q*r*.18)))
            if j<K:
                u=j*N+k;v=j*N+(k+1)%N
                faces.append((u,v,v+N,u+N))
    faces.append(tuple(range(K*N,(K+1)*N)))
    add(verts,faces,c)
    colors=batches[0][2];base=len(colors)-len(verts)
    for j in range(K+1):
        for k in range(N):
            t=j/K
            if sharp:
                tone=['b4fdff','4ba6dc','3570bb','93eeff'][k%4] if idx==6 else ['190f20','452737','341825','140e16'][k%4]
            elif idx==2:
                tone=['973d25','ac482a','b14e2f','d37342','cc6137','f29955','d9733a'][int(t*19)%7]
            else: tone=c if t<.78 else ('e3ecf8' if idx in (3,6) else '502229')
            colors[base+j*N+k]=tone
def truss(z,y,c,span=24):
    for h in [z,z+1.45]:box(0,y,h,span,.35,.26,c)
    for i in range(16):
        x=span*(i/16-.5)
        beam((x,y,z+1.45*(i%2)),(x+span/16,y,z+1.45*(1-i%2)),.14,c)
def gate():
    for s in [-1,1]:
        x=11.8*s
        box(20*s if idx==8 else x,0,.5,3,3.4,6,steel)
        if idx==0:
            for y in [-1,1]:
                beam((x,y,0),(s*10.7,y,29),1.1,ink,1.45)
                for k in range(1,6):
                    cable((s*10.7,y,29-k*1.55),(x*1.08,y*5*k,1.2),.12,white)
            for z in [3,8,14,20,25,29]:box(x-s*z*.038,0,z,1.72,3.8,.38,white)
            box(s*10.7,0,29.7,.65,.65,.8,'+ff3418')
        elif idx==1:
            for u in [-1,1]:
                for y in [-1.6,1.6]:box(x+u*.85,y,9,.42,.42,23,ink)
                for j in range(7):
                    beam((x+u*.85,1.6*(-1)**j,j*2.8),(x+u*.85,-1.6*(-1)**j,(j+1)*2.8),.22,brass)
            box(x,0,19.5,3.2,5,2.7,ink)
            box(x,0,20,3.3,5.1,1,glass)
        elif idx==2:
            peak(s*21,0,-6,7.5,33,ink,3+s)
            for j in range(5):box(s*11.6,0,2+j*1.6,1.8,3,1.56,'ab502a')
        elif idx==3:
            for y in [-2,2]:
                for dx in [-.5,.5]:cable((x+dx,y,-3),(x+dx,y,13),.8,wood)
                beam((x,y,5),(s*5,y,12),.65,wood)
                beam((x*1.24,y,11),(0,y,17),.7,wood)
            for side in range(11):
                p=side*1.44
                beam((s*p,-3,17.5-p*.42),(s*p,3,17.5-p*.42),.32,'34554b',1.58)
        elif idx==4:
            for j in range(3):
                y=(j-1)*2
                beam((x,y,0),(s*14,y,11),.82,steel)
                beam((s*14,y,11),(s*7,y,16),.82,steel)
                box(0,y,16,14,.7,.8,iron)
                beam((x-s*.48,y,0),(s*13.4,y,11),.19,lit)
                beam((s*13.4,y,11),(s*7,y,15.5),.19,lit)
                box(0,y,15.5,14,.22,.2,lit)
        elif idx==5:
            cable((x,0,-3),(x,0,17),3.6,'c97446')
            for z in [2,3,9,10,14,16,17]:cable((x,0,z),(x,0,z+.42),4.25,pale)
            for j in range(10):
                a=2*pi*j/10
                cable((x+1.77*cos(a),1.77*sin(a),10),(x+1.77*cos(a),1.77*sin(a),14),.22,brass)
            for j in range(12):cable((x,0,17.5+j*.28),(x,0,17.8+j*.28),4.5*cos(j*pi/24),brass)
            cable((x,0,20),(x,0,23),.22,lit)
        elif idx in (6,7):
            for j in range(6):
                peak(s*(14+j*1.8),j*3-7,-4,2.7,16+j*3,ink,54+j+s,True)
            for j in range(3):
                beam((s*11,j-1,2),(s*18,j-1,24-j*3),1,lit)
        else:
            box(s*20,0,5,1.5,4,17,alloy)
            for j in range(3):box(s*20,0,4+j*3,1.6,4.1,.6,ink)
    if idx==0:
        for z in [17,26]:
            truss(z,0,ink,22)
            box(0,-.22,z,22,.12,.13,lit)
    elif idx==1:
        for y in [-1.75,1.75]:truss(17,y,ink,35)
        box(0,0,16.5,34,4,.45,steel)
        box(4,0,15.4,4,3,2,brass)
        for j in [-1,1]:cable((4+j,0,15),(4+j,0,11),.1,steel)
        box(4,0,11,3,2,.45,ink)
    elif idx==2:
        for j in range(3):arc(11.6+j*.6,6+j*.6,8.5,0,0,pi,1.32,'d47642' if j!=1 else '9a4528',20)
    elif idx==3:truss(11,0,wood)
    elif idx==5:
        for y in [-1,1]:
            for j in range(3):arc(10+j*.55,6+j*.55,7.8,y,0,pi,.66,pale if j!=1 else brass)
        box(0,0,15.4,23,3.2,.78,ink)
        box(0,0,15.95,24,3.6,.35,pale)
        for j in range(-10,11):box(j,0,16.6,.44,1,.9,brass)
    elif idx in (6,7):
        for j in range(3):
            arc(14+j*.7,15+j*.7,1,j,0,pi,1.3,ink,18)
            arc(13.3+j*.7,14.3+j*.7,1,j,0,pi,.19,lit,18)
    elif idx==8:
        for y in [-1,1]:truss(11,y,steel,41)
        box(0,0,11.72,34,2,.9,ink)
        for j in range(-4,5):box(j*3.7,-1.1,11.72,3,.2,.2,lit)
def vista():
    # Landmark sits outside the barriers. Its local -X facade faces the driver.
    if idx==0:
        for j in range(9):cable((0,0,j*3-3),(0,0,j*3),8-.34*j,white if j%2 else ink)
        for j in [20,23,24,28]:cable((0,0,j),(0,0,j+.33),9 if j==23 else 7,steel)
        cable((0,0,24),(0,0,28),5.4,'+ffdc78')
        for k in range(16):
            a=k*pi/8
            cable((2.8*cos(a),2.8*sin(a),24),(2.8*cos(a),2.8*sin(a),28),.18,steel)
        for j in range(10):cable((0,0,28+j*.22),(0,0,28.25+j*.22),7-.63*j,ink)
        cable((0,0,30),(0,0,34),.25,alloy)
    elif idx in (2,3,6,7):
        for j in range(4):
            peak(j*5,11*(j%2),-11,10+j,30+j*8,'607887' if idx!=7 else '2e1927',j+12)
        if idx==7:
            for j in range(12):
                x=-7+j*.56
                beam((x,j,0),(x+4,j+2,21),.58,lit)
    elif idx==8:
        for j in range(10):
            box(j*.8,0,1+j*.57,1.1,24,.55,alloy)
            for k in range(-7,8):box(j*.8,k*1.49,1.48+j*.57,.55,1.35,.54,ink if (j+k)%5 else white)
        for y in [-11,-4,4,11]:
            box(8,y,4,.38,.38,19,steel)
            beam((8,y,9),(-1,y,12),.27,alloy)
        box(3,0,12.4,14,25,.63,white)
        box(-4,0,12.3,.32,25,.45,ink)
    else:
        floors=[0,5,0,0,17,6][idx]
        box(0,0,floors*1.6-2,10,15,3.2*floors+4,'494058' if idx==4 else 'af7848' if idx==5 else steel)
        for i in range(floors):
            z=i*3.2
            box(0,0,z,11.5,16,.42,alloy if idx!=5 else pale)
            for j in range(6):
                y=(j-2.5)*2.48
                box(-5.1,y,z+1.62,.28,2.14,2.4,glass if (i+3*j)%5 else '+ffc87a')
                box(-5.29,y,z+1.62,.12,.08,2.4,steel)
                if idx==5:
                    box(-5.8,y,z+2.8,1.9,2.44,.17,[ink,'136684','f39a21'][j%3])
                    box(-6.3,y,z+.49,.13,2.48,1.0,steel)
        for y in [-7.5,7.5]:
            box(-5.7,y,floors*1.6,.32,.32,3.2*floors,lit)
            box(0,y,floors*1.6,10,.2,3.2*floors,glass)
        box(0,0,floors*3.2,12,16,.6,ink)
        for j in range(3):
            cable((0,j*4-4,floors*3.2),(0,j*4-4,floors*3.2+3),3,iron)
def rail():
    # Modular triple-beam safety apron, raised studs and tension wires.
    box(0,0,.66,.36,7.99,1.48,iron)
    box(-.025,0,1.36,.48,8,.14,alloy)
    box(-.035,0,1.23,.42,8,.115,lit)
    for y in [-3.75,0,3.75]:
        box(0,y,.65,.44,.16,1.6,steel)
        box(-.18,y,1.39,.22,.18,.22,white)
    if idx in (1,3,4,5,8):
        box(0,0,2.12,.08,.11,1.65,alloy)
        for z in [1.66,2.23,2.82]:
            box(0,0,z,.038,8,.038,steel)
        box(0,0,2.93,.12,.23,.14,lit)
def marker():
    # A slotted light post with inset reflectors, machined housing and guard hoop.
    box(0,0,.8,.55,.86,2.2,iron)
    box(0,0,1.2,.62,.9,.28,ink)
    box(0,0,2,.49,.78,1.4,steel)
    for j in range(5):box(0,0,1.6+j*.16,.53,.82,.085,lit if j in (1,2) else alloy)
    for y in [-.34,.34]:beam((0,y,2.2),(.6,y,4),.16,alloy)
    box(.6,0,4,.3,.97,.2,lit)
def mesh(name,buf,light):
    v,f,c=buf
    if not v:return
    m=bpy.data.meshes.new(name);m.from_pydata(v,[],f);m.update()
    ob=bpy.data.objects.new(name,m)
    bpy.context.collection.objects.link(ob)
    attr=m.color_attributes.new(name='Tint',type='BYTE_COLOR',domain='POINT')
    for k,col in enumerate(c):attr.data[k].color=(*rgb(col),1)
    m.color_attributes.active_color_index=0
    if len(f)<1500 and name not in ('marker','rail') and not light:
        bevel=ob.modifiers.new('Edge highlights','BEVEL');bevel.width=.046;bevel.segments=1;bevel.limit_method='ANGLE'
        bevel.use_clamp_overlap=True
    # Keep the same colour attribute visible in the editable Blender file.
    material=bpy.data.materials.get("Circuit paint")
    if not material:
        material=bpy.data.materials.new("Circuit paint")
        material.use_nodes=True
        nodes=material.node_tree.nodes
        paint=nodes.new('ShaderNodeVertexColor')
        paint.layer_name='Tint'
        paint.location=(-550,150)
        material.node_tree.links.new(paint.outputs['Color'],nodes.get('Principled BSDF').inputs['Base Color'])
    m.materials.append(material)
    return ob

for idx,route in enumerate(routes):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    ink=inks[idx];lit='+'+themes[idx]
    prototypes={};layout={}
    line=route['line'];L=len(line)
    for build in (gate,vista,marker,rail):
        batches=[([],[],[]),([],[],[])]
        build()
        prototypes[build.__name__]=[o for i,data in enumerate(batches) if (o:=mesh(build.__name__+('_lit' if i else ''),data,i))]
    bpy.ops.export_scene.gltf(filepath=str(out/f'{idx}.glb'),export_apply=True,export_materials='NONE',export_vertex_color='ACTIVE',export_all_vertex_colors=True,export_normals=True)
    def place(kind,d,x=0,scale=1):
        layout.setdefault(kind,[]).append([d,x,scale])
        a,b,z,h,w=line[d]
        for proto in prototypes[kind]:
            ob=proto.copy();bpy.context.collection.objects.link(ob)
            ob.location=(a+x*cos(h),b-x*sin(h),z)
            ob.rotation_euler.z=-h+(pi if x<0 else 0)
            ob.scale=(scale,)*3
    tunnel=route['tunnel']
    for d in range(66,L-50,[620,485,740,530,450,560,640,530,825][idx]):
        if tunnel and tunnel-60<d<tunnel+260:continue
        if max(line[i%L][4] for i in range(d-8,d+9))>(17.5 if idx==8 else 9.2):continue
        place('gate',d)
        if idx in (1,3,4,6,7):
            for j in [14,28]:place('gate',d+j)
    for i,d in enumerate(range(92,L-40,151 if idx in (1,4,5,8) else 328)):
        if tunnel and tunnel-30<d<tunnel+220:continue
        side=(-1 if i%2 else 1)
        if 150<d<490:side=-1
        x=side*([27,24,38,41,24,21,42,41,22][idx]+i%3*3)
        scale=[1,.84,1.12,.93][i%4]
        # Keep distant scenery clear of other branches of a hairpin.
        a,b,z,h,w=line[d]
        if any((p-a-x*cos(h))**2+(q-b+x*sin(h))**2<(25 if abs(x)>35 else 18)**2 for p,q,*_ in line[::5]):continue
        place('vista',d,x,scale)
    for d in range(8,L,32):
        for side in [-1,1]:
            width=max(line[j%L][4] for j in range(d-3,d+4))
            place('marker',d,side*(width+1.9))
    for d in range(4,L-4,8):
        if idx==8 and d%128>=76:continue
        width=max(line[j%L][4] for j in range(d-6,d+7))
        for side in [-1,1]:
            place('rail',d,side*(width+(2.8 if idx==8 else .8)))
    for group in prototypes.values():
        for o in group:bpy.data.objects.remove(o,do_unlink=True)
    # Editable road reference with the actual horizontal alignment and elevation.
    v=[];f=[]
    for a,b,z,h,w in line:
        n=len(v)
        for x in (-w,w):v.append((a+x*cos(h),b-x*sin(h),z))
        f.append((n,n+1,(n+3)%(2*L),(n+2)%(2*L)))
    mesh('Alignment', (v,f,['343740']*len(v)),True)
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            view=area.spaces.active
            view.clip_end=12000
            view.shading.color_type='VERTEX'
            view.region_3d.view_distance=1900
            view.region_3d.view_location=Vector(tuple(sum(r[j] for r in line)/L for j in range(3)))
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(sources/(route['name']+'.blend')),compress=True)
    plans.append(layout)
(root/'src/circuits.json').write_text(json.dumps(plans,separators=(',',':'))+'\n')
