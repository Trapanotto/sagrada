// Keep the production decoders for the first view. Only the offline build
// needs a mesh simplifier. Positions snap to a 2 mm grid for delta encoding.
import { MeshoptSimplifier as opt } from 'meshoptimizer'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

export async function previewModels(open, assemble, pack) {
  await opt.ready
  for (const name of ['portal', 'familia']) {
    const { bytes, end, manifest } = open(name)
    const family = name === 'familia'
    let at = end
    const parts = family ? manifest.levels : manifest.items
    const chunks = []
    for (const part of parts) {
      const { count: n, indices: i } = part
      const pos = new Float32Array(bytes.buffer, at, 3 * n)
      const indices = new Uint32Array(bytes.buffer, at + 12 * n, i)
      const colors = new Uint32Array(bytes.buffer, at + 12 * n + 4 * i, n)
      const uv = family && new Uint32Array(bytes.buffer, at + 16 * n + 4 * i, n)
      at += (family ? 20 : 16) * n + 4 * i
      if (family && part !== parts.at(-1)) continue
      const target = Math.min(i, Math.max(180, Math.floor(i * (family ? 0.2 : 0.12))))
      const [faces] = opt.simplify(indices, pos, 3, target - (target % 3), 0.02, ['Permissive'])
      const [remap, count] = opt.compactMesh(faces)
      const size = faces.length
      const data = new Uint8Array(count * (family ? 20 : 16) + size * 4)
      const vertices = new Float32Array(data.buffer, 0, 3 * count)
      new Uint32Array(data.buffer, 12 * count, size).set(faces)
      const rgba = new Uint32Array(data.buffer, 12 * count + 4 * size, count)
      const tex = family && new Uint32Array(data.buffer, 16 * count + 4 * size, count)
      for (let j = 0; j < n; j++) {
        const k = remap[j]
        if (k >= count) continue
        for (let c = 0; c < 3; c++) vertices[3 * k + c] = Math.round(pos[3 * j + c] * 512) / 512
        rgba[k] = colors[j]
        if (family) tex[k] = uv[j]
      }
      part.count = count
      part.indices = size
      chunks.push({
        data,
        layout: [
          [0, count * 3, 4, 3],
          [12 * count, size, 4, 1],
          [12 * count + 4 * size, count * 4, 1, 4],
        ],
      })
    }
    if (family) {
      const width = 128
      const step = manifest.width / width
      const data = new Uint8Array(width * width * 12)
      for (let y = 0; y < width * 3; y++)
        for (let x = 0; x < width; x++) {
          const offset = at + 4 * (y * manifest.width + x) * step
          data.set(bytes.subarray(offset, offset + 4), 4 * (y * width + x))
        }
      chunks.push({ data, layout: [[0, data.length, 1, 4]] })
      Object.assign(manifest, { width, height: width * 3, levels: parts.slice(-1) })
    }
    pack(name + '-preview', ...assemble(manifest, chunks))
  }
}

// One small file, independent WebPs. Cropping a shared atlas would bleed
// colours between normal maps and diffuse scans at the edges.
export async function previewTextures(out) {
  const { default: puppeteer } = await import('puppeteer-core')
  const { executablePath } = await import('../tests/browser.mjs')
  const browser = await puppeteer.launch({ executablePath, headless: true })
  try {
    const page = await browser.newPage()
    const pieces = []
    for (const name of readdirSync(join(out, 'coarse')).sort()) {
      if (!name.endsWith('.webp')) continue
      const uri = 'data:image/webp;base64,' + readFileSync(join(out, 'coarse', name)).toString('base64')
      const encoded = await page.evaluate(async (src) => {
        const img = new Image()
        img.src = src
        await img.decode()
        const c = document.createElement('canvas')
        c.width = c.height = 160
        const ctx = c.getContext('2d')
        ctx.imageSmoothingQuality = 'high'
        ctx.drawImage(img, 0, 0, 160, 160)
        return c.toDataURL('image/webp', 0.76).split(',')[1]
      }, uri)
      const bytes = Buffer.from(encoded, 'base64')
      const header = Buffer.alloc(5)
      header.writeUInt8(name.length)
      header.writeUInt32LE(bytes.length, 1)
      pieces.push(header, Buffer.from(name), bytes)
    }
    writeFileSync(join(out, 'textures.pack'), Buffer.concat(pieces))
  } finally {
    await browser.close()
  }
}
