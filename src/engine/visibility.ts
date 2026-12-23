import type { Sphere, Vector3 } from 'three'

// A conservative view cone through the opaque gable of the east transept.
// The three roses write depth too. Test both the inside and outside planes
// to account for recessed glass and the thickness of the splayed opening.
// Never cull along a shadow ray or through the open central doorway.
export function behindPortal(eye: Vector3) {
  const { x, y, z } = eye
  if (x < 31 || x > 95 || z < -85 || z > -35 || y < 0.03 || y > 32) return
  const near = x - 30.75
  const far = x - 29
  const offset = z + 60
  const edge = (coordinate: number, lo: number, hi: number) =>
    [
      Math.min((lo - coordinate) / near, (lo - coordinate) / far),
      Math.max((hi - coordinate) / near, (hi - coordinate) / far),
    ] as const
  const [left, right] = edge(offset, -3.36, 3.36)
  const [, top] = edge(y, 0, 8.1)
  const lower = Math.max((0.1 - y) / near, (0.1 - y) / far)
  const upper = Math.min((29.8 - y) / near, (29.8 - y) / far)
  const west = Math.max((-14.9 - offset) / near, (-14.9 - offset) / far)
  const east = Math.min((14.9 - offset) / near, (14.9 - offset) / far)
  const norm = (s: number) => Math.sqrt(1 + s * s)
  const w = norm(west),
    e = norm(east),
    u = norm(upper),
    l = norm(lower)
  const a = norm(left),
    b = norm(right),
    c = norm(top)
  return ({ center, radius: r }: Sphere) => {
    if (center.x + r >= 29) return false
    const distance = x - center.x,
      dz = center.z - z,
      dy = center.y - y
    if (
      dz - distance * west <= r * w ||
      distance * east - dz <= r * e ||
      dy - distance * lower <= r * l ||
      distance * upper - dy <= r * u
    )
      return false
    return distance * left - dz > r * a || dz - distance * right > r * b || dy - distance * top > r * c
  }
}

// For a virtual eye under the forecourt, the sight line crosses the mirror
// image of the doorway before it reaches the stone floor. Clip only when
// the lake is out of view and the camera is in front of the east transept.
export function throughDoor(eye: Vector3) {
  const d = eye.x - 30,
    u = eye.z + 60
  if (d < 1 || Math.abs(u) > 14 || eye.y > -0.25 || eye.y < -28) return
  const left = (-5.1 - u) / d,
    right = (5.1 - u) / d,
    bottom = (-9.1 - eye.y) / d
  const a = Math.hypot(1, left),
    b = Math.hypot(1, right),
    c = Math.hypot(1, bottom)
  return ({ center, radius: r }: Sphere) => {
    const depth = eye.x - center.x,
      z = center.z - eye.z
    return (
      center.x - r > 31.0 ||
      z < left * depth - a * r ||
      z > right * depth + b * r ||
      center.y - eye.y < bottom * depth - c * r
    )
  }
}

// At walking height the glazed nave walls write opaque depth. Retain
// anything touching the envelope, above its springing or seen through
// one of the three entrances, even in a very oblique view.
export function insideWalls(eye: Vector3) {
  if (Math.abs(eye.x) > 21 || eye.z > -1 || eye.z < -74 || Math.abs(eye.y) > 25) return
  function passage(d: number, across: number) {
    const l = (-3.44 - across) / d,
      r = (3.44 - across) / d,
      top = (8.31 - eye.y) / d
    const a = Math.hypot(1, l),
      b = Math.hypot(1, r),
      c = Math.hypot(1, top)
    return (depth: number, width: number, height: number, radius: number) =>
      depth + radius > d &&
      width >= depth * l - radius * a &&
      width <= depth * r + radius * b &&
      height <= depth * top + radius * c
  }
  const east = passage(30 - eye.x, eye.z + 60),
    west = passage(30 + eye.x, eye.z + 60),
    south = passage(-eye.z, eye.x)
  return ({ center, radius: r }: Sphere) => {
    // Keep low forecourt pieces around the two stepped corners of the
    // transept. They can be seen in the floor beyond the nave wall.
    if (
      eye.z < -40 &&
      center.y - r < 1.7 &&
      Math.abs(center.x) - r < 54 &&
      center.z + r > -100 &&
      center.z - r < 10
    )
      return false
    if (center.y + r > 26.5 || (Math.abs(center.x) - r < 31 && center.z + r > -92 && center.z - r < 1))
      return false
    const x = center.x - eye.x,
      y = center.y - eye.y,
      z = center.z - eye.z
    return !east(x, z, y, r) && !west(-x, z, y, r) && !south(z, x, y, r)
  }
}

/**
 * From outside, the furnishings of the church show only through its three open
 * doors: walls and glazing are opaque to a viewer in daylight. The openings are
 * widened by the distance the eye may move before the choice is renewed.
 */
export function fromOutside(eye: Vector3, stride: number) {
  if (Math.abs(eye.x) < 31.5 && eye.z < 2.5 && eye.z > -93) return
  if (eye.y > 58 || eye.y < 0) return
  const door = (d: number, across: number) => {
    // Seen edge-on or from behind, a door shows nothing.
    if (d < 0.6) return () => false
    const l = (-5 - across) / d,
      r = (5 - across) / d,
      top = (11 - eye.y) / d
    const a = Math.hypot(1, l),
      b = Math.hypot(1, r),
      c = Math.hypot(1, top)
    return (depth: number, width: number, height: number, radius: number) => {
      const reach = radius + stride * (1 + Math.max(0, depth) / d)
      return width >= depth * l - reach * a && width <= depth * r + reach * b && height <= depth * top + reach * c
    }
  }
  const east = door(eye.x - 30, eye.z + 60),
    west = door(-30 - eye.x, eye.z + 60),
    south = door(eye.z, eye.x)
  return ({ center: { x, y, z }, radius: r }: Sphere) => {
    if (r > 14 || y < -0.5) return false
    // Spheres overlap the walls more than the pieces they enclose.
    const wide = Math.abs(x) + 0.72 * r,
      tall = y + 0.72 * r,
      along = Math.abs(z + 60) + 0.72 * r
    const aisles = wide < 22.3 && tall < 30.6 && z + 0.72 * r < -0.6 && z - 0.72 * r > -75
    const transept = wide < 29 && along < 14.6 && tall < 29.6
    const nave = wide < 7.6 && tall < 45.2 && z + 0.72 * r < -1.5 && z - 0.72 * r > -75
    const apse = z <= -70 && Math.hypot(x, z + 75) + 0.72 * r < 13.6 && tall < 45
    if (!aisles && !transept && !nave && !apse) return false
    const u = x - eye.x,
      v = y - eye.y,
      w = z - eye.z
    return !east(-u, w, v, r) && !west(u, w, v, r) && !south(-w, u, v, r)
  }
}
