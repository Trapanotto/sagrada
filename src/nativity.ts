import { flower } from './sculpture'
import { Carving } from './carving'
import { circle, seed, type XYZ } from './fabric'

const { sin, cos, PI, abs } = Math

export function grotto(c: Carving, side: -1 | 0 | 1 = 0) {
  const rng = seed(82 + side * 17)
  // Keystone and receding ribs tie the corbel into the central portal.
  c.drape(
    [
      [0, -1.49, -1.39, 0.163, 0.714],
      [0, -1.243, -1.137, 0.34, 0.885],
      [0, -0.84, -0.839, 0.61, 1.045],
      [0, -0.45, -0.689, 1.474, 1.136],
      [0, -0.26, -0.76, 1.81, 1.004],
    ],
    0.046,
    0.736,
  )
  for (let i = -5; i <= 5; i++) {
    const x = i * 0.366
    c.vein(
      [
        [x, -0.161, 0.911 - 0.098 * x * x],
        [x * 0.71, -0.477, 0.742 - 0.11 * x * x],
        [x * 0.26, -0.858, 0.189],
        [x * 0.093, -1.24, -0.424],
      ],
      0.093,
      0.825,
      0.61,
      13,
    )
  }
  // A parabolic half shell behind the figures.
  c.grid(120, 80, 0.56, (u, v) => {
    const a = (u - 0.5) * PI,
      h = 5.226 - 3.71 * (u * 2 - 1) ** 2
    return [3.17 * sin(a), h * v, -1.41 * cos(a) + 0.042 * sin(a * 21 + v * 4) * sin(39 * v + sin(a * 11))]
  })
  c.drape(
    [
      [0, -0.82, -0.239, 0.134, 0.27],
      [0, -0.624, -0.224, 1.12, 0.71],
      [0, -0.305, -0.043, 2.328, 1.18],
      [0, -0.057, 0, 2.692, 1.44],
      [0, 0.078, 0, 2.64, 1.4],
      [0, 0.092, 0, 0.085, 0.04],
    ],
    0.064,
    0.761,
  )
  for (const s of [-1, 1]) {
    for (let k = 0; k < 5; k++) {
      const path: XYZ[] = []
      for (let j = 0; j <= 32; j++) {
        const v = j / 32
        path.push([
          s * (2.365 + 0.238 * k) * cos((v * PI) / 2),
          0.94 + 0.028 * k + (3.135 + k * 0.227) * sin((v * PI) / 2),
          -0.273 + k * 0.103 + 0.057 * sin(j + k),
        ])
      }
      c.vein(path, 0.177, 0.71 + k * 0.045, 0.58, 21, 0.21)
    }
    for (let i = 0; i < (side ? 36 : 56); i++) {
      const a = rng() * 1.51
      const x = s * (2.24 + 0.83 * rng()) * cos(a),
        y = 0.87 + (3.161 + rng() * 0.96) * sin(a)
      const z = 0.087 + 0.23 * rng()
      c.vein(
        [
          [x, y - 0.32, -0.16],
          [x, y, 0.048],
          [x - 0.084 * s, y + 0.14, z],
        ],
        0.087,
        0.735,
        0.46,
      )
      if (i % 4 === 0) flower(c, [x, y, z + 0.023], 0.124 + 0.112 * rng(), i, 1.09)
      for (let j = 0; j < 5; j++) {
        const rot = (j * circle) / 5 + i
        const length = 0.217 + rng() * 0.229
        c.grid(6, 9, 0.668 + rng() * 0.297, (u, v) => {
          const w = (0.071 - side * 0.021) * sin(v * PI) * (2 * u - 1) * (0.88 + 0.18 * sin(6 * PI * v))
          const d = v * length
          return [
            x + d * cos(rot) + w * sin(rot),
            y + d * sin(rot) - w * cos(rot),
            z + 0.113 * sin(PI * v) - abs(w) * 0.77 + 0.024 * cos((u - 0.5) * 5) * v,
          ]
        })
      }
    }
    // A gently climbing vine anchors the projecting ledge. Shorter shoots turn
    // out over its front, with clusters of flowers in an alternating rhythm.
    const vine = (t: number): XYZ => {
      const x = 0.311 + 2.321 * t
      return [s * x, -0.133 + 0.249 * t + 0.05 * sin(12 * t), 1.393 * Math.sqrt(1 - (x / 2.754) ** 2)]
    }
    c.vein(
      Array.from({ length: 19 }, (_, i) => vine(i / 18)),
      0.063,
      0.829,
      0.481,
      10,
    )
    for (let i = 0; i < 26; i++) {
      const t = (i + rng() * 0.67) / 26
      const [x, y, z] = vine(t)
      const dir = i % 2 ? 1 : -1
      const r = 0.125 + 0.157 * rng()
      if (i % 5 === 3) flower(c, [x, y + 0.055, z + 0.057], r * 0.66, t * 31, 1.017)
      else {
        const blade = (u: number, v: number): XYZ => {
          const w = (2 * u - 1) * sin(v * PI) * r * 0.398 * (0.876 + 0.121 * cos(v * PI * 6))
          return [
            x + s * (v * r * 0.61 - w * 0.811),
            y + dir * (r * v * 0.868 + w * 0.603),
            z + r * (0.458 * sin(v * PI) - 0.164 * t * v) - 0.63 * abs(w),
          ]
        }
        c.grid(8, 12, 0.726 + rng() * 0.299, blade)
        c.vein(
          Array.from({ length: 6 }, (_, k) => blade(0.5, k / 5)),
          0.012,
          0.91,
          0.233,
          6,
        )
      }
    }
  }
  if (side) return
  // Coiled fern tips break up the back wall behind the heads.
  for (const side of [-1, 1])
    for (let k = 0; k < 5; k++) {
      const u = side * (1.656 + 0.32 * cos(k * 2.21)),
        h = 1.57 + 0.476 * k
      const z = -1.25 + 0.112 * u * u
      const path: XYZ[] = []
      for (let j = 0; j < 27; j++) {
        const a = j * 0.31,
          r = 0.274 - j * 0.0094
        path.push([u + side * r * sin(a), h + r * cos(a), z + 0.068 * sin(a * 0.48)])
        if (j < 16) {
          c.vein(
            [
              [u + side * r * sin(a), h + r * cos(a), z],
              [u + side * (r + 0.14) * sin(a + 0.24), h + (r + 0.14) * cos(a + 0.24), z + 0.09],
            ],
            0.043,
            0.741,
            0.13,
          )
        }
      }
      c.vein(path, 0.044, 0.87, 0.46)
      flower(c, [u, h, z + 0.085], 0.156, k, 1.03, 6)
    }
  // A faceted star with a longer downward point above the cradle.
  for (let i = 0; i < 16; i++) {
    const t = (i * circle) / 16,
      length = i === 8 ? 0.727 : i % 2 ? 0.225 : 0.477
    const point = (r: number, d: number, z: number): XYZ => [
      0.334 + sin(t) * r + cos(t) * d,
      3.684 + cos(t) * r - sin(t) * d,
      z,
    ]
    c.grid(2, 1, 1.21, (u, v) =>
      point(v * length, (u - 0.5) * 0.091 * (1 - v), 0.18 - (1 - v) * abs(u - 0.5) * 0.194),
    )
  }
  c.vein(
    [
      [0.334, 3.684, -1.47],
      [0.334, 3.684, 0.081],
    ],
    0.072,
    0.56,
  )
  c.oval([0.334, 3.684, 0.138], [0.109, 0.109, 0.073], 1.29)
}
export function nativity() {
  const c = new Carving()
  grotto(c)
  return c.geometry('Geburtsgruppe')
}
