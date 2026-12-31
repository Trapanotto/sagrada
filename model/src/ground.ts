import type { Matrix4 } from 'three'
import { elevation } from './land'

export type Point = [number, number]
export type Bounds = [number, number, number, number]
export type Era = '2026' | 'complete'
export interface FrontLot {
  a: Point
  b: Point
  height: number
  floors: number
  bays: number
}
export interface Front {
  height: number
  style: number
  lots?: FrontLot[]
}
interface Tree {
  height: number
  radius: number
}
interface Vehicle {
  model: number
  proxy: boolean
}
export interface Obstacle {
  box: Bounds
  outline?: Point[]
  planes?: number[]
  facade?: Front
  tree?: Tree
  vehicle?: Vehicle
  era?: Era
}

// Each building prototype supplies convex footprints in the same local
// coordinates as its mesh. Bake the instance transform once, not per step.
export class Footprints {
  shapes: Point[][] = []
  private fronts = new Map<Point[], Front>()
  private trees = new Map<Point[], Tree>()
  private vehicles = new Map<Point[], Vehicle>()
  vehicle(shape: Point[], model: number) {
    this.shapes.push(shape)
    this.vehicles.set(shape, { model, proxy: true })
  }
  facade(shape: Point[], front: Front) {
    this.shapes.push(shape)
    this.fronts.set(shape, front)
  }
  tree(shape: Point[], height: number, radius: number) {
    this.shapes.push(shape)
    this.trees.set(shape, { height, radius })
  }

  place(ground: Ground, transform?: Matrix4) {
    const m = transform?.elements
    const at = ([x, z]: Point): Point =>
      m ? [m[0] * x + m[8] * z + m[12], m[2] * x + m[10] * z + m[14]] : [x, z]
    const scale = m ? m[5] : 1
    const base = m ? m[13] - elevation(m[12], m[14]) : 0
    const radius = m ? Math.hypot(m[0], m[2]) : 1
    for (const shape of this.shapes) {
      const front = this.fronts.get(shape),
        tree = this.trees.get(shape)
      const facade = front && {
        style: front.style,
        height: front.height * scale + base,
        lots: front.lots?.map(({ a, b, height, floors, bays }) => ({
          a: at(a),
          b: at(b),
          height: height * scale + base,
          floors,
          bays,
        })),
      }
      ground.polygon(
        m ? shape.map(at) : shape,
        facade,
        tree && { height: tree.height * scale + base, radius: tree.radius * radius },
        this.vehicles.get(shape),
      )
    }
  }
}

const cell = (x: number) => Math.floor(x / 32)
const key = (i: number, j: number) => i * 65536 + j

export class Ground {
  readonly buildings: Obstacle[] = []
  // The interior route raster only needs the local axis-aligned obstructions.
  readonly walls: Bounds[] = []
  era: Era = '2026'
  eraVersion = 0
  private buildingEra?: Era
  private wallEras: (Era | undefined)[] = []
  private cells = new Map<number, Obstacle[]>()

  inEra(tag: Era, fn: () => void) {
    const prev = this.buildingEra
    this.buildingEra = tag
    try {
      fn()
    } finally {
      this.buildingEra = prev
    }
  }
  setEra(next: Era) {
    if (this.era !== next) {
      this.era = next
      this.eraVersion++
    }
  }
  activeWalls(): Bounds[] {
    return this.walls.filter((_, i) => !this.wallEras[i] || this.wallEras[i] === this.era)
  }

  private insert(o: Obstacle) {
    const [l, r, t, b] = o.box
    if (!o.tree && (r - l) * (b - t) > 35) this.buildings.push(o)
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
    this.wallEras.push(this.buildingEra)
    this.insert({ box, era: this.buildingEra })
  }
  polygon(outline: Point[], facade?: Front, tree?: Tree, vehicle?: Vehicle) {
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
    const obstacle: Obstacle = {
      box: [l - 0.29, r + 0.29, t - 0.29, b + 0.29],
      outline,
      planes,
      facade,
      tree,
      vehicle,
      era: this.buildingEra,
    }
    this.insert(obstacle)
    return obstacle
  }
  clear(x: number, z: number, gap = 0, ignoreVehicles = false) {
    const list = this.cells.get(key(cell(x), cell(z)))
    if (!list) return true
    next: for (const { box, planes, vehicle, era } of list) {
      if (era && era !== this.era) continue
      if (ignoreVehicles && vehicle) continue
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
