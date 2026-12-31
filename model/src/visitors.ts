import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { vec, type Fabric, type XYZ } from './fabric'
import { quality } from './quality'

const coats = [0x995238, 0x385765, 0xb29360, 0x577567]
const hair = [0x39261c, 0x625545, 0xb7aaa0, 0x201c18]
const skin = [0xc98d68, 0x9b6347, 0xdeab84, 0xb17854]
const up = vec(0, 1, 0)

// Local +Z faces the portal. All parts share one indexed mesh per pose.
export function visitor(id: number, detail: number) {
  const parts: T.BufferGeometry[] = []
  const sides = 6 + 2 * detail
  const coat = coats[id],
    face = skin[id],
    trousers = id === 1 ? 0x857663 : 0x343944
  const camera = id === 0
  function part(g: T.BufferGeometry, p: XYZ, paint: number) {
    const color = new T.Color(paint)
    const count = g.attributes.position.count
    const rgb = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) color.toArray(rgb, i * 3)
    g.setAttribute('color', new T.BufferAttribute(rgb, 3))
    g.attributes.uv.array.fill(0)
    parts.push(g.translate(...p))
  }
  function oval(p: XYZ, size: XYZ, paint: number, tilt = 0) {
    part(new T.SphereGeometry(1, sides, sides / 2 + 1).scale(...size).rotateX(tilt), p, paint)
  }
  function limb(a: XYZ, b: XYZ, from: number, to: number, paint: number) {
    const axis = vec(...b).sub(vec(...a))
    const tube = new T.CylinderGeometry(to, from, axis.length() + 0.026, sides)
    tube.applyQuaternion(new T.Quaternion().setFromUnitVectors(up, axis.normalize()))
    part(
      tube,
      vec(...a)
        .lerp(vec(...b), 0.5)
        .toArray(),
      paint,
    )
  }
  const profile = [
    [0, 0.82],
    [0.185, 0.82],
    [0.164, 1.06],
    [0.206, 1.32],
    [0.19, 1.39],
    [0.066, 1.45],
    [0, 1.45],
  ]
  part(
    new T.LatheGeometry(
      profile.map(([r, y]) => new T.Vector2(r, y)),
      sides,
    ).scale(1, 1, 0.67),
    [0, 0, 0],
    coat,
  )
  limb([0, 1.4, 0], [0, 1.54, 0], 0.07, 0.059, face)
  oval([0, 1.593, 0.019], [0.091, 0.124, 0.105], face, -0.22)
  oval([0, 1.642, -0.008], [0.097, 0.099, 0.112], hair[id], -0.33)
  oval([0, 1.607, 0.121], [0.016, 0.025, 0.019], face)
  if (id === 3) oval([0, 1.56, -0.099], [0.074, 0.133, 0.051], hair[id], 0.24)
  for (const s of [-1, 1]) {
    const foot = s * (id % 2 ? 0.12 : 0.064)
    const knee: XYZ = [s * 0.099, 0.485, foot * 0.63 + 0.026]
    limb([s * 0.085, 0.889, 0], knee, 0.094, 0.072, trousers)
    limb(knee, [s * 0.117, 0.079, foot], 0.072, 0.055, trousers)
    oval([s * 0.117, 0.056, foot + 0.046], [0.069, 0.057, 0.137], 0x352f2a)
    const elbow: XYZ = camera ? [s * 0.247, 1.245, 0.235] : [s * 0.234, 1.071, -0.008]
    const wrist: XYZ = camera ? [s * 0.082, 1.56, 0.236] : [s * 0.206, 0.82, s * 0.095 + 0.062]
    oval([s * 0.182, 1.327, 0], [0.074, 0.085, 0.085], coat)
    limb([s * 0.182, 1.333, 0], elbow, 0.074, 0.056, coat)
    oval(elbow, [0.058, 0.062, 0.058], coat)
    limb(elbow, wrist, 0.057, 0.038, coat)
    oval(wrist, [0.036, 0.069, 0.044], face)
    if (detail) {
      oval([s * 0.089, 1.588, 0], [0.014, 0.026, 0.019], face)
      oval([s * 0.039, 1.625, 0.114], [0.018, 0.005, 0.006], hair[id])
      if (id < 2) limb([s * 0.132, 1.408, 0], [s * 0.158, 1.166, 0.081], 0.025, 0.021, 0x413934)
    }
  }
  if (camera) {
    part(new T.BoxGeometry(0.144, 0.091, 0.061), [0, 1.59, 0.228], 0x232429)
    limb([0, 1.59, 0.25], [0, 1.619, 0.335], 0.037, 0.042, 0x303739)
  }
  if (id < 2) {
    oval([0, 1.171, -0.155], [0.166, 0.237, 0.116], 0x3b3932)
    oval([0, 1.123, -0.23], [0.141, 0.119, 0.068], 0x6b5440)
  }
  const mesh = mergeGeometries(parts)
  mesh.name = 'Visitant ' + id
  return mesh
}

export function visitors(f: Fabric) {
  const material = new T.MeshStandardMaterial({ name: 'shops', vertexColors: true })
  const poses = [
    [46.3, -55.7, -1.79, 0.97],
    [52.4, -64.7, -1.19, 1.04],
    [51.68, -65.93, -0.52, 0.98],
    [39.7, -51.35, -2.21, 0.94],
  ]
  const detail = quality.defines.DETAIL
  for (const [id, [x, z, yaw, k]] of poses.entries()) {
    if (id > detail + 1) break
    f.add(material, visitor(id, detail), [x, 0, z], [k, k, k], yaw)
    f.solid(x, z, 0.46, 0.46)
  }
}
