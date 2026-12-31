// All levels share centimetres, origin and indexed triangle winding with the source.
import { firstView } from './first-view.mjs'
import { gzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'
import { writeFileSync } from 'node:fs'
export function publish(raw, part, manifest) {
  const n = raw.readUInt32LE(0),
    begin = 4 + 10 * n
  const groups = {}
  const visible = part === 'plaza' && firstView(raw)
  const colour = (i) => raw.readUInt32BE(10 + 10 * i)
  for (let p = begin; p < raw.length; p += 12) {
    const a = raw.readUInt32LE(p),
      b = raw.readUInt32LE(p + 4),
      c = raw.readUInt32LE(p + 8)
    const rgb = colour(a)
    let target = part
    if (rgb === 0xd6af91) target = 'city'
    else if (visible && !visible(a,b,c)) target = 'surround'

    const ids = (groups[target] ??= [])
    ids.push(a, b, c)
  }
  for (const [key, indices] of Object.entries(groups)) {
    const label = key === 'city' ? part + '-' + key : key
    const lookup = new Map()
    const order = []
    const bytes = []
    function delta(value) {
      let x = (value << 1) ^ (value >> 31)
      while (x > 127) {
        bytes.push((x & 127) | 128)
        x >>>= 7
      }
      bytes.push(x)
    }
    let previous = 0
    for (const i of indices) {
      if (!lookup.has(i)) {
        lookup.set(i, order.length)
        order.push(i)
      }
      const v = lookup.get(i)
      delta(v - previous)
      previous = v
    }
    for (let axis = 0; axis < 3; axis++) {
      previous = 0
      for (const i of order) {
        const v = raw.readInt16LE(4 + i * 10 + axis * 2)
        delta(v - previous)
        previous = v
      }
    }
    for (let axis = 0; axis < 3; axis++) for (const i of order) bytes.push(raw[11 + i * 10 + axis])
    const payload = gzipSync(Buffer.from(bytes), { level: 9 })
    const hash = createHash('sha256').update(payload).digest('hex').slice(0, 12)
    const file = 'walk-' + label + '-' + hash + '.gzbin'
    writeFileSync('public/pack/' + file, payload)
    manifest[label] = { file, vertices: order.length, indices: indices.length, bytes: payload.length }
    console.log(label, order.length, indices.length / 3, payload.length)
  }
}
