import * as T from 'three'
import type { Ground } from './ground'
import { fleet } from './eixample'
import { surface } from './land'

// The same oriented footprint drives collision, yaw and the scale of the
// detailed car. District lots can have independent scale on both axes.
export function parkedVehicles(ground: Ground) {
  const meshes = fleet.models.map((geometry) => {
    const mesh = new T.InstancedMesh(geometry, fleet.material, 128)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.count = 0
    mesh.castShadow = true
    return mesh
  })
  const matrix = new T.Matrix4()
  let lastX = Infinity,
    lastZ = Infinity
  function update(x: number, z: number) {
    if (Math.hypot(x - lastX, z - lastZ) < 6) return
    lastX = x
    lastZ = z
    for (const mesh of meshes) mesh.count = 0
    for (const { outline, vehicle } of ground.nearby(x, z, 174)) {
      if (!outline || !vehicle) continue
      const [a, b, c] = outline
      const cx = (a[0] + c[0]) / 2,
        cz = (a[1] + c[1]) / 2
      // The fragment and shadow passes hide the proxy at 105 m. Cover
      // that entire disc including the car's diagonal and one update.
      if (Math.hypot(cx - x, cz - z) > (vehicle.proxy ? 114 : 174)) continue
      const mesh = meshes[vehicle.model]
      if (mesh.count >= mesh.instanceMatrix.count) continue
      const length = vehicle.model % 2 ? 4.276 : 4.596
      const u = (b[0] - a[0]) / length,
        v = (b[1] - a[1]) / length
      const width = Math.hypot(b[0] - c[0], b[1] - c[1]) / (1.876 * Math.hypot(u, v))
      matrix.set(u, 0, -v * width, cx, 0, 1, 0, surface(cx, cz) - 0.013, v, 0, u * width, cz, 0, 0, 0, 1)
      mesh.setMatrixAt(mesh.count++, matrix)
    }
    for (const mesh of meshes) {
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
    }
  }
  return { meshes, update }
}
