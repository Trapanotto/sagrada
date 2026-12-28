import { leapStep, upperStep } from './levels'
import { lowerStep } from './below'
import type { Ground } from './ground'
import { onLand } from './land'
export * from './stations'
export function free(x: number, z: number, world: Ground) {
  return onLand(x, z) && world.clear(x, z)
}
/** Move through the air. Whoever hangs above an obstacle may leave it in any direction. */
export function leap(x: number, z: number, u: number, v: number, world: Ground, level: number, lift: number) {
  const count = Math.ceil(Math.hypot(u, v) / 0.11)
  for (let n = 0; n < count; n++)
    for (const [dx, dz] of [
      [u / count, 0],
      [0, v / count],
    ]) {
      const next = level ? leapStep(x + dx, z + dz, lift, level) : 0
      if (next === null) continue
      if (!next && !free(x + dx, z + dz, world) && free(x, z, world) && lift < 3) continue
      if (level && !next) lift += level
      x += dx
      z += dz
      level = next
    }
  return [x, z, level]
}
export function slide(x: number, z: number, u: number, v: number, world: Ground, level = 0) {
  const count = Math.ceil(Math.hypot(u, v) / 0.11)
  for (let n = 0; n < count; n++) {
    for (const [dx, dz] of [
      [u / count, 0],
      [0, v / count],
    ]) {
      const under = level <= 0 ? lowerStep(x + dx, z + dz, level) : undefined
      const next = under === undefined ? upperStep(x + dx, z + dz, level) : under
      if (next !== null && (under !== undefined || next > 0 || free(x + dx, z + dz, world))) {
        x += dx
        z += dz
        level = next
      }
    }
  }
  return [x, z, level]
}
