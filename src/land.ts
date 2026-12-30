// The nave points inland. Distances here are in metres, in the same
// coordinate system as the street mesh. The coastline is freely composed.
const { sin, cos, exp, abs, max, min } = Math
const sq = (x: number) => x * x
const hill = (x: number, z: number) => exp(-sq(x) - sq(z))
// Collserola closes the city inland as one long, soft ridge. It is about 300 to
// 400 m high and reaches 512 m on Tibidabo. Carmel and Rovira stand before it.
export const tibidabo = { x: -1350, z: -6150 },
  antenna = { x: -2980, z: -6020 }
export function terrain(x: number, z: number) {
  const folds =
    sin(0.0044 * x + 1.2 * sin(0.0011 * z)) +
    0.52 * sin(0.0093 * x - 0.0021 * z + 1.7) +
    0.24 * sin(0.0171 * x + 0.0052 * z)
  const spine = -6150 + 210 * sin(0.00071 * x + 0.4)
  const across = (z - spine) / (z > spine ? 1420 : 1100)
  const flank = exp(-sq(across))
  // Spurs and ravines run down the slope and fade out along the crest.
  const ridge = (322 + 37 * cos(0.00087 * x + 0.5) + folds * (9 + 26 * min(1, abs(across)))) * flank
  const summit = 178 * hill((x - tibidabo.x) / 1050, (z - tibidabo.z) / 820)
  const antennaHill = 92 * hill((x - antenna.x) / 900, (z - antenna.z) / 760)
  const balcony = 142 * hill((x + 215) / 620, (z + 4240) / 520)
  const carmel =
    196 * hill((x + 520) / 560, (z + 2920) / 430) +
    178 * hill((x - 640) / 520, (z + 2760) / 400) +
    96 * hill((x - 1690) / 640, (z + 3020) / 430)
  const coast =
    216 * hill((x + 4637) / 1057, (z - 2210) / 740) + 121 * hill((x - 4921) / 997, (z + 1229) / 876)
  return max(-6, ridge + summit + antennaHill + balcony + carmel + coast + 2.6 * folds - 28)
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
export function vertexHeight(x: number, z: number, shoreline = beach(x)) {
  if (abs(x) >= extent - 0.001 || z <= -north + 0.001 || z >= shoreline - 0.001) return sea
  return max(street, terrain(x, z))
}

// Thousands of lamps, kerbs and cars ask for the same few corners of the mesh.
const across = 2 * Math.ceil(extent / step) + 2
const heights = new Float64Array(across * (rows + 1)).fill(NaN)
const depths = new Float64Array(across).fill(NaN)
/** Length of one cell towards the sea, in the column of vertices `col`. */
function cellDepth(col: number) {
  const i = col + across / 2
  return isNaN(depths[i]) ? (depths[i] = (north + beach(col * step)) / rows) : depths[i]
}
function cornerHeight(col: number, row: number) {
  const i = (col + across / 2) * (rows + 1) + row
  if (isNaN(heights[i])) heights[i] = vertexHeight(col * step, -north + row * cellDepth(col))
  return heights[i]
}

// Evaluate the actual tessellated terrain. Sampling the analytic height at
// parcel scale would miss the ridge silhouette between two contour lines.
export function surface(x: number, z: number) {
  if (abs(x) >= extent || z <= -north || z >= coast(x)) return sea
  const col = Math.floor(x / step)
  const west = cellDepth(col),
    east = cellDepth(col + 1)
  const a = x / step - col
  const dz = west * (1 - a) + east * a
  const row = Math.min(rows - 1, Math.floor((z + north) / dz))
  const left = -north + row * west,
    right = -north + row * east
  // Both triangles share the SW-NE diagonal of the mesh.
  const diagonal = left + (right + east - left) * a
  const p = cornerHeight(col, row),
    q = cornerHeight(col + 1, row + 1)
  if (z > diagonal) {
    const b = (z - diagonal) / west
    return p * (1 - a - b) + q * a + b * cornerHeight(col, row + 1)
  }
  const b = (diagonal - z) / east
  return p * (1 - a) + q * (a - b) + b * cornerHeight(col + 1, row)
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
