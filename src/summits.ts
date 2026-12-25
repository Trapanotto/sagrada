import { piece } from './pieces'
import * as T from 'three'
import { circle, seed, vec, type Fabric, type XYZ } from './fabric'
import type { Palette } from './atelier'
import { Masonry, type RGB } from './masonry'
import { Clay } from './sculpt'

const { sin, cos, PI, abs, min, max, pow, hypot } = Math
const white: RGB = [1, 1, 1]
const paint = (hex: number): RGB => new T.Color(hex).toArray() as RGB

// --- The cross on the tower of Jesus Christ -------------------------------------
// Each of the six arms is one of Gaudí's double twisted columns: the section is
// the common part of two squares that turn against each other. It starts as a
// square at the centre and ends as a square turned by 45 degrees.
function twisted(phi: number, turn: number) {
  let r = Infinity
  for (const s of [-1, 1])
    for (let k = 0; k < 4; k++) {
      const c = cos(phi - s * turn - (k * PI) / 2)
      if (c > 1e-6) r = min(r, 1 / c)
    }
  return r
}
export function cross(f: Fabric, m: Palette, [x, y, z]: XYZ) {
  const skin = new Masonry(),
    glass = new Masonry(),
    steel = new Masonry()
  const rand = seed(20262)
  // Heights above the seat of the lower arm. The arms meet at 11.3 m.
  const centre = 11.25
  const arm = (axis: T.Vector3, u: T.Vector3, length: number, start: number, end: number, open: boolean) => {
    const v = axis.clone().cross(u)
    const steps = 10,
      sides = 16
    const size = (t: number) => start + (end - start) * pow(t, 1.7) + 0.06 * sin(PI * t)
    const at = (t: number, phi: number, out = 0): XYZ => {
      const r = twisted(phi, (t * PI) / 4) * size(t) + out
      return axis
        .clone()
        .multiplyScalar(t * length)
        .addScaledVector(u, r * cos(phi))
        .addScaledVector(v, r * sin(phi))
        .add(vec(0, centre, 0))
        .toArray() as XYZ
    }
    for (let j = 0; j < steps; j++)
      for (let i = 0; i < sides; i++) {
        const a = (i * circle) / sides,
          b = ((i + 1) * circle) / sides
        const s = j / steps,
          t = (j + 1) / steps
        // Triangular tiles of glazed ceramic, each with its own slight tone.
        const tone = () => 0.93 + 0.1 * rand()
        const flip = (i + j) % 2 === 0
        const p = at(s, a),
          q = at(s, b),
          r = at(t, b),
          w = at(t, a)
        for (const [A, B, C] of flip
          ? [
              [p, q, r],
              [p, r, w],
            ]
          : [
              [p, q, w],
              [q, r, w],
            ]) {
          const k = tone()
          const o = skin.vertex(A, A[0] + A[2], A[1], k)
          skin.vertex(B, B[0] + B[2], B[1], k)
          skin.vertex(C, C[0] + C[2], C[1], k)
          skin.triangle(o, o + 1, o + 2)
        }
      }
    // A long glazed wedge on each side widens towards the end of the arm.
    for (let k = 0; k < 4; k++) {
      const phi = (k * PI) / 2
      const spread = (t: number) => 0.62 * pow((t - 0.3) / 0.62, 1.25)
      const n = 5
      for (let j = 0; j < n; j++) {
        const s = 0.3 + (0.62 * j) / n,
          t = 0.3 + (0.62 * (j + 1)) / n
        for (const e of [-1, 1]) {
          const p = at(s, phi, 0.035),
            q = at(s, phi + e * spread(s) * 0.7, 0.035)
          const r = at(t, phi + e * spread(t) * 0.7, 0.035),
            w = at(t, phi, 0.035)
          glass.quad(p, q, r, w)
          steel.bar(q, r, 0.055, 0.055, axis, 1)
        }
        steel.bar(at(t, phi - spread(t) * 0.7, 0.05), at(t, phi + spread(t) * 0.7, 0.05), 0.035, 0.035, axis, 1)
      }
    }
    if (!open) return
    // The end face is a square standing on its corner with a four-pointed window.
    const rim = Array.from({ length: 16 }, (_, i) => at(1, (i * circle) / 16 + PI / 4))
    const nose = axis
      .clone()
      .multiplyScalar(length + 0.34)
      .add(vec(0, centre, 0))
    const star = Array.from({ length: 16 }, (_, i) => {
      const a = (i * circle) / 16
      const r = end * (0.42 + 0.74 * pow(abs(cos(2 * a)), 2.4))
      return axis
        .clone()
        .multiplyScalar(length + 0.2 - 0.1 * abs(cos(2 * a)))
        .addScaledVector(u, r * cos(a + PI / 4))
        .addScaledVector(v, r * sin(a + PI / 4))
        .add(vec(0, centre, 0))
        .toArray() as XYZ
    })
    for (let i = 0; i < 16; i++) {
      const n = (i + 1) % 16
      skin.quad(rim[i], rim[n], star[n], star[i], 0.98)
      const o = glass.vertex(star[i], 0, 0)
      glass.vertex(star[n], 0, 0)
      glass.vertex(nose.toArray() as XYZ, 0, 0)
      glass.triangle(o, o + 1, o + 2)
      steel.bar(star[i], star[n], 0.055, 0.055, axis, 1)
    }
  }
  const X = vec(1, 0, 0),
    Y = vec(0, 1, 0),
    Z = vec(0, 0, 1)
  arm(Y.clone().negate(), X, 11.25, 1.02, 1.62, false)
  arm(Y, X, 5.55, 1.02, 1.95, true)
  for (const [axis, side] of [
    [X, Y],
    [X.clone().negate(), Y],
    [Z, Y],
    [Z.clone().negate(), Y],
  ])
    arm(axis, side, 6.55, 1.02, 1.95, true)
  f.add(m.enamel, skin.geometry('Kreuz / Keramik', 7), [x, y, z])
  f.add(m.crystal, glass.geometry('Kreuz / Glas', 20), [x, y, z])
  f.add(m.galvanised, steel.geometry('Kreuz / Fassung', 20), [x, y, z])
}

// --- Lettering ------------------------------------------------------------------
const strokes: Record<string, number[][]> = {
  A: [[0, 0, 0.5, 1], [0.5, 1, 1, 0], [0.22, 0.38, 0.78, 0.38]],
  C: [[1, 0.88, 0.5, 1], [0.5, 1, 0, 0.5], [0, 0.5, 0.5, 0], [0.5, 0, 1, 0.12]],
  D: [[0, 0, 0, 1], [0, 1, 0.8, 0.75], [0.8, 0.75, 0.8, 0.25], [0.8, 0.25, 0, 0]],
  I: [[0.5, 0, 0.5, 1]],
  L: [[0, 1, 0, 0], [0, 0, 0.9, 0]],
  M: [[0, 0, 0.1, 1], [0.1, 1, 0.5, 0.35], [0.5, 0.35, 0.9, 1], [0.9, 1, 1, 0]],
  N: [[0, 0, 0, 1], [0, 1, 1, 0], [1, 0, 1, 1]],
  O: [[0.5, 1, 0, 0.5], [0, 0.5, 0.5, 0], [0.5, 0, 1, 0.5], [1, 0.5, 0.5, 1]],
  S: [[1, 0.9, 0.3, 1], [0.3, 1, 0.1, 0.68], [0.1, 0.68, 0.9, 0.34], [0.9, 0.34, 0.7, 0], [0.7, 0, 0, 0.1]],
  T: [[0.5, 0, 0.5, 1], [0, 1, 1, 1]],
  U: [[0, 1, 0.08, 0.2], [0.08, 0.2, 0.5, 0], [0.5, 0, 0.92, 0.2], [0.92, 0.2, 1, 1]],
}

/** Dark, stepped cone between the last stone panel and the cross. */
function plinth(f: Fabric, m: Palette, foot: number, top: number) {
  const body = new Masonry(),
    letters = new Masonry(),
    palms = new Masonry()
  const radius = (y: number) => 2.72 + (1.72 - 2.72) * pow((y - foot) / (top - foot), 0.9)
  body.tint = [0.5, 0.36, 0.26]
  palms.tint = paint(0xe2ddc9)
  const words = ['TU SOLUS', 'SANCTUS', 'TU SOLUS', 'DOMINUS', 'TU SOLUS', 'ALTISSIMUS']
  const levels = 13
  for (let i = 0; i < 12; i++) {
    const a = (i * circle) / 12,
      b = a + circle / 12,
      mid = (a + b) / 2
    const normal = vec(sin(mid), 0, cos(mid)),
      side = vec(cos(mid), 0, -sin(mid))
    const face = (u: number, y: number, d: number): XYZ => {
      const r = radius(y) * cos(PI / 12) + d
      return [normal.x * r + side.x * u, y, normal.z * r + side.z * u]
    }
    for (let k = 0; k < levels; k++) {
      const y0 = foot + ((top - foot) * k) / levels,
        y1 = foot + ((top - foot) * (k + 1)) / levels
      const w0 = (radius(y0) + 0.13) * sin(PI / 12),
        w1 = radius(y1) * sin(PI / 12)
      body.quad(face(-w0, y0, 0.13), face(w0, y0, 0.13), face(w1, y1, 0), face(-w1, y1, 0), 0.9 + (k % 2) * 0.2)
      body.quad(face(-w0, y0, -0.1), face(w0, y0, -0.1), face(w0, y0, 0.13), face(-w0, y0, 0.13), 0.6)
      // Toothed corners give the cone its serrated outline.
      const R = radius(y0) + 0.05
      const out = vec(sin(a), 0, cos(a)),
        across = vec(cos(a), 0, -sin(a))
      body.bar(
        [out.x * R, y0, out.z * R],
        [out.x * (R + 0.2), y0 + (y1 - y0) * 0.72, out.z * (R + 0.2)],
        0.19,
        0.3,
        across,
        1.25,
        0.75,
      )
    }
    if (i % 2 === 0) {
      const word = words[i / 2]
      const pitch = (top - foot - 0.7) / max(8, word.length)
      ;[...word].forEach((letter, j) => {
        if (letter === ' ') return
        // The words run down the face, one upright letter below the other.
        const y = top - 0.4 - (j + 1) * pitch
        const w = radius(y) * sin(PI / 12) * 1.12,
          h = pitch * 0.74
        for (const [p, q, r, s] of strokes[letter])
          letters.bar(
            face((p - 0.5) * w, y + q * h, 0.17),
            face((r - 0.5) * w, y + s * h, 0.17),
            0.15,
            0.12,
            normal,
            1,
          )
      })
      continue
    }
    // Palm branches flank the inscriptions.
    palms.bar(face(0, foot + 0.3, 0.17), face(0, top - 0.5, 0.17), 0.1, 0.1, normal)
    for (let k = 1; k < 22; k++) {
      const y = foot + 0.3 + ((top - foot - 1.4) * k) / 22
      const w = radius(y) * sin(PI / 12) * 0.78
      for (const s of [-1, 1])
        palms.bar(face(0, y, 0.17), face(s * w, y + 0.46, 0.14), 0.085, 0.08, normal, 1, 0.35)
    }
  }
  f.add(m.quarry, body.geometry('Kreuzsockel', 10), [0, 0, -60])
  f.add(m.enamel, palms.geometry('Kreuzsockel / Palmen', 10), [0, 0, -60])
  f.add(m.enamel, letters.geometry('Kreuzsockel / Inschrift', 10), [0, 0, -60])
  // White lozenges seal the joint below the ceramic arm.
  const seal = new Masonry()
  for (let i = 0; i < 12; i++) {
    const a = (i * circle) / 12,
      b = a + circle / 24,
      c = a + circle / 12
    const at = (t: number, r: number, y: number): XYZ => [r * sin(t), y, r * cos(t)]
    seal.quad(at(a, 1.75, top), at(b, 1.92, top - 0.62), at(c, 1.75, top), at(b, 1.5, top + 0.66), 1)
  }
  f.add(m.enamel, seal.geometry('Kreuzsockel / Kranz', 10), [0, 0, -60])
}

// --- The four living creatures -----------------------------------------------------
export type Being = 'Mensch' | 'Löwe' | 'Stier' | 'Adler'
/** Head, chest and forelimbs in one modelled skin. Each reads from its outline. */
export function figure(kind: Being) {
  const c = new Clay()
  let detail: (x: number, y: number, z: number) => number = () => 0
  if (kind === 'Mensch') {
    // A robed man with a beard, holding the open book before his chest.
    c.limb([0, 0.1, 0], [0, 1.5, 0], 0.82, 0.56, 0.2)
    c.ball([0, 1.95, 0], [0.74, 0.5, 0.44], 0.3)
    c.limb([0, 2.2, 0], [0, 2.62, 0.04], 0.24, 0.2, 0.18)
    c.ball([0, 3.02, 0.08], [0.33, 0.45, 0.38], 0.08)
    c.ball([0, 3.12, -0.08], [0.43, 0.46, 0.42], 0.05)
    for (const s of [-1, 1]) {
      c.limb([s * 0.4, 3.0, -0.08], [s * 0.42, 2.42, 0.02], 0.15, 0.1, 0.12)
      c.limb([s * 0.68, 2.08, 0], [s * 0.82, 1.42, 0.3], 0.25, 0.22, 0.14)
      c.limb([s * 0.82, 1.42, 0.3], [s * 0.4, 1.28, 0.78], 0.22, 0.13, 0.1)
      c.ball([s * 0.13, 3.07, 0.45], [0.085, 0.05, 0.06], 0.05, true)
      c.limb([s * 0.05, 3.16, 0.44], [s * 0.24, 3.14, 0.38], 0.045, 0.035, 0.05)
    }
    c.limb([0, 3.12, 0.44], [0, 2.95, 0.53], 0.045, 0.07, 0.05)
    c.limb([0, 2.78, 0.36], [0, 2.44, 0.34], 0.21, 0.07, 0.1)
    detail = (x, y, z) =>
      y < 2.2
        ? 0.035 * sin(9 * Math.atan2(x, z) + 1.4 * sin(y * 1.8)) * Math.min(1, (2.2 - y) * 0.9)
        : y > 2.4 && z < 0.24
          ? 0.02 * sin(y * 16 + 5 * x)
          : 0
  } else if (kind === 'Löwe') {
    c.limb([0, 0.3, -0.25], [0, 1.7, 0], 0.78, 0.74, 0.3)
    c.ball([0, 2.4, -0.2], [0.98, 1.06, 0.58], 0.2)
    c.ball([0, 2.72, 0.46], [0.5, 0.54, 0.42], 0.1)
    c.limb([0, 2.66, 0.66], [0, 2.5, 1.02], 0.3, 0.23, 0.12)
    c.ball([0, 2.64, 1.16], [0.14, 0.085, 0.1], 0.06)
    c.ball([0, 2.33, 1.0], [0.19, 0.07, 0.22], 0.05, true)
    c.limb([0, 2.2, 0.72], [0, 2.18, 0.94], 0.19, 0.12, 0.08)
    for (const s of [-1, 1]) {
      c.ball([s * 0.56, 3.28, 0.2], [0.17, 0.2, 0.12], 0.08)
      c.ball([s * 0.2, 2.86, 0.84], [0.09, 0.055, 0.08], 0.06, true)
      c.limb([s * 0.12, 2.98, 0.82], [s * 0.36, 2.96, 0.72], 0.06, 0.05, 0.08)
      c.limb([s * 0.5, 1.7, 0.3], [s * 0.46, 0.5, 0.62], 0.3, 0.2, 0.16)
      c.ball([s * 0.46, 0.3, 0.78], [0.25, 0.16, 0.34], 0.1)
    }
    detail = (x, y, z) => {
      const ring = hypot(x / 0.56, (y - 2.62) / 0.6)
      const face = z > 0.12 ? 1 - Math.min(1, Math.max(0, (ring - 0.95) * 4)) : 0
      const mane = Math.min(1, Math.max(0, (y - 1.35) * 1.4))
      return (1 - face) * mane * (0.075 * sin(17 * Math.atan2(x, y - 2.5) + 2.2 * sin(6 * hypot(x, y - 2.5))) - 0.03)
    }
  } else if (kind === 'Stier') {
    c.limb([0, 0.3, -0.25], [0, 1.6, 0], 0.86, 0.84, 0.3)
    c.ball([0, 2.2, -0.02], [0.8, 0.78, 0.7], 0.3)
    c.ball([0, 2.84, 0.34], [0.5, 0.44, 0.42], 0.14)
    c.limb([0, 2.74, 0.6], [0, 2.3, 1.12], 0.36, 0.27, 0.16)
    c.ball([0, 2.2, 1.22], [0.3, 0.2, 0.2], 0.1)
    c.limb([0, 2.1, 0.5], [0, 1.2, 0.6], 0.2, 0.08, 0.25)
    for (const s of [-1, 1]) {
      c.limb([s * 0.36, 3.1, 0.3], [s * 0.92, 3.26, 0.3], 0.17, 0.13, 0.08)
      c.limb([s * 0.92, 3.26, 0.3], [s * 1.02, 3.86, 0.42], 0.13, 0.035, 0.05)
      c.ball([s * 0.72, 2.88, 0.24], [0.3, 0.12, 0.09], 0.08)
      c.ball([s * 0.33, 2.76, 0.72], [0.07, 0.07, 0.08], 0.05, true)
      c.ball([s * 0.13, 2.22, 1.4], [0.06, 0.05, 0.07], 0.04, true)
      c.limb([s * 0.5, 1.5, 0.3], [s * 0.46, 0.5, 0.62], 0.3, 0.19, 0.16)
      c.ball([s * 0.46, 0.26, 0.7], [0.23, 0.18, 0.27], 0.08)
    }
    detail = (x, y, z) => (y > 2.75 && z > 0.1 && Math.abs(x) < 0.3 ? 0.03 * sin(18 * x) * sin(15 * y) : 0)
  } else {
    c.limb([0, 0.35, -0.2], [0, 2.1, 0], 0.62, 0.66, 0.3)
    c.limb([0, 2.2, 0], [0, 2.75, 0.16], 0.5, 0.36, 0.3)
    c.ball([0, 3.0, 0.24], [0.4, 0.37, 0.45], 0.12)
    c.limb([0, 3.02, 0.62], [0, 2.96, 0.94], 0.2, 0.15, 0.08)
    c.limb([0, 2.96, 0.94], [0, 2.66, 1.1], 0.15, 0.03, 0.06)
    for (const s of [-1, 1]) {
      c.ball([s * 0.29, 3.04, 0.52], [0.09, 0.075, 0.09], 0.05, true)
      c.limb([s * 0.12, 3.17, 0.62], [s * 0.36, 3.2, 0.36], 0.065, 0.06, 0.05)
      c.limb([s * 0.34, 0.8, 0.2], [s * 0.36, 0.34, 0.44], 0.3, 0.13, 0.12)
      for (const t of [-1, 0, 1]) c.limb([s * 0.36, 0.32, 0.44], [s * 0.36 + t * 0.2, 0.12, 0.86], 0.09, 0.04, 0.05)
    }
    c.limb([0, 0.6, -0.5], [0, 0.05, -1.0], 0.4, 0.22, 0.2)
    detail = (x, y, z) =>
      z > 0.6 ? 0 : 0.03 * Math.abs(sin(7 * Math.atan2(x, z + 0.2) + (Math.floor(y * 5) % 2) * 1.57)) - 0.026 * ((y * 5) % 1)
  }
  return c.mesh('Lebewesen / Gestalt ' + kind, 0.065, detail)
}

function wings(kind: Being) {
  const body = new Masonry()
  const X = vec(1, 0, 0)
  // The open book with the initials of the evangelist rests at the feet.
  const low = kind === 'Mensch' ? 1.1 : -0.05,
    out = kind === 'Mensch' ? 0.9 : 1.12
  for (const s of [-1, 1]) {
    const a: XYZ = [0, low, out],
      b: XYZ = [s * 0.55, low + 0.05, out - 0.2],
      c: XYZ = [s * 0.55, low + 0.68, out - 0.34],
      d: XYZ = [0, low + 0.63, out - 0.12]
    body.quad(a, b, c, d, 1.08)
    body.bar(b, c, 0.07, 0.12, X, 0.8)
  }
  // Raised wings. Three rows of feathers overlap from the shoulder to the tip.
  for (const s of [-1, 1]) {
    const root = (t: number): T.Vector3 =>
      vec(s * (0.62 + 0.98 * sin(t * 1.9)), 1.5 + 2.35 * t, -0.42 - 0.26 * sin(t * 2.6))
    for (const [row, count, long, wide] of [
      [0, 11, 3.05, 0.42],
      [1, 9, 1.95, 0.4],
      [2, 7, 1.05, 0.38],
    ]) {
      for (let i = 0; i < count; i++) {
        const t = i / (count - 1)
        const p = root(t * 0.98)
        const lean = 1.22 - 1.13 * t
        const l = long * (0.62 + 0.46 * sin(PI * (0.2 + 0.62 * t)))
        const dir = vec(s * sin(lean), cos(lean), -0.05).normalize()
        const side = vec(dir.y, -dir.x, 0)
        const lift = 0.09 * row + 0.012 * i
        const seam = [0, 0.45, 0.8, 1]
        const span = [0.6, 1, 0.82, 0.12]
        for (let k = 0; k < 3; k++) {
          const at = (q: number, e: number, d: number) =>
            p
              .clone()
              .addScaledVector(dir, seam[q] * l)
              .addScaledVector(side, e * wide * span[q] * 0.5)
              .add(vec(0, 0, d + lift + 0.2 * seam[q] * seam[q]))
              .toArray() as XYZ
          const tone = 0.94 + 0.05 * ((i + row) % 2)
          for (const e of [-1, 1]) body.quad(at(k, 0, 0.09), at(k, e, 0), at(k + 1, e, 0), at(k + 1, 0, 0.09), tone)
          body.quad(at(k, -1, 0), at(k, 1, 0), at(k + 1, 1, 0), at(k + 1, -1, 0), 0.8)
        }
      }
    }
  }
  return body.geometry('Lebewesen / Flügel ' + kind, 32)
}
function evangelists(f: Fabric, m: Palette) {
  const kinds: Record<string, [Being, string]> = {
    '-1,1': ['Mensch', 'MT'],
    '1,1': ['Adler', 'IO'],
    '-1,-1': ['Stier', 'LC'],
    '1,-1': ['Löwe', 'MC'],
  }
  const hoop = new T.TorusGeometry(0.78, 0.36, 14, 40)
  for (const s of [-1, 1])
    for (const t of [-1, 1]) {
      const x = 10 * s,
        z = -60 + 10 * t
      const [kind] = kinds[s + ',' + t]
      const turn = Math.atan2(s, t)
      // White ceramic spine with a serrated edge between tower and ring.
      const neck = new Masonry()
      for (let i = 0; i < 8; i++) {
        const a = (i * circle) / 8,
          b = ((i + 1) * circle) / 8
        for (let k = 0; k < 6; k++) {
          const y0 = 124 + k * 0.66,
            y1 = y0 + 0.66
          const r0 = 1.12 - 0.095 * k,
            r1 = 0.98 - 0.095 * k
          const p = (q: number, r: number, y: number): XYZ => [r * sin(q), y, r * cos(q)]
          neck.quad(p(a, r0, y0), p(b, r0, y0), p(b, r1, y1), p(a, r1, y1), i % 2 ? 1 : 0.86)
          neck.bar(p(a, r0, y0), p(a, r0 + 0.2, y0 + 0.46), 0.14, 0.24, vec(cos(a), 0, -sin(a)), 1, 0.5)
        }
      }
      f.add(m.enamel, neck.geometry('Evangelist / Hals', 14), [x, 0, z])
      f.add(m.gold, hoop, [x, 128.55, z], [1, 0.92, 1.35], turn)
      f.add(m.gold, new T.CylinderGeometry(1.24, 0.74, 0.62, 8), [x, 129.68, z], [1, 1, 1], turn)
      for (const part of [piece('being/' + kind, () => figure(kind)), wings(kind)]) f.add(m.enamel, part, [x, 129.95, z], [1.12, 0.95, 1.12], turn)
    }
}

// --- Mary's crown and star ---------------------------------------------------------
function morningStar(f: Fabric, m: Palette) {
  const x = 0,
    z = -81
  const crown = new Masonry()
  crown.tint = [1.05, 0.98, 0.9]
  const at = (a: number, r: number, y: number): XYZ => [r * sin(a), y, r * cos(a)]
  const stars = new Masonry()
  for (let i = 0; i < 12; i++) {
    const a = (i * circle) / 12,
      d = circle / 24
    // Twelve points, each a pair of blades leaning towards the shaft.
    crown.quad(at(a - d, 2.55, 118), at(a, 2.72, 118), at(a, 2.36, 122.1), at(a, 2.36, 122.1), 1)
    crown.quad(at(a, 2.72, 118), at(a + d, 2.55, 118), at(a, 2.36, 122.1), at(a, 2.36, 122.1), 0.95)
    crown.quad(at(a + d, 2.2, 118), at(a - d, 2.2, 118), at(a, 2.3, 122.1), at(a, 2.3, 122.1), 0.7)
    const c = vec(...at(a, 2.34, 122.55))
    for (let k = 0; k < 7; k++) {
      const q = (k * PI) / 7
      const w = vec(cos(a), 0, -sin(a))
      const dir = vec(0, cos(q), 0).addScaledVector(w, sin(q)).addScaledVector(vec(sin(a), 0, cos(a)), 0.5 * cos(3 * q))
      const p = c.clone().addScaledVector(dir, 0.62),
        o = c.clone().addScaledVector(dir, -0.62)
      stars.bar(c.toArray() as XYZ, p.toArray() as XYZ, 0.13, 0.13, w, 1, 0.1)
      stars.bar(c.toArray() as XYZ, o.toArray() as XYZ, 0.13, 0.13, w, 1, 0.1)
    }
  }
  f.add(m.quarry, crown.geometry('Krone Mariens', 10), [x, 0, z])
  f.add(m.iron, stars.geometry('Krone Mariens / Sterne', 10), [x, 0, z])
  // Six blue mosaic legs join into one slender shaft, which splits into three arms.
  const shaft = new Masonry()
  const rand = seed(1208)
  const blues = [0x1f5f9e, 0x3d86bd, 0x7fb4d6, 0xe9eff2, 0x2a4f86].map(paint)
  const tube = (path: (t: number) => XYZ, r: (t: number) => number, n: number, sides = 8) => {
    for (let k = 0; k < n; k++)
      for (let i = 0; i < sides; i++) {
        const P = vec(...path(k / n)),
          Q = vec(...path((k + 1) / n))
        const dir = Q.clone().sub(P).normalize()
        const u = vec(1, 0, 0.001).cross(dir).normalize(),
          v = dir.clone().cross(u)
        const p = (c: T.Vector3, j: number, w: number) =>
          c
            .clone()
            .addScaledVector(u, w * cos((j * circle) / sides))
            .addScaledVector(v, w * sin((j * circle) / sides))
            .toArray() as XYZ
        shaft.tint = blues[Math.floor(pow(rand(), 1.4) * blues.length)]
        shaft.quad(p(P, i, r(k / n)), p(P, i + 1, r(k / n)), p(Q, i + 1, r((k + 1) / n)), p(Q, i, r((k + 1) / n)))
      }
  }
  for (let i = 0; i < 6; i++) {
    const a = (i * circle) / 6
    tube(
      (t) => at(a, 1.92 * pow(1 - t, 1.45) + 0.24, 118 + 11.2 * t),
      (t) => 0.27 - 0.06 * t,
      26,
    )
  }
  tube((t) => [0, 128.2 + 3 * t, 0], (t) => 0.62 - 0.3 * t, 7, 10)
  for (let i = 0; i < 3; i++) {
    const a = (i * circle) / 3
    tube((t) => at(a, 0.16 + 0.62 * t, 130.4 + 2.2 * t), () => 0.17, 6)
  }
  f.add(m.enamel, shaft.geometry('Schaft der Jungfrau', 12), [x, 0, z])
  // Twelve-pointed glass star on the vertices of an icosahedron, edged in steel.
  const star = new Masonry(),
    edges = new Masonry()
  const solid = new T.IcosahedronGeometry(1, 0).attributes.position as T.BufferAttribute
  const centre = vec(0, 134.35, 0)
  const tips: T.Vector3[] = [],
    faces: [number, number, number][] = []
  const id = (p: T.Vector3) => {
    let k = tips.findIndex((t) => t.distanceTo(p) < 0.01)
    if (k < 0) k = tips.push(p) - 1
    return k
  }
  for (let i = 0; i < solid.count; i += 3)
    faces.push([0, 1, 2].map((j) => id(vec(0, 0, 0).fromBufferAttribute(solid, i + j))) as [number, number, number])
  // Stand the star on one point.
  const upright = new T.Quaternion().setFromUnitVectors(tips[0].clone().normalize(), vec(0, 1, 0))
  for (const t of tips) t.applyQuaternion(upright)
  tips.forEach((tip, i) => {
    const near = faces
      .filter((q) => q.includes(i))
      .map((q) =>
        tips[q[0]]
          .clone()
          .add(tips[q[1]])
          .add(tips[q[2]])
          .normalize()
          .multiplyScalar(1.12)
          .add(centre),
      )
    const u = vec(0.3, 0.5, 0.8).cross(tip).normalize(),
      v = tip.clone().cross(u)
    near.sort((p, q) => {
      const angle = (w: T.Vector3) => Math.atan2(w.clone().sub(centre).dot(v), w.clone().sub(centre).dot(u))
      return angle(p) - angle(q)
    })
    const end = tip.clone().multiplyScalar(3.62).add(centre)
    near.forEach((p, k) => {
      const q = near[(k + 1) % near.length]
      const o = star.vertex(p.toArray() as XYZ, 0, 0)
      star.vertex(q.toArray() as XYZ, 0, 0)
      star.vertex(end.toArray() as XYZ, 0, 0)
      star.triangle(o, o + 1, o + 2)
      edges.bar(p.toArray() as XYZ, end.toArray() as XYZ, 0.085, 0.085, tip, 1, 0.5)
      edges.bar(p.toArray() as XYZ, q.toArray() as XYZ, 0.07, 0.07, tip, 1)
    })
  })
  f.add(m.starlight, star.geometry('Morgenstern', 5), [x, 0, z])
  f.add(m.iron, edges.geometry('Morgenstern / Fassung', 10), [x, 0, z])
}

export function summits(f: Fabric, m: Palette) {
  plinth(f, m, 142.5, 155.5)
  cross(f, m, [0, 155.36, -60])
  evangelists(f, m)
  morningStar(f, m)
  // Walkways tie the four evangelists to the tower of Jesus Christ.
  for (const s of [-1, 1])
    for (const t of [-1, 1])
      for (const y of [86, 101]) {
        const p = (d: number, h: number, o = 0): XYZ => [
          s * (d + o) * Math.SQRT1_2,
          h,
          -60 + t * (d - o) * Math.SQRT1_2,
        ]
        const a = Math.atan2(s, t)
        const inner = y === 86 ? 7.4 : 5.7
        const length = (y === 86 ? 11.1 : 11.85) - inner
        f.box(m.ivory, p(inner + length / 2, y), [1.5, 0.34, length], a)
        for (const o of [-0.7, 0.7]) {
          f.line(m.iron, p(inner, y + 1.25, o), p(inner + length, y + 1.25, o), 0.035)
          for (let k = 0; k <= 5; k++)
            f.line(m.iron, p(inner + (length * k) / 5, y, o), p(inner + (length * k) / 5, y + 1.25, o), 0.02)
        }
      }
}
export { white }
