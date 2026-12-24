import { planting } from './botany'
import { reserveOpenings } from './below'
import { eixample } from './eixample'
import { bench, forecourt } from './forecourt'
import { approaches, lantern, planter } from './precinct'
import * as T from 'three'
import { Markings } from './markings'
import { Fabric, seed, vec } from './fabric'
import type { Palette } from './atelier'

import { foliage, grove, shore } from './garden'
export function quarter(f: Fabric, m: Palette, leaves: T.Material = foliage()) {
  reserveOpenings(f.bounds)
  const rng = seed(33)
  const paint = new Markings()
  const garden = grove(f, m, leaves)
  const { tree: planeTree, tuft } = garden
  forecourt(f, m, garden)
  approaches(f, m)
  f.box(m.pavers, [0, -0.15, -45], [88, 0.23, 128])
  f.box(m.grass, [83, -0.12, -60], [54, 0.22, 92])
  f.box(m.grass, [-72, -0.12, -60], [40, 0.22, 72])
  // Low granite kerbs hold the turf along the streets and paths.
  const kerb = (x: number, z: number, w: number, d: number) => f.box(m.granite, [x, -0.03, z], [w, 0.17, d])
  for (const [x0, x1, half, gap] of [[56, 110, 46, 17.9], [-92, -52, 36, 5.9]]) {
    for (const s of [-1, 1]) {
      kerb((x0 + x1) / 2, -60 + s * (half + 0.07), x1 - x0 + 0.44, 0.22)
      for (const x of [x0 - 0.11, x1 + 0.11]) {
        const open = x0 > 0 && x > 100 ? 0 : gap
        kerb(x, -60 + (s * (half + open)) / 2, 0.22, half - open)
      }
    }
  }
  const lakeX = 82,
    lakeZ = -60,
    radiusX = 12,
    radiusZ = 18
  // Fit the solid area to the ellipse. Each centred rectangle spans four
  // arcs, using the wider end on both axes to keep water out of the path.
  const slices = 32,
    arc = Math.PI / (2 * slices),
    rim = 0.32
  for (let i = 0; i < slices; i++)
    f.solid(
      lakeX,
      lakeZ,
      2 * (radiusX + rim) * Math.cos(i * arc),
      2 * (radiusZ + rim) * Math.sin((i + 1) * arc),
    )
  const basin = new T.CircleGeometry(1, 72)
  const flat = new T.Quaternion().setFromAxisAngle(vec(1, 0, 0), -Math.PI / 2)
  f.add(
    new T.MeshStandardMaterial({ name: 'lake', color: 0x25534a, roughness: 0.16 }),
    basin,
    [lakeX, 0.002, lakeZ],
    [radiusX, radiusZ, 1],
    flat,
  )
  shore(f, m, tuft)
  planeTree(93, -73, 14.3, true)
  planeTree(94, -37, 13.7, true)
  for (let i = 0; i < 124; i++) {
    const x = 58 + rng() * 41,
      z = -60 + (i % 2 ? 1 : -1) * (21.7 + rng() * 9)
    tuft([x, 0.29, z], 1.24 + rng() * 1.54, 8)
  }
  for (const s of [-1, 1]) {
    for (let i = -4; i <= 5; i++) {
      if (i !== 0) {
        // No trees among the leaning columns of the Passion front.
        const height = 7 + rng() * 5
        if (s > 0 || Math.abs(i) > 2) planeTree(39 * s, -60 + 11 * i, height)
      }
      if (Math.abs(i) > 2) planeTree(75 * s, -60 + 10 * i, 8 + rng() * 5)
    }
    for (let i = -12; i <= 12; i++) {
      const x = i * 6,
        z = -45 + x
      if (Math.abs(z + 60) > 4.7 && !(s > 0 && Math.abs(z + 60) < 18.5) && Math.abs(x) < 64)
        paint.stripe(s * 49, z, 0.13, 2.8)
      if (Math.abs(x) < 44 && Math.abs(x) > (s > 0 ? 11 : 4))
        paint.stripe(x, -45 + s * 70, 2.8, 0.13)
    }
    for (const j of [-3, -2, 2, 3]) {
      lantern(f, m, s * 36, -60 + j * 13, 0)
      bench(f, m, s * 36, -58 + j * 13, j > 0 ? 1 : -1)
    }
    bench(f, m, -56.08, -60 + s * 3.812, s)
    bench(f, m, -71.535, -60 + s * 3.872, s)
    bench(f, m, s * 10.725, 15.634, 1)
    bench(f, m, s * 7.28, 22.43, 1)
    bench(f, m, s * 6.79, 28.61, -1)
  }
  // Avenues, medians and aligned pavement on the two squares.
  for (const s of [-1, 1]) {
    f.box(m.pavers, [s * 83, -0.134, -43], [56, 0.18, 116])
    for (let i = -10; i <= 10; i++) {
      const z = -45 + 6 * i
      if (Math.abs(z + 60) > 4.7) paint.stripe(s * 113, z, 0.13, 2.65)
    }
    for (let j = -5; j <= 5; j++) {
      if (Math.abs(j) > 1) {
        const x = s * 108,
          z = -60 + j * 8
        planeTree(x, z, 7 + rng() * 3)
      }
    }
    for (let j = -6; j <= 6; j++) {
      const x = j * 8
      if (s > 0 && Math.abs(j) > 1) {
        const row = Math.sign(x) * Math.min(42, Math.abs(x))
        planeTree(row, -107, 6 + rng() * 4)
        if (Math.abs(x) === 16) planter(f, m, garden, row, 15, 6 + rng() * 4)
        else planeTree(row, 15, 6 + rng() * 4)
      }
      for (let k = -3; k <= 3; k++) {
        if ((j === 0 && s < 0) || Math.abs(j) === 6) {
          paint.stripe(x + k * 0.87, -45 + s * 70, 0.47, 11.644)
        }
      }
    }
    for (let k = -4; k <= 4; k++) {
      if (s < 0) paint.stripe(-48, -60 + k * 0.74, 3.91, 0.38)
      paint.stripe(s * 113.25, -60 + k * 0.74, 4.39, 0.38)
    }
  }
  // A staggered planting in the two gardens seen through the open portals.
  // Keep the pedestrian axes, including the opposite exits, clear.
  for (const [x, z, h] of [
    [-56, -67.21, 14.22],
    [-65, -47.3, 16.88],
    [-72, -67.41, 12.81],
    [-84, -67.74, 15.69],
    [-89, -52.99, 18.66],
    [-78, -43.21, 11.21],
    [-7.984, 24.607, 13.6],
    [7.86, 25.715, 12.95],
    [-5.611, 30.913, 14.19],
  ])
    planter(f, m, garden, x, z, h)
  planting(f, m)
  paint.lay(f, m, 'Zebrastreifen')
  eixample(f, m)
}
