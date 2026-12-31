import { piece } from './pieces'
import type { Busts } from './busts'
import { cypress } from './cypress'
import { pinnacle, spire } from './pinnacles'
import { flanks } from './flanks'
import type { Stoneworks } from './stoneworks'
import { thresholds } from './threshold'
import { Masonry } from './masonry'
import { gates } from './ornament'
import { crust, porch } from './crust'
import { chevet, nave, shoulders } from './nave'
import { works } from './works'
import { bellTower, latticeTowers, towerCorbel, towerCurtain, towerFoot } from './towers'
import { summits } from './summits'
import * as T from 'three'
import { circle, Fabric, sweep, vec, type XYZ } from './fabric'
import type { Palette } from './atelier'

export const peaks: XYZ[] = [
  [0, 172.5, -60],
  [0, 138, -81],
]
for (const s of [-1, 1]) for (const t of [-1, 1]) peaks.push([10 * s, 135, -60 + 10 * t])
// Two pairs on the 7.5 m grid of the church, measured in photographs of the front.
for (const u of [-15, -7.5, 7.5, 15]) {
  const h = Math.abs(u) < 10 ? 107 : 98.5
  peaks.push([-26, h + 5, -60 + u], [26, h, -60 + u])
}
export function skyline(f: Fabric, m: Palette, entrance: Stoneworks, busts: Busts) {
  for (const _ of raise(f, m, entrance, busts));
}
/** The same work in portions, so that the loading bar can move in between. */
export function* raise(f: Fabric, m: Palette, entrance: Stoneworks, busts: Busts) {
  const previous = f.stage
  f.stage = 2010
  thresholds(f, m)
  yield
  const screen = new T.Shape()
  screen.moveTo(-15, 8)
  screen.lineTo(15, 8)
  screen.lineTo(15, 30)
  screen.lineTo(-15, 30)
  screen.closePath()
  for (const [u, h, r] of [
    [0, 18.87, 5.803],
    [-10.91, 19.213, 2.553],
    [10.91, 19.213, 2.553],
  ]) {
    const aperture = new T.Path()
    aperture.absarc(u, h, r, 0, circle, true)
    screen.holes.push(aperture)
  }
  const spandrel = new T.ExtrudeGeometry(screen, {
    depth: 1.2,
    curveSegments: 52,
    bevelEnabled: true,
    bevelSize: 0.044,
    bevelThickness: 0.045,
    bevelSegments: 3,
  })
  spandrel.translate(0, 0, -0.6)
  const enamel = [0x3f7168, 0x9d4b3b, 0xc3a05c, 0xe0d5c0, 0x466775].map(
    (color) => new T.MeshStandardMaterial({ color, roughness: 0.23, metalness: 0.24 }),
  )
  latticeTowers(f, m)
  yield
  f.atStage(2026, () => summits(f, m))
  yield
  shoulders(f, m)
  chevet(f, m)
  const shells = new Map<string, ReturnType<typeof bellTower>>()
  const corbel = towerCorbel(30.3)
  // Each bell tower can take an entire frame on a phone.
  for (let i = 6; i < peaks.length; i++) {
    const [x, H, z] = peaks[i]
    // Barnabas stands at the Mallorca end of the Nativity façade.
    f.stage = x < 0 ? 1976 : z === -45 ? 1925 : 1952
    // The inner pair of each front opens onto the bridge between the bells.
    const gap: [number, number] | undefined =
      Math.abs(z + 60) < 10 ? (x > 0 ? [55.95, 65.03] : [58.22, 68]) : undefined
    const key = H + '/' + gap
    // The outer towers stand on the corner of the walls, above the last window.
    const corner = Math.abs(z + 60) > 10
    const shell = shells.get(key) ?? bellTower(H - spire, gap, corner ? 30.3 : 26, corner ? [40, 51] : [43.5, 54.8])
    shells.set(key, shell)
    // The open side of the bell chamber faces the bridge.
    const a = Math.PI / 12 + (z > -60 ? Math.PI : 0)
    f.add(m.quarry, shell.wall, [x, 0, z], [1, 1, 1], a)
    f.add(m.shade, shell.dark, [x, 0, z], [1, 1, 1], a)
    if (corner) f.add(m.quarry, corbel, [x, 0, z], [1, 1, 1], z > -60 ? 0 : Math.PI)
    pinnacle(f, m, x, H - spire, z, H, i)
    // Short bridges tie each pair together.
    if (x > 0) f.stage = 1952
    if (corner)
      for (const [y, w] of [[62.6, 2.1], [72.6, 1.7]])
        f.box(m.quarry, [x, y, z + (z > -60 ? -3.75 : 3.75)], [w, 1.1, 4.4])
    yield
  }
  f.stage = 2010
  const finial = sweep(
    new T.LineCurve3(vec(0, 0, 0), vec(0, 11, 0)),
    24,
    36,
    (v, a) => (1 - v * 0.94) * 1.23 * (1 + 0.11 * Math.sin(6 * a)),
  )
  nave(f, m)
  yield
  works(f, m)
  yield
  for (let i = 0; i <= 10; i++)
    for (const s of [-1, 1]) {
      f.add(m.palestone, finial, [s * 22.5, 27, -7.5 * i])
      for (let j = 0; j < 11; j++)
        f.jewel(
          enamel[(i + j) % 5],
          [s * 22.5 + 0.36 * Math.sin(j * 2.4), 37 + j * 0.14, -7.5 * i + 0.36 * Math.cos(j * 2.4)],
          [0.34, 0.42, 0.34],
        )
    }
  // Raised roof ribs and lanterns over the side aisles.
  const lantern = new T.CylinderGeometry(0.82, 1.76, 1.66, 8)
  for (const s of [-1, 1])
    for (let j = 0; j < 6; j++) {
      const z = -3.75 - 7.5 * j
      for (const x of [11.25, 18.75]) {
        const X = s * x
        f.add(m.blocks, lantern, [X, 31.66, z])
        f.jewel(m.east, [X, 32.5, z], [0.83, 0.54, 0.83])
        for (let i = 0; i < 8; i++) {
          const a = (i * circle) / 8
          f.line(m.ivory, [X + Math.cos(a) * 3.76, 30.95, z + Math.sin(a) * 3.76], [X, 32.7, z], 0.16)
        }
      }
      f.arch(m.ivory, [s * 22.5, 30, z], [s * 7.5, 43, z], [s * 11, 31, z], 0.36)
    }
  const figures: T.BufferGeometry[] = []
  for (let i = 0; i < 8; i++) {
    figures.push(piece<T.BufferGeometry>('attendant/' + i))
  }
  for (const face of [-1, 0, 1]) {
    f.stage = face === 1 ? 1925 : face === -1 ? 1976 : 2010
    const a = (face * Math.PI) / 2
    const p = (x: number, y: number, d: number): XYZ => [
      face * (30 + d) + Math.cos(a) * x,
      y,
      face ? -60 - face * x : d,
    ]
    const masonry = face === 1 ? m.blocks : face ? m.quarry : m.palestone
    f.add(masonry, spandrel, p(0, 0, 0), [1, 1, 1], a)
    for (const s of [-1, 1]) {
      if (face === 1) {
        f.box(masonry, p(9.13 * s, 4, 0), [11.74, 8.01, 1.4], a, true)
        continue
      }
      const wall = new Masonry()
      wall.block(9.13 * s, 0, 0, 11.74, 8.01, 1.4)
      f.add(masonry, wall.geometry('Portalwand / ' + face + s, 20), p(0, 0, 0), [1, 1, 1], a)
      const [x, , z] = p(9.13 * s, 0, 0)
      f.solid(x, z, face ? 1.4 : 11.74, face ? 11.74 : 1.4)
    }
    if (face !== 1) continue
    f.stage = 2010
    gates(f, m, p)
    f.stage = 1925
    f.atStage(1976, () => entrance(f, m, p, a))
    crust(f, m, p, figures)
    f.add(m.quarry, towerCurtain(), p(0, 0, 0), [1, 1, 1], a)
    const high = towerFoot(14),
      low = towerFoot(0)
    for (const u of [-15, -7.5, 7.5, 15]) f.add(m.quarry, Math.abs(u) < 10 ? high : low, p(u, 0, -4), [1, 1, 1], a)
    for (const s of [-1, 1]) {
      const [x, , z] = p(3.8 * s, 0, 5)
      f.solid(x, z, 1.74, 1.74)
      // The crust reaches the pavement between the porches and at both corners.
      for (const [from, to] of [
        [4.4, porch - 1.5],
        [porch + 1.5, 16.5],
      ]) {
        const c = p((s * (from + to)) / 2, 0, 2.3)
        f.solid(c[0], c[2], 4.4, to - from)
      }
    }
    f.stage = 1976
    for (const x of [-porch, 0, porch]) {
      if (x) f.box(m.iron, p(x, 2.8, 0.75), [3.2, 5.6, 0.33], a)
      f.add(m.carved, piece<T.BufferGeometry>(x === 0 ? 'nativity' : x < 0 ? 'flight' : 'visitation'), p(x, 13.46, 3.5), [1, 1, 1], a)
    }
    yield
    cypress(f, m, (x, y, d) => p(x, y + 29.3, d - 1.6))
  }
  yield
  f.atStage(2010, () => flanks(f, m))
  f.stage = previous
}
