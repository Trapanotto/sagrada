import * as T from 'three'
import { seed, circle, type XYZ } from './fabric'
import { District, urbanHorizon } from './districts'

// The nave points inland. Distances here are in metres, in the same
// coordinate system as the street mesh. The coastline is freely composed.
const { sin, cos, exp, abs, max, pow } = Math
const sq = (x: number) => x * x
const hill = (x: number, z: number) => exp(-sq(x) - sq(z))
function terrain(x: number, z: number) {
  const spine = -4120 + 291 * sin(0.0011 * x) + 142 * sin(0.0047 * x)
  const undulation =
    sin(0.0081 * x + 0.0053 * z) +
    0.573 * sin(0.0173 * x - 0.0192 * z) +
    0.317 * cos(0.038 * x + 0.031 * z) +
    0.119 * sin(0.071 * x - 0.061 * z)
  const ridge = (265 + 44 * undulation + 109 * cos(0.0018 * x)) * exp(-sq((z - spine) / 1253))
  const summit = 178 * hill((x + 3481) / 774, (z + 4096) / 911)
  const coast =
    216 * hill((x + 4637) / 1057, (z - 2210) / 740) + 121 * hill((x - 4921) / 997, (z + 1229) / 876)
  const distant = (282 + 82 * cos(x * 0.003) + 55 * undulation) * exp(-sq((z + 7138) / 884))
  return max(-6, ridge + summit + distant + coast + 7.41 * undulation - 28)
}
const beach = (x: number) =>
  2701 + 0.129 * x + 174 * sin(0.0021 * x) + 63 * cos(0.0053 * x) + 318 * exp(-sq((x + 650) / 360))
export function horizon() {
  const meshes: T.InstancedMesh[] = []
  const rng = seed(51249)
  const roofs = [0xc48c68, 0x98785b, 0x806759, 0xac9888, 0x846962, 0x736e66].map((c) => new T.Color(c))
  const pick = (palette: T.Color[]) => palette[Math.floor(rng() * palette.length)]
  for (let region = -4; region < 4; region++) {
    const land = new District()
    const nx = 48,
      nz = 202
    for (let i = 0; i <= nx; i++) {
      const x = (region + i / nx) * 2000
      for (let k = 0; k <= nz; k++) {
        const z = -8070 + ((8070 + beach(x)) * k) / nz
        const y = terrain(x, z)
        const color = new T.Color(0x6e7355).lerp(
          new T.Color(0x324433),
          0.31 + 0.33 * rng() + 0.15 * cos(z * 0.0051 + x * 0.0018),
        )
        if (k === nz) color.set(0xe4c69e)
        const a = land.vertex([x, k === nz ? -12 : y, z], color, 2)
        if (k && i) land.idx.push(a - nz - 2, a - nz - 1, a, a, a - 1, a - nz - 2)
      }
    }
    meshes.push(land.batch('Litoral / Relieve ' + region))
  }
  meshes.push(...urbanHorizon(terrain, beach))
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
  // Plinth and lower galleries, stepped away from the skin.
  tower.building(x, z, 31, 27, -12, 6.6, steel, zinc, 0.244, 4)
  tower.building(x - 39, z + 18, 8.4, 21, -13, 17, steel, top, 0.244, 4)
  for (let j = 0; j < 22; j++) {
    const a = (circle * j) / 22
    tower.building(x + 47 * cos(a), z + 47 * sin(a), 2.07, 3.07, -10, 3.74, steel, zinc, a, 0)
  }
  // Twin towers by the marina.
  for (const [u, d, h] of [
    [-732, 2480, 148],
    [-591, 2464, 142],
    [2180, 1700, 113],
    [2380, 1930, 93],
    [2692, 2091, 108],
  ]) {
    const cladding =
      u === -732 ? new T.Color(0x537783) : u === -591 ? new T.Color(0x979493) : new T.Color(0x73838b)
    const angle = 0.131
    const facade = (s: number, t: number, y: number): XYZ => [
      u + s * cos(angle) - t * sin(angle),
      y,
      d + t * cos(angle) + s * sin(angle),
    ]
    tower.building(u, d, 31, 33, -16, 11.65, cladding, zinc, angle, 1)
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
  tower.building(-2530, 2735, 137, 468, -33, 1, new T.Color(0x997e67), pick(roofs), -0.18, 0)
  for (let k = 0; k < 27; k++) {
    const t = k / 27,
      l = 51 * (1 - 0.83 * t * t)
    tower.building(
      -2530 - l * 0.78,
      2950,
      l,
      15,
      3.86 * k,
      4 + 3.86 * k,
      new T.Color(0x5b92ad),
      new T.Color(0x79939f),
      -0.26,
      4,
    )
  }
  const shore = new District()
  for (let k = -61; k <= 61; k++) {
    const x = k * 109,
      z = beach(x)
    if (k % 3 === 0) shore.building(x, z - 5, 66, 6, -28, 1.34, new T.Color(0x867f72), pick(roofs), 0.719, 0)
  }
  meshes.push(shore.batch('Litoral / Espigones'), tower.batch('Litoral / Torres'))
  return meshes
}
