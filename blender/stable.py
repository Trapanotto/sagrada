"""Paired stable animals for the central niche, in the frame of familia.py."""
collection('04 • Establia')
for sign in [-1,1]:
    ox = sign<0
    name = 'Bou' if ox else 'Ase'
    turn = -sign*(.451 if ox else .623)
    centre = Vector((-2.039,1.201,-.098) if ox else (1.982,1.261,.032))
    pitch = .331 if ox else .279
    def pt(x,h,d):
        y = h*cos(pitch)-d*sin(pitch)
        z = d*cos(pitch)+h*sin(pitch)
        return centre+Vector((x*cos(turn)+z*sin(turn),y,z*cos(turn)-x*sin(turn)))
    def tuft(label,points,width,shade,detail=10):
        return cord(name+' • '+label,[pt(*q) for q in points],width,shade,detail,14,.29)
    # Freehand stations from the poll to the projecting upper lip.
    shapes = [
        (-.376,.001,.088,.109),(-.259,-.027,.291,.284),
        (-.136,.008,.348,.377),(.055,.019,.349,.366),
        (.171,.019,.334,.332),(.267,.011,.268,.296),
        (.367,-.008,.228,.256),(.471,-.043,.212,.224),
        (.571,-.077,.244,.206),(.642,-.083,.263,.179),
        (.709,-.096,.214,.155),(.755,-.063,.135,.077),(.763,-.066,.035,.03)
    ] if ox else [
        (-.369,-.052,.073,.09),(-.283,-.038,.237,.273),
        (-.153,-.012,.282,.344),(.036,-.003,.296,.338),
        (.188,.018,.272,.315),(.295,.023,.224,.264),
        (.401,.003,.193,.234),(.565,-.037,.173,.211),
        (.69,-.064,.177,.179),(.773,-.068,.197,.164),
        (.827,-.073,.181,.144),(.869,-.068,.137,.124),(.901,-.022,.063,.047)
    ]
    stations = list(map(Vector,shapes))
    def face(u,t):
        d,h,w,r=spline(stations,t)
        a=tau*u
        x=sin(a)
        brow=exp(-((t-.314)/.098)**2-((abs(x)-.86)/.107)**2)
        cheek=exp(-((t-.264)/.138)**2-((cos(a)+.36)/.38)**2)
        bridge=exp(-((t-.548)/.169)**2-(x/.392)**2)
        socket=exp(-((t-.358)/.053)**2-((cos(a)-.232)/.178)**2)
        lip=exp(-((t-.83)/.17)**2-((cos(a)+.442)/.072)**2)
        strength=1+.006*sin(15*a+29*t)+.007*cos(23*a+3*t)+.129*cheek+.093*brow+.081*bridge-.077*lip-.103*socket
        return pt(x*w*strength,h+cos(a)*r*strength,d)
    grid(name+' • Brow, cheek and jaw',93,115,face,.743,.187,True,True)
    # The dewlap twists into the foliage behind the shoulder.
    dress(name+' • Neck',[
        (2.041*sign,-.028,-.382,.481,.583,.11),
        (2.021*sign,.17,-.316,.478,.514,.07),
        (2.089*sign,.566,-.237,.497,.45,.067),
        (2.067*sign,.942,-.242,.369,.418,.022),
        (2.131*sign,1.207,-.234,.341,.336,.154),
        (2.164*sign,1.38,-.207,.199,.218,.094),
        (2.09*sign,1.474,-.236,.097,.113,.059)
    ],.661,[(-.34,.4,.161,.123,.083),(.315,-.16,.214,.165,.11),(.887,-.29,.167,.144,.026)])
    for s in [-1,1]:
        # Almond-shaped eye recessed between two eyelids.
        x=.312 if ox else .253
        def eye(u,v):
            a=v*pi
            b=u*tau
            return pt(s*(x+.037*sin(a)*cos(b)),.094+.047*cos(a),.194+.081*sin(a)*sin(b))
        grid(name+' • Eye',19,15,eye,.412,.44,True)
        for top in [-1,1]:
            tuft('Lid',[(s*(x-.036),.119,.295),(s*(x+.009),.101+top*.035,.243),
                (s*(x+.034),.097+top*.043,.188),(s*(x+.036),.115+top*.026,.134),(s*x,.133,.052)],
                [.008,.019,.026 if top>0 else .016,.017,.003],.92)
        for j in range(3):
            tuft('Furrow',[(s*(x-.065),.15+j*.021,.301),(s*(x+.005),.187+j*.028,.198),
                 (s*(x+.018),.185+j*.033,.107),(s*x,.137+j*.038,.034)],
                 [.005,.018,.016,.002],.773+.047*j)
        w=.17 if ox else .136
        d=.699 if ox else .838
        def nostril(u,t):
            a=u*tau
            return pt(s*(w+t*(.048*cos(a)+.017*sin(a))),-.064+.056*t*sin(a),d+.027*t-.027*t*cos(a))
        grid(name+' • Nostril',26,8,nostril,.262,.42,True)
        cord(name+' • Rim',[nostril(k/22,1) for k in range(23)],.013,.876,9,27)
        def ear(u,t):
            a=tau*u
            k=(sin(t*pi)**.763)*(.137 if ox else .123)
            x=.235+t*(.446 if ox else .221)+.051*sin(pi*t)
            h=.154+t*(.083 if ox else .686)+.044*sin(pi*t)
            z=-.103+.145*t**2-.065*sin(t*pi)
            b=cos(a)
            hollow=k*(.469*sin(a)-.581*exp(-(b/.52)**2)*max(0.,sin(a)))
            return pt(s*(x+k*b*(.21 if ox else 1)),h+k*b*(1 if ox else -.413),z+hollow)
        grid(name+' • Ear',46,31,ear,.804,.198,True,True)
        if ox:
            tuft('Horn',[(s*.179,.272,-.013),(s*.301,.327,-.023),(s*.439,.361,.017),
                (s*.57,.463,.081),(s*.621,.584,.097),(s*.633,.699,.068)],
                [.079,.099,.084,.052,.025,.003],1.016,26)
    for j in range(27 if ox else 19):
        v=j/(26 if ox else 18)*2-1
        bend=.033*cos(13*v)+.014*sin(36*v)
        tuft('Forelock',[(.256*v,.188,-.182),(.237*v,.329-.081*v*v,-.127),
            (.254*v+bend,.376-.05*v*v,.082),(.218*v+2*bend,.301-.032*v*v,.246),
            (.202*v+bend,.235-.045*cos(12*v),.301),(.212*v-.016,.174+.067*sin(7*v),.341-.022*v*v)],
            [.015,.047,.058,.032,.025,.001],.733+.124*cos(31*v),9)
    tuft('Lip',[(v*(.213 if ox else .161),-.138-.031*cos(v*1.73),(.735 if ox else .881)-v*v*.094)
         for v in [-1,-.8,-.46,0,.46,.8,1]],.011,.348)

# Stone grapevines growing from the ledge. Lobes fold over the hollow
# underside and a raised midrib follows the twist of each leaf.
collection('05 • Vinya')
rand = np.random.default_rng(1804)
for s in (-1,1):
    path = [Vector((s*x,h,d)) for x,h,d in [
        (1.28,.024,.75),(1.923,.167,.664),(2.413,.273,.547),
        (2.491,.621,.288),(2.361,.895,.234),(2.498,1.38,.181),
        (2.732,1.762,.212),(2.454,2.239,.242),(2.244,2.873,.175)]]
    cord('Vinya • Woody stem',path,[.083,.077,.058,.066,.052,.06,.04,.033,.019],.661,13,71)
    for k in range(21):
        t=(k+rand.uniform(.05,.8))/21
        start=spline(path,t)
        turn=(1 if k%2 else -1)*s
        angle=rand.uniform(-.94,.61)
        length=rand.uniform(.228,.439)
        curl=rand.uniform(-.46,.139)
        base=start+Vector((turn*.047,.046,.104))
        cord('Vinya • Shoot',[start,base], [.034,.017],.729,7,6,.44)
        def blade(u,v):
            b=2*u-1
            w=(.448+.082*cos(6*pi*v)+.024*cos(16*pi*v))*sin(pi*v)**.762
            width=length*w*b
            along=length*(v-.153*abs(b)*sin(pi*v)+.084*abs(b)*sin(6*pi*v))
            d=length*(.416*sin(2.2*v)+curl*v**3)-.324*abs(width)+.032*sin(pi*v)*cos(13*v+b*5)
            return base+Vector((turn*(cos(angle)*along-sin(angle)*width),sin(angle)*along+cos(angle)*width,d))
        blade_ob=grid('Vinya • Lobed leaf',18,35,blade,rand.uniform(.745,1.016),.243)
        edge=blade_ob.modifiers.new('Stone lip','SOLIDIFY')
        edge.thickness=.014
        cord('Vinya • Vein',[blade(.5,k/12) for k in range(13)],[.018,.013,.008,.004],1.049,6,15,.39)
        if k in ([1,6,14] if s<0 else [3,9,16]):
            for row in range(5):
                n=7-row
                for j in range(n):
                    a=j*tau/n+row*.61
                    radius=rand.uniform(.043,.064)
                    pivot=base+Vector((cos(a)*(.092-row*.015),-.057*row,sin(a)*(.092-row*.015)+.031))
                    def grape(u,v):
                        return pivot+radius*Vector((sin(v*pi)*cos(tau*u),1.193*cos(v*pi),sin(v*pi)*sin(tau*u)))
                    grid('Vinya • Grape',13,9,grape,rand.uniform(.753,.994),.342,True)
