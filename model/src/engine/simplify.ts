import type { BufferAttribute } from 'three'
import { numbering } from '../numbering'

type Indices = Uint16Array | Uint32Array

/** Plain arrays of one shape, so that a worker can receive them. */
export type Mesh = {
  position: Float32Array
  normal?: Float32Array
  color?: Float32Array
  marks?: Uint8Array
  index?: Indices
  radius: number
  low: [number, number, number]
}
export type Step = { index: Indices; error: number }

/** Only five bits of negative texture V distinguish materials in the layer key.
 * Ordinary tiled textures need no transfer buffer at all. */
export function materialMarks(uv: Pick<BufferAttribute, 'count' | 'getY'>) {
  let marks: Uint8Array | undefined
  for (let i = 0; i < uv.count; i++) {
    const v = Math.fround(uv.getY(i))
    if (v > -0.5) continue
    const mark = Math.min(1023, Math.round(-v)) % 32
    if (!mark) continue
    marks ??= new Uint8Array(uv.count)
    marks[i] = mark
  }
  return marks
}

function spread(p: Float32Array, a: number, b: number, c: number) {
  if (a === b || b === c || c === a) return 0
  a *= 3
  b *= 3
  c *= 3
  const x = p[a],
    y = p[a + 1],
    z = p[a + 2]
  const ux = p[b] - x,
    uy = p[b + 1] - y,
    uz = p[b + 2] - z
  const vx = p[c] - x,
    vy = p[c + 1] - y,
    vz = p[c + 2] - z
  const x1 = uy * vz - uz * vy,
    y1 = uz * vx - ux * vz,
    z1 = ux * vy - uy * vx
  return Math.sqrt(x1 * x1 + y1 * y1 + z1 * z1)
}

/**
 * Number the flat faces of a shape. Fronts are stacked from layers a few
 * centimetres apart, shell, plaster, frame, pane. Vertices may slide within their
 * layer, but never into another one, or the shell comes to lie before the plaster.
 * Vertices of rounded surfaces get 0.
 */
function layers({ position: p, normal, color, marks }: Mesh, index: Indices) {
  const n = p.length / 3
  // Layer IDs start at one and there can be at most one per vertex.
  const layer = n <= 65535 ? new Uint16Array(n) : new Uint32Array(n)
  // The round flag is only needed until this vertex is classified. Reuse
  // its byte for the dominant normal direction at every distance level.
  const side = new Uint8Array(n)
  if (!normal) return { layer, side, count: 1 }
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i] * 3,
      b = index[i + 1] * 3,
      c = index[i + 2] * 3
    const ux = p[b] - p[a],
      uy = p[b + 1] - p[a + 1],
      uz = p[b + 2] - p[a + 2]
    const vx = p[c] - p[a],
      vy = p[c + 1] - p[a + 1],
      vz = p[c + 2] - p[a + 2]
    const x = uy * vz - uz * vy,
      y = uz * vx - ux * vz,
      z = ux * vy - uy * vx
    const size = x * x + y * y + z * z
    if (size < 1e-14) continue
    const least = 0.9995 * Math.sqrt(size)
    for (let k = i; k < i + 3; k++) {
      const o = index[k] * 3
      if (Math.abs(normal[o] * x + normal[o + 1] * y + normal[o + 2] * z) < least) side[index[k]] = 1
    }
  }
  // Direction, colour and material first, then the distance of the plane.
  const kinds = numbering(256),
    known = numbering(1024)
  const step = (v: number) => Math.round((v + 1) * 50)
  const tone = (v: number) => Math.min(63, Math.round(v * 40))
  for (let i = 0; i < n; i++) {
    const round = side[i]
    const o = i * 3
    const x = normal[o],
      y = normal[o + 1],
      z = normal[o + 2]
    // Keep the sides of an edge apart, or a flat door takes its light from the rim.
    const a = Math.abs(x), b = Math.abs(y), c = Math.abs(z)
    side[i] = a >= b && a >= c ? (x > 0 ? 1 : 2)
      : b >= c ? (y > 0 ? 3 : 4) : z > 0 ? 5 : 6
    if (round) continue
    const facing = step(x) + 101 * (step(y) + 101 * step(z))
    const paint = color ? tone(color[o]) + 64 * (tone(color[o + 1]) + 64 * tone(color[o + 2])) : 0
    const mark = marks ? marks[i] : 0
    const kind = kinds.of(facing + 1048576 * (paint + 262144 * mark))
    const plane = Math.round((p[o] * x + p[o + 1] * y + p[o + 2] * z) * 200)
    layer[i] = 1 + known.of((kind + 1) * 16777216 + 8388608 + plane)
  }
  return { layer, side, count: known.count + 1 }
}

// Each accepted level must remove at least 38% of the previous triangles.
const indexLimit = (triangles: number) => 3 * Math.floor(triangles * 0.62)

/** Plane membership, original area and normal orientation are invariant
 * across all seven cell sizes. Scratch buffers live for just this mesh. */
function workspace(m: Mesh, index: Indices) {
  const p = m.position
  const { layer, side, count } = layers(m, index)
  const n = p.length / 3
  // Representatives can include vertices absent from the input index.
  // Size by vertex count, reserving 0xffff for WebGL primitive restart.
  const Index = n <= 65535 ? Uint16Array : Uint32Array
  const face = new Index(index.length / 3)
  const before = new Float64Array(count)
  if (count > 1) {
    for (let i = 0; i < index.length; i += 3) {
      const a = index[i], b = index[i + 1], c = index[i + 2]
      const l = layer[a]
      if (!l || l !== layer[b] || l !== layer[c]) continue
      face[i / 3] = l
      before[l] += spread(p, a, b, c)
    }
  }
  return {
    layer, side, face, before, after: new Float64Array(count), slots: numbering(n),
    target: new Index(n), best: new Index(n), gap: new Float64Array(n),
    out: new Index(indexLimit(index.length / 3)),
  }
}

/** Merge vertices that share a cell. The result reuses the original vertices. */
function cluster(m: Mesh, index: Indices, cell: number, limit: number, work: ReturnType<typeof workspace>) {
  const { layer, side, face, before, after, slots, target, best, gap, out } = work
  const p = m.position
  const [lx, ly, lz] = m.low
  const n = target.length
  slots.clear()
  // IDs are assigned in encounter order on every pass. The first vertex
  // of a cell initializes its distance, so no full gap reset is needed.
  let cells = 0
  for (let i = 0, o = 0; i < n; i++, o += 3) {
    const x = (p[o] - lx) / cell,
      y = (p[o + 1] - ly) / cell,
      z = (p[o + 2] - lz) / cell
    const X = Math.floor(x),
      Y = Math.floor(y),
      Z = Math.floor(z)
    const id = slots.of(side[i] + 8 * (X + 1024 * (Y + 1024 * (Z + 1024 * layer[i]))))
    // The vertex closest to the middle represents its cell.
    const d = (x - X - 0.5) ** 2 + (y - Y - 0.5) ** 2 + (z - Z - 0.5) ** 2
    if (id === cells || d < gap[id]) {
      if (id === cells) cells++
      gap[id] = d
      best[id] = i
    }
    target[i] = id
  }
  // Narrow railings and mouldings keep their triangles if too much
  // of their original area would disappear at this cell size.
  if (before.length > 1) {
    after.fill(0)
    for (let i = 0; i < index.length; i += 3) {
      const l = face[i / 3]
      if (l) after[l] += spread(p, best[target[index[i]]], best[target[index[i + 1]]], best[target[index[i + 2]]])
    }
  }
  let size = 0
  for (let i = 0; i < index.length; i += 3) {
    const l = face[i / 3]
    let a = index[i],
      b = index[i + 1],
      c = index[i + 2]
    if (!l || after[l] >= before[l] * 0.55) {
      a = target[a]
      b = target[b]
      c = target[c]
      if (a === b || b === c || c === a) continue
      a = best[a]
      b = best[b]
      c = best[c]
    }
    // More triangles cannot make this level small enough. The next pass
    // starts from the original mesh, so it needs none of this partial list.
    if (size === limit) return
    out[size++] = a
    out[size++] = b
    out[size++] = c
  }
  return out.subarray(0, size)
}

export function simplify(m: Mesh): Step[] {
  const p = m.position
  const vertices = p.length / 3
  const index = m.index ?? (vertices <= 65535 ? new Uint16Array(vertices) : new Uint32Array(vertices))
  if (!m.index) for (let i = 0; i < vertices; i++) index[i] = i
  const area = (list: Indices) => {
    let sum = 0
    for (let i = 0; i < list.length; i += 3) sum += spread(p, list[i], list[i + 1], list[i + 2])
    return sum
  }
  const work = workspace(m, index)
  const steps: Step[] = []
  let count = index.length / 3,
    full = 0
  for (const error of [1 / 420, 1 / 170, 1 / 75, 1 / 32, 1 / 14, 1 / 6, 1 / 3]) {
    const list = cluster(m, index, error * m.radius, indexLimit(count), work)
    if (!list) continue
    full ||= area(index)
    // Thin blades and mouldings would collapse into lines. Stop before they do.
    if (area(list) < full * 0.55) break
    count = list.length / 3
    // Only accepted levels need an independent, transferable buffer.
    steps.push({ index: list.slice(), error })
  }
  return steps
}
