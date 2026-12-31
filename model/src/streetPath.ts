import type { Ground, Point } from './ground'
import { onLand } from './land'

type Node = {
  p: Point
  travelled: number
  score: number
  prev?: Node
}

// Use a sparse search on the streets. Only the last stretch, which has
// narrow gates and spiral stairs, needs the high-resolution indoor grid.
export function streetPath(start: Point, ground: Ground, end?: Point): Point[] | null {
  const heap: Node[] = []
  const best = new Map<number, number>()
  const id = ([x, z]: Point) => x * 65536 + z
  const distance = ([x, z]: Point, [u, v]: Point) => Math.hypot(u - x, v - z)
  function offer(p: Point, travelled: number, prev?: Node) {
    const score = travelled + 1.6 * (end ? distance(p, end) : Math.hypot(p[0], p[1] + 45))
    best.set(id(p), travelled)
    let i = heap.length
    while (i && heap[(i - 1) >> 1].score > score) {
      heap[i] = heap[(i - 1) >> 1]
      i = (i - 1) >> 1
    }
    heap[i] = { p, score, travelled, prev }
  }
  function take() {
    const first = heap[0],
      last = heap.pop()!
    if (heap.length) {
      let i = 0
      while (2 * i + 1 < heap.length) {
        let j = 2 * i + 1
        if (j + 1 < heap.length && heap[j + 1].score < heap[j].score) j++
        if (heap[j].score >= last.score) break
        heap[i] = heap[j]
        i = j
      }
      heap[i] = last
    }
    return first
  }
  function clear(a: Point, b: Point) {
    // Pad by more than half a sample interval plus the split-axis step.
    // Walk away from a kerb in shorter steps if starting right against it.
    const atEdge = a === start && (!ground.clear(...a, 0.35) || !onLand(...a, 0.35))
    const gap = atEdge ? 0 : 0.35
    const n = Math.ceil(distance(a, b) / (atEdge ? 0.07 : 0.4))
    for (let i = n; i > 0; i--) {
      const x = a[0] + ((b[0] - a[0]) * i) / n,
        z = a[1] + ((b[1] - a[1]) * i) / n
      // Cross-town routes stay outside the church and its spiral stairs.
      if (Math.abs(x) < 32 && z > -95 && z < 5) return false
      if (!onLand(x, z, gap) || !ground.clear(x, z, gap)) return false
    }
    return true
  }
  if (end && clear(start, end)) return [end]
  const moves: Point[] = []
  const step = 3
  for (const x of [-step, 0, step]) for (const z of [-step, 0, step]) if (x || z) moves.push([x, z])
  // Multiple entry points avoid snapping through a wall onto the lattice.
  for (let i = -2; i <= 2; i++)
    for (let j = -2; j <= 2; j++) {
      const p: Point = [(Math.round(start[0] / step) + i) * step, (Math.round(start[1] / step) + j) * step]
      if (ground.clear(...p, 0.35) && clear(start, p)) offer(p, distance(start, p))
    }
  // Bound the work for isolated courtyards. A normal trip across the
  // entire model needs only a few thousand visited street intersections.
  while (heap.length && best.size < 150000) {
    const node = take()
    const [x, z] = node.p
    if (node.travelled !== best.get(id(node.p))) continue
    if (
      end ? distance(node.p, end) < 7 && clear(node.p, end) : Math.max(Math.abs(x), Math.abs(z + 45)) <= 132
    ) {
      const points = end ? [end] : []
      for (let v: Node | undefined = node; v; v = v.prev) points.push(v.p)
      const route: Point[] = []
      let from = start
      for (let i = points.length - 1; i >= 0; ) {
        // Pull taut with exponentially longer probes on straight avenues.
        let j = i
        for (let stride = 1; j > 0; stride *= 2) {
          const k = Math.max(0, j - stride)
          if (!clear(from, points[k])) break
          j = k
        }
        from = points[j]
        route.push(from)
        i = j - 1
      }
      return route
    }
    for (const [dx, dz] of moves) {
      const p: Point = [x + dx, z + dz]
      const cost = node.travelled + Math.hypot(dx, dz)
      if ((best.get(id(p)) ?? Infinity) > cost && clear(node.p, p)) offer(p, cost, node)
    }
  }
  return null
}
