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
export async function readBusts(response: Response) {
  if (!response.ok || !response.body) throw Error('Kopfstudien fehlen')
  const data = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  const samples = new Uint16Array(data)
  const [width, height] = samples
  const layer = width * (height + 1)
  if (width !== 224 || height !== 155 || samples.length !== 2 + 3 * layer)
    throw Error('Beschädigte Kopfstudie')
  // Keep the crown, the chin and the return into the neck on the same
  // indexed mesh as the costume. Recut the planes separately for each role.
  return (c: Carving, pose: Frame, subject: Source, role: number) => {
    const [i, shift, curve, breadth, top, bottom, offset] = profiles[subject]
    const bell = (x: number) => exp(-x * x)
    const face = role % 2 === 0 ? 1 : -1
    const young = role === 2 || role === 7
    c.grid(
      width,
      height,
      1.08 + 0.069 * sin(2.74 * role),
      (u, t) => {
        const theta = u * circle
        const a = theta - 0.499 * sin(theta)
        const k = Math.round(t * height) * width + Math.round(u * width)
        const r = samples[2 + i * layer + k] / 16384
        const x = (r * sin(a) + shift * (0.5 - t)) * breadth
        const y = bottom + (top - bottom) * t
        const z = (r * cos(a) - curve * (0.5 - t)) * breadth + offset
        const collar = Math.min(1, Math.max(0, (t - 0.006) / 0.147))
        const tissue = bell((y + 0.049) / 0.101) * bell((z - 0.19) / 0.118)
        const mouth = bell((y + 0.143) / 0.042) * bell(x / 0.077)
        const neck = 0.49 + 0.51 * Math.sqrt(collar)
        const chin = bell((y + 0.192) / 0.083)
        const bridge = bell(x / 0.043) * bell((y + 0.006) / 0.067)
        return pose(
          neck * x * (1 + 0.074 * cos(role * 1.238) + 0.062 * chin) + face * 0.005 * tissue,
          y + 0.011 * mouth * (0.44 + sin(role * 3.134) + Math.abs(x) * 11) + 0.011 * x * face,
          neck * z * (0.978 + 0.047 * sin(role * 7.26)) +
            0.007 * tissue -
            (young ? 0.015 : 0.004) * bridge -
            0.028 * (1 - collar),
        )
      },
      true,
    )
  }
}
