import * as T from 'three'
import { Blades, leafMaterial } from './botany'
import { type Fabric, type XYZ, circle, seed, vec } from './fabric'

const { sin, cos } = Math
const up = vec(0, 1, 0)
const bark = new T.Color('#635139')
const burnished = new T.Color('#997646')
const canopy = ['#778b39', '#536f2d', '#96a347', '#71843b', '#6a8236', '#a6a752'].map((c) => new T.Color(c))
const evergreen = ['#526730', '#546936', '#455d2b', '#628343', '#8f9b51', '#798647'].map(
  (c) => new T.Color(c),
)

// Open taper in two intersecting planes for a woody stem a few mm thick.
// These vertices are shared by both levels so individual tips stay anchored.
function twig(mesh: Blades, a: T.Vector3, b: T.Vector3, r: number, taper: number, color = bark) {
  const axis = b.clone().sub(a).normalize()
  const x = axis
    .clone()
    .cross(vec(0.287, 0.034, 0.963))
    .normalize()
    .multiplyScalar(r)
  const z = axis.clone().cross(x)
  for (const out of [x, z]) {
    const k = mesh.vertex(a.clone().sub(out), color, 0.68)
    mesh.vertex(a.clone().add(out), color, 0.74)
    mesh.vertex(b.clone().addScaledVector(out, -taper), color, 0.81)
    mesh.vertex(b.clone().addScaledVector(out, taper), color, 0.99)
    mesh.triangles.push(k, k + 1, k + 2, k + 1, k + 3, k + 2)
    if (out === x) {
      mesh.simple.push(k, k + 1, k + 2)
      if (r > 0.01) mesh.simple.push(k + 1, k + 3, k + 2)
    }
  }
}

// A bent lamina with an asymmetric fold. At a distance retain the
// projected area of each leaf and its orientation relative to the stem.
function blade(
  mesh: Blades,
  root: T.Vector3,
  dir: T.Vector3,
  width: number,
  roll: number,
  droop: number,
  c: T.Color,
  light: number,
  broad: boolean,
) {
  const axis = dir.clone().normalize()
  const edge = dir.clone().cross(up).normalize().applyAxisAngle(axis, roll)
  const normal = edge.clone().cross(axis).normalize()
  const bend = sin(root.x * 7.21 + root.z * 17.746) * 0.189
  const point = (t: number, x: number, fold: number) =>
    root
      .clone()
      .addScaledVector(dir, t)
      .addScaledVector(edge, (x + bend * t * t) * width)
      .addScaledVector(normal, (fold + 0.198 * sin(Math.PI * t) + 0.159 * x * t * roll) * width)
      .addScaledVector(up, -t * t * droop)
  const r = mesh.vertex(root, c, light * 0.482, 6, 0)
  const mid = mesh.vertex(point(0.438, 0, 0.03), c, light * 1.16, 6, 0.438)
  const tip = mesh.vertex(point(1, 0, 0), c, light * 1.028, 6, 1)
  // Keep the petiole attached and the bent tip readable in silhouette.
  // Thin recessed leaves at distance rather than replacing them by
  // triangular shapes that float away from the twig against the sky.
  if (light > (broad ? 0.696 : 0.667)) {
    const left = mesh.vertex(point(0.366, broad ? -1.133 : -1.074, -0.093), c, light * 0.797, 5, 0.366)
    const right = mesh.vertex(point(0.496, broad ? 1.126 : 1.067, -0.134), c, light * 0.911, 7, 0.496)
    mesh.simple.push(r, left, right, right, left, tip)
  }
  for (const s of [-1, 1]) {
    const w = s * (0.934 + s * bend * 0.249)
    const a = mesh.vertex(point(0.155, w * (broad ? 0.693 : 0.513), -0.142), c, light * 0.754, 6 + s, 0.155)
    const b = mesh.vertex(point(0.443, w, -0.036), c, light * 0.947, 6 + s, 0.443)
    const d = mesh.vertex(point(0.748, w * (broad ? 0.723 : 0.592), -0.091), c, light * 1.062, 6 + s, 0.748)
    const line = (p: number, q: number) =>
      s > 0 ? mesh.triangles.push(p, q, mid) : mesh.triangles.push(q, p, mid)
    line(r, a)
    if (broad) {
      // Pinch the base and turn one shoulder into a slightly curled lobe.
      const l = mesh.vertex(point(0.313, w * 0.803, -0.137), c, 0.814 * light, 6 + s, 0.313)
      const tooth = mesh.vertex(point(0.627, w * 0.872, -0.217), c, 1.079 * light, 6 + s, 0.627)
      line(a, l)
      line(l, b)
      line(b, tooth)
      line(tooth, d)
    } else {
      line(a, b)
      line(b, d)
    }
    line(d, tip)
  }
}

// A handful of buds and star-shaped flowers amongst the dense myrtle
// leaves. Retain only the bright, open petal silhouettes in the far mesh.
function myrtleBud(mesh: Blades, origin: T.Vector3, angle: number, opened: boolean) {
  const bud = origin.clone().add(vec(cos(angle) * 0.042, 0.037, sin(angle) * 0.042))
  const yellow = new T.Color('#c69c48'),
    shell = new T.Color(opened ? '#fcf5ce' : '#ac9d75')
  twig(mesh, origin, bud, 0.0027, 0.737, bark)
  const axis = vec(cos(angle) * 0.715, 1, sin(angle) * 0.715).normalize()
  const side = axis.clone().cross(up).normalize()
  for (let i = 0; i < 5; i++) {
    const dir = side.clone().applyAxisAngle(axis, (circle * i) / 5)
    const cross = dir.clone().cross(axis)
    const rim = bud
      .clone()
      .addScaledVector(dir, opened ? 0.022 : 0.009)
      .addScaledVector(axis, opened ? 0.006 : 0.011)
    const tip = rim
      .clone()
      .addScaledVector(dir, opened ? 0.012 : -0.003)
      .addScaledVector(axis, 0.008)
    const radius = opened ? 0.013 : 0.005
    const k = mesh.vertex(bud, shell, 0.679, 15, 0)
    mesh.vertex(rim.clone().addScaledVector(cross, radius), shell, 0.982, 16, 0.57)
    mesh.vertex(tip, shell, 1.118, 15, 1)
    mesh.vertex(rim.clone().addScaledVector(cross, -radius), shell, 0.848, 14, 0.57)
    mesh.triangles.push(k, k + 1, k + 2, k, k + 2, k + 3)
    if (opened) mesh.simple.push(k, k + 1, k + 3)
    const stem = bud.clone().addScaledVector(dir, 0.009)
    twig(mesh, bud, stem.clone().addScaledVector(axis, 0.021), 0.0031, 0.363, yellow)
  }
}
// A woody shoot is built outward from the actual direction of a scaffold
// branch. The first form hangs under lateral limbs, the second catches
// oblique light, and the third reaches beyond the crown on upright shoots.
function bough(id: number) {
  const mesh = new Blades()
  const random = seed(594 + id * 6969)
  const pendent = id === 0
  const lightTip = id === 2
  const tone = new T.Color([0x4a6232, 0x71813b, 0x97a444][id])
  const colours = canopy.map((col) => col.clone().lerp(tone, 0.535))
  const young = new T.Color('#b9ab4e')
  const wood = new T.Color('#70603f')
  const lower = pendent ? -0.399 : lightTip ? 0.797 : 0.242
  const span = pendent ? 0.998 : lightTip ? 0.785 : 1.067
  const stalk = (t: number) =>
    vec(span * t, lower * t + 0.133 * t * t - 0.119 * sin(t * Math.PI), 0.13 * sin(4 * t) * t)
  const n = 9
  const axis = [stalk(0)]
  for (let j = 1; j <= n; j++) {
    const root = stalk(j / n)
    const r = 0.0163 * (1 - (0.752 * (j - 1)) / n)
    twig(mesh, axis[j - 1], root, r, 1 - 0.00139 / r, wood)
    axis.push(root)
  }
  for (let i = 0; i < n; i++) {
    const s = i % 2 ? -1 : 1
    const start = axis[i]
    const v = (i + 0.13 * random()) / n
    const length = (0.371 + 0.218 * random()) * (1 - 0.414 * v * v)
    const end = start
      .clone()
      .add(vec(0.161 + 0.191 * random(), lower * 0.367 + (random() - 0.49) * 0.481, length * s))
    const bend = start.clone().lerp(end, 0.533)
    bend.add(vec(0.077 * random(), -0.059 - 0.038 * random(), s * 0.063))
    twig(mesh, start, bend, 0.0084, 0.681)
    twig(mesh, bend, end, 0.0057, 0.253)
    const count = 7 + Math.floor(random() * 3)
    const hue = colours[Math.floor(random() * colours.length)]
    for (let j = 0; j < count; j++) {
      const t = (j + 0.435 + random() * 0.421) / count
      const p = t < 0.5 ? start.clone().lerp(bend, t * 2) : bend.clone().lerp(end, 2 * t - 1)
      const angle = (j % 2 ? -1 : 1) * (0.522 + 0.58 * random()) + s * (0.859 - 0.571 * t)
      const l = (0.105 + 0.111 * random()) * (lightTip ? 0.915 : 1.023) * (1.17 - 0.24 * t)
      const direction = vec(cos(angle), 0.721 * random() - 0.315 + 0.436 * lower, sin(angle)).normalize()
      const point = p.clone().addScaledVector(direction, l * (0.109 + 0.228 * random()))
      const origin = mesh.vertex(p, bark, 0.781)
      const hook = vec(-sin(angle), 0, cos(angle)).multiplyScalar(0.002)
      mesh.vertex(point.clone().add(hook), wood, 0.813)
      mesh.vertex(point.clone().sub(hook), wood, 0.743)
      mesh.triangles.push(origin, origin + 1, origin + 2)
      const bud = lightTip && v > 0.617 && j >= count - 2
      const color = hue.clone().lerp(colours[Math.floor(random() * colours.length)], 0.214 + random() * 0.428)
      if (bud) color.lerp(young, 0.265)
      const exposure = 0.635 + 0.356 * v + 0.186 * t + (lightTip ? 0.108 : pendent ? -0.065 : 0)
      const shade = exposure * (0.732 + 0.376 * random())
      blade(
        mesh,
        point,
        direction.multiplyScalar(l),
        l * ((pendent ? 0.307 : 0.362) + random() * 0.104),
        (random() - 0.5) * (lightTip ? 1.714 : 1.014),
        l * (0.128 + random() * 0.389 + (pendent ? 0.181 : 0)),
        color,
        shade,
        true,
      )
    }
  }
  return mesh.geometry('Krone / Zweig ' + id, 122, 24)
}
function myrtle(id: number) {
  const mesh = new Blades(),
    random = seed(3941 + 59 * id + 313)
  const palette = evergreen
  const origin = vec(0, 0, 0)
  const top = vec(0.062, 0.65 + 0.249 * random(), -0.036)
  twig(mesh, origin, top, 0.016, 0.23)
  const count = 11
  for (let i = 0; i < count; i++) {
    const a = 2.4 * i + random() * 0.46
    const rise = i / count
    const r = (0.37 + 0.35 * random()) * (1 - 0.43 * rise)
    const base = origin.clone().lerp(top, 0.02 + 0.76 * rise)
    const end = vec(r * cos(a), (0.085 + 0.733 * rise + 0.297 * random()) * 1.04, r * sin(a))
    const joint = base
      .clone()
      .lerp(end, 0.48)
      .add(vec(-0.09 * sin(a), -0.073 + 0.117 * random(), 0.09 * cos(a)))
    twig(mesh, base, joint, 0.01, 0.72)
    twig(mesh, joint, end, 0.0072, 0.183)
    const leaves = 9
    for (let k = 0; k < leaves; k++) {
      const t = 0.081 + (0.914 * k) / (leaves - 1)
      const p = t < 0.48 ? base.clone().lerp(joint, t / 0.48) : joint.clone().lerp(end, (t - 0.48) / 0.52)
      const b = a + (k % 2 ? 1 : -1) * (0.46 + random() * 1.085)
      const length = 0.114 * (0.697 + 0.661 * random()) * (1.117 - 0.214 * t)
      const direction = vec(cos(b), -0.217 + 0.832 * random() + t * 0.49, sin(b))
        .normalize()
        .multiplyScalar(length)
      const color = palette[Math.floor(random() * palette.length)]
      const brightness = (0.471 + 0.518 * rise + 0.262 * t) * (0.79 + 0.284 * random())
      blade(
        mesh,
        p,
        direction,
        length * 0.238,
        random() * 1.69 - 0.846,
        length * (0.147 + 0.466 * random()),
        color,
        brightness,
        false,
      )
    }
    if (id > 0 && i % 4 === 0) myrtleBud(mesh, end, a, id === 2 || i === 8)
  }
  return mesh.geometry('Myrte / Trieb ' + id, 93, 20)
}

const shoots = [0, 1, 2].map(bough)
const shrubs = [0, 1, 2].map(myrtle)
export function canopyCluster(
  f: Fabric,
  p: XYZ,
  size: number,
  branchCount: number,
  random: () => number,
  axis?: T.Vector3,
) {
  if (p[1] >= 1.25) {
    const phase = random() * circle
    const direction = axis ? Math.atan2(axis.z, axis.x) : phase
    const rise = axis ? Math.asin(axis.y) : 0.271
    // Three anchored boughs share a growth direction, but their vertical
    // reach and azimuth vary with the sunward position of the branch.
    for (let i = 0; i < 3; i++) {
      const s = i === 0 ? 0 : i === 1 ? 1 : -1
      const angle = direction + s * (0.748 + random() * 1.298) + 0.217 * sin(phase + i * 0.93)
      const habit = rise * 0.64 + 0.364 * sin(phase + i * 2.08) + 0.24 * (random() - 0.5)
      const pitch = Math.max(habit + (i === 0 ? 0.22 : -0.263), p[1] < 3.3 ? 0.26 : p[1] < 4 ? -0.05 : -0.641)
      const shape = pitch < -0.152 ? 0 : pitch < 0.538 ? 1 : 2
      const slope = pitch - [-0.417, 0.231, 0.791][shape]
      const q = new T.Quaternion().setFromEuler(new T.Euler((random() - 0.5) * 0.552, -angle, slope, 'YXZ'))
      const scale = size * (0.442 + 0.343 * random())
      const width = 0.824 + 0.336 * random()
      f.add(leafMaterial, shoots[shape], p, [scale * width, scale, scale * (1.18 - 0.38 * sin(phase + i))], q)
    }
    return
  }
  const count = Math.max(4, Math.round(branchCount * 0.58))
  const phase = random() * circle
  const base = vec(...p)
  base.y = p[1] < 0.1 ? p[1] - 0.016 : -0.014
  for (let i = 0; i < count; i++) {
    const angle = phase + i * 2.39996 + 0.61 * random()
    const r = 0.637 + 0.614 * random()
    const lift = 0.413 + (1.071 * i) / count
    const dir = vec(r * cos(angle), lift, r * sin(angle))
    if (axis) dir.addScaledVector(axis, 0.436)
    dir.normalize()
    const q = new T.Quaternion()
      .setFromUnitVectors(up, dir)
      .multiply(new T.Quaternion().setFromAxisAngle(up, random() * circle))
    const scale = size * 0.563 * (0.589 + 0.552 * random())
    const aspect = 0.844 + 0.339 * sin(angle + size * 0.497) ** 2
    const pos = base
      .clone()
      .addScaledVector(vec(cos(angle), 0, sin(angle)), size * (0.144 + 0.138 * random()))
    f.add(
      leafMaterial,
      shrubs[Math.floor(random() * shrubs.length)],
      pos.toArray(),
      [scale, scale * aspect, scale],
      q,
    )
  }
}
// Tussocks grow outwards from a shaded core. Blades separate along
// different parabolas and carry narrow panicles on the uppermost culms.
function sedge(id: number) {
  const random = seed(5032 + id * 557),
    mesh = new Blades()
  const baseColor = new T.Color([0x6d8139, 0x837f38, 0x728842][id])
  const dry = new T.Color(0xb69859)
  const count = 23 + id * 3
  for (let i = 0; i < count; i++) {
    const a = i * 2.399 + 0.23 * random(),
      radial = 0.151 * random()
    const stem = vec(radial * cos(a), 0, radial * sin(a))
    const length = 0.47 + 0.69 * random()
    const lean = (0.064 + 0.437 * random()) * (1.15 - (i / count) * 0.68)
    const w = 0.0071 + 0.013 * random()
    const tone = random() > 0.814 ? dry : baseColor
    const mid = (t: number) =>
      stem
        .clone()
        .add(
          vec(
            (t * 0.17 + t * t) * lean * cos(a),
            t * length - lean * t ** 3 * 0.59,
            (t * 0.17 + t * t) * lean * sin(a),
          ),
        )
    const twist = 0.611 * (random() - 0.5)
    let k = 0
    for (let j = 0; j < 5; j++) {
      const t = j / 5,
        v = mid(t),
        r = w * (1 - t * t)
      const side = vec(-sin(a + twist * t), 0.133, cos(a + twist * t))
      k = mesh.vertex(v.clone().addScaledVector(side, r), tone, 0.26 + 0.787 * t, 10, t)
      mesh.vertex(v.clone().addScaledVector(side, -r), tone, 0.388 + 0.821 * t, 8, t)
      if (j) mesh.triangles.push(k - 2, k - 1, k, k - 1, k + 1, k)
    }
    const tip = mesh.vertex(mid(1), random() < 0.139 ? dry : tone, 1.142, 9, 1)
    mesh.triangles.push(k, k + 1, tip)
    if (i % 3 !== 1) mesh.simple.push(k - 8, k - 7, k - 4, k - 7, k - 3, k - 4, k - 4, k - 3, tip)
    if (i >= count - 3 && id !== 1) {
      const head = mid(1).addScaledVector(up, 0.15)
      twig(mesh, mid(0.783), head, 0.004, 0.51, burnished)
      const end = head.clone().add(vec(0.026 * sin(i), 0.134, 0.036 * cos(i)))
      twig(mesh, head, end, 0.0024, 0.476, burnished)
      for (let j = 0; j < 9; j++) {
        const b = j * 2.38 + i
        const joint = head.clone().lerp(end, j / 10)
        const tip = joint.clone().add(vec(0.029 * cos(b), 0.057 + 0.032 * random(), 0.023 * sin(b)))
        twig(mesh, joint, tip, 0.0069, 0.085, dry)
      }
    }
  }
  return mesh.geometry('Ufer / Segge ' + id, 67, 24)
}
export const sedges = [0, 1, 2].map(sedge)

// The pad is cup-shaped with a raised margin, a deep cleft and a
// slightly off-centre attachment. Shape the edge on several frequencies
// so a bed of overlapping leaves has a broken, scalloped outline.
function waterLily(id: number) {
  const mesh = new Blades(),
    random = seed(417 + 81 * id)
  const green = new T.Color(['#607544', '#71823f', '#4e703d', '#486a3d', '#576a3b', '#697745'][id])
  const rust = new T.Color('#946939')
  const centre = mesh.vertex(vec(0, 0.001, 0), green, 0.457, 3, 0)
  const n = 52
  const notch = 0.047 + 0.183 * random()
  const aspect = 0.871 + 0.159 * random()
  const phase = circle * random()
  const levels = [0.337, 0.674, 0.927, 0.981, 1]
  let previous: number[] = []
  for (let i = 0; i <= n; i++) {
    const a = notch + ((circle - 2 * notch) * i) / n
    const t = sin(a * 0.5)
    const r = 0.146 + 0.019 * t + 0.007 * cos(3 * a + phase) + 0.006 * sin(5 * a) + 0.003 * random()
    const margin = 0.007 + 0.005 * sin(a * 4 + phase) + 0.002 * cos(a * 7) + 0.003 * random()
    const row: number[] = []
    for (let j = 0; j < levels.length; j++) {
      const v = levels[j]
      const x = r * v * cos(a),
        z = r * v * sin(a)
      const rise = 0.0027 * v + 0.0028 * sin(a * 3 + phase) * v + 0.0016 * cos(a * 11 + v) * v
      const curl = v ** 12 * margin + (i === 0 || i === n ? 0.004 * sin(v * 3) : 0)
      const tint = id === 1 && j > 2 && sin(a * 6) > 0.51 ? rust : green
      const b = mesh.vertex(
        vec(x, rise + curl, z * aspect),
        tint,
        (0.736 + 0.341 * v) * (0.952 + 0.079 * random()),
        3 + v * cos(a),
        v * sin(a),
      )
      row.push(b)
      if (i) {
        if (j === 0) mesh.triangles.push(centre, b, previous[j])
        else mesh.triangles.push(previous[j - 1], b, previous[j], row[j - 1], b, previous[j - 1])
        if (j === levels.length - 1) mesh.simple.push(centre, b, previous[j])
      }
    }
    previous = row
  }
  if (id < 3) return mesh.geometry('Ufer / Seerosenblatt ' + id, 89, 26)

  // Offset the bloom from its pad. A bud, half-open and open flower share
  // the same layered construction, from green sepals to translucent tips.
  const open = [0.391, 1, 0.771][id - 3]
  const ivory = new T.Color(id === 5 ? '#ffeadc' : '#fff9e4')
  const apricot = new T.Color('#ead371')
  const base = vec(0.04, 0.026, -0.026)
  twig(mesh, vec(0.068, -0.016, -0.017), base, 0.011, 0.719, green)
  const bands = [5, 8, 9, 8, 7]
  for (const [whorl, count] of bands.entries()) {
    const age = whorl / (bands.length - 1)
    const width = (0.028 - 0.013 * age) * (0.512 + 0.486 * open)
    const length = 0.116 - 0.037 * age
    for (let i = 0; i < count; i++) {
      const a = ((i + whorl * 0.483) * circle) / count + 0.143 * random()
      const along = vec(cos(a), 0, sin(a)),
        side = vec(-sin(a), 0, cos(a))
      const pitch = (1.519 - 0.924 * age) * open + 0.127 * (random() - 0.5)
      const dye =
        whorl === 0 ? green.clone().lerp(ivory, open * 0.376) : ivory.clone().lerp(apricot, 0.153 * age)
      const radius = length * sin(pitch)
      const high = length * cos(pitch)
      const rows: number[][] = []
      for (let j = 0; j <= 5; j++) {
        const v = j / 5
        const reach = 0.003 + (radius + 0.006) * v + 0.013 * sin(v * Math.PI)
        const y = v * high + age * 0.019 + 0.015 * v * v + 0.003 * sin(v * 5 + phase)
        const w = width * (0.04 + 0.971 * sin(Math.PI * v) ** 0.931)
        const p = base.clone().addScaledVector(along, reach).addScaledVector(up, y)
        const row: number[] = []
        for (const sideIndex of [-1, 0, 1]) {
          const edge = p
            .clone()
            .addScaledVector(side, w * sideIndex)
            .addScaledVector(up, w * 0.33 * sideIndex * sideIndex)
          edge.addScaledVector(along, -w * 0.219 * sideIndex * sideIndex)
          row.push(mesh.vertex(edge, dye, (0.54 + 0.682 * v) * (1 - 0.117 * age), 15 + sideIndex, v))
        }
        if (j) {
          const prev = rows[j - 1]
          for (let k = 0; k < 2; k++)
            mesh.triangles.push(prev[k], prev[k + 1], row[k], prev[k + 1], row[k + 1], row[k])
        }
        rows.push(row)
      }
      if (whorl < 4) mesh.simple.push(rows[0][1], rows[2][0], rows[2][2], rows[2][2], rows[2][0], rows[5][1])
    }
  }
  const gold = new T.Color('#f3b338')
  for (let i = 0; i < 32; i++) {
    const a = i * 2.39996
    const radial = 0.029 * Math.sqrt(i / 32) * open
    const reach = 0.067 + 0.019 * random()
    const p = base.clone().add(vec(radial * cos(a), reach, radial * sin(a)))
    const root = base.clone().add(vec(radial * 0.23 * cos(a), 0.023, radial * 0.23 * sin(a)))
    twig(mesh, root, p, 0.0031, 0.694, gold)
    const k = mesh.vertex(p.clone().add(vec(0.0029, 0, 0)), gold, 1.169)
    mesh.vertex(p.clone().add(vec(-0.0019, 0, 0.0036)), apricot, 1.09)
    mesh.vertex(p.clone().add(vec(-0.0019, 0, -0.0036)), apricot, 0.811)
    mesh.vertex(p.clone().addScaledVector(up, 0.007), gold, 1.289)
    mesh.triangles.push(k, k + 1, k + 3, k + 1, k + 2, k + 3, k + 2, k, k + 3)
  }
  return mesh.geometry('Ufer / Seerose ' + id, 72, 26)
}
export const lilies = [0, 1, 2, 3, 4, 5].map(waterLily)

// A meadow patch groups short tillers, each with its own height and slant.
// Retain just the tallest tips once individual blades cover less than a pixel.
function meadow() {
  const random = seed(83971),
    patch = new Blades()
  const grass = ['#516532', '#6b7939', '#8d9147', '#728133', '#b19b52'].map((c) => new T.Color(c))
  for (let i = 0; i < 35; i++) {
    const a = i * 2.39996
    const radius = 0.531 * Math.sqrt(i / 35)
    const root = vec(cos(a) * radius, 0, sin(a) * radius)
    const lean = 0.043 * random()
    const age = random()
    const height = 0.048 + 0.091 * random() ** 2
    for (let j = 0; j < 4; j++) {
      const angle = j * 1.618 + random() * 0.71 + a
      const tip = vec(0.011 * cos(angle) + lean, 0.022 + 0.427 * height, 0.019 * sin(angle))
      const end = vec(0.089 * cos(angle) + lean * 1.36, height, 0.067 * sin(angle))
      const side = vec(-sin(angle), 0.036, cos(angle)).multiplyScalar(0.0037 + 0.0034 * random())
      const tone = grass[Math.floor((0.714 * age + 0.286 * random()) * grass.length)]
      const start = patch.vertex(root.clone().sub(side), tone, 0.292, 8, 0)
      patch.vertex(root.clone().add(side), tone, 0.421, 10, 0)
      patch.vertex(root.clone().add(tip).addScaledVector(side, -0.572), tone, 0.879, 8, 0.515)
      patch.vertex(root.clone().add(tip).addScaledVector(side, 0.572), tone, 0.78, 10, 0.515)
      patch.vertex(root.clone().add(end), tone, 1.173, 9, 1)
      patch.triangles.push(
        start,
        start + 1,
        start + 2,
        start + 1,
        start + 3,
        start + 2,
        start + 2,
        start + 3,
        start + 4,
      )
      if (j === 0 && i % 2 === 1) patch.simple.push(start, start + 1, start + 4)
    }
  }
  return patch.geometry('Wiese / Horst', 119, 16)
}
const turf = meadow()

// White rays surround a warm yellow disc.
function daisy() {
  const flowers = new Blades(),
    random = seed(71432)
  const stalk = new T.Color('#6b7634'),
    ochre = new T.Color('#d09036'),
    ivory = new T.Color('#f2e6ce')
  for (let j = 0; j < 5; j++) {
    const a = 2.39996 * j
    const root = vec(0.139 * cos(a), 0, 0.139 * sin(a))
    const tip = root.clone().add(vec(0.071 * cos(a), 0.108 + 0.099 * random(), 0.059 * sin(a)))
    const joint = root
      .clone()
      .lerp(tip, 0.534)
      .add(vec(0.024, 0, 0.017))
    twig(flowers, root, joint, 0.0021, 0.806, stalk)
    twig(flowers, joint, tip, 0.0017, 0.91, stalk)
    const centre = flowers.vertex(tip.clone().addScaledVector(up, 0.008), ochre, 1.219)
    for (let k = 0; k < 12; k++) {
      const b = (circle * k) / 12
      const point = (r: number, t: number, h: number) =>
        tip.clone().add(vec(r * cos(b) - t * sin(b), h + 0.239 * r * cos(b + a), r * sin(b) + t * cos(b)))
      const e = 0.024 + 0.008 * random()
      const i = flowers.vertex(point(0.009, 0, 0.002), ochre, 0.848)
      flowers.vertex(point(0.009, 0.0049, 0.002), ochre, 1.021)
      flowers.vertex(point(0.009, -0.0049, 0.002), ochre, 1.138)
      flowers.vertex(point(0.01, 0, 0.0027), ivory, 0.826, 15, 0.06)
      flowers.vertex(point(e, -0.0053, 0.008), ivory, 1.081, 14, 0.754)
      flowers.vertex(point(e, 0.0053, 0.008), ivory, 1.048, 16, 0.754)
      flowers.vertex(point(e * 1.13, 0, 0.007), ivory, 1.134, 15, 1)
      flowers.triangles.push(centre, i + 1, i, i, i + 2, centre, i + 3, i + 4, i + 5, i + 4, i + 6, i + 5)
      if (k % 3 === 0) flowers.simple.push(i + 3, i + 4, i + 5)
    }
  }
  return flowers.geometry('Wiese / Gänseblümchen', 122, 22)
}
const bloom = daisy()

/** Whether grass grows at a place: the lawns of the two squares without their paths and the pond. */
export function lawnAt(x: number, z: number, margin = 0) {
  const path = Math.abs(z + 60)
  if (x < 0) {
    if (x < -92 + margin || x > -52 - margin || path > 36 - margin || path < 5.4 + margin) return false
    return !(Math.abs(x + 84) < 3 + margin && Math.abs(z + 51.4) < 3.8 + margin)
  }
  if (x < 56 + margin || x > 110 - margin || path > 46 - margin) return false
  if (x < 69.8 + margin && path < 17.2 + margin) return false
  return Math.hypot((x - 82) / (12.6 + margin), (z + 60) / (18.6 + margin)) > 1
}
export function lawn(f: Fabric) {
  const random = seed(24573)
  for (const west of [false, true]) {
    const n = west ? 1450 : 2650
    for (let i = 0; i < n; i++) {
      const x = west ? -91.29 + 38.58 * random() : 56.75 + 52.5 * random()
      const z = -60 + (random() - 0.5) * (west ? 70.54 : 90.52)
      const path = Math.abs(z + 60)
      if (west) {
        if (path < 5.868 || (Math.abs(x + 84) < 3.36 && Math.abs(z + 51.4) < 4.17)) continue
      } else {
        if (x < 70.347 && path < 17.719) continue
        if (Math.hypot((x - 82) / 12.617, (z + 60) / 18.617) < 1) continue
      }
      const damp = 0.55 + 0.209 * cos(z * 0.299 + x * 0.657) + 0.193 * sin(x * 0.451 - z * 0.773)
      const size = 0.684 + 0.438 * random()
      const h = (0.528 + 0.771 * damp) * (0.426 + 0.694 * random())
      f.add(leafMaterial, turf, [x, -0.017, z], [size, h, size], circle * random())
      if (damp > 0.653 && random() < 0.115) {
        const s = 0.649 + 0.513 * random()
        f.add(leafMaterial, bloom, [x, -0.015, z], [s, 0.821 + 0.24 * s, s], circle * random())
      }
    }
  }
}
