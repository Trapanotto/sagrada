import * as T from 'three'

const { min, max, abs, sqrt } = Math
// Math.hypot guards against overflow and is many times slower.
const hypot = (a: number, b: number, c: number) => sqrt(a * a + b * b + c * c)
export type Field = (x: number, y: number, z: number) => number
type Part = { d: Field; k: number; carve: boolean }
/** Cells along the edge of a block that shares one list of nearby parts. */
const block = 6
type V = [number, number, number]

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
  distance(x: number, y: number, z: number, parts = this.parts) {
    let sum = 1e3
    for (const { d, k, carve } of parts) {
      const v = d(x, y, z)
      if (carve) {
        const h = max(k - Math.abs(sum + v), 0) / k
        sum = max(sum, -v) + (h * h * k) / 4
      } else {
        const h = max(k - Math.abs(sum - v), 0) / k
        sum = min(sum, v) - (h * h * k) / 4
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
    const grid = new Float32Array(nx * ny * nz)
    const at = (i: number, j: number, k: number) => i + nx * (j + ny * k)
    for (let K = 0; K < nz; K += block)
      for (let J = 0; J < ny; J += block)
        for (let I = 0; I < nx; I += block) {
          const x = lo.x + (I + block / 2) * cell,
            y = lo.y + (J + block / 2) * cell,
            z = lo.z + (K + block / 2) * cell
          const middle = this.distance(x, y, z)
          const empty = abs(middle) > 1.2 * reach
          const list = empty
            ? undefined
            : this.parts.filter(({ d, k, carve }) => d(x, y, z) < (carve ? abs(middle) : max(middle, 0)) + 2 * reach + k)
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
    const id = new Int32Array(grid.length).fill(-1)
    for (let k = 0; k < nz - 1; k++)
      for (let j = 0; j < ny - 1; j++)
        for (let i = 0; i < nx - 1; i++) {
          let hits = 0
          const p = [0, 0, 0]
          for (let e = 0; e < 12; e++) {
            const axis = e >> 2,
              u = e & 1,
              v = (e >> 1) & 1
            const a = axis === 0 ? [0, u, v] : axis === 1 ? [u, 0, v] : [u, v, 0]
            const b = a.slice()
            b[axis] = 1
            const da = grid[at(i + a[0], j + a[1], k + a[2])],
              db = grid[at(i + b[0], j + b[1], k + b[2])]
            if (da < 0 === db < 0) continue
            const t = da / (da - db)
            hits++
            for (let q = 0; q < 3; q++) p[q] += a[q] + (b[q] - a[q]) * t
          }
          if (!hits) continue
          const x = lo.x + (i + p[0] / hits) * cell,
            y = lo.y + (j + p[1] / hits) * cell,
            z = lo.z + (k + p[2] / hits) * cell
          id[at(i, j, k)] = pos.length / 3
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
        }
    const quad = (a: number, b: number, c: number, d: number, flip: boolean) =>
      flip ? index.push(a, c, b, a, d, c) : index.push(a, b, c, a, c, d)
    for (let k = 1; k < nz - 1; k++)
      for (let j = 1; j < ny - 1; j++)
        for (let i = 1; i < nx - 1; i++) {
          const inside = grid[at(i, j, k)] < 0
          if (inside !== grid[at(i + 1, j, k)] < 0)
            quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !inside)
          if (inside !== grid[at(i, j + 1, k)] < 0)
            quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !inside)
          if (inside !== grid[at(i, j, k + 1)] < 0)
            quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !inside)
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
