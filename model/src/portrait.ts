import { type Carving, type Frame } from './carving'
import { circle, vec, type XYZ } from './fabric'
const { sin, cos, abs, exp, PI, sqrt, max } = Math
const bell = (d: number, r: number) => exp(-((d / r) ** 2))
// Profiles from chin to crown. At each section: height, half-width,
// plane of the temples, depth from there to the facial plane.
const adult = [
  [-0.251, 0.002, 0.124, 0.002],
  [-0.24, 0.062, 0.094, 0.077],
  [-0.216, 0.105, 0.056, 0.14],
  [-0.174, 0.139, 0.009, 0.186],
  [-0.125, 0.162, -0.009, 0.216],
  [-0.062, 0.183, -0.016, 0.232],
  [0.004, 0.187, -0.018, 0.234],
  [0.064, 0.188, -0.018, 0.243],
  [0.127, 0.187, -0.021, 0.237],
  [0.186, 0.166, -0.028, 0.206],
  [0.238, 0.111, -0.033, 0.139],
  [0.271, 0.002, -0.032, 0.002],
]
const infant = [
  [-0.213, 0.002, 0.094, 0.002],
  [-0.202, 0.068, 0.071, 0.091],
  [-0.179, 0.124, 0.026, 0.161],
  [-0.134, 0.171, -0.004, 0.208],
  [-0.081, 0.199, -0.008, 0.225],
  [-0.012, 0.205, -0.01, 0.228],
  [0.06, 0.207, -0.019, 0.243],
  [0.126, 0.19, -0.027, 0.226],
  [0.188, 0.145, -0.03, 0.168],
  [0.227, 0.081, -0.03, 0.094],
  [0.244, 0.002, -0.029, 0.002],
]
function profile(rows: number[][], y: number) {
  let i = 0
  while (i + 2 < rows.length && rows[i + 1][0] < y) i++
  const a = rows[Math.max(i - 1, 0)],
    b = rows[i],
    c = rows[i + 1],
    d = rows[Math.min(i + 2, rows.length - 1)]
  const t = (y - b[0]) / (c[0] - b[0])
  return [1, 2, 3].map(
    (k) =>
      b[k] +
      0.5 *
        t *
        (c[k] - a[k] + t * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k] + t * (3 * (b[k] - c[k]) + d[k] - a[k]))),
  )
}
export function portrait(c: Carving, p: Frame, child = false, age = 0, strong = false, small = false) {
  const rows = child ? infant : adult
  const unit = vec(...p(1, 0, 0)).distanceTo(vec(...p(0, 0, 0)))
  const jaw = strong ? 0.018 : 0.0
  function section(y: number) {
    const [w, z, d] = profile(rows, y)
    return [w + jaw * bell(y + 0.159, 0.065), z, d]
  }
  const eyes = child ? -0.024 : 0.007
  const lips = child ? -0.135 : -0.128
  const pupil = child ? 0.086 : 0.077
  function seam(x: number) {
    return (
      lips +
      0.0045 * bell(x, 0.012) -
      0.0037 * bell(abs(x) - 0.022, 0.014) +
      0.006 * (x / 0.063) ** 2 +
      0.014 * x
    )
  }
  function planes(x: number, y: number) {
    const a = abs(x),
      q = a - pupil
    const nose =
      0.039 * bell(x, 0.024) * bell(y + 0.011, 0.09) +
      0.051 * bell(x, 0.028) * bell(y + 0.052, 0.028) +
      0.025 * bell(a - 0.033, 0.015) * bell(y + 0.065, 0.014) -
      0.023 * bell(a - 0.024, 0.01) * bell(y + 0.073, 0.007) +
      0.014 * bell(x, 0.009) * bell(y + 0.074, 0.014)
    const brow = (strong ? 0.039 : 0.022) * bell(q, 0.071) * bell(y - eyes - 0.048 + q * 0.225, 0.028)
    const eyesocket =
      -0.035 * bell(q, 0.057) * bell(y - eyes, 0.033) + 0.022 * bell(q, 0.038) * bell(y - eyes + 0.003, 0.02)
    const cheek =
      0.039 * bell(a - 0.117, 0.048) * bell(y + 0.056, 0.049) +
      0.012 * bell(a - 0.076, 0.06) * bell(y + 0.094, 0.039)
    const jawline =
      0.026 * bell(x, 0.064) * bell(y + 0.205, 0.026) - 0.012 * bell(x, 0.046) * bell(y + 0.168, 0.012)
    const fold = bell(y + 0.106, 0.041) * bell(a - 0.065 + (y + 0.095) * 0.59, 0.006)
    const lip =
      (0.019 * bell(y - seam(x) - 0.008, 0.009) +
        0.024 * bell(y - seam(x) + 0.013, 0.01) -
        0.013 * bell(y - seam(x), 0.004)) *
      bell(x, 0.051)
    const philtrum = 0.008 * (bell(a - 0.011, 0.006) - bell(x, 0.006)) * bell(y + 0.098, 0.017)
    const ageLines =
      age *
      (0.0036 * cos(y * 252 + 10 * a) * bell(y - 0.111, 0.039) * bell(x, 0.126) -
        0.007 * bell(q, 0.052) * bell(y + 0.028 - 0.03 * x, 0.006) -
        0.013 * fold -
        0.008 * bell(a - 0.066, 0.014) * bell(y + 0.14, 0.027))
    return child
      ? 0.52 * nose + 0.57 * eyesocket + 0.18 * brow + 0.84 * cheek + 0.56 * lip + 0.35 * jawline
      : nose * (strong ? 1.13 : 0.94) +
          brow +
          eyesocket +
          cheek +
          lip +
          philtrum +
          jawline +
          ageLines -
          0.004 * fold
  }
  function front(x: number, y: number) {
    const [w, z, d] = section(y)
    const r = sqrt(max(0, 1 - (x / w) ** 2))
    return p(x, y, z + d * r + planes(x, y) * r ** 1.32)
  }
  // Concentrate vertices along the forward arc where the features are cut.
  c.grid(
    small ? 66 : 152,
    small ? 54 : 130,
    1.117,
    (u, v) => {
      const y = rows[0][0] + (rows[rows.length - 1][0] - rows[0][0]) * (0.5 - 0.5 * cos(v * PI))
      const [w, z, d] = section(y)
      const phi = (u - 0.5) * circle
      const a = phi - 0.588 * sin(phi)
      const x = w * sin(a),
        r = cos(a)
      return p(x, y, z + d * r + max(r, 0) ** 1.32 * planes(x, y))
    },
    true,
  )
  // All edges of the lids, lips and alae are sampled from that same surface.
  const line = (fn: (v: number) => XYZ, r: number, tone: number, n = 10, taper = 1) => {
    c.vein(
      Array.from({ length: n + 1 }, (_, i) => fn(i / n)),
      unit * r,
      tone,
      taper,
      small ? 5 : 8,
    )
  }
  for (const s of [-1, 1]) {
    const eyelid = (t: number, h: number) => {
      const q = t * 2 - 1
      const x = s * (pupil + q * 0.047)
      const y = eyes - 0.004 + 0.006 * q + 0.002 * s + sin(t * PI) * h
      return front(x, y)
    }
    line((t) => eyelid(t, -0.007), 0.0049, 0.31, 10, 0.48)
    line((t) => eyelid(t, 0.002), 0.0065, 1.23, 10, 0.62)
    line((t) => eyelid(t, -0.016), 0.0041, 1.059, 9, 0.31)
    if (!child) {
      line((t) => eyelid(t, 0.016), 0.0031, 0.656, 10, 0.25)
      line(
        (t) => front(s * (0.022 + 0.12 * t), eyes + 0.039 + 0.017 * sin(PI * t) - 0.017 * t),
        strong ? 0.0101 : 0.0062,
        0.739,
        13,
        0.135,
      )
      line((t) => front(s * (0.015 + 0.022 * t), -0.073 + 0.004 * sin(PI * t)), 0.0044, 0.39, 6, 0.54)
      if (age > 0.6) line((t) => front(s * (0.043 + 0.041 * t), -0.069 - 0.075 * t), 0.0032, 0.795, 9, 0.34)
    }
    const rim = (t: number, v: number) =>
      p(
        s * (0.184 + 0.017 * cos(v) * sin(PI * t)),
        -0.034 + 0.068 * cos(PI * t * 1.64),
        -0.014 + 0.038 * sin(PI * t * 1.64) + 0.011 * sin(v),
      )
    c.grid(8, 17, 0.933, (u, v) => rim(v, u * circle), true)
    line((t) => p(s * 0.183, -0.077 + 0.082 * t, 0.008 - 0.026 * sin(PI * t)), 0.014, 0.921, 6, 0.66)
  }
  line(
    (t) => {
      const x = (t - 0.5) * (child ? 0.076 : 0.118)
      return front(x, seam(x))
    },
    0.0034,
    0.35,
    17,
    0.81,
  )
  if (child) {
    // Short curls on the infant's forehead, turning with the skull.
    for (let k = -4; k <= 4; k++) {
      const x = k * 0.034,
        y = 0.137 - 0.032 * (k / 4) ** 2 + 0.009 * sin(k * 3)
      line(
        (t) => front(x + 0.024 * cos(t * 4.89 + k * 0.42), y + 0.043 * t + 0.019 * sin(t * 4.89 + k * 0.42)),
        0.013,
        0.849,
        11,
        0.49,
      )
    }
  } else if (!strong) {
    for (const s of [-1, 1])
      for (let i = 0; i < 6; i++)
        line(
          (t) => front(s * (0.008 + 0.151 * t), 0.178 - 0.01 * i - 0.091 * t + 0.022 * sin(PI * t)),
          0.011,
          0.77 + 0.053 * cos(6 * i),
          11,
          0.684,
        )
  }
}
