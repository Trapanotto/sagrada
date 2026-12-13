"""Sleeves and hands. The controls are in the same frame as familia.py."""
def sleeve(name,points,r,shade,seed):
    pts=list(map(Vector,points))
    frames=[]
    side=Vector((0,0,1))
    for i in range(101):
        t=i/100
        p=spline(pts,t)
        tangent=(spline(pts,t+.001)-spline(pts,t-.001)).normalized()
        axis=tangent.cross(side).normalized()
        side=axis.cross(tangent).normalized()
        frames.append((p,axis,side))
    def surface(u,t):
        p,x,y=frames[round(t*100)]
        a=u*tau
        k=8*a+seed+2.77*sin(t*5+a)
        b=27*t+seed+2.18*sin(2*a+8*t)
        w=spline(r,t)*(1+.079*sin(k)+.036*cos(2*k)+(.093*sin(b)+.038*sin(2*b))*sin(t*pi))
        return p+w*(cos(a)*x+sin(a)*y)
    grid(name,71,100,surface,shade,.172,True,True)
    for t,rad in [(.93,.011),(.984,.019)]:
        hem(name+' • edging',surface,t,rad,shade*1.13)

def hand(name,palm,knuckles,thumb,scale=1.):
    parts=[]
    for row in palm:
        parts.append(cord(name,row,[scale*v for v in [.071,.078,.056,.038,.012]],1.035,19,22))
    for j,row in enumerate(knuckles+[thumb]):
        diameter=scale*[.033,.032,.029,.026,.041][j]
        parts.append(cord('Phalanx',row,[v*diameter for v in [1.32,1.036,.985,.87,.835,.537,.032]],1.035,14,32))
    activate(parts[0])
    for p in parts:p.select_set(True)
    bpy.ops.object.join()
    ob=parts[0]
    ob.data.remesh_voxel_size=.0045
    bpy.ops.object.voxel_remesh()
    mod=ob.modifiers.new('Soften joints','SMOOTH')
    mod.iterations=8
    mod.factor=.86
    ob['ratio']=.094
    ob['tone']=1.037
    ob.data.polygons.foreach_set('use_smooth',np.ones(len(ob.data.polygons),'?'))

group=scene.collection.children['01 • Maria']
sleeve('Maria • Supporting arm',[(.16,1.73,.126),(-.127,1.669,.245),(-.401,1.361,.394),(-.486,1.138,.568),(-.426,1.036,.796),(-.311,1.041,.979),(-.219,1.053,1.072)],[.124,.236,.218,.221,.205,.165,.135],.857,1.74)
sleeve('Maria • Cradling arm',[(.777,1.881,.131),(1.033,1.72,.271),(1.133,1.306,.355),(1.184,1.062,.56),(1.131,.985,.779),(.985,.921,.952),(.875,.931,1.079)],[.123,.226,.218,.221,.208,.175,.14],.972,5.03)
panel('Maria • Gathered linen',[
 [(-.346,1.176,.763),(-.4,1.255,1.113),(-.249,1.377,1.21),(-.099,1.437,1.195),(.137,1.538,1.039)],
 [(-.472,1.255,.729),(-.46,1.336,1.019),(-.327,1.414,1.128),(-.162,1.448,1.103),(.147,1.48,.992)],
 [(-.474,1.476,.754),(-.409,1.526,.94),(-.316,1.549,.96),(-.242,1.526,1.016),(.173,1.477,.913)]],1.024,.016)
# The fan of fingers follows the lower edge of the swaddling, with the
# two thumbs above the heel of each hand. Fuse the palm before reduction.
for direction in [-1,1]:
    west=direction==1
    sx=-.228 if west else .913
    h=1.042 if west else .922
    d=1.083 if west else 1.083
    def at(x,y,z):
        return (sx+x*direction,h+y,d+z-.094*x*(not west))
    base=[]
    for j in range(3):
        k=(1-j)*.054
        base.append([at(-.117,k*.63,-.116),at(-.013,k,-.025),at(.095,k*1.19,.061),at(.157-.013*abs(j-1),k*1.353,.078),at(.179,k*1.344,.079)])
    digits=[]
    for j,l in enumerate([.181,.206,.177,.139]):
        k=.082-.052*j
        digits.append([at(.094,k,.056),at(.152,k,.083),at(.167+.34*l,k+.01,.099),at(.164+.63*l,k+.032,.101),at(.156+.843*l,k+.048,.095),at(.154+l,k+.058,.082),at(.162+l,k+.059,.075)])
    thumb=[at(.041,.048,.031),at(.074,.097,.077),at(.102,.146,.124),at(.136,.161,.142),at(.183,.185,.158),at(.211,.192,.157),at(.222,.19,.152)]
    hand('Maria • '+('Support' if west else 'Cradle'),base,digits,thumb)
group=scene.collection.children['02 • Josef']
dress('Josef • Collar',[
 (-.746,2.313,-.008,.397,.311,0),(-.77,2.44,-.019,.441,.272,0),(-.777,2.511,-.021,.356,.251,.1),(-.745,2.555,-.019,.306,.239,.063),(-.722,2.608,-.044,.22,.187,.179)
 ],.912,[(-.54,-.06,.15,.211,.131),(.591,.157,.144,.162,-.015)])
sleeve('Josef • Forearm',[(-1.076,2.412,-.081),(-1.259,2.301,.025),(-1.357,1.932,.112),(-1.401,1.741,.247),(-1.434,1.791,.421),(-1.404,1.879,.554),(-1.398,1.984,.586)],[.181,.248,.219,.207,.201,.177,.151],.875,-.213)
sleeve('Josef • Mantle',[(-.44,2.428,-.174),(-.231,2.317,-.115),(-.173,2.03,.004),(-.267,1.769,.127),(-.242,1.571,.255),(-.222,1.507,.441)],[.168,.185,.211,.211,.19,.157],.798,2.014)
staff=[(-1.535,-.016,.584),(-1.503,.663,.593),(-1.493,1.252,.648),(-1.447,2.116,.697),(-1.421,2.661,.683),(-1.424,3.042,.665)]
cord('Josef • Rod',staff,[.069,.046,.052,.048,.046,.031],.708,17,77,.29)
grip=[]
for j,l in enumerate([.006,.018,0,-.014]):
    y=2.219-.052*j
    grip.append([(-1.341,y-.043,.675),(-1.342,y-.014,.728),(-1.362,y,.764),(-1.41,y+.012,.78),(-1.472-l,y+.014,.771),(-1.501-l,y+.011,.745),(-1.512-l,y+.008,.72)])
hand('Josef • Grip',[
 [(-1.387,1.864,.571),(-1.39,1.978,.595),(-1.38,2.089,.637),(-1.37,2.189,.673)],
 [(-1.443,1.899,.562),(-1.452,1.998,.574),(-1.432,2.115,.601),(-1.432,2.19,.619)]],grip,
 [(-1.43,2.088,.617),(-1.499,2.12,.657),(-1.536,2.173,.713),(-1.517,2.22,.751),(-1.482,2.246,.771),(-1.448,2.248,.79),(-1.434,2.248,.791)],1.037)
# Three open lilies and a bud on the staff of Joseph.
for i,(x,y,z) in enumerate([(-1.635,3.129,.628),(-1.376,3.327,.707),(-1.238,3.103,.83),(-1.537,3.292,.614)]):
    cord('Lilium • stalk',[staff[-2],(-1.42,2.935,.672),(x, y-.11,z),(x,y,z)],[.022,.017,.013,.017],.828,11,34,.581)
    for j in range(6):
        def petal(u,t):
            a=j*tau/6+i*.49
            r=(.144 if i!=3 else .032)*t**1.9+.032*sin(pi*t)-.021*(u-.5)**2
            f=(u-.5)*(.015+.087*sin(pi*t)**.73)
            return x+r*cos(a)+f*sin(a)+(x+1.42)*.41*t,y+.24*t-.133*t**4+.014*sin(a)*t,z+r*sin(a)-f*cos(a)+.045*t
        grid('Lilium • petal',13,21,petal,1.163,.464)
        if i!=3:
            a=j*tau/6
            cord('Lilium • anther',[(x,y,z),(x+.053*cos(a),y+.112,z+.036*sin(a)),(x+.062*cos(a),y+.133,z+.043*sin(a))],[.002,.005,.011],.886,6,6,.47)
