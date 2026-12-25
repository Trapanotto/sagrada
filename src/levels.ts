import * as T from 'three'
import { circle, Fabric, type XYZ } from './fabric'
import type { Palette } from './atelier'
import { ascent, onBridge, towerHeight, towerStep, towerTread } from './ascent'
// Both slab ends must stay behind the lancet glass (|x| = 22.5) and
// its inner mullions (x = 22.178). The walkable strip ends at 21 m.
export const galleryInner = 15.5,
  galleryOuter = 22.04
export const galleryCentre = (galleryInner + galleryOuter) / 2,
  galleryWidth = galleryOuter - galleryInner
export const gallery = 15.33,
  bridge = towerHeight,
  turns = 3
const stairX = 19,
  stairZ = -4
const start = -Math.PI / 2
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
  return T.MathUtils.clamp(height, 0, gallery)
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
export function levels(f: Fabric, m: Palette) {
  const stud = new T.OctahedronGeometry(0.98)
  const n = 96
  const step = new T.Shape()
  step.moveTo(0.59, -0.062)
  step.lineTo(2.66, -0.264)
  step.lineTo(2.66, 0.264)
  step.lineTo(0.59, 0.062)
  const slab = new T.ExtrudeGeometry(step, {
    depth: 0.17,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 3,
  })
  slab.rotateX(-Math.PI / 2)
  const at = (k: number, r: number, off: number): XYZ => {
    const a = start + (circle * k * turns) / n
    return [stairX + r * Math.cos(a), (gallery * k) / n + off, stairZ + r * Math.sin(a)]
  }
  f.line(m.blocks, [stairX, 0, stairZ], [stairX, 16.39, stairZ], 0.85)
  for (let i = 0; i < 16; i++) f.line(m.ivory, [19, i, -4], [19, i + 0.057, -4], 0.89)
  for (let i = 0; i < n; i++) {
    const a = start + (circle * i * turns) / n
    f.add(m.ivory, slab, [stairX, (gallery * i) / n - 0.145, stairZ], [1, 1, 1], -a)
    f.line(m.gold, at(i - 0.48, 1, 0.046), at(i - 0.48, 2.58, 0.046), 0.013)
    for (const r of [0.86, 2.62]) {
      if (r > 2 && (i < 3 || i > 92)) continue
      f.line(m.iron, at(i, r, 0), at(i, r, 1.08), 0.033)
      f.line(m.timber, at(i, r, 1.08), at(i + 1, r, 1.08), 0.061)
    }
  }
  f.box(m.paving, [galleryCentre, 15.0, -25.75], [galleryWidth, 0.66, 38.5])
  // From below the choir loft is a stone wave, one swell for every bay.
  const soffit = new T.PlaneGeometry(galleryWidth, 38.5, 16, 120).rotateX(Math.PI / 2)
  const wave = soffit.getAttribute('position')
  for (let i = 0; i < wave.count; i++) {
    const u = (2 * wave.getX(i)) / galleryWidth
    const swell = 0.5 + 0.5 * Math.cos((wave.getZ(i) * 2 * Math.PI) / 7.5)
    const rib = Math.exp(-(((Math.abs((((wave.getZ(i) / 7.5) % 1) + 1.5) % 1 - 0.5) * 7.5) / 0.16) ** 2))
    wave.setY(i, -0.04 - (0.16 + 0.42 * swell) * (1 - u ** 4 * 0.75) - 0.09 * rib)
  }
  soffit.computeVertexNormals()
  f.add(m.ivory, soffit, [galleryCentre, 14.67, -25.75])
  for (const z of [-44.95, -6.49]) {
    for (let i = 0; i < 29; i++) {
      const spacing = (galleryWidth - 0.1) / 29
      const x = galleryInner + 0.05 + spacing * i
      if (z > -10 && Math.abs(x - stairX) < 1) continue
      f.line(m.iron, [x, gallery, z], [x, 16.57, z], 0.026)
      f.line(m.gold, [x, 16.57, z], [x + spacing, 16.57, z], 0.034)
    }
  }
  for (let i = 0; i < 6; i++) {
    const z = -10 - i * 6
    f.box(m.timber, [21.51, 15.8, z], [0.48, 0.14, 4.2])
    f.box(m.timber, [21.71, 16.1, z], [0.14, 0.68, 4.2])
    for (const sign of [-1, 1]) f.box(m.timber, [21.51, 15.55, z + sign * 1.97], [0.49, 0.5, 0.11])
  }
  ascent(f, m)
  for (const side of [-1, 1]) belfryRailings(f, m, stud, side)
}

function belfryRailings(f: Fabric, m: Palette, stud: T.BufferGeometry, side: number) {
  for (const x of [23.48 * side, 28.52 * side]) {
    f.line(m.oldBronze, [x, 61.21, -70.5], [x, 61.21, -49.5], 0.05)
    for (let k = 0; k <= 48; k++) {
      const z = -70.5 + (k * 21) / 48
      f.line(m.iron, [x, 60, z], [x, 61.21, z], 0.033)
    }
    f.arch(m.ivory, [x, 55.3, -67.5], [x, 55.3, -52.5], [x, 63, -60], 0.37)
  }
  for (const z of [-70.46, -49.54]) {
    f.line(m.oldBronze, [23.48 * side, 61.21, z], [28.52 * side, 61.21, z], 0.05)
    for (let i = 0; i <= 18; i++)
      f.line(m.iron, [side * (23.48 + i * 0.28), 60, z], [side * (23.48 + i * 0.28), 61.21, z], 0.03)
  }
  const bronze = m.oldBronze
  const bell = new T.LatheGeometry(
    [
      [1.08, 0],
      [1.09, 0.09],
      [0.94, 0.17],
      [0.82, 0.32],
      [0.71, 0.61],
      [0.62, 1.29],
      [0.59, 1.48],
      [0.53, 1.58],
      [0.17, 1.7],
      [0.03, 1.7],
      [0.03, 1.59],
      [0.42, 1.52],
      [0.52, 1.26],
      [0.62, 0.58],
      [0.79, 0.17],
      [0.89, 0],
      [1.08, 0],
    ].map(([r, y]) => new T.Vector2(r, y)),
    64,
  )
  for (const z of [-67.5, -52.5]) {
    // Fill the transition from a fluted tower to a square bridge. An open
    // cylinder leaves a clear well for both the stair and the lift car.
    const lower = side > 0 ? 55.95 : 58.22
    const upper = side > 0 ? 65.03 : 68
    f.add(m.spire, new T.CylinderGeometry(2.89, 3.29, 59.44 - lower, 60, 1, true), [
      side * 26,
      (lower + 59.44) / 2,
      z,
    ])
    for (const h of [lower, 59.25, 59.41]) {
      f.add(
        m.ivory,
        new T.TorusGeometry(h === lower ? 3.29 : 2.94, 0.094, 6, 54),
        [side * 26, h, z],
        [1, 1, 1],
        new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), Math.PI / 2),
      )
    }
    if (side < 0) f.line(m.spire, [26 * side, 65.62, z], [26 * side, upper, z], 2.81)
    f.line(m.blocks, [26 * side, 64.65, z], [26 * side, 65.68, z], 3.44)
    f.line(m.ivory, [26 * side, 64.53, z], [26 * side, 64.78, z], 3.55)
    f.box(m.timber, [26 * side, 64.33, z], [6.27, 0.39, 0.51])
    // The smaller bell hangs beside the lift head. The main bell and
    // clapper sit over the solid stair core, clear of the visitor route.
    const small = z > -60
    const scale = small ? 0.575 : 1
    const at = (x: number, y: number, d = 0): XYZ => [
      side * ((small ? 27.79 : 25.31) + scale * x),
      64.13 + scale * (y - 64.13),
      z + scale * d,
    ]
    f.add(bronze, bell, at(0, 62.21), [scale, scale, scale])
    f.box(m.timber, at(0, 64.02), [2.38 * scale, 0.25 * scale, 0.58 * scale])
    for (const sign of [-1, 1]) {
      const x = sign * 0.75
      f.box(m.iron, at(x, 64.19), [0.133 * scale, 0.73 * scale, 0.66 * scale])
      for (const face of [-1, 1]) {
        f.line(m.iron, at(x, 64.29, 0.34 * face), at(0.31 * sign, 63.85, 0.09 * face), 0.049 * scale)
        for (const y of [64.05, 64.39])
          f.jewel(bronze, at(x, y, 0.34 * face), [0.053 * scale, 0.053 * scale, 0.032 * scale])
      }
      f.arch(m.iron, at(0, 63.86), at(sign * 0.43, 63.86), at(sign * 0.17, 64.3), 0.057 * scale)
    }
    for (let j = 0; j < 36; j++) {
      const a = (j * circle) / 36
      f.add(
        m.gold,
        stud,
        at(Math.sin(a) * 0.646, 63.43, Math.cos(a) * 0.646),
        [0.046 * scale, 0.075 * scale, 0.03 * scale],
        a,
      )
    }
    f.line(m.iron, at(0, 61.74), at(0, 62.08), 0.054 * scale)
    f.jewel(m.iron, at(0, 61.74), [0.107 * scale, 0.104 * scale, 0.107 * scale])
    f.line(m.iron, at(0, 62.01), at(0, 64.48), 0.114 * scale)
    f.jewel(bronze, at(0, 62.18), [0.22 * scale, 0.23 * scale, 0.22 * scale])
    for (const [h, r] of [
      [0.13, 1.025],
      [0.25, 0.89],
      [1.33, 0.615],
      [1.42, 0.604],
    ]) {
      f.add(
        m.gold,
        new T.TorusGeometry(r, 0.024, 6, 48),
        at(0, 62.21 + h),
        [scale, scale, scale],
        new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), Math.PI / 2),
      )
    }
    for (const x of [23.44, 28.56])
      for (const d of [-1.45, 1.45]) f.line(m.ivory, [side * x, 58, z + d], [side * x, 69, z + d], 0.234)
  }
}
