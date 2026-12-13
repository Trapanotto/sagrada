import type { Matrix4 } from 'three'

export type Point = [number, number]
export type Bounds = [number, number, number, number]
interface Obstacle {
  box: Bounds
  outline?: Point[]
  planes?: number[]
}

// Each building prototype supplies convex footprints in the same local
// coordinates as its mesh. Bake the instance transform once, not per step.
export class Footprints {
  shapes: Point[][] = []

  place(ground: Ground, transform?: Matrix4) {
    const m = transform?.elements
    for (const shape of this.shapes) {
      ground.polygon(
        m ? shape.map(([x, z]) => [m[0] * x + m[8] * z + m[12], m[2] * x + m[10] * z + m[14]]) : shape,
      )
    }
  }
}

const cell = (x: number) => Math.floor(x / 32)
const key = (i: number, j: number) => i * 65536 + j

export class Ground {
  // The interior route raster only needs the local axis-aligned obstructions.
  readonly walls: Bounds[] = []
  private cells = new Map<number, Obstacle[]>()

  private insert(o: Obstacle) {
    const [l, r, t, b] = o.box
    for (let i = cell(l - 1); i <= cell(r + 1); i++)
      for (let j = cell(t - 1); j <= cell(b + 1); j++) {
        const k = key(i, j)
        const list = this.cells.get(k)
        if (list) list.push(o)
        else this.cells.set(k, [o])
      }
  }
  wall(box: Bounds) {
    this.walls.push(box)
    this.insert({ box })
  }
  polygon(outline: Point[]) {
    const xs = outline.map((p) => p[0]),
      zs = outline.map((p) => p[1])
    const l = Math.min(...xs),
      r = Math.max(...xs),
      t = Math.min(...zs),
      b = Math.max(...zs)
    const planes: number[] = []
    const cx = xs.reduce((a, v) => a + v) / xs.length
    const cz = zs.reduce((a, v) => a + v) / zs.length
    for (let i = 0; i < outline.length; i++) {
      const [x, z] = outline[i],
        [u, v] = outline[(i + 1) % outline.length]
      const nx = v - z,
        nz = x - u
      const length = Math.hypot(nx, nz)
      if (length < 0.00001) continue
      const sign = (cx - x) * nx + (cz - z) * nz > 0 ? -1 : 1
      const a = (sign * nx) / length,
        c = (sign * nz) / length
      planes.push(a, c, x * a + z * c + 0.29)
    }
    this.insert({ box: [l - 0.29, r + 0.29, t - 0.29, b + 0.29], outline, planes })
  }
  clear(x: number, z: number, gap = 0) {
    const list = this.cells.get(key(cell(x), cell(z)))
    if (!list) return true
    next: for (const { box, planes } of list) {
      if (x <= box[0] - gap || x >= box[1] + gap || z <= box[2] - gap || z >= box[3] + gap) continue
      if (planes)
        for (let i = 0; i < planes.length; i += 3)
          if (x * planes[i] + z * planes[i + 1] >= planes[i + 2] + gap) continue next
      return false
    }
    return true
  }
  nearby(x: number, z: number, range: number) {
    const items = new Set<Obstacle>()
    for (let i = cell(x - range); i <= cell(x + range); i++)
      for (let j = cell(z - range); j <= cell(z + range); j++)
        for (const o of this.cells.get(key(i, j)) ?? []) items.add(o)
    return items
  }
}
