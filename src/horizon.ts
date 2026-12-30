import { buildNow } from './build'
import * as T from 'three'
import { seed, circle, type XYZ } from './fabric'
import { District, districtMesh, urbanHorizon } from './districts'
import { landmarkBases } from './landmarks'

import { tibidabo, antenna, surface, beach, columns, rows, vertexHeight, quay, onQuay, north, regions, width } from './land'
import type { Ground } from './ground'
const { sin, cos, max, pow } = Math
export function horizon(ground?: Ground, street?: T.Material) {
  return buildNow(buildHorizon(ground, street))
}

export function* buildHorizon(ground?: Ground, street?: T.Material) {
  const meshes: T.InstancedMesh[] = []
  const rng = seed(51249)
  const roofs = [0xc48c68, 0x98785b, 0x806759, 0xac9888, 0x846962, 0x736e66].map((c) => new T.Color(c))
  const pick = (palette: T.Color[]) => palette[Math.floor(rng() * palette.length)]
  // The grid stores each colour immediately. Reuse one interpolated
  // colour across all strips instead of converting two sRGB values per vertex.
  const earth = new T.Color(0x6e7355), forest = new T.Color(0x324433)
  const sand = new T.Color(0xe4c69e), color = new T.Color()
  for (let region = -regions; region < regions; region++) {
    const nx = columns, nz = rows
    const count = (nx + 1) * (nz + 1)
    // The grid size is known. Write straight into the final geometry buffers.
    const position = new T.BufferAttribute(new Float32Array(count * 3), 3)
    const tint = new T.BufferAttribute(new Float32Array(count * 3), 3)
    const uv = new T.BufferAttribute(new Float32Array(count * 2), 2)
    const paved = new Uint8Array(count)
    let roadSize = 0
    for (let i = 0; i <= nx; i++) {
      const x = (region + i / nx) * width
      const coast = beach(x)
      for (let k = 0; k <= nz; k++) {
        const z = -north + ((north + coast) * k) / nz
        const y = vertexHeight(x, z, coast)
        const tone = 0.31 + 0.33 * rng() + 0.15 * cos(z * 0.0051 + x * 0.0018)
        const a = i * (nz + 1) + k
        const shade = k === nz ? sand : color.lerpColors(earth, forest, tone)
        position.setXYZ(a, x, y, z)
        tint.setXYZ(a, shade.r, shade.g, shade.b)
        uv.setX(a, 2)
        if (street && i && k && k < nz && Math.abs(x) < 3850 && z > -2680 && y < 2) {
          paved[a] = 1
          roadSize += 6
        }
      }
    }
    // The road and terrain partition the same grid. Preserve triangle order
    // within each surface, with independent normals at the street boundary.
    const Index = count <= 65535 ? Uint16Array : Uint32Array
    const soil = new Index(nx * nz * 6 - roadSize)
    const roads = new Index(roadSize)
    let s = 0, r = 0
    for (let i = 1; i <= nx; i++) {
      for (let k = 1; k <= nz; k++) {
        const a = i * (nz + 1) + k
        const idx = paved[a] ? roads : soil
        const j = paved[a] ? r : s
        idx[j] = idx[j + 5] = a - nz - 2
        idx[j + 1] = a - nz - 1
        idx[j + 2] = idx[j + 3] = a
        idx[j + 4] = a - 1
        if (paved[a]) r += 6
        else s += 6
      }
    }
    const land = new T.BufferGeometry()
    land.name = 'Litoral / Relieve ' + region
    land.setAttribute('position', position)
    land.setAttribute('color', tint)
    land.setAttribute('uv', uv)
    land.setIndex(new T.BufferAttribute(soil, 1))
    meshes.push(districtMesh(land))
    if (roadSize && street) {
      const road = new T.BufferGeometry()
      road.name = 'Litoral / Carrers ' + region
      road.setAttribute('position', position)
      road.setAttribute('uv', uv)
      road.setIndex(new T.BufferAttribute(roads, 1))
      road.computeVertexNormals()
      meshes.push(new T.InstancedMesh(road, street, 1))
    }
    yield
  }
  meshes.push(...(yield* urbanHorizon(ground)))
  yield
  const tower = new District()
  // A laminated oval crown. The red-to-blue shading follows the double skin.
  const x = 1221,
    z = 1082
  const latitude = (v: number) => pow(max(0.000005, 1 - pow(v, 4.168)), 0.479)
  const globe = (u: number, v: number, r = 0): XYZ => [
    x + (22.3 * latitude(v) + r) * cos(u),
    144 * v,
    z + (19.1 * latitude(v) + r) * sin(u),
  ]
  const skin = new T.Color(0x904834),
    top = new T.Color(0x317493)
  const zinc = new T.Color(0xa6b3ac),
    charcoal = new T.Color(0x425860),
    steel = new T.Color(0x708993)
  const sectors = 64,
    span = sectors + 1,
    levels = 56
  for (let k = 0; k <= levels; k++) {
    const v = sin(((k / levels) * Math.PI) / 2)
    for (let side = 0; side <= sectors; side++) {
      const u = (side / sectors) * circle
      const hue = skin.clone().lerp(top, T.MathUtils.smoothstep(v, 0.087, 0.81))
      const a = tower.vertex(globe(u, v), hue, 3, v, 0.755 + 0.385 * rng())
      if (k && side) tower.idx.push(a - span - 1, a - 1, a, a, a - span, a - span - 1)
    }
  }
  // Split the brise-soleil around the shoulder. At the crown it
  // contracts with the glazing radius, without crossing its neighbours.
  for (let k = 1; k <= 36; k++) {
    const v = k / 37
    const tint = k < 13 ? new T.Color(0x997159) : k < 22 ? steel : zinc
    for (let j = 0; j < sectors; j++) {
      const a = (circle * j) / sectors,
        b = (circle * (j + 1)) / sectors
      const wall = rng() > 0.17 ? tint : charcoal
      tower.quad(
        globe(a, v + 0.0034, 0.48),
        globe(b, v + 0.0034, 0.48),
        globe(b, v, 0.48),
        globe(a, v, 0.48),
        wall,
      )
    }
  }
  // Twin towers by the marina.
  const marina = [
    [-732, 2480, 148],
    [-591, 2464, 142],
    [2180, 1700, 113],
    [2380, 1930, 93],
    [2692, 2091, 108],
  ]
  meshes.push(...landmarkBases(marina, ground))
  yield
  for (const [u, d, h] of marina) {
    const cladding =
      u === -732 ? new T.Color(0x537783) : u === -591 ? new T.Color(0x979493) : new T.Color(0x73838b)
    const angle = 0.131
    const facade = (s: number, t: number, y: number): XYZ => [
      u + s * cos(angle) - t * sin(angle),
      y,
      d + t * cos(angle) + s * sin(angle),
    ]
    tower.building(u, d, 18, 17, 10.24, h, cladding, pick(roofs), angle, 4)
    tower.building(u + 3, d, 9, 11, h - 0.074, h + 4, steel, charcoal, angle, 0)
    for (const side of [-1, 1]) {
      for (const face of [-1, 1]) {
        const p = facade(17.3 * side, 16.7 * face, 0)
        tower.building(p[0], p[2], 1.26, 1.18, 10, h + 2.71, zinc, zinc, angle, 0)
      }
      for (let j = 0; j < 4; j++) {
        const base = 12 + j * ((h - 12) / 4)
        const a = facade(16.61 * side, -17.21, base)
        const b = facade(-16.61 * side, -17.21, base + (h - 12) / 4)
        const offset = (p: XYZ, y: number): XYZ => [p[0], p[1] + y, p[2]]
        if (u === -732) tower.quad(a, b, offset(b, 1.12), offset(a, 1.12), zinc)
        tower.quad(
          facade(side * 18.22, 16.82, base),
          facade(side * 18.22, -16.82, base),
          facade(side * 18.22, -16.82, base + 1.07),
          facade(side * 18.22, 16.82, base + 1.07),
          zinc,
        )
      }
    }
    if (u === -591)
      for (let k = 0; k < 33; k++) {
        const y = 12 + (k * (h - 12)) / 33
        tower.quad(
          facade(18, -17.42, y),
          facade(-18, -17.42, y),
          facade(-18, -17.42, y + 0.92),
          facade(18, -17.42, y + 0.92),
          charcoal,
        )
      }
  }
  // Swept sail on a narrow spit of land near the harbour.
  tower.building(
    quay.x,
    quay.z,
    quay.w,
    quay.d,
    -33,
    quay.height,
    new T.Color(0x997e67),
    pick(roofs),
    quay.yaw,
    0,
    false,
  )
  // Approach the mole over its broad inland end. The exposed edges stand
  // up to twelve metres above the sand, with a parapet at the drop.
  const deck = (u: number, v: number, w: number, d: number, bottom: number, top: number, color: T.Color) => {
    const c = cos(quay.yaw),
      s = sin(quay.yaw)
    tower.building(
      quay.x + c * u - s * v,
      quay.z + s * u + c * v,
      w,
      d,
      bottom,
      top,
      color,
      zinc,
      quay.yaw,
      0,
      bottom <= 0,
    )
  }
  deck(0, quay.d - 0.4, quay.w, 0.38, -0.1, 0.83, steel)
  for (const side of [-1, 1]) {
    const start = side < 0 ? -430 : -210
    const rail = side * (quay.w - 0.4)
    deck(rail, (quay.d + start) / 2, 0.38, (quay.d - start) / 2, -0.1, 0.83, steel)
    deck(rail, (quay.d + start) / 2, 0.44, (quay.d - start) / 2, 0.82, 0.95, zinc)
    for (let t = start; t < quay.d - 3; t += 24) {
      const u = side * (quay.w - 2.8)
      deck(u, t, 0.22, 0.22, -0.1, 0.72, charcoal)
      deck(u, t, 0.09, 0.09, 0.69, 5.4, charcoal)
      deck(u - side * 0.55, t, 0.69, 0.19, 5.34, 5.51, steel)
    }
  }
  heights(tower)
  if (ground) tower.footprints.place(ground)
  const shore = new District()
  for (let k = -61; k <= 61; k++) {
    const x = k * 109,
      z = beach(x)
    if (k % 3 === 0 && !onQuay(x, z - 5))
{
      // Breakwaters of tumbled blocks run out from the sand and sink into the sea.
      const stone = seed(9100 + k)
      for (let i = 0; i < 130; i++) {
        const out = i * 0.5 - 8, off = 2 * stone() - 1, wide = 4.6 - 1.2 * (out / 60)
        const s = 1.7 + 1.9 * stone()
        const top = -9.3 - Math.max(0, out - 44) * 0.12 + 0.9 * stone() - 2.2 * off * off
        shore.building(x + off * wide, z + out, s, s * (0.7 + 0.5 * stone()), -15, top - 0.6 * Math.abs(stone() - 0.5), new T.Color(0x6f6a62).multiplyScalar(0.75 + 0.5 * stone()), new T.Color(0x8b867c).multiplyScalar(0.8 + 0.4 * stone()), stone() * 3, 0, false)
      }
    }
  }
  if (ground) shore.footprints.place(ground)
  meshes.push(shore.batch('Litoral / Espigones'), tower.batch('Litoral / Torres'))
  return meshes
}

// Two silhouettes everyone in the city knows: the church on Tibidabo and the
// slender communications tower next to it.
function heights(d: District) {
  const pale = new T.Color(0xc3b8a4),
    brown = new T.Color(0x8d765d),
    white = new T.Color(0xd4d6d5),
    dark = new T.Color(0x59636a)
  {
    const { x, z } = tibidabo
    const y = surface(x, z)
    const block = (u: number, v: number, w: number, l: number, a: number, b: number, c: T.Color) =>
      d.building(x + u, z + v, w, l, y + a, y + b, c, c, 0.2, 0, false)
    block(0, 0, 34, 30, -14, 9, brown)
    block(0, 0, 21, 19, 8, 27, pale)
    for (const s of [-1, 1]) for (const t of [-1, 1]) block(s * 15, t * 14, 3.6, 3.6, 8, 36, pale)
    block(0, 0, 9.5, 9.5, 26, 44, pale)
    block(0, 0, 5.2, 5.2, 43, 55, pale)
    block(0, 0, 1.6, 1.4, 54, 62, dark)
  }
  const { x, z } = antenna
  const y = surface(x, z)
  const shaft = (r: number, a: number, b: number, c: T.Color) =>
    d.building(x, z, r, r, y + a, y + b, c, c, 0.5, 0, false)
  shaft(2.3, -8, 205, white)
  shaft(13.5, 84, 126, dark)
  for (let k = 0; k < 7; k++) shaft(15.2, 84 + k * 6.6, 85.4 + k * 6.6, white)
  shaft(1.3, 204, 262, white)
  shaft(0.6, 261, 288, dark)
}
