import { numbering } from '../numbering'

/** Plain arrays of one shape, so that a worker can receive them. */
export type Mesh = {
  position: Float32Array
  normal?: Float32Array
  color?: Float32Array
  uv?: Float32Array
  index?: Uint32Array
  radius: number
  low: [number, number, number]
}
export type Step = { index: Uint32Array; error: number }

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
function layers({ position: p, normal, color, uv }: Mesh, index: Uint32Array) {
  const n = p.length / 3
  const layer = new Uint32Array(n)
  if (!normal) return { layer, count: 1 }
  const round = new Uint8Array(n)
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
      if (Math.abs(normal[o] * x + normal[o + 1] * y + normal[o + 2] * z) < least) round[index[k]] = 1
    }
  }
  // Direction, colour and material first, then the distance of the plane.
  const kinds = numbering(256),
    known = numbering(1024)
  const step = (v: number) => Math.round((v + 1) * 50)
  const tone = (v: number) => Math.min(63, Math.round(v * 40))
  for (let i = 0; i < n; i++) {
    if (round[i]) continue
    const o = i * 3
    const x = normal[o],
      y = normal[o + 1],
      z = normal[o + 2]
    const facing = step(x) + 101 * (step(y) + 101 * step(z))
    const paint = color ? tone(color[o]) + 64 * (tone(color[o + 1]) + 64 * tone(color[o + 2])) : 0
    // Negative values mark materials and the coarse city. Tiled texture runs through 0 to 1.
    const mark = uv ? Math.min(1023, Math.max(0, Math.round(-uv[i * 2 + 1]))) : 0
    const kind = kinds.of(facing + 1048576 * (paint + 262144 * (mark % 32)))
    const plane = Math.round((p[o] * x + p[o + 1] * y + p[o + 2] * z) * 200)
    layer[i] = 1 + known.of((kind + 1) * 16777216 + 8388608 + plane)
  }
  return { layer, count: known.count + 1 }
}

/** Merge vertices that share a cell. The result reuses the original vertices. */
function cluster(m: Mesh, index: Uint32Array, cell: number, layer: Uint32Array, count: number) {
  const { position: p, normal } = m
  const [lx, ly, lz] = m.low
  const n = p.length / 3
  const slots = numbering(n)
  const target = new Uint32Array(n),
    best = new Uint32Array(n),
    gap = new Float64Array(n).fill(Infinity)
  for (let i = 0, o = 0; i < n; i++, o += 3) {
    const x = (p[o] - lx) / cell,
      y = (p[o + 1] - ly) / cell,
      z = (p[o + 2] - lz) / cell
    const X = Math.floor(x),
      Y = Math.floor(y),
      Z = Math.floor(z)
    // Keep the sides of an edge apart, or a flat door would take its light from the rim.
    let side = 0
    if (normal) {
      const a = Math.abs(normal[o]),
        b = Math.abs(normal[o + 1]),
        c = Math.abs(normal[o + 2])
      side =
        a >= b && a >= c ? (normal[o] > 0 ? 1 : 2) : b >= c ? (normal[o + 1] > 0 ? 3 : 4) : normal[o + 2] > 0 ? 5 : 6
    }
    const id = slots.of(side + 8 * (X + 1024 * (Y + 1024 * (Z + 1024 * layer[i]))))
    // The vertex closest to the middle represents its cell.
    const d = (x - X - 0.5) ** 2 + (y - Y - 0.5) ** 2 + (z - Z - 0.5) ** 2
    if (d < gap[id]) {
      gap[id] = d
      best[id] = i
    }
    target[i] = id
  }
  // Railings and mouldings narrower than a cell would vanish, although the many
  // of them darken a front even from afar. Such layers keep their triangles.
  const before = new Float64Array(count),
    after = new Float64Array(count)
  const flat = (i: number) => {
    const l = layer[index[i]]
    return l === layer[index[i + 1]] && l === layer[index[i + 2]] ? l : 0
  }
  for (let i = 0; i < index.length; i += 3) {
    const l = flat(i)
    if (!l) continue
    before[l] += spread(p, index[i], index[i + 1], index[i + 2])
    after[l] += spread(p, best[target[index[i]]], best[target[index[i + 1]]], best[target[index[i + 2]]])
  }
  const out = new Uint32Array(index.length)
  let size = 0
  for (let i = 0; i < index.length; i += 3) {
    const l = flat(i)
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
    out[size++] = a
    out[size++] = b
    out[size++] = c
  }
  return out.slice(0, size)
}

export function simplify(m: Mesh): Step[] {
  const p = m.position
  const index = m.index ?? Uint32Array.from({ length: p.length / 3 }, (_, i) => i)
  const area = (list: Uint32Array) => {
    let sum = 0
    for (let i = 0; i < list.length; i += 3) sum += spread(p, list[i], list[i + 1], list[i + 2])
    return sum
  }
  const { layer, count: planes } = layers(m, index)
  const steps: Step[] = []
  let count = index.length / 3,
    full = 0
  for (const error of [1 / 420, 1 / 170, 1 / 75, 1 / 32, 1 / 14, 1 / 6, 1 / 3]) {
    const list = cluster(m, index, error * m.radius, layer, planes)
    if (list.length / 3 > count * 0.62) continue
    full ||= area(index)
    // Thin blades and mouldings would collapse into lines. Stop before they do.
    if (area(list) < full * 0.55) break
    count = list.length / 3
    steps.push({ index: list, error })
  }
  return steps
}
