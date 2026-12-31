// Step 2: simplify every mesh for every detail level and hand the placements to the baker.
import { Worker } from 'node:worker_threads'
import { readFileSync, openSync, writeSync, closeSync } from 'node:fs'
import { cpus } from 'node:os'
import { levels, classOf, albedo, classes } from './levels.mjs'

const dir = process.argv[2] ?? '.bake'
const meta = JSON.parse(readFileSync(dir + '/raw.json'))
const file = readFileSync(dir + '/raw.bin')
const buffer = new SharedArrayBuffer(file.length)
Buffer.from(buffer).set(file)
const leaf = classes.indexOf('leaf')
const jobs = new Map()
const items = []
for (const item of meta.items) {
  const m = meta.materials[item.material]
  const shape = meta.shapes[item.shape]
  let kind = classOf(item.material, m)
  let base = albedo(item.material, m)
  if (kind === leaf && /Agave|Seerose|blümchen|Frucht|rispe|Blattbasen/.test(shape.name)) kind = classes.indexOf('paint')
  const matrices = new Float32Array(buffer, item.matrix, item.count * 16)
  for (let i = 0; i < item.count; i++) {
    const at = matrices.subarray(i * 16, i * 16 + 16)
    let job = -1
    if (kind !== leaf) {
      const s = [0, 4, 8].map((c) => Math.hypot(at[c], at[c + 1], at[c + 2]))
      const key = item.shape + ':' + s.map((x) => Math.round(Math.log2(Math.max(x, 1e-4)) * 1.5)).join()
      let entry = jobs.get(key)
      if (!entry) jobs.set(key, (entry = { id: jobs.size, shape, scale: s, city: item.material === 'neighbourhood', bark: item.material === 'bark' }))
      entry.scale = entry.scale.map((x, k) => Math.max(x, s[k]))
      job = entry.id
    }
    items.push([item.shape, job, kind, m.vertex ? 1 : 0, base, at])
  }
}
const list = [...jobs.values()].sort((a, b) => b.shape.indices - a.shape.indices)
const results = new Array(jobs.size)
let next = 0
await Promise.all(Array.from({ length: Math.max(2, cpus().length - 2) }, () => new Promise((done, fail) => {
  const worker = new Worker(new URL('./simplify.worker.mjs', import.meta.url), { workerData: { buffer, levels } })
  const feed = () => (next < list.length ? worker.postMessage(list[next++]) : (worker.terminate(), done()))
  worker.on('message', ({ id, out }) => { results[id] = out; feed() })
  worker.on('error', fail)
  feed()
})))
// Binary hand-over: header, levels, shapes, jobs, items.
const fd = openSync(dir + '/lods.bin', 'w')
const write = (a) => writeSync(fd, Buffer.from(a.buffer, a.byteOffset, a.byteLength))
write(Int32Array.of(levels.length, meta.shapes.length, jobs.size, items.length))
write(Float32Array.from(levels.flatMap((l) => [l.size, l.error, l.edge, l.voxel])))
for (const s of meta.shapes) write(Float64Array.of(s.vertices, s.indices, s.position, s.normal, s.color, s.index, /Horst|Segge/.test(s.name) ? 1 : /Wedel/.test(s.name) ? 2 : 0))
for (const out of results) for (const a of out) { write(Int32Array.of(a.length)); write(a) }
for (const [shape, job, kind, vertex, base, at] of items) { write(Int32Array.of(shape, job, kind, vertex)); write(Float32Array.from([...base, ...at])) }
const g = meta.grid
write(Float64Array.of(g.x, g.z, g.step, g.w, g.h, g.at))
closeSync(fd)
const total = levels.map(() => 0)
for (const [, job] of items) if (job >= 0) results[job].forEach((a, k) => (total[k] += a.length / 3))
console.log(jobs.size, 'jobs', items.length, 'placements, triangles per level', total.join(' '))
if (process.env.STATS) {
  const by = {}
  let i = 0
  for (const item of meta.items) for (let n = 0; n < item.count; n++, i++) {
    const job = items[i][1]
    if (job < 0) continue
    const e = (by[item.material + ' / ' + meta.shapes[item.shape].name.split('/')[0]] ??= [0, 0, 0, 0, 0, 0])
    results[job].forEach((a, k) => (e[k + 1] += a.length / 3)); e[0]++
  }
  for (const [k, v] of Object.entries(by).sort((a, b) => b[1][2] - a[1][2]).slice(0, 26)) console.log(k.padEnd(44), v.join(' '))
}
