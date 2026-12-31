// Bake visibility at the starting eye, independently of screen size and pitch.
// A cell is an occluder only if one triangle covers all four corners.
// Reciprocal depth is affine on the projected triangle. Its smallest
// corner value is therefore a safe lower bound for the whole cell.
export function firstView(raw) {
  const width = 2048, height = 1280, scale = 256
  const depth = new Float32Array(width * height)
  const points = Array.from({ length: raw.readUInt32LE(0) }, (_, i) => {
    const offset = 4 + i * 10
    const d = 6600 - raw.readInt16LE(offset)
    const x = -6000 - raw.readInt16LE(offset + 4)
    const y = raw.readInt16LE(offset + 2) - 167
    return { x: width / 2 + x * scale / d, y: scale + y * scale / d, z: 1 / d }
  })
  function visible(a, b, c, bake = false) {
    const p = points[a], q = points[b], r = points[c]
    if (Math.min(p.z, q.z, r.z) <= 0 || !Number.isFinite(p.z + q.z + r.z)) return true
    const x0 = Math.max(0, Math.floor(Math.min(p.x, q.x, r.x)))
    const x1 = Math.min(width - 1, Math.floor(Math.max(p.x, q.x, r.x)))
    const y0 = Math.max(0, Math.floor(Math.min(p.y, q.y, r.y)))
    const y1 = Math.min(height - 1, Math.floor(Math.max(p.y, q.y, r.y)))
    const near = Math.max(p.z, q.z, r.z) * 1.002
    if (!bake) {
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++)
        if (depth[y * width + x] <= near) return true
      return false
    }
    const det = (q.x-p.x)*(r.y-p.y) - (q.y-p.y)*(r.x-p.x)
    if (Math.abs(det) < 2) return
    const ux = (r.y-p.y)/det, uy = (p.x-r.x)/det
    const vx = (p.y-q.y)/det, vy = (q.x-p.x)/det
    const du = (Math.abs(ux)+Math.abs(uy))/2
    const dv = (Math.abs(vx)+Math.abs(vy))/2
    const dw = (Math.abs(ux+vx)+Math.abs(uy+vy))/2
    const dz = (Math.abs(ux*(q.z-p.z)+vx*(r.z-p.z))+Math.abs(uy*(q.z-p.z)+vy*(r.z-p.z)))/2
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const u = ux*(x+.5-p.x)+uy*(y+.5-p.y)
      const v = vx*(x+.5-p.x)+vy*(y+.5-p.y)
      const w = 1-u-v
      if (u < du || v < dv || w < dw) continue
      const i = y * width + x
      depth[i] = Math.max(depth[i], w*p.z+u*q.z+v*r.z-dz)
    }
  }
  for (let i=4+points.length*10; i<raw.length; i+=12)
    visible(raw.readUInt32LE(i),raw.readUInt32LE(i+4),raw.readUInt32LE(i+8),true)
  return visible
}
