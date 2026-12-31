// Step 1 of the bake: run the procedural model once in a headless browser and
// write every unique mesh with its placements to a raw dump for the packer.
import { createServer } from 'vite'
import puppeteer from 'puppeteer-core'
import { createWriteStream, mkdirSync, writeFileSync } from 'node:fs'
import { browserPath } from './browser.mjs'

const out = process.argv[2] ?? '.bake'
const model = process.argv[3] ?? 'model'
mkdirSync(out, { recursive: true })
const stream = createWriteStream(out + '/raw.bin')

const server = await createServer({
  configFile: false,
  root: model,
  publicDir: 'public',
  logLevel: 'error',
  server: { host: '127.0.0.1', port: 0, hmr: false },
  plugins: [{
    name: 'bake',
    configureServer(s) {
      s.middlewares.use('/bake.html', (_, res) => {
        res.setHeader('Content-Type', 'text/html')
        res.end('<!doctype html><link rel="icon" href="data:,"><title>Bake</title>')
      })
      s.middlewares.use('/dump', (req, res) => {
        req.pipe(stream, { end: false })
        req.on('end', () => res.end('ok'))
      })
    },
  }],
})
await server.listen()
const browser = await puppeteer.launch({ executablePath: browserPath, protocolTimeout: 900000 })
try {
  const page = await browser.newPage()
  page.on('console', (m) => console.log(m.text().slice(0, 300)))
  page.on('pageerror', (e) => console.log('page error', e.message))
  await page.goto(server.resolvedUrls.local[0] + 'bake.html')
  const meta = await page.evaluate(async () => {
    const { site } = await import('/src/site.ts')
    const { meter } = await import('/src/meter.ts')
    const { visibleStage } = await import('/src/fabric.ts')
    const { walkFloor } = await import('/src/walking.ts')
    const world = await site(meter(() => {}))
    await world.fullEntrance()
    // The Glory front with its four towers, as planned.
    const { buildGlory } = await import('/src/glory.ts')
    world.scene.add(...buildGlory(world.palette, world.fabric.bounds))
    const names = new Map(Object.entries(world.palette).map(([k, v]) => [v, k]))
    const materials = {}
    const linear = (x) => ((x /= 255), x < 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)
    const describe = (m) => {
      let map = null
      const image = m.map?.image
      if (image) {
        const g = new OffscreenCanvas(16, 16).getContext('2d')
        g.drawImage(image, 0, 0, 16, 16)
        const d = g.getImageData(0, 0, 16, 16).data
        map = [0, 0, 0]
        for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) map[k] += linear(d[i + k]) / 256
      }
      return { color: m.color?.toArray() ?? [1, 1, 1], map, vertex: !!m.vertexColors, rough: m.roughness ?? 1, metal: m.metalness ?? 0, basic: !!m.isMeshBasicMaterial }
    }
    const shapes = [], items = [], seen = new Map()
    let offset = 0
    let parts = [], size = 0
    const flush = async () => {
      if (!size) return
      await fetch('/dump', { method: 'POST', body: new Blob(parts) })
      parts = []; size = 0
    }
    const push = async (array) => {
      const at = offset
      const bytes = new Uint8Array(array.buffer, array.byteOffset, array.byteLength)
      const pad = (4 - (bytes.length & 3)) & 3
      parts.push(bytes.slice(), new Uint8Array(pad))
      size += bytes.length + pad; offset += bytes.length + pad
      if (size > 4e7) await flush()
      return at
    }
    for (const mesh of world.scene.children) {
      if (!mesh.isInstancedMesh || !visibleStage(mesh.userData.stage) || mesh.userData.era === '2026') continue
      const g = mesh.geometry
      const name = names.get(mesh.material) || mesh.material.name || mesh.material.type + '#' + mesh.material.color?.getHexString()
      if (g.name.startsWith('Kran /')) continue
      materials[name] ??= describe(mesh.material)
      mesh.computeBoundingBox()
      const { min, max } = mesh.boundingBox
      const away = Math.hypot(Math.max(0, min.x - 10, -10 - max.x), Math.max(0, min.z + 50, -50 - max.z))
      if (away > (name === 'neighbourhood' ? 420 : name === 'leaf' ? 190 : 240)) continue
      let shape = seen.get(g)
      if (shape === undefined) {
        shape = shapes.length
        seen.set(g, shape)
        const p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color
        const flat = (a, k) => {
          const f = new Float32Array(a.count * k)
          for (let i = 0; i < a.count; i++) {
            f[i * k] = a.getX(i); f[i * k + 1] = a.getY(i); f[i * k + 2] = a.getZ(i)
          }
          return f
        }
        shapes.push({
          name: g.name, vertices: p.count,
          indices: g.index?.count ?? p.count,
          position: await push(flat(p, 3)),
          normal: await push(flat(n, 3)),
          color: c ? await push(flat(c, 3)) : -1,
          index: g.index ? await push(new Uint32Array(g.index.array)) : -1,
        })
      }
      items.push({ shape, material: name, era: mesh.userData.era, stage: mesh.userData.stage, count: mesh.count, matrix: await push(mesh.instanceMatrix.array.slice(0, 16 * mesh.count)) })
    }
    // Free floor, sampled on a fine raster. The packer turns it into a distance field.
    const bounds = world.fabric.bounds
    bounds.setEra?.('complete')
    const grid = { x: -150, z: -172, step: 0.25, w: 1280, h: 1008 }
    const free = new Uint8Array(grid.w * grid.h)
    const clear = (x, z) => bounds.clear(x, z)
    for (let j = 0; j < grid.h; j++)
      for (let i = 0; i < grid.w; i++)
        free[j * grid.w + i] = walkFloor(grid.x + i * grid.step, grid.z + j * grid.step, 0, clear) === 0 ? 1 : 0
    grid.at = await push(free)
    await flush()
    world.close()
    return { materials, shapes, items, grid, bytes: offset }
  })
  writeFileSync(out + '/raw.json', JSON.stringify(meta))
  await new Promise((r) => stream.end(r))
  console.log(meta.shapes.length, 'meshes', meta.items.length, 'batches', (meta.bytes / 1e6).toFixed(0) + ' MB')
} finally {
  await browser.close()
  await server.close()
}
