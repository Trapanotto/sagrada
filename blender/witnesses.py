"""Sculptural figures for the West and South portals.

The West group is blocked out around three points on a tilted beam.
Each relief has its own weight shift, head frame and pair of arm poses.
Lengths in the figure frame are in units of 1/3.38 of the standing height.
"""
from math import atan2, cos, exp, pi, sin, tau
from mathutils import Vector as V

CHALK = (1.104, 1.079, 1.031)
FLESH = (1.103, .979, .857)
SHADE = (.482, .368, .285)
OCHRE = (.837, .673, .484)
STONE = (.871, .831, .776)
BARK = (.643, .476, .342)
X, Y, Z = V((1,0,0)), V((0,1,0)), V((0,0,1))


def dye(c, k):
    return tuple(v*k for v in c)


def rotate(p, a):
    x, y, z = p
    return V((cos(a)*x+sin(a)*z, y, cos(a)*z-sin(a)*x))


def tailored(knots, subdivisions):
    """Smoothstep between measured sections without expanding past an elbow."""
    for i,(a,b) in enumerate(zip(knots,knots[1:])):
        prev=knots[max(i-1,0)]
        nxt=knots[min(i+2,len(knots)-1)]
        for k in range(subdivisions):
            t=k/subdivisions
            yield tuple(x+(y-x)*t*t*(3-2*t)+.5*t*(1-t)*((y-p)*(1-t)-(q-x)*t)
                        for p,x,y,q in zip(prev,a,b,nxt))
    yield knots[-1]


def crease(distance, width):
    u = distance / width
    return exp(-u*u)


class Figure:
    def __init__(self, push, origin, height, yaw, bow, pose, cloak, covered=False):
        self.base = V(origin)
        self.size = height / 3.38
        self.yaw = yaw
        self.push = push
        self.pose = pose
        self.cloak = cloak
        self.covered = covered
        self.laden = pose == 'cross'
        self.reach = pose == 'mourn'
        self.hero = self.laden or self.reach
        self.angel = pose.startswith('angel')
        self.bow = bow
        self.variant = sin(7.719 * origin[0] + 1.613 * height)
        self.tone = dye(FLESH, 1+.061*self.variant)
        self.weight = -.088 if self.laden else .082*self.variant
        self.lean = .176 if self.laden else (.12 if self.reach else .033)
        self.hem = .136 if self.laden else .085
        self.shoulder = 2.19 if self.laden else 2.51
        self.tilt = .206 if self.laden else (-.179 if self.reach else .083*self.variant)
        self.bend = -.129 if self.laden else (-.198 if self.reach else .079*self.variant)
        self.face = -.35 if self.laden else (-.471 if self.reach else -.29*self.variant)
        self.robe()
        self.hanging_drape()
        self.neck_and_head()
        self.arms()
        if self.angel:
            self.wings()

    def world(self, p):
        return self.base + self.size * rotate(p, self.yaw)

    def mesh(self, rows, col, loop=False, cap=False, shade=None):
        n = len(rows[0])
        geo = [self.world(p) for r in rows for p in r]
        faces = []
        for j in range(len(rows)-1):
            for k in range(n if loop else n-1):
                i, q = j*n+k, j*n+(k+1)%n
                faces.append((i, q, q+n, i+n))
        if cap:
            faces.extend((tuple(reversed(range(n))), tuple(range(len(geo)-n, len(geo)))))
        pigment = [dye(col,v) for r in shade for v in r] if shade else None
        self.push(geo, faces, col, pigment=pigment)

    def stroke(self, path, widths, col, depth=.76, n=7, normal=Z, flute=0):
        """Parallel transport a bevelled, optionally grooved chisel section."""
        pts = list(map(V,path))
        side = None
        rows, shades = [], []
        for j, (p, w) in enumerate(zip(pts,widths)):
            tangent = (pts[min(j+1,len(pts)-1)] - pts[max(j-1,0)]).normalized()
            if side is None:
                side = tangent.cross(normal if abs(normal.dot(tangent))<.974 else (Y if abs(tangent.y)<.94 else X))
            front = side.cross(tangent).normalized()
            side = tangent.cross(front).normalized()
            row, shade = [], []
            # Continue the grooves around the entire section of a lock.
            # Their pitch follows the curl, avoiding a straight cut across
            # the apex of a bend as the transported frame rotates.
            rise=j/(len(pts)-1)
            angle=rise*.86+.14*sin(7.17*rise+2.97*self.variant)
            for k in range(n):
                a=k*tau/n
                depthcut=0.
                if flute:
                    band=7 if n>=20 else 4 if n>=12 else 3
                    phase=a+angle+.147*sin(3*a+5*rise)
                    narrow=(.5+.5*cos(phase*band))**2
                    depthcut=flute*(.222*narrow+.056*cos(3*a+rise))
                radius=w*(1.-depthcut)
                row.append(p + radius*(side*sin(a)+depth*front*cos(a)))
                shade.append(1.-depthcut*1.17)
            rows.append(row)
            shades.append(shade)
        self.mesh(rows,col,True,True,shades if flute else None)

    def pin(self, pts, radius, col, n=6):
        self.stroke(pts, [radius]*len(pts),col,1,n)

    def axis(self, y):
        t = y/self.shoulder
        return V((self.weight*sin(pi*t)+self.bend*t*t, y, self.lean*t*t*1.59))

    def robe(self):
        # The hem gathers on the standing leg, then opens over the forward sandal.
        for side in [-1,1]:
            x = side*(.257 if self.laden else .179)
            z = (.274 if self.laden else .216)*side
            self.stroke([(x,.089,z-.151),(x,.107,z+.026),(x+.034*side,.081,z+.218),
                         (x+.057*side,.061,z+.327),(x+.051*side,.054,z+.328)],
                        [.116,.142,.139,.113,.08], STONE, .57, 10, Y)
            self.stroke([(x,.063,z-.029),(x,.183,z),(x,.422,z-.053)],
                        [.113,.094,.135],self.tone,1)
            if self.hero:
                for k in range(5):
                    point = V((x+side*(k-1.11)*.045,.092,z+.272-.009*k))
                    self.stroke([point,point+Z*.065,point+Z*.08],[.023,.022,.013],self.tone,.78,6,Y)
                for t in [.09,.188]:
                    self.pin([(x+.139*u,.078+.099*(1-u*u),z+t) for u in [-1,-.66,0,.66,1]],.019,OCHRE)
        rings = [
            (.0,.578,.429),(.036,.577,.432),(.103,.572,.421),(.213,.531,.371),
            (.268,.524,.361),(.305,.501,.369),(.355,.484,.366),(.389,.472,.344),(.423,.462,.329),(.447,.439,.329),(.527,.381,.289),(.556,.351,.265),
            (.572,.404,.321),(.611,.419,.315),(.644,.364,.268),(.667,.346,.274),
            (.704,.388,.286),(.779,.438,.332),(.846,.46,.351),(.891,.481,.322),
            (.953,.53,.265),(.991,.435,.221),(1.016,.231,.191),(1.028,.136,.136)]
        rows, shades = [], []
        n = 108 if self.hero else 64 if self.angel else 48
        self.rings = rings
        length = self.shoulder-self.hem
        for t,w,d in tailored(rings, 4 if self.hero else 2):
            row, shade = [], []
            y = self.hem+t*length
            axis = self.axis(y)
            for j in range(n):
                a = tau*j/n
                u = a+.217*sin(t*pi)+.152*cos(6*t+a*2)+self.variant*.39
                # Broad hanging folds and narrow return creases along their edges.
                wave = u*8.0+1.269*sin(3*u+t)+.413*sin(5*u-4*t)
                valley = max(0,cos(wave))**3
                turn = sin(wave-.82)
                sweep = max(0,cos(a))*exp(-((t-.767)/.21)**2)
                gather = t*56 + 1.19*sin(a)*3 + cos(a*3)
                radius = 1 + (.097*turn-.207*valley)*(.892+.289*cos(3*a+2*t))
                radius += (.032*sin(gather)+.024*cos(gather*1.53))*sweep
                # Tension arcs run from the belt to the planted leg.
                pin = .624+.027*cos(a*3+self.variant)
                ray = (pin-t)*32.5+4.88*sin(a-.67-self.variant*.31)
                fall = crease(t-.399,.243)*max(0,cos(a+.37))**3
                edgefold = 2*wave+.56*sin(a*4-t*7)+5.7*t
                radius += fall*(.054*sin(ray)-.073*max(0,cos(ray))**4)
                radius += (.023*sin(edgefold)-.033*max(0,cos(edgefold))**4)*(.59+fall)
                radius += .056*crease(t-pin+.024,.018)-.058*crease(t-pin,.013)
                hem = (1-min(1,t*4))*(.039*cos(wave)+.04*sin(3*a+.42))
                rise = self.tilt*sin(a)*min(1,t**3)
                rise += .044*cos(2*a+t*3)*sin(pi*t)
                dz = (.304 if self.laden else .107)*sin(a)*exp(-((t-.262)/.275)**2)
                if self.laden:
                    dz+=.106*max(0,cos(a-.618))**8*exp(-((t-.345)/.097)**2)
                row.append(axis+V((w*radius*sin(a),rise+hem,d*radius*cos(a)+dz)))
                shade.append(.983-.314*valley+.051*turn+.065*sin(gather)*sweep)
            rows.append(row)
            shades.append(shade)
        self.mesh(rows,self.cloak,True,True,shades)
        self.pin(rows[0]+[rows[0][0]],.014,STONE)
        # A leather girdle, wrapped twice. The two narrow ends fall past the knot.
        for i in range(2):
            row=[]
            for j in range(32):
                a=j*tau/31
                y=self.hem+(.642+.019*i)*length+.064*cos(a*2+.34)
                row.append(self.axis(y)+V((.387*sin(a),0,.311*cos(a))))
            self.pin(row,.026,OCHRE)
        knot=self.axis(self.hem+.656*length)+V((.045,0,.362))
        self.stroke([knot-X*.058,knot,knot+X*.058],[.046,.063,.048],OCHRE)
        for side in [-1,1]:
            self.stroke([knot+V((side*x,-y,z)) for x,y,z in
                         [(0,0,0),(.054,.047,.026),(.061,.17,.119),(.061+.058*self.variant,.37,.254 if self.laden else .196),(.132,.591+.157*side,.211 if self.laden else .165)]],
                        [.055,.045,.038,.044,.036],OCHRE,.61)
        # A mantle is pinned to one shoulder and falls diagonally across the chest.
        self.mantle()

    def mantle(self):
        side = 1 if self.laden else (-1 if self.variant>0 else 1)
        rows, shades = [], []
        n = 47 if self.hero else 26 if self.angel else 19
        for j in range(n):
            t=j/(n-1)
            row, shade = [], []
            for i in range(n):
                f=i/(n-1)
                x=side*((.129+.375*f)*(1-t)-(.319-.077*f)*t)
                y=self.shoulder+.063-self.shoulder*.348*t-.124*f-.11*sin(pi*t)*(1+f)
                y+=self.tilt*x*1.86
                depth=.117+.244*max(0,1-(x/.456)**2)+.078*sin(pi*t)-.054*(t**6+(1-t)**6)
                roll=pi*(6*f+.44*sin(pi*t)+.232*t+.358*sin(4*f+2*t+self.variant))
                depth+=.008*sin(roll*2.1+.8)-.026*max(0,cos(roll+2.69))**4
                depth+=.037*sin(pi*t)*crease(f-.33,.25)
                depth+=.029*cos(roll)+.04*sin(f*pi)+.031*exp(-((f-.96)*14)**2)
                row.append(self.axis(y)+V((x,0,depth)))
                shade.append(.916+.124*cos(roll))
            rows.append(row)
            shades.append(shade)
        self.mesh(rows,dye(self.cloak,1.073),shade=shades)
        self.pin([r[-1] for r in rows],.012,STONE)
        self.pin([r[-3] for r in rows],.006,STONE)
        for edge in [0,-1]:
            self.mesh([[r[edge],r[edge]-Z*.185] for r in rows],dye(self.cloak,.936))


    def hanging_drape(self):
        # Form a second layer over the measured profile of the tunic. It
        # shares its moving axis and knee rather than clipping into the leg.
        if not (self.hero or self.angel or self.covered or self.pose in ('veil','book')):
            return
        side = 1 if self.laden or self.variant > .56 else -1
        height = self.shoulder-self.hem
        rows, tint = [], []
        cols, levels = (76,47) if self.hero else (41,27) if self.angel else (32,21)
        phase=.55*self.variant
        for j in range(levels+1):
            t=j/levels
            row,shade=[],[]
            for i in range(cols+1):
                u=i/cols
                a=side*((u-.5)*(2.92+.166*t)-.31*t+.1*sin(t*3.17))
                drop=(.528-.289*u+.034*self.variant)*t
                if self.laden:
                    drop+=.108*t*crease(u-.25,.27)
                v=.652-drop-.06*sin(pi*u)*sin(pi*t)-.033*cos(7*u+phase)*t*t
                v=max(.012,v)
                y=self.hem+v*height
                # Sample the underlying shoulder, belt or knee at v.
                k=next(i for i in range(1,len(self.rings)) if self.rings[i][0]>=v)
                v0,r0,d0=self.rings[k-1]
                v1,r1,d1=self.rings[k]
                blend=(v-v0)/(v1-v0)
                width=r0+blend*(r1-r0)
                depth=d0+blend*(d1-d0)
                angle=3.45*u+phase
                ripple=(u-.5)*23.7+2.45*sin(2.1*t+angle)+1.21*sin(10*u+3*t)
                # Catenary flutes gradually peel away from a diagonal tension line.
                cable=t*16.6+u*5.67-2.38*sin(pi*u)+phase
                f=crease(u-.805+.367*t,.316)
                valley=max(0,cos(ripple))**4
                trough=max(0,cos(cable))**4
                pleat=(.048*sin(ripple-.5)-.052*valley)*(1-.73*f)+f*(.037*sin(cable)-.038*trough)
                seam=.012*crease(1-t,.06)
                lift=(.045+.058*sin(t*2.61)+pleat+seam)*(.27+.73*sin(t*1.97))
                slack=sin(a)*crease(v-.262,.275)*(.304 if self.laden else .107)
                knee=.116*max(0,cos(a-.618))**8*crease(v-.345,.097) if self.laden else 0
                q=V(((width+lift)*sin(a),-.015*valley*t,(depth+lift)*cos(a)+slack+knee))
                row.append(self.axis(y)+q)
                shade.append(.973-.242*valley*(1-f)-.254*f*trough+.093*sin(ripple))
            rows.append(row)
            tint.append(shade)
        self.mesh(rows,dye(self.cloak,1.046),shade=tint)
        # Turned underside, a raised selvedge, and a recut shadow groove.
        hem=rows[-1]
        self.mesh([hem,[p+Y*.007-Z*.023 for p in hem],[p+Y*.034-Z*.069 for p in hem]],dye(self.cloak,.742))
        self.pin(hem,.012,STONE,8)
        self.pin([p+Z*.003 for p in rows[-3]],.007,OCHRE if self.angel else STONE)
        for k in [0,-1]:
            edge=[r[k] for r in rows]
            self.mesh([edge,[p-X*(.093*side*(1 if k else -1)) for p in edge]],dye(self.cloak,.718))
            self.pin(edge,.008,STONE)
        if self.angel:
            # Incised lozenges follow the sloping hem; the upper row is
            # deliberately offset to preserve the width at each gathering.
            for i in range(2,cols-2,3):
                self.pin([rows[j][k]+Z*.004 for j,k in [(-3,i),(-2,i+1),(-3,i+2),(-4,i+1),(-3,i)]],.0043,OCHRE,5)

    def neck_and_head(self):
        # All landmarks are defined in this moving frame, so the lids, ear,
        # mouth, veil and hair follow the turn and inclination of the skull.
        collar = self.axis(self.shoulder)
        pivot = collar + V((.137 if self.laden else -.037, .417, .351 if self.laden else .151))
        self.stroke([collar-Y*.196,collar+Y*.086,pivot-Y*.172,pivot],
                    [.193,.16,.15,.134], self.tone,.949,14)
        roll = -.198 if self.laden else (.291 if self.reach else self.variant*.11)
        bow = self.bow
        def head(x,y,z):
            y,z=y*cos(bow)-z*sin(bow),y*sin(bow)+z*cos(bow)
            return pivot+rotate((x*cos(roll)-y*sin(roll), x*sin(roll)+y*cos(roll),z),self.face)
        def mark(coords,radii,colour=None,depth=.77,n=6,flute=0):
            if flute and (self.hero or self.angel):
                knots=[(*p,w) for p,w in zip(coords,radii)]
                carved=list(tailored(knots,3 if self.hero else 2))
                coords=[p[:3] for p in carved]
                radii=[p[3] for p in carved]
                n=max(n,28 if self.hero else 16)
            self.stroke([head(*p) for p in coords],radii,colour or self.tone,depth,n,
                        rotate(Z,self.face),flute)
        # The same rings flow under the brows, over the lips and round the nape.
        # Put modelling density where the transitions of the eyelids, nostrils
        # and lip seam require it. The rear arc under the hood is much coarser.
        youth = self.angel or self.reach
        stature = self.variant
        vitality = sin(3.871*self.base.x + 2.17*self.base.y)
        age = .14 if self.angel else .38 if self.reach else .85 if self.laden else .52+.37*vitality
        breadth = (.921 if youth else 1.005) + .048*stature
        jaw = .9 if youth else 1.043+.047*vitality
        # Height, width, facial plane, temple, occiput
        sections = [
            (-.278,.072,.153,.074,-.044),(-.263,.107,.192,.044,-.083),
            (-.241,.142,.204,.018,-.117),(-.213,.168,.201,.002,-.134),
            (-.19,.178,.198,-.005,-.149),(-.173,.186,.207,-.009,-.16),
            (-.162,.189,.21,-.011,-.167),(-.151,.19,.211,-.012,-.178),
            (-.135,.194,.213,-.013,-.192),(-.118,.199,.214,-.013,-.204),
            (-.107,.201,.215,-.013,-.211),(-.097,.205,.216,-.013,-.219),
            (-.083,.209,.217,-.012,-.232),(-.063,.214,.218,-.011,-.241),
            (-.037,.221,.22,-.011,-.258),(-.022,.222,.221,-.012,-.265),
            (-.01,.223,.221,-.012,-.269),(.001,.223,.22,-.012,-.271),
            (.013,.222,.22,-.013,-.274),(.024,.221,.221,-.013,-.277),
            (.039,.219,.224,-.014,-.279),(.058,.218,.228,-.016,-.28),
            (.085,.217,.229,-.016,-.279),(.12,.218,.225,-.017,-.275),
            (.163,.214,.217,-.019,-.263),(.223,.196,.184,-.024,-.238),
            (.276,.149,.13,-.031,-.202),(.309,.085,.057,-.038,-.13),
            (.323,.014,-.016,-.041,-.056)
        ]
        rows, shades = [], []
        steps = 5 if self.hero else 4 if self.angel else 2
        forward = 108 if self.hero else 84 if self.angel else 58
        rear = 18 if self.hero else 14
        # Project across a nearly uniform facial grid. Keep the temple tangent
        # smooth by returning to polar sampling at the outer canthus.
        angles = [(i/forward-.5)*pi for i in range(forward)]
        angles = [a-.192*sin(2*a) for a in angles]
        angles.extend(pi*(.5+i/rear) for i in range(rear))
        orbit = .092+.005*vitality
        opening = .004 if self.hero else .009+.003*stature
        lipwidth = .074+.006*stature-.006*youth
        nose = (1 if self.laden else .74 if youth else .91)+.047*vitality
        for y,w,front,temple,back in tailored(sections,steps):
            row,shade=[],[]
            lower = 1+(jaw-1)*crease(y+.205,.084)
            for a in angles:
                v,turn=sin(a),cos(a)
                x=w*v
                z=temple+((front-temple) if turn>0 else (temple-back))*turn
                tone=1.
                if turn>.001:
                    # Slightly displaced midline and unequal eyelid heights.
                    u=abs(x-.0046*stature*crease(y+.081,.088))
                    sign=1 if x>0 else -1
                    q=(u-orbit)/.059
                    arch=max(0,1-q*q)
                    look=.004*stature*sign+.006*q-.004
                    if self.hero:
                        look-=.005*arch
                    upper=look+opening*arch
                    lowerlid=look-.009*arch
                    reach=crease(q,1.008)
                    eyelash=crease(y-upper,.0046)*arch**.52
                    lidfold=crease(y-upper-.017,.006)*arch
                    sac=crease(y-look+.031+.011*arch,.008)*reach
                    # The upper lid overlaps a convex eyeball; the carved seam
                    # crosses the high point and terminates in the tear ducts.
                    eye=-.046*crease(q,1.189)*crease(y-look,.043)
                    eye+=.031*reach*crease(y-look,.024)
                    eye+=.01*crease(y-upper-.008,.009)*arch
                    eye+=.007*crease(y-lowerlid+.006,.007)*arch
                    eye-=.011*eyelash+.007*lidfold+(.004+.005*age)*sac
                    eye-=.009*crease(q+.95,.145)*crease(y-look,.008)
                    browline=.049-.009*q-.014*q*q+.006*sign*stature
                    if self.hero:
                        browline-=.013*q
                    brow=(.022+.011*age)*crease(y-browline,.023)*crease(q,1.28)
                    brow+=.007*crease(y-browline-.006,.008)*reach
                    brow-=.01*age*crease(u-.018-.23*(y-.046),.006)*crease(y-.063,.029)
                    brow+=.003*age*crease(y-.119,.032)*cos(317*y+q*2.1)*crease(u,.127)
                    # Nasal tip, columella, alar cartilage and naris are one
                    # section. A concave cut opens under the outside of the ala.
                    altitude=y+.081-(.011 if youth else 0)-.004*vitality
                    ala=crease(u-.041,.017)*crease(altitude+.013,.015)
                    naris=crease(u-.031,.011)*crease(altitude+.023-.19*(u-.031),.006)
                    ridge=.061*crease(u,.031)*crease(altitude-.042,.086)
                    ridge+=.062*crease(u,.035)*crease(altitude,.024)
                    ridge+=.035*ala+.022*crease(u,.012)*crease(altitude+.021,.012)
                    ridge-=.024*naris+.009*crease(u-.056,.006)*crease(altitude+.014,.015)
                    # Cheekbones taper into the temples. The crease runs out at
                    # the lip corner instead of encircling the whole mouth.
                    fold=crease(u-.061+(y+.112)*.591,.007)*crease(y+.129,.044)
                    cheek=.039*crease(u-.134,.054)*crease(y+.051,.043)
                    cheek+=(.027-.013*age)*crease(u-.1,.067)*crease(y+.093,.049)
                    cheek-=.014*age*crease(u-.119,.043)*crease(y+.137,.048)
                    cheek-=(.005+.008*age)*fold
                    philtrum=(.007*crease(u-.014,.008)-.005*crease(u,.009))*crease(y+.126,.019)
                    lip=u/lipwidth
                    downturn=(-.012 if self.hero else .005*vitality)*lip*lip
                    split=-.158+.003*crease(u,.013)-.003*crease(u-.025,.016)+downturn+.026*x*stature
                    seam=crease(y-split,.0046)*crease(lip*lip,.815)
                    corner=crease(lip-1,.149)*crease(y-split,.01)
                    mouth=.022*crease(y-split-.009,.01)*(.79+.21*crease(u-.018,.012))
                    mouth+=.026*crease(y-split+.014,.011)*crease(lip,.919)
                    mouth*=crease(lip*lip,.855)
                    mouth-=.016*seam+.012*corner
                    chin=.016*crease(u,.081)*crease(y+.231,.025)
                    chin-=.011*crease(u,.059)*crease(y+.19,.012)
                    z+=turn**.68*(eye+brow+nose*ridge+cheek+philtrum+mouth+chin)
                    tone-=turn*(.42*eyelash+.2*lidfold+.126*sac+.4*naris+.081*fold+.37*seam+.117*corner)
                row.append(head(x*breadth*lower,y+.005*v*stature,z))
                shade.append(tone)
            rows.append(row)
            shades.append(shade)
        self.mesh(rows,self.tone,True,True,shades)
        for s in [-1,1]:
            # Roll the helix back towards the skull and hollow out the concha.
            bowl, values=[],[]
            for i in range(8):
                r=.025+.975*i/7
                ring, tint=[],[]
                for j in range(22):
                    a=tau*j/22
                    thickness=.017*crease(r-.79,.115)+.01*crease(r-.486,.14)
                    thickness-=.024*crease(r,.37)+.03*r**9
                    h=.072*r*cos(a)
                    ring.append(head(s*(.223*breadth+thickness+.011*cos(a)*r),h-.033,
                                     -.015+.039*r*sin(a)-.287*h))
                    tint.append(.92+thickness*4.61)
                bowl.append(ring)
                values.append(tint)
            self.mesh(bowl,self.tone,True,False,values)
        if self.covered or self.reach:
            self.veil(head, collar)
        else:
            self.hair(head,mark)
        if self.laden:
            self.thorns(head)

    def hair(self,head,mark):
        # Waves interrupted at the parting. A ridged section leaves bright edges
        # on the lit side and recessed tooling marks in the return.
        hue=dye(STONE, .854 if self.laden else (.995 if self.angel else .79+.071*self.variant))
        count=12 if self.hero else 6
        for s in [-1,1]:
            for i in range(count):
                u=i/(count-1)
                a=pi*u
                z=.166-.458*u+.022*sin(7.811*i)
                l=(.621 if self.laden else (.352 if self.angel else .249))*(.737+.352*sin(i*2.37+s)**2)
                w=.065 if self.hero else .086
                x=.242+.013*sin(a*4+s*2)+.012*cos(i*2.7)
                lift=.044*sin(i*2.913+s*.469)
                mark([(.013*s,.271-.104*cos(a)+lift,z),
                      (.081*s,.286-.061*cos(a)+lift,z+.063),
                      (.131*s,.27+.022*sin(a)+lift,z+.069),
                      (.188*s,.241+.017*sin(a)+lift,z+.032),
                      (.217*s,.196+.024*sin(a),z+.05),
                      (x*s,.095,z+.017+lift),
                      ((x+.016)*s,-.003,z-.014+lift),
                      ((x+.044*cos(3*a))*s,-l*.39,z-.063),
                      ((x+.036*cos(7*a))*s,-l*.6,z-.082+lift),
                      ((x+.097*sin(a*3))*s,-l*.78,z+.022),
                      ((x+.102*sin(5*a))*s,-l*.91,z+.036+lift),
                      ((x+.121*sin(6*a))*s,-l,z+.057)],
                     [.032,w*.91,w,w*.989,w*.895,w*.819,w*.744,w*.727,w*.611,w*.536,w*.421,.009],
                     dye(hue,.929+.123*cos(i*1.81)),1.138,12 if self.hero else 7,1.19)
            if self.angel or self.variant<-.208 and not self.laden:
                continue
            # The chin recedes from the moustache. Split the beard into locks
            # of unequal length with a cut across the centre.
            strands=11 if self.hero else 5
            for j in range(strands):
                u=(j+.38)/strands
                x=s*(.223*u)
                zz=.223-.137*u**2+.01*cos(j*4.53)
                l=.411-.114*u+.064*sin(5*j+s)
                mark([(x,-.185+.113*u,zz-.04),
                      (x*.972,-.219+.058*u,zz-.011),
                      (x*.931+.009*sin(j),-.278+.067*u,zz+.012*cos(j*7)),
                      (x*.604-.009*s,-l+.053,zz+.021),(x*.681+s*.034*sin(j*4),-l,zz+.032)],
                     [.019,.033,.036,.023,.003],hue,.801,10 if self.hero else 6,.72)
            for k in range(2):
                mark([(.009*s,-.126,.239),(.05*s,-.137+.015*k,.242),
                      (.089*s,-.152+.012*k,.221),(.129*s,-.199+.01*k,.192),(.124*s,-.236,.197)],
                     [.009,.015,.017,.019,.004],hue,.864,8,.937)

    def thorns(self,head):
        for strand in range(3):
            path=[]
            for i in range(73):
                a=tau*i/72
                r=.317+.019*cos(7*a+strand*2)
                y=.162-.069*cos(a)+.017*sin(6*a+strand*2)+strand*.018
                path.append(head(r*sin(a),y,r*cos(a)-.018))
            self.pin(path,.017 if strand else .023,dye(BARK,.74+strand*.111))
            if strand==1:
                for i in range(0,72,3):
                    a=tau*i/72
                    thorn=V((.077*sin(a+.553),.057*sin(4.7*a),.068*cos(a+.553)))
                    self.stroke([path[i],path[i]+thorn*.553,path[i]+thorn],[.017,.009,.002],BARK)

    def veil(self, head, collar):
        hood=dye(self.cloak,1.013)
        rows, tint = [],[]
        n=34 if self.hero else 21
        for i in range(n):
            a=pi*(i/(n-1)-.5)
            u=sin(a)
            v=cos(a)
            rows.append([head(u*w,h+v*k,z) for z,h,k,w in
                         [(.138,.033,.237,.212),(.243,.03,.232,.253),
                          (.252,.051,.254,.264),(.21,.05,.288,.287),
                          (.028,.03,.34,.328),(-.116,.009,.352,.357),
                          (-.296,-.089,.382,.367),(-.49,-.257,.253,.452)]])
            tint.append([.671,.844,1.12,1.017,1.056,.92,.96,.87])
        self.mesh(rows,hood,shade=tint)
        self.pin([row[2] for row in rows],.013,OCHRE)
        for s in [-1,1]:
            rows, tint = [], []
            edge=self._hood_edge(head,s)
            for j in range(14 if self.hero else 9):
                t=j/(13 if self.hero else 8)
                row, shades=[],[]
                for i,p in enumerate(edge):
                    end=collar+V((s*(.169+.441*sin(i*pi/7)),-.817+.376*sin(i*.693),.41-.118*i))
                    q=p.lerp(end,t)
                    q+=V((s*(.099+.041*cos(i*3)) * sin(pi*t),0,.099*cos(i*1.71)*t+.057*sin(pi*t)))
                    row.append(q)
                    shades.append(1.021-.23*sin(i*2.4)**2)
                rows.append(row)
                tint.append(shades)
            self.mesh(rows,hood,shade=tint)
            self.pin([row[1] for row in rows],.012,OCHRE)

    @staticmethod
    def _hood_edge(head,s):
        return [head(s*w,h,z) for z,h,w in
                [(.138,.033,.212),(.243,.03,.253),(.252,.051,.264),(.21,.05,.287),
                 (.028,.03,.328),(-.116,.009,.357),(-.296,-.089,.367),(-.49,-.257,.452)]]


    def hand(self, knuckle, direction, thumb_side, curl=.42, grip=False):
        """A palm narrows from the metacarpals to the wrist. Tapered,
        articulated digits bend towards the object in the palm."""
        k=V(knuckle)
        axis=V(direction).normalized()
        toward=V(thumb_side)
        toward=(toward-axis*axis.dot(toward)).normalized()
        normal=toward.cross(axis).normalized()
        if normal.z<0:
            normal=-normal
        def p(x,y,z):
            return k+x*toward+y*axis+z*normal
        wrist=p(0,-.208,-.017)
        rings=[]
        for d,w,h in [(-.234,.063,.054),(-.16,.087,.057),(-.077,.097,.052),(-.019,.097,.041),(.014,.083,.03)]:
            rings.append([p(w*u,d,h*v) for u,v in
                         [(-1,.18),(-.845,.742),(-.336,.984),(.136,1),(.795,.83),
                          (1,.115),(.864,-.626),(.28,-.945),(-.732,-.847)]])
        self.mesh(rings,self.tone,True,True)
        for i in range(4):
            x=(1.5-i)*.047
            length=[.176,.194,.179,.143][i]
            start=-[.004,0,.009,.026][i]
            r=[.024,.025,.023,.021][i]
            if grip:
                # The last two joints turn over the bevel onto the far face.
                values=[(-.025,0),(.041,.011),(.103,-.006),(.126,-.036),(.133,-.101),(.123,-.147)]
            else:
                values=[(-.026,.002),(.024,.011),(.479*length,.008-.026*curl),(.644*length,-.029*curl),
                        (.867*length,-.059*curl),(length,-.097*curl)]
            fan=(1.44-i)*(.003 if grip else .011)
            path=[p(x+fan*j*.2,y+start,z) for j,(y,z) in enumerate(values)]
            self.stroke(path,[r*.89,r,r*.854,r*.914,r*.771,r*.584],self.tone,.929,
                        9 if self.hero else 6,normal)
            if self.hero:
                self.stroke([p(x*.542,-.177,.032),p(x*.768,-.131,.05),p(x*.991,-.064,.046),p(x,-.009,.033)],
                           [.004,.008,.007,.004],dye(self.tone,1.047),.74,5,normal)
                a,b=path[-2:]
                nail_side=(b-a).normalized().cross(toward).normalized()
                if nail_side.dot(normal)<0:
                    nail_side=-nail_side
                self.stroke([a.lerp(b,t)+nail_side*r*.642 for t in [.146,.376,.788]],
                            [.011,.013,.01],CHALK,.267,6,nail_side)
        self.stroke([p(x,y,z) for x,y,z in
                     [(.042,-.156,-.012),(.083,-.125,-.014),(.12,-.086,-.021),
                      (.143,-.034,-.059),(.147,.017,-.083),(.128,.045,-.106)]],
                    [.051,.052,.043,.034,.028,.021],self.tone,.789,8,normal)
        return wrist

    def sleeve(self, side, elbow, wrist):
        shoulder=self.axis(self.shoulder-.05)+V((side*.419,self.tilt*side*.76,0))
        joint=V(elbow)
        cuff=joint.lerp(wrist,.774)
        axis=(wrist-joint).normalized()
        offset=V((side*.08,-.087,-.027))
        # A folded pouch drops from the elbow beneath the upward forearm.
        sweep=[shoulder-X*(side*.243)-Y*.069,shoulder,shoulder.lerp(joint,.423),
               shoulder.lerp(joint,.762), joint+offset*.16, joint.lerp(cuff,.319),
               joint.lerp(cuff,.479), joint.lerp(cuff,.876),cuff,cuff+axis*.028]
        widths=[.181,.211,.197,.172,.181,.202,.186,.138,.158,.144]
        rows, shades = [], []
        n=43 if self.hero else 28 if self.angel else 21
        divisions=5 if self.hero else 3 if self.angel else 2
        profiles=list(tailored([(*p,r) for p,r in zip(sweep,widths)],divisions))
        sweep=[V(p[:3]) for p in profiles]
        widths=[p[3] for p in profiles]
        for i,center in enumerate(sweep):
            tangent=(sweep[min(i+1,len(sweep)-1)]-sweep[max(i-1,0)]).normalized()
            if not i:
                u=tangent.cross(Z).normalized()
            v=u.cross(tangent).normalized()
            u=tangent.cross(v).normalized()
            row=[]
            tint=[]
            for j in range(n):
                a=tau*j/n
                h=i/divisions
                wave=6*a+h*.44+.76*cos(a*2+.77*h)+self.variant*.8
                fold=h*3.36+2.9*sin(a+.47*h)+.62*sin(3*a+h*.66)
                down=max(0,-(u.y*sin(a)+v.y*cos(a)))
                elbow=crease(h-4.33,1.52)
                loose=crease(h-6.9,1.044)
                sag=(.019+.086*down)*elbow
                pinch=max(0,cos(fold))**4
                roll=(.086*sin(fold)-.151*pinch)*(elbow+.79*loose)
                drape=.094*sin(wave)-.08*max(0,cos(wave+.54))**4
                w=widths[i]*(1+(drape+roll)*(1-.76*crease(h-8.766,.964)))
                row.append(center+(u*sin(a)+v*cos(a))*w-Y*sag)
                tint.append(.968+.081*sin(wave)-.224*pinch*(loose+elbow))
            rows.append(row)
            shades.append(tint)
        self.mesh(rows,dye(self.cloak,.933),True,True,shades)
        self.stroke([joint+offset*.761,joint+offset*.339,joint,joint-offset*.711],[.106,.165,.171,.121],dye(self.cloak,.897),.917,10)
        for i in [7,9]:
            self.pin(rows[i*divisions]+[rows[i*divisions][0]],.012,STONE if i==7 else OCHRE)
        if self.hero or self.angel:
            band=rows[8*divisions]
            self.pin(band+[band[0]],.008,STONE)
        self.stroke([cuff-axis*.067,cuff,cuff.lerp(wrist,.56),wrist+axis*.025],
                   [.109,.096,.075,.064],self.tone,.906,9)

    def arms(self):
        if self.pose=='book' or self.pose=='angel_book':
            self.book()
        if self.pose=='veil':
            self.cloth()
        for s in [-1,1]:
            if self.laden:
                d,u,n=cross_frame()
                if s<0:
                    k=BEARING-.303*d+.141*n+.046*u
                    elbow=(-1.134,1.869,.632)
                    wrist=self.hand(k,u-.23*n,d,grip=True)
                else:
                    k=BEARING+.482*d+.147*n+.052*u
                    elbow=(.431,1.728,.883)
                    wrist=self.hand(k,u-.182*n,-d,grip=True)
                self.sleeve(s,elbow,wrist)
                continue
            if self.reach and s<0:
                elbow=(-.676,1.932,1.018)
                wrist=self.hand((-1.066,1.921,2.067),(-.766,.643,.449),(.571,.857,.379),.842)
            elif self.reach or self.pose=='carry':
                elbow=(.652*s,1.835,.356)
                wrist=self.hand((-.086*s,2.296,.603),(-.816*s,.547,-.164),(.57*s,.889,.123),.512)
            elif self.pose=='veil':
                elbow=(s*.751,1.831,.389)
                wrist=self.hand((s*.479,2.137,.891),(-.24*s,.871,-.49),(-s,0,0),.946)
            elif self.pose in ('praise','angel_praise'):
                elbow=(s*.823,2.841+.108*s,.297)
                wrist=self.hand((s*.937,3.452+.144*s,.582),(s*.156,1,.153),(-s,.136,.276),.034)
            elif self.pose in ('book','angel_book'):
                elbow=(s*.661,1.738,.316)
                wrist=self.hand((s*.338,1.918,.972),(-s,.399,.081),(-s*.271,.982,.101),.87)
            else:
                h=2.343 if self.pose=='kneel' else 2.081
                elbow=(s*.588,1.779,.311)
                wrist=self.hand((s*.053,h,.701),(s*-.033,1,.056),(.122*s,-.158,-.997),.181)
            self.sleeve(s,elbow,wrist)

    def cloth(self):
        rows=[]
        for j in range(13):
            t=j/12
            row=[]
            for i in range(25):
                u=i/12-1
                row.append(V((u*(.497-.074*t),2.213-t*.959-.111*(1-u*u)+.023*cos(17*u),
                              .841+.038*cos(u*13+t)+t*.096)))
            rows.append(row)
        self.mesh(rows,CHALK)
        for i in [0,1,-1]:
            self.pin(rows[i],.013,OCHRE if i==1 else CHALK)

    def book(self):
        for s in [-1,1]:
            def page(u,v,z):
                return V((s*(.431*u+.006),1.764+.601*v,.886-u*.118+v*.091+z+.042*sin(pi*u)))
            for h in [-.083,-.04,-.018,0]:
                rows=[[page(i/8,v,h) for i in range(9)] for v in [0,1]]
                self.mesh(rows,STONE if h else CHALK)
                for r in rows:
                    self.pin(r,.009,STONE)
                self.pin([r[-1] for r in rows],.011,OCHRE)
            for j in range(7):
                self.pin([page((i+.75)/8,.873-.103*j,.008) for i in range(6+(j%2))],.006,SHADE,5)
        self.pin([(0,1.764,.842),(0,2.367,.933)],.049,BARK,7)

    def wings(self):
        for s in [-1,1]:
            for layer in range(2):
                for k in range(11):
                    t=k/10
                    start=V((s*(.25+.099*t),1.621+.836*t,-.12+.127*layer))
                    end=V((s*(1.326-.722*t*t-.325*layer),2.554+1.596*t-.617*layer,-.404+.331*t))
                    arc=V((s*.121,-.212,-.113))
                    points=[start.lerp(end,u)+arc*sin(pi*u) for u in [0,.276,.566,.833,1]]
                    self.stroke(points,[.113,.179,.152,.097,.007],dye(CHALK,.856+.125*t),.477,8)
                    self.pin([p+Z*(.063*(1-j/4)+.013) for j,p in enumerate(points)],.012,STONE)


BEARING=V((-.634,2.369,.802))
ORIGIN=V((-.733,9.526,3.186))


def cross_frame():
    down=V((.762,-.645,.038)).normalized()
    up=V((-down.y,down.x,0)).normalized()
    return down,up,down.cross(up).normalized()


def procession(push):
    # The beam and both palms share a frame. The tenon crosses just behind the
    # main shaft. Its low end bears directly on the uppermost stone step.
    d,u,n=cross_frame()
    a=ORIGIN+BEARING
    def timber(p,q,wide,deep,surface,darkening=1.):
        # Slender gouges in the front face run out into the bevels.
        # Shared cut lines are recessed and baked darker, with no overlay.
        outline=[(-1,-.88),(-.89,-1),(.89,-1),(1,-.88),(1,.88),(.88,1),(-.88,1),(-1,.88)]
        end0=[p+wide*x+deep*z for x,z in outline]
        end1=[q+wide*x+deep*z for x,z in outline]
        for j in range(8):
            if j==5:
                continue
            face=[end0[j],end0[(j+1)%8],end1[(j+1)%8],end1[j]]
            push(face,[(0,1,2,3)],dye(surface,darkening*(1.19 if j%2==0 else 1.)))
        push(end0,[tuple(range(8))],dye(surface,.944))
        push(end1,[tuple(reversed(range(8)))],dye(surface,.849))
        verts,faces,pigment=[],[],[]
        for j in range(39):
            t=j/38
            center=p.lerp(q,t)
            line=[(.88,1.,1.)]
            for i in range(7):
                h=.73-i*.237+.021*sin(i*6.713+t*12)+.018*cos(i*13.11+t*31)
                cut=sin(pi*t)*(.5+.5*sin(i*1.13+t*14.77))
                line.extend([(h+.041,1.,1.),(h+.014,1.+.017*cut,1.054),(h,1.-.074*cut,1.-.426*cut),(h-.027,1.,.979)])
            line.append((-.88,1.,1.))
            step=len(line)
            for i,(x,z,shade) in enumerate(line):
                k=len(verts)
                verts.append(center+wide*x+deep*z)
                pigment.append(dye(surface,shade*darkening))
                if i and j:faces.append((k-step-1,k-step,k,k-1))
        push(verts,faces,surface,pigment=pigment)
    timber(a-1.201*d,a+3.512*d,u*.133,n*.135,BARK)
    joint=a-.632*d-.171*n
    timber(joint-.994*u,joint+.742*u,d*.137,n*.127,OCHRE,.811)
    # A countersunk iron pin at the crossing of the two beams.
    center=a-.632*d
    for i in range(12):
        ring0, ring1=[],[]
        for r,t in [(.049,.128),(.047,.142),(.034,.147),(.026,.151),(.002,.149)]:
            ring0.append(center+n*t+r*(d*cos(tau*i/12)+u*sin(tau*i/12)))
            ring1.append(center+n*t+r*(d*cos(tau*(i+1)/12)+u*sin(tau*(i+1)/12)))
        for j in range(len(ring0)-1):
            push([ring0[j],ring1[j],ring1[j+1],ring0[j+1]],[(0,1,2,3)],dye(BARK,.726+j*.071))
    Figure(push,ORIGIN,3.38,0,.442,'cross',CHALK)
    Figure(push,(1.347,9.525,3.128),3.082,-.485,.112,'mourn',STONE,True)
