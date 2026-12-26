"""Build the four original bonus vehicles. Run blender -b -t 2 -P tools/fleet.py."""
import bpy as b
from math import sin,cos,pi
from mathutils import Vector
from pathlib import Path
root=Path(__file__).resolve().parent.parent/'public'
palette={'paint':('eec12c',.43,.29),'Rubber':('161722',0,.8),'Carbon':('292b32',.36,.4),'Rim':('aebad5',.72,.24),'Windows':('162439',.54,.18),'TailLights':('ff1c08',.1,.23),'Headlights':('f9ffff',0,.15),'Trim':('ef8b25',.45,.22),'Green':('04845a',.24,.4),'Seat':('70372d',0,.72)}
def mesh(vertices,faces,mat):
    off=len(vs)
    vs.extend(vertices)
    for face in faces:
        fs.append([off+j for j in face])
        ms.append(list(palette).index(mat))
def finish(name,origin=(0,0,0)):
    data=b.data.meshes.new(name)
    data.from_pydata([Vector(v)-Vector(origin) for v in vs],[],fs)
    data.update()
    obj=b.data.objects.new(name,data)
    b.context.collection.objects.link(obj)
    obj.location=origin
    for key in palette:data.materials.append(b.data.materials[key])
    for f,m in zip(data.polygons,ms):f.material_index=m
    vs.clear();fs.clear();ms.clear()
def box(m,x,y,z,w,l,h):
    mesh([(x+i*w/2,y+j*l/2,z+k*h/2) for k in (-1,1) for i,j in ((-1,-1),(1,-1),(1,1),(-1,1))],[(3,2,1,0),(4,5,6,7)]+[(i,(i+1)%4,4+(i+1)%4,i+4) for i in range(4)],m)
def rod(m,a,b,r,n=8):
    a,b=Vector(a),Vector(b)
    axis=(b-a).normalized()
    u=axis.orthogonal().normalized()*r
    v=axis.cross(u)
    mesh([p+u*cos(i*2*pi/n)+v*sin(i*2*pi/n) for p in (a,b) for i in range(n)],
         [list(reversed(range(n))),list(range(n,2*n))]+[(i,(i+1)%n,n+(i+1)%n,i+n) for i in range(n)],m)
def shell(m,sections):
    # longitudinal cross sections, width, floor, shoulder and crown
    verts=[]
    for y,w,b,t,roof in sections:
        verts.extend([(x*w,y,z) for x,z in [(-.89,b),(-1,b+.055),(-1,t-.07),(-roof,t-.008),(-roof*.66,t), (roof*.66,t),(roof,t-.008),(1,t-.07),(1,b+.055),(.89,b)]])
    k=len(verts)-10
    mesh(verts,[list(reversed(range(10))),list(range(k,k+10))]+[(o+i,o+10+i,o+10+(i+1)%10,o+(i+1)%10) for o in range(0,k,10) for i in range(10)],m)
def wheel(x,y,r):
    z=r
    def disc(m,w,r):rod(m,(x-w,y,z),(x+w,y,z),r,24)
    disc('Rubber',.148,r);disc('Rim',.15,r*.765);disc('Carbon',.152,r*.685);disc('Rim',.176,r*.175)
    for side in ([1,-1] if not x else [1 if x>0 else -1]):
        h=x+side*.16
        for i in range(10):
            a=i*pi*.2
            rod('Rim',(h,y,z),(h,y+.7*r*cos(a),z+.7*r*sin(a)),.019,5)
        rod('Trim',(h,y,z),(h+.03*side,y,z),.047)
    finish("wheel",(x,y,z))
def sports(i):
    bmw=i==10
    wedge=i==9
    top=[1.15,1.43,1.29][i-9]
    deck=[.83,.89,.8][i-9]
    nose=[.52,.72,.61][i-9]
    shell("paint",[(-2.19,.83,.18,nose,.81),(-1.86,.98,.16,nose+.09,.79),(-1.39,1,.19,.794,.86),(-.93,.96,.15,.755,.86),(0,.929,.165,.739,.91),(.87,.98,.15,deck,.9),(1.4,1,.17,deck+.044,.8),(1.95,.985,.20,deck,.88),(2.16,.892,.24,deck-.045,.88)])
    front=-.25 if bmw else -.09
    rear=.81 if bmw else .62
    if i==11:
        shell("Windows",[(-1.19,.803,.64,.76,.96),(-.36,.788,.64,1.196,.85),(-.02,.79,.64,1.261,.838),(.24,.801,.65,1.27,.83),(.55,.802,.65,1.237,.83),(.89,.803,.65,1.143,.83),(1.53,.801,.66,.83,.93)])
        shell("paint",[(-.36,.672,1.119,1.21,.944),(-.02,.683,1.22,1.294,.952),(.25,.687,1.217,1.301,.957),(.554,.694,1.19,1.256,.963)])
        for s in (-1,1):
            rod("paint",(s*.66,.54,1.193),(s*.763,.95,1.078),.095)
            rod("paint",(s*.763,.95,1.078),(s*.821,1.526,.807),.095)
    else:
        shell("Windows",[(-1.15,.828,.63,.78,.96),(front,.803,.68,top-.04,.83),(.22,.8,.68,top,.83),(rear,.8,.68,top-.028,.87),(1.47,.82,.66,deck+.03,.94)])
        shell("paint",[(front-.055,.682,top-.113,top-.019,.95),(.22,.685,top-.092,top+.023,.94),(rear+.06,.7,top-.114,top-.011,.96)])
    box('Carbon',0,-2.09,.16,1.9,.34,.08)
    box('Carbon',0,2.13,.234,1.78,.18,.21)
    box("Carbon",0,2.164,deck-.196,1.76,.042,.226)
    box("Carbon",0,-2.19,.312,1.5,.036,.19)
    for j in range(-5,6):box("Rubber",j*.14,2.185,.165,.033,.143,.147)
    for side in (-1,1):
        h=lambda x:x*side
        rod("paint",(h(.81),-1.13,.72),(h(.67),front,top-.03),.045)
        rod("paint",(h(.68),rear,top-.05),(h(.82),1.47,deck),.1 if not wedge else .068)
        rod("Carbon",(h(.788),.43,.742),(h(.67),.41,top-.05),.038)
        rod("Carbon",(h(.8),-.67,.81),(h(1.04),-.63,.896),.025)
        box("paint",h(1.06),-.64,.917,.2,.152,.095)
        box("Carbon",h(.953),0,.176,.137,2.22,.106)
        box("Rim",h(.953),.43,.684,.021,.15,.034)
        for j in range(2):
            x=h(.55+.169*j)
            rod("Rubber",(x,2.16,.265),(x,2.28,.265),.084,14)
            rod("Rim",(x,2.275,.265),(x,2.29,.265),.072,14)
            rod("Carbon",(x,2.28,.265),(x,2.297,.265),.055,14)
        if wedge:
            for z in [deck-.145,deck-.226]:
                rod("TailLights",(h(.78),2.2,z),(h(.55),2.2,deck-.19),.02)
            box("TailLights",h(.439),2.2,deck-.19,.226,.04,.036)
            box("Carbon",h(.941),.679,.47,.089,.48,.37)
            box("Carbon",h(.59),1.884,.945,.075,.174,.311)
            box("Carbon",h(.968),1.94,1.087,.042,.38,.21)
            rod("Headlights",(h(.33),-2.205,.405),(h(.805),-2.19,.468),.045)
        if bmw:
            box("TailLights",h(.613),2.196,.76,.503,.022,.064)
            box("TailLights",h(.779),2.197,.692,.172,.023,.094)
            box("Carbon",h(.201),-2.196,.473,.364,.058,.354)
            for j in range(5):box("Rim",h(.064+j*.064),-2.234,.48,.012,.02,.3)
            for j in range(2):rod("Headlights",(h(.511+j*.19),-2.208,.555),(h(.511+j*.19),-2.173,.555),.083,12)
        if i==11:
            rod("Headlights",(h(.665),-2.21,.516),(h(.665),-2.041,.516),.144,18)
            box("TailLights",h(.69),2.197,.666,.33,.021,.077)
    if wedge:
        box("Carbon",0,1.94,1.103,1.92,.291,.063)
        for j in range(6):box("Carbon",0,1.49+j*.075,.89,.99,.047,.044)
    if i==11:
        box("TailLights",0,2.202,.648,1.595,.026,.034)
        box("Carbon",0,1.95,.881,1.653,.236,.073)
        for j in range(12):box("Carbon",(j-5.5)*.071,1.62,.87,.043,.314,.05)
    if bmw:box("Carbon",0,2.093,.888,1.69,.134,.048)
    finish("body")
    for y in (-1.36,1.37):
        for side in (-1,1):wheel(side*.866,y,.348)
def auto():
    box('Carbon',0,.134,.323,1.66,2.76,.152)
    shell('Green',[(-1.68,.461,.39,.781,.91),(-1.3,.733,.354,1.002,.88),(-.83,.838,.342,1.03,.91)])
    box("Green",0,1.135,.658,1.704,1.163,.688)
    box("paint",0,1.12,1.02,1.75,1.2,.138)
    shell("Rubber",[(-1.09,.727,1.814,1.937,.8),(-.68,.92,1.833,2.051,.87),(1.432,.923,1.834,2.04,.87),(1.766,.846,1.655,1.931,.9)])
    box("Rubber",0,1.636,1.41,1.736,.207,.84)
    box("Windows",0,1.748,1.533,1.16,.076,.389)
    box("Carbon",0,-1.222,1.393,1.432,.082,.923)
    box("Windows",0,-1.271,1.412,1.334,.042,.741)
    box("Headlights",0,-1.301,1.84,1.122,.025,.072)
    box("Seat",0,-.29,.584,.649,.573,.272)
    box("Seat",0,-.041,.921,.611,.14,.67)
    box("Seat",0,.922,1.1,1.399,.71,.158)
    box("Seat",0,1.42,1.247,1.399,.17,.407)
    for j in range(6):box('Rubber',0,1.727,.552+j*.054,.786,.04,.021)
    for s in (-1,1):
        rod("paint",(s*.708,-1.226,.953),(s*.73,-1.058,1.87),.054)
        rod("Rim",(s*.852,.42,.36),(s*.852,.42,1.89),.041)
        rod("Green",(s*.836,1.521,1),(s*.84,1.521,1.927),.097)
        rod("Carbon",(s*.714,-1.212,1.347),(s*1.015,-1.26,1.441),.022)
        box("Carbon",s*1.015,-1.26,1.47,.174,.109,.236)
        box("paint",s*.823,1.14,1.39,.123,.089,.891)
        rod("Rim",(s*.83,.42,.846),(s*.83,1.12,.846),.041)
        rod("Rim",(s*.855,-.907,.345),(s*.855,1.738,.345),.034)
        box("TailLights",s*.702,1.731,.724,.139,.103,.421)
        box("Trim",s*.702,1.741,.945,.139,.11,.078)
        rod("Headlights",(s*.389,-1.68,.731),(s*.389,-1.58,.731),.139,14)
        box("Carbon",s*.657,1.72,1.489,.129,.081,.71)
    box("Rim",0,1.796,.378,1.801,.092,.078)
    box("paint",0,1.758,1.258,1.368,.048,.069)
    box("paint",0,1.758,1.811,1.368,.048,.069)
    box("Trim",0,-1.632,.673,.478,.412,.103)
    # Driver, hands and handlebar seen through the open sides.
    box('Rim',0,-.313,1.034,.495,.326,.684)
    rod('Seat',(0,-.312,1.355),(0,-.312,1.726),.198,12)
    rod("Rubber",(0,-.312,1.632),(0,-.312,1.77),.207,12)
    rod("Carbon",(-.44,-.87,1.097),(.44,-.87,1.097),.035)
    rod("Carbon",(0,-.87,1.097),(0,-1.11,.754),.055)
    for s in (-1,1):
        rod('Rim',(s*.217,-.309,1.291),(s*.319,-.547,1.029),.084)
        rod('Seat',(s*.319,-.547,1.029),(s*.353,-.87,1.099),.066)
        rod('Carbon',(s*.149,-.328,.777),(s*.202,-.787,.721),.12)
        rod('Carbon',(s*.202,-.787,.721),(s*.224,-.907,.412),.108)
    finish('body')
    wheel(0,-1.378,.293)
    for s in (-1,1):wheel(.783*s,1.104,.315)
vs=[];fs=[];ms=[]
for i in range(8,12):
    b.ops.wm.read_factory_settings(use_empty=True)
    for key,(color,metal,rough) in palette.items():
        m=b.data.materials.new(key)
        m.diffuse_color=[(int(color[k:k+2],16)/255)**2.2 for k in (0,2,4)]+[1]
        m.metallic=metal;m.roughness=rough;m.use_backface_culling=False
    if i==8:auto()
    else:sports(i)
    b.ops.export_scene.gltf(filepath=str(root/f'car{i}.glb'),export_cameras=False,export_animations=False)
