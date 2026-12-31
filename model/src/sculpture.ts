import { Carving, frame, type Frame } from './carving'
import { circle, type XYZ } from './fabric'
const { cos, sin, abs, PI } = Math

// Local +Y follows the metacarpals, +Z faces the palm. The thumb changes sides.
export function hand(c: Carving, origin: XYZ, angle: XYZ, thumb: number, size = 1, curl = 0.26) {
  const p = frame(origin, angle, size)
  c.grid(
    32,
    24,
    1.025,
    (u, v) => {
      const a = circle * u
      const w = Math.min(1, Math.sqrt((1 - v) * 4), Math.sqrt(v * 12))
      const x = (0.061 + 0.034 * sin(v * PI * 0.81)) * sin(a) * w
      const pad = 0.012 * sin(v * PI) * sin(a * 2 + 0.4) * thumb
      return p(x, -0.045 + 0.236 * v, (0.056 - 0.021 * v + pad) * cos(a) * w + 0.009 * sin(a) ** 2 * w)
    },
    true,
  )
  for (let i = 0; i < 4; i++) {
    const x = thumb * (1.5 - i) * 0.041
    const length = [0.139, 0.152, 0.14, 0.109][i]
    const y = 0.14 - 0.013 * Math.max(0, i - 1)
    const path: XYZ[] = []
    let up = y,
      out = 0.002
    for (let j = 0; j < 4; j++) {
      const t = j / 3
      if (j) {
        const bend = curl * ([0, 0.22, 0.84, 1.22][j] + i * 0.106)
        const l = length * [0, 0.46, 0.31, 0.23][j]
        up += l * cos(bend)
        out += l * sin(bend)
      }
      // The outer fingers converge towards the base of the thumb as they close.
      const close = Math.min(1, Math.abs(curl))
      path.push(p(x * (1 + t * (0.28 - 0.41 * close)) + thumb * 0.012 * close * t * t, up, out))
    }
    // The knuckle, nail bed and fingertip share one swept outline.
    const at = (a: number, t: number): XYZ => {
      const l = t * 3,
        j = Math.min(2, Math.floor(l)),
        v = l - j
      // Interpolate the tangent through the knuckles to keep bent joints round.
      const angles = [0.22, 0.53, 1.03, 1.22]
      const flex = curl * (angles[j] * (1 - v) + angles[j + 1] * v + i * 0.106)
      const tip = Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.879) / 0.121) ** 2))
      const ridge = 0.09 * cos(6 * PI * t) - 0.115 * cos(12 * PI * t) * sin(PI * t) ** 2
      const r = (0.0218 - i * 0.0011) * (1 + 0.04 * sin(PI * t) - 0.237 * t + ridge) * tip
      const lift = t > 0.699 && t < 0.959 && abs(a - PI) < 0.812 ? 0.0013 : 0
      const offset = p(r * sin(a), -r * cos(a) * sin(flex), (r + lift) * cos(a) * cos(flex))
      return [0, 1, 2].map((k) => path[j][k] * (1 - v) + path[j + 1][k] * v + offset[k] - origin[k]) as XYZ
    }
    c.grid(14, 29, 1.097, (u, t) => at(circle * u, t), true)
    c.grid(
      8,
      7,
      1.213,
      (u, t) =>
        at(PI + (u - 0.5) * 1.56, 0.708 + t * 0.234).map(
          (v, k) => v + (p(0, 0, -0.0011)[k] - origin[k]),
        ) as XYZ,
      false,
    )
    for (const t of [0.334, 0.665])
      c.vein(
        Array.from({ length: 6 }, (_, j) => at((j / 5 - 0.5) * 1.64, t)),
        0.00138 * size,
        0.643,
        0.62,
        5,
      )
  }
  c.vein(
    [
      p(thumb * 0.03, 0.015, 0.01),
      p(thumb * 0.069, 0.059, 0.038),
      p(thumb * 0.106, 0.108, 0.066),
      p(thumb * (0.131 - 0.021 * curl), 0.17, 0.073 + 0.023 * curl),
    ],
    0.043 * size,
    1,
    0.46,
    14,
  )
  for (let i = 0; i < 2; i++)
    c.vein(
      [
        p(0.067 * thumb, 0.043 + 0.058 * i, 0.03),
        p(0, 0.103 + 0.021 * i, 0.047 - i * 0.004),
        p(-0.065 * thumb, 0.119 + 0.022 * i, 0.032),
      ],
      0.0028 * size,
      0.66,
      0.55,
      6,
    )
}

// Curved border of a veil, pleated into ridges under its own weight.
export function veil(c: Carving, head: Frame, scale: number, shade: number, fall: number, fringe = true) {
  const point = (t: number, v: number): XYZ => {
    const d = abs(t),
      side = Math.sign(t)
    const k = Math.min(1, d * 2.24)
    const angle = k * PI * 0.5
    const hanging = Math.max(0, d - 0.445) * 1.8
    const pleat = (0.012 * cos(22 * t + v * 4) + 0.018 * cos(15 * t - 3 * v)) * (0.5 + d)
    const x = side * (0.299 * sin(angle) + (0.202 + 0.105 * v) * hanging ** 1.6 + pleat * sin(angle))
    const y =
      (0.296 + pleat) * cos(angle) - fall * hanging + 0.084 * sin(PI * v) - v ** 2 * (0.638 - 0.129 * d)
    const z = 0.256 - v * (0.735 - 0.21 * d) + 0.081 * hanging + pleat + 0.042 * cos(t * 9)
    return head(x, y, z)
  }
  c.grid(114, 42, shade, (u, v) => point(u * 2 - 1, v))
  // The cut edge doubles back. Its shadow forms a thin reveal inside the hood.
  c.grid(114, 14, shade * 0.867, (u, v) => {
    const t = 2 * u - 1
    const [x, y, z] = point(t, 0.123 * v)
    const d = head(-0.026 * sin(PI * t) * v, -0.023 * cos(PI * t) * v, -0.034 * sin(PI * v))
    const o = head(0, 0, 0)
    return [x + d[0] - o[0], y + d[1] - o[1], z + d[2] - o[2]]
  })
  const line = (v: number) => Array.from({ length: 49 }, (_, i) => point(i / 24 - 1, v))
  c.vein(line(0), 0.019 * scale, shade * 1.07, 1, 9)
  c.vein(line(0.103), 0.013 * scale, shade * 0.88, 1, 8)
  for (const sign of [-1, 1]) {
    c.vein(
      Array.from({ length: 17 }, (_, i) => point(sign, i / 16)),
      0.017 * scale,
      shade,
      1,
      8,
    )
    for (let k = 0; k < 6; k++) {
      const t = k / 6
      c.vein(
        [
          head(0.017 * sign, 0.211 + 0.043 * t, 0.121 - 0.082 * t),
          head(sign * 0.087, 0.166 + 0.052 * t, 0.181 - 0.075 * t),
          head(sign * 0.171, 0.094 + 0.085 * t, 0.129 - 0.054 * t),
          head(sign * 0.193, 0.006 + 0.071 * t, 0.073 - 0.048 * t),
        ],
        0.023 * scale,
        0.752 + 0.055 * sin(6 * t),
        0.552,
        8,
      )
    }
  }
  if (fringe) {
    for (let i = -32; i < 32; i++) {
      const t = i / 32
      c.vein(
        [point(t, 0.015), point(t + 0.015, 0.087), point(t + 0.03125, 0.015)],
        0.0074 * scale,
        shade * 1.18,
        0.87,
        5,
      )
    }
  }
  for (const s of [-1, 1])
    for (let i = 0; i < 8; i++) {
      const t = i / 7
      c.vein(
        [
          head(0, 0.194, 0.14 - t * 0.172),
          head(0.167 * s, 0.147, 0.123 - t * 0.166),
          head(s * (0.195 + t * 0.023), 0.031, 0.073 - 0.187 * t),
          head(s * (0.208 + 0.065 * t), -0.19, 0.068 - 0.193 * t),
          head(s * (0.229 + t * 0.051), -0.385 - 0.086 * t, 0.108 - t * 0.097),
        ],
        0.031 * scale,
        0.71 + 0.077 * cos(i),
        0.62,
        8,
      )
    }
}

export function flower(c: Carving, pos: XYZ, r: number, spin: number, shade = 1, count = 7) {
  const [x, y, z] = pos
  for (let i = 0; i < count; i++) {
    const a = (i * circle) / count + spin
    c.grid(6, 9, shade * (0.915 + 0.09 * sin(i * 4)), (u, v) => {
      const t = v * PI
      const d = r * (0.09 + 0.86 * sin(t * 0.63))
      const w = (2 * u - 1) * r * (3.75 / count) * sin(t) ** 0.55
      return [
        x + d * cos(a) - w * sin(a),
        y + d * sin(a) + w * cos(a),
        z + r * (0.34 * sin(t) - 0.21 * v + 0.065 * sin(3 * t)) + 0.32 * abs(w),
      ]
    })
  }
  c.oval(pos, [r * 0.26, r * 0.26, r * 0.245], shade * 1.13, [0, 0, 0], 12)
}

// Ring-shaped cuff with a shallow carved braid. Local Y follows the forearm.
export function cuff(c: Carving, origin: XYZ, angle: XYZ, r: number) {
  const p = frame(origin, angle)
  const loop = (u: number, t: number) => p(r * sin(u), t, r * cos(u))
  for (const band of [-1, 1]) {
    c.vein(
      Array.from({ length: 25 }, (_, k) => loop((k * circle) / 24, band * 0.041)),
      0.017,
      0.972,
      1,
      8,
    )
    c.vein(
      Array.from({ length: 49 }, (_, k) => loop((k * circle) / 48, 0.026 * sin((k * PI) / 3) * band)),
      0.009,
      band > 0 ? 0.883 : 1.087,
      1,
      6,
    )
  }
}
