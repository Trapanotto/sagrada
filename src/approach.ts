import { MathUtils } from 'three'
import { route } from './route'

const [, forecourt, portal] = route[7]
export const firstLens = {
  pitch: Math.atan2(portal[1] - forecourt[1], forecourt[0] - portal[0]),
  yaw: Math.PI / 2,
  fov: 86,
}
// One camera curve for the visit and both renderers. FOV is vertical, measured in degrees.
export function approach(x: number, initial = firstLens) {
  const outside = MathUtils.smoothstep(x, 34, forecourt[0])
  const inside = 1 - MathUtils.smoothstep(x, 0, 26)
  const turn = 1 - MathUtils.smoothstep(x, 0, 15)
  return {
    pitch: 0.079 + outside * (initial.pitch - 0.079) + inside * 0.192,
    fov: 62 + (initial.fov - 62) * outside + inside * 3,
    yaw:
      Math.PI / 2 +
      (initial.yaw - Math.PI / 2) * MathUtils.smoothstep(x, forecourt[0] - 5, forecourt[0]) +
      (Math.PI / 2) * turn,
  }
}

// These markers can also be opened by hash in the live visit.
export const viewpoints = [
  ['platz', 64],
  ['portal', 39],
  ['schwelle', 34.85],
  ['querschiff', 26],
  ['vierung', 0],
] as const
