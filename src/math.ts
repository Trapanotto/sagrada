export type Vec3 = [number, number, number]
export type Mat4 = Float32Array

export const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}
export const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export function normalize(a: Vec3): Vec3 {
  const l = Math.hypot(...a) || 1
  return [a[0] / l, a[1] / l, a[2] / l]
}

export function multiply(a: Mat4, b: Mat4, out = new Float32Array(16)) {
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++)
      out[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]
  return out
}

export function perspective(tan: number, aspect: number, near: number, far: number): Mat4 {
  const m = new Float32Array(16)
  m[0] = 1 / (tan * aspect)
  m[5] = 1 / tan
  m[10] = (far + near) / (near - far)
  m[11] = -1
  m[14] = (2 * far * near) / (near - far)
  return m
}

/** View matrix for an eye that looks along `f`. Rows are right, up and back. */
export function view(eye: Vec3, f: Vec3, up: Vec3 = [0, 1, 0]): Mat4 {
  const r = normalize(cross(f, up)), u = cross(r, f)
  return new Float32Array([
    r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0,
    -dot(r, eye), -dot(u, eye), dot(f, eye), 1,
  ])
}

export function ortho(w: number, h: number, near: number, far: number): Mat4 {
  const m = new Float32Array(16)
  m[0] = 1 / w
  m[5] = 1 / h
  m[10] = -2 / (far - near)
  m[14] = -(far + near) / (far - near)
  m[15] = 1
  return m
}

/** Six planes (a, b, c, d), positive inside. */
export function frustum(m: Mat4, out = new Float32Array(24)) {
  for (let i = 0; i < 6; i++) {
    const row = i >> 1, s = i & 1 ? -1 : 1
    let l = 0
    for (let k = 0; k < 4; k++) out[i * 4 + k] = m[k * 4 + 3] + s * m[k * 4 + row]
    l = Math.hypot(out[i * 4], out[i * 4 + 1], out[i * 4 + 2]) || 1
    for (let k = 0; k < 4; k++) out[i * 4 + k] /= l
  }
  return out
}

export function invert(m: Mat4): Mat4 {
  const [a, b, c, d, e, f, g, h, i, j, k, l, n, o, p, q] = m
  const A = a * f - b * e, B = a * g - c * e, C = a * h - d * e, D = b * g - c * f, E = b * h - d * f, F = c * h - d * g
  const G = i * o - j * n, H = i * p - k * n, I = i * q - l * n, J = j * p - k * o, K = j * q - l * o, L = k * q - l * p
  const s = 1 / (A * L - B * K + C * J + D * I - E * H + F * G)
  return new Float32Array([
    (f * L - g * K + h * J) * s, (c * K - b * L - d * J) * s, (o * F - p * E + q * D) * s, (k * E - j * F - l * D) * s,
    (g * I - e * L - h * H) * s, (a * L - c * I + d * H) * s, (p * C - n * F - q * B) * s, (i * F - k * C + l * B) * s,
    (e * K - f * I + h * G) * s, (b * I - a * K - d * G) * s, (n * E - o * C + q * A) * s, (j * C - i * E - l * A) * s,
    (f * H - e * J - g * G) * s, (a * J - b * H + c * G) * s, (o * B - n * D - p * A) * s, (i * D - j * B + k * A) * s,
  ])
}
