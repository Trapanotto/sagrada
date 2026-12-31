import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { canopyCluster, sedges, lilies, lawn } from './flora'
import { leafMaterial, margin, plane } from './botany'
import * as T from 'three'
import { Fabric, seed, circle, vec, sweep, type XYZ } from './fabric'
import type { Palette } from './atelier'

// Cut-out sprays with open spaces between twigs keep the silhouette light at a distance.
export function foliage() {
  const random = seed(457)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 768
  const ctx = canvas.getContext('2d')!
  ctx.scale(1.5, 1.5)
  ctx.lineCap = 'round'
  function shoot(x: number, y: number, a: number, len: number, n: number) {
    const u = x + Math.cos(a) * len,
      v = y + Math.sin(a) * len
    const exposure = 0.63 + 0.347 * Math.min(1, Math.hypot(u - 256, v - 256) / 189)
    ctx.strokeStyle = '#604933'
    ctx.lineWidth = 0.65 + n * 0.76
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(u, v)
    ctx.stroke()
    if (n > 0) {
      for (const side of [-1, 0, 1]) {
        shoot(
          u,
          v,
          a + side * (0.42 + random() * 0.61) + random() * 0.31 - 0.155,
          len * (0.52 + 0.28 * random()),
          n - 1,
        )
      }
    } else {
      for (let k = 0; k < 6; k++) {
        const angle = a + k * 2.4
        const r = 2 + random() * 17
        const hue = random()
        ctx.fillStyle = 'hsl(' + (68 + 29 * hue) + ' 39% ' + (32 + 13 * hue + random() * 6) * exposure + '%)'
        ctx.beginPath()
        ctx.save()
        ctx.translate(u + r * Math.cos(angle), v + r * Math.sin(angle))
        ctx.rotate(angle)
        const length = 8 + random() * 11
        ctx.scale(length, length * (0.67 + 0.36 * random()))
        ctx.moveTo(0, 0)
        for (const [x, y] of margin) ctx.lineTo(y, x)
        for (let j = margin.length - 2; j >= 0; j--) ctx.lineTo(margin[j][1], -margin[j][0])
        ctx.closePath()
        ctx.fill()
        ctx.restore()
      }
    }
  }
  for (let i = 0; i < 7; i++) shoot(256, 256, (i * circle) / 7, 58 + random() * 24, 3)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return new T.MeshLambertMaterial({ map, emissive: 0x151b08, alphaTest: 0.31, side: T.DoubleSide })
}

const card = new T.PlaneGeometry(1, 1, 3, 3)
const verts = card.attributes.position
for (let i = 0; i < verts.count; i++) {
  const x = verts.getX(i),
    y = verts.getY(i)
  verts.setZ(i, 0.39 * x * x - 0.46 * y * y + 0.17 * x * y)
}
card.computeVertexNormals()
// The first street rows face the public walking area. Grow a compact pollard
// with short forks above the straight shafts supplied by the city block.
const pollard = [0, 1].map((id) => {
  const sockets: T.Vector3[] = []
  const branches: T.BufferGeometry[] = []
  for (let i = 0; i < 8; i++) {
    const a = 2.39996 * i + id
    const radius = 1.608 + 0.39 * Math.cos(i * 5.9 + id) - 0.782 * (i / 7) ** 3
    const start = vec(0, -0.946 + 0.127 * i, 0)
    const end = vec(radius * Math.cos(a), -0.357 + 0.263 * i, radius * Math.sin(a))
    const bend = start
      .clone()
      .lerp(end, 0.489)
      .add(vec(0.187 * Math.sin(a), -0.168, 0.213 * Math.cos(a)))
    sockets.push(end)
    branches.push(sweep(new T.CatmullRomCurve3([start, bend, end]), 6, 7, (t) => 0.107 * (1 - 0.863 * t)))
  }
  const geometry = mergeGeometries(branches)
  geometry.name = 'Allee / Kopfschnitt'
  return { sockets, geometry }
})
export function grove(f: Fabric, m: Palette, leaves: T.Material) {
  const rng = seed(3280)
  const growth = seed(3421)
  function tuft(p: XYZ, size: number, n: number) {
    if (n < 12) return canopyCluster(f, p, size, n, growth)
    if (n === 13 && Math.abs(p[0]) < 120 && Math.abs(p[2] + 45) < 81) {
      const { geometry, sockets } = pollard[Math.floor(growth() * pollard.length)]
      const angle = circle * growth()
      f.add(m.bark, geometry, p, [1, 1, 1], angle)
      for (const socket of sockets) {
        const joint = socket.clone().applyAxisAngle(vec(0, 1, 0), angle)
        canopyCluster(
          f,
          joint
            .clone()
            .add(vec(...p))
            .toArray(),
          2.117,
          4,
          growth,
          joint.normalize(),
        )
      }
      return
    }
    // The enclosed courtyards and outlying streets retain the alpha-cut canopies.
    for (let i = 0; i < n; i++) {
      const a = p[0] + p[2] + 2.39996 * i + 0.391 * rng()
      const q = new T.Quaternion().setFromEuler(
        new T.Euler((rng() - 0.5) * 1.9, a, (rng() - 0.5) * 1.71, 'YXZ'),
      )
      const s = size * (0.59 + rng() * 0.67)
      f.add(
        leaves,
        card,
        [
          p[0] + (Math.cos(a) * 0.234 + (rng() - 0.5) * 0.35) * size,
          p[1] + (rng() - 0.5) * size * 0.53,
          p[2] + (Math.sin(a) * 0.234 + (rng() - 0.5) * 0.35) * size,
        ],
        [s, s * 0.81, 1],
        q,
      )
    }
  }
  function tree(x: number, z: number, h: number, specimen = false) {
    if (specimen) return plane(f, m, x, z, h, tuft)
    const rand = seed(Math.floor(x * 117 + z * 59))
    const origin = vec(x, 0, z)
    const radius = 0.018 * h + 0.082
    f.solid(x, z, radius * 2, radius * 2)
    const wood: T.BufferGeometry[] = []
    const phase = rand() * circle
    function limb(points: T.Vector3[], r: number, taper: number, steps: number, sides: number) {
      const path = new T.CatmullRomCurve3(points)
      path.arcLengthDivisions = steps * 3
      wood.push(
        sweep(
          path,
          steps,
          sides,
          (t, a) =>
            r *
            (1 - (1 - taper) * t) *
            (1 +
              0.063 * Math.sin(a * 5 + t * 4 + phase) +
              0.046 * Math.cos(a * 3 - t * 7) +
              0.49 * (1 - t) ** 9),
        ),
      )
      return path
    }
    const along = (a: number, r: number, height: number) => vec(Math.cos(a) * r, height, Math.sin(a) * r)
    const trunk = limb(
      [
        vec(0, -0.16, 0),
        along(phase, radius * 0.17, 0.57),
        along(phase, radius * 0.8, h * 0.192),
        along(phase + 0.57, radius * 1.38, h * 0.346),
        along(phase + 1.59, radius * 1.7, h * 0.467),
      ],
      radius,
      0.436,
      19,
      18,
    )
    for (let i = 0; i < 8; i++) {
      const a = phase + 2.39996 * i + 0.27 * rand()
      const span = radius * (2.42 + 1.65 * rand())
      limb(
        [
          trunk.getPointAt(0.113),
          along(a, radius * 0.91, radius * 0.413),
          along(a + 0.127, span * 0.64, -0.018),
          along(a - 0.085, span, -0.165),
        ],
        radius * 0.517,
        0.136,
        6,
        7,
      )
    }
    for (let i = 0; i < 8; i++) {
      const a = i * 2.39996 + phase + 0.483 * rand()
      const span =
        h * (0.276 + 0.139 * rand() - (0.176 * i) / 7) * (0.967 + 0.157 * Math.sin(a + phase + 0.357 * z))
      const start = trunk.getPointAt(0.483 + i * 0.073)
      const end = along(
        a,
        span,
        h * (0.526 + (0.294 * i) / 7 + 0.128 * rand() + 0.043 * Math.cos(a * 1.416 + x)),
      )
      const elbow = start
        .clone()
        .lerp(end, 0.396)
        .add(along(a + 1.57, (rand() - 0.5) * h * 0.117, h * (rand() - 0.493) * 0.133))
      const arm = limb(
        [
          start,
          elbow,
          end
            .clone()
            .lerp(elbow, 0.297)
            .add(along(a, 0.043 * h, -h * 0.045)),
          end,
        ],
        radius * (0.374 + 0.143 * rand()),
        0.095,
        10,
        9,
      )
      for (let j = 0; j < 4; j++) {
        const az = a + (j % 2 ? 1 : -1) * (0.46 + rand() * 1.23)
        const pin = arm.getPointAt(0.357 + 0.207 * j)
        const tip =
          j === 3
            ? end
            : pin.clone().add(along(az, h * (0.091 + 0.11 * rand()), h * (0.071 + 0.137 * rand())))
        // Lift low runners above the pedestrian zone. Inner fork
        // positions retain more shade while exposed shoots arch upwards.
        tip.y = Math.max(tip.y, 3.196)
        if (j !== 3)
          limb(
            [
              pin,
              pin
                .clone()
                .lerp(tip, 0.56)
                .add(along(az + 0.72, h * 0.028, -h * 0.034)),
              tip,
            ],
            radius * 0.146,
            0.097,
            4,
            6,
          )
        const axis = j === 3 ? arm.getTangentAt(1) : tip.clone().sub(pin).normalize()
        canopyCluster(
          f,
          origin.clone().add(tip).toArray(),
          Math.min(2.338, h * (0.183 + 0.093 * rand())),
          4,
          growth,
          axis,
        )
      }
    }
    const trunkMesh = mergeGeometries(wood)
    trunkMesh.name = 'Allee / Stamm'
    f.add(m.bark, trunkMesh, [x, 0, z])
  }
  return { tree, tuft }
}

const boulders = Array.from({ length: 5 }, (_, k) => {
  const skin = new T.IcosahedronGeometry(1, 5)
  skin.deleteAttribute('normal')
  skin.deleteAttribute('uv')
  const rock = mergeVertices(skin)
  const xyz = rock.attributes.position
  for (let i = 0; i < xyz.count; i++) {
    const x = xyz.getX(i),
      y = xyz.getY(i),
      z = xyz.getZ(i)
    const f = 1 + 0.21 * Math.sin(x * 5 + k) * Math.cos(z * 6 + y * 4) + 0.07 * Math.cos(17 * x + 3 * y + k)
    xyz.setXYZ(i, x * f, Math.min(y, 0.7) * f + 0.14 * z, z * f)
  }
  rock.computeVertexNormals()
  return rock
})
export function shore(f: Fabric, m: Palette, tuft: ReturnType<typeof grove>['tuft']) {
  lawn(f)
  const rng = seed(1236)
  const at = (a: number, r: number, y: number): XYZ => [
    82 + Math.sin(a) * (12 + r),
    y,
    -60 + Math.cos(a) * (18 + r),
  ]
  const scatter = seed(8261)
  for (const angle of [-0.837, -0.526, 0.186, 1.747, 3.81]) {
    for (let j = 0; j < 19; j++) {
      const size = 0.626 + 0.512 * scatter()
      // Spiral beds offset the pads from one another as they spread.
      const theta = j * 2.39996,
        radius = 0.231 * Math.sqrt(j) + 0.073 * (scatter() - 0.5)
      const pos = at(
        angle + 0.013 + (radius * Math.cos(theta)) / 16,
        -1.9 + radius * Math.sin(theta),
        0.011 + 0.007 * scatter(),
      )
      const variant = j === 0 ? 4 : j === 8 ? 5 : j === 16 ? 3 : Math.floor(scatter() * 3)
      f.add(leafMaterial, lilies[variant], pos, [size, size, size], circle * scatter())
    }
  }
  for (let i = 0; i < 112; i++) {
    const a = (i * circle) / 112 + 0.05 * Math.sin(i * 2.7)
    const clump = 0.5 + 0.26 * Math.sin(7 * a) + 0.22 * Math.cos(13 * a)
    const s = 0.21 + rng() * 0.6 + clump * 0.34
    f.add(
      m.crag,
      boulders[i % 5],
      at(a, rng() * 0.56 - 0.29, -0.095),
      [s, s * (0.36 + rng() * 0.52), s * 0.89],
      rng() * circle,
    )
    for (let j = 0; j < 5; j++) {
      const r = rng() * 0.93 - 0.4
      const l = 0.039 + rng() * 0.18
      f.add(m.crag, boulders[j], at(a + rng() * 0.038, r, 0.002), [l, l * 0.66, l * 0.89], rng() * circle)
    }
    for (let j = 0; j < 9; j++) {
      const r = 0.51 + rng() * (1.24 + clump * 4.3)
      const height = 0.055 + (0.2 + 0.75 * clump) * rng() ** 2
      const variant = sedges[Math.floor(rng() * 3)]
      const position = at(a + rng() * 0.042, r, -0.027)
      const yaw = rng() * circle
      // The western edge of the basin meets the paved forecourt.
      if (position[0] < 70.047 && Math.abs(position[2] + 60) < 17.39) continue
      f.add(leafMaterial, variant, position, [0.74, height, 0.74], yaw)
    }
    if (clump > 0.56) {
      const p = at(a, 0.76 + rng() * 1.4, 0.24)
      const diameter = 0.54 + clump * rng() * 1.53
      if (p[0] > 70.72 || Math.abs(p[2] + 60) > 18.31) tuft(p, diameter, 11)
      for (let j = 0; j < 4; j++) {
        const h = 0.22 + rng() * 0.82
        f.add(leafMaterial, sedges[j % 3], at(a + rng() * 0.04, -0.41 - rng() * 0.41, 0), [0.68, h, 0.68], a)
      }
    }
  }
}
