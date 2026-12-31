// Each range encloses whole triangles, including any crossing spatial cells.
export function clusters(vertices: Uint8Array, indices: Uint16Array | Uint32Array) {
  const xyz = new Int16Array(vertices.buffer, vertices.byteOffset, vertices.length / 2)
  const result = []
  for (let first = 0; first < indices.length; first += 1536) {
    const end = Math.min(indices.length, first + 1536)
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
      radius: Math.hypot(r - l, t - b, f - n) / 200,
    })
  }
  return result
}

export function frustum(x: number, y: number, z: number, yaw: number, pitch: number, fx: number, fy: number) {
  const a = -Math.sin(yaw),
    b = -Math.cos(yaw),
    c = Math.sin(pitch),
    s = Math.cos(pitch)
  const sx = Math.hypot(1, fx),
    sy = Math.hypot(1, fy)
  return (sphere: ReturnType<typeof clusters>[number], reach: number) => {
    const u = sphere.x - x,
      v = sphere.y - y,
      w = sphere.z - z,
      r = sphere.radius
    if (u * u + v * v + w * w > (reach + r) ** 2) return false
    const flat = u * a + w * b,
      depth = flat * s + v * c
    return (
      depth + r >= 0.09 &&
      Math.abs(w * a - u * b) * fx <= depth + sx * r &&
      Math.abs(v * s - flat * c) * fy <= depth + sy * r
    )
  }
}
