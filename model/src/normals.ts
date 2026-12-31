import { BufferAttribute, type BufferGeometry } from 'three'

/** Same result as computeVertexNormals() for an indexed shape, several times faster. */
export function smooth(g: BufferGeometry) {
  const p = g.attributes.position.array as Float32Array
  const index = g.index!.array
  const n = new Float32Array(p.length)
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i] * 3,
      b = index[i + 1] * 3,
      c = index[i + 2] * 3
    const ux = p[c] - p[b],
      uy = p[c + 1] - p[b + 1],
      uz = p[c + 2] - p[b + 2]
    const vx = p[a] - p[b],
      vy = p[a + 1] - p[b + 1],
      vz = p[a + 2] - p[b + 2]
    const x = uy * vz - uz * vy,
      y = uz * vx - ux * vz,
      z = ux * vy - uy * vx
    n[a] += x
    n[a + 1] += y
    n[a + 2] += z
    n[b] += x
    n[b + 1] += y
    n[b + 2] += z
    n[c] += x
    n[c + 1] += y
    n[c + 2] += z
  }
  for (let i = 0; i < n.length; i += 3) {
    const k = 1 / (Math.sqrt(n[i] * n[i] + n[i + 1] * n[i + 1] + n[i + 2] * n[i + 2]) || 1)
    n[i] *= k
    n[i + 1] *= k
    n[i + 2] *= k
  }
  g.setAttribute('normal', new BufferAttribute(n, 3))
}
