import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { circle, sweep, seed, vec, distantGeometry, type Fabric, type XYZ } from './fabric'
import type { Palette } from './atelier'

const { sin, cos, PI } = Math
const up = vec(0, 1, 0)
export const leafMaterial = new T.MeshStandardMaterial({
  name: 'leaf',
  vertexColors: true,
  roughness: 0.676,
  side: T.DoubleSide,
})
const foliage = ['#758f49', '#789a47', '#588038', '#739345', '#477538', '#a5a955', '#476535'].map(
  (c) => new T.Color(c),
)

// Half of a palmate leaf, in units of its length. Retain lobes at distance.
export const margin = [
  [0.075, -0.032],
  [0.193, 0.016],
  [0.213, 0.112],
  [0.408, 0.171],
  [0.353, 0.204],
  [0.51, 0.329],
  [0.269, 0.334],
  [0.347, 0.457],
  [0.319, 0.511],
  [0.462, 0.748],
  [0.258, 0.685],
  [0.195, 0.729],
  [0.133, 0.611],
  [0.14, 0.817],
  [0.081, 0.801],
  [0, 1],
]
export class Blades {
  xyz: number[] = []
  // Each strip carries its own lamina coordinates, independent of the
  // orientation and non-uniform scale of each shoot instance.
  uv: number[] = []
  tint: number[] = []
  triangles: number[] = []
  simple: number[] = []
  vertex(p: T.Vector3, col: T.Color, shade = 1, u = 0, v = 0) {
    this.uv.push(u, v)
    this.xyz.push(p.x, p.y, p.z)
    this.tint.push(col.r * shade, col.g * shade, col.b * shade)
    return this.xyz.length / 3 - 1
  }
  strip(a: number, b: number, c: number, d: number) {
    this.triangles.push(a, b, c, b, d, c)
    this.simple.push(a, b, c, b, d, c)
  }
  geometry(name: string, detail = 52, cell?: number) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.xyz, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.tint, 3))
    if (this.uv.some((u) => u !== 0)) g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    g.setIndex(this.triangles)
    g.computeVertexNormals()
    g.name = name
    g.userData.detail = detail
    if (cell) g.userData.cell = cell
    const far = new T.BufferGeometry()
    for (const [key, attr] of Object.entries(g.attributes)) if (key !== 'normal') far.setAttribute(key, attr)
    far.setIndex(this.simple)
    far.computeVertexNormals()
    far.name = name
    distantGeometry.set(g, far)
    return g
  }
}

// Plane shoots are built with gravity along -Y. A shoot is yawed towards a
// particular light gap in the scaffold, never flipped over its attachment.
// The pendulous, lateral and apical sprays therefore have quite different
// silhouettes even on the far mesh.
function shoot(id: number) {
  const leaves = new Blades(),
    rng = seed(12977 + id * 239)
  const wood = new T.Color('#624836'),
    greenwood = new T.Color('#98a14d')
  const bronze = new T.Color('#ac7836'),
    ochre = new T.Color('#b9ad5e')
  const tilt = [-0.356, -0.074, 0.171, 0.41, 0.754, 1.176][id]
  const fresh = id >= 4
  const hat = vec(cos(tilt), sin(tilt), 0)
  const sprig = (a: T.Vector3, b: T.Vector3, start: number, end: number, color: T.Color) => {
    const axis = b.clone().sub(a).normalize()
    const tangent = axis
      .clone()
      .cross(vec(0.243, 0.903, 0.183))
      .normalize()
    const bitangent = tangent.clone().cross(axis)
    // Near twigs have a round, tapering section. Extend the two ends
    // through their joint so the segments remain joined at a change of angle.
    const petiole = start < 0.004
    const count = petiole ? 4 : 8
    const origin = a.clone().addScaledVector(axis, -start * 0.479)
    const endPoint = b.clone().addScaledVector(axis, end * 0.396)
    const base = leaves.xyz.length / 3
    for (let i = 0; i < count; i++) {
      const angle = (circle * i) / count
      const spoke = tangent.clone().multiplyScalar(cos(angle)).addScaledVector(bitangent, sin(angle))
      const exposure = 0.831 + 0.147 * spoke.y + 0.042 * cos(3 * angle + a.z * 16)
      const pattern = petiole ? 23 : 21
      leaves.vertex(origin.clone().addScaledVector(spoke, start * 0.848), color, exposure, pattern, 0)
      leaves.vertex(endPoint.clone().addScaledVector(spoke, end * 0.864), color, exposure * 1.139, pattern, 1)
      const j = base + 2 * i,
        k = base + 2 * ((i + 1) % count)
      leaves.triangles.push(j, k, j + 1, k, k + 1, j + 1)
    }
    if (!petiole) {
      leaves.simple.push(base, base + count, base + 1, base + count, base + count + 1, base + 1)
      // The end of each woody extension holds an apical bud.
      if (end < 0.005) {
        const crown = leaves.vertex(b.clone().addScaledVector(axis, 0.019), bronze, 0.935, 21, 1.05)
        for (let j = 0; j < count; j++)
          leaves.triangles.push(base + j * 2 + 1, base + ((j + 1) % count) * 2 + 1, crown)
      }
    }
  }
  const spine = [vec(0, 0, 0)]
  const tip = hat.multiplyScalar(1.18 + 0.25 * rng())
  const sway = (rng() - 0.5) * 0.26
  for (let j = 1; j <= 7; j++) {
    const t = j / 7
    const p = tip.clone().multiplyScalar(t)
    p.y += -0.126 * sin(PI * t) + 0.105 * t * t
    p.z += sway * t * t + 0.047 * sin(7 * t + id * 0.39)
    spine.push(p)
    const w = (n: number) => 0.0184 - (0.014 * n) / 7
    sprig(spine[j - 1], p, w(j - 1), w(j), wood)
  }
  const count = fresh ? 7 : 6
  for (let j = 0; j < count; j++) {
    const sign = j % 2 ? -1 : 1
    const collar = spine[j + 1]
    const b = sign * (0.751 + 0.654 * rng() + 0.103 * sin(j))
    const angle = tilt * 0.747 + 0.834 * (rng() - 0.59)
    const scale = (0.47 + 0.332 * rng()) * (1 - (0.297 * j) / count)
    const end = collar
      .clone()
      .addScaledVector(vec(cos(angle) * cos(b), sin(angle), cos(angle) * sin(b)), scale)
    const knee = collar
      .clone()
      .lerp(end, 0.513)
      .add(vec(0.012, -0.094 + 0.106 * rng(), sign * 0.045))
    sprig(collar, knee, 0.009, 0.0057, wood)
    sprig(knee, end, 0.0057, 0.0028, wood)
    const units = 6 + Math.floor(3 * rng())
    const hue = foliage[Math.floor(foliage.length * rng())]
    for (let i = 0; i < units; i++) {
      const t = 0.104 + (0.89 * (i + 0.29 * rng())) / units
      const node = t < 0.51 ? collar.clone().lerp(knee, t / 0.51) : knee.clone().lerp(end, (t - 0.51) / 0.49)
      const az = b + (i % 2 ? 1 : -1) * (0.671 + rng() * 0.892)
      // Mature leaves hang on longer petioles. Smaller translucent tips
      // open upward, while inner leaves reach out from beneath them.
      const young = fresh && i >= units - 2
      const size = (0.131 + 0.091 * rng()) * (young ? 0.755 : 1.029 - 0.093 * t)
      const rise = 0.9 * rng() - 0.521 + 0.238 * tilt + (young ? 0.439 : 0)
      const dir = vec(cos(az), rise, sin(az)).normalize()
      const root = node.clone().addScaledVector(dir, size * (0.297 + 0.212 * rng()))
      root.y += 0.025
      sprig(node, root, 0.00215, 0.0014, greenwood)
      const twist = (rng() - 0.5) * 1.16
      const edge = dir.clone().cross(up).normalize().applyAxisAngle(dir, twist)
      const normal = edge.clone().cross(dir).normalize()
      const breadth = 0.883 + 0.218 * rng()
      const sway = 0.114 * (rng() - 0.5)
      const cup = 0.154 + 0.219 * rng()
      const wilt = 0.139 + 0.226 * rng() + (id === 0 ? 0.129 : 0)
      const damage = rng() < 0.081
      const torn = damage ? 1 + Math.floor(rng() * 12) : -1
      const dry = rng() < (id < 2 ? 0.147 : 0.051)
      const dye = hue.clone().lerp(foliage[(i + j + id) % foliage.length], 0.213 + rng() * 0.412)
      if (young) dye.lerp(ochre, 0.216)
      if (dry) dye.lerp(bronze, 0.193)
      const exposure = T.MathUtils.smoothstep(node.x * 0.264 + node.y * 0.517 + t * 0.35, 0.01, 1.1)
      const shade = (0.664 + 0.456 * exposure) * (0.771 + 0.374 * rng())
      const pt = (x: number, y: number, fold: number) => {
        const p = root.clone().addScaledVector(dir, y * size)
        p.addScaledVector(edge, (breadth * x + sway * y * y) * size)
        p.addScaledVector(normal, (fold + cup * Math.abs(x) + twist * x * y * 0.148) * size)
        p.y -= wilt * size * y * y
        return p
      }
      const add = (x: number, y: number, z: number, tone: number, c = dye) =>
        leaves.vertex(pt(x, y, z), c, tone * shade, 18 + 1.93 * x, y)
      const stalk = add(0, 0, 0, 0.742)
      const base = add(0, 0.192, -0.011, 1.122)
      const middle = add(0, 0.596, 0.026, 1.062)
      const tip = add(0, 1, -0.014, 1.103, dry ? bronze : dye)
      // The high mesh follows the five major ribs. A rolled lip and
      // alternating valley folds break up highlights at the lobe edges.
      for (const s of [-1, 1]) {
        const ribWidth = 0.93 + 0.113 * rng()
        const vein = add(0.175 * s, 0.371, -0.009, 1.064)
        const rib = add(0.203 * s, 0.443, 0.011, 1.039)
        const wing = add(0.083 * s, 0.643, 0.019, 0.994)
        const face = (a: number, b: number, c: number, low = false) => {
          const ix = low ? leaves.simple : leaves.triangles
          // The larger lobes carry small, uneven teeth. These vertices
          // belong to the close mesh only; avoid random draws that would
          // alter the attachment and colour of subsequent leaves.
          const j = edge.indexOf(b)
          if (!low && j >= 0 && edge[j + 1] === c && [3, 5, 7, 9, 10, 13, 15].includes(j)) {
            const notch = vec(leaves.xyz[3 * b], leaves.xyz[3 * b + 1], leaves.xyz[3 * b + 2])
            const next = vec(leaves.xyz[3 * c], leaves.xyz[3 * c + 1], leaves.xyz[3 * c + 2])
            const d = next.clone().sub(notch)
            const alpha = 0.59 + 0.144 * sin(5 * j + az * 36)
            const point = notch
              .lerp(next, alpha)
              .addScaledVector(normal, 0.011 * size * cos(az * 98 + j))
              .addScaledVector(d.clone().cross(normal), s * 0.124)
            const q = leaves.vertex(
              point,
              dye,
              0.898 * shade,
              T.MathUtils.lerp(leaves.uv[b * 2], leaves.uv[c * 2], alpha),
              T.MathUtils.lerp(leaves.uv[b * 2 + 1], leaves.uv[c * 2 + 1], alpha),
            )
            if (s > 0) ix.push(a, q, b, a, c, q)
            else ix.push(a, b, q, a, q, c)
            return
          }
          if (s > 0) ix.push(a, c, b)
          else ix.push(a, b, c)
        }
        const edge: number[] = [stalk]
        for (let k = 0; k < 15; k++) {
          const [x, y] = margin[k]
          const tear = torn === k && s === 1
          const px = Math.min(0.515, x * ribWidth * (tear ? 0.877 : 1))
          const crest = k === 5 || k === 9 ? -0.037 : 0.017
          const ripple = sin(k * 2.2 + twist) * 0.018 + (rng() - 0.5) * 0.028
          const fold = crest + ripple + (dry ? 0.124 * px : 0)
          const tint = (dry && (k === 5 || k >= 13)) || tear ? bronze : dye
          edge.push(add(s * px, y, fold, 0.813 + 0.206 * y + 0.067 * cos(k), tint))
        }
        edge.push(tip)
        for (let k = 0; k < 6; k++) face(base, edge[k], edge[k + 1])
        face(base, edge[6], edge[7])
        for (let k = 7; k < 10; k++) face(vein, edge[k], edge[k + 1])
        face(base, edge[7], vein)
        face(vein, edge[10], rib)
        face(base, vein, rib)
        face(base, rib, middle)
        face(rib, edge[10], edge[11])
        face(rib, edge[11], edge[12])
        face(rib, edge[12], edge[13])
        face(rib, edge[13], middle)
        face(middle, edge[13], wing)
        for (let k = 13; k < 16; k++) face(wing, edge[k], edge[k + 1])
        face(middle, wing, tip)
        face(base, stalk, edge[6], true)
        face(base, edge[6], edge[10], true)
        face(base, edge[10], tip, true)
      }
    }
  }
  return leaves.geometry('Platane / Blattzweig ' + id, 91, 16)
}
// Pendulous seed balls grow singly or in pairs on the older plane trees.
// Build these in world-up orientation so they hang below inclined branches.
function planeFruit(pair: boolean) {
  const mesh = new Blades(),
    rng = seed(pair ? 65 : 836)
  const stalk = new T.Color('#92733f')
  const husk = new T.Color('#9a7445')
  const length = pair ? 0.219 : 0.152
  const point = (t: number) => vec(0.036 * t * t, -length * t, 0.011 * t)
  for (const d of [vec(0.002, 0, 0), vec(0, 0, 0.002)]) {
    for (let i = 0; i <= 5; i++) {
      const v = point(i / 5)
      const k = mesh.vertex(v.clone().sub(d), stalk)
      mesh.vertex(v.clone().add(d), stalk)
      if (i) mesh.strip(k - 2, k - 1, k, k + 1)
    }
  }
  for (const t of pair ? [0.563, 1] : [1]) {
    const centre = point(t)
    const ball = new T.IcosahedronGeometry(0.026, 1).attributes.position
    for (let i = 0; i < ball.count; i += 3) {
      const a = new T.Vector3().fromBufferAttribute(ball, i)
      const b = new T.Vector3().fromBufferAttribute(ball, i + 1)
      const c = new T.Vector3().fromBufferAttribute(ball, i + 2)
      const tip = a
        .clone()
        .add(b)
        .add(c)
        .normalize()
        .multiplyScalar(0.027 + 0.003 * rng())
      const k = mesh.vertex(centre.clone().add(a), husk, 0.727)
      mesh.vertex(centre.clone().add(b), husk, 0.927)
      mesh.vertex(centre.clone().add(c), husk, 0.871)
      mesh.vertex(centre.clone().add(tip), husk, 1.069 + 0.379 * rng())
      mesh.triangles.push(k, k + 1, k + 3, k + 1, k + 2, k + 3, k + 2, k, k + 3)
      mesh.simple.push(k, k + 1, k + 2)
    }
  }
  return mesh.geometry(pair ? 'Platane / Fruchtpaar' : 'Platane / Frucht', 119, 26)
}
const seeds = [planeFruit(false), planeFruit(true)]
const sprays = [0, 1, 2, 3, 4, 5].map(shoot)
export function plane(
  f: Fabric,
  m: Palette,
  x: number,
  z: number,
  h: number,
  _tuft: (p: XYZ, size: number, n: number) => void,
) {
  const rng = seed(Math.floor(3291 * x - 912 * z)),
    radius = h * 0.0175 + 0.099
  const sway = vec(0.053 * h * (rng() - 0.5), 0, 0.068 * h * (rng() - 0.5))
  const stem = [
    vec(0, -0.093, 0),
    vec(0.046, h * 0.077, -0.015),
    sway
      .clone()
      .multiplyScalar(0.424)
      .setY(h * 0.171),
    sway.clone().setY(h * 0.294),
    sway.clone().setY(h * 0.351),
  ]
  const wood: T.BufferGeometry[] = []
  const branch = (points: T.Vector3[], r: number, taper: number, n: number, steps: number) => {
    const path = new T.CatmullRomCurve3(points)
    const k = rng() * PI
    wood.push(
      sweep(path, steps, n, (t, a) => {
        const ridges =
          0.06 * sin(a * 7 + 4 * t + k) + 0.031 * cos(a * 13 - t * 6) + 0.093 * sin(3 * a - 1.9 * t + k)
        const growth =
          1 + 0.23 * (1 - t) ** 9 + (0.21 + 0.134 * sin(a * 6)) * Math.exp(-(((t - 0.831) * 14) ** 2))
        return r * (1 - (1 - taper) * t) * growth * (1 + ridges)
      }),
    )
    return path
  }
  const trunk = branch(stem, radius, 0.711, 37, 44)
  const origin = vec(x, 0, z)
  f.solid(x, z, radius * 2, radius * 2)
  for (let i = 0; i < 9; i++) {
    const a = i * 2.398 + z,
      r = radius * (1.886 + rng() * 1.41)
    branch(
      [
        stem[1].clone().multiplyScalar(0.67),
        vec(0.233 * cos(a), 0.244, 0.233 * sin(a)),
        vec(0.419 * cos(a + 0.12), 0.076, 0.419 * sin(a + 0.12)),
        vec(r * cos(a), -0.121, r * sin(a)),
      ],
      0.163,
      0.256,
      11,
      12,
    )
  }
  // The crown grows into gaps rather than forming a dense, symmetric
  // sphere. The lower limbs spread horizontally and sag under fruit;
  // competing stems higher up reach for light in staggered tiers.
  const arms = 7 + Math.floor(rng() * 3),
    phase = rng() * circle
  const extend = seed(Math.floor(817 * x - 528 * z))
  const sunGap = phase + circle * extend()
  const open = (a: number) => 0.5 + 0.5 * cos(a - sunGap)
  const reach = h * (0.19 + 0.098 * extend())
  const head = h * (0.77 + 0.047 * extend())
  for (let i = 0; i < arms; i++) {
    const a = phase + 2.39996 * i + 0.415 * rng()
    const t = i / (arms - 1)
    const from = trunk.getPointAt(0.619 + 0.381 * t)
    const r = reach * (0.76 + 0.39 * rng() + 0.203 * open(a)) * (1 - 0.751 * t ** 2.6)
    const apex = head * (0.636 + 0.317 * t + 0.151 * rng()) - from.y
    const hook = 0.31 * (extend() - 0.5)
    const at = (d: number, y: number, b: number) =>
      from.clone().add(vec(d * r * cos(a + b), y * apex, d * r * sin(a + b)))
    const path = branch(
      [
        from,
        at(0.156, 0.234, 0.317),
        at(0.392, 0.391, -0.121),
        at(0.671, 0.618, hook),
        at(0.911, 0.813, hook + 0.097),
        at(1, 1, hook + 0.121),
      ],
      radius * (0.317 + 0.253 * rng()),
      0.083,
      13,
      19,
    )
    const joints = 5 + Math.floor(extend() * 3)
    for (let j = 0; j < joints; j++) {
      const tFork = (j + 0.41) / joints
      const base = path.getPointAt(0.218 + 0.753 * tFork)
      const b = a + (j % 2 ? -1 : 1) * (0.551 + 0.967 * rng())
      const len = h * (0.081 + 0.089 * rng()) * (0.82 + 0.23 * open(b))
      const rise = h * (0.02 + 0.094 * rng() + 0.049 * t)
      const end = base.clone().add(vec(len * cos(b), rise, len * sin(b)))
      const joint = base
        .clone()
        .lerp(end, 0.534)
        .add(vec(-0.126 * sin(b), -0.216, 0.13 * cos(b)))
      const fork = branch([base, joint, end], 0.0525 * (1 - 0.43 * tFork), 0.191, 7, 8)
      const seedNode = fork.getPointAt(0.647)
      if ((j + i) % 4 === 0) {
        const size = 0.827 + 0.311 * sin(i * 47 + j * 13 + x) ** 2
        f.add(
          leafMaterial,
          seeds[(i + j * 3 + Math.floor(h)) % 2],
          seedNode.add(origin).toArray(),
          [size, size, size],
          i * 1.884,
        )
      }
      // Fork the secondary wood again before adding small shoots. This
      // locates each spray on its own woody spur instead of radiating a
      // stack of identical leaf clouds from every branch tip.
      const spurs = tFork > 0.268 || extend() > 0.47 ? 4 : 3
      for (let k = 0; k < spurs; k++) {
        const pin = k === 0 ? end : fork.getPointAt(0.194 + 0.19 * k + 0.166 * extend())
        const dir = b + (k === 0 ? 0.087 : (k % 2 ? -1 : 1) * (0.38 + 0.477 * k)) + 0.461 * (extend() - 0.5)
        const lift =
          k === 0
            ? 0.582 + 0.641 * t + 0.094 * extend()
            : k === 1
              ? -0.375 + extend() * 0.413
              : -0.125 + extend() * 0.846
        const growth = k === 0 ? 0 : (0.264 + 0.598 * extend()) * (0.69 + 0.303 * tFork)
        const sprout = pin.clone().addScaledVector(vec(cos(dir), lift, sin(dir)), growth)
        if (k !== 0) {
          const crook = pin
            .clone()
            .lerp(sprout, 0.537)
            .add(vec(0.046 * sin(dir), -0.064, 0.064 * cos(dir)))
          branch([pin, crook, sprout], 0.0175 + 0.011 * extend(), 0.235, 5, 4)
        }
        const relative = T.MathUtils.clamp(sprout.y / h, 0, 1)
        const light = T.MathUtils.clamp(
          0.371 * relative + 0.207 * open(dir) + 0.332 * tFork + 0.118 * (extend() - 0.5),
          0,
          1,
        )
        const shape = T.MathUtils.clamp(
          Math.round(1.162 + 2.657 * lift + light + 1.161 * (extend() - 0.5)),
          0,
          5,
        )
        const size = Math.min(1.474, h * (0.074 + 0.031 * extend() + light * 0.018))
        const sweepAngle = dir + 0.441 * (extend() - 0.5)
        const q = new T.Quaternion().setFromEuler(
          new T.Euler(0.162 * (extend() - 0.5), -sweepAngle, 0.295 * (extend() - 0.5), 'YXZ'),
        )
        f.add(
          leafMaterial,
          sprays[shape],
          sprout.clone().add(origin).toArray(),
          [size * (0.823 + 0.35 * extend()), size, size * (0.766 + 0.41 * extend())],
          q,
        )
      }
    }
  }
  // Pruned branches leave collars with a rolled lip. Keep these on a
  // separate random sequence so crown growth is independent of pruning.
  const scars = seed(Math.floor(631 * x + 93 * z))
  for (let j = 0; j < 6; j++) {
    const a = 2.4 * j + scars() * 1.28
    const p = trunk.getPointAt(0.237 + j * 0.101)
    const axis = vec(cos(a), 0.16 + scars() * 0.61, sin(a)).normalize()
    const size = radius * (0.18 + scars() * 0.219)
    const lip = p.clone().addScaledVector(axis, radius * (1.06 + 0.33 * scars()))
    const end = lip.clone().addScaledVector(axis, size * 0.186)
    const cut = new T.CatmullRomCurve3([p, p.clone().lerp(lip, 0.79), lip, end])
    wood.push(
      sweep(
        cut,
        15,
        19,
        (t, b) =>
          size * (1.283 - 0.55 * t + 0.27 * Math.exp(-(((t - 0.849) * 12) ** 2)) + 0.117 * sin(b * 4 + j)),
      ),
    )
    const cap = new T.CircleGeometry(0.822 * size, 19)
    cap.applyQuaternion(new T.Quaternion().setFromUnitVectors(vec(0, 0, 1), axis))
    cap.translate(...end.toArray())
    wood.push(cap)
  }
  const body = mergeGeometries(wood)
  body.name = 'Platane / Stamm'
  f.add(m.bark, body, [x, 0, z])
}

// A frond has a tapering keel, then rows of two or three pinnae at a
// time. Young fronds point upward, spent fronds fold down under the crown.
function frond(id: number) {
  const blades = new Blades()
  const rng = seed(183 + id * 17)
  const keel = new T.Color(id === 0 ? '#93663c' : '#87823d')
  const fresh = new T.Color(['#8b6739', '#626c36', '#64793b', '#748b42', '#93a847'][id])
  const straw = new T.Color('#bd8a42')
  const reach = [2.28, 2.88, 3.03, 2.8, 2.22][id]
  const arch = [1.41, 1.84, 1.96, 2.15, 2.34][id]
  const fall = [3.62, 2.77, 2.103, 1.659, 1.049][id]
  const spread = 0.87 * (rng() - 0.5)
  const rail = (t: number) =>
    vec(
      spread * t * t + 0.093 * sin(t * PI * 1.47 + id) * t,
      arch * t - fall * t * t - (id === 0 ? 0.216 : 0) * t ** 5,
      reach * (t + 0.139 * sin(PI * t)),
    )
  const rib = (t: number) => 0.052 * (1 - 0.948 * t)
  // Use the same ridge points in the near and far mesh.
  for (let j = 0; j <= 19; j++) {
    const t = j / 19,
      p = rail(t),
      w = rib(t)
    const k = blades.vertex(p.clone().add(vec(w, 0, 0)), keel, 0.76)
    blades.vertex(p.clone().add(vec(0, w * 1.42, 0.006)), keel, 1.13)
    blades.vertex(p.clone().add(vec(-w, 0, 0)), keel, 0.69)
    if (!j) continue
    blades.triangles.push(
      k - 3,
      k - 2,
      k,
      k - 2,
      k + 1,
      k,
      k - 2,
      k - 1,
      k + 1,
      k - 1,
      k + 2,
      k + 1,
      k - 1,
      k - 3,
      k + 2,
      k - 3,
      k,
      k + 2,
    )
    blades.simple.push(k - 3, k - 1, k, k - 1, k + 2, k)
  }
  for (let j = 0; j < 48; j++) {
    const cycle = (j % 3) - 1
    for (const s of [-1, 1]) {
      const t = 0.133 + (j + cycle * -0.094 + 0.322 * rng() + s * 0.126) / 55.8
      const broken = (id < 2 && rng() < 0.119) || rng() < 0.023
      const size = (0.576 + 0.251 * rng()) * (0.343 + 0.712 * sin(t * PI)) * (broken ? 0.638 : 1)
      const lift = 0.421 + 0.097 * s + 0.168 * cycle + 0.194 * (rng() - 0.5)
      const dir = vec(s * size * (1 - 0.542 * t), size * lift, 0.129 + t * 0.49 + 0.092 * rng())
      const age = broken || rng() < 0.115
      const green = fresh.clone().lerp(straw, age && id < 2 ? rng() * 0.482 : 0)
      const bend = 0.197 + 0.36 * t + 0.124 * rng() + 0.151 * (id === 0 ? 1 : 0)
      const base = rail(t)
      const width = (0.024 + 0.014 * rng()) * (1 - 0.251 * t)
      const roll = (rng() - 0.5) * 0.987 + cycle * 0.214 + 0.731 * (0.5 - t)
      const tangent = dir.clone().normalize()
      const edge = tangent.clone().cross(up).normalize()
      const brightness = (0.814 + 0.288 * rng()) * (0.636 + 0.427 * t + 0.191 * sin(PI * t))
      const crease = width * (0.45 + 0.21 * rng())
      const twist = 0.29 + 0.234 * rng() + 0.392 * (id === 0 ? 1 : 0)
      const dried = age && id < 3
      let k = 0
      // Each pinna is folded longitudinally into a keel. Its paired
      // facets twist apart towards the tapered and sometimes burnt end.
      for (let i = 0; i <= 4; i++) {
        const v = i / 4
        const y = v * v * (bend - 0.086 * sin(v * PI))
        const centre = base.clone().addScaledVector(dir, v).addScaledVector(up, -y)
        const rim = edge.clone().applyAxisAngle(tangent, roll + v * twist)
        const w = width * (1 - v * v * (broken ? 0.673 : 0.908))
        const light = brightness * (0.655 + 0.423 * v)
        const back = rim.clone().cross(tangent).normalize()
        const shade = dried && v > 0.749 ? straw : green
        k = blades.vertex(centre.clone().addScaledVector(rim, w), shade, light, 10, v)
        blades.vertex(
          centre.clone().addScaledVector(back, -crease * (1 - v * 0.893)),
          shade,
          light * 0.817,
          9,
          v,
        )
        blades.vertex(
          centre.clone().addScaledVector(rim, -w),
          v === 1 && age ? straw : green,
          light * 1.163,
          8,
          v,
        )
        if (i)
          blades.triangles.push(k - 3, k - 2, k, k - 2, k + 1, k, k - 2, k - 1, k + 1, k - 1, k + 2, k + 1)
      }
      blades.simple.push(k - 12, k - 10, k - 6, k - 10, k - 4, k - 6, k - 6, k - 4, k + 1)
    }
  }
  return blades.geometry('Palme / Wedel ' + id, 71, 27)
}
const fronds = [0, 1, 2, 3, 4].map(frond)

// Pendulous fruit trusses emerge below the living fronds. Ochre rachillae
// remain visible between berries, as well as after the fruit has dropped.
function dateTruss(id: number) {
  const fruit = new Blades(),
    rng = seed(3281 + id)
  const stem = new T.Color('#a96f2b')
  const colours = ['#c59236', '#9d5928', '#b8762e', '#cc8d33'].map((t) => new T.Color(t))
  const strand = (p: T.Vector3, q: T.Vector3, w: number) => {
    const axis = q.clone().sub(p).normalize()
    const side = vec(0.763, 0.215, 0.329).cross(axis).normalize().multiplyScalar(w)
    for (const v of [side, side.clone().cross(axis)]) {
      const k = fruit.vertex(p.clone().sub(v), stem, 0.66)
      fruit.vertex(p.clone().add(v), stem, 0.85)
      fruit.vertex(q.clone().sub(v), stem, 0.94)
      fruit.vertex(q.clone().add(v), stem)
      fruit.triangles.push(k, k + 1, k + 2, k + 1, k + 3, k + 2)
      if (v === side) fruit.simple.push(k, k + 1, k + 2, k + 1, k + 3, k + 2)
    }
  }
  const root = vec(0, 0, 0),
    turn = vec(0.56, 0.103, 0),
    bud = vec(0.839, -0.173, 0.061)
  strand(root, turn, 0.029)
  strand(turn, bud, 0.024)
  for (let i = 0; i < 18; i++) {
    const a = i * 2.39996
    const length = 0.331 + 0.495 * rng()
    const width = 0.077 + 0.127 * rng()
    const at = (t: number) =>
      bud.clone().add(vec(cos(a) * width * sin(t * 2.348), -t * length, sin(a) * width * sin(t * 2.348)))
    strand(bud, at(0.395), 0.009)
    strand(at(0.395), at(1), 0.005)
    for (let j = 0; j < 11; j++) {
      if (rng() < 0.129) continue
      const centre = at(0.255 + j * 0.071)
      const r = 0.012 + 0.011 * rng()
      const colour = colours[Math.floor(rng() * 4)]
      const top = fruit.vertex(centre.clone().addScaledVector(up, 1.27 * r), colour, 1.193)
      const bottom = fruit.vertex(centre.clone().addScaledVector(up, -1.51 * r), colour, 0.653)
      for (let k = 0; k < 5; k++) {
        const theta = (k * circle) / 5
        fruit.vertex(
          centre.clone().add(vec(cos(theta) * r, 0, sin(theta) * r)),
          colour,
          0.782 + 0.279 * rng(),
        )
      }
      for (let k = 0; k < 5; k++) {
        const v = top + 2 + k,
          w = top + 2 + ((k + 1) % 5)
        fruit.triangles.push(v, top, w, w, bottom, v)
      }
      fruit.simple.push(top, top + 2, top + 4, top + 4, top + 2, bottom)
    }
  }
  return fruit.geometry('Palme / Dattelrispe ' + id, 57, 48)
}
const trusses = [0, 1].map(dateTruss)
export function datePalm(f: Fabric, m: Palette, x: number, z: number, h: number) {
  const rng = seed(Math.floor(398 * x + z))
  const bend = vec(0.63 * rng(), 0, rng() - 0.74)
  const spine = new T.QuadraticBezierCurve3(
    vec(0, -0.12, 0),
    vec(-0.18, h * 0.615, 0.349),
    bend.clone().setY(h),
  )
  const trunk = sweep(spine, Math.ceil(h * 24), 23, (v, a) => {
    const scar = sin(v * 93 * h * 0.46 + sin(a * 8 + v * 27))
    return (
      0.249 +
      0.049 * (1 - v) +
      0.087 * (1 - v) ** 26 +
      0.079 * v ** 12 +
      0.026 * scar +
      0.021 * cos(a * 8 + v * 26)
    )
  })
  trunk.name = 'Palme / Stamm'
  f.add(m.palmBark, trunk, [x, 0, z])

  // Cut petioles leave a helix of protruding woody heels below the new
  // growth. Follow the bent spine, including the sockets of living fronds.
  const feet = new Blades(),
    trim = seed(Math.floor(85 * x + 438 * z))
  const umber = new T.Color('#89623f'),
    straw = new T.Color('#bd9966')
  for (let i = 0; i < 74; i++) {
    const a = i * 2.39996 + z,
      t = i / 74
    const socket = spine.getPointAt(1 - (1.93 - 1.524 * t) / h)
    const radial = vec(cos(a), 0, sin(a))
    const lateral = vec(-sin(a), 0, cos(a))
    const tip = 0.306 + 0.087 * t + 0.071 * trim()
    const rise = 0.161 + 0.124 * trim()
    const brightness = 0.63 + 0.369 * trim()
    const point = (r: number, b: number, v: number) =>
      socket.clone().addScaledVector(radial, r).addScaledVector(lateral, b).addScaledVector(up, v)
    const k = feet.vertex(point(0.193, -0.073, -0.091), umber, 0.47)
    feet.vertex(point(0.193, 0.073, -0.091), umber, 0.65)
    feet.vertex(point(tip - 0.048, -0.084, rise), umber, brightness)
    feet.vertex(point(tip - 0.059, 0.084, rise + 0.031), umber, brightness)
    feet.vertex(point(tip, 0.007, rise - 0.042), straw, brightness)
    feet.vertex(point(0.237, 0, rise + 0.075), umber, 0.812)
    feet.triangles.push(
      k,
      k + 2,
      k + 4,
      k,
      k + 4,
      k + 1,
      k + 1,
      k + 4,
      k + 3,
      k + 2,
      k + 5,
      k + 4,
      k + 3,
      k + 4,
      k + 5,
      k,
      k + 5,
      k + 2,
      k + 1,
      k + 3,
      k + 5,
    )
    feet.simple.push(k, k + 2, k + 4, k, k + 4, k + 1, k + 1, k + 4, k + 3)
    for (let j = 0; j < 3; j++) {
      const s = trim() - 0.5
      const u = feet.vertex(point(tip - 0.018, 0.067 * s, rise - 0.054), straw, brightness * 0.69)
      feet.vertex(point(tip - 0.027, 0.067 * s + 0.012, rise - 0.045), straw, brightness)
      feet.vertex(point(tip + 0.032, 0.112 * s, rise + 0.057 * trim()), straw, 1.094)
      feet.triangles.push(u, u + 1, u + 2)
    }
  }
  f.add(leafMaterial, feet.geometry('Palme / Blattbasen', 81), [x, 0, z])
  f.solid(x, z, 0.72, 0.72)
  for (let i = 0; i < 42; i++) {
    const t = i / 42,
      r = 0.764 + 0.39 * rng() - 0.274 * t ** 4
    const q = new T.Quaternion().setFromEuler(
      new T.Euler(
        0.272 - 0.659 * t + 0.278 * rng() - 0.382 * t ** 11,
        i * 2.39996 + z + 0.184 * (rng() - 0.5),
        0.439 * (rng() - 0.5) + 0.113 * sin(i * 2.4 + z),
        'YXZ',
      ),
    )
    const socket = spine.getPointAt(1 - (0.749 * (1 - t)) / h)
    const frond = fronds[t < 0.118 ? 0 : t < 0.361 ? 1 : t < 0.766 ? 2 : t < 0.911 ? 3 : 4]
    // Short specimens have the oldest fronds clipped above head height.
    // Measure the actual tip drop after roll, including the longest pinnae.
    let length = r
    if (socket.y < 7 && t < 0.37) {
      const gravity = up.clone().applyQuaternion(q.clone().invert())
      const point = new T.Vector3()
      const vertices = frond.attributes.position
      let drop = 0
      for (let j = 0; j < vertices.count; j++)
        drop = Math.max(drop, -point.fromBufferAttribute(vertices, j).dot(gravity))
      if (drop > 0) length = Math.min(r, (socket.y - 2.34) / drop)
    }
    f.add(leafMaterial, frond, [x + socket.x, socket.y, z + socket.z], [length, length, length], q)
  }
  for (let i = 0; i < 3 + (h > 7 ? 1 : 0); i++) {
    const pos = spine.getPointAt(1 - (1.046 + 0.249 * rng()) / h)
    const scale = 0.794 + 0.33 * rng()
    f.add(leafMaterial, trusses[i % 2], [x + pos.x, pos.y, z + pos.z], [scale, scale, scale], z + 2.449 * i)
  }
}

// Fleshy agave leaves are closed along the edges. Their raised rims and
// underside taper to the same terminal spine. Older leaves fold back down.
function agave(id: number) {
  const blades = new Blades(),
    rng = seed(1278 + id)
  const spineTint = new T.Color('#603927'),
    cork = new T.Color('#aa8142')
  const green = new T.Color(['#68907e', '#597c70', '#698f89', '#7c8d55', '#527678'][id])
  const edge = new T.Color(id === 3 ? '#c6b857' : '#97a278')
  const n = 24 + Math.floor(6 * rng())
  const motion = 0.171 * rng()
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996 + 0.214 * rng()
    const t = i / (n - 1)
    const bend = rng() - 0.5
    const reach = (0.718 + 0.354 * rng()) * (1 - 0.942 * t ** 1.25)
    const length = (0.721 + 0.323 * rng()) * (1 - 0.312 * t ** 5)
    const dry = i < 3 && rng() < 0.712
    const colour = green.clone().lerp(dry ? cork : edge, dry ? 0.542 + 0.318 * rng() : 0.239 * rng())
    const tint = 0.832 + 0.343 * rng(),
      wide = (0.098 + 0.042 * rng()) * (1 - 0.381 * t)
    const twist = (rng() - 0.5) * 1.247
    const path = (v: number) => {
      const angle = a + motion * v * v
      const along = reach * (0.076 + 0.796 * v + 0.137 * sin(PI * v)) * (1 + 0.186 * v * bend)
      const height = length * v * (1.159 + 0.269 * t - 0.881 * (1 - t) ** 1.654 * v ** 1.61)
      return vec(along * cos(angle), height + 0.052 * t, along * sin(angle))
    }
    const steps = 12
    const rows: number[][] = []
    const rootLight = 0.221 + 0.349 * t
    for (let j = 0; j <= steps; j++) {
      const v = j / steps
      const mid = path(v)
      const dir = path(v + 0.001)
        .sub(mid)
        .normalize()
      const side = vec(-sin(a), 0, cos(a)).applyAxisAngle(dir, twist * v * v)
      const normal = side.clone().cross(dir).normalize()
      const w = wide * (0.518 + 0.537 * sin(PI * v)) * (1 - 0.963 * v ** 4)
      const flare = 0.388 + 0.227 * cos(v * 3.72) + 0.068 * sin(a + v * 6.031)
      const light = tint * (rootLight + (1.138 - rootLight) * Math.min(1, v * 1.782))
      const row: number[] = []
      for (const k of [-1, -0.617, 0, 0.617, 1]) {
        const shoulder = k * k * flare + 0.119 * (k === 0 ? 1 : 0) + k * 0.093 * sin(13 * v + a)
        const h = mid
          .clone()
          .addScaledVector(side, w * k)
          .addScaledVector(normal, w * shoulder)
        const margin = Math.abs(k) === 1
        row.push(
          blades.vertex(
            h,
            j === steps ? spineTint : margin && id === 3 ? edge : colour,
            light * (margin ? 1.201 : 1),
            12 + k,
            v,
          ),
        )
      }
      const back = mid.clone().addScaledVector(normal, -0.228 * w)
      row.push(blades.vertex(back, colour, light * 0.701, 12, v))
      rows.push(row)
      if (!j) continue
      const prev = rows[j - 1]
      for (let k = 0; k < 6; k++) {
        const x = (k + 1) % 6
        blades.triangles.push(prev[k], prev[x], row[k], row[k], prev[x], row[x])
      }
      if (j % 3 === 0) {
        const last = rows[j - 3]
        for (const k of [0, 2]) {
          blades.simple.push(last[k], last[k + 2], row[k], row[k], last[k + 2], row[k + 2])
        }
      }
    }
    const tip = blades.vertex(path(1.057), spineTint, 0.792, 12, 1)
    const end = rows[steps]
    for (let i = 0; i < 6; i++) blades.triangles.push(end[i], end[(i + 1) % 6], tip)
    for (const s of [-1, 1]) {
      const side = s < 0 ? 0 : 4
      for (let j = 2; j < steps - 1; j++) {
        const root = rows[j][side]
        const mid = new T.Vector3().fromArray(blades.xyz, root * 3)
        const rim = new T.Vector3().fromArray(blades.xyz, rows[j + 1][side] * 3)
        const tooth = mid
          .clone()
          .lerp(rim, 0.09)
          .add(vec(-s * 0.018 * sin(a), 0.019, s * 0.018 * cos(a)))
        const ridge = blades.vertex(tooth, cork, 0.937, 12 + s, j / steps)
        const base = blades.vertex(mid.lerp(rim, 0.193), spineTint, 0.69, 12 + s, (j + 0.193) / steps)
        blades.triangles.push(root, ridge, base)
      }
    }
  }
  return blades.geometry('Agave / ' + id, 88, 23)
}
export function planting(f: Fabric, m: Palette) {
  for (const [x, z, h] of [
    [66, -42.38, 6.3],
    [68.1, -39.4, 8.8],
    [73, -81, 7.54],
    [-72, -27.4, 7.82],
    [-70, -30.8, 5.88],
    [93, -33.4, 8.71],
    [-64, -76.55, 9.7],
  ])
    datePalm(f, m, x, z, h)
  const rosettes = [0, 1, 2, 3, 4].map(agave),
    rng = seed(331)
  for (let j = 0; j < 18; j++) {
    const a = (circle * j) / 18 + (rng() - 0.5) * 0.243
    const x = 82 + (14.28 + 2.68 * rng()) * cos(a),
      z = -60 + (20.96 + 1.724 * rng()) * sin(a)
    // Leave the paved entry to the east unobstructed.
    if (x < 70.3 && Math.abs(z + 60) < 17.9) continue
    const offspring = 2 + Math.floor(rng() * 4)
    for (let i = 0; i <= offspring; i++) {
      const direction = a + 2.39996 * i + 0.69 * rng()
      const offset = i ? 0.614 + 0.626 * rng() : 0
      let dx = x + offset * cos(direction),
        dz = z + offset * sin(direction)
      if (dx < 70.26 && Math.abs(dz + 60) < 17.91) dz = -60 + Math.sign(dz + 60) * 17.91
      const size = i ? 0.217 + 0.431 * rng() : 0.631 + 0.456 * rng()
      f.add(
        leafMaterial,
        rosettes[(i + j) % rosettes.length],
        [dx, -0.023, dz],
        [size, size * (0.821 + 0.386 * rng()), size],
        circle * rng(),
      )
    }
  }
}
