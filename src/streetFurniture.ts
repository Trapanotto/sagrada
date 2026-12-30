import { buildNow } from './build'
import * as T from 'three'
import type { Ground, Obstacle, Point } from './ground'
import type { XYZ } from './fabric'
import { Kit, brass, iron } from './shopKit'
import { fronts } from './streetDetail'
import { onLand, elevation } from './land'

const { cos, sin, PI, hypot } = Math
const steel = 0xa2a299,
  rubber = 0x25231f

class Frame extends Kit {
  constructor() {
    super(true)
  }

  tube(a: XYZ, b: XYZ, r: number, paint: number, sides = 6) {
    const d = new T.Vector3().fromArray(b).sub(new T.Vector3().fromArray(a)).normalize()
    const u = (Math.abs(d.y) < 0.9 ? new T.Vector3(0, 1, 0) : new T.Vector3(1, 0, 0)).cross(d).normalize()
    const v = d.clone().cross(u)
    const point = (p: XYZ, i: number): XYZ => {
      const t = (2 * PI * i) / sides
      return new T.Vector3()
        .fromArray(p)
        .addScaledVector(u, r * cos(t))
        .addScaledVector(v, r * sin(t))
        .toArray()
    }
    for (let j = 0; j < sides; j++)
      this.quad(point(a, j), point(a, j + 1), point(b, j + 1), point(b, j), paint, 1)
  }
  disc(x: number, y: number, z: number, r: number, paint: number, sides = 20) {
    const pt = (i: number, k: number): XYZ => [
      x + cos((PI * 2 * i) / sides) * k,
      y,
      z + sin((PI * 2 * i) / sides) * k,
    ]
    for (let j = 0; j < sides; j++)
      this.quad(pt(j + 1, r), pt(j, r), pt(j, 0.001), pt(j + 1, 0.001), paint, 1)
  }
}

function cycle() {
  const g = new Frame()
  const paint = 0xa23d2a
  // Torus sections share the wheel centre with hub, spoke flanges and tyre.
  for (const x of [-0.53, 0.53]) {
    const rim = (t: number, r: number, z = 0): XYZ => [x + cos(t) * r, 0.35 + sin(t) * r, z]
    for (let i = 0; i < 32; i++) {
      const a = (i * PI) / 16,
        b = a + PI / 16
      g.tube(rim(a, 0.33), rim(b, 0.33), 0.021, rubber)
      g.tube(rim(a, 0.307), rim(b, 0.307), 0.009, steel, 4)
      if (i % 2 === 0) g.tube(rim(a, 0.3), [x, 0.35, i % 4 ? 0.03 : -0.03], 0.0023, steel, 3)
    }
    g.tube([x, 0.35, -0.051], [x, 0.35, 0.051], 0.028, iron)
    for (const side of [-1, 1]) {
      g.tube([x, 0.35, 0.046 * side], x > 0 ? [0.387, 0.776, 0.015 * side] : [-0.222, 0.856, 0], 0.014, paint)
      if (x < 0) g.tube([x, 0.35, 0.046 * side], [-0.07, 0.31, 0.024 * side], 0.013, paint)
    }
    g.tube([x * 0.71, -0.03, 0.21], [x * 0.71, 0.731, 0.21], 0.028, steel)
  }
  g.tube([-0.377, 0.73, 0.21], [0.377, 0.73, 0.21], 0.029, steel)
  g.tube([-0.07, 0.31, 0], [-0.23, 0.866, 0], 0.022, paint)
  g.tube([-0.07, 0.31, 0], [0.388, 0.749, 0], 0.028, paint)
  g.tube([-0.204, 0.795, 0], [0.36, 0.859, 0], 0.02, paint)
  g.tube([0.387, 0.768, 0], [0.313, 0.991, 0], 0.023, iron)
  g.tube([0.313, 0.985, 0], [0.394, 1.022, 0], 0.018, steel)
  g.tube([0.39, 1.023, -0.275], [0.39, 1.023, 0.275], 0.012, steel)
  for (const side of [-1, 1]) {
    g.tube([0.39, 1.023, side * 0.16], [0.39, 1.023, side * 0.28], 0.021, rubber)
    g.tube([-0.07, 0.31, side * 0.06], [-0.07 + side * 0.16, 0.31, side * 0.06], 0.014, iron)
    g.box(rubber, -0.07 + side * 0.16, 0.31, side * 0.123, 0.09, 0.031, 0.115, 1)
  }
  g.tube([-0.22, 0.853, 0], [-0.25, 0.98, 0], 0.014, steel)
  g.box(0x4c2e1e, -0.226, 0.97, 0, 0.215, 0.055, 0.121, 2)
  g.box(0xdb3021, -0.34, 0.95, 0, 0.02, 0.046, 0.062, 1)
  return g.geometry('Bicicleta')
}

function cafe(paint: number) {
  const g = new Frame()
  g.profile(iron, 0, 0, 0, 0.194, 0.093, 0.057, 1, 16)
  g.profile(iron, 0, 0.043, 0, 0.042, 0.033, 0.668, 1, 12)
  g.profile(brass, 0, 0.697, 0, 0.35, 0.35, 0.045, 6, 24)
  g.disc(0, 0.743, 0, 0.351, 0xe8dcc5, 24)
  // Two bentwood chairs with independent slats, foot rails and seat backs.
  for (const s of [-1, 1]) {
    const cx = 0.65 * s,
      z = 0.065 * s
    for (const t of [-1, 1]) {
      g.tube([cx - s * 0.236, 0, z + 0.21 * t], [cx - s * 0.181, 0.455, z + 0.172 * t], 0.016, iron)
      g.tube([cx + s * 0.149, 0, z + 0.198 * t], [cx + s * 0.248, 0.878, z + 0.19 * t], 0.019, iron)
      g.tube([cx - s * 0.2, 0.188, z + 0.19 * t], [cx + s * 0.17, 0.188, z + 0.19 * t], 0.014, iron)
    }
    for (let i = -2; i <= 2; i++) g.box(paint, cx + i * 0.083, 0.46, z, 0.076, 0.029, 0.434, 2)
    for (let i = 0; i < 3; i++)
      g.box(paint, cx + (0.211 + i * 0.014) * s, 0.69 + i * 0.077, z, 0.042, 0.061, 0.432, 2)
    const x = s * 0.193
    g.profile(0xfaf3dd, x, 0.744, 0, 0.082, 0.082, 0.009, 1, 16)
    g.disc(x, 0.754, 0, 0.082, 0xfaf3dd, 16)
    g.profile(0xf5f3ed, x, 0.754, 0, 0.038, 0.051, 0.072, 1, 16)
    g.disc(x, 0.821, 0, 0.049, 0x4c2516, 16)
    g.profile(0xebe4d1, x + 0.049, 0.77, 0, 0.021, 0.024, 0.043, 1)
  }
  g.profile(0xae6641, 0, 0.744, -0.12, 0.043, 0.069, 0.112)
  for (let i = 0; i < 15; i++)
    g.frond(
      0,
      0.848,
      -0.12,
      i % 2 ? 0x475831 : 0x69804b,
      i * 2.4,
      0.056 + 0.009 * (i % 5),
      0.034 + 0.014 * (i % 7),
    )
  return g.geometry('Terrassa')
}

function lantern() {
  const g = new Frame()
  g.profile(iron, 0, -0.06, 0, 0.173, 0.129, 0.232, 1, 14)
  g.profile(iron, 0, 0.17, 0, 0.126, 0.102, 0.712, 1, 12)
  g.profile(iron, 0, 0.87, 0, 0.098, 0.064, 4.59, 1, 12)
  for (const y of [0.184, 0.868, 4.24, 5.28])
    g.profile(0x6e685b, 0, y, 0, y < 1 ? 0.134 : 0.084, y < 1 ? 0.134 : 0.084, 0.046, 1, 12)
  g.tube([0, 4.22, 0], [0, 5.26, 1.2], 0.032, iron)
  g.tube([0, 5.26, 0], [0, 5.26, 1.55], 0.054, iron)
  g.box(iron, 0, 5.264, 1.706, 0.432, 0.158, 0.936, 1)
  g.box(0xe8e2cc, 0, 5.167, 1.72, 0.354, 0.05, 0.808, 7)
  for (let i = 0; i < 7; i++) g.box(0x67645f, 0, 5.353, 1.4 + i * 0.1, 0.392, 0.027, 0.029, 1)
  return g.geometry('Fanals')
}

export function streetFurniture(ground: Ground) {
  return buildNow(buildStreetFurniture(ground))
}

export function* buildStreetFurniture(ground: Ground) {
  const material = new T.MeshStandardMaterial({ name: 'shops', vertexColors: true })
  const meshes = [lantern(), cycle(), cafe(0x557360), cafe(0x934333)].map((g, i) => {
    const mesh = new T.InstancedMesh(g, material, i === 0 ? 140 : 56)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.count = 0
    mesh.castShadow = true
    return mesh
  })
  // Register each small footprint before navigation. Reuse the ground index
  // to stream instances so that a distant teleport resolves the same objects.
  const all: number[] = []
  const records = new WeakMap<Obstacle, { tx: number; tz: number; id: number }>()
  let scanned = 0
  for (const { outline, facade } of ground.buildings) {
    if (++scanned % 256 === 0) yield
    if (!outline || !facade || facade.style === 0 || facade.style === 3) continue
    for (const { a, u, n, len, width } of fronts(outline, facade.style, 43)) {
      const seed = Math.abs(Math.round(17 * a[0] + 31 * a[1]))
      const tx = n[1],
        tz = -n[0]
      for (let i = 0; i < 3; i++) {
        const id = i === 1 ? 1 + (seed % 3) : 0
        if (id === 1 && seed % 2) continue
        const depth = width - (id === 0 ? 0.47 : 0.85)
        const rx = id === 0 ? 0.155 : 0.94,
          rz = id === 0 ? 0.155 : id === 1 ? 0.293 : 0.38
        for (const delta of [0, -2.15, 2.15]) {
          const t = ((i + 1) * len) / 4 + delta
          const x = a[0] + t * u[0] + n[0] * depth,
            z = a[1] + t * u[1] + n[1] * depth
          if (!onLand(x, z, 2) || Math.abs(elevation(x, z)) > 0.01) continue
          const at = (j: number, k: number): Point => [
            x + j * rx * tx + k * rz * n[0],
            z + j * rx * tz + k * rz * n[1],
          ]
          const corners = [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)]
          if (!ground.clear(x, z, 0.91) || corners.some((p) => !ground.clear(...p, 0.48))) continue
          records.set(ground.polygon(corners), { tx, tz, id })
          if (id === 0) all.push(x + 1.72 * n[0], 5.15, z + 1.72 * n[1])
          break
        }
      }
    }
  }
  const mat = new T.Matrix4()
  let px = Infinity,
    pz = Infinity
  function update(x: number, z: number) {
    if (hypot(x - px, z - pz) < 7) return
    px = x
    pz = z
    for (const m of meshes) m.count = 0
    for (const o of ground.nearby(x, z, 150)) {
      const record = records.get(o)
      if (!record) continue
      const { tx, tz, id } = record
      const [l, r, t, b] = o.box,
        cx = (l + r) / 2,
        cz = (t + b) / 2
      const m = meshes[id]
      if (m.count >= m.instanceMatrix.count || hypot(cx - x, cz - z) > (id === 0 ? 150 : 82)) continue
      m.setMatrixAt(m.count++, mat.set(tx, 0, -tz, cx, 0, 1, 0, 0.036, tz, 0, tx, cz, 0, 0, 0, 1))
    }
    for (const mesh of meshes) {
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
    }
  }
  /** Lamp heads of the lanterns that stand around the visitor now. */
  function lamps() {
    const all: number[][] = []
    for (let i = 0; i < meshes[0].count; i++) {
      meshes[0].getMatrixAt(i, mat)
      all.push(new T.Vector3(0, 5.1, 1.72).applyMatrix4(mat).toArray())
    }
    return all
  }
  return { meshes, update, lamps, beacons: new Float32Array(all) }
}
