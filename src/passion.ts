import { add, Chisel, frame, heading, mix, unit, type Frame } from './chisel'
import { engrave } from './letters'
import { foot, hand, head, person } from './subirachs'
import type { XYZ } from './fabric'

const { sin, cos, PI, sqrt, max, min, abs } = Math

/**
 * The twelve scenes of the Passion front, after Josep Maria Subirachs. They
 * are read in an S: along the pavement to the right, back in the middle row
 * and to the right again at the top. Coordinates: x to the visitor's right,
 * z out of the wall, metres.
 */
export const floors = { low: 2.3, side: 10.8, centre: 13, upper: 17.2, cross: 19.4 }
const bump = (u: number, c: number, w: number, h: number) => h * sqrt(max(0, 1 - ((u - c) / w) ** 2))
/** Outer face of the wall below the canopy: two shafts on each side of three niches. */
export function wallFace(u: number, y: number) {
  const a = abs(u)
  // The lower part of the central niche steps forward to frame the doors.
  const recess = a < 7 && y < 12.4 ? 1.95 : 1.1
  return max(recess, 0.35 + bump(a, 7.2, 3.3, 2.75), 0.15 + bump(a, 16.9, 2.7, 2.6))
}
interface Ledge {
  /** How far both ends hang below the middle. */
  peak?: number
  /** Rise per metre to the right. */
  tilt?: number
  /** Where the edge comes forward most, 0 to 1. */
  point?: number
}
/** Height of a ledge above the pavement at one place. */
const level = (x0: number, x1: number, y: number, { peak = 0, tilt = 0, point = 0.5 }: Ledge) => (x: number) => {
  const t = (x - x0) / (x1 - x0)
  return y + tilt * (x - (x0 + x1) / 2) - peak * (t < point ? (point - t) / point : (t - point) / (1 - point))
}
/**
 * Below each scene the wall itself folds out to a thin edge, broken like a gable.
 * Under it a few broad facets run back into the wall like the rays of a star.
 */
function shelf(c: Chisel, x0: number, x1: number, reach: number, y: number, drop: number, form: Ledge = {}) {
  const { point = 0.5 } = form
  const height = level(x0, x1, y, form)
  const stone = c.stone
  const front = (t: number) => reach * (1 - 0.42 * abs(t - point) / max(point, 1 - point))
  const lip = (t: number, down = 0, back = 0): XYZ => {
    const x = x0 + (x1 - x0) * t
    return [x, height(x) - down, front(t) - back]
  }
  const thick = 0.13
  const stops = [0, point * 0.5, point, point + (1 - point) * 0.5, 1]
  // Blocks lie diagonally in the facets, so their joints cross like a net.
  const facet = (a: XYZ, b: XYZ, d: XYZ, shade: number) => {
    const put = (p: XYZ) => stone.vertex(p, 60 + 0.7 * (p[0] + p[1]) + 0.4 * p[2], 30 + 0.7 * (p[1] - p[0]) + 0.4 * p[2], shade)
    stone.triangle(put(a), put(b), put(d))
  }
  for (let i = 0; i < 4; i++) {
    const [a, b] = [stops[i], stops[i + 1]]
    const wall = (t: number): XYZ => [lip(t)[0], lip(t)[1], 0.9]
    stone.quad(lip(a), lip(b), wall(b), wall(a), 1)
    stone.quad(lip(a, thick), lip(b, thick), lip(b), lip(a), 1.06)
    stone.quad(lip(a, thick), lip(b, thick), lip(b, thick + 0.05, 0.35), lip(a, thick + 0.05, 0.35), 0.86)
  }
  const at = (t: number, down: number, z: number): XYZ => {
    const p = lip(t)
    return [p[0], p[1] - down, z]
  }
  const edge = stops.map((t) => lip(t, thick + 0.05, 0.35))
  const deep = max(1, reach - 1)
  const ridge = at(point, drop * 0.5, 0.95 + deep * 0.2)
  const folds = [at(point * 0.42, drop * 0.36, 0.95 + deep * 0.36), at(point + (1 - point) * 0.58, drop * 0.36, 0.95 + deep * 0.36)]
  const foot = [at(0, drop * 0.45, 0.8), at(point * 0.55, drop * 0.86, 0.85), at(point, drop * 1.25, 0.85), at(point + (1 - point) * 0.45, drop * 0.86, 0.85), at(1, drop * 0.45, 0.8)]
  facet(edge[0], edge[1], folds[0], 1); facet(edge[1], edge[2], folds[0], 0.9)
  facet(edge[2], ridge, folds[0], 0.98)
  facet(edge[2], folds[1], ridge, 0.93); facet(edge[2], edge[3], folds[1], 1.02); facet(edge[3], edge[4], folds[1], 0.92)
  facet(edge[0], folds[0], foot[0], 0.94); facet(folds[0], foot[1], foot[0], 1.02)
  facet(folds[0], ridge, foot[1], 0.9); facet(ridge, foot[2], foot[1], 1)
  facet(ridge, foot[3], foot[2], 0.94); facet(folds[1], foot[3], ridge, 1.02)
  facet(folds[1], foot[4], foot[3], 0.92); facet(edge[4], foot[4], folds[1], 1)
}
/** A dark cleft in the wall behind the figures. */
function cleft(c: Chisel, x: number, y: number, w: number, h: number, z: number) {
  c.hollow(() => c.loft([[[x - w / 2, y, z], [x + w / 2, y, z], [x + w * 0.4, y + h, z], [x - w * 0.25, y + h * 0.93, z]]], 1))
  for (const s of [-1, 1]) c.limb([[x + s * w * 0.6, y, z], [x + s * w * 0.52, y + h * 1.02, z]], [[0.2, 0.3], [0.12, 0.2]], [1, 0, 0], { n: 5 })
  c.limb([[x - w * 0.62, y + h * 0.98, z], [x + w * 0.62, y + h * 1.05, z]], [[0.16, 0.3], [0.13, 0.26]], [0, 1, 0], { n: 5 })
}
/** Rock below the lower scenes, only split and never dressed. */
function plinth(c: Chisel, x0: number, x1: number, z: number, y: number) {
  const noise = (a: number, b: number) => {
    const v = sin(a * 127.1 + b * 311.7 + x0 * 7) * 43758.5453
    return v - Math.floor(v)
  }
  const width = x1 - x0
  // Four or five boulders side by side, with open cracks between them.
  const count = Math.round(width / 1.25)
  for (let b = 0; b < count; b++) {
    const a0 = x0 + (width * b) / count + 0.09 * (noise(b, 1) - 0.5),
      a1 = x0 + (width * (b + 1)) / count + 0.09 * (noise(b + 1, 1) - 0.5)
    const out = z + 0.5 * noise(b, 2) - 0.08
    const nu = 9, nv = 16
    const top = y + 0.02
    c.sheet(nu, nv + 2, (u, _, i, j) => {
      const x = a0 + (a1 - a0) * u
      if (j > nv) return [x, top - (j === nv + 1 ? 0 : 0), j === nv + 1 ? out - 0.25 : 0.7]
      const v = j / nv
      const rim = min(u, 1 - u) < 0.01 ? 0.1 + 0.08 * noise(b, j) : 0
      // Broken layers: rough steps in the height, chips across them.
      const layer = 0.26 * noise(b, Math.floor(v * 3.2) + 5) - 0.1
      const chip = 0.24 * (noise(i + 9 * b, j) - 0.5)
      const lean = 0.34 * (1 - v)
      return [x + (rim ? 0 : 0.07 * (noise(i, j + 40 * b) - 0.5)), top * v - (j === nv ? 0.05 * noise(i + 3 * b, 77) : 0), out + layer + chip + lean - rim]
    }, (i, j) => (j > nv ? 0.95 : (i === 0 || i === nu ? 0.55 : 0.84 + 0.16 * noise(i + 9 * b, j + 3))))
    for (const [x, turn] of [[a0, 1], [a1, -1]]) c.loft([[[x, 0, 0.7], [x, top, 0.7]], [[x, 0, out + 0.1], [x, top, out - 0.12]]].map((q) => (turn > 0 ? q : q.reverse()) as XYZ[]), 0.5, false, false)
  }
  // A few half-dressed courses still show in the rock, as if the wall were not finished.
  for (let k = 0; k < 3; k++) {
    const x = x0 + width * (0.18 + 0.31 * k + 0.06 * noise(k, 8)), h = y * (0.72 - 0.27 * (k % 2)), out = z + 0.4 + 0.1 * noise(k, 9)
    c.block([x, h, z - 0.3], [x + 0.05 * (noise(k, 4) - 0.5), h - 0.03, out], 0.82 + 0.3 * noise(k, 3), 0.3, [1, 0, 0], 0.93, 1)
  }
}
const digits: Record<string, number[][]> = {
  0: [[0, 0, 1, 0, 1, 2, 0, 2, 0, 0]], 1: [[0.2, 1.6, 0.6, 2, 0.6, 0]], 2: [[0, 2, 1, 2, 1, 1, 0, 0.8, 0, 0, 1, 0]],
  3: [[0, 2, 1, 2, 0.4, 1.1, 1, 0.9, 1, 0, 0, 0]], 4: [[0.8, 0, 0.8, 2, 0, 0.7, 1.1, 0.7]], 5: [[1, 2, 0, 2, 0, 1.1, 1, 1, 1, 0, 0, 0]],
  6: [[0.9, 2, 0, 0.9, 0, 0, 1, 0, 1, 0.9, 0, 0.9]], 7: [[0, 2, 1, 2, 0.35, 0]], 8: [[0, 0, 1, 0, 1, 2, 0, 2, 0, 0], [0, 1.05, 1, 1.05]],
  9: [[1, 1, 0, 1, 0, 2, 1, 2, 1, 1, 0.2, 0]],
}
function numeral(c: Chisel, text: string, h: number) {
  const w = h * 0.44,
    gap = h * 0.2
  let x = -(text.length * (w + gap) - gap) / 2
  for (const t of text) {
    for (const line of digits[t] ?? [])
      for (let i = 0; i + 3 < line.length; i += 2)
        c.limb([[x + line[i] * w, (line[i + 1] / 2 - 0.5) * h, 0.02], [x + line[i + 2] * w, (line[i + 3] / 2 - 0.5) * h, 0.02]], [[0.026, h * 0.05], [0.026, h * 0.05]], [0, 0, 1], { n: 4, start: PI / 4, shade: 0.4 })
    x += w + gap
  }
}
/** Rows, columns and diagonals add up to 33, the age of Christ. */
function magicSquare(c: Chisel, f: Frame) {
  const rows = [[1, 14, 14, 4], [11, 7, 6, 9], [8, 10, 10, 5], [13, 2, 3, 15]]
  c.within(f, 1, () => {
    rows.forEach((row, j) =>
      row.forEach((v, i) => {
        const p: XYZ = [(i - 1.5) * 0.36, (1.5 - j) * 0.36, 0]
        c.block(add(p, [0, 0, -0.3]), add(p, [0, 0, 0.006 * ((i * 3 + j) % 3)]), 0.35, 0.35, [1, 0, 0], 1, [1, 0.94, 1.04][(i + 2 * j) % 3])
        c.within(frame(add(p, [0, 0, 0.006 * ((i * 3 + j) % 3) - 0.016]), [0, 1, 0], [0, 0, 1]), 1, () => numeral(c, String(v), 0.19))
      }),
    )
  })
}

function supper(c: Chisel) {
  cage(c, -1)
  const y = floors.low - 0.2
  plinth(c, -20.1, -14.1, 5.0, y)
  // Christ stands in front with his back to us, a pillar taller than all others.
  const X = -17.05, Z = 4.75
  c.limb([[X, y, Z], [X, y + 1.1, Z], [X, y + 1.8, Z], [X, y + 2.25, Z], [X, y + 2.5, Z], [X, y + 2.62, Z]], [[0.56, 0.38], [0.45, 0.35], [0.5, 0.36], [0.64, 0.33], [0.44, 0.24], [0.2, 0.18]], [1, 0, 0], { n: 14, square: 0.6, fold: (t) => 0.07 * (1 - t) })
  c.limb([[X, y + 2.5, Z], [X, y + 2.82, Z]], [[0.17, 0.16], [0.13, 0.13]], [1, 0, 0], { n: 8 })
  head(c, frame([X + 0.02, y + 2.78, Z], [0.04, 1, -0.05], heading(PI + 0.25)), { head: 'long', beard: true, k: 2.25 })
  // The cloak falls down his back in a few long, sharp folds.
  for (const [k, u] of [-0.42, -0.25, -0.07, 0.12, 0.29, 0.44].entries()) {
    const top = y + 2.36 - 0.5 * u * u, z = Z + 0.3
    c.limb([[X + 0.6 * u, top, z - 0.08], [X + 0.78 * u + 0.02, y + 1.75, z + 0.03], [X + 0.72 * u - 0.03, y + 1.05, z + 0.02], [X + (0.95 + 0.1 * (k % 2)) * u, y + 0.03, z + 0.06]], [[0.02, 0.03], [0.045, 0.055], [0.055, 0.065], [0.085, 0.09]], [1, 0, 0], { n: 4, start: 0, square: 1, shade: k % 2 ? 0.94 : 1.04 })
  }
  c.limb([[X - 0.5, y + 2.36, Z + 0.17], [X - 0.1, y + 2.12, Z + 0.33], [X + 0.3, y + 2.06, Z + 0.33], [X + 0.6, y + 2.2, Z + 0.16]], [[0.05, 0.05], [0.075, 0.06], [0.075, 0.06], [0.05, 0.05]], [0, 1, 0], { n: 5, square: 0.9 })
  // Wide sleeves fall from the shoulders in long folds.
  for (const s of [-1, 1])
    c.limb([[X + s * 0.42, y + 2.42, Z], [X + s * 0.66, y + 2.1, Z + 0.02], [X + s * 0.78, y + 1.7, Z - 0.02], [X + s * 0.74, y + 1.42, Z - 0.16]], [[0.16, 0.2], [0.21, 0.26], [0.22, 0.3], [0.2, 0.3]], [1, 0, 0], { n: 18, square: 0.8, fold: (t) => 0.05 + 0.16 * t, twist: 0.7 * s })
  // The table goes on behind him, its cloth hangs in deep curves.
  const cloth = (x0: number, x1: number, z: number) => {
    const w = (x1 - x0) / 2, m = (x0 + x1) / 2
    // The rows run along the folds, so every crease lies on an edge of the mesh.
    const pleat = PI / 8.2
    c.sheet(40, 60, (u, q) => {
      const t = 2 * u - 1
      const phase = (q * 6 - 2) * pleat
      const drop = max(0, min(1.25, phase + 0.589 * (1 - t * t) - 0.11 * t)), v = drop / 1.25
      const ridge = 0.075 * abs(sin(phase * 8.2)) ** 0.6 * min(1, v * 5)
      return [m + t * w, y + 1.32 - drop + 0.05 * (1 - v) * t * t, z + ridge + 0.16 * (1 - t * t) * sin(PI * min(1, v * 0.9)) - 0.1 * v]
    }, (_, j) => {
      return 0.62 + 0.42 * abs(sin((j / 10) * PI)) ** 0.7
    })
    c.block([m, y, z - 0.62], [m, y + 1.31, z - 0.62], w * 2, 1.18, [1, 0, 0], 1, 1.02)
  }
  cloth(-19.35, -17.3, 4.42)
  cloth(-16.8, -15.55, 4.42)
  for (const [x0, x1] of [[-17.45, -18.2], [-16.65, -16.1]]) {
    c.limb([[x0, y + 1.75, Z - 0.05], [(x0 + x1) / 2, y + 1.52, Z - 0.1], [x1, y + 1.42, Z - 0.3]], [[0.16, 0.18], [0.12, 0.14], [0.07, 0.08]], [0, 1, 0], { n: 6, square: 0.6 })
  }
  c.limb([[-16.4, y + 1.34, 4.2], [-16.4, y + 1.46, 4.2], [-16.4, y + 1.62, 4.2]], [[0.06, 0.06], [0.05, 0.05], [0.12, 0.12]], [1, 0, 0], { n: 10, square: 1 })
  // The disciples sit low behind the table, heads together in groups.
  const low = y - 0.62
  person(c, { at: [-19.45, low, 3.95], yaw: 0.9, size: 2.15, dress: 'robe', head: 'cap', beard: true, swags: 3, look: [0.1, -0.12], hands: [[0.2, 1.08, 0.34], [0.32, 1.0, 0.2]] })
  person(c, { at: [-18.85, low, 3.4], yaw: 0.6, size: 2.05, dress: 'robe', head: 'bare', beard: true, look: [0.2, -0.25] })
  for (const [k, x] of [-18.12, -17.7, -17.3].entries())
    person(c, { at: [x, low - 0.1, 3.35 + 0.1 * (k % 2)], yaw: 0.35 - 0.3 * k, size: 2.05, dress: 'robe', head: k === 1 ? 'long' : 'cap', beard: true, look: [0.3 - 0.3 * k, -0.2, 0.12 * (1 - k)], tone: 0.95 })
  person(c, { at: [-15.7, low, 3.55], yaw: -0.6, size: 2.15, dress: 'robe', head: 'cap', beard: true, look: [-0.2, -0.15], tone: 0.97 })
  person(c, { at: [-15.05, low, 3.75], yaw: -0.85, size: 2.3, dress: 'robe', head: 'veil', swags: 4, look: [-0.1, -0.2] })
  // One sits in front on a block and has turned away.
  c.block([-15.35, y, 4.55], [-15.35, y + 0.95, 4.55], 1.1, 0.9, [1, 0, 0], 0.97, 0.96)
  person(c, { at: [-15.45, y, 4.75], yaw: -0.7, size: 1.95, dress: 'seated', head: 'cap', beard: true, pelvis: [0.05, 0.6, -0.05], neck: [-0.05, 1.12, 0.05], look: [0.2, -0.45], feet: [[-0.28, 0, 0.18], [-0.1, 0, 0.3]], hands: [[-0.2, 0.75, 0.3], [0.05, 0.72, 0.34]], swags: 4 })
  c.block([-15.55, y - 0.62, 5.25], [-15.55, y + 0.05, 5.25], 1.65, 0.62, [1, 0, 0], 1, 1.12)
  for (const [k, line] of ['EL QUE ESTAS FENT', 'FES HO DE PRESSA'].entries()) {
    let x = -16.27
    for (const word of line.split(' ')) x = engrave(c.stone, word, x, y - 0.21 - 0.22 * k, 0.12, (u, v, w) => [u, v, 5.56 + w], 0.008, 0.5) + 0.05
  }
}
function dog(c: Chisel, o: XYZ) {
  c.within(frame(o, [0, 1, 0], heading(-0.15)), 1.35, () => {
    c.limb([[0.42, 0.17, 0], [0.2, 0.22, 0], [-0.1, 0.21, 0.01], [-0.3, 0.18, 0.03]], [[0.13, 0.12], [0.19, 0.17], [0.17, 0.15], [0.11, 0.1]], [0, 1, 0], { n: 8 })
    for (let k = 0; k < 5; k++) c.limb([[0.02 + 0.055 * k, 0.32, 0.1], [0.03 + 0.055 * k, 0.12, 0.17]], [[0.012, 0.02], [0.012, 0.02]], [1, 0, 0], { n: 4 })
    // The head rests on the forelegs.
    c.limb([[-0.3, 0.2, 0.05], [-0.42, 0.18, 0.1], [-0.55, 0.12, 0.16], [-0.62, 0.09, 0.19]], [[0.1, 0.09], [0.1, 0.1], [0.06, 0.06], [0.035, 0.04]], [0, 1, 0], { n: 6 })
    for (const s of [-1, 1]) c.block([-0.38, 0.25, 0.07 + s * 0.06], [-0.34, 0.37, 0.07 + s * 0.09], 0.075, 0.03, [1, 0, 0.3], 0.2)
    c.limb([[-0.25, 0.06, 0.12], [-0.55, 0.045, 0.2], [-0.72, 0.03, 0.22]], [[0.05, 0.05], [0.035, 0.04], [0.045, 0.03]], [0, 1, 0], { n: 5 })
    c.limb([[0.4, 0.2, 0.12], [0.18, 0.1, 0.21], [0.42, 0.05, 0.2]], [[0.12, 0.05], [0.07, 0.045], [0.035, 0.04]], [0, 1, 0], { n: 6 })
    c.limb([[0.5, 0.13, 0], [0.68, 0.06, 0.1], [0.6, 0.04, 0.24]], [[0.04, 0.04], [0.03, 0.03], [0.015, 0.015]], [0, 1, 0], { n: 5 })
  })
}

function kiss(c: Chisel) {
  const y = floors.low
  plinth(c, -10.4, -4.5, 4.95, y)
  // Traitor and betrayed are one block. Only the two heads come free of it.
  const X = -7.15
  c.limb([[X + 0.12, y, 4.25], [X + 0.04, y + 0.9, 4.25], [X - 0.02, y + 1.75, 4.22], [X, y + 2.3, 4.2], [X, y + 2.42, 4.2]], [[1.35, 0.6], [0.98, 0.52], [0.8, 0.46], [0.76, 0.42], [0.66, 0.34]], [1, 0, 0], { n: 12, square: 0.45, start: 0.13 })
  // Pleats in the middle, cut with the chisel in straight lines.
  for (let k = 0; k < 7; k++) {
    const x = X - 0.42 + 0.1 * k
    c.limb([[x + 0.06, y + 1.7 - 0.05 * k, 4.62], [x - 0.02 + 0.03 * k, y + 0.8, 4.74], [x - 0.1 + 0.05 * k, y + 0.03, 4.84]], [[0.025, 0.05], [0.04, 0.07], [0.05, 0.08]], [1, 0, 0], { n: 5, shade: k % 2 ? 0.86 : 1.02 })
  }
  // On the left the coat fans out, on the right the cloak sweeps to the ground.
  for (let k = 0; k < 5; k++)
    c.limb([[X - 0.5 - 0.03 * k, y + 1.35 - 0.1 * k, 4.5], [X - 0.78 - 0.08 * k, y + 0.7 - 0.07 * k, 4.66], [X - 0.86 - 0.14 * k, y + 0.02, 4.74]], [[0.05, 0.05], [0.08, 0.09], [0.11, 0.1]], [1, 0, 0], { n: 5, shade: 0.9 + 0.12 * (k % 2) })
  const sweep = [[X + 0.1, y + 2.5, 4.5], [X + 0.14, y + 2.05, 4.68], [X + 0.42, y + 1.3, 4.78], [X + 0.95, y + 0.55, 4.8], [X + 1.55, y + 0.02, 4.74]] as XYZ[]
  c.limb(sweep, [[0.17, 0.1], [0.22, 0.11], [0.28, 0.13], [0.34, 0.15], [0.42, 0.16]], [1, 0, 0], { n: 18, square: 0.75, fold: () => 0.2, twist: 0.35 })
  c.limb(sweep.map(([a, b, e]): XYZ => [a + 0.3, b - 0.02, e - 0.12]), [[0.22, 0.15], [0.29, 0.17], [0.33, 0.2], [0.4, 0.22], [0.46, 0.22]], [1, 0, 0], { n: 14, square: 0.7, fold: () => 0.12, twist: 0.3, shade: 0.96 })
  // The hand of Judas lies on the chest of the other.
  c.limb([[X - 0.7, y + 1.95, 4.4], [X - 0.45, y + 1.62, 4.66], [X - 0.08, y + 1.72, 4.76]], [[0.17, 0.16], [0.14, 0.13], [0.08, 0.08]], [0, 1, 0], { n: 7, square: 0.6 })
  hand(c, [X - 0.08, y + 1.72, 4.78], [1, 0.25, 0.1], [0, 0, -1], 0.3, 1.9)
  // Cheek to cheek, one from behind and one in profile.
  const face = (x: number, z: number, yaw: number, roll: number, o: Parameters<typeof head>[2]) =>
    head(c, frame([X + x, y + 2.66, z], [roll, 1, 0], heading(yaw)), { k: 2.15, ...o })
  c.limb([[X, y + 2.25, 4.2], [X, y + 2.6, 4.22]], [[0.42, 0.26], [0.24, 0.18]], [1, 0, 0], { n: 8, square: 0.7 })
  for (const s of [-1, 1]) c.limb([[X + s * 0.16, y + 2.35, 4.24], [X + s * 0.14, y + 2.75, 4.28]], [[0.2, 0.17], [0.13, 0.13]], [1, 0, 0], { n: 8 })
  face(-0.22, 4.22, 0.95, 0.1, { head: 'cap', beard: true })
  face(0.26, 4.38, -0.95, 0.02, { head: 'long', beard: true })
  // The serpent behind the traitor.
  const coil: XYZ[] = Array.from({ length: 41 }, (_, i) => {
    const t = i / 40
    return [-5.45 + 0.8 * t + 0.16 * sin(t * 11), y + 0.1 + 0.3 * (1 - cos(t * 9.5)) * (0.5 + 0.6 * t), 4.7 + 0.12 * sin(t * 7)]
  })
  c.limb(coil, coil.map((_, i) => { const r = 0.02 + 0.11 * (i / 40) ** 0.5 * (i > 36 ? 1.2 - 0.18 * (i - 36) : 1); return [r, r] }), [0, 0, 1], { n: 8, square: 0.9 })
  // Malchus on the ground, struck by Peter.
  person(c, { at: [-9.35, y, 4.35], yaw: 0.2, dress: 'tunic', head: 'cap', pelvis: [0.06, 0.16, 0], neck: [-0.42, 0.34, 0.04], feet: [[0.62, 0, 0.08], [0.5, 0, -0.12]], knees: [[0, 0.6, 0.4], [0, 0.5, 0.2]], hands: [[-0.5, 0.05, 0.22], [-0.12, 0.05, 0.26]], look: [0.2, 0.25] })
  c.limb([[-9.7, y, 4.2], [-9.0, y + 0.1, 4.1], [-8.2, y, 4.15]], [[0.3, 0.3], [0.5, 0.42], [0.3, 0.3]], [0, 1, 0], { n: 8, shade: 0.92 })
  const z = wallFace(-8.75, 6) + 0.1
  magicSquare(c, frame([-9.0, y + 2.75, z], [0, 1, 0], heading(-0.44)))
}

/** Christ at the column. It stands before the central pillar of the doors. */
export function flagellation(c: Chisel) {
  const z = 4.7
  for (const [i, r] of [1.25, 1.02, 0.8].entries()) c.block([0, 0.36 * i, z], [0, 0.36 * (i + 1), z], 2 * r, 2 * r, [1, 0, 0], 0.985, 0.96 + 0.04 * i)
  const y = 1.08
  // Four drums for the four arms of the cross. The uppermost is out of line.
  const drums: [number, number, number, number][] = [[-0.16, 0, 0, 1.62], [-0.16, 0, 1.64, 1.5], [-0.15, 0, 3.16, 1.1], [-0.3, 0.09, 4.28, 0.86]]
  for (const [x, dz, h, l] of drums)
    c.limb([[x, y + h, z + dz], [x, y + h + 0.03, z + dz], [x, y + h + l - 0.03, z + dz], [x, y + h + l, z + dz]], [[0.4, 0.4], [0.43, 0.43], [0.42, 0.42], [0.39, 0.39]], [1, 0, 0], { n: 20, square: 1, shade: 1.08 })
  person(c, { at: [0.52, y, z + 0.12], yaw: -0.42, size: 1.92, tone: 1.06, dress: 'nude', head: 'long', beard: true, thorns: true, pelvis: [0.02, 0.95, 0.05], neck: [0.06, 1.47, 0.02], look: [-0.5, -0.55, -0.15], feet: [[-0.1, 0, 0.05], [0.15, 0, 0.02]], hands: [[-0.42, 0.98, 0.3], [-0.24, 0.92, 0.33]], elbows: [[-0.4, -1, 0.6], [1, -0.6, -0.2]] })
  // The rope is tied around stone and wrists.
  for (let k = 0; k < 4; k++) {
    const loop = Array.from({ length: 21 }, (_, i): XYZ => {
      const a = (i * 2 * PI) / 20
      return [-0.16 + 0.46 * cos(a), y + 1.78 + 0.055 * k + 0.05 * sin(a + k), z + 0.46 * sin(a)]
    })
    c.limb(loop, loop.map(() => [0.026, 0.026]), [0, 1, 0], { n: 5, caps: false, shade: 0.88 })
  }
  c.limb([[-0.35, y + 1.75, z + 0.46], [-0.4, y + 0.9, z + 0.5], [-0.55, y + 0.05, z + 0.58]], [[0.026, 0.026], [0.026, 0.026], [0.026, 0.026]], [1, 0, 0], { n: 5, shade: 0.88 })
  c.limb([[-0.7, y + 0.04, z + 0.72], [0.6, y + 0.05, z + 0.68]], [[0.026, 0.026], [0.02, 0.02]], [0, 1, 0], { n: 6, shade: 0.92 })
}

function denial(c: Chisel) {
  const y = floors.low
  plinth(c, 4.5, 10.3, 5.25, y)
  person(c, { at: [5.35, y, 4.5], yaw: 0.8, dress: 'robe', head: 'veil', look: [0.2, -0.05], hands: [[0.12, 1.12, 0.32], [0.3, 1.16, 0.2]], swags: 3 })
  person(c, { at: [6.05, y, 3.95], yaw: 0.5, dress: 'robe', head: 'cap', look: [0.45, 0], hands: [undefined, [0.34, 1.05, 0.22]], tone: 0.94 })
  person(c, { at: [6.75, y, 4.05], yaw: 0.05, dress: 'robe', head: 'veil', look: [0.3, -0.08], swags: 5, tone: 0.96 })
  // Peter hides in a sheet that turns around him like a wave.
  const p: XYZ = [8.4, y, 4.55]
  person(c, { at: p, size: 2.25, yaw: -0.32, dress: 'seated', head: 'hood', beard: true, pelvis: [0.05, 0.42, -0.1], neck: [-0.05, 0.98, 0.05], look: [-0.15, -0.42, -0.14], feet: [[-0.2, 0, 0.25], [0.18, 0, 0.25]], knees: [[-0.6, 1, 0.4], [0.6, 1, 0.4]], hands: [[-0.1, 0.5, 0.02], [0.1, 0.5, 0.02]] })
  c.within(frame(p, [0, 1, 0], heading(-0.32)), 2.25, () => {
    for (let k = 0; k < 7; k++) {
      const r = k / 6
      const arc = Array.from({ length: 13 }, (_, i): XYZ => {
        const a = PI * (0.06 + 0.98 * (i / 12))
        const w = 0.23 + 0.17 * r
        return [cos(a) * w * (1 - 0.1 * r) + 0.03, 1.02 - 0.17 * r - sin(a) * (0.13 + 0.45 * r), 0.13 + sin(a) * (0.14 + 0.13 * r)]
      })
      c.limb(arc, arc.map((_, i) => [0.05 * (0.35 + sin((PI * i) / 12)), 0.042]), [0, 0.7, 0.7], { n: 4, start: 0, shade: k % 2 ? 0.9 : 1 })
    }
  })
  cock(c, [10.05, y + 0.1, 3.5])
}
function cock(c: Chisel, o: XYZ) {
  c.within(frame(o, [0, 1, 0], heading(0.75)), 1.35, () => {
    c.limb([[0.3, 0.42, 0], [0.1, 0.4, 0], [-0.12, 0.5, 0], [-0.2, 0.72, 0], [-0.22, 0.86, 0]], [[0.07, 0.05], [0.17, 0.12], [0.15, 0.11], [0.07, 0.06], [0.055, 0.05]], [0, 1, 0], { n: 8 })
    for (let k = 0; k < 6; k++) c.limb([[0.25, 0.42 + 0.02 * k, 0.02 * (k % 2)], [0.42 + 0.03 * k, 0.62 + 0.06 * k, 0], [0.62 - 0.02 * k, 0.5 + 0.09 * k, 0], [0.7 - 0.05 * k, 0.22 + 0.13 * k, 0]], [[0.03, 0.02], [0.035, 0.02], [0.03, 0.02], [0.008, 0.01]], [0, 1, 0], { n: 4, shade: k % 2 ? 0.8 : 1 })
    c.block([-0.26, 0.86, 0], [-0.38, 0.84, 0], 0.05, 0.04, [0, 0, 1], 0.1)
    for (let k = 0; k < 4; k++) c.block([-0.24 + 0.045 * k, 0.9, 0], [-0.25 + 0.05 * k, 1.03 - 0.02 * k, 0], 0.05, 0.03, [1, 0, 0], 0.3)
    c.block([-0.29, 0.83, 0], [-0.29, 0.71, 0], 0.05, 0.03, [1, 0, 0], 0.5)
    for (const s of [-1, 1]) {
      c.limb([[0.02, 0.32, s * 0.05], [0.03, 0.02, s * 0.06]], [[0.04, 0.035], [0.016, 0.016]], [1, 0, 0], { n: 5 })
      for (const t of [-0.12, -0.02, 0.09]) c.block([0.03, 0.02, s * 0.06], [-0.08 + abs(t) * 0.4, 0.0, s * 0.06 + t], 0.03, 0.03, [0, 1, 0], 0.3)
      c.limb([[-0.08, 0.5, s * 0.1], [0.08, 0.42, s * 0.14], [0.27, 0.38, s * 0.1]], [[0.1, 0.02], [0.11, 0.025], [0.03, 0.015]], [0, 1, 0], { n: 10, fold: () => 0.14 })
    }
  })
}

function judgement(c: Chisel) {
  cage(c, 1)
  const y = floors.low
  plinth(c, 14.1, 19.7, 4.75, y)
  person(c, { at: [14.75, y, 3.6], yaw: 0.35, dress: 'armour', head: 'helmet', hands: [[-0.1, 1.05, 0.24], [0.16, 1.0, 0.22]], look: [0.3, -0.1] })
  person(c, { at: [15.85, y, 4.15], yaw: 0.12, dress: 'nude', head: 'long', beard: true, thorns: true, look: [0.15, -0.3, 0.08], hands: [[0.06, 0.98, 0.22], [-0.02, 1.08, 0.24]] })
  // Cloak and cane of the mock king.
  c.limb([[15.95, y + 2.62, 3.86], [16.02, y + 1.5, 3.78], [16.05, y + 0.05, 3.8]], [[0.42, 0.13], [0.52, 0.17], [0.62, 0.26]], [1, 0, 0], { n: 24, fold: (t) => 0.1 + 0.1 * t })
  c.limb([[15.6, y + 1.3, 4.6], [16.45, y + 2.75, 4.5]], [[0.028, 0.028], [0.022, 0.022]], [0, 0, 1], { n: 6 })
  // Column of Tiberius with its eagle.
  c.limb([[16.75, y, 3.15], [16.75, y + 2.5, 3.15]], [[0.32, 0.32], [0.29, 0.29]], [1, 0, 0], { n: 14, square: 1, shade: 0.94 })
  c.block([16.75, y + 2.5, 3.15], [16.75, y + 2.72, 3.15], 0.82, 0.82, [1, 0, 0], 1.08)
  c.limb([[16.75, y + 2.7, 3.2], [16.75, y + 2.95, 3.24], [16.75, y + 3.2, 3.26], [16.73, y + 3.36, 3.3], [16.7, y + 3.5, 3.36]], [[0.14, 0.13], [0.21, 0.2], [0.19, 0.18], [0.1, 0.11], [0.085, 0.1]], [1, 0, 0], { n: 8 })
  c.limb([[16.7, y + 3.48, 3.42], [16.66, y + 3.46, 3.54], [16.65, y + 3.38, 3.58]], [[0.05, 0.06], [0.035, 0.04], [0.01, 0.01]], [1, 0, 0], { n: 5 })
  // Folded wings, thick as the body itself.
  for (const s of [-1, 1]) c.limb([[16.75 + s * 0.17, y + 3.3, 3.16], [16.75 + s * 0.29, y + 3.14, 3.18], [16.75 + s * 0.27, y + 2.92, 3.14], [16.75 + s * 0.17, y + 2.66, 3.04]], [[0.07, 0.12], [0.11, 0.18], [0.1, 0.17], [0.03, 0.07]], [1, 0, 0], { n: 12, fold: () => 0.14, square: 0.9 })
  // Pilate, chin in hand.
  c.block([17.5, y, 3.7], [17.5, y + 0.92, 3.7], 1.15, 1.0, [1, 0, 0], 0.97, 0.94)
  person(c, { at: [17.5, y, 4.0], yaw: -0.18, dress: 'seated', head: 'cap', pelvis: [0, 0.58, -0.1], neck: [-0.06, 1.1, 0.06], look: [0.1, -0.42, 0.1], feet: [[-0.2, 0, 0.32], [0.2, 0, 0.28]], hands: [[-0.06, 1.15, 0.26], [0.14, 0.68, 0.36]], elbows: [[-0.2, -1, 0.9], undefined], swags: 3 })
  person(c, { at: [18.65, y, 3.5], yaw: 0.5, dress: 'robe', head: 'veil', look: [0.4, -0.2], swags: 6, hands: [[0.02, 1.2, 0.2], undefined] })
  // Around the corner he washes his hands, and his wife walks away.
  for (let j = 0; j < 3; j++) c.block([20.25, (y * j) / 3, 1.35], [20.25, (y * (j + 1)) / 3 - 0.014, 1.35], 2.1 - 0.12 * j, 4.6 - 0.1 * j, [1, 0, 0], 0.985, 0.82 + 0.06 * (j % 2))
  person(c, { at: [20.35, y, 2.75], yaw: 2.3, dress: 'robe', head: 'cap', swags: 5, look: [0.1, -0.35], hands: [[0.3, 1.05, -0.3], [0.12, 1.05, -0.36]] })
  person(c, { at: [20.75, y, 1.5], yaw: 0.6, dress: 'robe', head: 'cap', size: 1.45, look: [-0.5, 0.15], hands: [[-0.16, 1.0, 0.32], [0.06, 1.0, 0.36]] })
  c.limb([[20.7, y + 1.42, 2.15], [20.7, y + 1.46, 2.15], [20.7, y + 1.6, 2.15]], [[0.14, 0.14], [0.26, 0.26], [0.34, 0.34]], [1, 0, 0], { n: 12, square: 1 })
  person(c, { at: [20.4, y, -0.2], yaw: 2.7, dress: 'robe', head: 'veil', swags: 4, look: [-0.2, -0.2] })
}

/** Oriels with barred openings hang at both ends, their foot opens like a fan. */
function cage(c: Chisel, s: number) {
  const [x, z, r] = [s * 18.6, 1.5, 1.75], y0 = 9.4, y1 = 13.6
  const n = 6
  const ring = Array.from({ length: n }, (_, k): XYZ => {
    const a = (k * 2 * PI) / n + PI / 6
    return [x + sin(a) * r, 0, z + cos(a) * r]
  })
  const at = (p: XYZ, y: number, k = 1): XYZ => [x + (p[0] - x) * k, y, z + (p[2] - z) * k]
  c.hollow(() => c.loft([ring.map((p) => at(p, y0 + 0.1, 0.84)), ring.map((p) => at(p, y1 - 0.1, 0.84))], 1))
  for (let k = 0; k < n; k++) {
    const a = ring[k], b = ring[(k + 1) % n]
    if ((a[2] + b[2]) / 2 < z - 0.5) continue
    const p = (u: number, y: number): XYZ => at(mix(a, b, u), y, 0.95)
    const out = heading(((k + 0.5) * 2 * PI) / n + PI / 6)
    const side: XYZ = [out[2], 0, -out[0]]
    for (const u of [0.06, 0.5, 0.94]) c.block(p(u, y0), p(u, y1), u === 0.5 ? 0.26 : 0.3, 0.3, side)
    for (let j = 0; j <= 4; j++) c.block(p(0, y0 + 0.2 + ((y1 - y0 - 0.4) * j) / 4), p(1, y0 + 0.2 + ((y1 - y0 - 0.4) * j) / 4), j % 4 ? 0.24 : 0.5, 0.3, [0, 1, 0])
  }
  for (const [u, v] of [[y0 - 0.12, y0 + 0.06], [y1 - 0.06, y1 + 0.16]]) c.loft([ring.map((p) => at(p, u, 1.05)), ring.map((p) => at(p, v, 1.05))], 1.03)
  // Fan: flat rays run together in one point at the wall.
  const rays = 24
  const corner = (k: number, q: number): XYZ => {
    const u = (k / rays) * n, i = Math.floor(u) % n
    return at(mix(ring[i], ring[(i + 1) % n], u - Math.floor(u)), y0 - 0.12, q)
  }
  const tip: XYZ = [x - s * 0.5, y0 - 2.7, z - 0.5]
  c.loft([0, 0.35, 0.7, 1].map((t) => Array.from({ length: rays }, (_, k) => mix(corner(k, 1.03 - (k % 2) * 0.05 * (t > 0 ? 1 : 0)), tip, t))).reverse(), (_, k) => (k % 2 ? 0.86 : 1))
  c.loft([ring.map((p) => at(p, y1 + 0.16)), ring.map(() => [x - s * 0.5, y1 + 1.7, z - 1.4] as XYZ)], 1)
}
function beam(c: Chisel, a: XYZ, b: XYZ, w: number, side: XYZ, shade = 1) {
  // Two flanges and a web, a rolled joist in stone or steel.
  const u = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]])
  const s = unit(add(side, u, -(side[0] * u[0] + side[1] * u[1] + side[2] * u[2])))
  for (const t of [-1, 1]) c.block(add(a, s, t * w * 0.42), add(b, s, t * w * 0.42), w * 0.18, w, s, 1, shade)
  c.block(a, b, w * 0.7, w * 0.26, s, 1, shade * 0.8)
}
function horse(c: Chisel, f: Frame, k: number) {
  c.within(f, k, () => {
    // A heavy round rump, a deep chest and a neck that rolls in like a wave.
    c.limb([[1.0, 0.92, -0.02], [0.8, 1.08, 0], [0.45, 1.06, 0.02], [0.1, 1.0, 0.03], [-0.25, 1.08, 0.04], [-0.5, 1.2, 0.06]], [[0.16, 0.14], [0.4, 0.31], [0.36, 0.3], [0.35, 0.3], [0.4, 0.3], [0.3, 0.22]], [0, 1, 0], { n: 12, square: 0.8 })
    const crest: XYZ[] = [[-0.3, 1.22, 0.05], [-0.56, 1.56, 0.07], [-0.88, 1.66, 0.1], [-1.13, 1.5, 0.13], [-1.18, 1.24, 0.16]]
    c.limb(crest, [[0.4, 0.22], [0.34, 0.19], [0.28, 0.17], [0.23, 0.15], [0.17, 0.13]], [0.6, 0.8, 0], { n: 10, square: 0.75 })
    // Head pressed against the chest.
    c.limb([[-1.2, 1.36, 0.16], [-1.13, 1.12, 0.17], [-0.98, 0.86, 0.17], [-0.9, 0.74, 0.17]], [[0.16, 0.11], [0.17, 0.12], [0.11, 0.09], [0.08, 0.07]], [1, 0.4, 0], { n: 8, square: 0.7 })
    for (const s of [-1, 1]) c.block([-1.12, 1.44, 0.14 + 0.07 * s], [-1.24, 1.62, 0.14 + 0.09 * s], 0.08, 0.05, [1, 0, 0], 0.2)
    // The mane is one crest along the arch, notched like a saw.
    const comb = Array.from({ length: 31 }, (_, i): XYZ => {
      const u = (i / 30) * (crest.length - 1.001), j = Math.floor(u)
      const p = mix(crest[j], crest[j + 1], u - j)
      return add(p, unit([p[0] + 0.62, p[1] - 1.12, 0]), 0.2)
    })
    c.limb(comb, comb.map((_, i) => [(i % 2 ? 0.2 : 0.13) * sqrt(sin(PI * (0.08 + 0.86 * (i / 30)))), 0.075]), [0.6, 0.8, 0], { n: 6, square: 0.7, shade: 1 })
    const legs: [XYZ[], number][] = [
      [[[-0.42, 0.98, 0.16], [-0.72, 0.66, 0.26], [-0.86, 0.36, 0.28], [-1.0, 0.05, 0.3]], 1],
      [[[-0.3, 0.95, -0.12], [-0.36, 0.5, -0.12], [-0.5, 0.26, -0.12], [-0.42, 0, -0.1]], 0.95],
      [[[0.78, 1.0, 0.16], [0.58, 0.58, 0.22], [0.82, 0.32, 0.22], [0.7, 0, 0.24]], 1.1],
      [[[0.9, 1.0, -0.12], [0.86, 0.58, -0.12], [1.08, 0.34, -0.14], [0.98, 0, -0.12]], 1.05],
    ]
    for (const [leg, w] of legs) {
      c.limb(leg, [[0.24 * w, 0.16], [0.135 * w, 0.11], [0.085 * w, 0.075], [0.08 * w, 0.075]], [1, 0, 0], { n: 8, square: 0.7 })
      const end = leg[3]
      c.block(add(end, [0, 0.1, 0]), add(end, [-0.04, -0.03, 0]), 0.2, 0.17, [1, 0, 0], 1.25)
    }
    // Rough stone stayed standing under the belly and carries it.
    c.limb([[0.12, -0.05, -0.16], [0.16, 0.4, -0.14], [0.12, 0.8, -0.1]], [[0.4, 0.16], [0.28, 0.14], [0.36, 0.18]], [1, 0, 0], { n: 7, square: 0.6, shade: 0.8 })
    c.limb([[1.04, 1.12, 0], [1.26, 1.06, 0.03], [1.36, 0.72, 0.05], [1.3, 0.34, 0.08], [1.36, 0.06, 0.1]], [[0.09, 0.09], [0.13, 0.12], [0.15, 0.12], [0.13, 0.1], [0.05, 0.05]], [1, 0, 0], { n: 14, fold: () => 0.18, twist: 0.8 })
  })
}
function longinus(c: Chisel) {
  const y = floors.side - 0.2
  shelf(c, -15.4, -9.0, 4.3, y, 2.9, { tilt: 0.02 })
  horse(c, frame([-12.35, y - 0.02, 2.75], [0.02, 1, 0], heading(-0.1)), 1.95)
  // He looks back over his shoulder at the wound he has made. Rider and horse are one stone.
  c.limb([[-12.2, y + 2.35, 2.85], [-12.15, y + 2.9, 2.85]], [[0.62, 0.62], [0.42, 0.42]], [1, 0, 0], { n: 9, square: 0.7, fold: () => 0.08 })
  person(c, { at: [-12.1, y + 0.95, 2.85], yaw: -0.5, dress: 'armour', head: 'helmet', size: 2.0, pelvis: [0, 0.86, 0], neck: [0.05, 1.4, -0.03], look: [-0.7, 0.06], feet: [[-0.38, 0.12, 0.38], [-0.2, 0.3, -0.36]], knees: [[-0.5, 0.4, 1], [-0.5, 0.4, -0.6]], hands: [[-0.41, 1.3, 0.24], [0.02, 0.98, 0.3]], elbows: [[-0.7, -0.6, 0.3], [0.8, -0.8, 0.2]] })
  c.limb([[-13.4, y + 2.35, 3.62], [-12.42, y + 5.3, 3.2]], [[0.09, 0.05], [0.12, 0.05]], [1, 0, 0], { n: 4 })
  c.limb([[-12.42, y + 5.3, 3.2], [-12.37, y + 5.45, 3.18], [-12.2, y + 5.95, 3.1]], [[0.1, 0.05], [0.2, 0.06], [0.01, 0.01]], [1, 0, 0], { n: 4 })
}

function veronica(c: Chisel) {
  const y = floors.centre
  const form: Ledge = { peak: 1.15 }
  shelf(c, -5.6, 5.6, 4.9, y, 3.0, form)
  const floor = level(-5.6, 5.6, y, form)
  cleft(c, -3.0, floor(-3.0), 0.9, 2.6, 1.14)
  cleft(c, 2.7, floor(2.7), 0.9, 2.9, 1.14)
  // The evangelist takes notes. Subirachs gave him the profile of Gaudí.
  c.block([-4.05, floor(-4.5) - 0.12, 2.35], [-4.05, floor(-4.35) + 0.12, 2.35], 1.5, 1.3, [1, 0, 0], 1, 1.05)
  person(c, { at: [-4.05, floor(-4.35) + 0.1, 2.5], yaw: 1.05, size: 2.0, mantle: 2.6, dress: 'robe', head: 'bare', beard: true, swags: 4, look: [0, -0.1], neck: [0.16, 1.48, 0.02], hands: [[0.26, 1.1, 0.22], [0.34, 1.14, 0.06]] })
  c.limb([[-3.5, floor(-4) + 1.9, 2.8], [-4.4, floor(-4) + 1.0, 2.35], [-4.85, floor(-4.85) + 0.05, 2.25]], [[0.3, 0.3], [0.4, 0.4], [0.5, 0.42]], [0, 0, 1], { n: 12, square: 0.6, fold: (t) => 0.02 + 0.06 * t })
  c.block([-3.42, floor(-4) + 2.2, 2.95], [-3.28, floor(-4) + 2.66, 3.05], 0.1, 0.42, [1, 0, 0.6])
  for (const [x, z, s] of [[-2.42, 2.5, 2.0], [-1.55, 3.0, 2.12]] as const) {
    const f = floor(x)
    person(c, { at: [x, f, z], yaw: 0.12, dress: 'armour', head: 'helmet', size: s, look: [0.12, -0.05], hands: [[-0.07, 0.94, 0.24], [0.08, 0.97, 0.25]] })
    // Both rest their hands on the hilt of a broad sword.
    c.block([x + 0.02, f + 0.02, z + 0.55], [x + 0.02, f + 0.9 * s, z + 0.5], 0.3, 0.09, [1, 0, 0], 1.1)
    c.block([x - 0.36, f + 0.93 * s, z + 0.5], [x + 0.4, f + 0.93 * s, z + 0.5], 0.13, 0.13, [0, 1, 0])
  }
  // Veronica has no face. The cloth keeps the likeness.
  person(c, { at: [0, y - 0.1, 3.3], yaw: 0, dress: 'robe', head: 'none', faceless: true, size: 2.15, swags: 0, hands: [[-0.3, 0.98, 0.62], [0.3, 0.98, 0.62]] })
  for (let k = 0; k < 7; k++) {
    const r = k / 6
    const arc = Array.from({ length: 13 }, (_, i): XYZ => {
      const a = PI * (i / 12)
      return [cos(a) * (0.2 + 0.36 * r), y + 3.12 - 0.72 * r - sin(a) * (0.1 + 0.28 * r), 3.42 + sin(a) * (0.16 + 0.36 * r)]
    })
    c.limb(arc, arc.map((_, i) => [0.05 + 0.06 * sin((PI * i) / 12), 0.1]), [0, 0.7, 0.7], { n: 6, start: 0, shade: k % 2 ? 0.86 : 1.02 })
  }
  c.limb([[0, y + 3.3, 3.32], [0, y + 2.9, 3.4], [0, y + 2.2, 3.5]], [[0.16, 0.16], [0.42, 0.3], [0.56, 0.44]], [1, 0, 0], { n: 12, square: 0.8 })
  sudarium(c, [0, y + 0.86, 5.12])
  person(c, { at: [1.35, floor(1.35), 2.75], yaw: 0.15, dress: 'robe', head: 'long', size: 1.95, swags: 5, look: [0.4, -0.35], hands: [[-0.06, 1.24, 0.24], [0.06, 1.22, 0.25]] })
  person(c, { at: [1.95, floor(1.95), 3.1], yaw: 0.45, dress: 'robe', head: 'cap', size: 1.72, swags: 4, look: [0.3, -0.45], hands: [[-0.04, 1.2, 0.24], [0.08, 1.2, 0.22]] })
  // He falls below the cross for the second time. His robe sinks along the ledge.
  const g = (x: number) => floor(x)
  c.limb([[3.15, g(3.1) + 1.75, 2.75], [3.7, g(3.7) + 1.45, 2.8], [4.35, g(4.3) + 0.8, 2.75], [5.05, g(5) + 0.35, 2.6], [5.6, g(5.5) + 0.12, 2.45]], [[0.36, 0.36], [0.56, 0.5], [0.52, 0.52], [0.36, 0.45], [0.2, 0.28]], [0, 1, 0], { n: 22, square: 0.7, fold: (t) => 0.03 + 0.1 * t, twist: 0.35 })
  c.limb([[3.2, g(3.2) + 1.5, 2.8], [3.1, g(3.1) + 0.7, 3.0], [3.2, g(3.2), 3.05]], [[0.42, 0.36], [0.36, 0.32], [0.42, 0.36]], [1, 0, 0], { n: 14, square: 0.6, fold: () => 0.06 })
  c.limb([[3.2, g(3.2) + 1.7, 2.9], [3.1, g(3.1) + 2.05, 3.0]], [[0.3, 0.25], [0.14, 0.13]], [1, 0, 0], { n: 8 })
  head(c, frame([3.06, g(3.1) + 1.98, 3.05], [-0.35, 1, 0.15], heading(-0.55)), { head: 'long', beard: true, thorns: true, k: 2.1 })
  c.limb([[3.55, g(3.5) + 1.7, 3.0], [3.2, g(3.2) + 1.15, 3.35], [2.85, g(2.9) + 1.35, 3.45]], [[0.18, 0.18], [0.14, 0.14], [0.08, 0.08]], [1, 0, 0], { n: 7, square: 0.6 })
  foot(c, [5.62, g(5.5) + 0.02, 2.55], 1.4)
  beam(c, [2.3, g(2.4) + 0.55, 3.55], [4.3, g(4) + 3.05, 3.0], 0.4, [0, 0, 1], 1.04)
  beam(c, [2.75, g(3) + 2.5, 3.3], [4.0, g(4) + 1.65, 3.35], 0.38, [0, 0, 1], 1.04)
  // Mourners behind him have almost gone back into the wall.
  person(c, { at: [4.35, g(4.35), 1.6], yaw: -0.3, dress: 'robe', head: 'hood', size: 1.85, look: [-0.2, -0.4], tone: 0.9 })
}
/** The cloth is a thick slab. The face is sunk into it, so that it seems to follow the visitor. */
function sudarium(c: Chisel, [x, y, z]: XYZ) {
  const nu = 44, nv = 60, w = 0.8, h = 1.36
  const g = (v: number, s: number) => Math.exp(-((v / s) ** 2))
  const depth = (u: number, v: number) => {
    // Everything in face units: the mask is about 0.9 m high.
    const a = u / 0.44, b = (v + 0.3) / 0.62
    const e = a * a + b * b
    const pit = 1 - Math.min(1, Math.max(0, (e - 0.78) / 0.5))
    const hollow = pit * pit * (3 - 2 * pit)
    let f = 0.24 * sqrt(max(0, 1 - e * 0.72))
    const t = abs(a)
    f -= 0.1 * g(t - 0.42, 0.2) * g(b - 0.2, 0.12)
    f += 0.05 * g(b - 0.37, 0.07) * g(t - 0.4, 0.34)
    f += 0.12 * g(t, 0.13) * (b < 0.34 && b > -0.16 ? 1 : 0) * (0.55 + 0.45 * (0.34 - b) * 2)
    f -= 0.05 * g(b + 0.36, 0.035) * g(t, 0.28)
    f += 0.035 * g(b + 0.27, 0.06) * g(t, 0.34)
    f += 0.016 * abs(sin(a * 26)) * (b < -0.42 ? 1 : 0)
    // Locks of hair radiate around the face.
    const angle = Math.atan2(b, a)
    const hair = e > 0.7 && e < 2.5 ? 0.045 * abs(sin(angle * 17)) * (1 - abs(e - 1.5) / 1.1) : 0
    return hollow * (-0.27 + f) - max(0, hair)
  }
  const outline = (v: number) => w * (v < -0.55 ? sqrt(max(0, 1 - ((v + 0.55) / (h - 0.55)) ** 2)) : 1 - 0.1 * max(0, v))
  const at = (i: number, j: number, back: number): XYZ => {
    const v = -h + 0.02 + ((2 * h - 0.45) * j) / nv
    const u = (2 * (i / nu) - 1) * outline(v)
    const rim = 0.08 * max(0, abs((2 * i) / nu - 1) - 0.8) * 5
    return [x + u, y + v, z - 0.12 * u * u - rim * 0.4 + depth(u, v) + 0.12 * v - back]
  }
  const shade = (i: number, j: number) => {
    const p = at(i, j, 0)
    return min(1.08, 1.06 + 3.4 * min(0, depth(p[0] - x, p[1] - y)))
  }
  c.sheet(nu, nv, (_, __, i, j) => at(i, j, 0), shade)
  c.sheet(nu, 6, (_, __, i, j) => at(nu - i, j * 10, 0.62), () => 0.7)
  for (const i of [0, nu]) c.sheet(1, nv, (_, __, k, j) => at(i, j, i ? 0.62 * k : 0.62 * (1 - k)), () => 0.9)
  c.sheet(nu, 1, (_, __, i, j) => at(i, 0, 0.62 * (1 - j)), () => 0.7)
  c.sheet(nu, 1, (_, __, i, j) => at(i, nv, 0.62 * j), () => 1)
}

function maries(c: Chisel) {
  const y = floors.side
  shelf(c, 9.4, 15.1, 3.75, y, 2.7, { point: 0.4, tilt: -0.04 })
  cleft(c, 13.9, y, 0.8, 3.7, 1.14)
  person(c, { at: [10.45, y, 2.35], yaw: 0.6, dress: 'robe', head: 'hood', swags: 5, look: [0.2, -0.3] })
  person(c, { at: [11.05, y, 2.75], yaw: 0.75, dress: 'robe', head: 'veil', swags: 4, look: [0.1, -0.4], hands: [[0.04, 1.2, 0.24], [0.14, 1.2, 0.22]] })
  person(c, { at: [11.65, y, 2.2], yaw: 0.45, dress: 'robe', head: 'hood', swags: 5, look: [0.4, -0.35], tone: 0.93 })
  // Simon of Cyrene bends down for the cross.
  person(c, { at: [13.1, y, 2.75], yaw: -1.1, dress: 'tunic', head: 'cap', beard: true, size: 1.9, pelvis: [0.2, 0.86, 0], neck: [-0.24, 0.98, 0.12], look: [0, -0.8], feet: [[-0.12, 0, 0.12], [0.5, 0, -0.06]], hands: [[-0.44, 0.34, 0.2], [-0.22, 0.32, 0.32]] })
  beam(c, [11.55, y + 0.22, 3.3], [13.4, y + 1.0, 3.2], 0.3, [0, 0, 1])
}

function dice(c: Chisel) {
  const y = floors.upper
  shelf(c, -15.1, -9.4, 3.5, y, 2.4, { point: 0.55 })
  const seat = (x: number, z: number, yaw: number) => c.block([x, y, z], [x, y + 0.78, z], 0.72, 0.72, heading(yaw + PI / 2), 0.96, 0.85)
  for (const s of [-1, 1]) {
    const x = -12.2 + s * 1.35
    seat(x + s * 0.12, 2.3, s * 1.3)
    person(c, { at: [x, y, 2.45], yaw: -s * 1.15, dress: 'tunic', head: s > 0 ? 'cap' : 'bare', beard: s < 0, pelvis: [s * 0.06, 0.5, 0], neck: [-s * 0.18, 0.98, 0.06], look: [0, -0.5], feet: [[-s * 0.3 - 0.08, 0, 0.18], [-s * 0.26 + 0.1, 0, 0.1]], knees: [[-s, 1, 0.4], [-s, 1, 0]], hands: [[-s * 0.42, 0.52, 0.22], [-s * 0.36, 0.56, 0.02]] })
  }
  person(c, { at: [-12.5, y, 1.75], yaw: 0.2, dress: 'tunic', head: 'cap', pelvis: [0, 0.52, 0], neck: [0.04, 1.04, 0.12], look: [0.2, -0.6], feet: [[-0.16, 0, 0.3], [0.16, 0, 0.3]], knees: [[0, 1, 0.8], [0, 1, 0.8]], hands: [[-0.1, 0.6, 0.42], [0.18, 0.6, 0.4]], tone: 0.92 })
  // Table and dice have the shape of knuckle bones.
  for (const s of [-1, 1]) c.limb([[-12.2 + s * 0.3, y + 0.34, 2.75], [-12.2 + s * 0.3, y + 0.58, 2.75], [-12.2 + s * 0.3, y + 0.84, 2.75]], [[0.3, 0.32], [0.36, 0.38], [0.34, 0.36]], [1, 0, 0], { n: 10, square: 1 })
  c.block([-12.2, y, 2.72], [-12.2, y + 0.7, 2.72], 0.5, 0.42, [1, 0, 0], 1.3)
  for (const x of [-12.36, -12.0]) c.block([x, y + 0.84, 2.9], [x, y + 0.98, 2.9], 0.14, 0.14, heading(x))
}

function crucifixion(c: Chisel, steel: Chisel) {
  const y = floors.cross
  shelf(c, -5.4, 5.4, 3.6, y, 2.9, { peak: 0.12, point: 0.42 })
  // The cross lies level: two dark joists, seen from below as a cross.
  const top = y + 6.35,
    z = 2.15
  beam(steel, [-1.9, top, z], [1.9, top, z], 0.42, [0, 1, 0])
  beam(steel, [0, top + 0.02, 1.0], [0, top + 0.02, 3.4], 0.42, [0, 1, 0])
  c.limb([[0, y, z - 0.1], [0, y + 1.5, z]], [[0.34, 0.32], [0.24, 0.24]], [1, 0, 0], { n: 8 })
  person(c, { at: [0, y + 1.42, z + 0.12], size: 2.55, tone: 1.1, dress: 'nude', head: 'long', beard: true, pelvis: [0.03, 0.84, 0.16], neck: [0.0, 1.36, 0.4], look: [-0.12, -1.05, 0.06], feet: [[-0.035, 0.02, 0.06], [0.045, 0.02, 0.09]], knees: [[-0.05, 0, 1], [0.05, 0, 1]], hands: [[-0.48, 1.8, 0.05], [0.48, 1.8, 0.05]], elbows: [[-0.6, -0.4, 0.4], [0.6, -0.4, 0.4]] })
  person(c, { at: [-2.95, y, 2.05], yaw: 0.65, dress: 'robe', head: 'hood', swags: 5, look: [0.2, 0.18], hands: [[0.06, 1.28, 0.22], [0.16, 1.26, 0.2]] })
  person(c, { at: [-3.55, y, 1.75], yaw: 0.85, dress: 'robe', head: 'long', swags: 3, look: [0.1, -0.1], hands: [undefined, [0.4, 1.3, 0.12]], tone: 0.94 })
  person(c, { at: [-1.45, y, 2.5], yaw: 0.8, dress: 'seated', head: 'long', pelvis: [-0.06, 0.3, 0], neck: [0.12, 0.8, 0.08], look: [0, -0.62], feet: [[-0.34, 0, 0.05], [-0.3, 0, -0.12]], knees: [[0.6, 0.2, 1], [1, 0.2, 0.2]], hands: [[0.18, 0.22, 0.26], [0.3, 0.22, 0.12]], swags: 3 })
  // Skull of Adam, and the tomb with the stone rolled away.
  c.limb([[0.95, y, 2.72], [0.95, y + 0.13, 2.7], [0.95, y + 0.24, 2.64], [0.95, y + 0.4, 2.6], [0.95, y + 0.56, 2.58], [0.95, y + 0.65, 2.56]], [[0.13, 0.12], [0.16, 0.17], [0.23, 0.24], [0.27, 0.3], [0.21, 0.24], [0.07, 0.09]], [1, 0, 0], { n: 12, square: 0.95 })
  c.hollow(() => {
    for (const s of [-1, 1]) c.limb([[0.95 + s * 0.105, y + 0.31, 2.76], [0.95 + s * 0.1, y + 0.31, 2.866]], [[0.07, 0.066], [0.06, 0.055]], [1, 0, 0], { n: 8, square: 1 })
    c.limb([[0.95, y + 0.19, 2.8], [0.95, y + 0.19, 2.89]], [[0.05, 0.05], [0.04, 0.045]], [1, 0, 0], { n: 3, start: PI / 2 })
  })
  cleft(c, 2.6, y, 1.35, 1.9, 1.16)
  c.limb([[3.35, y, 2.0], [3.42, y + 0.5, 2.05], [3.4, y + 1.0, 1.95], [3.3, y + 1.3, 1.85]], [[0.5, 0.36], [0.66, 0.46], [0.52, 0.4], [0.16, 0.18]], [1, 0, 0], { n: 7, square: 0.9 })
  c.limb([[2.75, y + 6.6, 1.0], [2.75, y + 6.6, 1.25], [2.75, y + 6.6, 1.4]], [[0.56, 0.56], [0.56, 0.56], [0.36, 0.36]], [1, 0, 0], { n: 22, square: 1, shade: 1.12 })
}

function burial(c: Chisel) {
  const y = floors.upper
  shelf(c, 9.4, 15.1, 3.5, y, 2.4, { point: 0.45 })
  c.block([12.3, y, 2.2], [12.3, y + 0.62, 2.2], 2.5, 0.95, [1, 0, 0], 0.98, 0.9)
  person(c, { at: [12.6, y + 0.5, 2.55], yaw: 0.05, dress: 'nude', head: 'long', beard: true, pelvis: [0.06, 0.3, 0], neck: [-0.44, 0.52, 0.02], look: [-0.7, -0.5, -0.4], feet: [[0.82, 0.02, 0.04], [0.8, 0.02, 0.16]], knees: [[0, 1, 0], [0, 1, 0.2]], hands: [[-0.38, -0.02, 0.3], [0.12, 0.34, 0.2]] })
  person(c, { at: [10.7, y, 2.35], yaw: 0.95, dress: 'robe', head: 'cap', beard: true, neck: [0.18, 1.42, 0.08], look: [0, -0.7], hands: [[0.5, 0.86, 0.16], [0.42, 0.86, -0.1]], swags: 3 })
  person(c, { at: [13.85, y, 2.3], yaw: -0.9, dress: 'robe', head: 'hood', beard: true, neck: [-0.16, 1.42, 0.08], look: [0, -0.7], hands: [[-0.44, 0.7, 0.08], [-0.4, 0.7, 0.26]], swags: 3 })
  person(c, { at: [12.05, y, 1.6], yaw: 0, dress: 'robe', head: 'hood', look: [-0.15, -0.6], hands: [[-0.08, 0.98, 0.3], [0.1, 0.96, 0.3]], tone: 0.93 })
  // Cube and egg: the tomb and what will come out of it.
  c.block([13.2, y + 2.75, 1.0], [13.2, y + 2.75, 1.5], 0.8, 0.8, [1, 0, 0], 1, 1.02)
  c.limb([[13.2, y + 2.42, 1.62], [13.2, y + 2.56, 1.66], [13.2, y + 2.76, 1.68], [13.2, y + 2.98, 1.64], [13.2, y + 3.05, 1.6]], [[0.05, 0.05], [0.18, 0.17], [0.23, 0.2], [0.14, 0.13], [0.03, 0.03]], [1, 0, 0], { n: 12, square: 1, shade: 1.1 })
}

export const scenes = { supper, kiss, flagellation, denial, judgement, longinus, veronica, maries, dice, crucifixion, burial }
