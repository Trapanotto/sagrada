"""Author the Passion and Glory porches. All dimensions in metres.
Local coordinates run to the visitor's right, up and towards the visitor.
Blender 4.5 LTS, run once with --factory-startup --python-exit-code 1.
"""
from pathlib import Path
from math import sin,cos,pi,tau,exp,sqrt,atan2
from mathutils import Vector
import bpy, numpy as np, random, sys
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/'blender'))
from witnesses import Figure, procession
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
rng=random.Random(81942)
V=Vector
snow=(1.08,1.054,1.012)
umber=(.676,.516,.401)
warm=(1,.872,.715)
honey=(1.069,.737,.358)
shadow=(.372,.311,.281)
ash=(.83,.805,.741)
slate=(.21,.305,.325)
teal=(.12,.51,.438)
blue=(.111,.264,.472)
ivory=(1.114,1.156,1.097)
black=(.071,.062,.048)
wine=(.476,.086,.039)
def dye(c,a): return tuple(t*a for t in c)
pieces={}
region='West'
def zone(label):
    global part
    part=label

def push(vertices,faces,col,stone='lime',pigment=None):
    pos,index,tone=pieces.setdefault((region,part,stone),([],[],[]))
    n=len(pos)
    pos.extend((x,-z,y) for x,y,z in vertices)
    index.extend(tuple(n+i for i in face) for face in faces)
    tone.extend(pigment if pigment is not None else [col]*len(vertices))

def skin(rows,col,stone='lime',closed=True,caps=True,sharp=False):
    width=len(rows[0])
    fac=[]
    v=[p for row in rows for p in row]
    for j in range(len(rows)-1):
        for i in range(width if closed else width-1):
            k=width*j+i
            q=width*j+(i+1)%width
            fac.append((k,q,q+width,k+width))
    if caps and closed:
        fac.append(tuple(reversed(range(width))))
        fac.append(tuple(range(len(v)-width,len(v))))
    if sharp:
        for face in fac:push([v[i] for i in face],[tuple(range(len(face)))],col,stone)
    else:push(v,fac,col,stone)

def polygon(points,col,stone='lime'):
    push(points,[tuple(range(len(points)))],col,stone)

def basis(p,q):
    axis=(V(q)-V(p)).normalized()
    side=axis.cross(V((0,0,1)) if abs(axis.z)<.95 else V((0,1,0))).normalized()
    return side,axis.cross(side).normalized()

def beam(p,q,w,d,col=warm,stone='lime',end=1,bevel=.11):
    # A quoin with chamfered shoulders and flat bedding faces.
    p,q=V(p),V(q)
    x,z=basis(p,q)
    r=1-bevel
    outline=[(-r,-1),(r,-1),(1,-r),(1,r),(r,1),(-r,1),(-1,r),(-1,-r)]
    h=(q-p).length
    if h<.0001:return
    lip=min(.18,.48*min(w,d)*bevel/h)
    rows=[]
    for t,shrink in [(0,.956),(lip,1),(1-lip,1),(1,.956)]:
        f=shrink*(1+(end-1)*t)
        rows.append([p.lerp(q,t)+f*.5*(x*w*a+z*d*b) for a,b in outline])
    skin(rows,col,stone,sharp=True)

def block(x,y,z,w,h,d,c=warm,mat='lime',taper=1):
    beam((x,y-h/2,z),(x,y+h/2,z),w,d,c,mat,taper)

def rod(p,q,r,c,stone='lime',tip=None,n=9):
    p,q=V(p),V(q)
    x,z=basis(p,q)
    rows=[]
    for center,rad in ((p,r),(q,r if tip is None else tip)):
        rows.append([center+rad*(cos(tau*i/n)*x+sin(tau*i/n)*z) for i in range(n)])
    skin(rows,c,stone)

def thread(path,r,c,stone='lime',sides=7):
    pts=list(map(V,path))
    rings=[]
    for i,p in enumerate(pts):
        a,b=pts[max(i-1,0)],pts[min(i+1,len(pts)-1)]
        axis=(b-a).normalized()
        if i==0:x,z=basis(a,b)
        z=axis.cross(x).normalized()
        x=z.cross(axis).normalized()
        rings.append([p+r*(x*cos(j*tau/sides)+z*sin(j*tau/sides)) for j in range(sides)])
    skin(rings,c,stone)

def rosette(x,y,z,r,d,col,stone='lime',sides=64,scallop=0):
    thread([(x+(r+scallop*cos(12*a))*cos(a),y+(r+scallop*cos(12*a))*sin(a),z) for a in [i*tau/sides for i in range(sides+1)]],d,col,stone,8)

def jewel(p,r,c,mat='glaze',n=7):
    x,y,z=p
    a,b,d=r
    rows=[]
    for j in range(1,5):
        t=pi*(j/5-.5)
        rows.append([(x+a*sin(k*tau/n+t*.23)*cos(t),y+b*sin(t),z+d*cos(k*tau/n+t*.23)*cos(t)) for k in range(n)])
    skin(rows,c,mat,caps=False,sharp=True)
    # A single apex per face prevents zero-area quads at the two poles.
    for i in range(n):
        k=(i+1)%n
        polygon([(x,y-b,z),rows[0][k],rows[0][i]],c,mat)
        polygon([(x,y+b,z),rows[-1][i],rows[-1][k]],c,mat)

def drum(p,r,h,col,mat='lime',end=1,n=20):
    x,y,z=p
    rod((x,y,z),(x,y+h,z),r,col,mat,r*end,n)

def arch(x,h,z,r,rise,w,d,col,stone='lime',steps=25,point=0):
    # Individually cut voussoirs, deep soffits and a projecting keystone.
    def path(t,v,depth):
        a=pi*(t-.5)
        return (x+(r+w*v)*sin(a),h+(rise+w*v)*cos(a)+point*(1-abs(sin(a))),z+depth)
    for j in range(steps):
        c=dye(col,rng.uniform(.81,1.09))
        key=abs(j*2+1-steps)<.1
        offset=rng.uniform(-.035,.019)
        rows=[]
        for t in [(j+.015)/steps,(j+.985)/steps]:
            rows.append([path(t,v,zz) for v,zz in [(0,-d),(1,-d),(1,.02+offset),(.875,.063+offset),(.11,.066+offset),(0,offset)]])
        if key:
            rows=[[V(v)+V((0,.019,.072)) for v in row] for row in rows]
        skin(rows,c,stone,sharp=True)

def column(p,q,r,pattern,sides=32,segments=25,colour=warm,mode='bone'):
    # Pairs of counterrotating flutes die away into the shaft, then
    # separate at the capital. A concave fillet remains under each arris.
    p,q=V(p),V(q)
    side,depth=basis(p,q)
    rows=[]
    phase=rng.random()*tau
    for j in range(segments+1):
        t=j/segments
        v=t*(len(pattern)-1)
        k=min(len(pattern)-2,int(v))
        s=v-k
        w=pattern[k]*(1-s)+pattern[k+1]*s
        ring=[]
        for i in range(sides):
            a=i*tau/sides
            if mode=='bone':
                lobe=.044*cos(5*a+1.42*t)+.013*cos(9*a+3*t)
                lobe+=.094*cos(a*3+3*t)*abs(2*t-1)**3
                lobe-=.076*max(0,cos(4*a-2*t))**7
            else:
                lobe=.094*abs(cos(4*a+2*t*pi))+.094*abs(cos(4*a-2*t*pi))-.111
                lobe+=.046*cos(8*a+phase)*(1-t)
            chip=exp(-((t-.055)/.048)**2)*(.06*max(0,cos(a*5+phase)))
            radius=r*w*(1+lobe-chip+.0031*cos(19*a+phase+69*t))
            ring.append(p.lerp(q,t)+radius*(side*cos(a)+depth*sin(a)))
        rows.append(ring)
    skin(rows,colour)
    return rows

def booklet(x,y,z,w,h,phrase,mat='metal',tone=honey,depth=.026):
    # Convert original lettering to solid raised lines at authoring time.
    font=bpy.data.curves.new(phrase,'FONT')
    font.body=phrase
    font.align_x='CENTER'
    font.align_y='CENTER'
    font.resolution_u=3
    font.extrude=depth/h
    font.bevel_depth=.009
    font.bevel_resolution=0
    ob=bpy.data.objects.new(phrase,font)
    scene.collection.objects.link(ob)
    bpy.context.view_layer.update()
    geo=ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    scale=min(w/max(ob.dimensions.x,.001),h/max(ob.dimensions.y,.001))
    points=[(x+v.co.x*scale,y+v.co.y*scale,z+v.co.z*scale) for v in geo.vertices]
    push(points,[tuple(f.vertices) for f in geo.polygons],tone,mat)
    bpy.data.objects.remove(ob,do_unlink=True)
    bpy.data.curves.remove(font)

def witness(*args):
    Figure(push,*args)

def door(x,width,h,label,number,glory=False):
    c=slate if glory else (.124,.205,.206)
    mat='bronze'
    block(x,h*.5,.778,width,h,.17,dye(c,.682),mat)
    for s in [-1,1]:
        u=x+s*width*.251
        block(u,h*.5,.919,width*.491,h-.103,.12,c,mat)
        for j in range(9):
            y=.181+j*(h-.311)/9
            block(u,y,.991,width*.467,.028,.039,dye(c,1.61),mat)
            for k in [-1,1]:
                jewel((u+k*width*.209,y+.139,1.012),(.042,.043,.039),honey,'metal',6)
        for k in [-1,1]:
            block(u+width*.232*k,h/2,1.006,.057,h-.09,.068,dye(c,1.422),mat)
        beam((x+s*.174,1.115,1.119),(x+s*.174,1.831,1.108),.053,.064,honey,'metal')
        for y in [1.15,1.796]:rod((x+s*.174,y,.961),(x+s*.174,y,1.116),.063,umber,'metal')
    for i in range(6):
        text=(['PAX','LUX','SPES','AMOR','FIDE','VITA','GLORIA'] if glory else ['HORA','TENEBRAE','SILENTIUM','PASSIO','VERITAS','ECCE HOMO','VIA'])[ (i+number)%7]
        booklet(x,h*(.414+i*.081),1.027,width*.788,h*.054,text,'bronze',(.398,.544,.421))
    booklet(x,h*.915,1.041,width*.852,h*.06,label,'metal',honey)

# The west portico. The lower six struts support the upper bone gallery.
zone('Passion')
for s in [-1,1]:
    for j,(x,h,d,top,depth,r) in enumerate([(4.69,13.272,7.731,3.81,5.53,.875),(10.483,13.083,7.31,8.269,5.43,1.02),(16.28,12.89,6.25,13.405,5.32,1.19)]):
        pos=(s*x,-.037,d)
        end=(s*top,h,depth)
        rows=column(pos,end,r,[1.335,1.059,.89,.777,.716,.69,.701,.71,.743,.88,1.114,1.395],44,66,dye(snow,1-j*.061))
        for i in [0,9,17,27,35]:
            thread([row[i] for row in rows[:16]],.049,warm,sides=6)
        for k in [0,2,6,10,16,21,28,33,38]:
            a=rows[43][k]
            thread([a,rows[49][k],rows[60][k],rows[65][k]],.067,snow)
        # The tendon forks toward an adjacent load point.
        column(V(pos).lerp(V(end),.748),(s*(top+(-1)**j*1.923),h,depth-1.08),.419,[1.03,.675,.621,.773,1.12],18,14,ash)
        for i in range(3):
            drum((s*x,.046+.129*i,d),r*(1.307-.042*i),.113,ash if i==0 else warm,end=.957,n=19)
    beam((s*15.744,12.773,4.202),(s*14.81,13.858,4.211),3.26,5.051,ash)
    beam((0,13.485,3.477),(s*16.18,13.436,3.477),1.096,6.115,warm)
    beam((0,12.982,6.358),(s*15.68,12.941,6.358),.364,.79,snow)
    beam((0,13.962,6.483),(s*16.008,13.912,6.483),.182,.429,ivory)
    # Jointed triangular pediment with a continuous soffit.
    a=V((s*16.289,14.709,5.335))
    b=V((0,26.611,5.335))
    for k in range(19):
        u,v=(k+.006)/19,(k+.995)/19
        beam(a.lerp(b,u),a.lerp(b,v),1.235,4.032,dye(snow,rng.uniform(.827,1.09)))
        p=a+V((0,.413,1.897))
        q=b+V((0,.413,1.897))
        beam(p.lerp(q,u),p.lerp(q,v),.297,.51,warm)
    beam((s*15.998,14.34,7.318),(0,25.977,7.318),.151,.191,ash)
    for i in range(9):
        t=i/8
        x=1.567+1.431*i
        h=26.372-x*.729
        foot=V((s*(x+.166*sin(i*2)),14.234,6.139))
        top=V((s*(x-.393),h,6.284))
        column(foot,top,.391+.047*sin(2*i),[1.586,1.141,.821,.651,.616,.681,.772,.884,1.32,1.79],24,23,snow)
        drum((foot.x,13.992,foot.z),.753,.367,ash,end=.76,n=13)
        if i%3==1:
            beam((foot.x,13.816,6.587),(foot.x,14.313,6.587),3.582,1.502,warm,end=.842)
    for k in range(15):
        x=1.216+.94*k
        beam((s*x,12.993,.769),(s*x,12.851,6.216),.262,.406,dye(umber,.747))
    for j in range(2):
        at=4.863+6.2*j
        # Each group stands on a tapered plinth carried by a fan of brackets.
        for y in [3.092,7.865]:
            d=2.39 if j else 2.111
            block(s*at,y,1.949,4.259,.315,d,warm,taper=1.156)
            for shift in [-1.431,0,1.431]:
                beam((s*at+shift*.78,y-1.148,1.082),(s*at+shift,y-.109,2.198),.359,.436,ash,end=1.574)
    door(9.426*s,4.352,6.238,'PASSIO' if s<0 else 'VERITAS',int(s+1))
    for x in [3.694,6.92,11.952,14.34]:
        block(s*x,4.071,.866,.677,8.202,.987,ash)
        for k in range(9):
            block(s*x,.454+k*.891,1.302,.741,.844,.348,dye(warm,rng.uniform(.759,1.046)))
    beam((s*2.839,6.718,1.08),(0,8.923,1.08),.675,1.618,warm)
    beam((s*2.839,6.718,1.881),(0,8.923,1.881),.151,.309,ivory)
zone('Calvary')
beam((0,25.397,5.443),(0,32.902,5.443),.691,.852,ivory)
beam((-2.122,30.675,5.443),(2.122,30.675,5.443),.664,.684,snow)
for s in [-1,1]:
    beam((s*1.53,25.817,5.602),(0,27.871,5.602),.832,.914,ash,end=.661)
block(0,13.516,6.971,13.071,.822,.948,ash)
for y in [13.101,13.924]:
    block(0,y,7.455,13.212,.087,.158,snow)
booklet(0,13.502,7.458,12.113,.54,'IESVS  NAZARENVS',tone=honey)
for i in [-1,0,1]:
    block(0,9.176+.241*i,2.467,5.315+i*.27,.244,3.547+i*.204,ash if i else snow)
procession(push)
for j,(x,y,d,h,a,b,pose,tone,hood) in enumerate([
    (-11.794,8.047,2.362,3.637,.476,.221,'veil',snow,True),
    (-10.418,8.046,1.878,3.249,-.444,.394,'kneel',umber,True),
    (-5.002,8.038,2.661,3.919,.341,.473,'book',ash,True),
    (5.046,8.021,2.256,3.615,-.318,.761,'kneel',warm,False),
    (10.716,8.042,2.278,3.186,-.788,.258,'carry',ash,False),
    (11.973,8.042,2.063,3.593,-.394,.03,'book',snow,False),
    (-4.883,3.261,2.571,3.737,.176,.305,'veil',ivory,True),
    (4.869,3.261,2.469,3.938,-.19,.449,'book',ash,False)]):
    witness((x,y,d),h,a,b,pose,tone,hood)
for sign in [-1,1]:
    block(11.098*sign,4.072,2.533,4.326,.376,1.237,warm)
    for j in range(3):
        witness((11.098*sign+1.239*(j-1),3.289,1.985),2.788+j*.139,.474*(1-j)-sign*.328,.221+.201*j,'book' if j%2 else 'pray',ash if j!=1 else snow,False)
    for j in range(3):
        witness(((3.446+j*2.711)*sign,14.02,3.991),3.422-j*.398,-sign*.286,.17+.088*j,'praise' if j==1 else 'book',warm,j==2)
# Framing colonnettes and the window rim behind the gallery.
for r in [5.922,6.111,6.39]:
    rosette(0,18.87,1.207,r,.131,snow,sides=85)
for i in range(18):
    u=tau*i/18
    beam((.983*cos(u),18.87+.983*sin(u),1.377),(5.919*cos(u),18.87+5.919*sin(u),1.377),.095,.21,ivory,end=2)

region='South'
zone('Mercy')
palette=[teal,blue,ivory,honey,wine]
words=['AIGUA','PAU','SERVEI','PA','ESPERIT','AMOR','VIDA']
for s in [-1,1]:
    for j,u in enumerate([5.116,8.981,12.813]):
        x=s*u
        door(x,3.039,5.74,words[3+(j+1)*s],j,True)
        for off in [-1,1]:
            block(x+off*1.735,3.131,1.193,.381,6.29,.749,ash)
            drum((x+off*1.69,.372,1.746),.236,5.331,ivory,end=.864)
            for y in [.184,.373,5.601,5.742]:
                drum((x+off*1.69,y,1.746),.319,.128,honey if y==.373 else ash,n=14)
        arch(x,5.777,1.716,1.53,1.729,.417,.668,snow,steps=17,point=.336)
        for k in range(11):
            a=pi*(k-5)/11
            beam((x,5.82,1.424),(x+1.531*sin(a),5.869+1.839*cos(a),1.424),.039,.086,honey,'metal',1.64)
        for k in range(3):
            rosette(x,6.476,1.534,.491-.129*k,.048,ivory if k%2==0 else honey,'lime' if k!=1 else 'metal',26)
    # Bronze side leaves of the open central gate lie folded into the reveals.
    block(s*2.727,2.78,1.649,.194,5.591,2.741,slate,'bronze')
    for i in range(9):
        beam((s*2.606,.437+i*.584,.371),(s*2.606,.437+i*.584,2.996),.057,.082,honey,'metal')
    for j in range(4):
        beam((s*2.649,5.718,1.386+.293*j),(0,8.331+.214*j,1.386+.293*j),.376,.341,snow)
block(0,8.991,1.601,6.973,.982,1.816,ash)
for y in [8.548,9.444]:
    block(0,y,2.494,7.092,.109,.251,snow)
    block(0,y,2.632,6.927,.041,.062,honey,'metal')
booklet(0,8.984,2.519,5.237,.548,'PARE NOSTRE',tone=honey)
zone('Beatitudes')
# Eight interior columns at the line of the four bell towers.
for i,x in enumerate([-14.11,-10.788,-7.101,-3.624,3.624,7.101,10.788,14.11]):
    a=V((x,.024,2.671))
    b=V((x*.983,29.712,1.107))
    rows=column(a,b,.641,[1.253,1,.884,.841,.871,.779,.826,.948,.968,1.049,1.247,1.771],48,55,ash,'helix')
    for y in [.12,.26,.88,1.061,8.13,26.66]:
        u=a.lerp(b,y/29.71)
        drum(u,.918 if y<1.1 else .793,.138,honey if y==.88 else warm, end=.921)
    for v in [-1,1]:
        beam((x*.984,24.717,1.516),(x*.991+v*2.043,30.041,1.151),.476,.531,snow,end=1.336)
    if i not in (3,4):
        block(x,9.116,3.374,1.363,.381,1.421,ivory,taper=1.364)
        witness((x,9.304,3.552),2.862+.472*cos(i),-.316 if x>0 else .263,.21,'angel_book' if i%2 else 'angel_pray',snow if i%2 else warm,i%3==1)
zone('Gifts')
for s in [-1,1]:
    for i,x0 in enumerate([4.15,9.4,15.66]):
        x=s*x0
        h=17.575-i*1.081
        p=V((x,.861,7.55))
        q=V((x*.951,h,6.729))
        rows=column(p,q,.912+.12*i,[1.076,.981,.788,.786,.761,.737,.699,.742,.783,.935,1.16,1.348],64,66,snow,'helix')
        # One continuous lathed base, with the flutes seated inside the neck.
        base_radius=1.308+.16*i
        profile=[(-.049,1.019),(.112,1.019),(.146,1.005),(.19,.988),(.207,.968),(.237,.968),(.246,.993),(.299,.993),(.314,.948),(.438,.948),(.497,.925),(.536,.894),(.594,.897),(.641,.954),(.689,.969),(.737,.958),(.764,.915),(.831,.917),(.86,.961),(.953,.961),(.987,.944)]
        rows_base=[[(x+base_radius*w*sin(k*tau/40),y,7.55+base_radius*w*cos(k*tau/40)) for k in range(40)] for y,w in profile]
        skin(rows_base,ash)
        drum((x,.319,7.55),base_radius*.957,.051,honey,'metal',.992,n=40)
        for j in range(8):
            thread([row[(j*8-1)%64] for row in rows[5:58]],.031,dye(snow,.871))
        for j in range(4):
            for turn in [-1,1]:
                u=j*pi*.5
                v=u+.671*turn
                a=p.lerp(q,.789)
                b=q+V((cos(v)*2.447,2.585,sin(v)*2.347))
                column(a,b,.356,[1.128,.899,.756,.661,.829,1.216],14,14,snow,'helix')
        for j in range(3):
            y=h-1.527+.374*j
            cx,cy,cz=p.lerp(q,y/h)
            drum((cx,y,cz),1.109+.142*j,.237,honey if j==1 else warm,'metal' if j==1 else 'lime',1.077)
            for k in range(20):
                u=k*tau/20+j*.153
                radius=1.091+.156*j
                jewel((cx+radius*sin(u),y+.103,cz+radius*cos(u)),(.171,.219,.148),palette[(k+i+j)%5])
# A split central pier spans the processional route. The two legs meet
# high above the lintel so that a visitor can walk through at street level.
for s in [-1,1]:
    column((s*4.113,9.773,7.188),(0,19.74,7.221),.672,[1,.676,.611,.622,.739,1.173],28,22,ivory,'helix')
column((0,19.427,7.183),(0,29.76,4.629),.741,[.913,1.051,.661,.741,.962,1.709],36,24,ivory,'helix')
for i,x in enumerate([-18.9,-12.305,-6.34,0,6.34,12.305,18.9]):
    y=13.18-abs(x)*.19
    r=3.176 if i!=3 else 4.234
    for j in range(3):
        arch(x,y-j*.26,7.559+j*.391,r+.323*j,5.918+j*.493,.408,1.154,warm if j!=1 else snow,steps=25,point=1.938)
    for side in [-1,1]:
        u=x+side*r
        if abs(u)>17:
            column((u*.949,.029,5.182),(u,y,7.029),.605,[1.5,.944,.824,.691,.773,.942,1.604],21,24,ash)
        # Gather every archivolt into a stepped springer. The outer
        # pair braces the overhang back to the corner pier.
        toe = sgn = -1 if u < 0 else 1
        toe *= min([4.15,9.4,15.66,22.076],key=lambda v:abs(v-abs(u)))
        spring=V((toe*.967,y-3.75,6.861 if abs(u)<17 else 6.272))
        column(spring,(u,y-.125,7.332),.553,[.983,.758,.754,.784,1.602],21,14,warm,'helix')
        for j in range(3):
            dest=V((u+side*(.178+j*.329),y-.257*j+.086,7.218+j*.391))
            source=spring.lerp((u,y-.125,7.332),.518)
            column(source,dest,.261,[1.242,.712,.701,1.381],15,12,snow)
            drum((dest.x,dest.y-.371,dest.z),.413,.303,ash,end=1.12,n=13)
        if abs(u)>17:
            beam((u,y,7.292),(sgn*21.618,y,.526),.453,.437,warm)
            for t in [-1,1]:
                thread([(u+t*.236,y-.176,7.31),(u+t*.211,y+.12,4.177),(sgn*21.618+t*.233,y-.163,.526)],.139,snow)
    # Ruled vaults. The ceramic bosses under the canopies remain visible
    # from the floor as the visitor walks from one bay to the next.
    rows=[]
    for j in range(23):
        t=j/22
        row=[]
        for k in range(31):
            u=k/15-1
            z=.612+t*6.99
            row.append((x+u*r,y+7.443*(1-abs(u)**1.4)**.622+1.16*sin(pi*t)*(1.09-.61*cos(4*pi*u)),z))
        rows.append(row)
    skin(rows,ash,closed=False)
    for j in range(1,23,4):
        thread(rows[j],.091,ivory)
    for k in [2,7,12,15,18,23,28]:
        thread([row[k] for row in rows],.082,warm)
    for j in range(17):
        t=j/16
        a=pi*(t-.5)
        for k in range(3):
            d=r+.548+k*.202
            jewel((x+d*sin(a),y+(6.453+k*.118)*cos(a)+1.817*(1-abs(sin(a))),8.222+.056*k),(.109,.176,.134),palette[(k+j+2*i)%5])
zone('Radiance')
# A recessed solar rose mounted in front of the central opening. Each
# pierced ray has a folded blade and a separate gilded edge.
for r,w,z in [(5.739,.189,3.157),(5.217,.127,3.372),(4.901,.211,3.627),(1.937,.146,3.916),(1.374,.186,4.021)]:
    rosette(0,19.716,z,r,w,snow,sides=120)
for i in range(36):
    a=i*tau/36
    def sun(r,t,d):
        b=a+t
        return V((r*sin(b),19.716+r*cos(b),d))
    beam(sun(1.091,0,4.383),sun(5.279,.046,3.483),.098,.164,honey,'metal',1.481)
    r=6.673+2.448*(i%2)+.944*cos(3*a)
    polygon([sun(4.812,-.084,3.619),sun(4.812,.089,3.619),sun(r,.018,2.274)],ivory)
    polygon([sun(4.812,-.084,3.619),sun(5.291,0,4.32),sun(r,.018,2.274)],warm)
    polygon([sun(4.812,.089,3.619),sun(5.291,0,4.32),sun(r,.018,2.274)],snow)
    for j in range(5):
        jewel(sun(1.93+j*.581,.071+.013*cos(j),3.93-.114*j),(.151,.183,.089),palette[(i+j)%5])
# The luminous upper screen is composed of tapering lanterns. Different
# crowns alternate along the outline, leaving the bell openings exposed.
for j in range(-7,8):
    x=j*2.591
    foot=21.634-abs(j)*.641
    height=18.896-abs(j)*1.214+1.348*cos(j*pi)
    body=[1.315,1.166,1.019,.884,.881,.766,.749,.529,.236]
    rows=column((x,foot,4.012),(x*.953,foot+height,4.873),1.027,body,27,29,dye(snow,.96+.092*sin(j*4)),'helix')
    for k in range(5):
        thread([row[k] for row in rows],.041,snow)
    for k in range(8):
        y=foot+height-.911+k*.238
        rad=.352+.164*sin(k*pi/7)
        for i in range(10):
            a=i*tau/10+.123*k
            jewel((x*.953+rad*cos(a),y,4.873+rad*sin(a)),(.154,.216,.156),palette[(j+i+k)%5])
    drum((x*.953,foot+height+.841,4.873),.219,.891,honey,'metal',.116)
for i,s in enumerate([-1,1]):
    for j in range(7):
        x=s*(1.33+2.583*j)
        y=25.718-.613*j+.412*cos(j)
        for k in range(7):
            u=k*tau/7
            jewel((x+.852*cos(u),y+.599*sin(u),5.837+.217*sin(4*u)),(.822,.863,.689),ivory if k%2 else snow,'lime',11)
        jewel((x,y,6.39),(.609,.579,.611),honey,'metal')
booklet(0,24.756,7.048,8.977,1.151,'GLÒRIA',tone=honey,depth=.11)
beam((0,40.127,4.716),(0,46.889,4.716),.554,.737,ivory)
beam((-2.093,44.624,4.716),(2.093,44.624,4.716),.518,.771,snow)

for (side,part,stone),(pos,faces,colors) in pieces.items():
    name=part+' · '+stone
    folder=bpy.data.collections.get(side)
    if not folder:
        folder=bpy.data.collections.new(side)
        scene.collection.children.link(folder)
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(pos,[],faces)
    attr=mesh.color_attributes.new('Tint','FLOAT_COLOR','POINT')
    values=np.ones((len(pos),4),'f4')
    values[:,:3]=colors
    attr.data.foreach_set('color',values.ravel())
    mesh.validate()
    mesh.update()
    ob=bpy.data.objects.new(name,mesh)
    ob['stone']=stone
    ob['part']=part
    folder.objects.link(ob)
    ob.location.x=26 if side=='South' else -26
    mesh.polygons.foreach_set('use_smooth',np.ones(len(mesh.polygons),'?'))
scene.display.shading.color_type='VERTEX'
scene.display.shading.show_cavity=True
scene.display.shading.cavity_type='BOTH'
scene.display.shading.light='STUDIO'
bpy.ops.wm.save_as_mainfile(filepath=str(root/'blender/Fronts.blend'),compress=True)
scene.render.engine='BLENDER_WORKBENCH'
(root/'.local/other').mkdir(exist_ok=True,parents=True)
scene.render.resolution_x=1200
scene.render.resolution_y=775
scene.render.resolution_percentage=100
scene.display.render_aa='8'
bpy.ops.object.camera_add()
cam=bpy.context.object
scene.camera=cam
for i,(x,h,z,aim,width) in enumerate([(-26,5.6,-43,14.,28.),(26,3.8,-44,18.,24.),(-26,11.39,-8.98,11.14,30.),(-22.49,11.923,-10.32,11.046,37.),(35.4,10.58,-6.13,10.911,15.5),(-26.768,12.089,-6.611,12.072,67.)]):
    cam.location=(x,z,h)
    cam.rotation_euler=(V((-26 if i==3 else x,-4.,aim))-cam.location).to_track_quat('-Z','Y').to_euler()
    cam.data.lens=width
    scene.render.filepath=str(root/f'.local/other/cartoon{i}.png')
    bpy.ops.render.render(write_still=True)
