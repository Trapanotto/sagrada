import * as T from 'three'
import { smooth } from './normals'
import { circle, vec, distantGeometry, type XYZ } from './fabric'

const { sin, cos, PI } = Math
export type Frame = (x: number, y: number, z: number) => XYZ
export function frame(origin: XYZ, rotation: XYZ = [0, 0, 0], scale = 1): Frame {
  const q = new T.Quaternion().setFromEuler(new T.Euler(...rotation, 'YXZ'))
  const v = vec(...origin)
  return (x, y, z) => vec(x, y, z).multiplyScalar(scale).applyQuaternion(q).add(v).toArray()
}

// Completed carvings own their attributes and both index buffers. Only the
// paired distant mesh shares attributes, and it travels in the same parcel.
export const ownedCarvings = new WeakSet<T.BufferGeometry>()

// Build one indexed surface for the entire relief, including the small carved details.
export class Carving {
  private vertices = 0
  private grids: { first: number; n: number; m: number; closed: boolean; data: Float32Array }[] = []
  grid(
    n: number,
    m: number,
    shade: number | ((u: number, v: number) => number),
    point: (u: number, v: number) => XYZ,
    closed = false,
  ) {
    // Each grid has a known size. Store the three attribute planes together
    // without growing large arrays as the rest of the sculpture is built.
    const stride = closed ? n : n + 1
    const count = stride * (m + 1)
    const data = new Float32Array(count * 8)
    this.grids.push({ first: this.vertices, n, m, closed, data })
    this.vertices += count
    let position = 0, uv = count * 3, color = count * 5
    for (let j = 0; j <= m; j++)
      for (let i = 0; i < stride; i++) {
        const [x, y, z] = point(i / n, j / m)
        data[position++] = x
        data[position++] = y
        data[position++] = z
        data[uv++] = (x + 0.43 * z) * 1.73
        data[uv++] = (y - 0.37 * z) * 1.73
        const stain =
          0.91 + 0.045 * sin(19 * x + 3 * sin(y * 7)) * cos(9 * z - 12 * y) + 0.05 * cos(5 * x + y * 3)
        const tone = (typeof shade === 'number' ? shade : shade(i / n, j / m)) * stain
        data[color++] = tone
        data[color++] = tone * 0.91
        data[color++] = tone * 0.79
      }
  }
  oval(center: XYZ, size: XYZ, shade = 1, rotation: XYZ = [0, 0, 0], n = 16) {
    const p = frame(center, rotation)
    this.grid(
      n,
      Math.ceil(n * 0.625),
      shade,
      (u, v) => {
        const a = circle * u,
          b = PI * (v - 0.5)
        return p(size[0] * sin(a) * cos(b), size[1] * sin(b), size[2] * cos(a) * cos(b))
      },
      true,
    )
  }
  vein(path: XYZ[], radius: number, shade = 1, taper = 1, sides = 8, folds = 0) {
    const curve = new T.CatmullRomCurve3(path.map((p) => vec(...p)))
    const steps = path.length * (folds && radius > 0.09 ? 10 : 3)
    const axis = curve.computeFrenetFrames(steps, false)
    const line = curve.getSpacedPoints(steps)
    // Fold the two open ends into rounded caps, including the cuff around each wrist.
    this.grid(
      sides,
      steps + 4,
      shade,
      (u, t) => {
        const sample = Math.round(t * (steps + 4)) - 2
        const j = T.MathUtils.clamp(sample, 0, steps),
          a = circle * u,
          v = j / steps
        const radiusAt = radius * (1 + (taper - 1) * v)
        const end = ((sample - j) * PI) / 4
        // Cloth compresses on the inside of the elbow and pulls taut on the outside.
        const stretch = a + 0.42 * sin(v * 5.7) + 0.18 * cos(3 * a - 4 * v)
        const pinch = Math.exp(-((v - 0.516) ** 2) / 0.039)
        const crease = 31 * v + 2.7 * cos(a + 0.46) + 1.16 * sin(a * 2 - v * 4)
        const gather = (0.48 + 0.52 * cos(a - 2.1)) * pinch + 0.57 * Math.exp(-((v - 0.85) ** 2) / 0.012)
        const ridges =
          (0.28 + 0.6 * (1 - pinch)) * cos(5 * stretch) +
          0.243 * sin(8 * a - 3 * v) +
          gather * (1.42 * sin(crease) - 0.61 * cos(2 * crease)) +
          0.51 * cos(2 * a + v * 3)
        const r = radiusAt * cos(end) * (1 + folds * ridges * sin(PI * v))
        const o = line[j],
          e = axis.tangents[j],
          n = axis.normals[j],
          b = axis.binormals[j]
        const along = 0.38 * radiusAt * sin(end),
          across = r * cos(a),
          up = r * sin(a)
        return [
          o.x + e.x * along + n.x * across + b.x * up,
          o.y + e.y * along + n.y * across + b.y * up,
          o.z + e.z * along + n.z * across + b.z * up,
        ]
      },
      true,
    )
  }
  // A broad swept lock, with deep grooves that twist around the turn of a curl.
  // Unlike a cylindrical rope, the strand flattens at the part and tapers to
  // a point as it turns back into the hair behind the ear.
  lock(path: XYZ[], radius: number, shade: number, seed: number) {
    const curve = new T.CatmullRomCurve3(path.map((p) => vec(...p)))
    const steps = 36
    const axes = curve.computeFrenetFrames(steps, false)
    const centres = curve.getSpacedPoints(steps)
    const cut = (a: number, v: number) => {
      const twist = 0.67 * v + 0.175 * cos(6 * v + seed)
      const sweep = 5 * (a + twist) + 0.88 * sin(3 * a - v * 4.6) + seed
      return (0.5 + 0.5 * cos(sweep)) ** 2 * (0.89 + 0.11 * cos(2 * a + v * 9))
    }
    this.grid(
      23,
      steps,
      (u, v) => shade * (1.05 - 0.32 * cut(circle * u, v)),
      (u, v) => {
        const j = Math.round(v * steps)
        const a = circle * u
        const tip = 0.015 + Math.pow(sin(PI * v), 0.461)
        const thickness = radius * tip * (1 - 0.224 * cut(a, v) + 0.075 * cos(a * 3 - v * 5 + seed))
        return centres[j]
          .clone()
          .addScaledVector(axes.normals[j], thickness * cos(a))
          .addScaledVector(axes.binormals[j], thickness * sin(a) * (0.719 + 0.16 * sin(PI * v)))
          .toArray()
      },
      true,
    )
  }
  // Each horizontal section is defined by its centre and two changing radii.
  drape(rows: [number, number, number, number, number][], fold: number, shade = 1, turn = 0) {
    const path = new T.CatmullRomCurve3(
      rows.map(([x, y, z]) => vec(x, y, z)),
      false,
      'catmullrom',
    )
    const sizes = new T.CatmullRomCurve3(
      rows.map(([, , , a, b]) => vec(a, b, 0)),
      false,
      'catmullrom',
    )
    let height = -1,
      p = path.getPoint(0),
      r = sizes.getPoint(0)
    this.grid(
      112,
      rows.length * 8,
      shade,
      (u, v) => {
        // A whole ring shares its height, so ask the curves once.
        if (v !== height) {
          height = v
          p = path.getPoint(v)
          r = sizes.getPoint(v)
        }
        const a = circle * u,
          phase = turn * (v - 0.5) + 0.27 * sin(a * 3 + v * 4) + 0.158 * cos(v * 8 - a * 2) * v
        const t = 10 * a + phase * 4 + 2.44 * sin(a * 2 + v) + 0.65 * cos(a * 3 - 6 * v)
        const ridge =
          fold *
          (0.27 + 0.83 * (1 - v)) *
          (sin(t) +
            0.37 * sin(2 * t) +
            0.52 * cos(9 * a - phase * 3) +
            0.58 * sin(a * 4 + v * 6) +
            0.34 * cos(a * 3 - 18 * v) * v)
        // Break the grooves at a change of support, from knee or belt to hem.
        const pinch = Math.exp(-(((v - 0.36 - 0.06 * sin(3 * a)) / 0.12) ** 2))
        const pooling =
          Math.exp(-((v / 0.19) ** 2)) * (1.14 * cos(22 * v + 3 * a) - 0.49 * sin(7 * a - 37 * v))
        const seams = (0.166 + pinch * 0.48) * Math.pow(0.5 + 0.5 * cos(19 * a + 8 * phase + 1.93 * v), 4)
        const fabric = ridge + fold * (0.43 * pooling - seams + 0.5 * pinch * cos(2 * a + 36 * v))
        return [
          p.x + r.x * sin(a) * (1 + fabric),
          p.y + 0.014 * cos(6 * a + v * 3) * (1 - v),
          p.z + r.y * cos(a) * (1 + fabric),
        ]
      },
      true,
    )
  }
  // The grids describe both detail levels. Allocate each index buffer once
  // and retain boundary rings, poles and the seam of each closed surface.
  private indices(distant: boolean) {
    const step = (size: number) => !distant ? 1 : size >= 12 ? 3 : size >= 6 ? 2 : 1
    let cells = 0
    for (const { n, m } of this.grids) cells += Math.ceil(n / step(n)) * Math.ceil(m / step(m))
    const Index = this.vertices <= 65535 ? Uint16Array : Uint32Array
    const index = new Index(cells * 6)
    let cursor = 0
    for (const { first, n, m, closed } of this.grids) {
      const stride = closed ? n : n + 1
      const dx = step(n), dy = step(m)
      for (let j = 0; j < m; j += dy) {
        const offset = Math.min(dy, m - j) * stride
        for (let i = 0; i < n; i += dx) {
          const a = first + j * stride + i
          const b = first + j * stride + (Math.min(i + dx, n) % stride)
          index[cursor++] = a
          index[cursor++] = b
          index[cursor++] = a + offset
          index[cursor++] = b
          index[cursor++] = b + offset
          index[cursor++] = a + offset
        }
      }
    }
    return new T.BufferAttribute(index, 1)
  }
  geometry(name?: string) {
    const g = new T.BufferGeometry()
    const positions = new Float32Array(this.vertices * 3)
    const uv = new Float32Array(this.vertices * 2)
    const colors = new Float32Array(this.vertices * 3)
    for (const { first, data } of this.grids) {
      const count = data.length / 8
      positions.set(data.subarray(0, 3 * count), 3 * first)
      uv.set(data.subarray(3 * count, 5 * count), 2 * first)
      colors.set(data.subarray(5 * count), 3 * first)
    }
    g.setAttribute('position', new T.BufferAttribute(positions, 3))
    g.setAttribute('uv', new T.BufferAttribute(uv, 2))
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    g.setIndex(this.indices(false))
    smooth(g)
    patina(g)
    if (name) {
      g.name = name
      const far = new T.BufferGeometry()
      for (const [key, attr] of Object.entries(g.attributes)) far.setAttribute(key, attr)
      far.setIndex(this.indices(true))
      far.name = name
      distantGeometry.set(g, far)
      ownedCarvings.add(g)
    }
    return g
  }
}

// Approximate accessible sky in object space. The same crevices stay dark when
// seen from the plaza, where the screen-space contact pass cannot resolve them.
function patina(g: T.BufferGeometry) {
  const xyz = g.getAttribute('position').array
  const tint = g.getAttribute('color').array
  const total = xyz.length / 3
  const opacity = new Float32Array(total)
  const cells = new Int32Array(total)
  const z = new Float32Array(total)
  const resolution = 256
  const depth = new Float32Array(resolution * resolution)
  const roof = new Float32Array(depth.length)
  const count = 14
  for (let pass = 0; pass < count; pass++) {
    const a = pass * 2.4
    const normal = vec(1.09 * cos(a), 0.44 + 0.87 * sin(a), 0.34 + (pass % 4) * 0.23).normalize()
    const u = vec(0, 1, 0).cross(normal).normalize().multiplyScalar(26)
    const v = normal.clone().cross(u)
    depth.fill(-Infinity)
    const { x: ux, y: uy, z: uz } = u,
      { x: vx, y: vy, z: vz } = v,
      { x: nx, y: ny, z: nz } = normal
    for (let i = 0, o = 0; i < total; i++, o += 3) {
      const x = xyz[o],
        y = xyz[o + 1] - 2,
        d = xyz[o + 2]
      const cell =
        Math.floor(x * ux + y * uy + d * uz + 128) + resolution * Math.floor(x * vx + y * vy + d * vz + 128)
      cells[i] = cell
      z[i] = x * nx + y * ny + d * nz
      if (z[i] > depth[cell]) depth[cell] = z[i]
    }
    // The highest point around each cell is the same for everything inside it.
    for (let cell = resolution; cell < depth.length - resolution; cell++)
      roof[cell] = Math.max(
        depth[cell],
        depth[cell - 1],
        depth[cell + 1],
        depth[cell - resolution],
        depth[cell + resolution],
      )
    for (let i = 0; i < total; i++) {
      const gap = roof[cells[i]] - z[i]
      if (gap <= 0.039) continue
      const t = gap >= 0.14 ? 1 : (gap - 0.039) / (0.14 - 0.039)
      opacity[i] += (t * t * (3 - 2 * t)) / count
    }
  }
  // Diffuse the sampling noise over the mesh, respecting silhouettes.
  const edges = g.index!.array
  const accum = new Float32Array(total)
  const degree = new Uint16Array(total)
  for (let k = 0; k < edges.length; k++) degree[edges[k]]++
  for (let pass = 0; pass < 6; pass++) {
    accum.fill(0)
    for (let k = 0; k < edges.length; k += 3) {
      const a = edges[k],
        b = edges[k + 1],
        c = edges[k + 2]
      accum[a] += opacity[b] + opacity[c]
      accum[b] += opacity[c] + opacity[a]
      accum[c] += opacity[a] + opacity[b]
    }
    for (let i = 0; i < total; i++) opacity[i] = 0.36 * opacity[i] + (0.32 * accum[i]) / degree[i]
  }
  for (let i = 0; i < tint.length; i++) tint[i] *= 1 - 0.69 * opacity[Math.floor(i / 3)]
}
