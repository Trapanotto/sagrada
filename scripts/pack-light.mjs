// Keep the Cycles source intact. Neighbouring probes have similar brightness
// and most of the variation in the RGB channels is shared.
import { gunzipSync, gzipSync } from 'node:zlib'
import { readFileSync, writeFileSync } from 'node:fs'

const source = gunzipSync(readFileSync(new URL('../public/atelier/indirect.sgz', import.meta.url)))
const offset = 4 + source.readUInt32LE()
const meta = JSON.parse(source.toString('utf8', 4, offset))
const pixels = source.subarray(offset)
const row = meta.size[0] * 3
if (pixels.length !== row * meta.size[1] * meta.size[2] * 6) throw Error('Invalid irradiance field')
// Work backwards so the previous row is still available in its original form.
for (let i = pixels.length - 3; i >= 0; i -= 3) {
  const green = pixels[i + 1] - (i >= row ? pixels[i + 1 - row] : 0)
  pixels[i] -= green + (i >= row ? pixels[i - row] : 0)
  pixels[i + 1] = green
  pixels[i + 2] -= green + (i >= row ? pixels[i + 2 - row] : 0)
}
const header = Buffer.from(JSON.stringify({ ...meta, filter: 'row-green' }))
const size = Buffer.alloc(4)
size.writeUInt32LE(header.length)
const packed = gzipSync(Buffer.concat([size, header, pixels]), { level: 9 })
writeFileSync(new URL('../public/pack/indirect.sgz', import.meta.url), packed)
