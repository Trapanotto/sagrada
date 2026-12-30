import { buildNow } from './build'
import { collar, vaultDetail, sanctuary } from './ornament'
import { offerings, pew } from './votive'
import { sanctum } from './sanctum'
import { levels, galleryCentre, galleryWidth } from './levels'
import * as T from 'three'
import { Fabric, vec, sweep, circle, closedStone, type XYZ } from './fabric'
import type { Palette } from './atelier'
import { piece } from './pieces'
import { infill } from './infill'

const ring = new T.TorusGeometry(1, 0.064, 8, 48)
const plane = new T.PlaneGeometry()
const moulding = new T.TorusGeometry(1, 0.021, 8, 64)
const petal = new T.TorusGeometry(1, 0.044, 6, 36)
const walls = new Map<string, T.BufferGeometry[]>()
const horizontal = new T.Quaternion().setFromAxisAngle(vec(1, 0, 0), Math.PI / 2)
export function lancet(
  f: Fabric,
  m: Palette,
  x: number,
  y: number,
  z: number,
  a: number,
  w: number,
  h: number,
) {
  const p = (s: number, t: number, d = 0): XYZ => [
    x + s * Math.cos(a) + d * Math.sin(a),
    y + t,
    z - s * Math.sin(a) + d * Math.cos(a),
  ]
  f.box(m.blocks, p(0, h * 0.063), [w, h * 0.126, 0.8], a, y === 0)
  if (y === 0) {
    // Plinth and moulded sill give the plain wall below the glass an end.
    f.box(m.ivory, p(0, 0.17), [w, 0.34, 1.02], a)
    f.box(m.ivory, p(0, 0.4), [w, 0.12, 0.92], a)
    f.box(m.ivory, p(0, h * 0.126 - 0.05), [w, 0.16, 1.08], a)
    f.box(m.ivory, p(0, h * 0.126 - 0.22), [w, 0.12, 0.94], a)
    // A stone bench runs along the foot of the aisle walls.
    if (Math.abs(x) > 20 && z > -46 && a) {
      const inward = -Math.sign(p(0, 0, 1)[0] - x) * Math.sign(x)
      f.box(m.ivory, p(0, 0.43, 0.68 * inward), [w, 0.09, 0.6], a)
      f.box(m.blocks, p(0, 0.2, 0.62 * inward), [w, 0.4, 0.44], a, true)
    }
  }
  f.box(m.ivory, p(0, h * 0.955), [w, h * 0.09, 0.8], a)
  f.add(x > 0 ? m.east : m.west, plane, p(0, h * 0.522), [w, h * 0.8, 1], a)
  if (w < 9) {
    const key = w + '/' + h
    const pair = walls.get(key) ?? infill(w, h)
    walls.set(key, pair)
    // Local depth runs outwards on the east side and inwards on the west.
    const facing =
      Math.sign(p(0, 0, 1)[0] - x) * Math.sign(x) || Math.sign(p(0, 0, 1)[2] - z) * (z > -60 ? 1 : -1)
    f.add(m.dressed, pair[facing > 0 ? 0 : 1], [x, y, z], [1, 1, 1], a)
    f.add(m.ivory, pair[facing > 0 ? 1 : 0], [x, y, z], [1, 1, 1], a)
  }
  // The four transoms pass right through the opening. Only the glazing
  // bars and tracery have separate interior and exterior faces.
  for (const t of [0.12, 0.42, 0.68, 0.91]) f.box(m.ivory, p(0, h * t), [w, 0.18, 0.62], a)
  for (const s of [-1, 1]) {
    const jamb = Math.min(0.65, w * 0.08)
    f.box(m.ivory, p(s * (w - jamb) * 0.5, h * 0.5), [jamb, h, 1.6], a)
    for (let j = 0; j < 12; j++) {
      const y = h * (0.148 + j * 0.044)
      f.box(m.iron, p(0, y, 0.064 * s), [w, 0.038, 0.045], a)
      for (let k = -2; k <= 2; k++) f.jewel(m.gold, p(k * w * 0.17, y, 0.315 * s), [0.053, 0.064, 0.053])
    }
    for (let i = -2; i <= 2; i++) {
      const u = i * w * 0.17
      f.line(m.ivory, p(u, h * 0.12, 0.21 * s), p(u, h * 0.56, 0.21 * s), 0.112)
      for (const k of [-1, 1])
        f.arch(
          m.ivory,
          p(u, h * 0.56, 0.21 * s),
          p(u + k * w * 0.085, h * 0.68, 0.21 * s),
          p(u, h * 0.66, 0.21 * s),
          0.104,
          5,
        )
    }
    // Inset rose tracery is visible in silhouette from the floor and in relief from the gallery.
    const axis = vec(0, 0, 1),
      turn = new T.Quaternion().setFromAxisAngle(vec(0, 1, 0), a)
    const R = Math.min(w * 0.389, h * 0.114)
    for (const r of [0.22, 0.29, 0.78, 0.82, 1.03]) {
      f.add(m.bone, moulding, p(0, h * 0.795, s * 0.24), [R * r, R * r, 2.7], a)
    }
    for (let k = 0; k < 12; k++) {
      const angle = (k * circle) / 12
      const center = p(0.53 * R * Math.cos(angle), h * 0.795 + 0.53 * R * Math.sin(angle), s * 0.256)
      f.add(
        m.ivory,
        petal,
        center,
        [R * 0.247, R * 0.109, 1.24],
        turn.clone().multiply(new T.Quaternion().setFromAxisAngle(axis, angle)),
      )
    }
    for (const r of [1, 0.87])
      f.add(m.ivory, ring, p(0, h * 0.795, s * 0.22), [w * 0.389 * r, h * 0.114 * r, 1], a)
    for (let i = 0; i < 12; i++) {
      const t = (i * circle) / 12
      f.add(
        m.ivory,
        ring,
        p(R * 0.898 * Math.cos(t), h * 0.795 + R * 0.898 * Math.sin(t), s * 0.215),
        [R * 0.091, R * 0.091, 0.84],
        a,
      )
    }
  }
}
export function church(f: Fabric, m: Palette) {
  buildNow(buildChurch(f, m))
}

/** Preserve the construction order while allowing input between parts of the nave. */
export function* buildChurch(f: Fabric, m: Palette) {
  levels(f, m)
  yield
  offerings(f, m)
  const footing = new T.LatheGeometry(
    [
      [1.29, 0],
      [1.29, 0.16],
      [1.215, 0.21],
      [1.215, 0.28],
      [1.17, 0.32],
      [1.17, 0.47],
      [1.13, 0.56],
      [1.12, 0.63],
      [1.079, 0.72],
      [1.078, 0.79],
      [1.01, 0.83],
      [0.954, 0.833],
    ].map(([x, y]) => new T.Vector2(x, y)),
    64,
  )
  // Gaudí's double twist: two equal stars turn against each other on the way
  // up and only their common core is stone. Every crossing doubles the number
  // of edges and makes them shallower, until the shaft is almost round.
  const shaft = (points: number) => {
    const star = (a: number) => 0.95 + 0.105 * Math.cos(points * a)
    return sweep(
      new T.LineCurve3(vec(0, 0, 0), vec(0, 19, 0)),
      76,
      points * 16,
      (v, a) => {
        const turn = (Math.PI / points) * v * 1.5
        return (
          (1.04 - 0.3 * v + 0.079 * Math.exp(-v * 60) + 0.21 * Math.pow(v, 14)) *
          Math.min(star(a + turn), star(a - turn))
        )
      },
      undefined,
      8,
    )
  }
  const shafts = { 6: shaft(6), 8: shaft(8), 10: shaft(10), 12: shaft(12) }
  const branch = (dx: number, dz: number, h: number) =>
    sweep(
      new T.QuadraticBezierCurve3(vec(0, 0, 0), vec(dx * 0.88, h * 0.34, dz * 0.88), vec(dx, h, dz)),
      18,
      20,
      (v, a) => (0.57 - 0.38 * v + 0.19 * Math.pow(v, 9)) * (1 + 0.055 * Math.sin(a * 5 + v * 3)),
    )
  yield
  const arms = [branch(3.75, 3.75, 24), branch(3.75, 3.75, 13), branch(3.75, 3.75, 39)]
  const twig = branch(1.86, 1.86, 9)
  for (const x of [-15, -7.5, 7.5, 15])
    for (let j = 1; j <= 10; j++) {
      if (j === 8) continue
      const z = -7.5 * j,
        main = Math.abs(x) < 10,
        cross = main && Math.abs(z + 60) === 7.5
      const h = main ? 18 : 19.1,
        r = cross ? 1.21 : main ? 0.93 : 0.72
      // Porphyry carries the crossing, basalt the evangelists' towers behind
      // it, granite the nave and the apse, sandstone the aisles and the choir.
      const depth = Math.abs(z + 60)
      const second = (main && depth === 15) || (!main && depth === 7.5)
      const points = cross ? 12 : second ? 10 : main ? 8 : 6
      const mat = cross ? m.shaftPorphyry : second ? m.shaftBasalt : main ? m.shaftGranite : m.shaftSandstone
      collar(f, m, x, h, z, r)
      f.add(m.ivory, footing, [x, 0, z], [r * 1.09, 1, r * 1.09])
      f.add(mat, shafts[points], [x, 0, z], [r, h / 19, r])
      f.solid(x, z, r * 2.32, r * 2.32)
      for (const [y, d] of [
        [h - 1.5, 0.93],
        [h - 0.98, 1.04],
        [h + 0.8, 1.08],
      ]) {
        f.line(m.ivory, [x, y - 0.12, z], [x, y + 0.11, z], r * d)
      }
      f.jewel(m.ivory, [x, h, z], [1.28 * r, 1.85 * r, 1.28 * r])
      for (let k = 0; k < 4; k++) {
        const a = (k * circle) / 4,
          s = Math.cos(a) + Math.sin(a),
          t = Math.cos(a) - Math.sin(a)
        const X = x + s * 3.75,
          Z = z + t * 3.75
        const top = Math.abs(X) > 7.5 ? 30 : Math.abs(Z + 60) < 7.5 ? 60 : 45
        const arm = top === 30 ? 1 : top === 60 ? 2 : 0
        f.add(m.bone, arms[arm], [x, h - 0.72, z], [1, (top - h - 2.6) / [24, 13, 39][arm], 1], a)
        const v = 1 - 9.1 / (top - h - 2.6)
        const offset = 3.75 * (1.76 * v - 0.76 * v * v)
        for (const turn of [-1, 1])
          f.add(
            m.bone,
            twig,
            [x + s * offset, top - 12.42, z + t * offset],
            [0.87, 1.17, 0.87],
            a + turn * 0.84,
          )
        const ornament: XYZ = [x + Math.sin(a) * r * 1.24, h, z + Math.cos(a) * r * 1.24]
        f.add(m.gold, ring, ornament, [0.64 * r, 0.91 * r, 1.7], a)
        f.add(m.lamp, sphere, ornament, [0.49 * r, 0.74 * r, 0.098], a)
        for (let i = 0; i < 12; i++) {
          const t = (i * circle) / 12
          f.jewel(
            m.gold,
            [
              ornament[0] + Math.cos(a) * 0.51 * r * Math.cos(t) + Math.sin(a) * 0.07,
              h + 0.77 * r * Math.sin(t),
              ornament[2] - Math.sin(a) * 0.51 * r * Math.cos(t) + Math.cos(a) * 0.07,
            ],
            [0.068, 0.092, 0.068],
          )
        }
      }
    }
  yield
  // A concave square-to-round shell, split into sixteen scalloped petals.
  const fan = sweep(new T.LineCurve3(vec(0, 0, 0), vec(0, 4.1, 0)), 24, 96, (v, a) => {
    const edge = 3.77 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)))
    return 0.72 + (edge - 0.72) * Math.pow(1 - v, 1.84) + 0.22 * Math.sin(v * Math.PI) * Math.cos(a * 16)
  })
  for (let i = -4; i < 4; i++) {
    for (let j = 0; j < 10; j++) {
      const x = 7.5 * (i + 0.5),
        z = -7.5 * (j + 0.5)
      if (Math.abs(x) > 22.5 && Math.abs(z + 60) > 15) continue
      // The two central tower bays have open shafts through the vault.
      if (Math.abs(x) > 22.5 && Math.abs(z + 60) < 7.5) continue
      const h = Math.abs(x) > 7.5 ? 30 : Math.abs(z + 60) < 7.5 ? 60 : 45
      vaultDetail(f, m, x, h, z)
      f.add(m.vault, fan, [x, h - 4.1, z])
      f.add(m.gold, ring, [x, h - 0.69, z], [0.91, 0.91, 1.7], horizontal)
      f.jewel(m.lamp, [x, h - 0.2, z], [0.74, 0.34, 0.74])
      for (let k = 0; k < 16; k++) {
        const a = (circle * k) / 16
        f.jewel(m.gold, [x + Math.sin(a) * 1.12, h - 1.37, z + Math.cos(a) * 1.12], [0.103, 0.17, 0.103])
      }
    }
    yield
  }
  for (const s of [-1, 1]) {
    for (let j = 0; j < 10; j++) {
      const z = -7.5 * (j + 0.5)
      if (j < 6) lancet(f, m, 22.5 * s, 0, z, Math.PI / 2, 7.5, 30)
      if (j === 6 || j === 9) lancet(f, m, 26.25 * s, 0, j === 6 ? -45 : -75, 0, 7.5, 30)
      lancet(f, m, 7.5 * s, 26, z, Math.PI / 2, 7.5, 16)
    }
    f.box(m.ivory, [s * 7.5, 49, -60], [0.59, 16, 15])
    f.box(m.ivory, [0, 49, -60 + 7.5 * s], [15, 16, 0.59])
    f.box(m.ivory, [15 * s, 30.5, -37.5], [15, 0.83, 75])
    // Stone flags cover the terraces, with a gutter along the clerestory.
    f.box(m.pavers, [15.3 * s, 30.94, -37.5], [14.1, 0.06, 74.8])
    f.box(m.blocks, [18.75 * s, 13.5, -75], [7.5, 27, 1], 0, true)
    lancet(f, m, s * 18.75, 0, 0, 0, 7.5, 30)
    if (s < 0) f.box(m.ivory, [s * galleryCentre, 15, -22.5], [galleryWidth, 0.66, 45])
    for (let i = 0; i < 60; i++)
      f.add(m.ivory, ring, [s * 15.5, 15.81, -0.75 * (i + 0.5)], [0.37, 0.57, 1.52], Math.PI / 2)
    f.line(m.timber, [s * 15.5, 16.52, 0], [s * 15.5, 16.52, -45], 0.096)
    for (let j = 0; j < 30; j++) {
      const z = -0.375 - j * 1.5
      f.line(m.gold, [s * 15.5, 16.29, z], [s * 15.5, 16.48, z], 0.042)
      f.jewel(m.gold, [s * 15.5, 16.43, z], [0.084, 0.036, 0.084])
    }
    for (let i = 0; i < 6; i++) {
      const z = -7.5 * i
      f.arch(m.ivory, [s * 15.44, 7, z], [s * 15.44, 7, z - 7.5], [s * 15.44, 22, z - 3.75], 0.28, 18)
    }
  }
  yield
  // A moulded beam closes the edge of the vault in front of the tower shafts.
  for (const s of [-1, 1]) {
    f.box(m.vault, [22.35 * s, 26.05, -60], [0.62, 0.72, 15])
    f.box(m.bone, [22.35 * s, 25.62, -60], [0.86, 0.2, 15])
    f.line(m.gold, [21.98 * s, 25.78, -52.5], [21.98 * s, 25.78, -67.5], 0.045)
  }
  // Diagonal squinches enclose the four tower feet at the transition to the upper vault.
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const a = Math.atan2(sx, sz)
      const face = (u: number, y: number, d: number): XYZ => [
        sx * 4.83 + u * Math.cos(a) + d * Math.sin(a),
        y,
        -60 + sz * 4.83 - u * Math.sin(a) + d * Math.cos(a),
      ]
      f.box(m.ivory, face(0, 49, 0), [7.76, 16, 0.54], a)
      f.box(m.ivory, face(0, 41.04, 1.77), [7.5, 0.35, 3.97], a)
      for (const y of [41.1, 41.42, 54.86, 55.3]) {
        f.box(m.bone, face(0, y, -0.29), [7.38, 0.24, 0.37], a)
        f.line(m.gold, face(-3.6, y, -0.48), face(3.6, y, -0.48), 0.043)
      }
      for (let k = -3; k <= 3; k++) {
        const u = k * 1.01
        f.arch(m.bone, face(u, 41.5, -0.34), face(u * 0.22, 55, -0.32), face(u, 51, -0.88), 0.141, 12)
        f.jewel(m.gold, face(u, 41.93, -0.52), [0.12, 0.3, 0.12])
      }
    }
  f.box(m.ivory, [0, 45.5, -26.25], [15, 0.8, 52.5])
  f.box(m.ivory, [0, 45.5, -71.25], [15, 0.8, 7.5])
  f.box(m.pavers, [0, 45.92, -26.25], [14.8, 0.05, 52.2])
  f.box(m.ivory, [0, 60.5, -60], [15, 0.8, 15])
  // Carry the organ loft past the bases of the Glory towers. Splay its
  // underside to keep the complete lower rose visible from the crossing.
  lancet(f, m, 0, 27, -8.61, 0, 15, 16)
  f.box(m.bone, [0, 26.92, -4.28], [15, 0.52, 8.84])
  for (let j = -6; j <= 6; j++) {
    const x = j * 1.084
    f.arch(m.ivory, [x, 25.84, -1.3], [x, 26.6, -8.78], [x, 25.76, -6.8], 0.187, 22)
    for (const d of [-0.47, 0.47]) {
      f.arch(m.bone, [x, 26.49, -8.78], [x + d, 29.1, -8.67], [x, 28.79, -9.03], 0.068, 14)
    }
    for (let i = 0; i < 3; i++) {
      const h = 27.69 + 0.16 * i
      f.line(m.brass, [x - 0.36 + i * 0.36, 26.87, -8.84], [x - 0.36 + i * 0.36, h, -8.84], 0.073)
      f.jewel(m.gold, [x - 0.36 + i * 0.36, h, -8.84], [0.095, 0.147, 0.096])
    }
    f.add(m.gold, petal, [x, 27.53, -8.825], [0.49, 0.54, 1.55])
  }
  for (const h of [26.67, 26.97, 28.48]) f.line(m.bone, [-7.49, h, -8.78], [7.49, h, -8.78], 0.114)
  f.line(m.gold, [-7.49, 28.62, -8.78], [7.49, 28.62, -8.78], 0.054)
  for (let k = -3; k <= 3; k++) {
    const a = (k * Math.PI) / 7,
      x = 14.63 * Math.sin(a),
      z = -75 - 14.63 * Math.cos(a)
    f.atStage(1925, () => lancet(f, m, x, 0, z, -a, 6.74, 28))
    lancet(f, m, x, 28, z, -a, 6.74, 28)
    // The columns of the choir stand between the bays and leave every window free.
    if (k === 3) break
    const between = a + Math.PI / 14,
      out = Math.abs(k + 0.5) > 2 ? 12.7 : 11,
      X = out * Math.sin(between),
      Z = -75 - out * Math.cos(between)
    f.add(m.shaftGranite, shafts[8], [X, 0, Z], [0.54, 2.95, 0.54])
    f.solid(X, Z, 1.2, 1.2)
    f.line(m.ivory, [X, 54, Z], [0, 74, -77], 0.35)
  }
  const cupola = sweep(
    new T.LineCurve3(vec(0, 0, 0), vec(0, 19, 0)),
    32,
    96,
    (v, a) => 14.9 * Math.sqrt(1 - v * 0.997) * (1 + 0.022 * Math.cos(24 * a)),
  )
  f.add(m.bone, cupola, [0, 55.4, -75], [0.86, 0.82, 0.86])
  // Match the seven apse bays. A rectangular slab here used to extend
  // through the rear wall and reflect the nave into the public garden.
  const apse = new T.Shape()
  const outer = 14.69 / Math.cos(Math.PI / 14)
  apse.moveTo(-outer, 0)
  for (let i = 1; i <= 7; i++)
    apse.lineTo(-outer * Math.cos((i * Math.PI) / 7), outer * Math.sin((i * Math.PI) / 7))
  apse.closePath()
  const stoneFloor = closedStone(apse, 0.24)
  stoneFloor.rotateX(-Math.PI / 2)
  f.add(m.paving, stoneFloor, [0, -0.24, -75])
  f.box(m.paving, [0, -0.12, -37.5], [45, 0.24, 75])
  for (const sign of [-1, 1]) f.box(m.paving, [26.25 * sign, -0.12, -60], [7.5, 0.24, 30])

  for (const s of [-1, 1]) {
    for (const w of [2.36, 2.51, 2.55, 13.2]) f.box(m.gold, [s * w, 0.004, -26], [0.047, 0.004, 52])
    for (const x of [5.1, 10.55])
      for (let row = 0; row < 22; row++) {
        const z = -8 - row * 1.6
        pew(f, m, s * x, z)
      }
  }
  yield
  altar(f, m)
  yield
  sanctuary(f, m)
}
const sphere = new T.SphereGeometry(1, 20, 12)
function altar(f: Fabric, m: Palette) {
  sanctum(f, m)
  f.box(m.timber, [0, 4.95, -72], [0.15, 3.5, 0.12])
  f.box(m.timber, [0, 6.02, -72], [2.5, 0.15, 0.12])
}
/** Comes from the workshop, so it waits for the other sculptures. */
export function crucifix(f: Fabric, m: Palette) {
  f.add(m.corpus, piece<T.BufferGeometry>('corpus/'), [0, 0, 0])
}
