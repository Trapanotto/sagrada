import { approach } from '../src/approach'
import { route, studies } from '../src/route'
import { PerspectiveCamera, Vector3 } from 'three'
import { site } from '../src/site'
import { meter } from '../src/meter'
import { engine } from '../src/engine/render'

// Follow points on the same panes as the eye moves. Do not sample the
// 38 mm horizontal glazing bar itself, centred at 15 m.
export async function sweepWindows() {
  const { palette, scene, fabric, field } = await site(meter(() => {}))
  const camera = new PerspectiveCamera(35, 16 / 9, 0.09, 1100)
  const canvas = document.createElement('canvas')
  const renderer = engine(canvas, scene, camera, palette, field)
  renderer.resize(1280, 720)
  // Shapes that get simpler halfway would look like a flicker.
  await renderer.simplified
  const gl = canvas.getContext('webgl2')!
  const pictures: Record<string, string> = {}
  const ranges: number[] = []
  for (const side of [1, -1]) {
    const face = side === 1 ? 'east' : 'west'
    renderer.setTime(side === 1 ? 8 : 16)
    const points = [-0.6375, 0.6375, -1.9125, 1.9125].flatMap((z) =>
      [14.8, 15.2].map((y) => new Vector3(22.5 * side, y, z - 26.25)),
    )
    const values = points.map(() => [] as number[])
    for (let i = -6; i <= 6; i++) {
      camera.position.set(31.7 * side, 12.6, -26.25 + i * 1.15)
      camera.lookAt(22.5 * side, 14.981, -26.25)
      fabric.updateDetails(camera.position, camera.fov, canvas.height)
      renderer.render(0)
      const error = gl.getError()
      if (error !== gl.NO_ERROR) throw Error('WebGL error ' + error + ' at ' + face + i)
      const patch = new Uint8Array(5 * 5 * 4)
      points.forEach((pt, j) => {
        const q = pt.clone().project(camera)
        gl.readPixels(
          Math.floor((q.x + 1) * 640) - 2,
          Math.floor((q.y + 1) * 360) - 2,
          5,
          5,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          patch,
        )
        let mean = 0
        for (let n = 0; n < patch.length; n += 4)
          mean += 0.24 * patch[n] + 0.65 * patch[n + 1] + 0.11 * patch[n + 2]
        values[j].push(mean / 25)
      })
      if (i % 6 === 0) pictures[face + i] = canvas.toDataURL('image/jpeg', 0.96).split(',')[1]
    }
    for (const point of values) {
      if (Math.min(...point) < 6) throw Error('Unlit window sample')
      ranges.push(Math.max(...point) - Math.min(...point))
    }
  }
  // Compare identical frames with and without architectural occlusion.
  // Reading the final buffer includes reflected surfaces and their blur.
  renderer.resize(800, 450)
  renderer.setTime(8)
  const deltas: { mean: number; changed: number; peak: number; bounds: number[]; eye: number[] }[] = []
  function compare() {
    fabric.updateDetails(camera.position, camera.fov, canvas.height)
    camera.updateProjectionMatrix()
    const frame = (clip: boolean) => {
      renderer.render(0, clip)
      const rgba = new Uint8Array(canvas.width * canvas.height * 4)
      gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, rgba)
      return rgba
    }
    const full = frame(false),
      culled = frame(true)
    let total = 0,
      changed = 0,
      peak = 0
    const bounds = [canvas.width, canvas.height, 0, 0]
    for (let i = 0; i < full.length; i += 4) {
      const d = Math.max(
        Math.abs(full[i] - culled[i]),
        Math.abs(full[i + 1] - culled[i + 1]),
        Math.abs(full[i + 2] - culled[i + 2]),
      )
      total += d
      if (d > 8) {
        changed++
        const x = (i / 4) % canvas.width,
          y = Math.floor(i / 4 / canvas.width)
        bounds[0] = Math.min(x, bounds[0])
        bounds[1] = Math.min(y, bounds[1])
        bounds[2] = Math.max(x, bounds[2])
        bounds[3] = Math.max(y, bounds[3])
      }
      peak = Math.max(d, peak)
    }
    deltas.push({ mean: total / (full.length / 4), changed, peak, bounds, eye: camera.position.toArray() })
  }
  for (const x of [64, 51, 39, 34.85, 31.05, 28, 19, 6, 0]) {
    const pose = approach(x)
    camera.position.set(x, 1.67, -60)
    camera.rotation.set(pose.pitch, pose.yaw, 0, 'YXZ')
    camera.fov = pose.fov
    compare()
  }
  for (const [, [, eye, target], fov] of [
    studies['#kind'],
    studies['#madonna'],
    studies['#josef'],
    [0, route[0], 61] as const,
  ] as const) {
    camera.position.set(...eye)
    camera.lookAt(...target)
    camera.fov = fov
    compare()
  }
  return { ranges, pictures, deltas }
}
