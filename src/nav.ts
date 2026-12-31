import { clamp } from './math.ts'

const reach = 0.12 // the field already keeps shoulders away from the walls

/** Walkable ground as a distance field: smooth sliding along walls and quick route finding. */
export class Ground {
  private x: number
  private z: number
  private w: number
  private h: number
  private field: Uint8Array
  constructor(buffer: ArrayBuffer) {
    const d = new DataView(buffer)
    this.x = d.getFloat32(0, true)
    this.z = d.getFloat32(4, true)
    this.w = d.getUint16(8, true)
    this.h = d.getUint16(10, true)
    // Undo the prediction from the neighbours, see bake/encode.mjs.
    const w = this.w, f = (this.field = new Uint8Array(buffer.slice(16, 16 + w * this.h)))
    for (let p = 0; p < f.length; p++) f[p] += (p % w ? f[p - 1] : 0) + (p >= w ? f[p - w] : 0) - (p % w && p >= w ? f[p - w - 1] : 0)
  }
  private at(i: number, j: number) {
    return i < 1 || j < 1 || i >= this.w - 1 || j >= this.h - 1 ? -2 : (this.field[j * this.w + i] - 80) / 40
  }
  /** Metres to the nearest obstacle, negative inside of one. */
  distance(x: number, z: number) {
    const u = (x - this.x) * 2, v = (z - this.z) * 2, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j
    return (this.at(i, j) * (1 - a) + this.at(i + 1, j) * a) * (1 - b) + (this.at(i, j + 1) * (1 - a) + this.at(i + 1, j + 1) * a) * b
  }
  move(p: { x: number; z: number }, dx: number, dz: number) {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.12))
    for (let s = 0; s < n; s++) {
      const x0 = p.x, z0 = p.z
      let x = x0 + dx / n, z = z0 + dz / n
      for (let k = 0; k < 3; k++) {
        const d = this.distance(x, z)
        if (d >= reach) break
        const e = 0.2
        const gx = this.distance(x + e, z) - this.distance(x - e, z), gz = this.distance(x, z + e) - this.distance(x, z - e)
        const l = Math.hypot(gx, gz)
        if (l < 1e-5) break
        const push = reach - d + 0.004
        x += (gx / l) * push
        z += (gz / l) * push
      }
      if (this.distance(x, z) < Math.min(reach * 0.4, this.distance(x0, z0))) return
      p.x = x
      p.z = z
    }
  }
  /** The nearest free place, for landing and for taps on a wall. */
  free(x: number, z: number, gap = 0.3): [number, number] {
    for (let r = 0; r < 30; r += 0.5)
      for (let a = 0; a < 6.283; a += r ? 0.5 / r : 7) {
        const u = x + r * Math.cos(a), v = z + r * Math.sin(a)
        if (this.distance(u, v) > gap) return [u, v]
      }
    return [x, z]
  }
  /** Follows a ray from the eye to the pavement and stops in front of walls. */
  aim(eye: [number, number, number], d: [number, number, number], limit = 90): [number, number] | null {
    const flat = Math.hypot(d[0], d[2])
    const end = d[1] < -0.015 ? Math.min(limit, (eye[1] / -d[1]) * flat) : limit * 0.45
    let last = 0
    for (let t = 0.4; t <= end; t += 0.25) {
      if (this.distance(eye[0] + (d[0] / flat) * t, eye[2] + (d[2] / flat) * t) < 0) break
      last = t
    }
    if (last < 0.6) return null
    return this.free(eye[0] + (d[0] / flat) * last, eye[2] + (d[2] / flat) * last)
  }
  route(from: [number, number], to: [number, number]): [number, number][] | null {
    // A* on metre cells, with a preference for the open middle of a space.
    const w = this.w >> 1, h = this.h >> 1
    const cell = (x: number, z: number) => clamp(Math.round(z - this.z), 0, h - 1) * w + clamp(Math.round(x - this.x), 0, w - 1)
    const open = (c: number) => this.at((c % w) * 2, Math.floor(c / w) * 2)
    const start = cell(...from), goal = cell(...to)
    const cost = new Float32Array(w * h).fill(Infinity), back = new Int32Array(w * h).fill(-1)
    const heap: number[] = [], rank: number[] = []
    const push = (c: number, r: number) => {
      let i = heap.length
      while (i && rank[(i - 1) >> 1] > r) { heap[i] = heap[(i - 1) >> 1]; rank[i] = rank[(i - 1) >> 1]; i = (i - 1) >> 1 }
      heap[i] = c
      rank[i] = r
    }
    const pop = () => {
      const top = heap[0], c = heap.pop()!, r = rank.pop()!
      if (heap.length) {
        let i = 0
        for (;;) {
          let k = 2 * i + 1
          if (k >= heap.length) break
          if (k + 1 < heap.length && rank[k + 1] < rank[k]) k++
          if (rank[k] >= r) break
          heap[i] = heap[k]
          rank[i] = rank[k]
          i = k
        }
        heap[i] = c
        rank[i] = r
      }
      return top
    }
    const gx = goal % w, gz = Math.floor(goal / w)
    cost[start] = 0
    push(start, 0)
    while (heap.length) {
      const c = pop()
      if (c === goal) break
      const x = c % w, z = Math.floor(c / w)
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        if ((!i && !j) || x + i < 1 || z + j < 1 || x + i >= w - 1 || z + j >= h - 1) continue
        const n = c + j * w + i, d = open(n)
        if (d < 0.05 && n !== goal) continue
        const next = cost[c] + Math.hypot(i, j) * (1 + 1.4 * Math.max(0, 0.9 - d))
        if (next < cost[n]) { cost[n] = next; back[n] = c; push(n, next + Math.hypot(x + i - gx, z + j - gz)) }
      }
    }
    if (back[goal] < 0 && goal !== start) return null
    const cells: [number, number][] = [to]
    for (let c = back[goal]; c > -1 && c !== start; c = back[c]) cells.push([(c % w) + this.x, Math.floor(c / w) + this.z])
    cells.push(from)
    cells.reverse()
    // Pull the string tight.
    const path: [number, number][] = [from]
    for (let i = 0; i < cells.length - 1; ) {
      let k = Math.min(cells.length - 1, i + 40)
      while (k > i + 1 && !this.straight(cells[i], cells[k])) k--
      path.push(cells[k])
      i = k
    }
    return path
  }
  private straight(a: [number, number], b: [number, number]) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1])
    for (let t = 0; t <= l; t += 0.3) if (this.distance(a[0] + ((b[0] - a[0]) * t) / l, a[1] + ((b[1] - a[1]) * t) / l) < 0.22) return false
    return true
  }
}
