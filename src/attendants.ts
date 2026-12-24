import { robe, mantle, cowl, sleeve } from './drapery'
import { Carving, frame } from './carving'
import type { Busts } from './busts'
import { flower, hand, veil } from './sculpture'
import { circle, type XYZ } from './fabric'

const { sin, cos, PI } = Math
const titles = ['Schriftrolle', 'Lilie', 'Harfe', 'Panflöte', 'Gebet', 'Schale', 'Krönender Christus', 'Josef mit gefalteten Händen']
// Statuettes for the six jambs, and two for the Coronation. Local y=0 is the top of the plinth.
export function attendant(index: number, busts: Busts) {
  const c = new Carving()
  const side = index % 2 ? 1 : -1,
    lean = [-0.039, 0.032, 0.018, -0.01, -0.031, 0.027, 0.03, -0.024][index]
  const head = frame(
    [lean, 2.49, index === 1 ? 0.146 : 0.081],
    [
      [0.42, 0.05, 0.225, 0.19, 0.48, 0.25, 0.3, 0.34][index],
      -side * [0.3, -0.079, 0.267, 0.21, 0.19, 0.083, 0.05, -0.05][index],
      lean * 2,
    ],
    0.958,
  )
  const older = index === 0 || index === 5 || index === 7
  busts(c, head, older ? 'poet' : index === 1 ? 'margaret' : 'loewental', index)
  c.oval([lean, 2.257, 0], [0.129, 0.224, 0.151])
  if (index === 1 || index === 4) veil(c, head, 0.884, 0.943, 0.726, false)
  else {
    c.oval(head(0, 0.081, -0.127), [0.209, 0.198, 0.174], 0.745)
    // Locks turn around the hairline and fall in curls behind the ear.
    const part = index === 2 ? -0.31 : 0.167
    for (let i = 0; i < 27; i++) {
      const a = (i * circle) / 27
      const phase = i * 5.19 + index * 2.157
      const low = 0.153 * cos(a) - 0.081 + 0.028 * cos(phase)
      const front = Math.max(0, cos(a))
      const sign = Math.sign(sin(a - part))
      c.lock(
        Array.from({ length: 15 }, (_, j) => {
          const t = j / 14
          const b =
            a +
            0.137 * sin(4.43 * t + phase) +
            0.085 * cos(11 * t + phase) +
            front * (sign * 0.63 * (t - 0.365) + part)
          const r = (0.23 + 0.013 * cos(phase)) * sin(t * 2.126)
          const turn = 0.021 * sin(t * 6.84 + phase) * t
          return head(
            r * sin(b) + turn,
            0.248 +
              low * t -
              (0.207 - 0.129 * cos(a)) * t * t +
              0.028 * sin(PI * t) +
              0.016 * sin(11.6 * t + phase) * t,
            r * cos(b) - 0.025 + turn * 0.73,
          )
        }),
        0.032 + 0.007 * cos(i * 5.98),
        0.813 + 0.069 * cos(phase),
        phase,
      )
    }
    if (index === 0 || index > 5)
      for (let k = -7; k <= 7; k++) {
        const t = k / 7
        c.lock(
          [
            head(0.161 * t, -0.13 + 0.11 * t * t, 0.166 - 0.092 * t * t),
            head(0.162 * t, -0.177, 0.205 - 0.108 * t * t),
            head(t * 0.131, -0.28, 0.19),
            head(t * 0.087 - 0.027, -0.421 + 0.101 * t * t + 0.014 * cos(k), 0.18),
          ],
          0.021,
          0.861 + 0.072 * sin(k),
          k,
        )
      }
  }
  const twist = side * (0.19 + index * 0.077)
  robe(
    c,
    [
      [0, 0.043, 0, 0.46, 0.329],
      [lean, 0.19, 0.026, 0.421, 0.339],
      [lean * 2, 0.737, 0.071, 0.329, 0.291],
      [-lean, 1.223, 0, 0.352, 0.275],
      [0, 1.48, 0, 0.291, 0.22],
      [lean, 1.761, 0, 0.329, 0.247],
      [lean, 2.04, -0.006, 0.377, 0.224],
      [lean, 2.129, 0.004, 0.314, 0.192],
      [lean, 2.216, 0.011, 0.115, 0.161],
    ],
    0.112,
    0.941,
    twist,
    index,
  )
  mantle(
    c,
    (u, v) => [
      (u - 0.5) * 0.72 + lean,
      1.739 + 0.318 * v + (u - 0.5) * 0.176 * side,
      0.021 + (index === 0 ? 0.209 : 0.238) * sin(PI * u) + 0.049 * v,
    ],
    0.18,
    0.831,
    index,
  )
  cowl(c, [lean, 2.187, 0.008], index)
  flower(c, [lean + 0.201 * side, 1.988 + 0.101, 0.235], 0.083, index, 1.08)
  const wrists: XYZ[][] = [
    [
      [-0.301, 1.631, 0.38],
      [0.318, 1.97, 0.361],
    ],
    [
      [-0.244, 1.531, 0.435],
      [0.12, 1.806, 0.409],
    ],
    [
      [-0.31, 1.565, 0.481],
      [0.326, 1.72, 0.485],
    ],
    [
      [-0.257, 2.026, 0.355],
      [0.239, 1.935, 0.386],
    ],
    [
      [-0.11, 1.765, 0.468],
      [0.112, 1.761, 0.466],
    ],
    [
      [-0.253, 1.383, 0.451],
      [0.27, 1.384, 0.468],
    ],
    // Christ holds the crown out in front of him, Joseph folds his hands on the breast.
    [
      [-0.17, 2.0, 0.66],
      [0.21, 2.02, 0.67],
    ],
    [
      [-0.05, 1.78, 0.4],
      [0.1, 1.69, 0.42],
    ],
  ]
  for (const s of [-1, 1]) {
    const foot: XYZ = [s * 0.162, 0.065, 0.232 + 0.054 * s * side]
    c.oval(foot, [0.109, 0.073, 0.219], 0.774, [0, 0.196 * s, 0])
    for (let i = 0; i < 5; i++)
      c.oval(
        [foot[0] + s * (i - 1.66) * 0.033, 0.071, foot[2] + 0.183 - i * 0.012],
        [0.023, 0.031, 0.044],
        1.02,
      )
    const end = wrists[index][s > 0 ? 1 : 0]
    const elbow: XYZ = [
      s * (index === 4 ? 0.303 : 0.437),
      1.464 + 0.068 * s * side + (index === 3 ? 0.147 : 0),
      0.163,
    ]
    sleeve(
      c,
      [
        [lean + s * 0.217, 1.994, 0],
        [lean + s * 0.349, 1.95, 0.031],
        elbow,
        [(elbow[0] + end[0]) * 0.5, (elbow[1] + end[1]) * 0.5, 0.32],
        end,
      ],
      0.163,
      0.927,
      0.638,
    )
    const rot: XYZ =
      index === 4
        ? [0, -s * 1.57, 0.261 * s]
        : [index === 5 ? 0.13 : 0.32, -s * 0.466, s * (index === 3 ? 0.76 : 1.227)]
    const palm = frame(end, rot, 0.763)
    c.vein(
      [
        [end[0] * 0.876 + elbow[0] * 0.124, end[1] * 0.876 + elbow[1] * 0.124, end[2] - 0.047],
        end,
        palm(0, 0.073, 0),
      ],
      0.065,
      1.013,
      0.831,
      18,
    )
    hand(c, end, rot, s, 0.763, index === 4 ? 0.08 : 0.316)
  }
  if (index === 0) {
    const sheet = (u: number, v: number): XYZ => [
      (u - 0.5) * 0.54,
      1.445 + 0.622 * v + 0.221 * (u - 0.5),
      0.442 - 0.018 * sin(PI * v) + 0.063 * cos(u * 5 + v * 4),
    ]
    c.grid(18, 32, 1.24, sheet)
    for (const t of [0, 1]) c.vein([sheet(0, t), sheet(0.5, t), sheet(1, t)], 0.046, 0.888)
    for (let j = 0; j < 7; j++)
      c.vein(
        Array.from({ length: 17 }, (_, k) =>
          sheet(0.115 + k * 0.047, 0.179 + j * 0.096 + 0.013 * sin(k * 8 + j)),
        ),
        0.007,
        0.633,
        0.736,
        5,
      )
  }
  if (index === 1) {
    c.vein(
      [
        [-0.228, 1.175, 0.371],
        [-0.12, 1.613, 0.431],
        [0.044, 1.883, 0.412],
        [0.313, 2.319, 0.369],
        [0.444, 2.458, 0.381],
      ],
      0.026,
      0.792,
      0.57,
    )
    for (let k = 0; k < 5; k++) {
      const s = k % 2 ? 1 : -1
      c.grid(6, 13, 0.816, (u, v) => [
        -0.133 + k * 0.063 + s * v * 0.183 + sin(PI * v) * (u - 0.5) * 0.112,
        1.622 + k * 0.138 + 0.322 * v,
        0.411 + 0.09 * sin(v * PI),
      ])
    }
    for (let k = 0; k < 3; k++) flower(c, [0.391 + 0.094 * k, 2.317 + 0.107 * k, 0.417], 0.144, k, 1.1, 6)
  }
  if (index === 2) {
    c.vein(
      [
        [-0.38, 1.291, 0.439],
        [-0.444, 2.095, 0.43],
        [-0.146, 2.065, 0.408],
        [0.347, 1.811, 0.391],
        [-0.38, 1.29, 0.439],
      ],
      0.051,
      0.856,
      0.9,
      10,
    )
    c.vein(
      [
        [-0.38, 1.29, 0.439],
        [0.11, 1.589, 0.398],
        [0.347, 1.811, 0.391],
      ],
      0.093,
      0.951,
      0.762,
    )
    // Bridges, tuning pins and the carved soundbox of the harp.
    for (let t = 0; t < 26; t++) {
      const q = t / 25
      c.oval(
        [-0.389 + 0.713 * q, 1.286 + 0.507 * q, 0.504 - 0.055 * q],
        [0.016, 0.017, 0.017],
        0.916 + 0.228 * cos(t * 2.34),
        [0, 0, 0],
        8,
      )
    }
    for (const s of [-1, 1]) {
      c.vein(
        [
          [-0.38 + s * 0.027, 1.293, 0.469],
          [-0.409 + s * 0.034, 1.611, 0.479],
          [-0.458 + s * 0.023, 1.979, 0.463],
          [-0.417 + s * 0.022, 2.102, 0.46],
        ],
        0.011,
        1.137,
        0.845,
        7,
      )
    }
    flower(c, [-0.402, 2.093, 0.467], 0.064, 2.18, 1.11, 7)
    for (let i = 0; i < 12; i++) {
      const x = -0.337 + i * 0.053
      const top = 2.102 - 0.108 * (x + 0.28) - 0.267 * (x + 0.339) ** 2
      c.oval([x, top, 0.467], [0.015, 0.017, 0.018], 1.147, [0, 0, 0], 9)
      c.vein(
        [
          [x, 1.337 + 0.034 * i, 0.432],
          [x, top, 0.427],
        ],
        0.008,
        1.153,
        1,
        5,
      )
    }
  }
  if (index === 3) {
    for (let i = 0; i < 10; i++) {
      const x = i * 0.044 - 0.203
      c.vein(
        [
          [x, 1.592 + 0.037 * i, 0.451],
          [x, 2.033, 0.453],
          [x, 2.3, 0.327],
        ],
        0.024,
        0.88 + 0.113 * sin(3 * i),
      )
    }
    for (const y of [1.968, 2.047])
      c.vein(
        [
          [-0.242, y, 0.468],
          [0.242, y, 0.468],
        ],
        0.02,
        1.03,
      )
  }
  if (index === 5) {
    c.grid(
      42,
      14,
      0.963,
      (u, v) => [
        0.337 * sin(PI * v) * sin(u * circle),
        1.357 + 0.294 * v,
        0.521 + 0.28 * sin(PI * v) * cos(u * circle),
      ],
      true,
    )
    for (let i = 0; i < 7; i++)
      flower(c, [0.169 * cos(i), 1.602 + 0.046 * sin(i), 0.538 + 0.14 * sin(i)], 0.102, i)
  }
  if (index === 6) {
    // The crown: a band, a row of beads and eight points.
    const y = 2.05, z = 0.78
    for (const [h, r, w] of [[0, 0.17, 0.026], [0.075, 0.178, 0.019]])
      c.vein(Array.from({ length: 25 }, (_, k) => [r * sin((k * circle) / 24), y + h, z + r * cos((k * circle) / 24)] as XYZ), w, 1.08)
    for (let k = 0; k < 16; k++) {
      const a = (k * circle) / 16
      c.oval([0.18 * sin(a), y + 0.038, z + 0.18 * cos(a)], [0.02, 0.02, 0.02], 1.15, [0, 0, 0], 8)
      if (k % 2) continue
      c.vein([[0.178 * sin(a), y + 0.07, z + 0.178 * cos(a)], [0.196 * sin(a), y + 0.14, z + 0.196 * cos(a)], [0.205 * sin(a), y + 0.21, z + 0.205 * cos(a)]], 0.022, 1.05, 0.8, 8)
      c.oval([0.207 * sin(a), y + 0.225, z + 0.207 * cos(a)], [0.026, 0.026, 0.026], 1.15, [0, 0, 0], 8)
    }
  }
  return c.geometry(titles[index])
}
