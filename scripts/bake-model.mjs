// Sample the actual 2026 model offline. The visitor only needs the visible
// surface, with skylight and a warm key light already baked into each point.
import { createServer } from 'vite'
import puppeteer from 'puppeteer-core'
import { gzipSync } from 'node:zlib'
import { writeFileSync } from 'node:fs'
import { executablePath } from '../tests/browser.mjs'

const server = await createServer({
  server: { host: '127.0.0.1', port: 0, hmr: false },
  plugins: [{ name: 'model-bake', configureServer(server) {
    server.middlewares.use('/bake.html', (_, res) => {
      res.setHeader('Content-Type', 'text/html')
      res.end('<!doctype html><link rel="icon" href="data:,"><title>Bake</title>')
    })
  } }],
})
await server.listen()
const browser = await puppeteer.launch({ executablePath, protocolTimeout: 600000 })
try {
  const page = await browser.newPage()
  page.on('console', msg => console.log(msg.text().slice(0, 200)))
  await page.goto(server.resolvedUrls.local[0] + 'bake.html?qualitaet=leicht')
  const models = await page.evaluate(async () => {
    const { site } = await import('/src/site.ts')
    const { meter } = await import('/src/meter.ts')
    const { visibleStage } = await import('/src/fabric.ts')
    const { scene, close } = await site(meter(() => {}))
    const grid = new Uint8Array(256 * 256 * 352)
    // Half-metre cells. Keep the church block and omit surrounding city geometry.
    for (const mesh of scene.children) {
      if (!visibleStage(mesh.userData.stage) || mesh.userData.era === 'complete' || mesh.material.alphaTest) continue
      const g = mesh.geometry
      // A clipped construction crane would leave a floating boom at the crop.
      if (g.name.startsWith('Kran /')) continue
      const p = g.attributes.position
      if (!g.boundingBox) g.computeBoundingBox()
      const m = mesh.instanceMatrix.array
      const v = new Float32Array(p.count * 3)
      const ids = g.index?.array
      for (let instance = 0; instance < mesh.count; instance++) {
        const t = 16 * instance
        const X = m[t+12], Z = m[t+14]
        if ((Math.abs(X) > 60 || Z < -125 || Z > 20) && g.boundingBox.max.x < 5 && g.boundingBox.max.z < 5) continue
        for (let j = 0; j < p.count; j++) {
          const x = p.getX(j), y = p.getY(j), z = p.getZ(j)
          v[j*3] = (m[t]*x + m[t+4]*y + m[t+8]*z + X + 64)*2
          v[j*3+1] = (m[t+1]*x + m[t+5]*y + m[t+9]*z + m[t+13])*2
          v[j*3+2] = (m[t+2]*x + m[t+6]*y + m[t+10]*z + Z + 110)*2
        }
        for (let k = 0; k < (ids?.length ?? p.count); k += 3) {
          const a = 3*(ids ? ids[k] : k), b = 3*(ids ? ids[k+1] : k+1), c = 3*(ids ? ids[k+2] : k+2)
          const x = v[a], y = v[a+1], z = v[a+2]
          if (Math.min(x,v[b],v[c]) > 210 || Math.max(x,v[b],v[c]) < 46 ||
              Math.min(z,v[b+2],v[c+2]) > 245 || Math.max(z,v[b+2],v[c+2]) < 10 ||
              Math.max(y,v[b+1],v[c+1]) < 1) continue
          const dx = v[b]-x, dy = v[b+1]-y, dz = v[b+2]-z
          const ex = v[c]-x, ey = v[c+1]-y, ez = v[c+2]-z
          const n = Math.min(512, Math.ceil(1.6*Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz), Math.abs(ex), Math.abs(ey), Math.abs(ez))))
          if (!n) continue
          for (let i = 0; i <= n; i++) for (let j = 0; j <= n-i; j++) {
            const u = Math.floor(x+(dx*i+ex*j)/n), h = Math.floor(y+(dy*i+ey*j)/n), w = Math.floor(z+(dz*i+ez*j)/n)
            if (h >= 1 && h < 352 && u >= 46 && u < 210 && w >= 10 && w < 245)
              grid[u + 256*w + 65536*h] = 1
          }
        }
      }
    }
    close()
    return [2, 1].map(stride => {
      const cells = new Set()
      for (let i = 0; i < grid.length; i++) if (grid[i]) cells.add(i & (stride === 2 ? ~0x10101 : -1))
      const ids = Uint32Array.from(cells).sort()
      const brightness = new Float32Array(ids.length)
      const depth = new Float32Array(768*768), front = new Int32Array(depth.length)
      for (const elevation of [0, 0.38, 0.82, 1.24]) for (let turn = 0; turn < 12; turn++) {
        const yaw = turn*Math.PI/6
        const s = Math.sin(yaw), c = Math.cos(yaw), a = Math.sin(elevation), b = Math.cos(elevation)
        depth.fill(-Infinity)
        front.fill(-1)
        for (let i = 0; i < ids.length; i++) {
          const key = ids[i], x = (key&255)-128, z = ((key>>8)&255)-128, y = (key>>16)-172
          const d = x*s+z*c
          const pixel = Math.round((x*c-z*s)/stride)+384+768*(384+Math.round((y*b-d*a)/stride))
          const distance = d*b + y*a
          if (distance > depth[pixel]) {
            depth[pixel] = distance
            front[pixel] = i
          }
        }
        const weight = 0.55 + 1.6*a + 3*Math.max(0, 0.8*s+0.6*c)*b
        for (const i of front) if (i >= 0) brightness[i] += weight
      }
      const positions = [], lights = []
      let last = 0
      for (let i = 0; i < ids.length; i++) {
        if (!brightness[i]) continue
        let delta = ids[i] - last
        last = ids[i]
        while (delta >= 128) {
          positions.push((delta&127)|128)
          delta >>>= 7
        }
        positions.push(delta)
        lights.push(Math.min(31, Math.round(3.9*Math.sqrt(brightness[i]))))
      }
      console.log('stride', stride, 'surface', ids.length, 'encoded', positions.length + lights.length)
      return { positions, lights }
    })
  })
  for (const [index, { positions, lights }] of models.entries()) {
    // Keep position deltas and brightness in separate streams for gzip.
    const bytes = Buffer.alloc(4 + positions.length + lights.length)
    bytes.writeUInt32LE(lights.length)
    bytes.set(positions, 4)
    bytes.set(lights, 4 + positions.length)
    const packed = gzipSync(bytes, { level: 9, mtime: 0 })
    console.log('level', index, packed.length, 'bytes')
    writeFileSync('public/pack/mini-v2-' + index + '.gzbin', packed)
  }
} finally {
  await browser.close()
  await server.close()
}
