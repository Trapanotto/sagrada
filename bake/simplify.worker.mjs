import { parentPort, workerData } from 'node:worker_threads'
import { MeshoptSimplifier as S } from 'meshoptimizer'
const { buffer, levels } = workerData
await S.ready
parentPort.on('message', ({ id, shape, scale, city, bark }) => {
  const p = new Float32Array(buffer, shape.position, shape.vertices * 3)
  const index = shape.index >= 0 ? new Uint32Array(buffer, shape.index, shape.indices) : Uint32Array.from({ length: shape.indices }, (_, i) => i)
  // Weld by position: creases are found again from the face angles after simplification.
  const seen = new Map(), weld = new Uint32Array(shape.vertices)
  const q = new Float32Array(p.length)
  let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]
  for (let i = 0; i < p.length; i++) {
    const v = (q[i] = p[i] * scale[i % 3])
    if (v < lo[i % 3]) lo[i % 3] = v
    if (v > hi[i % 3]) hi[i % 3] = v
  }
  for (let i = 0; i < shape.vertices; i++) {
    const k = Math.round(q[3 * i] * 2000) + ',' + Math.round(q[3 * i + 1] * 2000) + ',' + Math.round(q[3 * i + 2] * 2000)
    const at = seen.get(k)
    if (at === undefined) { seen.set(k, i); weld[i] = i } else weld[i] = at
  }
  const clean = []
  for (let i = 0; i < index.length; i += 3) {
    const a = weld[index[i]], b = weld[index[i + 1]], c = weld[index[i + 2]]
    if (a !== b && b !== c && a !== c) clean.push(a, b, c)
  }
  const radius = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2
  let current = Uint32Array.from(clean)
  const out = []
  // Windows, ledges and rivets are separate shells. Each level drops those too small to matter.
  const parts = components(current, q)
  const least = city ? [0.4, 0.9, 2.5, 5, 8] : [0, 0.06, 0.2, 0.7, 2]
  for (const level of levels.keys()) {
    // The city around the church is backdrop: it always stays one level coarser. So does bark up close.
    const error = city ? levels[Math.min(4, level + 1)].error : bark && !level ? levels[1].error : levels[level].error
    if (radius < error * 1.6) { out.push(new Uint32Array(0)); continue }
    if (least[level] && radius > least[level]) {
      const keep = []
      for (let i = 0; i < current.length; i += 3) if (parts[current[i]] >= least[level]) keep.push(current[i], current[i + 1], current[i + 2])
      current = Uint32Array.from(keep)
    }
    if (current.length > 36) {
      const flags = ['ErrorAbsolute', 'Prune']
      const [r] = S.simplify(current, q, 3, 12, error, flags)
      // Reliefs made of many touching shells stop early. Cluster them once the error allows it.
      if (r.length > 3000 && r.length > current.length * 0.6 && error > 0.1) {
        const [s] = S.simplifySloppy(current, q, 3, null, Math.floor(current.length / 9) * 3, error / Math.max(1e-6, S.getScale(q, 3)))
        current = s.length ? s : r
      } else current = r
    }
    out.push(current)
  }
  parentPort.postMessage({ id, out: out.map((a) => new Uint32Array(a)) })
})

/** Radius of the connected shell around every vertex. */
function components(index, q) {
  const n = q.length / 3, up = new Uint32Array(n).map((_, i) => i)
  const find = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i }
  for (let i = 0; i < index.length; i += 3) {
    const a = find(index[i]), b = find(index[i + 1])
    up[b] = a
    up[find(index[i + 2])] = a
  }
  const box = new Map(), radius = new Float32Array(n)
  for (const i of index) {
    const r = find(i)
    let b = box.get(r)
    if (!b) box.set(r, (b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]))
    for (let k = 0; k < 3; k++) { b[k] = Math.min(b[k], q[3 * i + k]); b[k + 3] = Math.max(b[k + 3], q[3 * i + k]) }
  }
  for (const i of index) { const b = box.get(find(i)); radius[i] = Math.hypot(b[3] - b[0], b[4] - b[1], b[5] - b[2]) / 2 }
  return radius
}
