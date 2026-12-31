// Step 4: simplify with regard to the light, compress and write the streaming tree.
// One file holds all children of a cell, because a cell is always replaced by all of them at once.
import { readFileSync, writeFileSync, mkdirSync, rmSync, openSync, readSync, closeSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'
import { Worker } from 'node:worker_threads'
import { availableParallelism } from 'node:os'

const dir = process.argv[2] ?? '.bake', out = process.argv[3] ?? 'public/world'
// The file can exceed what fits into one buffer.
const file = openSync(dir + '/nodes.bin')
const take = (bytes) => { const b = new Uint8Array(bytes); if (bytes && readSync(file, b, 0, bytes, null) !== bytes) throw Error('nodes.bin is too short'); return b.buffer }
const [L] = new Int32Array(take(8))
const nodes = [], none = new Uint8Array(0)
{
  const pool = Array.from({ length: Math.max(2, Math.min(8, availableParallelism() - 2)) }, () => new Worker(new URL('./encode.worker.mjs', import.meta.url)))
  const free = [...pool], waiting = []
  let open = 0, finish
  for (const w of pool) {
    w.on('error', (e) => { throw e })
    w.on('message', ({ id, ...r }) => { Object.assign(nodes[id], r); open--; free.push(w); waiting.shift()?.(); if (!open) finish?.() })
  }
  for (let l = 0; l < L; l++) {
    const [n] = new Int32Array(take(4))
    for (let i = 0; i < n; i++) {
      const [level, x, y, z, nv, nt] = new Int32Array(take(24))
      const vertices = take(nv * 56), triangles = take(nt * 4)
      nodes.push({ level, x, y, z, kids: [], nv: 0, nt: 0, lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9], from: [0, 0, 0], ranges: [0, 0, 0], vb: none, ib: none })
      if (!nt) continue
      while (!free.length) await new Promise((r) => waiting.push(r))
      open++
      free.pop().postMessage({ id: nodes.length - 1, level, nv, nt, vertices, triangles }, [vertices, triangles])
    }
  }
  if (open) await new Promise((r) => (finish = r))
  pool.forEach((w) => w.terminate())
}
closeSync(file)

// ---- the tree
const key = (l, x, y, z) => l + ':' + x + ':' + y + ':' + z
const byKey = new Map(nodes.map((n) => [key(n.level, n.x, n.y, n.z), n]))
// A fine cell can exist where the coarse level already dropped everything: create empty parents.
for (let l = 0; l < L - 1; l++) for (const n of [...byKey.values()].filter((n) => n.level === l)) {
  const k = key(l + 1, n.x >> 1, n.y >> 1, n.z >> 1)
  let p = byKey.get(k)
  if (!p) byKey.set(k, (p = { level: l + 1, x: n.x >> 1, y: n.y >> 1, z: n.z >> 1, lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9], from: [0, 0, 0], ranges: [0, 0, 0], nv: 0, nt: 0, vb: none, ib: none, kids: [] }))
  p.kids.push(n)
}
// Bits of the visible sets, as numbered by light.cpp: finest cells first, then the city cells that end earlier.
const ends = (n) => {
  const s = 2 ** (3 - n.level), x = (Math.floor(n.x / s) + 0.5) * 64 - 1024, z = (Math.floor(n.z / s) + 0.5) * 64 - 1024
  return Math.hypot(x, z + 50) > 340 ? 3 : Math.abs(x) < 128 && z > -192 && z < 128 ? 0 : 2
}
let bit = 0
for (const n of nodes) if (n.level === 0) n.bits = [bit++]
for (const l of [2, 3]) for (const n of nodes) if (n.level === l && ends(n) === l) n.bits = [bit++]
// The finest cells only matter close to where people can stand. Elsewhere the level above ends the tree.
const grid = JSON.parse(readFileSync(dir + '/raw.json')).grid
const floats = (f) => { const b = readFileSync(f); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)) }
const dist = floats(dir + '/nav.bin')
{
  const spots = []
  for (let j = 0; j < grid.h; j += 12) for (let i = 0; i < grid.w; i += 12) if (dist[j * grid.w + i] > 0) spots.push([grid.x + i * grid.step, grid.z + j * grid.step])
  for (const n of byKey.values()) if (n.level === 1) {
    const y = Math.max(0, n.lo[1] - 1.7)
    const near = spots.some(([x, z]) => Math.hypot(Math.max(n.lo[0] - x, 0, x - n.hi[0]), y, Math.max(n.lo[2] - z, 0, z - n.hi[2])) < 26)
    // The streets around the block stay one level simpler than the church and its squares.
    if (near && !(n.lo[0] > 125 || n.hi[0] < -105 || n.lo[2] > 62 || n.hi[2] < -130)) continue
    n.bits = n.kids.flatMap((k) => k.bits)
    n.kids = []
  }
}
// Bounds for culling contain the children too.
for (let l = 0; l < L; l++) for (const n of byKey.values()) if (n.level === l) {
  n.min = [...n.lo]; n.max = [...n.hi]
  for (const c of n.kids) for (let k = 0; k < 3; k++) { n.min[k] = Math.min(n.min[k], c.min[k]); n.max[k] = Math.max(n.max[k], c.max[k]) }
}

// ---- files
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true })
const files = []
function bundle(group) {
  for (const n of group) n.file = files.length
  const packed = gzipSync(Buffer.concat(group.flatMap((n) => [n.vb, n.ib])), { level: 9 })
  const name = createHash('sha256').update(packed).digest('hex').slice(0, 10)
  writeFileSync(`${out}/${name}.bin`, packed)
  files.push({ name, bytes: packed.length, level: group[0].level, nt: group.reduce((s, n) => s + n.nt, 0) })
}
// The church and its surroundings come first, the horizon after that.
const roots = [...byKey.values()].filter((n) => n.level === L - 1), away = (n) => Math.hypot(n.x * 128 + 64 - 1024, n.z * 128 + 64 - 1024 + 50)
const close = roots.filter((n) => away(n) < 260), horizon = roots.filter((n) => away(n) >= 260)
bundle(close); bundle(horizon)
// Breadth first, so that the children of a node are neighbours in the list.
const list = [...close, ...horizon]
for (let i = 0; i < list.length; i++) if (list[i].kids.length) { bundle(list[i].kids); list.push(...list[i].kids) }

// Directory, stored column by column: that compresses best. The reader is in src/world.ts.
const N = list.length, leaves = list.filter((n) => n.bits)
const int = (a) => Buffer.from(Int32Array.from(a).buffer), small = (a) => Buffer.from(Int16Array.from(a).buffer), byte = (a) => Buffer.from(Uint8Array.from(a))
const quarter = (x, f) => Math.max(-32768, Math.min(32767, f(x * 4)))
const parts = [
  int([N, files.length, close.length, horizon.length]),
  ...[0, 1, 2].map((k) => int(list.map((n) => n.from[k]))),
  int(list.map((n) => n.nv)), int(list.map((n) => n.vb.length)), int(list.map((n) => n.ib.length)),
  ...[0, 1, 2].map((k) => int(list.map((n) => n.ranges[k] / 3))),
  int(files.map((f) => f.bytes)),
  ...[0, 1, 2].map((k) => small(list.map((n) => quarter(n.min[k], Math.floor)))),
  ...[0, 1, 2].map((k) => small(list.map((n) => quarter(n.max[k], Math.ceil) - quarter(n.min[k], Math.floor)))),
  byte(list.map((n) => n.level | (n.bits ? 8 : 0))), byte(list.map((n) => n.kids.length)),
  Buffer.from(files.map((f) => f.name).join('')),
]
const tree = gzipSync(Buffer.concat(parts), { level: 9 })
writeFileSync(out + '/tree.bin', tree)

// Walkable ground as a distance field at half a metre, and the visible sets.
const w = grid.w / 2, h = grid.h / 2, head = Buffer.alloc(16), field = new Uint8Array(w * h), slopes = Buffer.alloc(w * h)
head.writeFloatLE(grid.x, 0); head.writeFloatLE(grid.z, 4); head.writeUInt16LE(w, 8); head.writeUInt16LE(h, 10)
for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
  const p = j * w + i
  field[p] = Math.max(0, Math.min(255, Math.round(dist[j * 2 * grid.w + i * 2] * 40) + 80))
  // Stored as the difference to a plane through the neighbours.
  slopes[p] = field[p] - (i ? field[p - 1] : 0) - (j ? field[p - w] : 0) + (i && j ? field[p - w - 1] : 0)
}
const pv = readFileSync(dir + '/pvs.bin'), [gw, gh, step, words] = new Int32Array(pv.buffer.slice(pv.byteOffset, pv.byteOffset + 16))
const usedMap = pv.subarray(16, 16 + gw * gh), bits = pv.subarray(16 + gw * gh)
head.writeUInt16LE(gw, 12); head.writeUInt8(gh, 14); head.writeUInt8(step, 15)
const rows = [], width = Math.ceil(leaves.length / 8)
let before
for (let g = 0; g < gw * gh; g++) {
  if (!usedMap[g]) { before = undefined; continue }
  const row = Buffer.alloc(width)
  leaves.forEach((n, i) => { if (n.bits.some((b) => (bits[g * words + (b >> 3)] >> (b & 7)) & 1)) row[i >> 3] |= 1 << (i & 7) })
  // Store the change against the previous place. Neighbours see nearly the same.
  rows.push(Buffer.from(row.map((x, i) => x ^ (before?.[i] ?? 0))))
  before = row
}
const nav = gzipSync(Buffer.concat([head, slopes, usedMap, ...rows]), { level: 9 })
writeFileSync(out + '/nav.bin', nav)
const levels = Array.from({ length: L }, (_, l) => files.filter((f) => f.level === l))
console.log(N, 'cells,', files.length, 'files, tree', tree.length, 'nav', nav.length, 'first', files[0].bytes, 'horizon', files[1].bytes)
levels.forEach((f, l) => console.log(`level ${l}: ${(f.reduce((s, x) => s + x.bytes, 0) / 1e6).toFixed(2)} MB, ${(f.reduce((s, x) => s + x.nt, 0) / 3e6).toFixed(2)} M triangles`))
