"""Sculpt and export the entrance in metres. X right, Y back, Z up in Blender."""
import bpy, random, runpy
from mathutils import Vector, Matrix
from math import pi, sin, cos, exp, sqrt, tau
from pathlib import Path
root = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
rng = random.Random(73)
mats = {}
for key, col in dict(limestone=(.56, .398, .233), shadow=(.278, .186, .107), chalk=(.732, .556, .374), bronze=(.171, .093, .038), shell=(.37, .259, .154)).items():
    m = bpy.data.materials.new(key)
    m.diffuse_color = (*col, 1)
    mats[key] = m


def make(name):
    global collection
    collection = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(collection)


def obj(name, v, f, mat, sub=0, bevel=0):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(v, [], f)
    mesh.update()
    ob = bpy.data.objects.new(name, mesh)
    collection.objects.link(ob)
    mesh.materials.append(mats[mat])
    for face in mesh.polygons:
        face.use_smooth = True
    if bevel:
        mod = ob.modifiers.new('Chisel edge', 'BEVEL')
        mod.width = bevel
        mod.segments = 3
        mod.limit_method = 'ANGLE'
        mod.harden_normals = True
    if sub:
        mod = ob.modifiers.new('Surface', 'SUBSURF')
        mod.levels = sub
        mod.render_levels = sub
    return ob


def grid(n, m, fn, mat, loop=True, sub=0, name='Relief'):
    cols = n if loop else n + 1
    v = [fn(i / n, j / m) for j in range(m + 1) for i in range(cols)]
    f = []
    for j in range(m):
        for i in range(n):
            a = j * cols + i
            b = j * cols + (i + 1) % cols
            f.append((a, b, b + cols, a + cols))
    return obj(name, v, f, mat, sub)


def sph(p, r, mat='shell', angle=0, n=16, sub=0):
    rot = Matrix.Rotation(angle, 3, 'Z')
    return grid(n, n // 2, lambda u, t: Vector(p) + rot @ Vector((cos(u * tau) * sin(pi * t) * r[0], sin(u * tau) * sin(pi * t) * r[1], -cos(t * pi) * r[2])), mat, sub=sub)


def pipe(path, width, mat='limestone', n=8, sub=0):
    line = list(map(Vector, path))
    rings = []
    x = None
    for i, p in enumerate(line):
        t = (line[min(i + 1, len(line) - 1)] - line[max(0, i - 1)]).normalized()
        if x is None:
            x = t.orthogonal()
        y = t.cross(x).normalized()
        x = y.cross(t).normalized()
        r = width if isinstance(width, (float, int)) else width[i]
        rings.append([p + r * (x * cos(j * tau / n) + y * sin(j * tau / n)) for j in range(n)])
    return grid(n, len(line) - 1, lambda u, v: rings[round(v * (len(line) - 1))][round(u * n)], mat, sub=sub)


def stonework(profile, mat, n=48):
    return grid(n, len(profile) - 1, lambda u, v: (profile[round(v * (len(profile) - 1))][0] * cos(u * tau), profile[round(v * (len(profile) - 1))][0] * sin(u * tau), profile[round(v * (len(profile) - 1))][1]), mat, sub=1, name='Moulding')


make('Tortuga')
stonework([(.01, .001), (1.153, .001), (1.161, .042), (1.147, .111), (1.128, .122),
          (1.078, .125), (1.067, .167), (.78, .171), (.01, .17)], 'shadow')
# Radial plates sit proud of a recessed carapace with dark seams.


def shield(a, t):
    return Vector((1.023 * cos(a) * sin(t), 1.084 * sin(a) * sin(t), .387 + .685 * cos(t)))


grid(64, 32, lambda u, v: shield(u * tau, 1.965 * (1 - v)), 'shadow')
for row, (count, top, bottom) in enumerate([(6, .105, .642), (11, .643, 1.142), (17, 1.146, 1.481), (26, 1.49, 1.765)]):
    for i in range(count):
        a = (i + .5 * (row % 2)) * tau / count

        def plate(u, v):
            t = bottom + (top - bottom) * v
            b = a + (u - .5) * .977 * tau / count * (1 - .175 * abs(2 * v - 1)**3)
            p = shield(b, t + .027 * cos(u * tau))
            k = (sin(pi * u) * sin(pi * v))**.56
            return p + (p - Vector((0, 0, .396))).normalized() * (.008 + .065 * k + .005 * sin(k * 26))
        grid(13, 10, plate, 'shell' if row % 2 else 'limestone', False)
# Stocky legs and individually modelled claws.
for sign in [-1, 1]:
    for front in [-1, 1]:
        a = front * .82
        sph((.705 * sign, .642 * front, .369), (.381, .228, .219), 'shell', a * sign, 22)
        for digit in range(4):
            x = sign * (.723 + .085 * digit)
            y = front * (.872 - .052 * digit)
            sph((x, y, .297), (.082, .159, .113), 'limestone', sign * front * (-.61), 14)
            sph((x + sign * .086, y + front * .106, .236),
                (.041, .097, .048), 'shadow', sign * front * (-.53), 12)
            for j in range(3):
                sph((x - sign * .037 * j, y - front * .048 * j, .391 + .031 * j),
                    (.059, .049, .034), 'shell', 0, 10)
# A continuous neck, cranium and beak with recessed eyes.
rows = [(-.612, .409, .157, .143), (-.836, .395, .196, .198), (-1.065, .436, .166, .152), (-1.242, .509, .199, .18),
        (-1.337, .532, .211, .193), (-1.5, .51, .172, .14), (-1.598, .468, .092, .063), (-1.625, .451, .009, .015)]


def head(u, v):
    y, z, w, h = rows[round(v * (len(rows) - 1))]
    return (w * cos(u * tau), y, z + h * sin(u * tau))


grid(26, len(rows) - 1, head, 'limestone', sub=2, name='Beak')
for i in range(6):
    y = -.945 - .036 * i
    pipe([(.165 * cos(j * tau / 20), y, .42 + .012 * i + .156 * sin(j * tau / 20))
         for j in range(21)], .014, 'shell')
for s in [-1, 1]:
    sph((s * .153, -1.437, .575), (.047, .054, .048), 'shadow', 0, 24)
    sph((s * .175, -1.462, .576), (.028, .033, .029), 'bronze')
    pipe([(s * .166, -1.366, .546), (s * .201, -1.417, .635), (s * .175, -1.475, .628),
         (s * .128, -1.53, .561)], [.009, .037, .023, .006], 'chalk', 10, 2)
    pipe([(s * .193, -1.369, .481), (s * .173, -1.481, .446),
         (s * .115, -1.568, .437), (0, -1.614, .456)], .011, 'shadow', 8, 2)
    sph((s * .05, -1.578, .524), (.013, .023, .013), 'bronze')
    for i in range(4):
        for j in range(3):
            sph((s * (.151 + .012 * j), -1.20 - .046 * i, .50 + .053 * j), (.031, .026, .039), 'shell', .1, 10)
stonework([(.01, .846), (.626, .846), (.724, .893), (.799, .948), (.804, .993), (.778, 1.024),
          (.686, 1.04), (.677, 1.133), (.723, 1.167), (.702, 1.211), (.011, 1.222)], 'chalk')

make('Palm')
# A twisted trunk with successively overlapping diamond scales and an acanthus capital.


def trunk(a, t, d=0):
    r = .548 + .133 * (1 - t)**4 + .188 * t**10 + .024 * sin(11 * a + 9 * t) + d
    return Vector((r * cos(a), r * sin(a), 14.01 * t))


grid(98, 104, lambda u, v: trunk(tau * u, v), 'shadow')
scars = random.Random(309)
for j in range(23):
    for k in range(11):
        tilt, split, crest, phase = (scars.random() for _ in range(4))
        chipped = scars.random() < .247

        def bark(u, v):
            # Independent growth direction, fracture and wear on every leaf scar.
            curve = sin(pi*u) * sin(pi*v)
            a = (k + (.5 if j % 2 else 0) + u - .5 + (tilt-.5)*.22*curve + .048*sin(j*.71)) * tau / 11
            t = (j + .059 + .885*v + (.578-.421*v)*abs(2*u-1) + .086*sin(9*u+phase*6)*curve + .14*(tilt-.5)*u) / 24
            flake = exp(-((u-.1-.8*split)**2/.008 + (v-.76)**2/.056)) if chipped else 0
            rib = sin(pi*(u*7+.68*v+phase)) + .48*sin(pi*(u*11-1.12*v+phase))
            relief = (.046+.041*crest+.036*v)*curve**.61 + (.013*rib-.078*flake)*curve
            return trunk(a, t, .011 + relief + .024*v**6*sin(pi*u))
        grid(16, 15, bark, 'limestone' if scars.random() > .218 else 'shell', False)
        if crest > .671:
            pipe([bark(.48 + .086*sin(phase*5+t*.243), .141+t*.067) for t in range(12)],
                 [.006 + .011*sin(t*pi/11) for t in range(12)], 'shell', 6)
for i in range(17):
    a = i * tau / 17

    def blade(u, v):
        w = (u - .5) * .491 * sin(v * pi)**.45
        r = .594 + .449 * v * v + .156 * sin(v * pi) - abs(w) * .518 + .052 * sin(u * pi * 5) * sin(v * pi)
        return (r * cos(a) - w * sin(a), r * sin(a) + w * cos(a), 11.839 + v * 2.375 - .429 * v**8)
    grid(12, 20, blade, 'chalk', False)
    pipe([blade(.5, k / 16) for k in range(17)], [.047 * (1 - k / 17) + .009 for k in range(17)], 'limestone')
stonework([(.01, 13.729), (.878, 13.752), (1.037, 13.838),
          (1.091, 13.95), (1.039, 14.03), (.01, 14.06)], 'limestone')
make('Reed')
# A second cut of stone for the smaller nave-side buttresses. The channels die
# into a round foot and fork into a leaf capital without exposed cylinder ends.


def shaft(a, t, d=0.):
    collar = min(1., max(0., (t - .046) * 15), max(0., (1 - t) * 12))
    flutes = (.5 + .5 * cos(a * 13 + .46 * sin(t * 9)))**2.1
    r = .524 + .149 * (1 - t)**3 + .222 * t**10 + (.026 - .111 * flutes) * \
        collar + .0027 * sin(42 * a + 13 * t) + d
    return Vector((r * cos(a), r * sin(a), 14.01 * t))


grid(130, 97, lambda u, v: shaft(u * tau, v), 'shell')
for j in range(13):
    a = tau * (j + .5) / 13
    pipe([shaft(a, t / 36 + .059, .002) for t in range(31)],
         [.013 + .019 * sin(t * pi / 30) for t in range(31)], 'limestone', 7)
for k in range(9):
    height = 1.24 + 1.36 * k
    grid(104, 5, lambda u, v: shaft(u * tau, (height + .036 * v) / 14.01, .004 + .004 * sin(pi * v)), 'shadow')
for j in range(13):
    a0 = tau * j / 13

    def acanthus(u, v):
        f = sin(pi * v)**.62
        t = (11.96 + 1.963 * v - .307 * v**8) / 14.01
        a = a0 + (u - .5) * (.379 + .092 * sin(v * pi * 7)) * f
        return shaft(a, t, .072 + .149 * f + .185 * v**7 + .073 * sin(u * pi * 3) * f)
    grid(15, 18, acanthus, 'limestone', False)
    pipe([acanthus(.5, i / 18) for i in range(19)], [.018 + .037 * sin(i * pi / 18)
         for i in range(19)], 'chalk', 8)
    a = tau * (j + .5) / 13
    sph(shaft(a, .965, .154), (.116, .116, .143), 'chalk', a, 12)
for h in [.563, .733, 13.69]:
    stonework([(.483, h - .075), (.657, h - .06), (.732, h),
              (.702, h + .054), (.6, h + .077), (.486, h + .08)], 'limestone')
make('Archivolt')
# Individually bevelled wedge stones stepped in depth, around the open doorway.
for layer in range(5):
    count = 35 + 2 * layer
    w = 3.3 + .32 * layer
    height = 9 + .8 * layer

    def arc(t, d, z):
        x = (2 * t - 1) * w
        y = 4 * t * (1 - t) * height
        normal = Vector((height * (2 * t - 1) * 2, 0, w)).normalized()
        return Vector((x, -1 - layer * .326 - z, y)) + normal * d
    contour = [(-.198, -.156), (.204, -.154), (.182, .112), (.14, .151), (.101, .144),
               (.09, .192), (.042, .222), (-.036, .222), (-.081, .177), (-.118, .124), (-.178, .087)]
    for j in range(count):
        v = []
        depth = rng.uniform(-.018, .019)
        for k in range(5):
            t = (j + .009 + .982 * k / 4) / count
            v.extend([arc(t, d, z + depth) for d, z in contour])
        n = len(contour)
        f = []
        for k in range(4):
            for i in range(n):
                a = k * n + i
                b = k * n + (i + 1) % n
                f.append((b, a, a + n, b + n))
        f += [tuple(range(n)), tuple(range(5 * n - 1, 4 * n - 1, -1))]
        ob = obj('Voussoir', v, f, 'limestone' if layer % 2 == 0 else 'chalk', bevel=.012)
        for p in ob.data.polygons:
            p.use_smooth = False
    if layer % 2 == 1:
        for j in range(92):
            t = (j + .5) / 92
            pt = arc(t, 0, .203)
            sph(pt, (.081, .067, .084), 'shell', 0, 10)
# Keep an editable copy with construction modifiers before triangulation.
bpy.context.scene.unit_settings.system = 'METRIC'
for c in bpy.data.collections:
    if c.name == 'Reed':
        for ob in c.objects:
            ob.location = (6.64, -5, 0)
            ob.rotation_euler.x = -.265
    if c.name == 'Palm':
        for ob in c.objects:
            ob.location = (3.8, -5, 1.18)
            ob.rotation_euler.x = -.265
    if c.name == 'Tortuga':
        for ob in c.objects:
            ob.location = (3.8, -5, 0)
bpy.ops.wm.save_as_mainfile(filepath=str(root / 'blender/Portal.blend'), compress=True)
runpy.run_path(str(root / 'blender/export.py'))
