import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { daylight, indoors } from '../src/sun.ts'
import { Ground } from '../src/nav.ts'
import { Governor, tiers } from '../src/quality.ts'
import { World } from '../src/world.ts'
import { MeshoptDecoder } from 'meshoptimizer/decoder'

const slice = (b) => b.buffer.slice(b.byteOffset, b.byteOffset + b.length)
const ground = new Ground(slice(gunzipSync(readFileSync('public/world/nav.bin'))))

test('all ground-level places are free and connected on foot', () => {
  const places = [...readFileSync('src/main.ts', 'utf8').matchAll(/id: '(\w+)', eye: \[([^\]]+)\]/g)].map((m) => [m[1], ...m[2].replace('eyeHeight', '1.67').split(',').map(Number)])
  assert.equal(places.length, 9)
  const walkable = places.filter((p) => p[2] < 3)
  for (const [name, x, , z] of walkable) assert.ok(ground.distance(x, z) > 0.1, name + ' ' + ground.distance(x, z))
  for (const [name, x, , z] of walkable) assert.ok(ground.route([walkable[0][1], walkable[0][3]], [x, z]), 'no way to ' + name)
})

test('nobody can be pushed through a wall', () => {
  let seed = 5
  const r = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296)
  const p = { x: 0, z: -20 }
  for (let i = 0; i < 20000; i++) {
    const a = r() * 6.283, l = r() * 1.5, x = p.x, z = p.z
    ground.move(p, Math.cos(a) * l, Math.sin(a) * l)
    assert.ok(ground.distance(p.x, p.z) > 0, `stuck at ${p.x} ${p.z}`)
    assert.ok(Math.hypot(p.x - x, p.z - z) <= l + 0.4)
  }
})

test('light stays finite and continuous all day', () => {
  let before
  for (let h = 6; h <= 22; h += 0.02) {
    const l = daylight(h)
    const all = Object.values(l).flat()
    assert.ok(all.every(Number.isFinite), 'at ' + h)
    assert.ok(Math.abs(Math.hypot(...l.sun) - 1) < 1e-6)
    if (before) assert.ok(Math.abs(Math.log(l.outside / before.outside)) < 0.08, 'exposure jumps at ' + h)
    before = l
  }
  assert.ok(daylight(9).sun[0] > 0.2, 'morning sun on the Nativity front')
  assert.ok(daylight(17.5).sun[0] < -0.2, 'evening sun on the Passion front')
  assert.ok(indoors(0, 1.7, -30) > 0.99 && indoors(66, 1.7, -60) === 0)
})

test('the governor lowers resolution first, then the tier, and recovers', () => {
  const changes = []
  const g = new Governor(2, false, (t) => changes.push(t))
  for (let i = 0; i < 80; i++) g.frame(1 / 60, false)
  for (let i = 0; i < 80; i++) g.frame(1 / 38, false)
  assert.ok(g.scale < 1 && !changes.length)
  for (let i = 0; i < 1200; i++) g.frame(1 / 20, false)
  assert.equal(g.tier, 0)
  assert.ok(g.scale >= 0.34)
  for (let i = 0; i < 8000; i++) g.frame(1 / 60, false)
  assert.equal(g.scale, 1)
  assert.equal(tiers.length, 4)
})

test('every cell decodes and every child bundle exists', async () => {
  await MeshoptDecoder.ready
  globalThis.Worker = class { postMessage() {} }
  const world = new World({}, slice(gunzipSync(readFileSync('public/world/tree.bin'))), 1)
  const present = new Set(readdirSync('public/world'))
  assert.equal(present.size, world.files.length + 2)
  for (const f of world.files) assert.equal(statSync(`public/world/${f.name}.bin`).size, f.bytes)
  const step = Math.ceil(world.files.length / 80)
  for (let i = 0; i < world.files.length; i += step) {
    const raw = gunzipSync(readFileSync(`public/world/${world.files[i].name}.bin`))
    const last = world.files[i].nodes.at(-1)
    assert.equal(raw.length, last.offset + last.vl + last.il)
    for (const n of world.files[i].nodes) {
      const ni = n.ranges[0] + n.ranges[1] + n.ranges[2]
      if (!n.nv) continue
      const v = new Uint8Array(n.nv * 16), x = new Uint32Array(ni), p = new Uint16Array(v.buffer)
      MeshoptDecoder.decodeVertexBuffer(v, n.nv, 16, raw.subarray(n.offset, n.offset + n.vl))
      MeshoptDecoder.decodeIndexBuffer(new Uint8Array(x.buffer), ni, 4, raw.subarray(n.offset + n.vl, n.offset + n.vl + n.il))
      assert.ok(x.every((k) => k < n.nv))
      for (let q = 0; q < n.nv; q++) for (let k = 0; k < 3; k++) { const c = n.lo[k] + (p[q * 8 + k] / 65535) * n.span; assert.ok(c > n.box[k] - 0.3 && c < n.box[k + 3] + 0.3, 'vertex outside of its cell') }
    }
  }
  const from = (x, z) => { world.place = -2; world.look([x, 1.67, z]); return world.nodes.filter((n) => n.leaf >= 0 && n.seen).length }
  world.readSights(slice(gunzipSync(readFileSync('public/world/nav.bin'))))
  const all = world.nodes.filter((n) => n.leaf >= 0).length
  assert.ok(from(0, -30) > 100 && from(0, -30) < all * 0.6, 'visible sets of the nave')
})

test('the first view stays small', () => {
  const root = statSync('public/world/tree.bin').size + statSync('public/world/nav.bin').size
  assert.ok(root < 330e3, 'directory ' + root)
  const world = new World({}, slice(gunzipSync(readFileSync('public/world/tree.bin'))), 1)
  assert.ok(world.files[0].bytes < 650e3, 'first cells ' + world.files[0].bytes)
})
