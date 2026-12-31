import * as T from 'three'
import { seed, vec, type XYZ } from './fabric'
import { Masonry } from './masonry'
import { clumps, depth, field, gables, niches, noise, outline, stands, type Niche } from './crust'

const { sin, cos, min, max, abs, pow, floor, hypot, PI } = Math
const { smoothstep, clamp } = T.MathUtils

export function skin() {
  const cell = 0.08
  const x0 = -17,
    columns = Math.round(34 / cell),
    rows = Math.round(47.6 / cell)
  const stride = columns + 1
  const count = stride * (rows + 1)
  const px = new Float32Array(count),
    py = new Float32Array(count),
    pz = new Float32Array(count),
    f = new Float32Array(count)
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= columns; i++) {
      const k = j * stride + i
      px[k] = x0 + i * cell
      py[k] = j * cell
      f[k] = field(px[k], py[k])
    }
  // Move the vertices next to an edge onto it, so the outline is not stepped.
  for (let k = 0; k < count; k++) {
    if (abs(f[k]) > cell * 1.1) continue
    const x = px[k],
      y = py[k],
      d = 0.02
    const gx = (field(x + d, y) - field(x - d, y)) / (2 * d),
      gy = (field(x, y + d) - field(x, y - d)) / (2 * d)
    const g = gx * gx + gy * gy
    if (g < 0.01) continue
    if (f[k] < 0 || f[k] < cell * 0.45) {
      const step = clamp(f[k] / g, -cell * 0.9, cell * 0.9)
      px[k] -= gx * step
      py[k] = max(0, py[k] - gy * step)
      f[k] = 0.0001
    }
  }
  for (let k = 0; k < count; k++) pz[k] = f[k] > 0 ? depth(px[k], py[k]) : 0
  // Accessibility: how far a point lies below its surroundings.
  // The horizontal pass consumes the whole source before the vertical
  // pass writes it back. Share one temporary plane across all six blurs.
  const scratch = new Float32Array(count)
  const blur = (source: Float32Array, r: number, target: Float32Array) => {
    for (const [from, to, step, n, m, jump] of [
      [source, scratch, 1, rows + 1, stride, stride],
      [scratch, target, stride, stride, rows + 1, 1],
    ] as [Float32Array, Float32Array, number, number, number, number][])
      for (let line = 0; line < n; line++) {
        let sum = 0,
          weight = 0
        const at = (i: number) => line * jump + i * step
        for (let i = -r; i < m; i++) {
          if (i + r < m && f[at(i + r)] > 0) {
            sum += from[at(i + r)]
            weight++
          }
          if (i - r - 1 >= 0 && f[at(i - r - 1)] > 0) {
            sum -= from[at(i - r - 1)]
            weight--
          }
          if (i >= 0) to[at(i)] = weight > 0 ? sum / weight : 0
        }
      }
  }
  const filtered = (first: number, second: number) => {
    const result = new Float32Array(count)
    blur(pz, first, result)
    blur(result, second, result)
    return result
  }
  const fine = filtered(1, 1),
    mid = filtered(4, 3),
    broad = filtered(12, 9)
  // Slopes come from the relief itself, so the triangles leave no pattern.
  const slope = (k: number, step: number, at: Float32Array) => {
    const a = f[k - step] > 0 ? k - step : k,
      b = f[k + step] > 0 ? k + step : k
    const run = at[b] - at[a]
    if (run <= 0.01) return 0
    // On the steep flanks single points stand out as streaks, so take the smoothed relief.
    const soft = (fine[b] - fine[a]) / run,
      w = smoothstep(abs(soft), 0.5, 1.6)
    return ((pz[b] - pz[a]) / run) * (1 - w) + soft * w
  }
  const active = (i: number, j: number) => {
    if (i < 0 || j < 0 || i >= columns || j >= rows) return false
    const k = j * stride + i
    return f[k] > 0 && f[k + 1] > 0 && f[k + stride] > 0 && f[k + stride + 1] > 0
  }
  function trace(face: (k: number, odd: number) => void, edge: (a: number, b: number) => void) {
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < columns; i++) {
        if (!active(i, j)) continue
        const k = j * stride + i
        face(k, (i + j) % 2)
        if (!active(i - 1, j)) edge(k + stride, k)
        if (!active(i + 1, j)) edge(k + 1, k + stride + 1)
        if (!active(i, j + 1)) edge(k + stride + 1, k + stride)
        if (j && !active(i, j - 1)) edge(k, k + 1)
      }
  }
  // Count shared surface vertices and the four extra vertices per exposed
  // edge before writing directly to the final geometry buffers.
  const id = new Int32Array(scratch.buffer).fill(0)
  let faces = 0, sides = 0
  trace(k => {
    id[k] = id[k + 1] = id[k + stride] = id[k + stride + 1] = 1
    faces++
  }, () => sides++)
  const vertices = id.reduce((total, used) => total + used, 4 * sides)
  id.fill(-1)
  const xyz = new T.BufferAttribute(new Float32Array(vertices * 3), 3)
  const normal = new T.BufferAttribute(new Float32Array(vertices * 3), 3)
  const rgb = new T.BufferAttribute(new Float32Array(vertices * 3), 3)
  const uv = new T.BufferAttribute(new Float32Array(vertices * 2), 2)
  const index = new T.BufferAttribute(new Uint32Array((faces + sides) * 6), 1)
  let point = 0, cursor = 0
  const triangle = (a: number, b: number, c: number) => {
    index.array[cursor++] = a
    index.array[cursor++] = b
    index.array[cursor++] = c
  }
  const tone = (k: number) => {
    const small = clamp(0.5 + (fine[k] - mid[k]) * 3.1, 0, 1),
      large = clamp(0.62 + (fine[k] - broad[k]) * 0.95, 0, 1)
    const soot = 0.8 + 0.34 * noise(px[k] * 0.4, py[k] * 0.16)
    return (0.2 + 0.4 * small + 0.46 * large) * soot
  }
  const vertex = (k: number) => {
    if (id[k] < 0) {
      const n = point++
      id[k] = n
      xyz.setXYZ(n, px[k], py[k], pz[k])
      uv.setXY(n, px[k], py[k])
      const u = slope(k, 1, px),
        v = slope(k, stride, py),
        l = hypot(u, v, 1)
      normal.setXYZ(n, -u / l, -v / l, 1 / l)
      const t = tone(k)
      const warm = noise(px[k] * 0.55 + 40, py[k] * 0.4)
      rgb.setXYZ(n, t * 1.03, t * (0.93 + 0.05 * warm), t * (0.8 + 0.13 * warm))
    }
    return id[k]
  }
  // The skin has a returned edge that runs back into the wall.
  const edge = (a: number, b: number) => {
    const o = point
    const dx = px[b] - px[a],
      dy = py[b] - py[a],
      l = hypot(dx, dy) || 1
    for (const k of [a, b])
      for (const z of [pz[k], -0.2]) {
        const n = point++
        xyz.setXYZ(n, px[k], py[k], z)
        uv.setXY(n, px[k] + z, py[k])
        normal.setXYZ(n, dy / l, -dx / l, 0)
        const t = tone(k) * (z > 0 ? 0.9 : 0.42)
        rgb.setXYZ(n, t, t * 0.94, t * 0.83)
      }
    triangle(o, o + 2, o + 1)
    triangle(o + 1, o + 2, o + 3)
  }
  trace((k, odd) => {
    const a = vertex(k),
      b = vertex(k + 1),
      c = vertex(k + stride + 1),
      d = vertex(k + stride)
    if (odd) {
      triangle(a, b, c)
      triangle(a, c, d)
    } else {
      triangle(a, b, d)
      triangle(b, c, d)
    }
  }, edge)
  const g = new T.BufferGeometry()
  g.name = 'Geburtsfassade / Steinhaut'
  g.setAttribute('position', xyz)
  g.setAttribute('color', rgb)
  g.setAttribute('uv', uv)
  g.setAttribute('normal', normal)
  g.setIndex(index)
  return g
}

/** Leaded lights with stone tracery, set in the window recesses. */
export function windows() {
  const stone = new Masonry(),
    glass = new Masonry()
  const side = vec(0, 0, 1)
  const at = (n: Niche, a: number, r: number, z: number): XYZ => {
    const p = n.power ?? 2
    const c = cos(a),
      s = sin(a)
    const k = r / pow(pow(abs(c), p) + pow(abs(s), p), 1 / p)
    return [n.x + n.rx * c * k, n.y + n.ry * s * k, z]
  }
  for (const n of niches.slice(-3)) {
    const sides = 28,
      z = n.back + 0.2
    for (let i = 0; i < sides; i++) {
      const a = (2 * PI * i) / sides,
        b = (2 * PI * (i + 1)) / sides
      const o = glass.vertex([n.x, n.y, z], 0, 0)
      glass.vertex(at(n, a, 0.94, z), 0, 0)
      glass.vertex(at(n, b, 0.94, z), 0, 0)
      glass.triangle(o, o + 1, o + 2)
      stone.bar(at(n, a, 0.93, z + 0.1), at(n, b, 0.93, z + 0.1), 0.17, 0.3, side, 1.05)
    }
    if (n.ry > 2) {
      stone.bar([n.x, n.y - n.ry * 0.93, z + 0.06], [n.x, n.y + n.ry * 0.35, z + 0.06], 0.11, 0.2, side)
      for (let k = 0; k < 4; k++) {
        const y = n.y - n.ry * (0.8 - 0.39 * k)
        for (const s of [-1, 1])
          for (let i = 0; i < 9; i++) {
            const c = (i / 9) * 2 * PI,
              d = ((i + 1) / 9) * 2 * PI
            const r = 0.09 * n.ry + 0.02
            stone.bar(
              [n.x + s * 0.43 + r * cos(c), y + r * 1.5 * sin(c), z + 0.05],
              [n.x + s * 0.43 + r * cos(d), y + r * 1.5 * sin(d), z + 0.05],
              0.065,
              0.13,
              side,
            )
          }
      }
    }
    const petals = n.ry > 2 ? 6 : 8,
      cy = n.ry > 2 ? n.y + n.ry * 0.58 : n.y,
      R = n.rx * 0.52
    for (let k = 0; k < petals; k++)
      for (let i = 0; i < 8; i++) {
        const q = (2 * PI * k) / petals
        const on = (t: number): XYZ => [
          n.x + R * cos(q) + 0.24 * cos(t),
          cy + R * sin(q) + 0.24 * sin(t),
          z + 0.05,
        ]
        stone.bar(on((2 * PI * i) / 8), on((2 * PI * (i + 1)) / 8), 0.055, 0.12, side)
      }
  }
  return { stone: stone.geometry('Geburtsfassade / Maßwerk', 40), glass: glass.geometry('Geburtsfassade / Glas', 20) }
}

/** The gables stand far out from the wall. Rough rock closes them on both sides. */
function flanks(c: Masonry) {
  for (const g of gables)
    for (const s of [-1, 1]) {
      const from = g.x && s === Math.sign(g.x) ? 0 : 15
      const rows = Math.round((g.top - 1 - from) / 0.24),
        columns = 14
      const at = (i: number, j: number): XYZ => {
        const y = from + ((g.top - 1 - from) * j) / rows
        const front = g.low + (g.high - g.low) * (y / g.top) - 0.25
        const t = i / columns,
          z = 0.3 + (front - 0.3) * t
        const run = 1 - abs(2 * noise(z * 2.3 + 2 * noise(z, y * 0.6), y * 0.62 + s) - 1)
        const bump = 0.75 * clumps(z * 0.8 + g.x, y * 0.62 + 7 * s) + 0.32 * clumps(z * 2.1 + 4, y * 1.7) + 0.26 * run * run + 0.12 * noise(z * 5, y * 4)
        return [g.x + s * (outline(g, y) - 0.5 + bump * (1 - 0.75 * t ** 4)), y, z]
      }
      const grid = Array.from({ length: rows + 1 }, (_, j) => Array.from({ length: columns + 1 }, (_, i) => at(i, j)))
      const first = c.xyz.length / 3
      grid.forEach((row, j) => row.forEach((p, i) => {
        const near = (grid[j][Math.max(0, i - 1)][0] + grid[j][Math.min(columns, i + 1)][0] + grid[Math.max(0, j - 1)][i][0] + grid[Math.min(rows, j + 1)][i][0]) / 4
        c.vertex(p, p[2], p[1], clamp(0.84 + 2.2 * s * (p[0] - near), 0.5, 1.1))
      }))
      for (let j = 0; j < rows; j++)
        for (let i = 0; i < columns; i++) {
          const k = first + j * (columns + 1) + i
          c.triangle(k, k + 1, k + columns + 2)
          c.triangle(k, k + columns + 2, k + columns + 1)
        }
    }
}

/** Plants and birds cover what would otherwise be bare stone between the porches. */
function foliage(c: Masonry, rand: () => number) {
  const free = (x: number, y: number) =>
    field(x, y) > 0.5 &&
    niches.every((n) => ((x - n.x) / (n.rx + 0.7)) ** 2 + ((y - n.y) / (n.ry + 0.8)) ** 2 > 1) &&
    stands.every((s) => abs(x - s.x) > 0.8 || y < s.y - 0.5 || y > s.y + 2.4)
  const normal = (x: number, y: number) => {
    const e = 0.35
    return vec((depth(x - e, y) - depth(x + e, y)) / (2 * e), (depth(x, y - e) - depth(x, y + e)) / (2 * e), 1).normalize()
  }
  const place = new T.Vector3()
  const leaf = (p: T.Vector3, n: T.Vector3, dir: T.Vector3, length: number, width: number, shade: number, lobes = true) => {
    const side = n.clone().cross(dir).normalize()
    const at = (u: number, v: number, lift: number) =>
      place.copy(p).addScaledVector(dir, u * length).addScaledVector(side, v * width).addScaledVector(n, lift * length).toArray() as XYZ
    // A carved leaf is thick: it rises from the ground, bulges on both sides
    // of a sunken midrib, curls over at the tip and turns down at its lobed rim.
    const rows = lobes ? 6 : 4
    const first = c.xyz.length / 3
    for (let j = 0; j <= rows; j++) {
      const u = j / rows
      const half = lobes ? sin(PI * (0.06 + 0.9 * u) ** 0.8) * (1 + 0.24 * cos(u * PI * 5)) : sin(PI * (0.08 + 0.88 * u) ** 0.85)
      const arc = 0.34 * sin(PI * 0.8 * u) - 0.05 * u
      for (let i = 0; i < 7; i++) {
        const v = [-1.02, -0.92, -0.5, 0, 0.5, 0.92, 1.02][i]
        const lift = arc + [-0.13, 0.0, 0.055, 0.0, 0.055, 0.0, -0.13][i]
        const q = at(u * (1 - 0.05 * abs(v)), v * half, lift)
        c.vertex(q, q[0], q[1], shade * [0.5, 0.86, 1.04, 0.7, 1.04, 0.86, 0.5][i])
      }
    }
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < 6; i++) {
        const k = first + j * 7 + i
        c.triangle(k, k + 1, k + 8)
        c.triangle(k, k + 8, k + 7)
      }
  }
  for (let i = 0; i < 3000; i++) {
    const x = (rand() - 0.5) * 31,
      y = 3.5 + 42 * rand() ** 1.25
    // Growth gathers in garlands and leaves the stone to breathe in between.
    if (noise(x * 0.55 + 40, y * 0.38) < 0.47 || !free(x, y)) continue
    const n = normal(x, y)
    const p = vec(x, y, depth(x, y) - 0.04)
    const up = vec(0, 1, 0).addScaledVector(n, -n.y).normalize(),
      across = up.clone().cross(n)
    if (i % 9 === 0) {
      // A bird taking off: body, two raised wings and a fan of a tail.
      const a = (rand() - 0.5) * 1.6,
        size = 0.42 + 0.22 * rand()
      const dir = up.clone().multiplyScalar(cos(a)).addScaledVector(across, sin(a)).addScaledVector(n, 0.45).normalize()
      const flat = n.clone().addScaledVector(dir, -n.dot(dir)).normalize()
      const wing = flat.clone().cross(dir)
      p.addScaledVector(n, 0.16)
      leaf(p.clone().addScaledVector(dir, -0.5 * size), flat, dir, size * 1.25, size * 0.24, 1.12, false)
      for (const s of [-1, 1]) leaf(p, flat, wing.clone().multiplyScalar(s).addScaledVector(dir, 0.35).addScaledVector(flat, 0.4).normalize(), size, size * 0.26, 1.04, false)
      leaf(p.clone().addScaledVector(dir, -0.3 * size), flat, dir.clone().negate(), size * 0.75, size * 0.22, 0.95, false)
      continue
    }
    const count = 5 + floor(4 * rand()),
      size = 0.24 + 0.24 * rand() ** 2,
      turn = rand() * 6
    for (let k = 0; k < count; k++) {
      const a = turn + (k * 2 * PI) / count
      const dir = up.clone().multiplyScalar(cos(a)).addScaledVector(across, sin(a)).addScaledVector(n, 0.35 + 0.3 * rand()).normalize()
      leaf(p, n, dir, size * (0.8 + 0.4 * rand()), size * 0.36, 0.82 + 0.26 * rand())
    }
  }
}

/** Comet above the porch, crockets on the gables and the cross-topped finials. */
export function ornament() {
  const c = new Masonry()
  const rand = seed(1892)
  const knob = (p: XYZ, r: number, stretch = 1, shade = 1) => {
    const n = 14,
      m = 9
    const at = (i: number, j: number): XYZ => {
      const a = (i * 2 * PI) / n,
        b = PI * (j / m - 0.5)
      const k = r * (1 + 0.13 * cos(3 * a + (j * 5) / m))
      return [p[0] + k * sin(a) * cos(b), p[1] + k * stretch * sin(b), p[2] + k * cos(a) * cos(b)]
    }
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) c.quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), shade)
  }
  foliage(c, rand)
  flanks(c)
  // Star of Bethlehem with its tail, over the windows.
  const star: XYZ = [0, 19.2, depth(0, 19.2) + 0.3]
  for (let k = 0; k < 8; k++) {
    const a = (k * PI) / 4
    const r = k % 2 ? 0.8 : 1.3
    c.bar(star, [star[0] + r * sin(a), star[1] + r * cos(a), star[2] + 0.12], 0.42, 0.34, vec(0, 0, 1), 1.12, 0.08)
  }
  for (const g of gables) {
    // Crockets climb both edges. They lean outwards, never at even intervals.
    for (const s of [-1, 1]) {
      let y = 15 + 2 * rand()
      while (y < g.top - 2.5) {
        const w = outline(g, y)
        const t = y / g.top
        const z = g.low + (g.high - g.low) * t
        const x = g.x + s * (w - 0.15)
        const r = 0.12 + 0.24 * rand() ** 2
        c.bar([x - s * 0.3, y - 0.2, z - 0.3], [x + s * 0.42, y + 0.36, z + 0.12], 0.26, 0.4, vec(0, 0, 1), 0.78, 0.6)
        knob([x + s * 0.5, y + 0.5, z + 0.15], r, 0.9 + 0.9 * rand(), 0.86)
        knob([x + s * 0.24, y + 0.72, z + 0.36], r * 0.7, 1.4, 0.8)
        y += 1.55 + 1.1 * rand()
      }
    }
    if (!g.x) continue
    // Slender pinnacle on the side gables: stacked drums, a bud, a small cross.
    let y = g.top - 1.6
    for (const [r, h] of [
      [0.8, 1.1],
      [0.62, 1.2],
      [0.72, 0.4],
      [0.44, 1.1],
      [0.52, 0.3],
      [0.28, 0.9],
    ]) {
      const n = 10
      const at = (i: number, v: number, k: number): XYZ => {
        const a = (i * 2 * PI) / n
        const q = r * k * (1 + 0.1 * cos(5 * a))
        return [g.x + q * sin(a), y + v, 1.6 + q * cos(a)]
      }
      for (let i = 0; i < n; i++) {
        c.quad(at(i, 0, 1), at(i + 1, 0, 1), at(i + 1, h, 0.86), at(i, h, 0.86))
        c.quad(at(i, h, 0.86), at(i + 1, h, 0.86), [g.x, y + h, 1.6], [g.x, y + h, 1.6], 1.1)
        c.quad(at(i, 0, 1), at(i + 1, 0, 1), [g.x, y, 1.6], [g.x, y, 1.6], 0.6)
      }
      y += h
    }
    knob([g.x, y + 0.3, 1.6], 0.46, 1.2)
    c.bar([g.x, y + 0.6, 1.6], [g.x, y + 2.3, 1.6], 0.2, 0.2, vec(1, 0, 0), 1.1)
    c.bar([g.x - 0.6, y + 1.65, 1.6], [g.x + 0.6, y + 1.65, 1.6], 0.2, 0.2, vec(0, 1, 0), 1.1)
  }
  return c.geometry('Geburtsfassade / Krabben', 50)
}
