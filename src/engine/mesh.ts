import { clusters } from './clusters'
import files from '../walkFiles.json'
export type Part = keyof typeof files

// The vertex and triangle streams are delta-coded independently. Index order
// follows the first use of each point so it stays local even in large sectors.
export function decode(part: Part, data: Uint8Array) {
  const { vertices: count, indices: n } = files[part]
  const vertices = new Uint8Array(count * 10)
  const signed = new Int16Array(vertices.buffer)
  const indices = count < 65535 ? new Uint16Array(n) : new Uint32Array(n)
  let at = 0
  function delta() {
    let v = 0
    for (let shift = 0; shift < 32 && at < data.length; shift += 7) {
      const b = data[at++]
      v |= (b & 127) << shift
      if (b < 128) return (v >>> 1) ^ -(v & 1)
    }
    throw Error('Invalid world stream: ' + part)
  }
  let previous = 0
  for (let i = 0; i < n; i++) {
    previous += delta()
    if (previous < 0 || previous >= count) throw Error(part)
    indices[i] = previous
  }
  for (let axis = 0; axis < 3; axis++) {
    previous = 0
    for (let i = 0; i < count; i++) signed[5 * i + axis] = previous += delta()
  }
  if (at + count * 3 !== data.length) throw Error(part)
  for (let axis = 0; axis < 3; axis++) for (let i = 0; i < count; i++) vertices[i * 10 + 6 + axis] = data[at++]
  return { vertices, indices, groups: clusters(vertices, indices) }
}
