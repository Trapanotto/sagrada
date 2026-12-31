import * as T from 'three'
import type { Palette } from './atelier'
import { distantGeometry, circle, seed, vec, type Fabric, type XYZ } from './fabric'
import { Blades } from './botany'

const { sin, cos, PI } = Math
const axis = vec(0, 1, 0),
  out = vec(0, 0, 1)
type V = T.Vector3

// The two resolutions share the same axes, poses and branch sockets. In the
// distant view an entire spray is reduced to its long central scale.
function ceramic(close: boolean) {
  const mesh = new Blades()
  const colors = new Map<number, T.Color>()
  function color(hex: number) {
    if (!colors.has(hex)) colors.set(hex, new T.Color(hex))
    return colors.get(hex)!
  }
  function ringSurface(
    steps: number,
    sides: number,
    hex: number,
    point: (t: number, a: number) => V,
    light: (t: number, a: number) => number = () => 1,
  ) {
    const base = mesh.xyz.length / 3
    for (let i = 0; i <= steps; i++) {
      for (let j = 0; j < sides; j++) {
        const t = i / steps,
          a = (j / sides) * circle
        const k = mesh.vertex(point(t, a), color(hex), light(t, a))
        if (!i) continue
        const next = base + i * sides + ((j + 1) % sides)
        mesh.triangles.push(k - sides, next - sides, k, k, next - sides, next)
      }
    }
  }
  // Swollen root, sharp taper and curved keel. The broad axis of a
  // feather follows its wing so a banked bird keeps its fan silhouette.
  function scale(
    start: V,
    end: V,
    wide: V,
    w: number,
    depth: number,
    bow: V,
    hex: number,
    steps: number,
    sides: number,
    shade = 1,
  ) {
    const dir = end.clone().sub(start).normalize()
    const normal = dir.clone().cross(wide).normalize()
    const edge = normal.clone().cross(dir)
    ringSurface(
      steps,
      sides,
      hex,
      (t, a) => {
        const r = 0.009 + sin(PI * t) ** 0.71 * (1.16 - 0.41 * t)
        return start
          .clone()
          .lerp(end, t)
          .addScaledVector(bow, sin(PI * t))
          .addScaledVector(edge, w * r * cos(a))
          .addScaledVector(normal, depth * r * sin(a))
      },
      (t, a) => shade * (0.62 + 0.426 * t + 0.093 * cos(2 * a)),
    )
  }
  function oval(o: V, r: XYZ, hex: number, spin = 0) {
    ringSurface(
      close ? 9 : 5,
      close ? 13 : 6,
      hex,
      (t, a) => {
        const w = sin(t * PI)
        return vec(r[0] * w * cos(a), -r[1] * cos(PI * t), -r[2] * w * sin(a))
          .applyAxisAngle(axis, spin)
          .add(o)
      },
      (t) => 0.721 + 0.316 * t,
    )
  }
  function pipe(a: V, b: V, r: number, hex: number, n = close ? 9 : 5) {
    const d = b.clone().sub(a).normalize()
    const u = d
      .clone()
      .cross(Math.abs(d.y) > 0.9 ? out : axis)
      .normalize()
    const v = d.clone().cross(u)
    ringSurface(3, n, hex, (t, q) =>
      a
        .clone()
        .lerp(b, t)
        .addScaledVector(u, cos(q) * r * (t === 0 || t === 1 ? 0.004 : 1))
        .addScaledVector(v, sin(q) * r * (t === 0 || t === 1 ? 0.004 : 1)),
    )
  }
  const white = 0xefece1,
    grey = 0xb8c3c9,
    amber = 0xb67937
  function dove(base: V, yaw: number, lift: number, size: number, bank: number) {
    const front = vec(sin(yaw), 0, cos(yaw))
    const side = vec(cos(yaw), 0, -sin(yaw)).applyAxisAngle(front, bank)
    const up = front.clone().cross(side)
    const at = (x: number, y: number, z: number) =>
      base
        .clone()
        .addScaledVector(side, x * size)
        .addScaledVector(front, z * size)
        .addScaledVector(up, y * size)
    const body = (x: number, y: number, z: number, w: number, h: number, d: number, hex: number) =>
      oval(at(x, y, z), [w * size, h * size, d * size], hex, yaw)
    body(0, 0, 0, 0.164, 0.176, 0.333, white)
    body(0, 0.104, 0.172, 0.136, 0.197, 0.148, 0xe3e4dd)
    body(0, 0.265, 0.239, 0.106, 0.112, 0.128, white)
    scale(
      at(0, 0.254, 0.291),
      at(0, 0.217, 0.461),
      side,
      0.047 * size,
      0.042 * size,
      vec(0, 0.01, 0),
      0xcf9c6c,
      3,
      6,
    )
    for (const s of [-1, 1]) {
      if (close) body(0.095 * s, 0.284, 0.268, 0.017, 0.019, 0.017, 0x37312d)
      const rise = lift + 0.124 * s
      const elbow = at(s * (0.282 + 0.138 * cos(rise)), 0.086 + 0.258 * sin(rise), 0.021)
      const across = side
        .clone()
        .multiplyScalar(s * cos(rise))
        .addScaledVector(up, sin(rise))
      const arch = up.clone().multiplyScalar(0.091 * size)
      scale(
        at(0.041 * s, 0.036, -0.019),
        elbow,
        front,
        size * 0.246,
        size * 0.104,
        arch,
        white,
        close ? 6 : 3,
        close ? 8 : 4,
      )
      for (let j = 0; j < (close ? 12 : 5); j++) {
        const t = j / (close ? 11 : 4)
        const root = elbow.clone().lerp(at(0.09 * s, 0.039, -0.135), t * 0.619)
        const tip = elbow
          .clone()
          .addScaledVector(across, size * (0.51 - 0.582 * t * t))
          .addScaledVector(front, size * (0.146 - 0.709 * t))
          .addScaledVector(up, size * (0.059 - 0.237 * t))
        scale(
          root,
          tip,
          front.clone().addScaledVector(across, 0.396 + t),
          size * (close ? 0.056 : 0.127),
          size * 0.026,
          arch,
          j % 2 ? 0xe7e5dd : white,
          close ? 4 : 2,
          close ? 5 : 3,
        )
        if (close)
          scale(
            root,
            tip
              .clone()
              .lerp(root, 0.376)
              .addScaledVector(up, 0.046 * size),
            front,
            size * 0.067,
            size * 0.033,
            arch,
            0xd8dedc,
            3,
            4,
          )
      }
      if (close) pipe(at(0.071 * s, -0.086, 0.042), at(0.081 * s, -0.207, 0.019), 0.016 * size, amber)
    }
    for (let i = -2; i <= 2; i++) {
      scale(
        at(0, -0.029, -0.148),
        at(i * 0.094, -0.084, -0.64 + 0.029 * i * i),
        side,
        0.071 * size,
        0.023 * size,
        vec(0, 0.034, 0),
        i % 2 ? grey : white,
        close ? 4 : 2,
        close ? 5 : 3,
      )
    }
  }

  // The real cypress has a continuous brown core. Low relief green
  // branchlets climb the substrate in a herringbone pattern.
  const width = (t: number) => 2.137 - 0.781 * t - 0.903 * t * t + 0.061 * sin(17 * t)
  const polar = (a: number, y: number, r: number) => vec(r * sin(a), y, r * cos(a))
  const surface = (t: number, a: number) =>
    polar(a, 22.31 + 18.89 * t, width(t) * (1 + 0.059 * cos(13 * a + 0.91 * sin(8 * t)) + 0.047 * cos(5 * a)))
  ringSurface(
    close ? 78 : 28,
    close ? 104 : 39,
    0x78604a,
    surface,
    (t, a) => 0.796 + 0.123 * cos(13 * a) + 0.112 * cos(143 * t + a * 7),
  )
  const rand = seed(7654)
  const green = [0x337055, 0x518462, 0x52794d, 0x3e7957, 0x436c4e]
  for (let row = 0; row < 26; row++) {
    const t = row / 26,
      n = Math.ceil(9.19 * width(t))
    for (let col = 0; col < n; col++) {
      const a = ((col + 0.098 * row + 0.192 * rand()) * circle) / n
      const rad = polar(a, 0, 1)
      const right = polar(a + PI / 2, 0, 1)
      const shade = green[Math.floor(rand() * green.length)]
      const start = surface(t, a).addScaledVector(rad, -0.055)
      const end = surface(Math.min(1, t + 0.059), a + 0.088 * sin(21 * t)).addScaledVector(rad, 0.096)
      const bow = rad.clone().multiplyScalar(0.156)
      scale(start, end, right, 0.048, 0.058, bow, 0x58442d, close ? 5 : 2, close ? 5 : 3)
      const point = (v: number) =>
        start
          .clone()
          .lerp(end, v)
          .addScaledVector(bow, sin(v * PI))
      for (let j = 0; j < (close ? 9 : 5); j++) {
        const k = j / (close ? 9 : 5)
        const root = point(0.131 + k * 0.798)
        const s = j % 2 ? 1 : -1
        const tip = root
          .clone()
          .addScaledVector(right, (0.313 - 0.151 * k) * s)
          .addScaledVector(axis, 0.269 + 0.101 * sin(j * 2.134 + a))
          .addScaledVector(rad, 0.059)
        const leaf = root.clone().lerp(tip, 0.468)
        const cross = right
          .clone()
          .multiplyScalar(close ? 0.068 : 0.123)
          .addScaledVector(axis, -s * (close ? 0.049 : 0.073))
        const o = mesh.vertex(root, color(shade), 0.57)
        mesh.vertex(leaf.clone().sub(cross), color(shade), 0.898)
        mesh.vertex(leaf.clone().add(cross), color(shade), 0.883)
        mesh.vertex(tip, color(shade), 1.32)
        mesh.vertex(leaf.clone().addScaledVector(rad, 0.063), color(shade), 1.17)
        mesh.triangles.push(o, o + 1, o + 4, o + 1, o + 3, o + 4, o + 3, o + 2, o + 4, o + 2, o, o + 4)
        if (close) {
          for (const sign of [-1, 1]) {
            const barb = tip
              .clone()
              .lerp(leaf, 0.432)
              .addScaledVector(cross, 1.588 * sign)
            const i = mesh.vertex(barb, color(shade), 1.13)
            const j = mesh.vertex(
              tip.clone().lerp(leaf, 0.289).addScaledVector(rad, 0.019),
              color(shade),
              0.929,
            )
            mesh.triangles.push(sign === 1 ? o + 2 : o + 1, i, o + 4, o + 4, i, j)
          }
        }
      }
    }
  }
  // Staggered groups, from low perches to a solitary bird below the tau.
  for (const [t, a, yaw, lift, bank] of [
    [0.057, -0.726, -1.1, 0.235, -0.16],
    [0.082, 0.22, 0.234, 0.926, 0.373],
    [0.14, 0.967, -0.984, -0.298, 0.32],
    [0.207, -1.387, -0.342, 1.06, -0.37],
    [0.254, -0.216, 1.13, -0.427, 0.018],
    [0.291, 0.709, 0.761, 0.966, 0.128],
    [0.357, -0.839, -0.571, 0.484, 0.121],
    [0.392, 1.436, 0.713, -0.511, 0.737],
    [0.418, 0.148, -1.16, 0.384, 0.193],
    [0.462, -1.274, 0.554, 0.983, -0.316],
    [0.527, -0.417, -0.347, 0.308, -0.423],
    [0.552, 0.953, 0.919, 0.326, 0.285],
    [0.606, 0.32, -1.387, -0.621, 0.098],
    [0.658, -1.099, -0.219, 0.944, -0.518],
    [0.677, -0.11, 0.717, 0.268, 0.38],
    [0.696, 1.198, -0.483, -0.529, -0.264],
    [0.783, -0.572, 0.131, -0.326, 0.248],
    [0.792, 0.677, -0.422, -0.478, 0.031],
    [0.861, 0.081, -1.348, -0.378, 0.171],
    [0.959, -0.544, -0.997, 0.946, -0.577],
  ]) {
    const socket = surface(t, a)
    const perch = socket.clone().add(polar(a, 0.191, 0.423))
    scale(
      socket.clone().addScaledVector(axis, -0.423),
      perch,
      polar(a + PI / 2, 0, 1),
      0.279,
      0.244,
      polar(a, -0.119, 0.074),
      0x967f66,
      close ? 6 : 3,
      close ? 8 : 4,
    )
    dove(perch.addScaledVector(axis, 0.104), yaw, lift, 0.827 + 0.186 * rand(), bank)
  }

  const red = 0xac2b36,
    gold = 0xd7a352
  // Square-cut glazed tau with recessed ends, crossed bands and an open dove.
  function beam(a: V, b: V, r: number, hue: number) {
    const dir = b.clone().sub(a).normalize(),
      right = dir.clone().cross(out)
    const count = close ? 12 : 2
    ringSurface(
      count + 2,
      close ? 24 : 4,
      hue,
      (t, angle) => {
        const i = Math.round(t * (count + 2))
        const v = Math.max(0, Math.min(1, (i - 1) / count))
        const inset = i === 0 || i === count + 2
        const x = cos(angle + PI / 4),
          z = sin(angle + PI / 4)
        const width = inset ? 0.002 : r / Math.max(Math.abs(x), Math.abs(z))
        return a
          .clone()
          .lerp(b, v)
          .addScaledVector(right, x * width)
          .addScaledVector(out, z * width)
          .addScaledVector(dir, inset ? (i ? -0.62 : 0.62) * r : 0)
      },
      (t, angle) => 0.843 + 0.152 * sin(234 * t + 51 * angle) + 0.121 * cos(913 * t - 4 * angle),
    )
  }
  beam(vec(0, 40.76, 0), vec(0, 43.493, 0), 0.389, red)
  beam(vec(-1.574, 43.552, 0.002), vec(1.574, 43.552, 0.002), 0.428, red)
  for (const s of [-1, 1])
    beam(vec(-0.918 * s, 42.212, 0.53 + 0.021 * s), vec(0.936 * s, 44.121, 0.53 + 0.021 * s), 0.164, 0x947054)
  dove(vec(0, 44.294, 0.046), -0.212, 1.127, 1.973, 0.023)
  // Support under the tree, with the crowned egg set on the front.
  ringSurface(8, close ? 44 : 16, 0x9d8056, (t, a) =>
    polar(a, 17.45 + 2.361 * t, 0.833 + 0.082 * cos(a * 8)).addScaledVector(out, -2.49 * (1 - t) ** 2),
  )
  ringSurface(12, close ? 64 : 20, 0x9c805e, (t, a) =>
    polar(a, 19.457 + t * 2.951, (0.666 + 1.62 * t) * (1 + 0.076 * cos(a * 12))),
  )
  oval(vec(0, 20.86, 1.417), [0.587, 0.884, 0.513], 0xe7dabe)
  for (let i = 0; i < 12; i++) {
    const a = (circle * i) / 12
    const base = polar(a, 21.307, 0.567).addScaledVector(out, 1.417)
    const top = polar(a, 21.846, 0.699).addScaledVector(out, 1.417)
    pipe(base, polar(a + circle / 12, 21.307, 0.567).addScaledVector(out, 1.417), 0.071, gold)
    scale(base, top, polar(a + PI / 2, 0, 1), 0.111, 0.061, polar(a, 0, 0.021), gold, 4, 5)
    if (close) oval(top, [0.055, 0.075, 0.055], red)
  }

  const g = new T.BufferGeometry()
  g.name = 'Lebensbaum / Zypresse und Tauben'
  g.setAttribute('position', new T.Float32BufferAttribute(mesh.xyz, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(mesh.tint, 3))
  g.setIndex(mesh.triangles)
  g.computeVertexNormals()
  return g
}

export function cypress(f: Fabric, m: Palette, p: (x: number, y: number, d: number) => XYZ) {
  const near = ceramic(true)
  near.userData.detail = 25
  distantGeometry.set(near, ceramic(false))
  f.add(m.ceramic, near, p(0, 0, 3.5), [0.95, 0.76, 0.95], PI / 2)
}
