import * as T from 'three'
import { Ground, type Era } from './ground'

export const distantGeometry = new WeakMap<T.BufferGeometry, T.BufferGeometry>()
export type XYZ = [number, number, number]
export const circle = Math.PI * 2
// This Three.js version triangulates the caps from the first bevel ring.
// A small eased edge keeps both faces and both original bearing planes.
export function closedStone(shape: T.Shape, depth: number, curveSegments = 12) {
  const edge = 0.004
  return new T.ExtrudeGeometry(shape, {
    depth: depth - 2 * edge,
    curveSegments,
    bevelEnabled: true,
    bevelThickness: edge,
    bevelSize: edge,
    bevelSegments: 1,
  }).translate(0, 0, edge)
}
export const vec = (...p: XYZ) => new T.Vector3(...p)
export const middle = (a: XYZ, b: XYZ, t = 0.5) =>
  vec(...a)
    .lerp(vec(...b), t)
    .toArray() as XYZ
export function seed(n: number) {
  return () => {
    n = (Math.imul(n, 1103515245) + 12345) >>> 0
    return n / 4294967296
  }
}

// Sweep a modulated section along a quadratic centreline. Arc length controls the grain.
export function sweep(
  path: T.Curve<T.Vector3>,
  segments: number,
  sides: number,
  radius: (v: number, a: number) => number,
  cut?: (j: number, k: number) => boolean,
  /** Every so many sides there is an arris: both faces keep their own normals. */
  crease = 0,
) {
  const { normals, binormals } = path.computeFrenetFrames(segments, false)
  const xyz: number[] = [],
    uv: number[] = [],
    faces: number[] = []
  const length = path.getLength(),
    perimeter = circle * radius(0.25, 0)
  const columns: number[] = []
  for (let k = 0; k <= sides; k++) {
    columns.push(k)
    if (crease && k % crease === 0 && k % sides) columns.push(k)
  }
  const angles = columns.map((k) => (k / sides) * circle)
  const across = angles.map(Math.cos),
    along = angles.map(Math.sin)
  for (let j = 0; j <= segments; j++) {
    const v = j / segments,
      center = path.getPointAt(v)
    const n = normals[j],
      b = binormals[j]
    for (let c = 0; c < columns.length; c++) {
      const k = columns[c],
        r = radius(v, angles[c])
      const s = r * across[c],
        t = r * along[c]
      xyz.push(center.x + n.x * s + b.x * t, center.y + n.y * s + b.y * t, center.z + n.z * s + b.z * t)
      uv.push((k / sides) * perimeter, v * length)
      if (k === sides || columns[c + 1] === k || j === segments || cut?.(j, k)) continue
      const i = j * columns.length + c,
        q = i + columns.length
      faces.push(i, i + 1, q, q, i + 1, q + 1)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(faces)
  g.computeVertexNormals()
  return g
}
const cube = new T.BoxGeometry(),
  sphere = new T.SphereGeometry(1, 20, 14)
const mediumSphere = new T.SphereGeometry(1, 12, 8)
const farSphere = new T.SphereGeometry(1, 8, 6)
const tube = new T.CylinderGeometry(1, 1, 1, 12)
const up = vec(0, 1, 0)
// A stage groups complete architectural elements for the aerial construction study.
// The plan is only drawn before the nave exists. Untagged city geometry is permanent.
export type Stage = 'plan' | 'eastBase' | 'westBase' | 1925 | 1952 | 1976 | 2010 | 2021 | 2023 | 2026

export function visibleStage(stage: Stage | undefined, year?: number) {
  if (stage === undefined) return true
  if (typeof stage === 'number') return year === undefined || year >= stage
  if (year === undefined || year >= 2010) return false
  return stage === 'plan' || year >= (stage === 'eastBase' ? 1925 : 1976)
}

export class Fabric {
  stage?: Stage
  atStage(stage: Stage, build: () => void) {
    const prior = this.stage
    this.stage = stage
    try { build() } finally { this.stage = prior }
  }
  private groups = new Map<T.Material, Map<T.BufferGeometry, Map<Era | Stage | undefined, T.Matrix4[]>>>()
  readonly bounds: Ground
  private currentEra?: Era
  constructor(bounds = new Ground()) {
    this.bounds = bounds
  }
  inEra(era: Era, fn: () => void) {
    const prev = this.currentEra
    this.currentEra = era
    this.bounds.inEra(era, () => {
      try {
        fn()
      } finally {
        this.currentEra = prev
      }
    })
  }
  add(
    material: T.Material,
    geometry: T.BufferGeometry,
    position: XYZ,
    scale: XYZ = [1, 1, 1],
    rotation: number | T.Quaternion = 0,
  ) {
    let group = this.groups.get(material)
    if (!group) this.groups.set(material, (group = new Map()))
    let eras = group.get(geometry)
    if (!eras) group.set(geometry, (eras = new Map()))
    const groupKey = this.currentEra ?? this.stage
    let matrices = eras.get(groupKey)
    if (!matrices) eras.set(groupKey, (matrices = []))
    const q = typeof rotation === 'number' ? new T.Quaternion().setFromAxisAngle(up, rotation) : rotation
    matrices.push(new T.Matrix4().compose(vec(...position), q, vec(...scale)))
    return matrices[matrices.length - 1]
  }
  box(m: T.Material, p: XYZ, size: XYZ, yaw = 0, solid = false) {
    this.add(m, cube, p, size, yaw)
    if (solid) {
      const c = Math.abs(Math.cos(yaw)),
        s = Math.abs(Math.sin(yaw))
      this.solid(p[0], p[2], c * size[0] + s * size[2], s * size[0] + c * size[2])
    }
  }
  solid(x: number, z: number, w: number, d: number) {
    this.bounds.wall([x - w / 2 - 0.29, x + w / 2 + 0.29, z - d / 2 - 0.29, z + d / 2 + 0.29])
  }
  jewel(m: T.Material, p: XYZ, size: XYZ) {
    this.add(m, sphere, p, size)
  }
  line(m: T.Material, a: XYZ, b: XYZ, width: number) {
    const dir = vec(...b).sub(vec(...a))
    this.add(
      m,
      tube,
      middle(a, b),
      [width, dir.length(), width],
      new T.Quaternion().setFromUnitVectors(up, dir.normalize()),
    )
  }
  arch(m: T.Material, a: XYZ, b: XYZ, peak: XYZ, r: number, n = 12) {
    const curve = new T.QuadraticBezierCurve3(vec(...a), vec(...peak), vec(...b))
    const points = curve.getPoints(n)
    for (let i = 0; i < n; i++) this.line(m, points[i].toArray(), points[i + 1].toArray(), r)
  }
  upgradeEntrance(scene: T.Scene, shapes: T.BufferGeometry[]) {
    for (const mesh of scene.children as T.InstancedMesh[]) {
      const slot = mesh.geometry.userData.entrancePart
      if (slot === undefined) continue
      const near = shapes[slot]
      mesh.geometry = near
      mesh.computeBoundingBox()
      mesh.computeBoundingSphere()
      const far = distantGeometry.get(near)
      if (far) {
        mesh.userData.nearest = near
        this.reliefs.push({ mesh, near, far, bounds: mesh.boundingBox! })
      }
    }
  }
  private reliefs: {
    mesh: T.InstancedMesh
    near: T.BufferGeometry
    far: T.BufferGeometry
    bounds: T.Box3
  }[] = []
  private details: { mesh: T.InstancedMesh; bounds: T.Box3; radius: number }[] = []
  updateDetails(eye: T.Vector3, fov: number, pixels: number) {
    const scale = pixels / (2 * Math.tan((fov * Math.PI) / 360))
    // Use the nearest point on the relief and account for zoom. Hysteresis
    // keeps the silhouette stable at the switch between the two index buffers.
    for (const { mesh, near, far, bounds } of this.reliefs) {
      const pixelsPerMetre = scale / Math.max(0.01, bounds.distanceToPoint(eye))
      // Some shapes have a third version behind the second.
      const last = distantGeometry.get(far)
      const second =
        last && pixelsPerMetre < (far.userData.detail ?? 52) * (mesh.geometry === last ? 1 : 0.79)
          ? last
          : far
      const threshold = near.userData.detail ?? 52
      if (pixelsPerMetre > threshold) mesh.geometry = near
      else if (mesh.geometry !== near || pixelsPerMetre < threshold * 0.79) mesh.geometry = second
    }
    for (const { mesh, bounds, radius } of this.details) {
      const projected = (scale * radius) / Math.max(0.01, bounds.distanceToPoint(eye))
      mesh.geometry = projected > 21 ? sphere : projected > 6 ? mediumSphere : farSphere
    }
  }
  mount(scene: T.Scene) {
    for (const [material, group] of this.groups)
      for (const [shape, eras] of group)
        for (const [era, matrices] of eras) {
          for (const batch of batches(shape, matrices)) {
            const mesh = new T.InstancedMesh(shape, material, batch.length)
            batch.forEach((m, i) => mesh.setMatrixAt(i, m))
            if (era === 'complete' || era === '2026') mesh.userData.era = era
            else if (era) mesh.userData.stage = era
            const far = distantGeometry.get(shape)
            if (far) {
              mesh.computeBoundingBox()
              mesh.computeBoundingSphere()
              mesh.userData.nearest = shape
              this.reliefs.push({
                mesh,
                near: shape,
                far,
                bounds: mesh.boundingBox!,
              })
            }
            if (shape === sphere) {
              mesh.computeBoundingBox()
              mesh.computeBoundingSphere()
              const radius = batch.reduce((r, m) => Math.max(r, m.getMaxScaleOnAxis()), 0)
              this.details.push({ mesh, bounds: mesh.boundingBox!, radius })
            }
            mesh.castShadow =
              !shape.userData.sheer && !material.transparent && !(material instanceof T.MeshBasicMaterial)
            mesh.receiveShadow = true
            scene.add(mesh)
          }
        }
    this.groups.clear()
  }
}

// Split the most expensive instance groups into spatial cells. The engine culls each cell
// independently for the eye and reflected views. Keep nearby small parts at full resolution.
function batches(shape: T.BufferGeometry, matrices: T.Matrix4[]) {
  const round = shape === sphere
  const tris = ((shape.index?.count ?? shape.attributes.position.count) * matrices.length) / 3
  if (!shape.userData.cell && (tris < 300000 || matrices.length < 10)) return [matrices]
  const groups = new Map<string, T.Matrix4[]>()
  const cell = shape.userData.cell ?? (round ? 28 : 44)
  for (const m of matrices) {
    const e = m.elements
    const key = [
      Math.floor(e[12] / cell),
      Math.floor(e[13] / cell),
      Math.floor(e[14] / cell),
      round && m.getMaxScaleOnAxis() > 0.15,
    ].join('/')
    let part = groups.get(key)
    if (!part) groups.set(key, (part = []))
    part.push(m)
  }
  return groups.values()
}
