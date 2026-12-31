import type { Ground } from './ground'
import { undergroundRoute } from './below'
import { route, cityStarts } from './route'
import { footpath, type Point } from './path'
import { stairTrack, stairX, stairZ, liftX, liftZ } from './ascent'
import { bridge, gallery, turns } from './levels'

export interface Destination {
  name: string
  index: number
  point: Point
  height: number
  street?: string
}
export const cityDestinations: Destination[] = Object.entries(cityStarts).map(([street, [name, x, z]]) => ({
  name,
  street,
  point: [x, z],
  index: 11,
  height: 0,
}))
const place = (i: number): Destination => ({
  name: route[i][0],
  index: i,
  point: [route[i][1][0], route[i][1][2]],
  height: i === 12 ? gallery : 0,
})
export function tower(side: number): Destination {
  return {
    name: 'Turm · ' + (side > 0 ? 'Geburt' : 'Passion'),
    index: 13,
    point: [26 * side, -60],
    height: bridge,
  }
}
export const destinations: Destination[] = [
  tower(1),
  tower(-1),
  place(12),
  place(14),
  place(0),
  place(1),
  place(2),
  place(3),
  place(4),
  place(7),
  place(5),
  place(6),
  { name: 'Garten am Teich', index: 8, point: [68.5, -60], height: 0 },
  { name: 'Plaça de Gaudí', index: 8, point: [95.6, -63.4], height: 0 },
]
export type Leg = { x: number; z: number; h: number; kind: 'walk' | 'steps' | 'lift' }
export const walkingSpeed = { walk: 2.32, steps: 1.58 }

export function journeyStats([x, z]: Point, h: number, legs: Leg[]) {
  let metres = 0, seconds = 0
  for (const leg of legs) {
    const length = Math.hypot(leg.x - x, leg.z - z, leg.h - h)
    metres += length
    seconds += leg.kind === 'lift' ? rideTime : length / walkingSpeed[leg.kind]
    x = leg.x
    z = leg.z
    h = leg.h
  }
  return { metres, seconds }
}

export function journey(start: Point, h: number, dest: Destination, bounds: Ground): Leg[] | null {
  if (h < 0 || dest.height < 0) return undergroundRoute(start, h, dest, (p, y, d) => journey(p, y, d, bounds))
  const legs: Leg[] = []
  const side = Math.sign(start[0])
  let p = start
  let valid = true
  function add(q: Point, height: number, kind: Leg['kind']) {
    if (Math.hypot(q[0] - p[0], q[1] - p[1], height - h) > 0.00001)
      legs.push({ x: q[0], z: q[1], h: height, kind })
    p = q
    h = height
  }
  function floor(end: Point) {
    const path = footpath(p, end, bounds, h)
    if (!path) valid = false
    else for (const q of path) add(q, h, 'walk')
  }
  const towerStair = Math.hypot(Math.abs(p[0]) - stairX, p[1] - stairZ) < 2.35
  const choirStair = Math.hypot(p[0] - 19, p[1] + 4) < 2.56
  function spiral(top: number, track: (v: number) => Point) {
    const y = h
    const n = Math.ceil(Math.abs(top - y) * 14)
    add(track(y), y, 'steps')
    for (let i = 1; i <= n; i++) {
      const a = i === n ? top : y + ((top - y) * i) / n
      add(track(a), a, 'steps')
    }
  }
  const fromTower = h === bridge || towerStair
  const sameTower = dest.height === bridge && Math.sign(dest.point[0]) === side
  if ((h === bridge && !sameTower) || (towerStair && h > 0 && h < bridge)) {
    const [x, z] = stairTrack(bridge, side)
    if (h === bridge) floor([x, z + 0.4])
    spiral(0, (v) => stairTrack(v, side))
    add([p[0], stairZ + 2.56], 0, 'walk')
  }
  if (!fromTower && (h > 0 || choirStair) && h < bridge) {
    if (h !== gallery || dest.height !== gallery || choirStair) {
      if (h === gallery && !choirStair) floor([19, -6.7])
      const top = dest.height === gallery ? gallery : 0
      spiral(top, choir)
      add([19, -6.72], top, 'walk')
    }
  }
  if (h === 0 && dest.height === bridge) {
    const x = Math.sign(dest.point[0]) * liftX
    floor([x, liftZ - 2.15])
    add([x, liftZ - 2.15], bridge, 'lift')
  } else if (h === 0 && dest.height === gallery) {
    floor([19, -6.72])
    spiral(gallery, choir)
    add([19, -6.72], gallery, 'walk')
  }
  floor(dest.point)
  return valid ? legs : null
}
function choir(h: number): Point {
  const a = (2 * Math.PI * turns * h) / gallery - Math.PI / 2
  return [19 + 1.86 * Math.cos(a), -4 + 1.86 * Math.sin(a)]
}

// Time phases are shared by the eye, cabin and both pairs of doors.
// The camera never crosses a closed gate and the cabin only moves when shut.
export const rideTime = 23
export function ride(t: number) {
  const ease = (lo: number, hi: number) => {
    const v = Math.min(1, Math.max(0, (t - lo) / (hi - lo)))
    return v * v * (3 - 2 * v)
  }
  const open = ease(0.5, 1.48) - ease(3.29, 4.24) + ease(19.06, 20.02) - ease(22, 23)
  const z = liftZ - 2.15 + 2.24 * (ease(1.53, 3.23) - ease(20.09, 21.91))
  const yaw = Math.PI * (1 - ease(3.17, 5.33))
  const q = Math.min(14.6, Math.max(0, t - 4.34))
  // Two seconds of acceleration and braking, constant speed between.
  const y = q <= 2 ? (q * q) / 4 : q >= 12.6 ? 12.6 - (14.6 - q) ** 2 / 4 : q - 1
  return { z, open, yaw, height: q === 14.6 ? bridge : (bridge * y) / 12.6 }
}
