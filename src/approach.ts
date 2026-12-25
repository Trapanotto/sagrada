import { MathUtils } from 'three'
import { route } from './route'

const [, forecourt, portal] = route[7]
export const firstLens = {
  pitch: Math.atan2(portal[1] - forecourt[1], forecourt[0] - portal[0]),
  yaw: Math.PI / 2,
  fov: 60,
}
// More than this from left to right pulls trees and houses at the edge out of shape.
const across = (degrees: number, aspect: number) =>
  (Math.atan(Math.tan((degrees * Math.PI) / 360) / aspect) * 360) / Math.PI
/** The vertical angle that still looks natural on this screen. A phone held upright may see further up. */
export const natural = (fov: number, aspect: number) => (aspect < 1 ? fov : Math.min(fov, across(92, aspect)))
export const widest = (aspect: number) => (aspect < 1 ? 89 : across(104, aspect))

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
