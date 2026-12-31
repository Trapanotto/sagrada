import { contents, type Source as File } from './unpack'
import type { Carving, Frame } from './carving'
import { circle } from './fabric'

const { cos, sin, exp } = Math
type Source = 'loewental' | 'poet' | 'margaret'
const profiles: Record<Source, [number, number, number, number, number, number, number]> = {
  // layer, side drift, bend, width, scalp, chin, anterior offset
  loewental: [0, 0.087, 0.14, 0.238, 0.271, -0.338, 0.042],
  poet: [1, 0.021, 0.096, 0.307, 0.269, -0.404, -0.003],
  margaret: [2, -0.066, -0.114, 0.179, 0.31, -0.351, 0.024],
}
export type Busts = Awaited<ReturnType<typeof readBusts>>
// Reject malformed data before it is copied to the sculpture workers. A valid
// gzip stream alone does not guarantee a complete set of three head studies.
const width = 224, height = 155
const layer = width * (height + 1)
export function checkBusts(data: ArrayBuffer) {
  if (data.byteLength !== (2 + 3 * layer) * Uint16Array.BYTES_PER_ELEMENT)
    throw Error('Beschädigte Kopfstudie')
  const header = new Uint16Array(data, 0, 2)
  if (header[0] !== width || header[1] !== height) throw Error('Beschädigte Kopfstudie')
  return data
}

export async function readBusts(source: File) {
  const data = await contents(source, 'Kopfstudien fehlen')
  const samples = new Uint16Array(checkBusts(data))
  // Work in the periodic coordinates of the source relief, before posing it.
  // A compact median filter suppresses isolated spikes from tangential rays.
  // Preserve deep cuts (a lip seam can be only two samples across).
  const radii = new Float32Array(samples.length - 2)
  const patina = new Float32Array(radii.length)
  for (let i = 0; i < 3; i++) {
    const index = (x: number, y: number) =>
      i * layer + Math.min(height, Math.max(0, y)) * width + ((x + width) % width)
    for (let y = 0; y <= height; y++)
      for (let x = 0; x < width; x++) {
        const k = index(x, y)
        const r = samples[k + 2]
        const l = samples[index(x - 1, y) + 2],
          h = samples[index(x + 1, y) + 2]
        const a = samples[index(x, y - 1) + 2],
          b = samples[index(x, y + 1) + 2]
        const mid = Math.min(Math.max(l, h), Math.max(Math.min(l, h), r))
        const across = Math.min(Math.max(a, b), Math.max(Math.min(a, b), r))
        const spike = (r - mid) * (r - across) > 0 ? 0.3 * (mid + across - 2 * r) : 0
        radii[k] = (r + spike + 0.042 * (l + h + a + b - 4 * r)) / 16384
      }
    // Local cavity depth at three radii catches light losses around eyelids,
    // ear folds and nostrils that vanish in the coarser whole-figure bake.
    for (let y = 0; y <= height; y++)
      for (let x = 0; x < width; x++) {
        const k = index(x, y)
        const depth = (s: number) =>
          (radii[index(x - s, y)] +
            radii[index(x + s, y)] +
            radii[index(x, y + s)] +
            radii[index(x, y - s)]) *
            0.25 -
          radii[k]
        patina[k] = 1 - Math.min(0.36, Math.max(-0.045, depth(1) * 3.2 + depth(2) * 5.1 + depth(5) * 1.32))
      }
  }
  // Keep the crown, the chin and the return into the neck on the same
  // indexed mesh as the costume. Recut the planes separately for each role.
  return (c: Carving, pose: Frame, subject: Source, role: number) => {
    const [i, shift, curve, breadth, top, bottom, offset] = profiles[subject]
    const bell = (x: number) => exp(-x * x)
    const face = role % 2 === 0 ? 1 : -1
    const young = role === 2 || role === 7
    const sample = (u: number, t: number) =>
      i * layer + Math.round(t * height) * width + Math.round(u * width)
    const stain = 1.08 + 0.069 * sin(2.74 * role)
    c.grid(
      width,
      height,
      (u, t) => stain * patina[sample(u, t)],
      (u, t) => {
        const theta = u * circle
        const a = theta - 0.499 * sin(theta)
        const r = radii[sample(u, t)]
        const x = (r * sin(a) + shift * (0.5 - t)) * breadth
        const y = bottom + (top - bottom) * t
        const z = (r * cos(a) - curve * (0.5 - t)) * breadth + offset
        const collar = Math.min(1, Math.max(0, (t - 0.006) / 0.147))
        const tissue = bell((y + 0.049) / 0.101) * bell((z - 0.19) / 0.118)
        const mouth = bell((y + 0.143) / 0.042) * bell(x / 0.077)
        const neck = 0.49 + 0.51 * Math.sqrt(collar)
        const chin = bell((y + 0.192) / 0.083)
        const bridge = bell(x / 0.043) * bell((y + 0.006) / 0.067)
        // Recut the broad worn planes of the musician's study. Retain the
        // sitter's expression while rolling the lid into its shallow socket.
        let cut = 0
        if (subject === 'loewental' && z > 0.114) {
          const d = Math.abs(x)
          const q = (d - 0.078) / 0.047
          const arch = Math.max(0, 1 - q * q)
          const lid = y - (0.011 + 0.004 * q - 0.005 * arch + 0.012 * x * face)
          cut +=
            arch *
            (0.0062 * bell((lid - 0.007) / 0.0068) -
              0.0069 * bell(lid / 0.0044) -
              0.0033 * bell((lid - 0.016) / 0.0054))
          // The lower lid turns into the cheek, with a shallow tear trough below.
          cut += arch * (0.0031 * bell((lid + 0.009) / 0.007) - 0.0024 * bell((lid + 0.021) / 0.008))
          cut += 0.0027 * bell((d - 0.011) / 0.006) * bell((y + 0.121) / 0.019)
          cut += 0.0067 * bell((d - 0.073) / 0.043) * bell((y - 0.061 + 0.012 * q) / 0.017)
          cut -= 0.0065 * bell((d - 0.026) / 0.011) * bell((y + 0.091) / 0.0059)
          const seam = y + 0.153 + 0.0037 * bell((d - 0.022) / 0.012) - 0.004 * bell(x / 0.009)
          cut +=
            bell((x / 0.051) ** 2) * (0.0062 * bell((seam + 0.011) / 0.011) - 0.0069 * bell(seam / 0.0047))
          cut -= 0.004 * bell((y + 0.118) / 0.032) * bell((d - 0.058 + (y + 0.113) * 0.592) / 0.007)
          cut *= Math.min(1, (z - 0.114) / 0.064)
        }
        return pose(
          neck * x * (1 + 0.074 * cos(role * 1.238) + 0.062 * chin) + face * 0.005 * tissue,
          y + 0.011 * mouth * (0.44 + sin(role * 3.134) + Math.abs(x) * 11) + 0.011 * x * face,
          neck * z * (0.978 + 0.047 * sin(role * 7.26)) +
            cut +
            0.007 * tissue -
            (young ? 0.015 : 0.004) * bridge -
            0.028 * (1 - collar),
        )
      },
      true,
    )
  }
}
