import { onBridge, towerHeight, towerStep, towerTread } from './bridgePlan'
const circle = 2 * Math.PI
// Both slab ends must stay behind the lancet glass (|x| = 22.5) and
// its inner mullions (x = 22.178). The walkable strip ends at 21 m.
export const galleryInner = 15.5,
  galleryOuter = 22.04
export const galleryCentre = (galleryInner + galleryOuter) / 2,
  galleryWidth = galleryOuter - galleryInner
export const gallery = 15.33,
  bridge = towerHeight,
  turns = 3
export const stairX = 19,
  stairZ = -4
export const start = -Math.PI / 2
const pitch = gallery / (turns * circle)
export function landing(x: number, z: number, y: number) {
  const step = towerTread(x, z, y - 1.67)
  if (step !== null) return step
  if (y > bridge - 3 && y < bridge + 7 && onBridge(x, z)) return bridge
  if (y > 14 && y < 22 && onGallery(x, z)) return gallery
  return onWalk(x, z, 0.5) ? (walks.find((h) => Math.abs(y - 1.67 - h) < 1.2) ?? 0) : 0
}
/** What catches somebody who falls from here: the highest floor below the feet. */
export function floorBelow(x: number, z: number, y: number) {
  const feet = y - 1.67
  const step = towerTread(x, z, feet)
  if (step !== null) return step
  const walk = walks.findLast((h) => feet > h - 0.5 && onWalk(x, z, 0.5))
  if (walk) return walk
  if (feet > bridge - 0.5 && onBridge(x, z)) return bridge
  if (feet > gallery - 0.5 && onGallery(x, z)) return gallery
  return 0
}
/** Heights of the footways from the tower of Jesus Christ to the four evangelists. */
export const walks = [86.17, 101.17]
/** Along the footway a visitor may go a little way into either doorway. */
function onWalk(x: number, z: number, half: number, ends = 0) {
  const u = Math.abs(x),
    v = Math.abs(z + 60)
  const along = (u + v) * Math.SQRT1_2
  return Math.abs(u - v) * Math.SQRT1_2 < half && along > 6.4 - ends && along < 11.9 + ends
}
function onGallery(x: number, z: number) {
  return x > 16.35 && x < 21.0 && z > -44.4 && z < -6.42
}
/** The timber rail of the choir loft lies this high above its floor. */
export const railing = 1.29
/**
 * A step in the air from the choir loft. The feet must clear the railing towards
 * the nave or the crossing. Beyond it the floor of the church is the ground.
 */
export function leapStep(x: number, z: number, lift: number, level = gallery) {
  if (level > bridge) {
    if (onWalk(x, z, 0.5)) return level
    return lift > railing && onWalk(x, z, 3) ? 0 : null
  }
  if (onGallery(x, z)) return gallery
  if (x > 21 || z > -6.42) return null
  if (x > 15.75 && z > -44.7) return gallery
  if (x > 15.25 && z > -45.2) return lift > railing ? gallery : null
  return 0
}
/** Back from the railing onto the loft, for anyone who comes down on it. */
export const offRailing = (x: number, z: number): [number, number] => [Math.max(16.37, x), Math.max(-44.38, z)]
// Unwrap the polar angle to the turn closest to the previous foot height.
export function tread(x: number, z: number, previous: number) {
  const u = x - stairX,
    v = z - stairZ,
    r = Math.hypot(u, v)
  if (r < 1.04 || r > 2.55) return null
  const angle = Math.atan2(v, u) - start
  const t = angle + circle * Math.round((previous / pitch - angle) / circle)
  const height = t * pitch
  if (height < -0.21 || height > gallery + 0.21 || Math.abs(height - previous) > 0.39) return null
  return Math.max(0, Math.min(height, gallery))
}
export function upperStep(x: number, z: number, previous: number) {
  if (previous > bridge + 1) return onWalk(x, z, 0.5) ? previous : null
  if (Math.abs(x) > 23 && Math.abs(z + 60) < 11) return towerStep(x, z, previous)
  const stair = tread(x, z, previous)
  if (stair !== null) return stair
  if (previous >= gallery - 0.26 && onGallery(x, z)) return gallery
  if (previous < 0.18 && Math.hypot(x - stairX, z - stairZ) > 2.54) return 0
  return null
}
