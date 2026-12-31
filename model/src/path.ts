import type { Bounds, Ground, Point } from './ground'
import { streetPath } from './streetPath'
import { upperStep } from './levels'

export type { Point } from './ground'

const GROUND_SCALE = 3
const GROUND_LEFT = -164
const GROUND_TOP = -209
const GROUND_W = 328 * GROUND_SCALE
const GROUND_H = 328 * GROUND_SCALE
const WALL_CELL = 16
const EXTRA_MAX = 0.136

type CachedNav = {
  wallCount: number
  eraVersion: number
  activeWalls: Bounds[]
  buckets: Map<number, number[]>
  baseBlocked: Uint8Array
  seenWall: Uint32Array
  wallStamp: number
  seen: Uint32Array
  gScore: Int32Array
  parent: Int32Array
  stamp: number
  heapIdx: Int32Array
  heapF: Int32Array
}

const navCache = new WeakMap<Ground, CachedNav>()

const wallKey = (cx: number, cz: number) => cx * 65536 + cz

function roomToBox(p: Point, [a, b, c, d]: Bounds) {
  return Math.max(a - p[0], p[0] - b, c - p[1], p[1] - d)
}

function getNav(ground: Ground): CachedNav {
  const existing = navCache.get(ground)
  if (existing && existing.wallCount === ground.walls.length && existing.eraVersion === ground.eraVersion)
    return existing
  const activeWalls = ground.activeWalls()
  const buckets = new Map<number, number[]>()
  const baseBlocked = new Uint8Array(GROUND_W * GROUND_H)
  for (let wi = 0; wi < activeWalls.length; wi++) {
    const [a, b, c, d] = activeWalls[wi]
    const cx0 = Math.floor((a - 0.2) / WALL_CELL),
      cx1 = Math.floor((b + 0.2) / WALL_CELL)
    const cz0 = Math.floor((c - 0.2) / WALL_CELL),
      cz1 = Math.floor((d + 0.2) / WALL_CELL)
    for (let cx = cx0; cx <= cx1; cx++)
      for (let cz = cz0; cz <= cz1; cz++) {
        const k = wallKey(cx, cz)
        const list = buckets.get(k)
        if (list) list.push(wi)
        else buckets.set(k, [wi])
      }
    const l = a - EXTRA_MAX,
      r = b + EXTRA_MAX,
      t = c - EXTRA_MAX,
      u = d + EXTRA_MAX
    const x0 = Math.max(0, Math.ceil((l - GROUND_LEFT) * GROUND_SCALE)),
      x1 = Math.min(GROUND_W, Math.floor((r - GROUND_LEFT) * GROUND_SCALE) + 1)
    if (x0 >= x1) continue
    const y0 = Math.max(0, Math.ceil((t - GROUND_TOP) * GROUND_SCALE)),
      y1 = Math.min(GROUND_H - 1, Math.floor((u - GROUND_TOP) * GROUND_SCALE))
    for (let row = y0; row <= y1; row++) baseBlocked.fill(1, row * GROUND_W + x0, row * GROUND_W + x1)
  }
  baseBlocked.fill(1, 0, GROUND_W)
  baseBlocked.fill(1, (GROUND_H - 1) * GROUND_W, GROUND_H * GROUND_W)
  for (let row = 0; row < GROUND_H; row++) {
    baseBlocked[row * GROUND_W] = 1
    baseBlocked[row * GROUND_W + GROUND_W - 1] = 1
  }
  // Rasterise the three ground-level stair apertures.
  const stairZones: Bounds[] = [
    [16, 22, -7, -1],
    [-30, -22, -68, -60],
    [22, 30, -68, -60],
  ]
  for (const [l, r, t, u] of stairZones) {
    const x0 = Math.max(0, Math.floor((l - GROUND_LEFT) * GROUND_SCALE)),
      x1 = Math.min(GROUND_W - 1, Math.ceil((r - GROUND_LEFT) * GROUND_SCALE))
    const y0 = Math.max(0, Math.floor((t - GROUND_TOP) * GROUND_SCALE)),
      y1 = Math.min(GROUND_H - 1, Math.ceil((u - GROUND_TOP) * GROUND_SCALE))
    for (let row = y0; row <= y1; row++)
      for (let col = x0; col <= x1; col++) {
        const x = GROUND_LEFT + col / GROUND_SCALE,
          z = GROUND_TOP + row / GROUND_SCALE
        if (
          ((Math.abs(x - 19) < 3 && Math.abs(z + 4) < 3) ||
            (Math.abs(Math.abs(x) - 26) < 4 && Math.abs(z + 64) < 4)) &&
          upperStep(x, z, 0) !== 0
        )
          baseBlocked[row * GROUND_W + col] = 1
      }
  }
  const cache: CachedNav = {
    wallCount: ground.walls.length,
    eraVersion: ground.eraVersion,
    activeWalls,
    buckets,
    baseBlocked,
    seenWall: new Uint32Array(activeWalls.length),
    wallStamp: 0,
    seen: new Uint32Array(GROUND_W * GROUND_H),
    gScore: new Int32Array(GROUND_W * GROUND_H),
    parent: new Int32Array(GROUND_W * GROUND_H),
    stamp: 0,
    heapIdx: new Int32Array(65536),
    heapF: new Int32Array(65536),
  }
  navCache.set(ground, cache)
  return cache
}

function hitsSlab(a: Point, b: Point, dx: number, dz: number, l: number, r: number, t: number, u: number) {
  if (
    Math.max(a[0], b[0]) <= l ||
    Math.min(a[0], b[0]) >= r ||
    Math.max(a[1], b[1]) <= t ||
    Math.min(a[1], b[1]) >= u
  )
    return false
  const x0 = dx ? (l - a[0]) / dx : -Infinity,
    x1 = dx ? (r - a[0]) / dx : Infinity
  const z0 = dz ? (t - a[1]) / dz : -Infinity,
    z1 = dz ? (u - a[1]) / dz : Infinity
  return Math.max(0, Math.min(x0, x1), Math.min(z0, z1)) < Math.min(1, Math.max(x0, x1), Math.max(z0, z1))
}

function overlapsStairZone(minX: number, maxX: number, minZ: number, maxZ: number) {
  return (
    (maxX > 16 && minX < 22 && maxZ > -7 && minZ < -1) ||
    (maxZ > -68 && minZ < -60 && ((maxX > -30 && minX < -22) || (maxX > 22 && minX < 30)))
  )
}

function runAStar(
  w: number,
  h: number,
  blocked: Uint8Array,
  origin: number,
  target: number,
  seen: Uint32Array,
  gScore: Int32Array,
  parent: Int32Array,
  stamp: number,
  heapIdx: Int32Array,
  heapF: Int32Array,
): { found: boolean; heapIdx: Int32Array; heapF: Int32Array } {
  const targetCol = target % w,
    targetRow = Math.floor(target / w)
  let size = 0
  const push = (idx: number, f: number) => {
    if (size >= heapIdx.length) {
      const nextIdx = new Int32Array(heapIdx.length * 2)
      const nextF = new Int32Array(heapF.length * 2)
      nextIdx.set(heapIdx)
      nextF.set(heapF)
      heapIdx = nextIdx
      heapF = nextF
    }
    let i = size++
    while (i > 0) {
      const p = (i - 1) >> 1
      if (heapF[p] <= f) break
      heapIdx[i] = heapIdx[p]
      heapF[i] = heapF[p]
      i = p
    }
    heapIdx[i] = idx
    heapF[i] = f
  }
  const pop = () => {
    const out = heapIdx[0]
    const lastIdx = heapIdx[--size],
      lastF = heapF[size]
    if (size > 0) {
      let i = 0
      const half = size >> 1
      while (i < half) {
        let child = (i << 1) + 1
        let cf = heapF[child]
        const right = child + 1
        if (right < size && heapF[right] < cf) {
          child = right
          cf = heapF[right]
        }
        if (lastF <= cf) break
        heapIdx[i] = heapIdx[child]
        heapF[i] = cf
        i = child
      }
      heapIdx[i] = lastIdx
      heapF[i] = lastF
    }
    return out
  }
  const heuristic = (idx: number) => {
    const dx = Math.abs((idx % w) - targetCol),
      dy = Math.abs(Math.floor(idx / w) - targetRow)
    return 10 * (dx + dy) - 6 * Math.min(dx, dy)
  }
  seen[origin] = stamp
  gScore[origin] = 0
  parent[origin] = -1
  push(origin, heuristic(origin))
  const dirs = [1, -1, w, -w, w + 1, w - 1, -w + 1, -w - 1]
  const costs = [10, 10, 10, 10, 14, 14, 14, 14]
  while (size > 0) {
    const k = pop()
    if (k === target) return { found: true, heapIdx, heapF }
    const g0 = gScore[k]
    for (let i = 0; i < 8; i++) {
      const d = dirs[i]
      const j = k + d
      if (blocked[j]) continue
      if (i >= 4) {
        const off = Math.sign(d) * w
        if (blocked[k + off] || blocked[j - off]) continue
      }
      const ng = g0 + costs[i]
      if (seen[j] === stamp && ng >= gScore[j]) continue
      seen[j] = stamp
      gScore[j] = ng
      parent[j] = k
      push(j, ng + heuristic(j))
    }
  }
  return { found: false, heapIdx, heapF }
}

// Optional walking directions. Ground level uses a cached raster and A* search
// over the active walls of the current architectural era.
export function footpath(start: Point, end: Point, ground: Ground, height = 0): Point[] | null {
  const outside = ([x, z]: Point) => Math.max(Math.abs(x), Math.abs(z + 45)) > 150
  if (!height && outside(start)) {
    if (outside(end)) return streetPath(start, ground, end)
    const outer = streetPath(start, ground)
    if (!outer) return null
    const inner = footpath(outer[outer.length - 1], end, ground)
    return inner && outer.concat(inner)
  }
  if (!height && outside(end)) {
    const inward = streetPath(end, ground)
    if (!inward) return null
    const transition = inward.pop()!
    const inner = footpath(start, transition, ground)
    return inner && inner.concat(inward.reverse(), [end])
  }
  const valid = (x: number, z: number) => upperStep(x, z, height) === height
  if (!height) {
    const cache = getNav(ground)
    const { activeWalls, buckets, seenWall } = cache
    // Reserve EXTRA_MAX around corners, except when starting or ending right against a wall.
    const tightExtras = new Map<number, number>()
    for (const p of [start, end]) {
      const cx0 = Math.floor((p[0] - 0.25) / WALL_CELL),
        cx1 = Math.floor((p[0] + 0.25) / WALL_CELL)
      const cz0 = Math.floor((p[1] - 0.25) / WALL_CELL),
        cz1 = Math.floor((p[1] + 0.25) / WALL_CELL)
      for (let cx = cx0; cx <= cx1; cx++)
        for (let cz = cz0; cz <= cz1; cz++) {
          const list = buckets.get(wallKey(cx, cz))
          if (!list) continue
          for (const wi of list) {
            if (tightExtras.has(wi)) continue
            const box = activeWalls[wi]
            const extra = Math.max(0, Math.min(EXTRA_MAX, roomToBox(start, box) - 0.002, roomToBox(end, box) - 0.002))
            if (extra < EXTRA_MAX) tightExtras.set(wi, extra)
          }
        }
    }
    const walk = (a: Point, b: Point) => {
      const dx = b[0] - a[0],
        dz = b[1] - a[1]
      const minX = Math.min(a[0], b[0]),
        maxX = Math.max(a[0], b[0])
      const minZ = Math.min(a[1], b[1]),
        maxZ = Math.max(a[1], b[1])
      const cx0 = Math.floor((minX - 0.15) / WALL_CELL),
        cx1 = Math.floor((maxX + 0.15) / WALL_CELL)
      const cz0 = Math.floor((minZ - 0.15) / WALL_CELL),
        cz1 = Math.floor((maxZ + 0.15) / WALL_CELL)
      const stamp = ++cache.wallStamp
      for (let cx = cx0; cx <= cx1; cx++)
        for (let cz = cz0; cz <= cz1; cz++) {
          const list = buckets.get(wallKey(cx, cz))
          if (!list) continue
          for (const wi of list) {
            if (seenWall[wi] === stamp) continue
            seenWall[wi] = stamp
            const box = activeWalls[wi]
            const extra = tightExtras.size ? (tightExtras.get(wi) ?? EXTRA_MAX) : EXTRA_MAX
            if (hitsSlab(a, b, dx, dz, box[0] - extra, box[1] + extra, box[2] - extra, box[3] + extra)) return false
          }
        }
      if (overlapsStairZone(minX, maxX, minZ, maxZ)) {
        const steps = Math.ceil(Math.hypot(dx, dz) / 0.083)
        for (let i = 0; i <= steps; i++) {
          const k = i / (steps || 1)
          if (!valid(a[0] + k * dx, a[1] + k * dz)) return false
        }
      }
      return true
    }
    if (walk(start, end)) return [end]
    const w = GROUND_W,
      h = GROUND_H,
      left = GROUND_LEFT,
      top = GROUND_TOP,
      scale = GROUND_SCALE
    let blocked = cache.baseBlocked
    if (tightExtras.size) {
      // Relax only the cells around walls near start/end.
      blocked = cache.baseBlocked.slice()
      for (const [wi, extra] of tightExtras) {
        const [a, b, c, d] = activeWalls[wi]
        const x0 = Math.max(1, Math.ceil((a - EXTRA_MAX - left) * scale)),
          x1 = Math.min(w - 1, Math.floor((b + EXTRA_MAX - left) * scale) + 1)
        const y0 = Math.max(1, Math.ceil((c - EXTRA_MAX - top) * scale)),
          y1 = Math.min(h - 2, Math.floor((d + EXTRA_MAX - top) * scale))
        for (let row = y0; row <= y1; row++) {
          const z = top + row / scale
          for (let col = x0; col < x1; col++) {
            const x = left + col / scale
            if (x >= a - extra && x <= b + extra && z >= c - extra && z <= d + extra) continue
            // Clear only if no other active wall or stair cutout blocks this cell.
            let hit = false
            const list = buckets.get(wallKey(Math.floor(x / WALL_CELL), Math.floor(z / WALL_CELL)))
            if (list)
              for (const other of list) {
                if (other === wi) continue
                const ob = activeWalls[other]
                const oe = tightExtras.get(other) ?? EXTRA_MAX
                if (x >= ob[0] - oe && x <= ob[1] + oe && z >= ob[2] - oe && z <= ob[3] + oe) {
                  hit = true
                  break
                }
              }
            if (
              !hit &&
              ((Math.abs(x - 19) < 3 && Math.abs(z + 4) < 3) ||
                (Math.abs(Math.abs(x) - 26) < 4 && Math.abs(z + 64) < 4))
            )
              hit = !valid(x, z)
            if (!hit) blocked[row * w + col] = 0
          }
        }
      }
    }
    const at = (x: number, z: number) => Math.round((z - top) * scale) * w + Math.round((x - left) * scale)
    const position = (i: number): Point => [left + (i % w) / scale, top + Math.floor(i / w) / scale]
    const nearest = (p: Point) => {
      const centre = at(...p)
      let best = -1,
        d = Infinity
      for (let i = -3; i <= 3; i++)
        for (let j = -3; j <= 3; j++) {
          const k = centre + i * w + j
          if (k < 0 || k >= blocked.length || blocked[k] !== 0) continue
          const q = position(k)
          const dist = Math.hypot(p[0] - q[0], p[1] - q[1])
          if (dist < d && walk(p, q)) {
            best = k
            d = dist
          }
        }
      return best
    }
    const origin = nearest(start),
      target = nearest(end)
    if (origin < 0 || target < 0) return null
    const stamp = ++cache.stamp
    const search = runAStar(
      w,
      h,
      blocked,
      origin,
      target,
      cache.seen,
      cache.gScore,
      cache.parent,
      stamp,
      cache.heapIdx,
      cache.heapF,
    )
    cache.heapIdx = search.heapIdx
    cache.heapF = search.heapF
    if (!search.found) return null
    const path: Point[] = [end]
    for (let i = target; i !== -1; i = cache.parent[i]) path.push(position(i))
    const result: Point[] = []
    let from = start
    for (let i = path.length - 1; i >= 0; ) {
      let j = i
      while (j >= 1 && walk(from, path[j - 1])) j--
      if (!walk(from, path[j])) return null
      from = path[j]
      result.push(from)
      i = j - 1
    }
    return result
  }

  // Elevated levels (gallery, bell bridge): small local grid with A*.
  const walk = (a: Point, b: Point) => {
    const dx = b[0] - a[0],
      dz = b[1] - a[1]
    const steps = Math.ceil(Math.hypot(dx, dz) / 0.083)
    for (let i = 0; i <= steps; i++) {
      const k = i / (steps || 1)
      if (!valid(a[0] + k * dx, a[1] + k * dz)) return false
    }
    return true
  }
  if (walk(start, end)) return [end]
  const scale = 10
  const left = Math.floor(Math.min(start[0], end[0])) - 7
  const top = Math.floor(Math.min(start[1], end[1])) - 8
  const w = Math.ceil((Math.max(start[0], end[0]) - left + 7) * scale)
  const h = Math.ceil((Math.max(start[1], end[1]) - top + 8) * scale)
  const at = (x: number, z: number) => Math.round((z - top) * scale) * w + Math.round((x - left) * scale)
  const position = (i: number): Point => [left + (i % w) / scale, top + Math.floor(i / w) / scale]
  const blocked = new Uint8Array(w * h)
  for (let row = 0; row < h; row++)
    for (let col = 0; col < w; col++) {
      const x = left + col / scale,
        z = top + row / scale
      if (!row || !col || row === h - 1 || col === w - 1 || !valid(x, z)) blocked[row * w + col] = 1
    }
  const nearest = (p: Point) => {
    const centre = at(...p)
    let best = -1,
      d = Infinity
    for (let i = -3; i <= 3; i++)
      for (let j = -3; j <= 3; j++) {
        const k = centre + i * w + j
        if (k < 0 || k >= blocked.length || blocked[k] !== 0) continue
        const q = position(k)
        const dist = Math.hypot(p[0] - q[0], p[1] - q[1])
        if (dist < d && walk(p, q)) {
          best = k
          d = dist
        }
      }
    return best
  }
  const origin = nearest(start),
    target = nearest(end)
  if (origin < 0 || target < 0) return null
  const seen = new Uint32Array(w * h),
    gScore = new Int32Array(w * h),
    parent = new Int32Array(w * h)
  const { found } = runAStar(
    w,
    h,
    blocked,
    origin,
    target,
    seen,
    gScore,
    parent,
    1,
    new Int32Array(Math.min(w * h, 16384)),
    new Int32Array(Math.min(w * h, 16384)),
  )
  if (!found) return null
  const path: Point[] = [end]
  for (let i = target; i !== -1; i = parent[i]) path.push(position(i))
  const result: Point[] = []
  let from = start
  for (let i = path.length - 1; i >= 0; ) {
    let j = i
    while (j >= 1 && walk(from, path[j - 1])) j--
    if (!walk(from, path[j])) return null
    from = path[j]
    result.push(from)
    i = j - 1
  }
  return result
}
