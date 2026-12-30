import * as T from 'three'

const { min, max, abs, sqrt } = Math
// Math.hypot guards against overflow and is many times slower.
const hypot = (a: number, b: number, c: number) => sqrt(a * a + b * b + c * c)
export type Field = (x: number, y: number, z: number) => number
type Part = { d: Field; k: number; carve: boolean }
/** Cells along the edge of a block that shares one list of nearby parts. */
const block = 6
type V = [number, number, number]
/** The twelve edges of a cell: both corners and the axis between them. */
const edges = Array.from({ length: 12 }, (_, e) => {
  const axis = e >> 2,
    u = e & 1,
    v = (e >> 1) & 1
  const a = axis === 0 ? [0, u, v] : axis === 1 ? [u, 0, v] : [u, v, 0]
  const b = a.slice()
  b[axis] = 1
  return { a, b, axis }
})

/** Rounded solids as distance fields, joined with soft seams like wet clay. */
export class Clay {
  private parts: Part[] = []
  private low = new T.Vector3(Infinity, Infinity, Infinity)
  private high = new T.Vector3(-Infinity, -Infinity, -Infinity)
  private grow(p: V, r: number) {
    this.low.min(new T.Vector3(p[0] - r, p[1] - r, p[2] - r))
    this.high.max(new T.Vector3(p[0] + r, p[1] + r, p[2] + r))
  }
  add(d: Field, k = 0.1, carve = false) {
    this.parts.push({ d, k, carve })
    return this
  }
  ball(c: V, r: V, k = 0.1, carve = false) {
    if (!carve) this.grow(c, max(...r))
    return this.add(
      (x, y, z) => {
        const a = (x - c[0]) / r[0],
          b = (y - c[1]) / r[1],
          e = (z - c[2]) / r[2]
        const m = hypot(a, b, e)
        return m < 1e-6 ? -min(...r) : (m * (m - 1)) / hypot(a / r[0], b / r[1], e / r[2])
      },
      k,
      carve,
    )
  }
  /** A limb between two points, thick at a and at b. */
  limb(a: V, b: V, ra: number, rb: number, k = 0.1, carve = false) {
    if (!carve) {
      this.grow(a, ra)
      this.grow(b, rb)
    }
    const d: V = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
    const l = d[0] ** 2 + d[1] ** 2 + d[2] ** 2
    return this.add(
      (x, y, z) => {
        const p = x - a[0],
          q = y - a[1],
          r = z - a[2]
        const t = min(1, max(0, (p * d[0] + q * d[1] + r * d[2]) / l))
        return hypot(p - d[0] * t, q - d[1] * t, r - d[2] * t) - ra - (rb - ra) * t
      },
      k,
      carve,
    )
  }
  distance(x: number, y: number, z: number, parts = this.parts, samples?: Float64Array) {
    let sum = 1e3
    for (let i = 0; i < parts.length; i++) {
      const { d, k, carve } = parts[i]
      const v = d(x, y, z)
      if (samples) samples[i] = v
      if (carve) {
        const overlap = k - abs(sum + v)
        sum = max(sum, -v)
        if (overlap > 0) {
          const h = overlap / k
          sum += (h * h * k) / 4
        }
      } else {
        const overlap = k - abs(sum - v)
        sum = min(sum, v)
        if (overlap > 0) {
          const h = overlap / k
          sum -= (h * h * k) / 4
        }
      }
    }
    return sum
  }
  /** Surface nets: one vertex per crossed cell, smooth and evenly spaced. */
  mesh(name: string, cell: number, detail: Field = () => 0) {
    const lo = this.low.clone().subScalar(cell * 2.5),
      n = this.high
        .clone()
        .sub(lo)
        .divideScalar(cell)
        .ceil()
        .addScalar(3)
    const nx = n.x,
      ny = n.y,
      nz = n.z
    let near = this.parts
    const f = (x: number, y: number, z: number) => this.distance(x, y, z, near) + detail(x, y, z)
    // Only a few parts matter in any small block, and most blocks are empty.
    const bx = Math.ceil(nx / block),
      by = Math.ceil(ny / block)
    const lists: (Part[] | undefined)[] = []
    const reach = (block / 2 + 3.5) * cell * sqrt(3)
    const listAt = (i: number, j: number, k: number) => lists[Math.floor(i / block) + bx * (Math.floor(j / block) + by * Math.floor(k / block))]
    // Reuse the centre distances when selecting nearby parts for a block.
    const samples = new Float64Array(this.parts.length)
    const grid = new Float32Array(nx * ny * nz)
    const at = (i: number, j: number, k: number) => i + nx * (j + ny * k)
    for (let K = 0; K < nz; K += block)
      for (let J = 0; J < ny; J += block)
        for (let I = 0; I < nx; I += block) {
          const x = lo.x + (I + block / 2) * cell,
            y = lo.y + (J + block / 2) * cell,
            z = lo.z + (K + block / 2) * cell
          const middle = this.distance(x, y, z, this.parts, samples)
          const empty = abs(middle) > 1.2 * reach
          const list = empty
            ? undefined
            : this.parts.filter(({ k, carve }, i) => samples[i] < (carve ? abs(middle) : max(middle, 0)) + 2 * reach + k)
          lists.push(list)
          near = list ?? this.parts
          for (let k = K; k < min(nz, K + block); k++)
            for (let j = J; j < min(ny, J + block); j++)
              for (let i = I; i < min(nx, I + block); i++)
                grid[at(i, j, k)] = empty ? middle : f(lo.x + i * cell, lo.y + j * cell, lo.z + k * cell)
        }
    const pos: number[] = [],
      normal: number[] = [],
      tint: number[] = [],
      uv: number[] = [],
      index: number[] = []
    // Each quad uses only this slice and the preceding one. Emit faces
    // before recycling the older slice, in the original z/y/x order.
    const id = new Int32Array(nx * ny * 2)
    const slot = (i: number, j: number, k: number) => at(i, j, k & 1)
    const quad = (a: number, b: number, c: number, d: number, flip: boolean) =>
      flip ? index.push(a, c, b, a, d, c) : index.push(a, b, c, a, c, d)
    const steps = edges.map(({ a, b }) => [at(a[0], a[1], a[2]), at(b[0], b[1], b[2])])
    const corners = Array.from({ length: 8 }, (_, c) => at(c & 1, (c >> 1) & 1, c >> 2))
    const p = [0, 0, 0]
    for (let k = 0; k < nz - 1; k++) {
      const offset = slot(0, 0, k)
      id.fill(-1, offset, offset + nx * ny)
      for (let j = 0; j < ny - 1; j++)
        for (let i = 0; i < nx - 1; i++) {
          // Hardly any cell holds a piece of the surface. Pass the others quickly.
          const here = at(i, j, k)
          let full = 0
          for (let c = 0; c < 8; c++) if (grid[here + corners[c]] < 0) full++
          if (full === 0 || full === 8) continue
          let hits = 0
          p[0] = p[1] = p[2] = 0
          for (let e = 0; e < 12; e++) {
            const da = grid[here + steps[e][0]],
              db = grid[here + steps[e][1]]
            if (da < 0 === db < 0) continue
            const { a, b } = edges[e]
            const t = da / (da - db)
            hits++
            for (let q = 0; q < 3; q++) p[q] += a[q] + (b[q] - a[q]) * t
          }
          const x = lo.x + (i + p[0] / hits) * cell,
            y = lo.y + (j + p[1] / hits) * cell,
            z = lo.z + (k + p[2] / hits) * cell
          id[slot(i, j, k)] = pos.length / 3
          near = listAt(i, j, k) ?? this.parts
          pos.push(x, y, z)
          const e = cell * 0.5
          const g = [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)]
          const l = hypot(g[0], g[1], g[2]) || 1
          normal.push(g[0] / l, g[1] / l, g[2] / l)
          // Hollows hold dust: compare with the field a little further out.
          const r = cell * 3.2
          const open = f(x + (g[0] / l) * r, y + (g[1] / l) * r, z + (g[2] / l) * r) / r
          const s = 0.52 + 0.5 * min(1, max(0, open))
          tint.push(s, s, s * 0.985)
          uv.push(x + z, y)
          // An edge can change sign only in a crossed cell. All adjacent
          // vertices needed by these three faces have already been visited.
          if (i === 0 || j === 0 || k === 0) continue
          const inside = grid[at(i, j, k)] < 0
          if (inside !== grid[at(i + 1, j, k)] < 0)
            quad(id[slot(i, j - 1, k - 1)], id[slot(i, j, k - 1)], id[slot(i, j, k)], id[slot(i, j - 1, k)], !inside)
          if (inside !== grid[at(i, j + 1, k)] < 0)
            quad(id[slot(i - 1, j, k - 1)], id[slot(i - 1, j, k)], id[slot(i, j, k)], id[slot(i, j, k - 1)], !inside)
          if (inside !== grid[at(i, j, k + 1)] < 0)
            quad(id[slot(i - 1, j - 1, k)], id[slot(i, j - 1, k)], id[slot(i, j, k)], id[slot(i - 1, j, k)], !inside)
        }
    }
    const g = new T.BufferGeometry()
    g.name = name
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(normal, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(tint, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.setIndex(index)
    return g
  }
}
