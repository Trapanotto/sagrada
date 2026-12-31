import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { circle, sweep, seed, vec, distantGeometry, type Fabric, type XYZ } from './fabric'
import type { Palette } from './atelier'
import { light, quality } from './quality'

const { sin, cos, PI } = Math
const up = vec(0, 1, 0)
export const leafMaterial = new T.MeshStandardMaterial({
  name: 'leaf',
  vertexColors: true,
  roughness: 0.676,
  side: T.DoubleSide,
})
const foliage = ['#74883f', '#7d933f', '#5f7d38', '#748b3f', '#52693a', '#97a052', '#546637'].map(
  (c) => new T.Color(c),
)

// Simplified half-outline for fallen leaves on the garden pavement.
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
  /** One leaf of the distant shape. It may be left out from further away. */
  leaf(...faces: number[]) {
    this.leaves.push([this.simple.length, faces.length])
    this.simple.push(...faces)
  }
  private leaves: [number, number][] = []
  /** One leaf in `keep` stays and grows, so that the crown keeps its body with fewer triangles. */
  private thin(keep: number) {
    const far = this.distant()
    const kept: number[] = [],
      place = this.xyz.slice()
    const grow = Math.sqrt(keep)
    let end = 0
    this.leaves.forEach(([from, size], i) => {
      kept.push(...this.simple.slice(end, from))
      end = from + size
      if (i % keep) return
      const leaf = this.simple.slice(from, end)
      kept.push(...leaf)
      const corners = [...new Set(leaf)]
      for (let k = 0; k < 3; k++) {
        const mid = corners.reduce((sum, v) => sum + this.xyz[v * 3 + k], 0) / corners.length
        for (const v of corners) place[v * 3 + k] = mid + grow * (this.xyz[v * 3 + k] - mid)
      }
    })
    kept.push(...this.simple.slice(end))
    far.setAttribute('position', new T.Float32BufferAttribute(place, 3))
    far.setIndex(kept)
    return far
  }
  private distant() {
    const far = new T.BufferGeometry()
    far.setAttribute('position', new T.Float32BufferAttribute(this.xyz, 3))
    far.setAttribute('color', new T.Float32BufferAttribute(this.tint, 3))
    if (this.uv.some((u) => u !== 0)) far.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    far.setIndex(this.simple)
    return far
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
    const far = light && name.startsWith('Krone') ? this.thin(2) : this.distant()
    distantGeometry.set(g, far)
    const shapes = [far]
    if (this.leaves.length) {
      // From across the square a leaf is a few pixels. Half as many, larger ones look the same.
      const last = this.thin(light && name.startsWith('Krone') ? 4 : 2)
      far.userData.detail = (light ? 38 : 27) * quality.detail
      distantGeometry.set(far, last)
      shapes.push(last)
    }
    for (const shape of shapes) {
      shape.computeVertexNormals()
      shape.name = name
    }
    return g
  }
}

// Five ribs radiate from the petiole. Coordinates describe an unfolded blade,
// and coincide with the primary veins in the leaf material. The two halves of
// a lobe meet on the same rib. Negative y wraps the basal ear behind the stalk.
type Mark = [number, number]
const lower: Mark = [0.513, 0.32]
const upper: Mark = [0.444, 0.745]
const peak: Mark = [0, 1]
const sinus1: Mark = [0.251, 0.306]
const sinus2: Mark = [0.115, 0.573]
const panels: Mark[][] = [
  [
    [0, 0],
    [0.061, -0.021],
    [0.111, -0.023],
    [0.147, -0.009],
    [0.19, -0.021],
    [0.193, 0.014],
    [0.218, 0.032],
    [0.272, 0.058],
    [0.261, 0.079],
    [0.329, 0.121],
    [0.417, 0.135],
    [0.394, 0.162],
    [0.38, 0.184],
    [0.438, 0.211],
    [0.421, 0.222],
    [0.467, 0.259],
    lower,
  ],
  [
    sinus1,
    [0.278, 0.3],
    [0.326, 0.311],
    [0.369, 0.338],
    [0.361, 0.319],
    [0.409, 0.327],
    [0.453, 0.325],
    lower,
  ],
  [
    sinus1,
    [0.259, 0.326],
    [0.314, 0.398],
    [0.35, 0.42],
    [0.333, 0.439],
    [0.37, 0.486],
    [0.351, 0.497],
    [0.36, 0.524],
    [0.401, 0.571],
    [0.384, 0.582],
    [0.388, 0.606],
    [0.417, 0.684],
    upper,
  ],
  [
    sinus2,
    [0.146, 0.59],
    [0.177, 0.623],
    [0.202, 0.675],
    [0.225, 0.66],
    [0.29, 0.688],
    [0.287, 0.669],
    [0.329, 0.689],
    [0.357, 0.716],
    [0.357, 0.699],
    [0.4, 0.722],
    upper,
  ],
  [
    sinus2,
    [0.109, 0.607],
    [0.124, 0.648],
    [0.153, 0.682],
    [0.136, 0.7],
    [0.155, 0.762],
    [0.119, 0.748],
    [0.107, 0.754],
    [0.098, 0.798],
    [0.111, 0.852],
    [0.08, 0.838],
    [0.058, 0.913],
    [0.048, 0.9],
    [0.034, 0.932],
    peak,
  ],
]
// Keep the relief aligned to each of the five ribs instead of fanning all
// the teeth from the base. Fractions measure position along the vein.
const along = [0, 0.307, 0.627, 0.833, 1]
// Each station advances the rib one step after the corresponding tooth.
// No triangle lies wholly on the rib or shortcuts an indentation.
const stations = [
  [1, 8, 14, 15],
  [0, 4, 4, 6],
  [0, 1, 9, 11],
  [0, 6, 9, 10],
  [0, 0, 12, 13],
]

function planeBlade(
  leaves: Blades,
  root: T.Vector3,
  dir: T.Vector3,
  side: T.Vector3,
  size: number,
  dye: T.Color,
  shade: number,
  dry: boolean,
  young: boolean,
  wilt: number,
  cup: number,
  twist: number,
  breadth: number,
  bend: number,
  random: () => number,
) {
  const normal = side.clone().cross(dir).normalize()
  const roll = (random() - 0.47) * 0.68
  const phase = random() * circle
  const bronzed = new T.Color('#ad7d42')
  const tipBend = (random() - 0.35) * 0.167
  const tired = dry || random() < 0.079
  const split = random() < 0.116 ? (random() > 0.5 ? 1 : -1) : 0
  const asym = (random() - 0.5) * 0.35
  const spread = (random() - 0.5) * 0.27
  const arch = 0.028 + 0.057 * random()
  const add = (u: number, v: number, fold: number, tone: number, tanned = false) => {
    // Map the canonical landmarks to each leaf's own dimensions. The
    // longitudinal bow, propeller twist and drooping tip are independent.
    const x = u * (breadth + asym * u + spread * (v - 0.326))
    const y = v + (asym - 0.5 * spread) * u * (v + 0.24) + 0.057 * sin(phase) * u * u
    const droop = Math.max(0, y - 0.638)
    const z =
      fold +
      arch * sin(PI * y) +
      (young ? 1.26 : 0.81) * cup * Math.abs(x) +
      roll * x * y +
      twist * 0.182 * x * x -
      2.54 * tipBend * droop * droop
    const p = root
      .clone()
      .addScaledVector(dir, y * size)
      .addScaledVector(side, (x + bend * y * y) * size)
      .addScaledVector(normal, z * size)
    p.y -= wilt * size * (y * y + 0.51 * x * x)
    return leaves.vertex(p, tanned ? bronzed : dye, shade * tone, 18 + 1.93 * u, v)
  }
  const stalk = add(0, 0, 0, 0.722)
  const rib = (p: Mark, s: number) =>
    along.map((v, i) => {
      if (!i) return stalk
      const furl = p === peak ? 0 : 0.037 * sin(phase + s + p[1] * 4)
      const fold = -0.022 * sin(PI * v) + v * v * (furl - (tired ? 0.08 : 0.019))
      return add(s * v * p[0], v * p[1], fold, 0.967 + 0.142 * v, tired && i === 4)
    })
  const axis = rib(peak, 1)
  const outline: number[] = []
  for (const s of [-1, 1]) {
    const basal = rib(lower, s),
      lateral = rib(upper, s)
    const valley1 = add(s * sinus1[0], sinus1[1], 0.042, 0.961)
    const valley2 = add(s * sinus2[0], sinus2[1], 0.053, 1.002)
    const torn = split === s ? Math.floor(random() * panels.length) : -1
    for (let i = 0; i < panels.length; i++) {
      const r = i < 2 ? basal : i < 4 ? lateral : axis
      const border = panels[i]
      const curl = (tired ? 0.121 : 0.067) * (0.286 + random())
      const gap = i === torn ? 2 + Math.floor(random() * (border.length - 4)) : -1
      const rim = [r[4]]
      for (let j = border.length - 2; j > 0; j--) {
        const [x, y] = border[j]
        const wave = sin(phase + 7.15 * y - 3.47 * x * s)
        const damage = j === gap
        const u = x + 0.0011 * (random() - 0.5)
        const v = y + 0.0013 * (random() - 0.5)
        const weight = sin((PI * j) / (border.length - 1))
        const fold =
          (1 - j / (border.length - 1)) * 0.044 +
          weight * (curl * (wave * 0.602 + 0.238) + 0.009 * sin(j * 1.445 + phase)) +
          0.008 * (random() - 0.5)
        const k = add(s * u, v, fold, 0.917 + 0.103 * y + 0.064 * wave, damage || (dry && random() < 0.254))
        if (damage) {
          // Pull a short patch towards its supporting vein to leave a bite.
          const p = 3 * k,
            q = 3 * r[2]
          for (let d = 0; d < 3; d++) leaves.xyz[p + d] += (leaves.xyz[q + d] - leaves.xyz[p + d]) * 0.267
        }
        rim.push(k)
      }
      rim.push(!i ? stalk : i < 3 ? valley1 : valley2)
      rim.reverse()
      const face = (a: number, b: number, c: number) => {
        if (s > 0 === (i % 2 === 1)) leaves.triangles.push(a, b, c)
        else leaves.triangles.push(a, c, b)
      }
      let tooth = i ? 0 : 1
      for (let k = 0; k < 4; k++) {
        while (tooth < stations[i][k]) {
          face(r[k], rim[tooth + 1], rim[tooth])
          tooth++
        }
        face(r[k], r[k + 1], rim[tooth])
      }
    }
    // Retain the notches between lobes in silhouette even at middle distance.
    const boundary = [basal[4], valley1, lateral[4], valley2, axis[4]]
    for (let k = 1; k < boundary.length; k++) {
      const a = boundary[k - 1],
        b = boundary[k]
      if (s > 0) outline.push(stalk, a, b)
      else outline.push(stalk, b, a)
    }
  }
  leaves.leaf(...outline)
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
  // Sweep the whole extension through its joints. A single shared ring
  // connects neighboring spans, so no open cylinder ends cross at the bend.
  const shootAxis = (line: T.Vector3[], width: number[], petiole = false) => {
    const material = petiole ? 23 : 21
    const count = petiole ? 4 : 6
    const last = line.length - 1
    const start = leaves.xyz.length / 3
    let reference = vec(0.287, 0.143, 1)
    for (let i = 0; i <= last; i++) {
      const pole = line[i]
      const axis = line[Math.min(i + 1, last)]
        .clone()
        .sub(line[Math.max(0, i - 1)])
        .normalize()
      const tangent = reference.clone().addScaledVector(axis, -reference.dot(axis)).normalize()
      const bitangent = axis.clone().cross(tangent)
      reference = tangent
      const t = i / last
      const dye = petiole ? greenwood : wood.clone().lerp(greenwood, 0.166 * t * t)
      const row = start + i * count
      for (let j = 0; j < count; j++) {
        const a = (circle * j) / count
        const spoke = tangent.clone().multiplyScalar(cos(a)).addScaledVector(bitangent, sin(a))
        const radius = width[i] * (0.987 + 0.058 * sin(a * 3 + pole.x * 11))
        leaves.vertex(
          pole.clone().addScaledVector(spoke, radius),
          dye,
          0.81 + 0.144 * spoke.y + 0.14 * t,
          material,
          t,
        )
        if (!i) continue
        const a1 = row + j,
          a2 = row + ((j + 1) % count)
        leaves.triangles.push(a1 - count, a2 - count, a1, a1, a2 - count, a2)
      }
      if (!i) continue
      if (!petiole && (i === last || i % 2 === 0)) {
        const previous = row - (i % 2 ? 1 : 2) * count
        for (let j = 0; j < count; j += 2) {
          const next = (j + 2) % count
          leaves.simple.push(previous + j, previous + next, row + j, row + j, previous + next, row + next)
        }
      }
      if (i !== last) continue
      const tip = leaves.vertex(
        pole.clone().addScaledVector(axis, petiole ? 0.00023 : 0.0137),
        petiole ? greenwood : bronze,
        1.04,
        material,
        1,
      )
      for (let j = 0; j < count; j++) leaves.triangles.push(row + j, row + ((j + 1) % count), tip)
      if (petiole) {
        // Preserve a connection even once the stalk is less than one pixel wide.
        leaves.simple.push(start, start + 2, tip)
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
  }
  shootAxis(
    spine,
    spine.map((_, i) => 0.0146 - (0.0116 * i) / 7),
  )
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
    // Keep each alternating leaf attached to a slightly raised node.
    const units = 6 + Math.floor(3 * rng())
    const hue = foliage[Math.floor(foliage.length * rng())]
    const joints = [collar]
    for (let i = 0; i < units; i++) {
      const t = (i + 0.624 + 0.286 * rng()) / units
      const p = collar.clone().lerp(end, t)
      p.addScaledVector(knee.clone().sub(collar).lerp(knee.clone().sub(end), 0.5), 4 * t * (1 - t))
      p.y += 0.0087 * sin(i * 2.63 + b)
      p.x += 0.0091 * cos(i * 2.163)
      joints.push(p)
    }
    joints.push(end)
    shootAxis(
      joints,
      joints.map((_, i) => 0.00705 - (0.00524 * i) / (units + 1)),
    )
    for (let i = 0; i < units; i++) {
      const t = (i + 0.698) / units
      const node = joints[i + 1]
      const az = b + (i % 2 ? 1 : -1) * (0.671 + rng() * 0.892)
      // Mature leaves hang on longer petioles. Smaller translucent tips
      // open upward, while inner leaves reach out from beneath them.
      const young = fresh && i >= units - 2
      const size = (0.115 + 0.104 * rng()) * (young ? 0.755 : 1.029 - 0.093 * t)
      const rise = 0.9 * rng() - 0.521 + 0.238 * tilt + (young ? 0.439 : 0)
      const dir = vec(cos(az), rise, sin(az)).normalize()
      const root = node.clone().addScaledVector(dir, size * (0.297 + 0.212 * rng()))
      root.y += 0.025
      const radius = young ? 0.00112 : 0.00149
      const joint = node.clone().lerp(root, 0.49)
      joint.y += size * (0.039 + 0.036 * sin(az * 7))
      joint.addScaledVector(vec(-sin(az), 0, cos(az)), size * 0.054 * sin(b + i))
      const stalkCurve = new T.QuadraticBezierCurve3(node, joint, root)
      shootAxis(
        stalkCurve.getPoints(4),
        [radius * 1.61, radius, radius * 0.88, radius * 0.75, radius * 0.692],
        true,
      )
      const twist = (rng() - 0.5) * 1.16
      const edge = dir.clone().cross(up).normalize().applyAxisAngle(dir, twist)
      const breadth = 0.867 + 0.249 * rng()
      const sway = 0.158 * (rng() - 0.5)
      const cup = 0.136 + 0.235 * rng()
      const wilt = 0.103 + 0.287 * rng() + (id === 0 ? 0.103 : 0)
      const dry = rng() < (id < 2 ? 0.126 : 0.043)
      const dye = hue.clone().lerp(foliage[(i + j + id) % foliage.length], 0.213 + rng() * 0.412)
      if (young) dye.lerp(ochre, 0.231)
      if (dry) dye.lerp(bronze, 0.201)
      const exposure = T.MathUtils.smoothstep(node.x * 0.264 + node.y * 0.517 + t * 0.35, 0.01, 1.1)
      const shade = (0.662 + 0.459 * exposure) * (0.783 + 0.362 * rng())
      planeBlade(
        leaves,
        root,
        dir,
        edge,
        size,
        dye,
        shade,
        dry,
        young,
        wilt,
        cup,
        twist,
        breadth,
        sway,
        seed(7523 + 8191 * id + 179 * j + 53 * i),
      )
    }
  }
  return leaves.geometry('Platane / Blattzweig ' + id, 141, 11)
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
