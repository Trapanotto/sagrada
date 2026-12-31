import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { leafMaterial } from './botany'
import { distantGeometry, seed, vec, circle, type Fabric } from './fabric'
import type { Ground, Point } from './ground'
import type { Palette } from './atelier'
import { elevation, quay } from './land'
import { light, quality } from './quality'
import type { Sitter } from './engine/cards'

const { sin, cos, PI, min, max } = Math
const up = vec(0, 1, 0)
const polar = (a: number, r: number, y: number) => vec(cos(a) * r, y, sin(a) * r)
const bark = new T.Color(0xf8efdc)
const twig = new T.Color(0x745339)
const amber = new T.Color(0x97713c)

// One indexed mesh per material and level, shared by a whole street. The
// leaf coordinates are the same as the lamina charts on the garden trees.
class Surface {
  pos: number[] = []
  tint: number[] = []
  uv: number[] = []
  idx: number[] = []
  point(p: T.Vector3, col: T.Color, k: number, u = 0, v = 0) {
    this.pos.push(p.x, p.y, p.z)
    this.tint.push(k * col.r, k * col.g, k * col.b)
    this.uv.push(u, v)
    return this.pos.length / 3 - 1
  }
  geometry(name: string) {
    const g = new T.BufferGeometry()
    g.name = name
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.tint, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    g.setIndex(this.idx)
    g.computeVertexNormals()
    g.computeBoundingSphere()
    return g
  }
}

// Parallel-transport a fluted section up each bent shaft, allowing the
// terminal to taper without twisting the ridges around a sharp fork.
function limb(wood: Surface, path: T.Vector3[], sides: number, thick: number, tip: number, trunk = false) {
  const phase = 14 * path[0].y + 6 * path[1].x
  let out = vec(0.8, 0.12, 0.3)
  for (let i = 0; i < path.length; i++) {
    const p = path[i],
      t = i / (path.length - 1)
    const dir = path[min(i + 1, path.length - 1)]
      .clone()
      .sub(path[max(0, i - 1)])
      .normalize()
    const side = dir.clone().cross(out).normalize()
    out = side.clone().cross(dir)
    const taper = thick + (tip - thick) * t
    const radius = trunk
      ? taper * (0.96 + 0.49 * (1 - t) ** 11 + 0.37 * t ** 5)
      : taper * (1 + 0.113 * (1 - t) ** 5)
    const first = wood.pos.length / 3
    for (let j = 0; j < sides; j++) {
      const a = (circle * j) / sides
      const k = 1 + 0.057 * sin(5 * a + phase + 3 * t) + 0.038 * cos(3 * a - 2 * t + phase)
      const r = radius * k
      const q = p
        .clone()
        .addScaledVector(out, r * cos(a))
        .addScaledVector(side, r * sin(a))
      const light = (0.73 + 0.21 * t + 1.28 * (k - 1)) * (trunk ? 1 : 0.72)
      const v = wood.point(q, bark, light)
      if (i) {
        const w = first + ((j + 1) % sides)
        wood.idx.push(v - sides, w - sides, v, v, w - sides, w)
      }
    }
  }
}

function stem(g: Surface, a: T.Vector3, b: T.Vector3, r: number, col = twig) {
  const side = b
    .clone()
    .sub(a)
    .normalize()
    .cross(vec(0.2, 0.8, -0.5))
    .normalize()
    .multiplyScalar(r)
  const i = g.point(a.clone().add(side), col, 0.65, 21)
  g.point(a.clone().sub(side), col, 0.65, 21)
  g.point(b.clone().addScaledVector(side, -0.22), col, 0.9, 21)
  g.point(b.clone().addScaledVector(side, 0.22), col, 0.9, 21)
  g.idx.push(i, i + 1, i + 2, i + 2, i + 3, i)
}

const planeHalf = [
  [0.193, 0.016],
  [0.513, 0.32],
  [0.251, 0.306],
  [0.444, 0.745],
  [0.115, 0.573],
]
const elmHalf = [
  [0.263, 0.21],
  [0.327, 0.436],
  [0.235, 0.716],
]

// A curved blade with a raised midrib. The dominant ribs on a plane leaf
// end at the two lobe tips used in bladeSurface() in the fragment shader.
function blade(
  g: Surface,
  p: T.Vector3,
  dir: T.Vector3,
  len: number,
  twist: number,
  droop: number,
  c: T.Color,
  shade: number,
  plane: boolean,
  simple = false,
  lobed = false,
) {
  const edge = dir.clone().cross(up).normalize().applyAxisAngle(dir, twist)
  const n = edge.clone().cross(dir)
  const at = (u: number, v: number) => {
    const folded = 0.086 * sin(PI * v) - Math.abs(u) * 0.163 + twist * u * v * 0.213 - droop * v * v
    const q = p
      .clone()
      .addScaledVector(dir, v * len)
      .addScaledVector(edge, u * len)
      .addScaledVector(n, folded * len)
    return g.point(
      q,
      c,
      shade * (0.734 + 0.376 * v - 0.17 * Math.abs(u)),
      plane ? 18 + u * 1.93 : 6 + u * 2.89,
      v,
    )
  }
  const root = at(0, 0),
    tip = at(0, 1)
  if (simple && lobed) {
    // Three points are enough to keep a leaf from reading as a tile.
    const outline = plane
      ? [[0.5, 0.35], [0.2, 0.47], [0, 1], [-0.2, 0.5], [-0.5, 0.39]]
      : [[0.3, 0.3], [0.27, 0.66], [0, 1], [-0.27, 0.62], [-0.3, 0.26]]
    const rim = outline.map(([u, v]) => (v === 1 ? tip : at(u, v)))
    for (let i = 1; i < rim.length; i++) g.idx.push(root, rim[i - 1], rim[i])
    return
  }
  if (simple) {
    const w = plane ? 0.496 : 0.368
    const a = at(-w, 0.413),
      b = at(w, 0.498)
    g.idx.push(root, b, a, a, b, tip)
    return
  }
  const joint = at(0, 0.242)
  for (const sign of [-1, 1]) {
    let last = root
    for (const [u, v] of plane ? planeHalf : elmHalf) {
      const next = at(sign * u, v)
      if (sign > 0) g.idx.push(last, next, joint)
      else g.idx.push(next, last, joint)
      last = next
    }
    if (sign > 0) g.idx.push(last, tip, joint)
    else g.idx.push(tip, last, joint)
  }
}

/** A standing tree for places the moving street layer does not cover. */
const standing = new Map<number, ReturnType<typeof model>>()
export function standingTree(f: Fabric, m: Palette, x: number, y: number, z: number, h: number, id: number) {
  const forms = standing.get(id) ?? model(id)
  if (!standing.has(id)) {
    standing.set(id, forms)
    for (const part of ['bark', 'crown'] as const) {
      forms[0][part].userData.detail = 120
      forms[0][part].userData.cell = 30
      forms[1][part].userData.detail = 42
      distantGeometry.set(forms[0][part], forms[1][part])
      distantGeometry.set(forms[1][part], forms[2][part])
    }
  }
  const k = h / 6.05,
    turn = 1.7 * x + 2.3 * z
  f.add(m.bark, forms[0].bark, [x, y, z], [k, k, k], turn)
  f.add(leafMaterial, forms[0].crown, [x, y, z], [k * 1.05, k, k * 1.05], turn)
}

const grown = new Map<number, ReturnType<typeof grow>>()
/** Street and courtyard trees share the same four models. */
function model(id: number) {
  const known = grown.get(id) ?? grow(id)
  grown.set(id, known)
  return known
}
function grow(id: number) {
  const random = seed(28059 + id * 397)
  const plane = id % 3 !== 1
  const autumn = id === 3
  const swatches = (
    autumn
      ? [0x819147, 0x919a46, 0xc0a755, 0xd49a48, 0xb57d38]
      : plane
        ? [0x49632f, 0x748a35, 0x637a35, 0x8f9a42, 0x8a933f]
        : [0x3b5a34, 0x526f39, 0x667d33, 0x7f9143, 0x687d43]
  ).map((c) => new T.Color(c))
  const wood = Array.from({ length: 4 }, () => new Surface())
  const leaves = Array.from({ length: 4 }, () => new Surface())
  const angle = random() * circle
  const trunk = [
    vec(0, -0.23, 0),
    vec(0, 0.108, 0),
    polar(angle, 0.028, 0.356),
    polar(angle, 0.07, 1.07),
    polar(angle + 0.32, 0.102, 1.84),
    polar(angle + 0.43, 0.182, 2.42),
    polar(angle + 0.59, 0.166, 2.83),
    polar(angle + 0.61, 0.203, 3.09),
    polar(angle + 0.8, 0.176, 3.276),
  ]
  const caliper = 0.17 + 0.059 * random()
  limb(wood[0], trunk, 19, caliper, 0.153, true)
  limb(wood[1], trunk, 10, caliper, 0.153, true)
  limb(wood[2], [trunk[0], trunk[4], trunk[8]], 6, caliper, 0.161, true)
  limb(wood[3], [trunk[0], trunk[8]], 5, caliper, 0.16, true)
  // Flared root buttresses rise out of the litter rather than stopping
  // exactly at paving height.
  for (let j = 0; j < 7; j++) {
    const a = angle + j * 2.399 + random() * 0.37
    limb(
      wood[0],
      [
        trunk[3],
        polar(a, 0.185, 0.41),
        polar(a + 0.183, 0.26, 0.169),
        polar(a + 0.27, 0.39, 0.102),
        polar(a + 0.15, 0.54, 0.024),
      ],
      7,
      0.075,
      0.026,
    )
  }
  // Pollarded scaffolds. Vary both the first bend and the amount of new
  // growth, from a spreading lower fork to a vertical central leader.
  for (let i = 0; i < 9; i++) {
    const a = angle + 2.4 * i + random() * 0.43
    const root = trunk[i === 8 ? 8 : 5 + (i % 4)]
    const radius = i === 8 ? 0.226 : (1.73 - 0.086 * i) * (0.871 + 0.231 * random())
    // Trees pruned at different dates keep the same silhouette at every LOD.
    const lift = [0, 0.62, -0.38, 0.27][id % 4]
    const h = 4.48 + i * 0.244 + 0.34 * random() + lift * (i / 8) + 0.19 * sin(a + angle)
    const elbow = polar(a, radius * 0.568, root.y + 0.499 + random() * 0.39)
    const end = polar(a + 0.174 * (random() - 0.5), radius * (1 - 0.22 * lift), h)
    const first = root
      .clone()
      .lerp(elbow, 0.5)
      .add(polar(a + 0.61, 0.071, 0.019))
    const bend = elbow
      .clone()
      .lerp(end, 0.632)
      .add(polar(a + 1.72, 0.19, -0.09))
    const path = [root, first, elbow, bend, end]
    limb(wood[0], path, 10, 0.104, 0.039)
    limb(wood[1], [root, elbow, bend, end], 6, 0.104, 0.038)
    limb(wood[2], [root, elbow, end], 4, 0.097, 0.041)
    stem(leaves[3], root, end, 0.14)
    for (let j = 0; j < 4; j++) {
      const joint = path[j === 0 ? 2 : j === 1 ? 3 : 4]
      const b = a + (j - 1.57) * 0.937 + random() * 0.48
      const spread = (0.46 + 0.46 * random()) * (i === 8 ? 0.79 : 1)
      const tip = joint.clone().add(polar(b, spread, 0.35 + 0.83 * random()))
      const mid = joint
        .clone()
        .lerp(tip, 0.493)
        .add(polar(b + 1.56, 0.153, -0.081))
      limb(wood[0], [joint, mid, tip], 6, 0.048, 0.014)
      limb(wood[1], [joint, tip], 4, 0.038, 0.018)
      stem(leaves[2], joint, tip, 0.042)
      for (let k = 0; k < 4; k++) {
        const axis = b + 1.713 * k + 0.428 * random()
        const collar = k === 0 ? mid : tip
        const d = 0.418 + 0.427 * random()
        const y = k === 1 ? 0.7 * random() + 0.202 : 0.823 * random() - 0.436
        const shoot = collar.clone().add(polar(axis, d, y))
        const crook = collar
          .clone()
          .lerp(shoot, 0.492)
          .add(polar(axis + 0.947, 0.12, -0.091))
        limb(wood[0], [collar, crook, shoot], 4, 0.023, 0.006)
        stem(leaves[1], collar, shoot, 0.017)
        const hue = swatches[Math.floor(random() * swatches.length)]
        const shade = 0.522 + 0.342 * Math.min(1, (shoot.y - 3) / 4) + 0.158 * random()
        // At street-block distance group a whole spray into a folded pair.
        // Preserve the position of each shoot, including gaps in the crown.
        const distant = leaves[3]
        // A dark core, with small sprays around it that break up the outline.
        const core = light ? 1 : 0.56
        const start = distant.point(collar.clone().add(polar(axis + PI, 0.19, -0.26)), hue, shade * 0.61)
        distant.point(shoot.clone().add(polar(axis - 1.73, 0.58 * core, -0.1)), hue, shade * 0.78)
        distant.point(shoot.clone().add(polar(axis + 1.31, 0.57 * core, 0.17 * core)), hue, shade * 0.96)
        distant.point(shoot.clone().add(polar(axis, 0.38 * core, 0.53 * core)), hue, shade * 1.24)
        distant.idx.push(start, start + 1, start + 2, start + 2, start + 1, start + 3)
        for (let s = 0; s < 3; s++) {
          const base = s === 2 ? crook : shoot
          const heading = axis + (s === 0 ? -0.81 : s === 1 ? 0.543 : 1.954) + random() * 0.559
          const down = shoot.y < 4.22 ? 0.265 : -0.453
          const bud = base.clone().add(polar(heading, 0.27 + 0.41 * random(), down + 0.661 * random()))
          stem(leaves[0], base, bud, 0.008)
          if (!light)
            for (let t = 0; t < 2; t++) {
              const turn = heading + 2.1 * t + 1.7 * s + 5 * bud.y
              const heart = t ? base.clone().lerp(bud, 0.4) : bud
              const size = 0.25 + 0.05 * sin(9 * bud.x + 4 * t)
              const tilt = 0.16 * sin(7 * bud.z + 3 * t)
              const tone = shade * (0.86 + 0.16 * t + 0.13 * sin(11 * bud.y + t))
              const v = distant.point(heart.clone().add(polar(turn + PI, size, -0.08)), hue, tone * 0.78)
              distant.point(heart.clone().add(polar(turn - 1.6, size * 0.75, tilt)), hue, tone * 0.92)
              distant.point(heart.clone().add(polar(turn + 1.5, size * 0.75, 0.1 - tilt)), hue, tone)
              distant.point(heart.clone().add(polar(turn, size, 0.17)), hue, tone * 1.2)
              distant.idx.push(v, v + 1, v + 2, v + 2, v + 1, v + 3)
            }
          const flush = hue.clone().lerp(swatches[Math.floor(random() * swatches.length)], random() * 0.576)
          for (let t = 0; t < 12; t++) {
            const q = (t + 0.187 + random() * 0.41) / 12
            const p = base.clone().lerp(bud, q)
            const orientation = heading + 2.4 * t + 0.5 * random()
            const length = (plane ? 0.121 : 0.114) + random() * 0.112
            const aim = polar(orientation, 1, random() * 1.75 - 0.758).normalize()
            const petiole = p.clone().addScaledVector(aim, 0.027 + 0.029 * random())
            stem(leaves[0], p, petiole, 0.0034)
            const roll = (random() - 0.5) * 2.18
            const droop = 0.053 + 0.349 * random()
            const tone = shade * (0.805 + 0.293 * random() + 0.232 * q)
            blade(leaves[0], petiole, aim, length, roll, droop, flush, tone, plane)
            // Keep the same branch silhouette and light gradient, replacing
            // small groups by folded pairs only once the ribs are subpixel.
            if (t % 2 === 0) blade(leaves[1], p, aim, length * 1.5, roll, droop, flush, tone, plane, true, !light)
            if (light ? t === 0 || t === 5 : t % 3 === 1)
              blade(leaves[2], p, aim, length * (light ? 2.6 : 1.95), roll, droop, flush, tone, plane, true, !light)
          }
        }
      }
    }
  }
  return wood.map((shafts, lod) => ({
    bark: shafts.geometry('Allee / Rinde ' + id + '/' + lod),
    crown: leaves[lod].geometry('Allee / Blattwerk ' + id + '/' + lod),
  }))
}

// Small ashlar rings around the roots. Each stone has a recessed joint and
// an independently weathered bevel. The soil extends below the carriageway.
function treePit() {
  const stone = new Surface()
  const c = new T.Color(0xa8967d)
  const random = seed(13255)
  for (let i = 0; i < 16; i++) {
    const shade = 0.729 + random() * 0.335
    const a = (i * circle) / 16 + 0.004,
      b = ((i + 1) * circle) / 16 - 0.004
    const section = [
      [0.792, -0.324],
      [0.792, 0.126],
      [0.769, 0.161],
      [0.689, 0.161],
      [0.671, 0.146],
      [0.671, 0.087],
    ]
    let start = 0
    for (let j = 0; j < section.length; j++) {
      const [r, y] = section[j]
      const k = shade * (y < 0.1 ? 0.52 : 1)
      const u = stone.point(polar(a, r, y), c, k)
      stone.point(polar(b, r, y), c, k)
      if (j === 0) start = u
      else stone.idx.push(u - 2, u, u - 1, u, u + 1, u - 1)
    }
    for (let j = 2; j < 6; j++) {
      stone.idx.push(
        start,
        start + 2 * (j - 1),
        start + 2 * j,
        start + 1,
        start + 2 * j + 1,
        start + 2 * j - 1,
      )
    }
  }
  const soil = new T.CylinderGeometry(0.707, 0.707, 0.402, 16)
  soil.translate(0, -0.089, 0)
  soil.name = 'Allee / Humus'
  return { soil, ring: stone.geometry('Allee / Beeteinfassung') }
}

function groundcover(id: number) {
  const random = seed(6758 + id * 983)
  const g = new Surface()
  const colours = [0x556b35, 0x577642, 0x79923f, 0x71813a].map((c) => new T.Color(c))
  const ochre = [0x8b542f, 0x734b2c, 0xa36c3c, 0xb4894d].map((c) => new T.Color(c))
  for (let i = 0; i < 10 + id * 4; i++) {
    const a = random() * circle
    const center = polar(a, 0.364 + 0.214 * random(), 0.104)
    const h = 0.093 + 0.203 * random()
    for (let j = 0; j < 10; j++) {
      const dir = polar(a + j * 2.39, 0.3 + 0.758 * random(), 0.618 + random()).normalize()
      const tone = colours[(i + j) % colours.length]
      blade(
        g,
        center,
        dir,
        h * (0.63 + 0.475 * random()),
        0.51 * random(),
        random() * 0.608,
        tone,
        0.679 + 0.426 * random(),
        false,
      )
    }
  }
  for (let i = 0; i < 31; i++) {
    const a = i * 2.3996
    const outside = i % 3 === 0
    const p = polar(
      a,
      outside ? 0.843 + 0.22 * random() : 0.308 + 0.23 * random(),
      outside ? 0.043 : 0.115 + random() * 0.018,
    )
    const heading = a + random() * 2.9
    blade(
      g,
      p,
      polar(heading, 1, 0.064),
      0.059 + 0.085 * random(),
      random() * 0.32,
      0.04,
      ochre[i % 4],
      0.68 + 0.4 * random(),
      true,
    )
  }
  return g.geometry('Allee / Unterwuchs ' + id)
}

// Three resolutions of the same date palm. Keep each arch and the aged,
// downward-facing fronds when the individual pinnae become subpixel.
function dateTree(level: number) {
  const fine = level === 0
  const leaves = new Surface(),
    wood = new Surface()
  const ochre = new T.Color(0xab733a)
  const tones = [0x967037, 0x6d7933, 0x598143, 0x749447, 0x98ab56].map((x) => new T.Color(x))
  const spine = (t: number) => vec(0.52 * t * t, 8.15 * t, 0.18 * sin(PI * t) - 0.27 * t * t)
  const steps = fine ? 57 : 10
  limb(
    wood,
    Array.from({ length: steps + 1 }, (_, i) => spine((1.033 * i) / steps - 0.033)),
    fine ? 18 : 8,
    0.31,
    0.245,
    true,
  )
  if (fine)
    for (let i = 0; i < 83; i++) {
      const a = i * 2.39996
      const foot = spine(0.754 + 0.003 * i)
      const b = leaves.point(foot.clone().add(polar(a, 0.235, -0.085)), twig, 0.56, 21)
      leaves.point(foot.clone().add(polar(a - 0.29, 0.338, 0.075)), twig, 0.81, 21)
      leaves.point(foot.clone().add(polar(a + 0.29, 0.338, 0.075)), twig, 0.81, 21)
      leaves.point(foot.clone().add(polar(a, 0.435, 0.212)), ochre, 0.96, 21)
      leaves.point(foot.clone().add(polar(a, 0.175, 0.224)), ochre, 0.72, 21)
      leaves.idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2, b + 3, b + 4, b + 2, b + 3, b + 1, b + 4)
    }
  for (let i = 0; i < 37; i++) {
    const rng = seed(423 + i * 129934)
    const f = i / 37,
      a = i * 2.39996 + rng() * 0.23
    const root = spine(0.936 + 0.064 * f)
    const dir = polar(a, 1, 0),
      side = polar(a + PI / 2, 1, 0)
    const reach = 2.65 + 1.02 * rng() - 1.52 * f ** 5
    const bend = (rng() - 0.5) * 1.51
    const colour = tones[Math.min(4, Math.floor(f * 4.2 + 0.57))]
    const arc = (t: number) =>
      root
        .clone()
        .addScaledVector(dir, reach * (t + 0.105 * sin(PI * t)))
        .addScaledVector(side, bend * t * t)
        .addScaledVector(up, (1.41 + 2.34 * f) * t - (4.24 - 2.99 * f) * t * t)
    const n = [25, 16, 7][level]
    let previous = 0
    for (let j = 0; j <= n; j++) {
      const t = j / n
      const p = arc(t),
        w = 0.055 - 0.049 * t
      const k = level === 2 ? 0.017 + 0.186 * Math.pow(sin(PI * t), 0.64) : w
      const c = level === 2 ? colour : amber
      const b = leaves.point(p.clone().addScaledVector(side, k), c, 0.53 + t * 0.31)
      leaves.point(p.clone().addScaledVector(side, -k), c, 0.73 + t * 0.43)
      if (j) leaves.idx.push(previous, previous + 1, b, previous + 1, b + 1, b)
      previous = b
      if (level === 2 || t < 0.12 || j >= n) continue
      for (const sign of [-1, 1]) {
        const len = (0.24 + 0.46 * sin(PI * t)) * (0.82 + 0.31 * rng())
        const offset = side
          .clone()
          .multiplyScalar(sign * len * (0.91 - 0.48 * t))
          .addScaledVector(dir, len * (0.38 + 0.55 * t))
          .addScaledVector(up, len * (0.78 * rng() - 0.22))
        const rib = offset
          .clone()
          .cross(up)
          .normalize()
          .multiplyScalar(0.028 + 0.026 * rng())
        const drop = len * (0.32 + 0.48 * rng())
        const q = arc(t + rng() * 0.028)
        const tone = colour.clone().lerp(ochre, 0.38 * rng() * (1 - f))
        if (!fine) {
          const h = leaves.point(q.clone().addScaledVector(rib, 2.9), tone, 0.58)
          leaves.point(q.clone().addScaledVector(rib, -2.9), tone, 0.72)
          leaves.point(
            q
              .clone()
              .addScaledVector(offset, 0.67)
              .addScaledVector(rib, 1.53)
              .addScaledVector(up, -0.35 * drop),
            tone,
            1.032,
          )
          leaves.point(q.clone().add(offset).addScaledVector(up, -drop), tone, 0.82)
          leaves.idx.push(h, h + 1, h + 2, h + 1, h + 3, h + 2)
          continue
        }
        for (let m = 0; m < 3; m++) {
          const v = 0.5 * m,
            z = q
              .clone()
              .addScaledVector(offset, v)
              .addScaledVector(up, -drop * v * v)
          const r = 1 - 0.964 * v * v,
            shade = 0.57 + 0.42 * v + 0.13 * rng()
          const h = leaves.point(z.clone().addScaledVector(rib, r), tone, shade, 10, v)
          leaves.point(z.clone().addScaledVector(up, 0.017 * r), tone, shade * 1.16, 9, v)
          leaves.point(z.clone().addScaledVector(rib, -r), tone, shade * 0.86, 8, v)
          if (m) leaves.idx.push(h - 3, h - 2, h, h - 2, h + 1, h, h - 2, h - 1, h + 1, h - 1, h + 2, h + 1)
        }
      }
    }
  }
  return {
    palm: wood.geometry('Palmeres / Tronc'),
    fronds: leaves.geometry('Palmeres / Fulles'),
  }
}

function islandShrubs(fine: boolean) {
  const g = new Surface()
  const colours = [0x49815a, 0x7c9c47, 0x5f7034, 0x346334, 0x96a764].map((c) => new T.Color(c))
  const flowers = [0xd95e62, 0xf18677, 0xffcaab].map((c) => new T.Color(c))
  for (let i = 0; i < 15; i++) {
    const rng = seed(9725 + i * 3885),
      a = i * 2.4
    const base = polar(a, 0.55 + 0.64 * rng(), 0.315)
    const height = 0.29 + 0.63 * rng()
    const tint = colours[i % 5]
    for (let j = 0; j < (fine ? 11 : 7); j++) {
      const turn = j * 2.4 + a
      const tip = base.clone().add(polar(turn, 0.18 + 0.23 * rng(), height * (0.68 + 0.4 * rng())))
      if (!fine) {
        const dir = tip.clone().sub(base)
        blade(g, base, dir.normalize(), height * 1.31, 0.31, 0.11, tint, 0.98, false, true)
        continue
      }
      stem(g, base, tip, 0.014)
      for (let k = 0; k < 8; k++) {
        const dir = polar(turn + k * 2.4, 0.72, 0.82 * rng()).normalize()
        const p = base.clone().lerp(tip, 0.13 + 0.117 * k)
        blade(g, p, dir, 0.13 + 0.17 * rng(), rng() - 0.5, 0.29, tint, 0.42 + 0.092 * k, false)
      }
      if (i % 3 === 1 && j % 2 === 0)
        for (let k = 0; k < 5; k++) {
          const d = polar(turn + (circle * k) / 5, 1, 0.53).normalize()
          blade(g, tip, d, 0.069, 0.17, 0.11, flowers[i % 3], 1.18, false)
        }
    }
  }
  return g.geometry('Palmeres / Baladre')
}

function circularSeat() {
  const pieces = []
  for (let i = 0; i < 76; i++) {
    const a = (circle * i) / 76 + 0.004
    const slat = new T.LatheGeometry(
      [
        [1.529, 0.371],
        [1.529, 0.447],
        [1.545, 0.461],
        [2.013, 0.461],
        [2.031, 0.444],
        [2.031, 0.371],
        [1.529, 0.371],
      ].map(([r, y]) => new T.Vector2(r, y)),
      2,
      a,
      circle / 76 - 0.008,
    )
    pieces.push(slat)
  }
  const seat = mergeGeometries(pieces)
  seat.name = 'Palmeres / Banc de fusta'
  return seat
}

// Keep the central view to each landmark open. Tree pits have permanent
// footprints, so walking and map placement agree even before a redraw.
function islands(ground: Ground) {
  const sites: {
    x: number
    z: number
    y: number
    yaw: number
    height: number
    width: number
  }[] = []
  const rng = seed(298731)
  function add(x: number, z: number, y: number) {
    const circleAt = (r: number): Point[] =>
      Array.from({ length: 20 }, (_, i) => [x + r * cos((circle * i) / 20), z + r * sin((circle * i) / 20)])
    if (!ground.clear(x, z) || circleAt(3.61).some((p) => !ground.clear(...p))) return
    ground.polygon(circleAt(2.02))
    sites.push({
      x,
      z,
      y,
      yaw: circle * rng(),
      height: 0.84 + 0.44 * rng(),
      width: 0.87 + 0.33 * rng(),
    })
  }
  for (let i = 0; i < 18; i++) {
    const a = ((i + 0.5) * circle) / 18 - PI / 2
    add(1221 + 54.66 * cos(a), 1082 + 54.66 * sin(a), -0.068)
  }
  for (const side of [-1, 1]) add(1221 + side * 8.65, 1013, -0.13)
  const c = cos(quay.yaw),
    s = sin(quay.yaw)
  const deck = (u: number, v: number) => add(quay.x + c * u - s * v, quay.z + s * u + c * v, quay.height)
  for (const side of [-1, 1]) {
    for (const d of [14, 32, 54, 83, 113, 145]) {
      const e = side * (7.8 + d * 0.035)
      deck(112.77 - 0.893 * d + 0.449 * e, 112 + 0.449 * d + 0.893 * e)
    }
    for (let v = -295; v < 444; v += 26) {
      if (side === 1 && Math.abs(v - 112) < 25) continue
      deck(side * (quay.w - 24), v)
    }
  }
  return sites
}

export function streetTrees(ground: Ground, palette: Palette) {
  const meshes: T.InstancedMesh[] = []
  function pool(shape: T.BufferGeometry, material: T.Material, capacity: number) {
    const m = new T.InstancedMesh(shape, material, capacity)
    m.count = 0
    m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    m.castShadow = true
    m.receiveShadow = true
    meshes.push(m)
    return m
  }
  const trees = Array.from({ length: 4 }, (_, i) => {
    const forms = model(i)
    // Conserve eye clearance across all levels without letting the trunk
    // jump in height on a transition.
    const minimumHeight = Math.max(
      ...forms.map(({ crown }) => {
        crown.computeBoundingBox()
        return 2.48 / crown.boundingBox!.min.y
      }),
    )
    return forms.map(({ bark, crown }, lod) => {
      const n = [20, 64, 192, 512][lod]
      return {
        wood: pool(bark, palette.bark, n),
        leaves: pool(crown, leafMaterial, n),
        minimumHeight,
      }
    })
  })
  // Beyond the last shadow a tree is one card with its picture.
  const material = leafMaterial.clone()
  const size: [number, number] = light ? [96, 128] : [128, 160]
  const grove = { material, views: light ? 16 : 24, size, sitters: [] as Sitter[] }
  const cards = Array.from({ length: 4 }, (_, id) => {
    const { bark, crown } = model(id)[1]
    let half = 0,
      low = 0,
      high = 0
    for (const { array } of [bark.attributes.position, crown.attributes.position])
      for (let i = 0; i < array.length; i += 3) {
        half = max(half, Math.hypot(array[i], array[i + 2]))
        low = min(low, array[i + 1])
        high = max(high, array[i + 1])
      }
    // A margin keeps the neighbours on the sheet apart.
    half *= 1.05
    high += 0.04 * (high - low)
    grove.sitters.push({ parts: [
        // The photographed bark, averaged. The leaves lose the blue of a sky they mostly do not see.
        { shape: bark, stain: [0.2, 0.14, 0.08] },
        { shape: crown, stain: [1.12, 1, 0.74] },
      ],
      half, low, high })
    const g = new T.BufferGeometry()
    g.name = 'Allee / Ansicht ' + id
    const top = (id + 1) / 8,
      foot = id / 8
    const at = (values: number[], n: number) => new T.Float32BufferAttribute(values, n)
    g.setAttribute('position', at([-half, low, 0, half, low, 0, half, high, 0, -half, high, 0], 3))
    g.setAttribute('normal', at([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3))
    g.setAttribute('uv', at([0, foot, 1, foot, 1, top, 0, top], 2))
    g.setAttribute('color', at(Array(12).fill(1), 3))
    g.setIndex([0, 1, 2, 0, 2, 3])
    return pool(g, material, 512)
  })
  const bed = treePit()
  const soil = pool(bed.soil, palette.litter, 256)
  const rings = pool(bed.ring, palette.granite, 256)
  const shoots = [0, 1, 2].map((i) => pool(groundcover(i), leafMaterial, 48))
  const sites = islands(ground)
  const palms = [0, 1, 2].map((level) => {
    const fine = level === 0
    const { palm, fronds } = dateTree(level)
    const capacity = fine ? 12 : sites.length
    return {
      trunk: pool(palm, palette.palmBark, capacity),
      crown: pool(fronds, leafMaterial, capacity),
      shrubs: pool(islandShrubs(fine), leafMaterial, capacity),
    }
  })
  const collar = pool(
    new T.CylinderGeometry(1.94, 1.87, 0.59, 48).translate(0, 0.072, 0),
    palette.granite,
    sites.length,
  )
  const mulch = pool(
    new T.CylinderGeometry(1.55, 1.55, 0.12, 48).translate(0, 0.331, 0),
    palette.litter,
    sites.length,
  )
  const bench = pool(circularSeat(), palette.timber, sites.length)
  // Stable order and level selection are functions of world position. A
  // return journey reuses the same silhouette regardless of the camera path.
  let lastX = Infinity,
    lastZ = Infinity,
    lastHeight = 0
  const yaw = new T.Matrix4(),
    scale = vec(1, 1, 1)
  function place(mesh: T.InstancedMesh) {
    if (mesh.count < mesh.instanceMatrix.count) mesh.setMatrixAt(mesh.count++, yaw)
  }
  function update(x: number, z: number, height: number) {
    if (Math.hypot(x - lastX, z - lastZ, height - lastHeight) < 1.85) return
    lastHeight = height
    lastX = x
    lastZ = z
    const treesInRange = []
    for (const { tree, box } of ground.nearby(x, z, 258)) {
      if (!tree) continue
      const u = (box[0] + box[1]) * 0.5,
        v = (box[2] + box[3]) * 0.5
      const distance = Math.hypot(x - u, z - v)
      if (distance > 258) continue
      treesInRange.push({ u, v, distance, tree })
    }
    treesInRange.sort((a, b) => a.distance - b.distance)
    for (const mesh of meshes) mesh.count = 0
    for (let i = 0; i < treesInRange.length; i++) {
      const { u, v, distance, tree } = treesInRange[i]
      const rand = seed(Math.imul(Math.round(u * 53.4), 317) ^ Math.imul(Math.round(v * 59.7), 152563))
      const id = Math.floor(rand() * trees.length)
      const phase = circle * rand()
      // Cap the cost in a heavily planted park without thinning the canopy.
      const level =
        distance < 20 + rand() * 4 && i < 9 ? 0 : distance < 54 && i < 51 ? 1 : distance < 105 ? 2 : 3
      const variant = trees[id][level]
      const y = elevation(u, v)
      const taper = min(1, max(0.06, (258 - distance) / 10))
      const width = T.MathUtils.clamp(tree.radius / 3.23, 0.69, 1.47) * taper
      const h = T.MathUtils.clamp(tree.height / 6.05, variant.minimumHeight, 2.17)
      yaw
        .makeRotationY(phase)
        .scale(scale.set(width, h, width * (0.895 + 0.21 * rand())))
        .setPosition(u, y, v)
      // From high above the crown would show its side. There the shapes stay.
      if (distance > quality.trees && height < 0.42 * distance) place(cards[id])
      else {
        place(variant.wood)
        place(variant.leaves)
      }
      if (
        distance < 99 &&
        Math.abs(elevation(u + 0.79, v) - elevation(u - 0.79, v)) < 0.15 &&
        Math.abs(elevation(u, v + 0.79) - elevation(u, v - 0.79)) < 0.15
      ) {
        yaw.makeRotationY(phase).setPosition(u, y, v)
        place(soil)
        place(rings)
        if (distance < 29) place(shoots[id % shoots.length])
      }
    }
    for (const site of sites) {
      const d = Math.hypot(site.x - x, site.z - z)
      if (d > 313) continue
      const palm = palms[d < 38 ? 0 : d < 142 ? 1 : 2]
      yaw.makeRotationY(site.yaw).setPosition(site.x, site.y, site.z)
      place(collar)
      if (d < 131) {
        place(mulch)
        place(bench)
        place(palm.shrubs)
      }
      yaw.scale(scale.set(site.width, site.height, site.width))
      place(palm.trunk)
      place(palm.crown)
    }
    for (const mesh of meshes) {
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
    }
  }
  return { meshes, update, grove }
}
