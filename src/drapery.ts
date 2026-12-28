import * as T from 'three'
import type { Carving } from './carving'
import { circle, vec, type XYZ } from './fabric'

const { sin, cos, PI, exp, abs, min, max } = Math
const smooth = T.MathUtils.smoothstep
const bell = (t: number) => exp(-t * t)
// A soft ridge with an undercut on its loaded side. Distances are measured
// across the crease, so a fold can curve, narrow or die away at a support.
const tuck = (d: number) => bell(d) - 0.819 * bell((d - 0.987) * 1.72) - 0.222 * bell((d + 1.41) * 1.28)
const ease = (u: number) => 4 * u * (1 - u)
type Cut = [number, number, number, number, number]
type Cloth = (u: number, v: number) => XYZ

// The cloak is cut from a separate pattern for each support. The raised
// edge curls back towards the body, bringing the two surfaces into contact.
function binding(c: Carving, surface: Cloth, light: number, thickness: number, edge = 1, ornate = false) {
  const direction = edge === 1 ? -1 : 1
  const strip = (u: number, t: number): XYZ => {
    const p = surface(u, edge + direction * t * 0.092)
    const full = thickness * (0.52 + 0.35 * cos(t * 4 * PI) + 0.27 * sin(PI * t)) * (0.45 + 0.55 * ease(u))
    p[2] += full
    return p
  }
  c.grid(78, 12, light, strip)
  c.grid(78, 6, light * 0.77, (u, t) => {
    const p = strip(u, 0)
    const reach = thickness * (1.21 - 0.29 * ease(u))
    return [p[0], p[1] - edge * reach * sin(PI * t), p[2] - reach * (1 - cos(PI * t)) * 1.31]
  })
  if (ornate) {
    for (const sign of [-1, 1])
      c.grid(216, 4, light * (sign > 0 ? 1.063 : 0.89), (u, v) => {
        const sp = sin(17 * circle * u)
        const p = strip(u, 0.5 + 0.231 * sign * sp + 0.147 * (v - 0.5))
        p[2] += thickness * (0.312 * sin(PI * v) + 0.054 * (1 + sign * cos(17 * circle * u)))
        return p
      })
  }
}

// A hanging panel is held by the corners. Width and depth of the ridges
// change independently as the cloth gathers near each of those points.
export function mantle(c: Carving, rails: Cloth, weight: number, shade: number, style = 0) {
  const s = sin(weight * 17.1 + shade * 9.8 + style * 3.14)
  const panel: Cloth = (u, v) => {
    const p = rails(u, v)
    const a = ease(u)
    const fold =
      0.23 * tuck((v - 0.28 + 0.174 * u + 0.019 * s) / (0.049 + 0.046 * u)) * bell((u - 0.16) / 0.28) +
      0.31 * tuck((v - 0.58 - 0.31 * (1 - u)) / 0.057) * bell((u - 0.9) / 0.21) +
      0.63 * tuck((v - 0.151 - 0.123 * sin(u * 3.72 + s) - 0.04 * cos(u * 11)) / (0.088 + 0.027 * a)) +
      0.86 * tuck((v - 0.439 - 0.11 * sin(u * 4.6 - 1.33 + s) - 0.132 * a) / (0.117 + 0.026 * cos(6 * u))) +
      0.49 * tuck((v - 0.618 - 0.189 * u + 0.046 * sin(u * 6 + 2 * s)) / 0.087) * smooth(u, 0.042, 0.691) +
      0.74 * tuck((v - 0.818 - 0.067 * sin(5.1 * u + s)) / 0.098) +
      0.26 * tuck((v - 0.91 + 0.322 * u) / 0.053) * bell((u - 0.21) / 0.192)
    const loose = 0.059 * fold * (0.51 + 0.49 * a) * (0.713 + 0.308 * sin(PI * v))
    const pull = sin(6.17 * u + v * 1.317 + 2 * s)
    const rest = a * weight * (0.785 + 0.25 * v + 0.271 * pull) + 0.036 * s * sin(PI * u * 3.7) * ease(v)
    return [
      p[0] + 0.011 * fold * cos(u * PI) * a,
      p[1] - rest - 0.44 * loose,
      p[2] + 0.017 * a + 0.012 * sin(9 * u + 1.4 * v) + loose,
    ]
  }
  c.grid(78, 57, shade, panel)
  binding(c, panel, shade * 1.14, 0.012, 1, style === 1)
  binding(c, panel, shade * 0.955, 0.009, 0)
}

// A vertical section through an underdress. Heights are reparameterised in
// metres to keep short pleats around the waist separate from the long fan
// of material spanning shin to ankle. One leg always carries more weight.
export function robe(c: Carving, rows: Cut[], amplitude: number, shade: number, turn: number, role: number) {
  const line = new T.CatmullRomCurve3(
    rows.map(([x, y, z]) => vec(x, y, z)),
    false,
    'catmullrom',
  )
  const size = new T.CatmullRomCurve3(
    rows.map(([, , , w, d]) => vec(w, d, 0)),
    false,
    'catmullrom',
  )
  const low = rows[0][1],
    height = rows[rows.length - 1][1] - low
  const side = Math.sign(turn) || 1
  const seated = role === 7,
    outer = role > 9
  const seed = role * 1.796
  const kneeHeight = seated ? 0.413 : 0.323 + 0.047 * sin(seed)
  const kneeCentre = 0.468 + 0.112 * sin(seed + 1.66)
  const width = seated ? 0.396 : 0.293
  const panels = role < 6 ? [0, 1, 2, 1, 0, 2][role] : -1
  function point(a: number, t: number): XYZ {
    const p = line.getPoint(t),
      r = size.getPoint(t)
    const v = (p.y - low) / height
    const lateral = side * sin(a)
    const front = smooth(cos(a), 0.06, 0.92)
    const knee = bell((v - kneeHeight) / 0.144) * bell((lateral - kneeCentre) / width) * front
    const backLeg = bell((v - kneeHeight - 0.018) / 0.183) * bell((lateral + 0.417) / 0.329) * front
    const lifted = smooth(v, 0.009, 0.217) * (1 - smooth(v, 0.307, 0.684))
    const twist =
      0.84 * turn * (v - 0.258) + 0.113 * sin(2 * a + seed + 6 * v) + 0.071 * sin(3 * a - seed - 8 * v)
    const leg = a + twist - side * 0.116 * lifted
    const flutes = 11 * leg + 0.46 * sin(3 * leg + 2 * v) + seed
    const loose =
      0.49 * cos(flutes) -
      0.239 * cos(2 * flutes + 0.716) +
      0.346 * cos(7 * leg + seed) +
      0.21 * sin(17 * leg - 5 * v)
    const pin = 0.297 * cos(15 * a + 6 * v + turn) * bell((v - 0.647) / 0.158)
    const arch = v - 0.133 * lateral - 0.111 * lateral * lateral + 0.025 * cos(5 * lateral + seed)
    const opposite = v + 0.217 * lateral - 0.076 * sin(2 * lateral)
    const across =
      front *
      (0.911 * tuck((arch - 0.366) / 0.041) * bell((lateral + 0.13) / 0.647) +
        0.707 * tuck((arch - 0.252 + 0.078 * lateral) / 0.027) * bell((lateral - 0.375) / 0.4) +
        0.632 * tuck((opposite - 0.486) / 0.036) * bell((lateral + 0.316) / 0.504) +
        0.706 * tuck((opposite - 0.143) / 0.026) * bell((lateral + 0.37) / 0.413))
    const sweep = 1 + 0.51 * sin(a * 3 + seed + v * 3)
    const foot = v + 0.032 * sin(a * 4 + seed) - 0.018 * cos(a * 6 - seed)
    const pool = tuck((foot - 0.083) / 0.024) + 0.73 * tuck((foot - 0.149 - 0.06 * cos(a * 3)) / 0.032)
    const support = max(knee, backLeg * 0.63)
    const between = seated
      ? 1.104 * front * bell((v - 0.487) / 0.116) * tuck((lateral + 0.067 * cos(v * 16)) / 0.175)
      : 0
    const fabric =
      amplitude *
      ((loose * (0.987 - 0.51 * v) * sweep + pin + across * 0.836 + 0.389 * pool) * (1 - 0.833 * support) +
        1.383 * knee +
        0.867 * backLeg -
        between -
        0.231 * bell((lateral + 0.079) / 0.123) * front * lifted)
    const dev = r.x * fabric
    const flutter = cos(a * 4 + seed) * 0.021 + 0.012 * cos(a * 9 + 1.783)
    const floor = seated ? 0.012 : 0.039
    const y = max(
      low - 0.014,
      p.y + ((floor + flutter) * front + 0.009 * sin(a * 4 + seed)) * (1 - smooth(v, 0.0, 0.176)),
    )
    return [p.x + sin(a) * (r.x + dev), y, p.z + cos(a) * (r.y + dev)]
  }
  const around = outer ? 90 : 126,
    high = outer ? 75 : 111
  c.grid(around, high, shade, (u, v) => point(u * circle, v), true)
  // Doubled fabric and a narrow raised piping at the hem.
  c.grid(
    around,
    9,
    shade * 1.092,
    (u, v) => {
      const a = u * circle
      const p = point(a, v * 0.041)
      const out = 0.006 + 0.0045 * cos(4 * PI * v) + 0.0021 * cos(17 * a + 0.8 * sin(4 * PI * v))
      return [p[0] + out * sin(a), p[1], p[2] + out * cos(a)]
    },
    true,
  )
  if (panels < 0) return
  // A second cloth is tucked over one hip, then sags between the belt
  // and the point where the free end falls down the opposite thigh.
  const length = [0.31, 0.481, 0.579][panels]
  const sail: Cloth = (u, v) => {
    const a = side * (-1.914 + 3.956 * u - 0.264 * v)
    const drop = (0.148 + length * (1 - u) ** 1.47 + 0.142 * ease(u)) * v
    const h = max(0.006, 0.51 + 0.053 * u + 0.038 * v * sin(5 * u + seed) - drop * 0.676)
    const p = point(a, h)
    const fan = ease(u) * (0.042 + 0.013 * cos(4 * u + seed))
    const gathering =
      tuck((v - 0.206 - 0.121 * sin(5.3 * u + seed)) / 0.125) +
      1.33 * tuck((v - 0.633 + 0.144 * sin(3.491 * u + seed)) / 0.156) +
      0.62 * tuck((v - 0.819 - 0.083 * sin(7 * u + 1.27)) / 0.081)
    const bulk = 0.016 + 0.047 * ease(u) + fan * gathering * 0.82
    return [p[0] + sin(a) * bulk, p[1] - 0.049 * v * ease(u), p[2] + cos(a) * bulk]
  }
  c.grid(87, 51, shade * 0.893, sail)
  for (const end of [0, 1]) {
    c.grid(9, 51, shade * 0.762, (u, v) => {
      const p = sail(end + u * (end ? -0.056 : 0.056), v)
      const move = 0.153 * (1 - u) ** 2
      return [p[0] + side * (end ? -move : move), p[1], p[2] + move * 0.36]
    })
  }
  binding(c, sail, shade * 1.076, 0.012, 1, role === 1 || role === 3)
  binding(c, sail, shade, 0.008, 0)
}

// Wrap a sleeve around its actual bend. The inside of the elbow traps
// material in short chevrons. The opposite side is stretched over the
// joint and the loose underside drapes away from the forearm.
export function sleeve(c: Carving, path: XYZ[], radius: number, shade: number, taper: number) {
  const curve = new T.CatmullRomCurve3(path.map((p) => vec(...p)))
  const n = 96,
    sides = 57
  const samples = curve.getSpacedPoints(n)
  // Ease the sharp bend at the elbow over a few centimetres. With a
  // centreline tighter than the cloth, a regular tube folds through itself.
  for (let pass = 0; pass < 2; pass++) {
    const smooth = samples.map((p, j) => {
      const reach = min(7, j, n - j)
      const q = p.clone()
      for (let k = 1; k <= reach; k++) q.add(samples[j - k]).add(samples[j + k])
      return q.divideScalar(2 * reach + 1)
    })
    samples.splice(0, samples.length, ...smooth)
  }
  const axis = samples.map((_, i) =>
    samples[min(i + 8, n)]
      .clone()
      .sub(samples[max(0, i - 8)])
      .normalize(),
  )
  const bend = axis.map((_, i) => axis[min(i + 11, n)].clone().sub(axis[max(i - 11, 0)]))
  let k = 42
  for (let j = 27; j < 69; j++) if (bend[j].lengthSq() > bend[k].lengthSq()) k = j
  const elbow = k / n
  const side = path[0][0] > path[path.length - 1][0] ? 1 : -1
  const normal: T.Vector3[] = []
  const binormal: T.Vector3[] = []
  const guide = bend[k].clone().normalize()
  for (let j = 0; j <= n; j++) {
    const e = (normal[j - 1] ?? vec(0, 0, 1)).clone()
    if (abs(e.dot(axis[j])) > 0.999) e.set(0, 1, 0)
    const cross = axis[j].clone().cross(e).normalize()
    normal.push(cross.clone().cross(axis[j]).normalize())
    binormal.push(cross)
  }
  const phase = path[0][0] * 7.286 + path[0][1]
  const length = curve.getLength()
  const vol = radius * (0.95 + 0.038 * sin(phase))
  const point = (a: number, i: number): XYZ => {
    const j = T.MathUtils.clamp(i, 0, n)
    const t = j / n
    const dir = normal[j].clone().multiplyScalar(cos(a)).addScaledVector(binormal[j], sin(a))
    const down = max(0, -dir.y)
    const inner = dir.dot(guide)
    const hang = (0.46 + 0.54 * down) * (1 - 0.756 * max(0, inner))
    const d = t - elbow
    const angle = a * side + 0.484 * sin(phase)
    const ridge = 0.114 * sin(angle) + 0.033 * sin(angle * 2 + 0.47 * phase)
    const compression = bell(d / 0.186) * (0.59 + 0.41 * smooth(inner, -0.77, 0.753))
    const bendFold =
      tuck((d + ridge * 0.627 + 0.074) / 0.052) +
      0.845 * tuck((d - 0.068 - 0.087 * cos(angle + 0.814)) / 0.039)
    const forearm = bell((t - 0.709) / 0.241) * (1 - 0.87 * smooth(t, 0.803, 0.886))
    const creases =
      0.944 * tuck((t - 0.807 + 0.041 * sin(angle - 0.66)) / 0.032) +
      0.686 * tuck((t - 0.722 - 0.074 * sin(angle + 0.988)) / 0.046) +
      0.522 * tuck((t - 0.608 - 0.12 * cos(angle + 1.281)) / 0.056)
    const cap = bell((t - 0.116) / 0.187)
    const shoulder =
      cap *
      (tuck((t - 0.172 + 0.098 * cos(angle - 0.92)) / 0.053) +
        0.662 * tuck((t - 0.283 + 0.12 * cos(angle + 0.45)) / 0.058))
    const longitudinal =
      0.49 * sin(5 * angle + 4 * t + 1.32 * cos(2 * angle + 3 * t)) +
      0.394 * cos(7 * angle - 3 * t + phase) -
      0.2 * cos(10 * angle + 8 * t + 2.64 * cos(2 * angle + 3 * t))
    const cinch = smooth(t, 0.793, 0.938)
    const slack = hang * bell((d - 0.042) / 0.177)
    const pull = 1 - 0.482 * bell(d / 0.132) * max(0, -inner)
    const bias = tuck((t - 0.312 - 0.143 * cos(angle + 0.55)) / 0.041) * bell((t - 0.328) / 0.147)
    const sharp = tuck((t - 0.623 - 0.141 * cos(angle - 0.853) - 0.048 * sin(2 * angle)) / 0.037)
    const folds =
      0.173 * compression * bendFold +
      0.146 * forearm * creases +
      0.109 * shoulder +
      0.171 * longitudinal * pull +
      0.081 * bias +
      0.147 * sharp
    const profile = 1.018 + 0.118 * cap - 0.203 * t + 0.089 * bell((t - 0.641) / 0.121) + slack * 0.19
    const rim = 0.046 * bell((t - 0.907) / 0.014) + 0.061 * bell((t - 0.975) / 0.011)
    const cuff = taper * (1.039 - 0.153 * smooth(t, 0.937, 1))
    const seal = i < 0 ? cos((i * PI) / 8) : i > n ? [0.98, 0.755, 0.667, 0.065][i - n - 1] : 1
    const width = vol * ((profile + folds) * (1 - cinch) + cuff * cinch + rim) * max(0.009, seal)
    const p = samples[j].clone().addScaledVector(dir, width)
    p.y -= vol * (0.866 * slack + 0.114 * forearm) * (0.572 + 0.428 * down)
    // Fold the lip back into a short hollow return at the wrist.
    const end = i > n ? [0.029, 0.047, -0.151, -0.285][i - n - 1] : (i - j) * 0.115
    p.addScaledVector(axis[j], radius * end - 0.008 * length * forearm * creases)
    return p.toArray()
  }
  c.grid(sides, n + 8, shade, (u, v) => point(u * circle, Math.round(v * (n + 8)) - 4), true)
  // A cut-back groove flanked by the rolled borders of the cuff.
  c.grid(
    sides,
    6,
    shade * 0.84,
    (u, v) => {
      const a = u * circle,
        j = n - 9 + Math.round(v * 6)
      const p = point(a, j)
      const raise = vol * (0.037 + 0.016 * cos(4 * PI * v) + 0.014 * cos(18 * a + v * PI))
      return vec(...p)
        .addScaledVector(normal[j], raise * cos(a))
        .addScaledVector(binormal[j], raise * sin(a))
        .toArray()
    },
    true,
  )
}

// A turned collar rests on the clavicles; its back disappears into the hood.
// The two lappets cross lower on the breast, under the instrument or clasp.
export function cowl(c: Carving, neck: XYZ, role: number, scale = 1) {
  const hand = role % 2 ? 1 : -1
  const drop = 0.086 + 0.053 * cos(role * 1.81)
  const width = 0.291 + 0.054 * cos(role * 2.47)
  const cloth: Cloth = (u, v) => {
    const a = 2.281 * (u * 2 - 1)
    const s = sin(a),
      f = cos(a)
    const support = 1 - cos(2 * PI * u)
    const shoulder = 0.311 * sin(v * PI * 0.466) * (0.491 + 0.509 * ease(u))
    const front = max(0, f)
    const t = v + 0.228 * sin(3.46 * u + role * 2.518) + 0.183 * s * v
    const overlap = 0.022 * tuck((t - 0.329) / 0.174) + 0.019 * tuck((t - 0.634) / 0.136)
    const x = s * (0.156 + shoulder * 0.825) + hand * v * 0.035
    const small = role === 0 || role === 1 || role === 3 || role === 5
    const y =
      0.008 -
      v * (0.136 + width * front * (small ? 0.54 : 1)) -
      drop * support * 0.43 +
      0.029 * s * hand -
      0.071 * (1 - ease(u))
    const z =
      f * (0.171 + v * (small ? 0.061 : 0.132) + overlap) + 0.058 * front + 0.023 * v * sin(a * 4 + role)
    return [neck[0] + x * scale, neck[1] + y * scale, neck[2] + z * scale]
  }
  c.grid(72, 39, 0.911 + 0.073 * cos(role), cloth)
  binding(c, cloth, 1.075, 0.012, 0)
  binding(c, cloth, 1.151, 0.014, 1, role === 2 || role === 4 || role === 7 || role === 9)
}
