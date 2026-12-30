// Prepares what the browser downloads. The originals in public/atelier and
// public/materials stay untouched, the results go to public/pack.
//   node scripts/pack.mjs            geometry and sky
//   node scripts/pack.mjs preview    only startup files, needs Edge or Chrome
//   node scripts/pack.mjs textures   also the scans, needs Edge or Chrome
import { previewModels, previewTextures } from './preview.mjs'
import { gunzipSync, gzipSync } from 'node:zlib'
import { createServer } from 'node:http'
import { mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const root = join(import.meta.dirname, '..', 'public')
const out = join(root, 'pack')
for (const d of ['fine', 'coarse']) mkdirSync(join(out, d), { recursive: true })
const words = { 1: Uint8Array, 2: Uint16Array, 4: Uint32Array }

/** Neighbouring values resemble each other. Store their differences, all low bytes first. */
function filter(bytes, [at, n, size, step]) {
  const v = new words[size](bytes.slice(at, at + n * size).buffer)
  const planes = new Uint8Array(n * size)
  const shift = 32 - 8 * size
  for (let i = 0; i < n; i++) {
    const d = ((v[i] - (i >= step ? v[i - step] : 0)) << shift) >> shift
    const x = (d << 1) ^ (d >> 31)
    for (let k = 0; k < size; k++) planes[k * n + i] = x >>> (8 * k)
  }
  return planes
}
/** sections: [offset, values, bytes per value, values per item], in ascending order. */
function pack(name, bytes, sections) {
  if (process.argv[2] === 'preview' && name !== 'portraits' && !name.endsWith('-preview')) return
  const body = bytes.slice()
  for (const s of sections) body.set(filter(bytes, s), s[0])
  const head = Buffer.from(JSON.stringify(sections))
  const size = Buffer.alloc(4)
  size.writeUInt32LE(head.length)
  const file = gzipSync(Buffer.concat([size, head, body]), { level: 9 })
  writeFileSync(join(out, name + '.sgz'), file)
  console.log(name.padEnd(14), (bytes.length / 1e6).toFixed(1), 'MB →', (file.length / 1e6).toFixed(2), 'MB')
}
const open = (name) => {
  const bytes = new Uint8Array(gunzipSync(readFileSync(join(root, 'atelier', name + '.sgz'))))
  const end = new DataView(bytes.buffer).getUint32(0, true) + 4
  return { bytes, end, manifest: JSON.parse(new TextDecoder().decode(bytes.subarray(4, end))) }
}
/** Joins a manifest and chunks of the original, and notes where the chunks end up. */
function assemble(manifest, chunks) {
  let text = JSON.stringify(manifest)
  while (Buffer.byteLength(text) % 4) text += ' '
  const head = Buffer.from(text)
  const size = Buffer.alloc(4)
  size.writeUInt32LE(head.length)
  const parts = [size, head]
  const sections = []
  let at = 4 + head.length
  for (const { data, layout } of chunks) {
    for (const [o, ...rest] of layout) sections.push([at + o, ...rest])
    parts.push(data)
    at += data.length
  }
  return [new Uint8Array(Buffer.concat(parts)), sections]
}

{
  const { bytes, end, manifest } = open('familia')
  let at = end
  const levels = manifest.levels.map(({ count: n, indices: i }) => {
    const data = bytes.slice(at, at + 20 * n + 4 * i)
    at += data.length
    return {
      data,
      layout: [
        [0, n * 3, 4, 3],
        [12 * n, i, 4, 1],
        [12 * n + 4 * i, n * 4, 1, 4],
        [16 * n + 4 * i, n * 2, 2, 2],
      ],
    }
  })
  const data = bytes.slice(at)
  const atlas = { data, layout: [[0, data.length, 1, 4]] }
  pack('familia', ...assemble(manifest, [...levels, atlas]))
  pack('familia-light', ...assemble({ ...manifest, levels: [manifest.levels[1]] }, [levels[1], atlas]))
}
{
  const { bytes, end, manifest } = open('portal')
  let at = end
  const sections = []
  for (const { count: n, indices: i } of manifest.items) {
    sections.push([at, n * 3, 4, 3], [at + 12 * n, i, 4, 1], [at + 12 * n + 4 * i, n * 4, 1, 4])
    at += 16 * n + 4 * i
  }
  pack('portal', bytes, sections)
}
{
  // Radiance files are run-length coded. Write them flat, so that the filter can work.
  const file = readFileSync(join(root, 'materials', 'sky.hdr'))
  const start = file.indexOf('\n', file.indexOf('\n\n') + 2) + 1
  const text = file.toString('latin1', 0, start)
  const [, h, w] = /-Y (\d+) \+X (\d+)\n$/.exec(text).map(Number)
  const flat = new Uint8Array(w * h * 4)
  let at = start
  for (let y = 0; y < h; y++) {
    if (file[at] !== 2 || file[at + 1] !== 2) throw Error('Unbekanntes HDR-Format')
    at += 4
    for (let c = 0; c < 4; c++)
      for (let x = 0; x < w; ) {
        let n = file[at++]
        const run = n > 128
        if (run) n -= 128
        for (let k = 0; k < n; k++, x++) flat[(y * w + x) * 4 + c] = file[run ? at : at + k]
        at += run ? 1 : n
      }
  }
  const half = new Uint8Array(w * h)
  for (let y = 0; y < h / 2; y++)
    for (let x = 0; x < w / 2; x++) {
      const sum = [0, 0, 0]
      for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        const o = ((2 * y + b) * w + 2 * x + a) * 4
        const k = 2 ** (flat[o + 3] - 136) / 4
        for (let c = 0; c < 3; c++) sum[c] += flat[o + c] * k
      }
      const e = Math.ceil(Math.log2(Math.max(...sum, 1e-32) * 1.002))
      half.set([...sum.map((v) => Math.min(255, Math.round(v * 2 ** (8 - e)))), e + 128], ((y * w) / 2 + x) * 4)
    }
  const small = new Uint8Array(w * h / 16)
  for (let y = 0; y < h / 8; y++) for (let x = 0; x < w / 8; x++) {
    const offset = 4 * (y * w + x) * 8
    small.set(flat.subarray(offset, offset + 4), 4 * (y * w / 8 + x))
  }
  for (const [name, data, W, H] of [['sky-preview', small, w / 8, h / 8], ['sky', flat, w, h], ['sky-light', half, w / 2, h / 2]]) {
    if (data[0] === 2 && data[1] === 2) throw Error('Verwechselbar mit Lauflängen')
    let head = text.replace(/-Y.*\n$/, '-Y ' + H + ' +X ' + W + '\n')
    pack(name, new Uint8Array(Buffer.concat([Buffer.from(head, 'latin1'), data])), [[head.length, data.length, 1, 4]])
  }
}

if (process.argv[2] === 'textures') {
  const { default: puppeteer } = await import('puppeteer-core')
  const { executablePath } = await import('../tests/browser.mjs')
  const source = join(root, 'materials')
  const files = readdirSync(source).filter((f) => f.endsWith('.jpg'))
  const server = createServer((request, response) => {
    const name = request.url.slice(1)
    if (files.includes(name)) response.end(readFileSync(join(source, name)))
    else response.setHeader('content-type', 'text/html').end('')
  })
  await new Promise((done) => server.listen(0, '127.0.0.1', done))
  const profile = join(tmpdir(), 'sagrada-pack-' + process.pid)
  const browser = await puppeteer.launch({ executablePath, headless: true, userDataDir: profile })
  await Promise.all(
    [0, 1, 2].map(async (lane) => {
      const page = await browser.newPage()
      await page.goto('http://127.0.0.1:' + server.address().port)
      for (const file of files.filter((_, i) => i % 3 === lane)) {
        const quality = { Diffuse: 0.84, nor_gl: 0.92, Rough: 0.8 }[/-(\w+)\.jpg/.exec(file)[1]]
        const images = await page.evaluate(
          async (file, quality) => {
            const blob = await (await fetch('/' + file)).blob()
            const image = await createImageBitmap(blob, { colorSpaceConversion: 'none' })
            const encode = async (scale) => {
              const canvas = new OffscreenCanvas(image.width * scale, image.height * scale)
              const g = canvas.getContext('2d')
              g.imageSmoothingQuality = 'high'
              g.drawImage(image, 0, 0, canvas.width, canvas.height)
              const bytes = new Uint8Array(
                await (await canvas.convertToBlob({ type: 'image/webp', quality })).arrayBuffer(),
              )
              let text = ''
              for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768))
              return btoa(text)
            }
            return { fine: await encode(1), coarse: await encode(0.5) }
          },
          file,
          quality,
        )
        for (const [folder, data] of Object.entries(images))
          writeFileSync(join(out, folder, file.replace('.jpg', '.webp')), Buffer.from(data, 'base64'))
      }
    }),
  )
  await browser.close()
  server.close()
  rmSync(profile, { recursive: true, force: true })
}
// Each 16-bit relief sample is close to the one in the previous row.
// Leave the width and height header intact for the sculpture workers.
const portraits = new Uint8Array(gunzipSync(readFileSync(join(root, 'atelier', 'portraits.sgz'))))
const row = new DataView(portraits.buffer).getUint16(0, true)
pack('portraits', portraits, [[4, (portraits.length - 4) / 2, 2, row]])
await import('./pack-light.mjs')
// The loading bar weighs every file by its size.
await previewModels(open, assemble, pack)
if (['textures', 'preview'].includes(process.argv[2])) await previewTextures(out)
const sizes = {}
for (const path of readdirSync(out, { recursive: true }).map((p) => p.replaceAll('\\', '/')).sort())
  if (/\.\w+$/.test(path)) sizes[path] = statSync(join(out, path)).size
writeFileSync(join(root, '..', 'src', 'sizes.json'), JSON.stringify(sizes, null, 2) + '\n')
