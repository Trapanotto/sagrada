import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Clay } from './sculpt'

type V = [number, number, number]
const { sin, cos, max, abs, hypot, atan2, PI } = Math

/** The figure on the cross looks up into the light. The knees are drawn to the breast bone. */
export function corpus() {
  const c = new Clay()
  // Chest drawn up over a hollow belly.
  c.ball([0, -0.26, 0.12], [0.16, 0.25, 0.112], 0.05)
  c.ball([0, -0.1, 0.11], [0.185, 0.1, 0.085], 0.07)
  c.ball([0, -0.57, 0.095], [0.112, 0.18, 0.07], 0.07)
  c.ball([0, -0.77, 0.1], [0.14, 0.12, 0.095], 0.07)
  for (const s of [-1, 1]) {
    c.ball([0.083 * s, -0.15, 0.187], [0.085, 0.058, 0.034], 0.035)
    c.limb([0.14 * s, -0.3, 0.07], [0.22 * s, -0.07, 0.1], 0.04, 0.045, 0.06)
    c.limb([0.02 * s, -0.045, 0.18], [0.18 * s, -0.015, 0.145], 0.013, 0.015, 0.025)
    // Arms: shoulder, biceps, elbow, forearm.
    c.ball([0.2 * s, -0.045, 0.115], [0.085, 0.068, 0.07], 0.05)
    c.limb([0.2 * s, -0.045, 0.115], [0.47 * s, -0.02, 0.09], 0.053, 0.037, 0.04)
    c.ball([0.33 * s, -0.012, 0.1], [0.1, 0.045, 0.044], 0.035)
    c.ball([0.32 * s, -0.062, 0.085], [0.11, 0.034, 0.036], 0.035)
    c.limb([0.47 * s, -0.02, 0.09], [0.75 * s, 0.022, 0.1], 0.038, 0.022, 0.03)
    c.ball([0.555 * s, -0.004, 0.1], [0.1, 0.042, 0.038], 0.04)
    c.ball([0.8 * s, 0.028, 0.1], [0.055, 0.04, 0.019], 0.025)
    for (let i = 0; i < 4; i++) {
      const y = 0.028 + (i - 1.5) * 0.021
      const mid: V = [(0.875 - 0.006 * abs(i - 1.6)) * s, y + (i - 1.5) * 0.004, 0.118]
      c.limb([0.835 * s, y, 0.103], mid, 0.0105, 0.0095, 0.01)
      c.limb(mid, [(0.895 - 0.006 * i) * s, y + (i - 1.5) * 0.005, 0.148], 0.0095, 0.007, 0.006)
    }
    c.limb([0.785 * s, 0.055, 0.108], [0.83 * s, 0.09, 0.135], 0.014, 0.009, 0.014)
    c.ball([0.795 * s, 0.028, 0.126], [0.012, 0.012, 0.01], 0.003)
    // Ribs, and the arch where they end.
    for (let i = 0; i < 5; i++) {
      const y = -0.225 - i * 0.047
      c.limb([(0.05 + 0.012 * i) * s, y - 0.012, 0.243 - 0.004 * i], [0.165 * s, y + 0.04, 0.15], 0.006, 0.005, 0.02, true)
    }
    c.limb([0.008 * s, -0.37, 0.238], [0.085 * s, -0.5, 0.185], 0.013, 0.012, 0.045, true)
    c.limb([0.085 * s, -0.5, 0.185], [0.15 * s, -0.55, 0.1], 0.012, 0.008, 0.04, true)
    // Hip bones above the cloth.
    c.limb([0.085 * s, -0.7, 0.18], [0.14 * s, -0.655, 0.1], 0.015, 0.02, 0.04)
    // Legs: thigh, kneecap, shin with the calf behind it.
    c.limb([0.075 * s, -0.8, 0.105], [0.066 * s, -1.29, 0.31], 0.09, 0.052, 0.04)
    c.ball([0.082 * s, -1.02, 0.225], [0.07, 0.16, 0.075], 0.06)
    c.ball([0.066 * s, -1.29, 0.332], [0.036, 0.044, 0.034], 0.03)
    c.limb([0.066 * s, -1.29, 0.3], [0.046 * s, -1.87, 0.1], 0.05, 0.029, 0.03)
    c.ball([0.07 * s, -1.47, 0.205], [0.053, 0.13, 0.06], 0.045)
    c.limb([0.06 * s, -1.34, 0.315], [0.044 * s, -1.84, 0.132], 0.014, 0.01, 0.03)
    c.ball([0.072 * s, -1.86, 0.1], [0.012, 0.016, 0.014], 0.012)
    c.limb([0.046 * s, -1.88, 0.09], [0.045 * s, -2.03, 0.2], 0.034, 0.024, 0.03)
    for (let i = 0; i < 5; i++) {
      const x = (0.02 + i * 0.0125) * s
      c.limb([x, -2.02 + 0.004 * i, 0.2], [x * 1.05, -2.062 + 0.007 * i, 0.226 - 0.004 * i], i ? 0.009 : 0.013, i ? 0.007 : 0.011, 0.008)
    }
    c.ball([0.045 * s, -1.965, 0.182], [0.011, 0.011, 0.011], 0.003)
  }
  c.limb([0, -0.16, 0.245], [0, -0.33, 0.25], 0.005, 0.006, 0.025, true)
  c.limb([0, -0.43, 0.2], [0, -0.68, 0.17], 0.004, 0.004, 0.022, true)
  c.ball([0, -0.61, 0.17], [0.009, 0.013, 0.016], 0.015, true)
  c.ball([0, -0.028, 0.182], [0.018, 0.018, 0.02], 0.03, true)

  // The head is thrown back and leans to one side.
  const up: V = [0.1, 0.93, -0.35],
    fore: V = [0.07, 0.34, 0.94]
  const right: V = [up[1] * fore[2] - up[2] * fore[1], up[2] * fore[0] - up[0] * fore[2], up[0] * fore[1] - up[1] * fore[0]]
  const at = (a: number, b: number, d: number): V => [
    0.015 + right[0] * a + up[0] * b + fore[0] * d,
    0.2 + right[1] * a + up[1] * b + fore[1] * d,
    0.135 + right[2] * a + up[2] * b + fore[2] * d,
  ]
  c.limb([0, -0.03, 0.1], at(0, -0.04, -0.01), 0.062, 0.05, 0.05)
  for (const s of [-1, 1]) c.limb(at(0.05 * s, -0.03, -0.005), [0.014 * s, -0.035, 0.172], 0.013, 0.011, 0.02)
  // Face, hair and thorns need a finer net than the body.
  const h = new Clay()
  h.limb(at(0, 0.035, -0.03), at(0, 0.03, 0.02), 0.079, 0.072, 0.03)
  h.limb(at(0, -0.02, 0.03), at(0, -0.085, 0.062), 0.052, 0.026, 0.035)
  h.limb(at(0, 0.024, 0.09), at(0, -0.024, 0.116), 0.009, 0.0125, 0.014)
  for (const s of [-1, 1]) {
    h.ball(at(0.03 * s, 0.01, 0.103), [0.017, 0.013, 0.016], 0.022, true)
    h.ball(at(0.03 * s, 0.009, 0.077), [0.014, 0.011, 0.011], 0.006)
    h.limb(at(0.01 * s, 0.031, 0.092), at(0.055 * s, 0.026, 0.066), 0.009, 0.008, 0.014)
    h.ball(at(0.041 * s, -0.018, 0.07), [0.02, 0.016, 0.017], 0.022)
    h.ball(at(0.009 * s, -0.024, 0.109), [0.008, 0.007, 0.008], 0.007)
    // A parted beard in locks.
    for (let i = 0; i < 4; i++)
      h.limb(at((0.012 + 0.014 * i) * s, -0.062 + 0.012 * i, 0.09 - 0.012 * i), at((0.01 + 0.01 * i) * s, -0.15 + 0.018 * i, 0.088 - 0.009 * i), 0.014, 0.006, 0.01)
    h.limb(at(0.003 * s, -0.036, 0.106), at(0.036 * s, -0.062, 0.084), 0.008, 0.006, 0.006)
    // Hair falls behind the shoulders in heavy strands.
    for (let i = 0; i < 6; i++) {
      const back = 0.028 - 0.024 * i
      const temple = at(0.077 * s, 0.03 + 0.006 * i, back),
        fall = at((0.088 + 0.004 * sin(i * 2.1)) * s, -0.07, back - 0.022)
      h.limb(at(0.012 * s, 0.108 - 0.005 * i, 0.03 - 0.03 * i), temple, 0.012, 0.016, 0.009)
      h.limb(temple, fall, 0.016, 0.015, 0.008)
      h.limb(fall, [(0.085 + 0.017 * i) * s, -0.02 - 0.022 * (i % 3), 0.155 - 0.032 * i], 0.015, 0.006, 0.008)
    }
  }
  h.limb(at(-0.02, -0.052, 0.103), at(0.02, -0.052, 0.103), 0.003, 0.003, 0.008, true)
  h.ball(at(0, -0.062, 0.094), [0.014, 0.007, 0.009], 0.006)
  // Three twisted twigs make the crown of thorns.
  for (let twig = 0; twig < 3; twig++) {
    const ring = (i: number) => {
      const a = (i / 18) * 2 * PI,
        w = 2.2 * a + twig * 2.1
      return at((0.09 + 0.006 * cos(w)) * sin(a), 0.062 + 0.011 * sin(w), -0.008 + (0.101 + 0.006 * cos(w)) * cos(a))
    }
    for (let i = 0; i < 18; i++) {
      const p = ring(i),
        q = ring(i + 1)
      h.limb(p, q, 0.0062, 0.0062, 0.002)
      if ((i + twig) % 3 === 0) h.limb(p, [p[0] * 1.35 - 0.005, p[1] + 0.03 * sin(i * 2.3), p[2] + (p[2] - 0.13) * 0.32], 0.005, 0.0015, 0.002)
    }
  }

  // The cloth wraps the hips, slants to a knot and lets one end fall.
  c.add((x, y, z) => {
    const e = z - 0.13,
      a = atan2(e, x)
    const spread = 1 + 0.25 * (-0.72 - y)
    const round = (hypot(x / 0.182, e / 0.142) / spread - 1) * 0.142
    const fold = 0.017 * abs(sin(3.5 * a + 15 * (y + 0.4 * x))) + 0.008 * sin(41 * (y + 0.55 * x) + 3 * a)
    const middle = -0.86 + 0.16 * x
    return (max(round - fold, abs(y - middle) - 0.125 - 0.012 * sin(5 * a)) + 0.004) * 0.75
  }, 0.012)
  c.ball([0.178, -0.775, 0.17], [0.032, 0.034, 0.03], 0.012)
  for (let i = 0; i < 5; i++) {
    const mid: V = [0.168 + 0.018 * i, -0.98, 0.17 - 0.02 * i + 0.012 * (i % 2)]
    c.limb([0.18, -0.785, 0.165], mid, 0.012, 0.019, 0.012)
    c.limb(mid, [0.16 + 0.026 * i, -1.2 + 0.03 * i, 0.155 - 0.022 * i], 0.019, 0.02, 0.012)
  }
  const chisel = (x: number, y: number, z: number) => 0.0011 * sin(61 * x + 23 * y) * sin(47 * y - 31 * z)
  return mergeGeometries([c.mesh('Kruzifix', 0.0145, chisel), h.mesh('Kruzifix', 0.0066)]).scale(1.22, 1.22, 1.22).translate(0, 6.02, -71.93)
}
