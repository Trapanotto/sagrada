"""Author the three figures in a common metre-scale niche, independently of the visitor.
Run with Blender 4.5 LTS. Source casts from Lincoln 3D Scans are cached outside the repository.
Coordinates in the control cages below are right, up, forward, converted once on mesh creation.
"""
from pathlib import Path
import bpy, bmesh, os, hashlib, urllib.request
import numpy as np
from math import pi, sin, cos, exp, tau
from mathutils import Vector
root=Path(__file__).resolve().parents[1]
cache=root/'.local/carvers'
cache.mkdir(exist_ok=True,parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
sources={
 'queen-margaret':('queen+margaret+LCNUG1927+656','ab60984e3497cab82dcef48073d007dc02bf23ffaad2f998ca6f64d0dd17b736'),
 'tennyson-bust-marble':('tennyson%2Bbust%2Bmarble%2B2','45d3cde2491169b695eb095ef035a4c5adf3b96a926c413d29045834eb38413f'),
 'head-of-a-sleeping-child':('sleeping-boy','ff85ac3cc9116d82229a4f29ced71a5e7a307aa40abd5dcdee0495e557f2f199')
}
def collection(name):
    global group
    group=bpy.data.collections.new(name)
    scene.collection.children.link(group)

def activate(ob):
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    bpy.context.view_layer.objects.active=ob

def sculpt(name,v,faces,tone=1,ratio=.18,orient=False):
    data=bpy.data.meshes.new(name)
    if isinstance(faces,np.ndarray):
        p=np.array(v,dtype='f4')
        data.vertices.add(len(p))
        data.vertices.foreach_set('co',p[:,[0,2,1]].__mul__([1,-1,1]).astype('f4').ravel())
        data.loops.add(faces.size)
        data.loops.foreach_set('vertex_index',np.ascontiguousarray(faces,'i4').ravel())
        data.polygons.add(len(faces))
        data.polygons.foreach_set('loop_start',np.arange(0,faces.size,faces.shape[1],dtype='i4'))
        data.update(calc_edges=True)
    else:
        data.from_pydata([(x,-z,y) for x,y,z in v],[],faces)
    ob=bpy.data.objects.new(name,data)
    group.objects.link(ob)
    if orient:
        bm=bmesh.new()
        bm.from_mesh(data)
        bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:])
        bm.to_mesh(data)
        bm.free()
    data.polygons.foreach_set('use_smooth',np.ones(len(data.polygons),'?'))
    data.update()
    ob['tone']=tone
    ob['ratio']=ratio
    return ob

def cast(name,key,reshape):
    slug,sha=sources[key]
    src=cache/(key+'.stl')
    if not src.exists():
        urllib.request.urlretrieve('https://s3-eu-west-1.amazonaws.com/lincoln-3d-project/'+slug+'.stl',src)
    if hashlib.sha256(src.read_bytes()).hexdigest()!=sha:
        raise RuntimeError('Unexpected cast data for '+key)
    bpy.ops.wm.stl_import(filepath=str(src))
    ob=bpy.context.object
    data=ob.data
    v=np.empty(len(data.vertices)*3,'f4')
    data.vertices.foreach_get('co',v)
    tri=np.empty(len(data.polygons)*3,'i4')
    data.loops.foreach_get('vertex_index',tri)
    bpy.data.objects.remove(ob,do_unlink=True)
    bpy.data.meshes.remove(data)
    v=v.reshape((-1,3))
    tri=tri.reshape((-1,3))
    v=(v-(v.min(axis=0)+v.max(axis=0))/2)*[1,-1,-1]
    p,mask=reshape(*v.T)
    tris=tri[mask[tri].all(axis=1)]
    if key=='head-of-a-sleeping-child': tris=tris[:,::-1]
    selected,ix=np.unique(tris.ravel(),return_inverse=True)
    ob=sculpt(name,p[selected],ix.reshape(-1,3),1.021 if key=='head-of-a-sleeping-child' else 1.124,.189 if key=='head-of-a-sleeping-child' else .123)
    ob['source']='https://www.lincoln3dscans.co.uk/lincoln-3d-scans/2018/7/3/'+key
    return ob

def rot(x,y,z,rx,ry,rz,origin):
    # Tilt, turn, then cant around the local chin/neck junction.
    a,b,c=x,y*np.cos(rx)-z*np.sin(rx),y*np.sin(rx)+z*np.cos(rx)
    u,v,w=a*np.cos(ry)+c*np.sin(ry),b,c*np.cos(ry)-a*np.sin(ry)
    return np.column_stack([origin[0]+u*np.cos(rz)-v*np.sin(rz),origin[1]+u*np.sin(rz)+v*np.cos(rz),origin[2]+w])

def blend(t):
    t=np.clip(t,0,1)
    return t*t*(3.-2.*t)

def virgin(x,y,z):
    neck=blend((y+.38)/.86)
    mantle=blend((-y-.446)/1.24)
    x=(x+.095)*(.39-.117*mantle)
    d=.396*z-.109*mantle
    h=(y-.086)*.404+.049*mantle*np.sin(9*x+.561)
    # Set the gaze on the cradle and draw the shoulders back under the veil.
    return rot(x,h,d,.313*neck,-.263*neck-.109,.145*neck,(.487,2.081,.24)),y>-1.597

def guardian(x,y,z):
    w=blend((y+.15)/.83)
    # Recut the jawline, brow and cheek planes in the transferred marble.
    x=x*(.319+.049*w)
    d=z*.367-.093*(1-w)+.018*np.sin(11*x)*np.exp(-((y-.834)/.41)**2)
    h=(y-.38)*.379-.056
    return rot(x,h,d,.562*w,.628,-.145,(-.634,2.792,.118)),y>-.524

def sleeping(x,y,z):
    # Crop the cast to the child's profile and its cushion. The lower
    # backing and relief on the original base disappear into the wrap.
    u=-(x-.18)*.569
    h=(y-.035)*.557
    d=z*.57-.045*blend((-.058-z)/.102)
    # Roll the cropped edges of the carved pillow back into the linen.
    roll=np.maximum.reduce([blend((x-.59)/.132),blend((-y-.21)/.119),blend((-x-.111)/.12)])
    d-=.213*roll
    h+=.105*roll
    u*=1-.22*roll
    mask=(x>-.214)&(x<.688)&(y>-.329)&(z>-.144)
    return rot(u,h,d,-.528,.092,.341,(-.094,1.672,1.084)),mask

def grid(name,nu,nv,fn,tone=.96,ratio=.15,closed=False,volume=False):
    stride=nu if closed else nu+1
    pts=[fn(u/nu,v/nv) for v in range(nv+1) for u in range(stride)]
    faces=[]
    for j in range(nv):
        for i in range(nu):
            a=j*stride+i
            b=j*stride+(i+1)%stride
            faces.append((a,b,b+stride,a+stride))
    if closed and volume:
        faces.extend([tuple(range(nu-1,-1,-1)),tuple(range(nv*stride,(nv+1)*stride))])
    return sculpt(name,pts,faces,tone,ratio,volume)

def spline(keys,t):
    m=len(keys)-1
    s=min(m,max(0,t*m))
    j=min(m-1,int(s))
    u=s-j
    a,b,c,d=keys[max(0,j-1)],keys[j],keys[j+1],keys[min(m,j+2)]
    return b+.5*u*((c-a)+u*((2*a-5*b+4*c-d)+u*(3*(b-c)+d-a)))

def cord(name,path,r,tone=1,polys=10,steps=0,ratio=.26):
    pts=[Vector(p) for p in path]
    radii=[r]*len(pts) if type(r) in [float,int] else r
    n=steps or max(9,len(pts)*2)
    rings=[]
    x=Vector((1,0,0))
    for j in range(n+1):
        t=j/n
        p=spline(pts,t)
        tangent=(spline(pts,t+.0002)-spline(pts,t-.0002)).normalized()
        if abs(x.dot(tangent))>.998:x=Vector((0,0,1))
        y=tangent.cross(x).normalized()
        x=y.cross(tangent).normalized()
        rings.append((p,x,y,spline(radii,t)))
    def at(u,t):
        p,x,y,r=rings[round(t*n)]
        return p+(cos(u*tau)*x+sin(u*tau)*y)*r
    return grid(name,polys,n,at,tone,ratio,True,True)

def hem(label,point,side,width,shade):
    cord(label,[point(i/80,side) for i in range(81)],width,shade,8,96,.36)

def panel(name,rails,tone=.91,load=.035,trim=False,vol=.027):
    # A woven panel with four to nine independent control rails and two
    # nested fold scales. Rails are not required to be parallel.
    curves=[[Vector(p) for p in row] for row in rails]
    def point(u,v):
        p=spline([spline(row,u) for row in curves],v)
        k=tau*(v*3.18+.19*cos(4*u-3*v)+.14*sin(7*u+3*v))
        ridge=load*(sin(k)+.27*cos(2*k)+.215*sin(37*v+6*u)+.157*cos(3*k+4*u))*sin(pi*u)**.7
        p.z+=ridge
        p.y-=.43*ridge+.082*sin(pi*u)
        return p
    ob=grid(name,79,54,point,tone,.168)
    if vol:
        solid=ob.modifiers.new('Returned edge','SOLIDIFY')
        solid.thickness=vol
        solid.offset=-.4
    if trim:
        hem(name+' • piping',point,0,.017,tone*1.15)

        hem(name+' • return',point,1,.013,tone*1.07)
    return ob

def dress(name,sections,shade,folds):
    sections=[Vector(k[:3]) for k in sections], [Vector(k[3:]) for k in sections]
    def surface(u,v):
        x,y,z=spline(sections[0],v)
        a,b,t=spline(sections[1],v)
        angle=tau*u
        # Each seam follows its own fall line to the floor. Keep the
        # undercut on one bank and a shallow slope on the other.
        r=1
        for offset,drift,spread,depth,turn in folds:
            dist=(angle-offset-drift*v-turn*sin(v*pi)+pi)%tau-pi
            w=spread*(.32+.72*(1-v)+.27*sin(4*v+offset))
            r+=depth*(.64+.36*cos(v*3.5+offset))*(.67*exp(-((dist+w)/(w*1.72))**2)-exp(-((dist-.34*w)/(w*.643))**2))
        weight=sin(3.16*v)
        r+=.023*sin(9*angle+6*v)+.022*cos(6*angle-3*v)+weight*.016*cos(23*angle+5*v)
        y+=.084*weight*sin(2*angle+3*v)+.039*(1-v)**4*sin(7*angle+t)
        return x+a*r*sin(angle+t),y,z+b*r*cos(angle+t)
    grid(name,189,103,surface,shade,.137,True,True)
collection('01 • Maria')
cast('Maria • Inclined gaze','queen-margaret',virgin)
dress('Maria • Seated robe',[
 (.452,.019,.093,.714,.756,.19),(.481,.147,.123,.726,.809,.115),
 (.567,.52,.193,.619,.693,-.01),(.566,.823,.338,.602,.733,-.112),
 (.51,1.063,.318,.594,.645,-.159),(.488,1.322,.103,.476,.526,-.014),
 (.473,1.56,.134,.51,.484,.081),(.45,1.751,.11,.401,.268,.066),(.43,1.922,.046,.192,.197,.021)
 ],.89,[(-1.4,.13,.12,.247,-.28),(-1.05,-.1,.16,.16,.14),(-.49,-.5,.195,.182,-.16),(-.13,-.38,.111,.29,-.25),(.32,-.11,.221,.22,-.33),(.6,.33,.141,.284,.057),(.822,.142,.114,.176,.061),(1.45,.046,.162,.187,-.26),(2.,.16,.181,.277,.072)])
panel('Maria • Mantle at knee',[
 [(-.18,.752,.692),(.069,.277,.935),(.357,.189,1.042),(.948,.412,.933),(1.13,1.442,.37)],
 [(-.13,.844,.824),(.164,.527,1.107),(.499,.497,1.119),(.927,.695,1.02),(1.076,1.583,.425)],
 [(-.182,.979,.847),(.196,.728,1.134),(.61,.689,1.147),(.98,.843,.944),(1.064,1.61,.445)],
 [(-.125,1.306,.586),(.24,.97,1.122),(.642,.913,1.156),(.921,.995,.932),(.981,1.723,.439)]],1.002,.051)
panel('Maria • Cape',[
 [(-.265,1.312,.362),(.27,1.319,.619),(.746,1.377,.615),(.977,1.46,.38),(1.058,1.766,.044)],
 [(-.141,1.766,.387),(.186,1.569,.663),(.61,1.658,.657),(.841,1.862,.518),(.973,1.999,.114)],
 [(-.049,1.992,.213),(.248,1.824,.481),(.552,1.77,.539),(.772,1.843,.43),(.863,2.019,.203)],
 [(.098,2.138,.124),(.281,1.919,.416),(.52,1.865,.49),(.831,1.95,.361),(.936,2.047,.102)]],.852,.036)
# Unequal side returns of the veil, leaving the carved circlet visible.
panel('Maria • Return over shoulder',[
 [(.598,2.417,.396),(.826,2.242,.373),(.942,1.962,.421),(1.066,1.706,.423),(1.16,1.258,.418)],
 [(.62,2.444,.294),(.923,2.315,.295),(.993,2.084,.257),(1.178,1.804,.329),(1.202,1.093,.227)],
 [(.688,2.406,.158),(.998,2.371,.044),(1.112,1.991,.125),(1.201,1.537,.133),(1.223,.763,.284)],
 [(.543,2.424,-.131),(.987,2.181,-.122),(1.144,1.812,-.224),(1.167,1.42,-.133),(1.143,.413,.062)]],.895,.032)

collection('02 • Josef')
cast('Josef • Downturned profile','tennyson-bust-marble',guardian)
dress('Josef • Tunic',[
 (-.638,-.012,-.103,.618,.464,.153),(-.639,.17,-.083,.597,.522,.091),
 (-.666,.371,-.105,.541,.493,.022),(-.662,1.033,-.082,.44,.411,-.074),
 (-.747,1.549,-.115,.417,.354,-.067),(-.793,1.893,-.157,.358,.345,.122),
 (-.787,2.182,-.158,.427,.369,.19),(-.792,2.476,-.128,.524,.317,.144),
 (-.707,2.648,-.152,.308,.211,.062),(-.694,2.779,-.086,.188,.204,.081)
 ],.79,[(-1.36,.47,.139,.171,.41),(-.971,.515,.134,.265,.25),(-.71,.314,.111,.28,.17),(-.358,.041,.169,.28,.123),(-.031,.129,.149,.257,.016),(.184,-.112,.081,.252,-.066),(.617,-.22,.119,.226,-.241),(.935,-.317,.134,.228,-.32),(1.672,-.737,.182,.158,.13)])
panel('Josef • Folded cowl',[
 [(-1.264,2.378,.031),(-1.068,2.221,.335),(-.74,2.082,.327),(-.474,2.159,.27),(-.274,2.416,.086)],
 [(-1.24,2.543,.032),(-1.11,2.416,.293),(-.835,2.297,.396),(-.613,2.351,.301),(-.298,2.547,.153)],
 [(-1.143,2.702,.012),(-1.096,2.589,.221),(-.94,2.545,.317),(-.649,2.53,.324),(-.291,2.494,.049)],
 [(-.973,2.584,-.127),(-.951,2.657,.073),(-.85,2.645,.154),(-.625,2.538,.186),(-.428,2.593,.077)]],.928,.047)
panel('Josef • Diagonal cloak',[
 [(-1.144,2.423,-.107),(-1.301,2.023,.035),(-1.266,1.314,.15),(-1.274,.776,.294),(-1.216,.124,.471)],
 [(-1.069,2.537,.096),(-1.267,2.044,.243),(-1.285,1.364,.34),(-1.169,.711,.404),(-.857,.105,.628)],
 [(-1.026,2.532,.204),(-1.167,2.061,.363),(-1.012,1.352,.357),(-.932,.867,.487),(-.476,.094,.577)],
 [(-1.087,2.472,.209),(-1.045,2.176,.411),(-.912,1.659,.394),(-.674,.936,.421),(-.202,.203,.402)]],.814,.053)
panel('Josef • Cascade',[
 [(-1.238,2.477,-.014),(-1.14,1.876,.244),(-.847,1.284,.317),(-.474,.917,.419),(-.197,.66,.119)],
 [(-1.254,2.473,.015),(-1.149,1.957,.357),(-.909,1.636,.469),(-.46,1.324,.443),(-.19,.997,.128)],
 [(-1.201,2.364,.122),(-.977,1.982,.387),(-.735,1.781,.452),(-.379,1.497,.367),(-.194,1.162,.112)],
 [(-1.143,2.416,.117),(-1.03,2.131,.363),(-.733,1.849,.441),(-.412,1.662,.341),(-.204,1.419,.143)]],.84,.064)

collection('03 • Jesus')
cast('Jesus • Sleeping profile','head-of-a-sleeping-child',sleeping)
# A cushion behind the skull tucks into the supporting forearm.
dress('Linen • Pillow',[
 (-.086,1.009,.773,.24,.162,0),(-.119,1.29,.81,.487,.221,.11),
 (-.063,1.563,.761,.398,.179,.07),(-.085,1.741,.759,.398,.22,0),
 (-.04,1.859,.806,.264,.178,.05),(-.093,1.907,.682,.032,.015,.16)
 ],.923,[(-.75,.124,.214,.18,.2),(.28,-.46,.133,.246,-.001),(.903,-.365,.143,.2,-.18)])
# One folded wrapping around the full body. Sections lie along the
# shoulder–heel axis, with gathers running obliquely around the back.
def linen(u,t):
    a=u*tau
    x=-.322+1.333*t
    r=spline([.065,.207,.244,.268,.279,.275,.236,.223,.182,.085],t)
    k=pi*(8.3*t+.494*sin(a-3*t)+.4*cos(7*t+2*a))
    r*=1+.058*sin(k*2)+.019*cos(k*4)+.033*sin(4*a+6*t)
    h=1.245+.009*sin(11*t)-.202*t*t+.082*sin(3.4*t)
    return x,h+r*sin(a),.937+.074*sin(3.7*t)+r*cos(a)
grid('Linen • Folded swaddle',94,175,linen,1.094,.218,True,True)
for k in range(3):
    def seam(u,v):
        a=u*tau
        edge=.287+.231*k+.087*sin(a+2.22*k)
        t=edge+.14*v
        x,y,z=linen(u,t)
        d=.015+.029*(1-v)**2+.009*sin(v*9.64)
        return x,y+d*sin(a),z+d*cos(a)
    grid('Linen • Turnback',86,15,seam,.972,.26,True)
    hem('Linen • Selvage',seam,.017,.012,1.145)

for section in ('gesture.py','stable.py'):
    exec(compile((root/'blender'/section).read_text(encoding='utf-8-sig'),section,'exec'))

def preview():
    scene.render.engine='BLENDER_WORKBENCH'
    scene.display.shading.light='STUDIO'
    scene.display.shading.show_cavity=True
    scene.display.shading.cavity_type='BOTH'
    scene.display.shading.curvature_ridge_factor=1.1
    scene.render.resolution_x=900
    scene.render.resolution_y=980
    scene.render.resolution_percentage=100
    scene.display.render_aa='8'
    bpy.ops.object.camera_add()
    cam=bpy.context.object
    scene.camera=cam
    cam.data.type='ORTHO'
    cam.data.ortho_scale=3.7
    for i,angle in enumerate([0,-.748,.733]):
        cam.location=(9*sin(angle),-9*cos(angle)-.56,1.792)
        cam.rotation_euler=(pi/2,0,angle)
        scene.render.filepath=str(cache/('portrait%d.png'%i))
        bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(cam,do_unlink=True)

if os.environ.get('STUDY'):
    preview()
else:
    bpy.ops.wm.save_as_mainfile(filepath=str(root/'blender/Familia.blend'),compress=True)
