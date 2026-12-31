// Each range encloses whole triangles, including any crossing spatial cells.
export function clusters(vertices: Uint8Array, indices: Uint16Array | Uint32Array) {
  const xyz = new Int16Array(vertices.buffer, vertices.byteOffset, vertices.length / 2)
  const result = []
  for (let first = 0; first < indices.length;) {
    let end = Math.min(indices.length, first + 1152)
    let l = Infinity,
      b = Infinity,
      n = Infinity,
      r = -Infinity,
      t = -Infinity,
      f = -Infinity
    for (let i = first; i < end; i++) {
      const j = indices[i] * 5,
        x = xyz[j],
        y = xyz[j + 1],
        z = xyz[j + 2]
      // Split at large spatial jumps in the baked stream. Never split
      // individual triangles or create a draw range per small ornament.
      if (i - first >= 192 && i % 3 === 0 &&
          (x < l - 600 || x > r + 600 || y < b - 600 || y > t + 600 || z < n - 600 || z > f + 600)) {
        end = i
        break
      }
      l = Math.min(l, x)
      r = Math.max(r, x)
      b = Math.min(b, y)
      t = Math.max(t, y)
      n = Math.min(n, z)
      f = Math.max(f, z)
    }
    result.push({
      first,
      end,
      x: (r + l) / 200,
      y: (t + b) / 200,
      z: (f + n) / 200,
      hx: (r - l) / 200,
      hy: (t - b) / 200,
      hz: (f - n) / 200,
      radius: Math.hypot(r - l, t - b, f - n) / 200,
    })
    first = end
  }
  return result
}

export function frustum(x: number, y: number, z: number, yaw: number, pitch: number, fx: number, fy: number) {
  const a = -Math.sin(yaw),
    b = -Math.cos(yaw),
    c = Math.sin(pitch),
    s = Math.cos(pitch)
  // The stream contains tall, narrow towers and wide, flat floors. Project
  // each box onto the five clip planes instead of inflating it to a sphere.
  const plane = (i: number, j: number, k: number, offset = 0) => {
    const dx = Math.abs(i), dy = Math.abs(j), dz = Math.abs(k)
    return (u: number, v: number, w: number, hx: number, hy: number, hz: number) =>
      i * u + j * v + k * w + dx * hx + dy * hy + dz * hz >= offset - 0.0001
  }
  const near = plane(a * s, c, b * s, 0.09)
  const left = plane(a * s - b * fx, c, b * s + a * fx)
  const right = plane(a * s + b * fx, c, b * s - a * fx)
  const bottom = plane(a * (s - c * fy), c + s * fy, b * (s - c * fy))
  const top = plane(a * (s + c * fy), c - s * fy, b * (s + c * fy))
  return (box: ReturnType<typeof clusters>[number], reach: number) => {
    const u = box.x - x, v = box.y - y, w = box.z - z
    const { hx = 0, hy = 0, hz = 0 } = box
    if (u * u + v * v + w * w > (reach + box.radius) ** 2) return false
    return near(u, v, w, hx, hy, hz) &&
      left(u, v, w, hx, hy, hz) && right(u, v, w, hx, hy, hz) &&
      bottom(u, v, w, hx, hy, hz) && top(u, v, w, hx, hy, hz)
  }
}
