"""Build the original race fleet (rickshaw excluded). Run blender -b -t 2 -P tools/fleet.py."""
import bpy as b
from math import sin,cos,pi,exp,sqrt
from mathutils import Vector
from pathlib import Path
root=Path(__file__).resolve().parent.parent/'public'
palette={'paint':('eec12c',.43,.29),'Rubber':('161722',0,.8),'Carbon':('292b32',.36,.4),'Rim':('aebad5',.72,.24),'Windows':('162439',.54,.18),'TailLights':('ff1c08',.1,.23),'Headlights':('f9ffff',0,.15),'Trim':('ef8b25',.45,.22),'Green':('04845a',.24,.4),'Seat':('70372d',0,.72)}
def mesh(vertices,faces,mat,smooth=False):
    off=len(vs)
    vs.extend(vertices)
    for face in faces:
        fs.append([off+j for j in face])
        ms.append((list(palette).index(mat),smooth))
def finish(name,origin=(0,0,0)):
    data=b.data.meshes.new(name)
    data.from_pydata([Vector(v)-Vector(origin) for v in vs],[],fs)
    data.update()
    obj=b.data.objects.new(name,data)
    b.context.collection.objects.link(obj)
    obj.location=origin
    for key in palette:data.materials.append(b.data.materials[key])
    for f,m in zip(data.polygons,ms):f.material_index,f.use_smooth=m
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
# half length, half width, axle offset, tyre radius, bonnet, belt, deck,
# canopy height, windshield foot, roof start/end, rear glass foot, spokes
profiles = {
 0:(2.13,.91,1.29,.328,.59,.81,.83,1.31,-1.03,-.33,.39,1.52,7),
 1:(1.96,.87,1.16,.307,.56,.74,.75,1.21,-.79,-.18,.43,.66,6),
 2:(2.47,.99,1.47,.37,.83,.99,.96,1.44,-1.06,-.45,.64,1.57,5),
 3:(2.38,.96,1.36,.354,.72,.91,.87,1.37,-.95,-.29,.46,1.72,10),
 4:(2.00,.92,1.27,.338,.67,.91,.99,1.47,-1.15,-.54,.92,1.81,12),
 5:(2.31,.93,1.34,.343,.73,.95,.97,1.49,-1.25,-.54,.68,1.56,9),
 6:(2.245,.974,1.32,.345,.48,.8,.79,1.22,-1.29,-.48,.27,1.27,8),
 7:(2.27,.97,1.335,.35,.47,.76,.8,1.19,-1.39,-.52,.28,1.45,5),
 9:(2.38,1.01,1.35,.362,.43,.79,.81,1.14,-1.51,-.38,.33,1.16,7),
 10:(2.32,.925,1.38,.34,.74,.9,.92,1.44,-1.22,-.48,.78,1.58,10),
 11:(2.245,.96,1.23,.35,.53,.81,.77,1.29,-1.02,-.38,.21,1.87,5)
}

def alloy(x,y,r,n):
    # Revolved tread, two circumferential grooves and a machined lip.
    s=1 if x>0 else -1
    rings=[(-.134,.7),(-.134,.89),(-.122,.97),(-.098,1),(-.05,1),(-.045,.97),(-.04,1),(.04,1),(.045,.97),(.05,1),(.098,1),(.122,.97),(.134,.89),(.135,.763),(.143,.75),(.143,.69),(.103,.67)]
    def rim(t,h,a):
        return (x+s*t,y+r*h*cos(a),r+r*h*sin(a))
    for lo,hi,mat in [(0,13,'Rubber'),(13,16,'Rim')]:
        grid=[[rim(t,h,j*pi/20) for j in range(41)] for t,h in rings[lo:hi+1]]
        surface(grid,mat,s>0)
    rod("Carbon",rim(-.13,0,0),rim(.09,0,0),r*.71,36)
    rod("Rim",rim(.09,0,0),rim(.095,0,0),r*.56,32)
    rod("Carbon",rim(.095,0,0),rim(.148,0,0),r*.24,20)
    for k in range(n):
        a=k*2*pi/n
        for delta in (-.105,.105):
            rod('Rim',rim(.141,.17,a),rim(.128,.71,a+delta),.014,6)
    for k in range(5):
        a=k*2*pi/5
        rod('Rim',rim(.148,.14,a),rim(.156,.14,a),.009,6)
    finish("wheel",(x,y,r))

def surface(rows,mat,flip=False):
    n=len(rows[0])
    faces=[]
    for j in range(len(rows)-1):
        for i in range(n-1):
            a=j*n+i
            f=[a,a+n,a+n+1,a+1]
            faces.append(f[::-1] if flip else f)
    mesh(sum(rows,[]),faces,mat,True)

def sports(i):
    L,W,A,R,nose,belt,deck,H,front,roof,rear,end,n=profiles[i]
    race=i in (6,7,9,11)
    muscle=i in (2,3)
    rally=i in (4,5)
    roadster=i==1
    floor=.145 if not rally else .195
    def width(y):
        u=abs(y)/L
        return W*(.952+.048*exp(-((abs(y)-A)/.53)**2)-(.06 if muscle else .116)*u**9)
    def height(y):
        t=abs(y)/L
        return belt+((nose if y<0 else deck)-belt)*t**(4 if y<0 else 3)+.042*exp(-((abs(y)-A)/.44)**2)
    def arch(y):
        a=abs(abs(y)-A)
        return R+sqrt(max(0,(R+.044)**2-a*a)) if a<=R+.044 else floor
    ys=sorted(set([-L,L]+[round(j*L/45,6) for j in range(-44,45)]+[h*A+(R+.044)*cos(pi*j/24) for h in (-1,1) for j in range(25)]))
    def body(y,s):
        w=width(y);z=arch(y);top=height(y)
        shoulder=max(z+.055,top-.015)
        return [(s*w*k,y,h) for k,h in [
            (.67,z),(.957,z),(.99,z+.02),(.995,z+.035),
            (.985,z+(shoulder-z)*.42),(1,shoulder-.026),(.995,shoulder),
            (.956,shoulder+.033),(.87,shoulder+.052),(.76,top+.041),
            (.675,top+.01),(.54,top+.012),(.22,top+.026),(0,top+.028)]]
    def glass(y,u,s):
        w=width(y)*.869
        t=(y-front)/(end-front)
        f=min(1,(y-front)/(roof-front),(end-y)/(end-rear))
        if i in (0,3,7,11): f=sin(f*pi/2)
        top=height(y)+.024+(H-height(y)-.024)*f*(.932+.068*sin(pi*t))
        return (s*w*(1-.18*u**2),y,height(y)+.013+(top-height(y)-.013)*u)
    for s in (-1,1):
        surface([body(y,s) for y in ys],"paint",s<0)
        for h in (-1,1):
            y=L*h
            profile=body(y,s)[1:]
            mesh(profile,[list(range(len(profile)))], "paint")
            # Inset end cap behind the curved bumper skin.
            box('paint',s*width(y)*.43,y-h*.029,(height(y)+floor)/2,width(y)*.86,.059,height(y)-floor)
            if s==1:box('Carbon',0,y-h*.035,floor,1.81*W,.17,.067)
            # Rolled wheel arch trim follows the tyre clearance.
            prev=None
            for j in range(25):
                angle=pi*j/24
                dy=h*A+(R+.043)*cos(angle)
                q=(s*width(dy),dy,R+(R+.043)*sin(angle))
                if prev:rod("Carbon" if rally else "paint",prev,q,.02,6)
                prev=q
            box("Trim",s*(W-.23),h*A-.15,R+.04,.049,.14,.23)
        # Rockers, flush handles and panel shut lines.
        box('Carbon',s*(W*.96),0,floor,.092,(A-R-.04)*2,.078)
        for y in ([front+.36,.13,.89] if i in (5,10) else [max(-A+R+.1,front+.16),.59]):
            rod('Carbon',(s*width(y)*.99,y,floor+.055),(s*width(y),y+.08,belt-.06),.006)
        for y in ([.04,.72] if i in (5,10) else [.45]):
            box('Rim',s*width(y),y,belt-.093,.024,.154,.022)
        # Fitted graphics follow the curvature of the side panel.
        def inlay(mat,y0,y1,z0,z1,slant=0):
            def point(y,z):
                w=width(y)
                shoulder=height(y)-.041
                k=min(1,max(0,(z-floor)/(shoulder-floor)))
                return (s*(w*(.985+.015*max(0,(k-.42)/.58))+.007),y,z)
            surface([[point(y,z0),point(y+slant,z1)] for y in
                     [y0+(y1-y0)*k/14 for k in range(15)]],mat,s<0)
        if muscle:
            inlay("Carbon",-L+.18,L-.18,belt-.136,belt-.068)
            inlay("Carbon",-A+.5,A-.49,belt-.172,belt-.155)
            for k in range(3):
                inlay("Rim",.61+k*.085,.658+k*.085,.42,.69,.055)
        elif rally:
            for k,mat in enumerate(["Carbon","Rim","Carbon"]):
                inlay(mat,-.68+.19*k,-.536+.19*k,.252,belt-.064,.94)
            inlay("Carbon",-.82,.82,.213,.266)
        elif race:
            inlay("Carbon",.06,.694,.24,.612,.135)
            inlay("Rim",.034,.076,.236,.607,.135)
            for z in [.322,.397,.472,.547]:
                rod("Rubber",(s*width(.31)*1.016,.31,z),(s*width(.7)*1.016,.7,z),.018)
        else:
            inlay("Carbon",-.802,.805,.211,.263)
            inlay("Rim",-.764,.777,.276,.287)
        if i in (0,10,11):
            for k in range(3):
                inlay("Carbon",-.862+.065*k,-.835+.065*k,.485,.653,.046)
        # Side glazing, roof crown, pillars and belt moulding.
        cy=sorted(set([front,roof,rear,end]+[front+(end-front)*j/32 for j in range(1,32)]))
        cabin=[]
        for y in cy:
            q=glass(y,1,s)
            cabin.append([glass(y,u,s) for u in (0,.3,.62,.85,1)]+[(q[0]*.93,y,q[2]+.024),(q[0]*.67,y,q[2]+.048),(0,y,q[2]+.06)])
        surface(cabin,'Windows',s<0)
        roofline=[row for row in cabin if roof<=row[0][1]<=rear]
        if roofline:
            surface([[(x,y,z+.012) for x,y,z in row[4:]] for row in roofline],'Carbon' if race or roadster else 'paint',s<0)
        for a,next_row in zip(cabin,cabin[1:]):
            rod('Carbon',a[0],next_row[0],.016,6)
            rod('paint' if not roadster else 'Carbon',a[4],next_row[4],.032,8)
        y=.17 if i in (5,10) else rear
        rod('Carbon',glass(y,0,s),glass(y,1,s),.042)
        y=front+.26
        rod('Carbon',glass(y,.16,s),(s*(W+.054),y,belt+.145),.032)
        box('paint',s*(W+.087),y,belt+.15,.184,.117,.083)
        box('Windows',s*(W+.087),y+.061,belt+.15,.149,.012,.056)
        # Separate projector housings and daytime running lights.
        x=.57*W
        box("Carbon",s*x,-L-.013,nose-.067,.414,.048,.133)
        if i in (1,2,10,11):
            for k in (-1,1):
                xx=s*(x+k*.093)
                rod('Rim',(xx,-L-.03,nose-.06),(xx,-L-.05,nose-.06),.079,24)
                rod('Headlights',(xx,-L-.05,nose-.06),(xx,-L-.056,nose-.06),.059,24)
        else:
            rod("Headlights",(s*(x-.189),-L-.043,nose-.091),(s*(x+.19),-L-.043,nose-.022),.021)
        # Rear LED signatures, brake surrounds and recessed tailpipes.
        box("Carbon",s*.547,L+.005,deck-.092,.56,.038,.188)
        def led(a,z,b,h):
            rod("TailLights",(s*a,L+.032,deck-z),(s*b,L+.032,deck-h),.021)
        if i in (2,3,4):
            for j in range(3):
                a=.376+j*.158
                led(a,.154,a+.041,.032)
        elif i in (1,6):
            for j in range(2):
                x=s*(.416+j*.229)
                rod("TailLights",(x,L+.02,deck-.095),(x,L+.04,deck-.095),.081,24)
                rod("Carbon",(x,L+.04,deck-.095),(x,L+.045,deck-.095),.052,24)
        elif i in (7,9):
            for j in range(2):
                x=.36+j*.22
                led(x,.15,x+.17,.092);led(x,.034,x+.17,.092)
        else:
            led(.314,.052,.788,.052);led(.788,.052,.71,.153);led(.71,.153,.51,.153)
        for j in range(2 if i in (2,5,9,10) else 1):
            x=s*(.62-j*.145)
            rod('Rim',(x,L-.06,.275),(x,L+.092,.275),.071,20)
            rod('Rubber',(x,L+.092,.275),(x,L+.096,.275),.056,20)
        if race or muscle:
            for j in range(5):
                y=-1.56+j*.077
                box('Carbon',s*.377,y,height(y)+.019,.226,.039,.019)
        if i in (6,7,9):
            for j in range(4):
                box('Carbon',s*width(.5+j*.07),.5+j*.07,.53,.04,.046,.27-.031*j)
    box("Carbon",0,-L-.01,.337 if not race else .257,1.39,.047,.192 if not race else .108)
    for j in range(-10,11):
        box("Rubber",j*.064,-L-.037,.337 if not race else .257,.013,.018,.157 if not race else .088)
    if i in (0,7,11):box("TailLights",0,L+.03,deck-.054,.67,.021,.029)
    if i in (0,4,5,9,11):
        y=L-.18
        z=H+.036 if i==4 else deck+(.162 if i==11 else .302)
        for s in (-1,1):
            box('Carbon',s*.588,y,(deck+z)/2,.053,.107,z-deck)
            box('Carbon',s*W*.936,y,z,.034,.277,.122)
        box('Carbon',0,y,z,1.89*W,.223,.046)
    if i==5:
        box("paint",0,-1.47,.958,.68,.338,.104)
        box("Carbon",0,-1.646,.957,.57,.021,.072)
    if i in (6,7,9):
        for j in range(6):
            y=end+.09+j*.103
            box("Carbon",0,y,height(y)+.036,.86,.048,.034)
    finish("body")
    # Each pair shares a single local tyre mesh in the GLB.
    for s in (-1,1):
        alloy(s*(W-.124),-A,R,n)
        frontwheel=list(b.context.scene.objects)[-1]
        rearwheel=frontwheel.copy()
        rearwheel.location.y=A
        b.context.collection.objects.link(rearwheel)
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
for i in profiles:
    b.ops.wm.read_factory_settings(use_empty=True)
    for key,(color,metal,rough) in palette.items():
        m=b.data.materials.new(key)
        m.diffuse_color=[(int(color[k:k+2],16)/255)**2.2 for k in (0,2,4)]+[1]
        m.metallic=metal;m.roughness=rough;m.use_backface_culling=False
    if i==8:auto()
    else:sports(i)
    b.ops.export_scene.gltf(filepath=str(root/f'car{i}.glb'),export_cameras=False,export_animations=False)
