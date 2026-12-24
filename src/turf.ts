import * as T from 'three'
import { Blades, leafMaterial } from './botany'
import { circle, seed, vec } from './fabric'
import { lawnAt } from './flora'

const { sin, cos } = Math
/** Tiles of mown grass, one metre wide. Their blades overlap the neighbours. */
function tile(id: number) {
  const random = seed(4417 + 911 * id),
    patch = new Blades()
  const tones = ['#55682f', '#667a38', '#75873f', '#5e7433', '#8a8d4c', '#a39a5c'].map((c) => new T.Color(c))
  const n = 17
  for (let i = 0; i < n * n; i++) {
    const x = ((i % n) + random()) / n - 0.5,
      z = (Math.floor(i / n) + random()) / n - 0.5
    const a = circle * random()
    const height = 0.032 + 0.034 * random()
    const lean = (0.25 + 0.75 * random()) * height
    const width = 0.0028 + 0.0022 * random()
    const tone = tones[Math.floor(random() ** 1.5 * tones.length)]
    const root = vec(x, 0, z),
      side = vec(-sin(a), 0, cos(a)).multiplyScalar(width)
    const knee = vec(x + 0.3 * lean * cos(a), 0.62 * height, z + 0.3 * lean * sin(a)),
      tip = vec(x + lean * cos(a), height, z + lean * sin(a))
    const k = patch.vertex(root.clone().sub(side), tone, 0.5, 8, 0)
    patch.vertex(root.clone().add(side), tone, 0.55, 10, 0)
    patch.vertex(knee.clone().addScaledVector(side, -0.7), tone, 0.92, 8, 0.55)
    patch.vertex(knee.clone().addScaledVector(side, 0.7), tone, 0.88, 10, 0.55)
    patch.vertex(tip, tone, 1.16, 9, 1)
    patch.triangles.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4)
    if (i % 2) patch.simple.push(k, k + 1, k + 4)
  }
  const g = patch.geometry('Wiese / Rasen ' + id, 7)
  // Seen from above a lawn is lit like the ground it covers, not blade by blade.
  const normal = g.getAttribute('normal')
  const v = new T.Vector3()
  for (let i = 0; i < normal.count; i++) {
    v.fromBufferAttribute(normal, i)
    if (v.y < 0) v.negate()
    v.multiplyScalar(0.4).add(vec(0, 0.8, 0)).normalize()
    normal.setXYZ(i, v.x, v.y, v.z)
  }
  return g
}

/** Blades of grass around the visitor. Tiles keep their place, only their height grows on approach. */
export function turf(reach = 11) {
  const capacity = Math.ceil(Math.PI * (reach + 1) ** 2)
  const meshes = [0, 1, 2].map((i) => {
    const mesh = new T.InstancedMesh(tile(i), leafMaterial, capacity)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.count = 0
    mesh.castShadow = false
    mesh.receiveShadow = true
    return mesh
  })
  const matrix = new T.Matrix4(),
    size = vec(1, 1, 1)
  let lastX = Infinity,
    lastZ = Infinity
  function update(x: number, z: number) {
    if (Math.hypot(x - lastX, z - lastZ) < 0.4) return
    lastX = x
    lastZ = z
    for (const mesh of meshes) mesh.count = 0
    const r = Math.ceil(reach)
    for (let i = Math.floor(x) - r; i <= Math.floor(x) + r; i++)
      for (let j = Math.floor(z) - r; j <= Math.floor(z) + r; j++) {
        const u = i + 0.5,
          v = j + 0.5
        const d = Math.hypot(u - x, v - z)
        if (d > reach || !lawnAt(u, v, 0.55)) continue
        const key = Math.abs(Math.imul(i, 73856093) ^ Math.imul(j, 19349663))
        const mesh = meshes[key % 3]
        const damp = 0.5 + 0.25 * sin(u * 0.41 + v * 0.23) + 0.25 * cos(v * 0.37 - u * 0.19)
        const grow = (0.7 + 0.6 * damp) * Math.min(1, (reach - d) / (0.45 * reach))
        matrix.makeRotationY(((key >> 3) % 4) * (circle / 4)).scale(size.set(1, grow, 1)).setPosition(u, -0.012, v)
        mesh.setMatrixAt(mesh.count++, matrix)
      }
    for (const mesh of meshes) {
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.count) mesh.computeBoundingSphere()
    }
  }
  return { meshes, update }
}
