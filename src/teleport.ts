import type { Ground, Point } from './ground'
import { onLand, elevation } from './land'
import { upperStep } from './levels'

// A click on a roof moves to the nearest pavement, never into a closed
// courtyard. The map, manual walking, and landing use the same ground.
export function landingPoint(ground: Ground, x: number, z: number): Point | null {
  if (!Number.isFinite(x) || !Number.isFinite(z) || !onLand(x, z)) return null
  const clear = (u: number, v: number, pad: number) =>
    onLand(u, v, pad) && ground.clear(u, v, pad) && upperStep(u, v, 0) === 0
  if (clear(x, z, 0.22)) return [x, z]
  for (let r = 1; r <= 100; r++) {
    const n = Math.ceil(2 * Math.PI * r)
    for (let j = 0; j < n; j++) {
      const u = x + r * Math.cos((j * 2 * Math.PI) / n),
        v = z + r * Math.sin((j * 2 * Math.PI) / n)
      if (clear(u, v, 1.25)) return [u, v]
    }
  }
  return null
}

// Look along the street, favouring the previous heading on open ground.
export function streetHeading(ground: Ground, x: number, z: number, yaw: number) {
  let best = -Infinity,
    heading = yaw
  const y = elevation(x, z)
  for (let j = 0; j < 36; j++) {
    const a = yaw + (j * Math.PI) / 18
    let score = 8 * Math.cos(a - yaw)
    for (let d = 1; d <= 70; d += 2) {
      const u = x - Math.sin(a) * d,
        v = z - Math.cos(a) * d
      if (!ground.clear(u, v, 0.3) || elevation(u, v) > y + 1.4 + d * 0.13) break
      score += 2
    }
    if (score > best) {
      best = score
      heading = a
    }
  }
  return heading
}
