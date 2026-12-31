import { lowerStep } from './below'
import { upperStep } from './floorPlan'

export function walkFloor(x: number, z: number, level: number, clear: (x: number, z: number) => boolean) {
  const under = level <= 0 ? lowerStep(x, z, level) : undefined
  if (under !== undefined) return under
  const next = upperStep(x, z, level)
  return next === 0 && !clear(x, z) ? null : next
}

// Short independent steps along both axes let visitors slide along a wall.
export function walk(
  x: number,
  z: number,
  u: number,
  v: number,
  level: number,
  step: (x: number, z: number, level: number) => number | null,
) {
  const count = Math.ceil(Math.hypot(u, v) / 0.11)
  for (let i = 0; i < count; i++) {
    const east = x + u / count
    const a = step(east, z, level)
    if (a !== null) {
      x = east
      level = a
    }
    const south = z + v / count
    const b = step(x, south, level)
    if (b !== null) {
      z = south
      level = b
    }
  }
  return [x, z, level]
}
