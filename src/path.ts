import type { Ground, Point } from './ground'
import { streetPath } from './streetPath'
import { upperStep } from './levels'

export type { Point } from './ground'

// A temporary navigation grid only for the optional walking directions.
// Obstacles are rasterised once per search. The continuous line checks use
// the same wall and stair limits as the manual walker, including landings.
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
  let bounds = ground.walls
  // Reserve more than one (x,z)-split manual step around corners, except
  // when leaving a wall the visitor already stands against.
  if (!height)
    bounds = bounds.map(([a, b, c, d]) => {
      const room = (p: Point) => Math.max(a - p[0], p[0] - b, c - p[1], p[1] - d)
      const extra = Math.max(0, Math.min(0.136, room(start) - 0.002, room(end) - 0.002))
      return [a - extra, b + extra, c - extra, d + extra]
    })
  const valid = (x: number, z: number) => upperStep(x, z, height) === height
  const walk = (a: Point, b: Point) => {
    const dx = b[0] - a[0],
      dz = b[1] - a[1]
    if (!height)
      for (const [l, r, t, u] of bounds) {
        if (
          Math.max(a[0], b[0]) <= l ||
          Math.min(a[0], b[0]) >= r ||
          Math.max(a[1], b[1]) <= t ||
          Math.min(a[1], b[1]) >= u
        )
          continue
        const x0 = dx ? (l - a[0]) / dx : -Infinity,
          x1 = dx ? (r - a[0]) / dx : Infinity
        const z0 = dz ? (t - a[1]) / dz : -Infinity,
          z1 = dz ? (u - a[1]) / dz : Infinity
        if (Math.max(0, Math.min(x0, x1), Math.min(z0, z1)) < Math.min(1, Math.max(x0, x1), Math.max(z0, z1)))
          return false
      }
    const steps = Math.ceil(Math.hypot(dx, dz) / 0.083)
    for (let i = 0; i <= steps; i++) {
      const k = i / (steps || 1)
      if (!valid(a[0] + k * dx, a[1] + k * dz)) return false
    }
    return true
  }
  if (walk(start, end)) return [end]
  const scale = height ? 10 : 3
  // Stay within the eight central blocks (all axis-aligned solids).
  const left = height ? Math.floor(Math.min(start[0], end[0])) - 7 : -164
  const top = height ? Math.floor(Math.min(start[1], end[1])) - 8 : -209
  const w = height ? Math.ceil((Math.max(start[0], end[0]) - left + 7) * scale) : 328 * scale
  const h = height ? Math.ceil((Math.max(start[1], end[1]) - top + 8) * scale) : 328 * scale
  const at = (x: number, z: number) => Math.round((z - top) * scale) * w + Math.round((x - left) * scale)
  const position = (i: number): Point => [left + (i % w) / scale, top + Math.floor(i / w) / scale]
  const blocked = new Uint8Array(w * h)
  if (!height)
    for (const [l, r, t, u] of bounds) {
      const a = Math.max(0, Math.ceil((l - left) * scale)),
        b = Math.min(w, Math.floor((r - left) * scale) + 1)
      if (a >= b) continue
      for (
        let j = Math.max(0, Math.ceil((t - top) * scale));
        j <= Math.min(h - 1, Math.floor((u - top) * scale));
        j++
      )
        blocked.fill(1, j * w + a, j * w + b)
    }
  for (let row = 0; row < h; row++)
    for (let col = 0; col < w; col++) {
      const x = left + col / scale,
        z = top + row / scale
      if (
        !row ||
        !col ||
        row === h - 1 ||
        col === w - 1 ||
        ((height ||
          (Math.abs(x - 19) < 3 && Math.abs(z + 4) < 3) ||
          (Math.abs(Math.abs(x) - 26) < 4 && Math.abs(z + 64) < 4)) &&
          !valid(x, z))
      )
        blocked[row * w + col] = 1
    }
  function nearest(p: Point) {
    const centre = at(...p)
    let best = -1,
      d = Infinity
    for (let i = -3; i <= 3; i++)
      for (let j = -3; j <= 3; j++) {
        const k = centre + i * w + j
        if (blocked[k] !== 0) continue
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
  // Breadth-first over eight neighbours. Never cut a diagonal through a jamb.
  const queue = new Int32Array(w * h),
    parent = new Int32Array(w * h)
  let head = 0,
    tail = 1
  queue[0] = origin
  parent[origin] = -1
  const dirs = [1, -1, w, -w, w + 1, w - 1, -w + 1, -w - 1]
  while (head < tail && !parent[target]) {
    const k = queue[head++]
    for (const d of dirs) {
      const j = k + d
      if (blocked[j] || parent[j]) continue
      if (Math.abs(d) > 1 && Math.abs(d) !== w) {
        const off = Math.sign(d) * w
        if (blocked[k + off] || blocked[j - off]) continue
      }
      queue[tail++] = j
      parent[j] = k
    }
  }
  if (!parent[target]) return null
  const path: Point[] = [end]
  for (let i = target; i !== -1; i = parent[i]) path.push(position(i))
  const result: Point[] = []
  let from = start
  // Pull the string tight while preserving continuous collision checks.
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
