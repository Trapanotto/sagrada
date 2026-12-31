// Turns one lit cell into its final form: fewer triangles, 16 bytes per vertex, compressed.
import { parentPort } from 'node:worker_threads'
import { MeshoptEncoder as M, MeshoptSimplifier as S } from 'meshoptimizer'
import { levels, classes, steps } from './levels.mjs'

await M.ready
await S.ready
const LEAF = classes.indexOf('leaf'), EAST = classes.indexOf('east'), WEST = classes.indexOf('west'), WATER = classes.indexOf('water')
const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
const root = (x, max) => Math.sqrt(clamp(x / max, 0, 1))
// How far normals, light and colour may drift while triangles are merged, per level.
const drift = [[0.1, 0.022, 0.05], [0.2, 0.04, 0.08], [0.32, 0.06, 0.12], [0.5, 0.1, 0.18], [0.7, 0.14, 0.25]]
// Rounding of normals, light and colour. Noise below these steps only costs download time.
const round = [[2, 2, 3], [2, 2, 4], [4, 3, 6], [8, 5, 8], [12, 6, 10]]
const snap = (x, s) => Math.min(255, Math.round((x * 255) / s) * s)

parentPort.on('message', ({ id, level, nv, nt, vertices, triangles }) => {
  const f = new Float32Array(vertices), kind = new Uint32Array(vertices), all = new Uint32Array(triangles)
  const groups = [[], [], []]
  for (let i = 0; i < nt; i += 3) {
    const k = kind[all[i] * 14 + 13] & 255
    groups[k === LEAF ? 1 : k === EAST || k === WEST || k === WATER ? 2 : 0].push(all[i], all[i + 1], all[i + 2])
  }
  if (groups[0].length > 60) groups[0] = simplify(new Uint32Array(groups[0]), f, nv, level)

  const step = steps[level], lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]
  for (const g of groups) for (const v of g) for (let k = 0; k < 3; k++) {
    const p = f[v * 14 + k], r = (kind[v * 14 + 13] & 255) === LEAF ? f[v * 14 + 11] : 0
    lo[k] = Math.min(lo[k], p - r); hi[k] = Math.max(hi[k], p + r)
  }
  // All cells of a level share one grid, so borders meet exactly.
  const from = lo.map((x) => Math.floor(x / step))
  const [sn, sl, sc] = round[level]
  const packed = new Uint8Array(nv * 16), words = new Uint32Array(packed.buffer), short = new Uint16Array(packed.buffer)
  const known = new Map(), slot = new Int32Array(nv).fill(-1)
  let used = 0
  const put = (v) => {
    if (slot[v] >= 0) return slot[v]
    const s = v * 14, q = used * 16, k = kind[s + 13], leaf = (k & 255) === LEAF
    for (let c = 0; c < 3; c++) short[used * 8 + c] = Math.round(f[s + c] / step) - from[c]
    packed[q + 6] = leaf ? (k >> 8) & 255 : k & 255
    packed[q + 7] = snap(root(f[s + 6], 1), sc); packed[q + 10] = snap(root(f[s + 7], 1), sc); packed[q + 11] = snap(root(f[s + 8], 1), sc)
    let nx = f[s + 3], ny = f[s + 4], nz = f[s + 5]
    const m = Math.abs(nx) + Math.abs(ny) + Math.abs(nz) || 1
    nx /= m; ny /= m; nz /= m
    if (nz < 0) [nx, ny] = [(1 - Math.abs(ny)) * (nx < 0 ? -1 : 1), (1 - Math.abs(nx)) * (ny < 0 ? -1 : 1)]
    packed[q + 8] = clamp(Math.round((nx * 127) / sn) * sn, -127, 127) & 255; packed[q + 9] = clamp(Math.round((ny * 127) / sn) * sn, -127, 127) & 255
    packed[q + 12] = snap(root(f[s + 9], 1), sl); packed[q + 13] = snap(root(f[s + 10], 0.35), sl)
    packed[q + 14] = leaf ? Math.round(clamp(f[s + 11] / 4, 0, 1) * 255) : snap(root(f[s + 11], 0.35), sl)
    packed[q + 15] = snap(root(f[s + 12], 2), sl)
    const w = used * 4, key = words[w] * 4294967296 + words[w + 1] + ':' + (words[w + 2] * 4294967296 + words[w + 3])
    const same = known.get(key)
    if (same !== undefined) return (slot[v] = same)
    known.set(key, used)
    return (slot[v] = used++)
  }
  const parts = groups.map((g) => {
    const out = []
    for (let i = 0; i < g.length; i += 3) {
      const a = put(g[i]), b = put(g[i + 1]), c = put(g[i + 2])
      if (a !== b && b !== c && a !== c) out.push(a, b, c)
    }
    return out
  })
  // Reorder each range on its own, then the vertices by first use.
  const index = new Uint32Array(parts.reduce((s, p) => s + p.length, 0)), ranges = parts.map((p) => p.length)
  let at = 0
  for (const p of parts) {
    if (!p.length) continue
    const part = Uint32Array.from(p), map = M.reorderMesh(part, true, true)[0], back = new Map()
    for (let i = 0; i < map.length; i++) if (map[i] !== 0xffffffff) back.set(map[i], i)
    for (const v of part) index[at++] = back.get(v)
  }
  const order = new Int32Array(used).fill(-1), sorted = new Uint8Array(used * 16)
  let n = 0
  for (let i = 0; i < index.length; i++) {
    const v = index[i]
    if (order[v] < 0) { sorted.set(packed.subarray(v * 16, v * 16 + 16), n * 16); order[v] = n++ }
    index[i] = order[v]
  }
  const vb = n ? M.encodeVertexBuffer(sorted.subarray(0, n * 16), n, 16) : new Uint8Array(0)
  const ib = index.length ? M.encodeIndexBuffer(new Uint8Array(index.buffer), index.length, 4) : new Uint8Array(0)
  parentPort.postMessage({ id, lo, hi, from, ranges, nv: n, nt: index.length, vb: new Uint8Array(vb), ib: new Uint8Array(ib) })
})

/** Merges triangles wherever shape, light and colour stay the same. Cell borders are kept. */
function simplify(index, f, nv, level) {
  const map = new Int32Array(nv).fill(-1), list = []
  for (let i = 0; i < index.length; i++) { const v = index[i]; if (map[v] < 0) { map[v] = list.length; list.push(v) } index[i] = map[v] }
  const p = new Float32Array(list.length * 3), a = new Float32Array(list.length * 10)
  list.forEach((v, i) => {
    const s = v * 14
    p.set(f.subarray(s, s + 3), i * 3)
    a.set([f[s + 3], f[s + 4], f[s + 5], root(f[s + 9], 1), root(f[s + 10], 0.35), root(f[s + 11], 0.35), root(f[s + 12], 2), root(f[s + 6], 1), root(f[s + 7], 1), root(f[s + 8], 1)], i * 10)
  })
  const error = levels[level].error * 0.6, unit = error / Math.max(1e-6, S.getScale(p, 3)), [n, l, c] = drift[level]
  const weights = [n, n, n, l, l, l, l, c, c, c].map((d) => unit / d)
  const [out] = S.simplifyWithAttributes(index, p, 3, a, 10, weights, null, 3, error, ['LockBorder', 'ErrorAbsolute'])
  return Array.from(out, (i) => list[i])
}
