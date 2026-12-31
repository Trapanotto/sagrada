// Step 5: surface scans, stained glass and leaves as small WebP sheets.
import puppeteer from 'puppeteer-core'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { browserPath } from './browser.mjs'

const source = process.argv[2] ?? 'model/materials', out = process.argv[3] ?? 'public/surface'
mkdirSync(out, { recursive: true })
// The order is the layer index used by the shader table in src/gfx/surfaces.ts.
const scans = ['grey_plaster_03', 'sandstone_blocks_08', 'old_sandstone_02', 'granite_tile_04', 'marble_01', 'rosewood_veneer_02', 'bark_platanus', 'grass_path_2', 'asphalt_01', 'rock_face_03']
const browser = await puppeteer.launch({ executablePath: browserPath, protocolTimeout: 300000 })
const save = async (name, data) => { const b = Buffer.from(data.split(',')[1], 'base64'); writeFileSync(`${out}/${name}`, b); console.log(name, b.length) }
try {
  const page = await browser.newPage()
  const images = scans.map((s) => ['Diffuse', 'nor_gl'].map((k) => 'data:image/jpeg;base64,' + readFileSync(`${source}/${s}-${k}.jpg`).toString('base64')))
  for (const [size, quality, name] of [[256, 0.8, 'scans-s.webp'], [512, 0.8, 'scans-l.webp']])
    await save(name, await page.evaluate(async (images, size, quality) => {
      const sheet = new OffscreenCanvas(size, size * images.length), s = sheet.getContext('2d')
      const load = async (url) => createImageBitmap(await (await fetch(url)).blob(), { colorSpaceConversion: 'none' })
      for (const [layer, [colour, normal]] of images.entries()) {
        const read = async (url) => {
          const c = new OffscreenCanvas(size, size).getContext('2d', { willReadFrequently: true })
          const bitmap = await load(url)
          // Halve step by step for a clean reduction.
          let w = bitmap.width, from = bitmap
          while (w / 2 >= size * 1.01) { w = Math.max(size, w / 2); const t = new OffscreenCanvas(w, w); t.getContext('2d').drawImage(from, 0, 0, w, w); from = t }
          c.drawImage(from, 0, 0, size, size)
          return c.getImageData(0, 0, size, size)
        }
        const a = await read(colour), n = await read(normal)
        const lum = new Float32Array(size * size)
        let mean = 0
        for (let i = 0; i < lum.length; i++) mean += lum[i] = 0.3 * (a.data[4 * i] / 255) ** 2.2 + 0.59 * (a.data[4 * i + 1] / 255) ** 2.2 + 0.11 * (a.data[4 * i + 2] / 255) ** 2.2
        mean /= lum.length
        for (let i = 0; i < lum.length; i++) {
          n.data[4 * i + 2] = Math.min(255, 127.5 * (lum[i] / mean))
          n.data[4 * i + 3] = 255
        }
        s.putImageData(n, 0, layer * size)
      }
      const blob = await sheet.convertToBlob({ type: 'image/webp', quality })
      return new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(blob) })
    }, images, size, quality))

  // Stained glass: panes of free shape, dark lead between them. Blue and green in the
  // east, red and amber in the west, paler towards the top as in the real windows.
  for (const [name, w, h, quality] of [['glass-s.webp', 256, 512, 0.72], ['glass-l.webp', 640, 1280, 0.8]])
    await save(name, await page.evaluate(async (w, h, quality) => {
      const canvas = new OffscreenCanvas(w * 2, h), g = canvas.getContext('2d'), image = g.createImageData(w * 2, h)
      const fract = (x) => x - Math.floor(x)
      const rnd = (x, y, s) => fract(Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453)
      const wrap = (x, n) => ((x % n) + n) % n
      const noise = (x, y, nx, ny, s) => {
        const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v)
        const r = (p, q) => rnd(wrap(p, nx), wrap(q, ny), s)
        return (r(i, j) * (1 - a) + r(i + 1, j) * a) * (1 - b) + (r(i, j + 1) * (1 - a) + r(i + 1, j + 1) * a) * b
      }
      const palettes = [
        ['#0b1e7a', '#1246b4', '#0f7fd0', '#0aa7c4', '#0fae86', '#52bf4f', '#c8dc5a', '#e9f6d2'],
        ['#6b0a22', '#a80f1c', '#d8230f', '#ef4c0c', '#fb7d08', '#ffab12', '#ffd84a', '#fff2c0'],
      ].map((p) => p.map((c) => [1, 3, 5].map((k) => (parseInt(c.slice(k, k + 2), 16) / 255) ** 2.2)))
      const NX = 9, NY = 20
      for (let side = 0; side < 2; side++) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const u = x / w, v = 1 - y / h
        // Bend the pattern into rising flames.
        const bend = 0.5 * Math.sin(6.2832 * (v * 2 + 0.3 * Math.sin(6.2832 * u))) + 0.35 * Math.sin(6.2832 * (v * 5 + u))
        const px = u * NX + bend, py = v * NY + 0.6 * Math.sin(6.2832 * u * 2 + 9 * v)
        let f1 = 9, f2 = 9, ci = 0, cj = 0
        for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
          const gx = Math.floor(px) + i, gy = Math.floor(py) + j, qx = wrap(gx, NX), qy = wrap(gy, NY)
          const dx = gx + 0.15 + 0.7 * rnd(qx, qy, side + 1) - px, dy = (gy + 0.15 + 0.7 * rnd(qx, qy, side + 5) - py) * 0.86
          const d = Math.hypot(dx, dy)
          if (d < f1) { f2 = f1; f1 = d; ci = qx; cj = qy } else if (d < f2) f2 = d
        }
        // Rosettes ride over the free panes.
        let ring = 0
        for (const [cx, cy, r] of [[0.5, 0.8, 0.3], [0.5, 0.42, 0.22], [0.5, 0.12, 0.17]]) {
          const dx = u - cx, dy = (v - cy) * (h / w), d = Math.hypot(dx, dy), a = Math.atan2(dy, dx)
          if (d < r) {
            const petal = Math.abs(fract((a / 6.2832) * 10 + 0.5) - 0.5) * d
            ring = Math.max(ring, 1 - Math.min(1, Math.min(Math.abs(d - r), Math.abs(d - r * 0.38), d > r * 0.38 ? petal * 0.7 : 1) / 0.008))
            ci = Math.floor((a / 6.2832) * 10 + 20); cj = 50 + (d < r * 0.38 ? 9 : 0); f2 = f1 + 0.5
          } else ring = Math.max(ring, 1 - Math.min(1, (d - r) / 0.008))
        }
        const lead = Math.max(1 - Math.min(1, Math.max(0, (f2 - f1 - 0.035) / 0.05)), ring)
        const drift = noise(u * 3, v * 5, 3, 5, side + 11) * 2.6 - 1.3
        let k = v * 5.2 + drift + (rnd(ci, cj, side + 21) - 0.5) * 3.2 + 0.7
        k = Math.max(0, Math.min(6.999, k))
        const p = palettes[side], a = p[Math.floor(k)], b = p[Math.floor(k) + 1], t = fract(k)
        const streak = 0.78 + 0.32 * noise(u * 60, v * 26, 60, 26, 3) + 0.18 * (noise(u * 14, v * 90, 14, 90, 4) - 0.5)
        const at = 4 * (y * w * 2 + side * w + x)
        for (let c = 0; c < 3; c++) image.data[at + c] = 255 * Math.min(1, ((a[c] * (1 - t) + b[c] * t) * streak * (1 - lead) + 0.006 * lead)) ** (1 / 2.2)
        image.data[at + 3] = 255
      }
      g.putImageData(image, 0, 0)
      const blob = await canvas.convertToBlob({ type: 'image/webp', quality })
      return new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(blob) })
    }, w, h, quality))

  // Leaf clusters: four of plane leaves and one tuft of grass. Alpha is the shape,
  // red the brightness, green the vein relief.
  await save('leaves.webp', await page.evaluate(async () => {
    const S = 256, c = new OffscreenCanvas(S, S * 5), g = c.getContext('2d')
    let seed = 7
    const r = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296)
    for (let layer = 0; layer < 4; layer++) {
      const leaves = Array.from({ length: 34 }, () => { const a = r() * 6.283, d = Math.sqrt(r()) * 90; return [128 + Math.cos(a) * d, 128 + Math.sin(a) * d, r() * 6.283, 17 + r() * 15, r()] })
      for (const [x, y, turn, size, tone] of leaves.sort((a, b) => a[4] - b[4])) {
        g.save(); g.beginPath(); g.rect(0, layer * S, S, S); g.clip()
        g.translate(x, y + layer * S); g.rotate(turn); g.scale(size, size * (0.55 + 0.45 * r()))
        const t = 105 + tone * 140
        g.fillStyle = `rgb(${t},${t},${t})`
        g.beginPath()
        for (let i = 0; i <= 10; i++) { const a = -1.5708 + (i / 10) * 5.2 + 0.54 , rad = i % 2 ? 0.52 : 1 - 0.18 * Math.abs(i - 5) / 5; g.lineTo(Math.cos(a - 0.5) * rad, Math.sin(a - 0.5) * rad) }
        g.closePath(); g.fill()
        g.strokeStyle = `rgba(255,255,255,.32)`; g.lineWidth = 0.05
        for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(0, 0); const a = -1.53 + i * 1.04; g.lineTo(Math.cos(a) * 0.8, Math.sin(a) * 0.8); g.stroke() }
        g.restore()
      }
    }
    for (let i = 0; i < 64; i++) {
      const x = 24 + r() * 208, top = 4 * S + 12 + r() * 130, lean = (r() - 0.5) * 90, w = 3 + r() * 4, t = 95 + r() * 150
      g.fillStyle = `rgb(${t},${t},${t})`; g.beginPath(); g.moveTo(x - w, 5 * S - 1)
      g.quadraticCurveTo(x + lean * 0.2, 4 * S + 150, x + lean, top); g.quadraticCurveTo(x + lean * 0.2 + w, 4 * S + 160, x + w, 5 * S - 1); g.fill()
    }
    const blob = await c.convertToBlob({ type: 'image/webp', quality: 0.8 })
    return new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(blob) })
  }))
} finally { await browser.close() }
