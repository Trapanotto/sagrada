import type { Order } from './decode.worker'
import type { Vec3 } from './math'

export interface Node {
  id: number
  level: number
  lo: Vec3
  span: number
  box: Float32Array // min xyz, max xyz including the children
  kids: Node[]
  leaf: number
  file: number
  offset: number
  nv: number
  vl: number
  il: number
  ranges: [number, number, number] // opaque, leaves, glass and water
  vao: WebGLVertexArrayObject | null
  buffers: WebGLBuffer[]
  wide: boolean
  ready: boolean
  seen: boolean // some of it can be seen from the current place
  tail: boolean // the visible sets know nothing about it
}
interface Bundle { name: string; bytes: number; nodes: Node[]; state: 0 | 1 | 2; used: number; want: number; tries: number; after: number }

export const errors = [0.012, 0.045, 0.14, 0.42, 2]
const steps = [0.003, 0.01, 0.03, 0.1, 0.3] // grid of the stored coordinates
const base = './world/'

export async function gunzip(url: string) {
  const r = await fetch(url)
  if (!r.ok || !r.body) throw Error(url)
  return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
}

/** The tree of cells: decides what to draw, fetches what is missing and frees what is unused. */
export class World {
  nodes: Node[] = []
  roots: Node[] = []
  files: Bundle[] = []
  loadedBytes = 0
  gpuBytes = 0
  version = 0 // changes when geometry arrives or leaves
  memory = 220e6
  finest = 0
  pending = 0
  onRetry = () => {}
  private workers: Worker[] = []
  private turn = 0
  private arrived: { file: Bundle; out: { v: Uint8Array; i: Uint16Array | Uint32Array }[] }[] = []
  private clock = 0
  private place = -2
  pvs?: { x: number; z: number; w: number; h: number; step: number; row: Int32Array; words: number; bits: Uint8Array }

  private gl: WebGL2RenderingContext
  private parallel: number

  constructor(gl: WebGL2RenderingContext, buffer: ArrayBuffer, parallel: number) {
    this.gl = gl
    this.parallel = parallel
    // The directory is stored column by column, see bake/encode.mjs.
    let p = 16
    const [n, files, first, rest] = new Int32Array(buffer, 0, 4)
    const int = (count: number) => { const a = new Int32Array(buffer, p, count); p += count * 4; return a }
    const small = (count: number) => { const a = new Int16Array(buffer, p, count); p += count * 2; return a }
    const byte = (count: number) => { const a = new Uint8Array(buffer, p, count); p += count; return a }
    const from = [int(n), int(n), int(n)], nv = int(n), vl = int(n), il = int(n), ranges = [int(n), int(n), int(n)], sizes = int(files)
    const min = [small(n), small(n), small(n)], reach = [small(n), small(n), small(n)], info = byte(n), kids = byte(n)
    const names = new TextDecoder().decode(byte(files * 10))
    for (let i = 0; i < files; i++)
      this.files.push({ name: names.slice(i * 10, i * 10 + 10), bytes: sizes[i], nodes: [], state: 0, used: 0, want: 0, tries: 0, after: 0 })
    let leaf = 0
    for (let i = 0; i < n; i++) {
      const level = info[i] & 7, box = new Float32Array(6)
      for (let k = 0; k < 3; k++) { box[k] = min[k][i] / 4; box[k + 3] = (min[k][i] + reach[k][i]) / 4 }
      this.nodes.push({
        id: i, level, leaf: info[i] & 8 ? leaf++ : -1,
        lo: from.map((a) => a[i] * steps[level]) as Vec3, span: steps[level] * 65535, box, kids: [], file: -1, offset: 0,
        nv: nv[i], vl: vl[i], il: il[i], ranges: ranges.map((a) => a[i] * 3) as [number, number, number],
        vao: null, buffers: [], wide: false, ready: false, seen: true, tail: false,
      })
    }
    // Siblings share a file. Files and children follow in the order of their parents.
    let file = 0, next = first + rest
    const fill = (group: Node[]) => {
      let offset = 0
      for (const k of group) { k.file = file; k.offset = offset; offset += k.vl + k.il }
      this.files[file++].nodes = group
    }
    this.roots = this.nodes.slice(0, next)
    fill(this.roots.slice(0, first))
    fill(this.roots.slice(first))
    this.nodes.forEach((node, i) => {
      if (!kids[i]) return
      node.kids = this.nodes.slice(next, (next += kids[i]))
      fill(node.kids)
    })
    // Cells without an entry in the visible sets always count as visible.
    for (let i = n - 1; i >= 0; i--) this.nodes[i].tail = this.nodes[i].leaf < 0 && this.nodes[i].kids.every((k) => k.tail)
    for (let i = 0; i < Math.min(2, parallel); i++) {
      const worker = new Worker(new URL('./decode.worker.ts', import.meta.url), { type: 'module' })
      worker.onmessage = ({ data }) => {
        const file = this.files[data.id]
        this.pending--
        if (data.failed) {
          // Wait longer after each failure, so a lost connection does not cause a storm.
          file.state = 0
          const wait = 700 * 2 ** Math.min(6, file.tries++)
          file.after = performance.now() + wait
          setTimeout(() => this.onRetry(), wait + 20)
        } else this.arrived.push({ file, out: data.out })
      }
      this.workers.push(worker)
    }
  }

  readSights(buffer: ArrayBuffer) {
    const d = new DataView(buffer)
    const w = d.getUint16(8, true), h = d.getUint16(10, true), gw = d.getUint16(12, true), gh = d.getUint8(14), step = d.getUint8(15)
    const used = new Uint8Array(buffer, 16 + w * h, gw * gh)
    const bits = new Uint8Array(buffer, 16 + w * h + gw * gh)
    const count = used.reduce((a, b) => a + b, 0), words = bits.length / Math.max(1, count)
    const row = new Int32Array(gw * gh).fill(-1)
    let r = 0
    for (let g = 0; g < used.length; g++)
      if (used[g]) {
        if (g && used[g - 1]) for (let i = 0; i < words; i++) bits[r * words + i] ^= bits[(r - 1) * words + i]
        row[g] = r++
      }
    this.pvs = { x: d.getFloat32(0, true), z: d.getFloat32(4, true), w: gw, h: gh, step, row, words, bits }
    this.place = -2
  }

  /** Marks everything visible from the cell the eye is in. In the air everything counts. */
  look(eye: Vec3) {
    const p = this.pvs
    let row = -1
    if (p && eye[1] < 2.6) {
      const i = Math.floor((eye[0] - p.x) / p.step), j = Math.floor((eye[2] - p.z) / p.step)
      if (i >= 0 && j >= 0 && i < p.w && j < p.h) row = p.row[j * p.w + i]
    }
    if (row === this.place) return
    this.place = row
    for (let i = this.nodes.length - 1; i >= 0; i--) {
      const n = this.nodes[i]
      n.seen = row < 0 || n.tail || (n.leaf >= 0
        ? (p!.bits[row * p!.words + (n.leaf >> 3)] >> (n.leaf & 7) & 1) === 1
        : n.kids.some((k) => k.seen))
    }
  }

  /** Triangles the ideal choice of cells would have, loaded or not. Known from the directory alone. */
  count(eye: Vec3, planes: Float32Array, focal: number, pixels: number) {
    let sum = 0
    const visit = (n: Node) => {
      if (!n.seen || !inView(n.box, planes)) return
      if (n.kids.length && n.level > this.finest && (errors[n.level] * focal) / gap(n.box, eye) > pixels) n.kids.forEach(visit)
      else sum += (n.ranges[0] + n.ranges[1] + n.ranges[2]) / 3
    }
    this.roots.forEach(visit)
    return sum
  }

  /**
   * Collects the cells to draw. A cell is replaced by its children once its
   * geometric error would span more than `pixels` and all of them have arrived.
   */
  select(eye: Vec3, planes: Float32Array | null, focal: number, pixels: number, out: Node[], request = true, sights = true) {
    out.length = 0
    const finest = this.finest
    let triangles = 0
    const visit = (n: Node, inside: boolean, drawn: boolean) => {
      if (sights && !n.seen) return
      const b = n.box
      const within = inside && (!planes || inView(b, planes))
      if (!within && !request) return
      const size = (errors[n.level] * focal) / gap(b, eye)
      let open = false
      const finer = n.kids.length > 0 && n.level > finest && size > (within ? pixels : pixels * 2) // what lies behind the visitor can wait
      if (finer) {
        const file = this.files[n.kids[0].file]
        file.used = this.clock
        if (file.state === 2) open = true
        else if (request) file.want = Math.max(file.want, (within ? 1 : 0.12) * size * (1 + n.level))
      }
      if (open || (request && finer)) for (const k of n.kids) visit(k, within, drawn && open)
      if (!open && drawn && within && n.ready && n.nv) {
        out.push(n)
        triangles += (n.ranges[0] + n.ranges[1] + n.ranges[2]) / 3
      }
    }
    if (request) for (const r of this.roots) {
      const f = this.files[r.file]
      f.used = this.clock
      if (f.state === 0) f.want = 1e9 / (1 + r.file)
    }
    for (const r of this.roots) visit(r, true, true)
    return triangles
  }

  /** Once per frame: starts downloads and uploads what fits into the time budget. */
  update(uploadBytes: number) {
    this.clock++
    const now = performance.now()
    while (this.pending < this.parallel) {
      let best: Bundle | undefined
      for (const f of this.files) if (f.state === 0 && f.want > 0 && f.after <= now && (!best || f.want > best.want)) best = f
      if (!best) break
      best.state = 1
      this.pending++
      const parts = best.nodes.map((n) => [n.offset, n.vl, n.offset + n.vl, n.il, n.nv, n.ranges[0] + n.ranges[1] + n.ranges[2]])
      const order: Order = { id: this.files.indexOf(best), url: new URL(base + best.name + '.bin', document.baseURI).href, parts }
      const worker = this.workers[this.turn++ % this.workers.length]
      // The page has preloaded the first bundle. Only the main thread can pick that up.
      if (best !== this.files[this.roots[0].file] || best.tries) worker.postMessage(order)
      else fetch(order.url).then(async (r) => {
        if (!r.ok) throw Error(order.url)
        const data = await r.arrayBuffer()
        worker.postMessage({ ...order, data }, [data])
      }).catch(() => worker.postMessage(order))
    }
    for (const f of this.files) f.want = 0
    let left = uploadBytes
    while (this.arrived.length && left > 0) {
      const { file, out } = this.arrived.shift()!
      file.nodes.forEach((n, i) => {
        this.upload(n, out[i].v, out[i].i)
        left -= out[i].v.byteLength + out[i].i.byteLength
      })
      file.state = 2
      file.used = this.clock
      this.loadedBytes += file.bytes
      this.version++
    }
    if (this.gpuBytes > this.memory && this.clock % 30 === 0) this.free()
    return this.arrived.length > 0
  }
  /** The church and its surroundings are there, if only roughly. */
  get started() { return this.files[0].state === 2 }
  get busy() { return this.pending + this.arrived.length }

  /** The connection is back: do not sit out the waiting times. */
  retry() { for (const f of this.files) f.after = 0 }

  private upload(n: Node, v: Uint8Array, i: Uint16Array | Uint32Array) {
    n.ready = true
    if (!n.nv) return
    const gl = this.gl
    n.wide = i instanceof Uint32Array
    n.vao = gl.createVertexArray()
    gl.bindVertexArray(n.vao)
    const vb = gl.createBuffer(), ib = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, vb)
    gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, i, gl.STATIC_DRAW)
    const set = (at: number, size: number, type: number, normal: boolean, offset: number) => {
      gl.enableVertexAttribArray(at)
      gl.vertexAttribPointer(at, size, type, normal, 16, offset)
    }
    set(0, 3, gl.UNSIGNED_SHORT, true, 0)
    gl.enableVertexAttribArray(1)
    gl.vertexAttribIPointer(1, 1, gl.UNSIGNED_BYTE, 16, 6)
    set(2, 1, gl.UNSIGNED_BYTE, true, 7)
    set(3, 2, gl.BYTE, true, 8)
    set(4, 2, gl.UNSIGNED_BYTE, true, 10)
    set(5, 4, gl.UNSIGNED_BYTE, true, 12)
    gl.bindVertexArray(null)
    n.buffers = [vb!, ib!]
    this.gpuBytes += v.byteLength + i.byteLength
  }

  private free() {
    const old = this.files.filter((f) => f.state === 2 && f.used < this.clock - 240 && f.nodes[0].level < 4).sort((a, b) => a.used - b.used || a.nodes[0].level - b.nodes[0].level)
    for (const f of old) {
      if (this.gpuBytes < this.memory * 0.85) break
      // Children of a cell keep it alive. Free from the finest level upwards.
      if (f.nodes.some((n) => n.kids.length && this.files[n.kids[0].file].state !== 0)) continue
      for (const n of f.nodes) {
        if (!n.vao) { n.ready = false; continue }
        this.gpuBytes -= n.nv * 16 + (n.ranges[0] + n.ranges[1] + n.ranges[2]) * (n.wide ? 4 : 2)
        this.gl.deleteVertexArray(n.vao)
        for (const b of n.buffers) this.gl.deleteBuffer(b)
        n.vao = null
        n.ready = false
      }
      f.state = 0
      this.version++
    }
  }

  /** After a lost context every buffer is gone. */
  reset() {
    for (const f of this.files) if (f.state === 2) f.state = 0
    for (const n of this.nodes) { n.vao = null; n.ready = false; n.buffers = [] }
    this.gpuBytes = 0
    this.version++
  }
}

function inView(b: Float32Array, planes: Float32Array) {
  for (let i = 0; i < 24; i += 4) {
    const x = planes[i], y = planes[i + 1], z = planes[i + 2]
    if (x * (x > 0 ? b[3] : b[0]) + y * (y > 0 ? b[4] : b[1]) + z * (z > 0 ? b[5] : b[2]) + planes[i + 3] < 0) return false
  }
  return true
}
/** Distance to a box, never quite zero. */
function gap(b: Float32Array, eye: Vec3) {
  const x = Math.max(b[0] - eye[0], 0, eye[0] - b[3]), y = Math.max(b[1] - eye[1], 0, eye[1] - b[4]), z = Math.max(b[2] - eye[2], 0, eye[2] - b[5])
  return Math.max(0.6, Math.sqrt(x * x + y * y + z * z))
}
