const { abs, hypot } = Math
export const towerHeight = 60
export const stairX = 25.69,
  stairZ = -67.5,
  stairTurns = 15.5
export const liftX = 25.75,
  liftZ = -52.5
export const inner = 0.82,
  outer = 1.78
// At the top the last step is flush with a quadrant of the bridge. The
// opposite quadrant is kept clear at ground level for the stair exit.
export function threshold(u: number, v: number) {
  return v >= -1e-6 && u >= inner && u <= outer
}
export const shaftHalfWidth = 1.56,
  shaftFront = -53.91,
  shaftBack = -51.09
export function inShaft(x: number, z: number) {
  return abs(abs(x) - liftX) < shaftHalfWidth && z > shaftFront && z < shaftBack
}
export function onBridge(x: number, z: number) {
  const X = abs(x)
  if (X <= 24.15 || X >= 28.15 || z <= -69.92 || z >= -50.08) return false
  if (inShaft(x, z)) return false
  const u = X - stairX,
    v = z - stairZ
  return hypot(u, v) >= 2.34 || threshold(u, v)
}

const PI = Math.PI,
  circle = 2 * PI,
  pitch = towerHeight / (stairTurns * circle)
// Unwrap the stairs around the current floor, not the nearest absolute
// angle. Walking cannot skip a turn. Ending a flight may snap to a tread.
export function towerTread(x: number, z: number, floor: number) {
  const u = abs(x) - stairX,
    v = z - stairZ,
    r = hypot(u, v)
  if (r < inner || r > outer) return null
  const raw = Math.atan2(v, u) - PI
  const a = raw + circle * Math.round((floor / pitch - raw) / circle)
  const h = pitch * a
  if (h < -1e-6 || h > towerHeight + 1e-6) return null
  if (h < 1e-6) return 0
  if (h > towerHeight - 1e-6) return towerHeight
  return h
}
export function towerStep(x: number, z: number, previous: number): number | null {
  if (inShaft(x, z)) return null
  const u = abs(x) - stairX,
    v = z - stairZ,
    r = hypot(u, v)
  const h = towerTread(x, z, previous)
  if (h !== null && abs(previous - h) < 0.14) return h
  if (previous > towerHeight - 0.14 && onBridge(x, z)) return towerHeight
  if (previous < 0.14 && (r > 2.34 || threshold(-u, v))) return 0
  return null
}
