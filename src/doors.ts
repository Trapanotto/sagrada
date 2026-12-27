import * as T from 'three'
import { Carving } from './carving'
import { flower } from './sculpture'
import { circle, type XYZ, seed } from './fabric'

/**
 * The side doors of the Nativity front are bronze thickets in natural colours:
 * wild roses on the door of Faith, irises and reeds on the door of Hope.
 * One wing is 2.16 m wide and 7.7 m high, its foot stands at the origin.
 */
const { sin, cos, PI, abs, floor } = Math

class Thicket {
  private xyz: number[] = []
  private dye: number[] = []
  private faces: number[] = []
  sheet(rows: number, columns: number, colour: (u: number, v: number) => T.Color, at: (u: number, v: number) => XYZ) {
    const first = this.xyz.length / 3
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= columns; i++) {
        this.xyz.push(...at(i / columns, j / rows))
        colour(i / columns, j / rows).toArray(this.dye, this.dye.length)
        if (i === columns || j === rows) continue
        const a = first + j * (columns + 1) + i
        this.faces.push(a, a + 1, a + columns + 2, a, a + columns + 2, a + columns + 1)
      }
  }
  stem(path: XYZ[], radius: number, colour: T.Color) {
    const line = new T.CatmullRomCurve3(path.map((p) => new T.Vector3(...p)))
    const n = path.length * 3,
      points = line.getPoints(n)
    this.sheet(n, 5, () => colour, (u, v) => {
      const p = points[Math.round(v * n)],
        a = PI * (u - 0.5) * 1.5,
        r = radius * (1 - 0.45 * v)
      return [p.x + r * sin(a), p.y, p.z + r * cos(a)]
    })
  }
  /** A blade that leaves the ground, bends and is folded along its rib. */
  leaf([x, y, z]: XYZ, turn: number, length: number, width: number, lift: number, colour: T.Color, blunt = 0.8, bend = 0) {
    const mix = new T.Color()
    this.sheet(
      7,
      4,
      (u, v) => mix.copy(colour).multiplyScalar((0.62 + 0.5 * v) * (u === 0.5 ? 1.25 : 1) * (0.92 + 0.16 * abs(u - 0.5))),
      (u, v) => {
        const s = 2 * u - 1
        const w = s * width * sin(PI * Math.min(1, 0.04 + 0.96 * v)) ** blunt
        const a = turn + bend * v
        const d = v * length
        return [x + d * sin(a) + w * cos(a), y + d * cos(a) - w * sin(a), z + lift * sin(PI * v * 0.72) - 0.3 * abs(w) * (1 - 0.4 * v)]
      },
    )
  }
  geometry(name: string, detail: number) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.xyz, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.dye, 3))
    g.setIndex(this.faces)
    g.computeVertexNormals()
    g.name = name
    g.userData.detail = detail
    return g
  }
}

const greens = ['#4f7350', '#3f6a55', '#6a8152', '#577a45', '#7d8a55', '#3d5d4c'].map((c) => new T.Color(c))
const wood = new T.Color('#6d5038')
const honey = new T.Color('#d3a23c')

export function thicket(hope: boolean, wing: number) {
  const c = new Thicket(),
    rng = seed(911 + wing * 37 + (hope ? 400 : 0))
  const half = 1.05,
    top = 7.62
  const keep = (x: number) => Math.max(-half + 0.06, Math.min(half - 0.06, x))
  const green = () => greens[floor(rng() * greens.length)]
  // The bed is chased bronze, almost black in the hollows.
  const bed = new T.Color('#22372f'),
    worn = new T.Color('#4a5a45'),
    tone = new T.Color()
  const wave = (u: number, v: number) => sin(u * 23 + 5 * sin(v * 31)) * cos(v * 74 + 4 * sin(u * 9))
  c.sheet(
    90,
    26,
    (u, v) => tone.lerpColors(bed, worn, 0.3 + 0.3 * wave(u, v)),
    (u, v) => [(2 * u - 1) * half, v * 7.72, 0.004 + 0.012 * wave(u, v)],
  )
  if (hope) {
    // Three storeys of reeds and irises, each growing out of the one below.
    for (let k = 0; k < 5; k++)
      for (let i = 0; i < 44; i++) {
        const x = keep(-half + ((i + rng()) / 44) * 2 * half),
          y = 0.1 + k * 1.46 + 0.5 * rng()
        const long = Math.min(1.25 + 0.8 * rng(), top - y)
        const lean = (0.34 * (rng() - 0.5) - 0.22 * x) * (long / 1.8)
        c.leaf([x, y, 0.02 + 0.05 * rng()], lean, long, 0.03 + 0.024 * rng(), 0.05 + 0.05 * rng(), green(), 0.45, 0.3 * (rng() - 0.5))
      }
    const petals = ['#8a78b8', '#7466a8', '#a493c4', '#c9bcd6'].map((v) => new T.Color(v))
    for (let i = 0; i < 34; i++) {
      const x = keep((2 * ((i * 0.618) % 1) - 1) * 0.98),
        y = 0.8 + (i / 34) * 6.5 + 0.35 * rng()
      c.stem([[x - 0.05, y - 0.8, 0.05], [x + 0.02, y - 0.4, 0.09], [x, y, 0.13]], 0.016, greens[3])
      const hue = petals[floor(rng() * petals.length)]
      // Three falls hang outwards, three standards close above them.
      for (const a of [PI, PI - 1.15, PI + 1.15]) c.leaf([x, y, 0.13], a, 0.17, 0.062, 0.055, hue, 0.6)
      for (const a of [0, -0.5, 0.5]) c.leaf([x, y, 0.13], a, 0.16, 0.05, 0.035, hue.clone().lerp(petals[3], 0.35), 0.6)
      c.leaf([x, y - 0.012, 0.165], PI, 0.07, 0.014, 0.02, honey)
    }
  } else {
    // Briars climb from the threshold and cross each other.
    const petals = ['#d9a5a0', '#e3c0b4', '#c98988', '#ead5c6'].map((v) => new T.Color(v))
    for (let i = 0; i < 11; i++) {
      const start = -half + ((i + 0.5) / 11) * 2 * half,
        phase = 6 * rng()
      const vine = (t: number): XYZ => [keep(start + 0.26 * sin(t * 7 + phase) + 0.08 * sin(t * 17)), 0.05 + t * (top - 0.3), 0.045 + 0.035 * sin(t * 13 + i * 2)]
      c.stem(Array.from({ length: 26 }, (_, k) => vine(k / 25)), 0.028, wood)
      for (let k = 0; k < 34; k++) {
        const t = (k + rng()) / 34.6,
          [x, y, z] = vine(t),
          side = k % 2 ? 1 : -1
        const a = side * (0.6 + 0.9 * rng()),
          hue = green()
        // Leaves of the dog rose come in fives along a common stalk.
        const long = 0.2 + 0.12 * rng()
        for (let n = 0; n < 5; n++) {
          const d = long * [0.35, 0.35, 0.72, 0.72, 0.95][n]
          const q = a + [-1.05, 1.05, -0.85, 0.85, 0][n]
          c.leaf([keep(x + d * sin(a)), Math.min(top - 0.1, y + d * cos(a)), z + 0.03], q, 0.13 + 0.05 * rng(), 0.036 + 0.012 * rng(), 0.03 + 0.03 * rng(), hue, 0.75)
        }
        if (k % 5 === i % 5) {
          const fx = keep(x + 0.12 * side),
            fy = Math.min(top - 0.2, y + 0.1),
            pink = petals[floor(rng() * petals.length)],
            size = 0.085 + 0.03 * rng(),
            turn = rng()
          for (let n = 0; n < 5; n++) c.leaf([fx, fy, z + 0.075], turn + (n * 2 * PI) / 5, size, size * 0.5, 0.028, pink, 0.42)
          for (let n = 0; n < 5; n++) c.leaf([fx, fy, z + 0.085], turn + 0.6 + (n * 2 * PI) / 5, 0.032, 0.011, 0.018, honey)
        }
      }
    }
  }
  return c.geometry('Seitentor / ' + (hope ? 'Hoffnung' : 'Glaube') + wing, 40)
}

// Ivy pressed into a bronze door. The local normal points into the opening.
// Use independent moulds with a dark bed, rolled edges and burnished veins.
export function casting(side: number) {
  const c = new Carving(),
    rng = seed(7313 + side * 13)
  for (let i = -3; i <= 3; i++) {
    const vine = (v: number): XYZ => [
      i * 0.368 + 0.092 * sin(v * 14 + i * 4.3 + side * 2.2) + 0.061 * cos(26 * v),
      -0.69 + v * 5.573,
      0.082 + 0.033 * cos(27 * v + i),
    ]
    c.vein(
      Array.from({ length: 32 }, (_, k) => vine(k / 31)),
      0.052,
      0.819,
      0.214,
      9,
      0.069,
    )
    for (let j = 0; j < 34; j++) {
      const t = (j + rng() * 0.66) / 34
      const [x, y, z] = vine(t)
      const s = (j + i) % 2 ? 1 : -1
      const angle = s * (0.49 + rng() * 1.593)
      const r = 0.169 + rng() * 0.189
      const curl = rng() * 0.037,
        inclination = rng() * 0.056
      const leaf = (u: number, v: number): XYZ => {
        const a = 2 * u - 1
        const w =
          a *
          r *
          0.588 *
          sin(PI * v) ** 0.72 *
          (1.0 + 0.16 * cos(14 * v - 1.9) + 0.089 * sin(30 * v) + 0.051 * cos(73 * v))
        const d = v * r + 0.027 * sin(v * PI) * a - 0.09 * r * sin(PI * v * 2.7) * abs(a) ** 2
        return [
          x + w * cos(angle) + d * sin(angle),
          y + d * cos(angle) - w * sin(angle),
          z +
            inclination * v +
            0.077 * sin(v * PI * 0.94) -
            0.192 * abs(w) +
            curl * a * a * sin(v * PI * 1.74) +
            0.007 * cos(v * 29 - abs(a) * 3) * sin(v * PI),
        ]
      }
      c.grid(14, 22, 0.583 + rng() * 0.4, leaf)
      c.vein([leaf(0.5, 0), leaf(0.5, 0.33), leaf(0.5, 0.63), leaf(0.5, 1)], 0.008, 1.66, 0.107, 6)
      for (const edge of [-1, 1])
        for (const step of [0.16, 0.315, 0.477, 0.633]) {
          c.grid(
            4,
            6,
            1.345,
            (u, t) => {
              const v = step + t * 0.26
              const p = leaf(0.5 + edge * t * (0.405 + 0.033 * sin(4 * t)), v)
              const radius = 0.0037 * (1 - t * 0.92)
              return [
                p[0] + radius * cos(circle * u) * sin(angle),
                p[1] + radius * cos(circle * u) * cos(angle),
                p[2] + radius * sin(circle * u),
              ]
            },
            true,
          )
        }
      if ((i + j) % 4 === 1) {
        flower(c, [x, y + 0.058, z + 0.082], 0.068 + 0.072 * rng(), j, 1.48, 5)
      }
    }
  }
  return c.geometry('Efeurelief')
}
