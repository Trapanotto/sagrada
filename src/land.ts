// The nave points inland. Distances here are in metres, in the same
// coordinate system as the street mesh. The coastline is freely composed.
const { sin, cos, exp, abs, max } = Math
const sq = (x: number) => x * x
const hill = (x: number, z: number) => exp(-sq(x) - sq(z))
export function terrain(x: number, z: number) {
  const spine = -4120 + 291 * sin(0.0011 * x) + 142 * sin(0.0047 * x)
  const undulation =
    sin(0.0081 * x + 0.0053 * z) +
    0.573 * sin(0.0173 * x - 0.0192 * z) +
    0.317 * cos(0.038 * x + 0.031 * z) +
    0.119 * sin(0.071 * x - 0.061 * z)
  const ridge = (265 + 44 * undulation + 109 * cos(0.0018 * x)) * exp(-sq((z - spine) / 1253))
  const summit = 178 * hill((x + 3481) / 774, (z + 4096) / 911)
  const coast =
    216 * hill((x + 4637) / 1057, (z - 2210) / 740) + 121 * hill((x - 4921) / 997, (z + 1229) / 876)
  const distant = (282 + 82 * cos(x * 0.003) + 55 * undulation) * exp(-sq((z + 7138) / 884))
  return max(-6, ridge + summit + distant + coast + 7.41 * undulation - 28)
}
export const beach = (x: number) =>
  2701 + 0.129 * x + 174 * sin(0.0021 * x) + 63 * cos(0.0053 * x) + 318 * exp(-sq((x + 650) / 360))

export const regions = 4,
  width = 2000,
  extent = width * regions,
  north = 8070,
  columns = 48,
  rows = 202,
  sea = -12
const step = width / columns
const street = -0.13

// The coastline is piecewise linear between the actual vertices, including
// the harbour. Use it for walking even where the mathematical curve bows out.
export function coast(x: number) {
  const col = Math.floor(x / step)
  const t = x / step - col
  return beach(col * step) * (1 - t) + beach((col + 1) * step) * t
}
export function vertexHeight(x: number, z: number) {
  if (abs(x) >= extent - 0.001 || z <= -north + 0.001 || z >= beach(x) - 0.001) return sea
  return max(street, terrain(x, z))
}

// Evaluate the actual tessellated terrain. Sampling the analytic height at
// parcel scale would miss the ridge silhouette between two contour lines.
export function surface(x: number, z: number) {
  if (abs(x) >= extent || z <= -north || z >= coast(x)) return sea
  const west = Math.floor(x / step) * step
  const east = west + step
  const column = (u: number) => (north + beach(u)) / rows
  const a = (x - west) / step
  const dz = column(west) * (1 - a) + column(east) * a
  const row = Math.min(rows - 1, Math.floor((z + north) / dz))
  const start = (u: number) => -north + row * column(u)
  const left = start(west),
    right = start(east)
  // Both triangles share the SW-NE diagonal of the mesh.
  const diagonal = left + (right + column(east) - left) * a
  const p = vertexHeight(west, left),
    q = vertexHeight(east, right + column(east))
  if (z > diagonal) {
    const b = (z - diagonal) / column(west)
    return p * (1 - a - b) + q * a + b * vertexHeight(west, left + column(west))
  }
  const b = (diagonal - z) / column(east)
  return p * (1 - a) + q * (a - b) + b * vertexHeight(east, right)
}

// A single level quay joins the beach to the sail-shaped hotel.
export const quay = { x: -2530, z: 2735, w: 137, d: 468, yaw: -0.18, height: 0 }
export function onQuay(x: number, z: number) {
  const u = x - quay.x,
    v = z - quay.z
  const c = cos(quay.yaw),
    s = sin(quay.yaw)
  return abs(u * c + v * s) <= quay.w && abs(v * c - u * s) <= quay.d
}
export function onLand(x: number, z: number, gap = 0) {
  return abs(x) < extent - gap && z > -north + gap && (z < 1200 || z <= coast(x) - gap * 2 || onQuay(x, z))
}
// Separate the architectural storey from the landscape beneath it. In
// particular a 65 m hillside must never count as a tower landing.
export function elevation(x: number, z: number) {
  if (abs(x) < 1000 && abs(z) < 1000) return 0
  return (onQuay(x, z) ? quay.height : surface(x, z)) - street
}
