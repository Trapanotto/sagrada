import * as T from 'three'
import type { Palette } from './atelier'
import { circle, distantGeometry, Fabric, seed, type XYZ } from './fabric'

const { cos, sin, PI, abs, pow } = Math
type Path = (t: number) => XYZ
type Dye = number | XYZ
type Instance = [XYZ, XYZ, number]

// A bay uses local right / height / exterior depth coordinates. Keep glass,
// the iron transoms and the inner reveal in church.ts entirely independent.
// The coarser index omits fine fillets, tendrils and individual incisions,
// retaining the load-bearing profiles and all projected silhouettes.
class Relief {
  private points: number[] = []
  private colour: number[] = []
  private faces: number[] = []
  private wide: number[] = []

  private surface(
    n: number,
    m: number,
    point: (t: number, u: number) => XYZ,
    dye: Dye,
    fine: boolean,
    grain = 0,
    cap = false,
    decimate = false,
  ) {
    const start = this.points.length / 3
    const rgb = typeof dye === 'number' ? [dye, dye, dye] : dye
    const count = m
    // Decimate only smooth sweeps. Stepped courses retain their exact sections.
    const step = decimate && n >= 7 ? 2 : 1
    for (let j = 0; j <= n; j++) {
      for (let i = 0; i < count; i++) {
        const [x, y, z] = point(j / n, i / m)
        this.points.push(x, y, z)
        const brightness = 1 + grain * (cos(31 * j + 8 * i) + 0.35 * sin(11 * j - 1.3 * i))
        this.colour.push(rgb[0] * brightness, rgb[1] * brightness, rgb[2] * brightness)
        if (j === n) continue
        const a = start + j * count + i,
          b = start + j * count + ((i + 1) % count)
        this.faces.push(a, b, b + count, a, b + count, a + count)
        if (!fine && j % step === 0) {
          const stride = Math.min(n - j, step) * count
          this.wide.push(a, b, b + stride, a, b + stride, a + stride)
        }
      }
    }
    if (cap)
      for (const row of [0, n]) {
        const k = this.points.length / 3
        const orig = start + row * m
        for (let j = 0; j < m; j++) {
          const i = (orig + j) * 3
          this.points.push(this.points[i], this.points[i + 1], this.points[i + 2])
          this.colour.push(...rgb)
          if (j < 2) continue
          const a = row === 0 ? k + j : k + j - 1,
            b = row === 0 ? k + j - 1 : k + j
          this.faces.push(k, a, b)
          if (!fine) this.wide.push(k, a, b)
        }
      }
  }
  // An octagonal chamfered profile, swept normal to a curve in the wall.
  // The soffit and the two bevels are cut as continuous returns.
  band(path: Path, n: number, w: number, d: number, c: Dye, fine = false) {
    const points = Array.from({ length: n + 1 }, (_, i) => path(i / n))
    const closed = Math.hypot(...points[0].map((x, i) => x - points[n][i])) < 0.001
    const section = [
      [-1, -0.84],
      [-0.81, -1],
      [0.81, -1],
      [1, -0.84],
      [1, 0.57],
      [0.666, 1],
      [-0.666, 1],
      [-1, 0.57],
    ]
    const axis = points.map((_, i) => {
      const a = points[i === 0 ? (closed ? n - 1 : 0) : i - 1],
        b = points[i === n ? (closed ? 1 : n) : i + 1]
      const r = Math.max(0.00001, Math.hypot(b[0] - a[0], b[1] - a[1]))
      return [((a[1] - b[1]) * w) / r, ((b[0] - a[0]) * w) / r]
    })
    this.surface(
      n,
      8,
      (t, u) => {
        const k = Math.round(n * t),
          [x, y, z] = points[k],
          [a, b] = section[Math.round(8 * u)]
        return [x + axis[k][0] * a, y + axis[k][1] * a, z + d * b]
      },
      c,
      fine,
      0,
      !closed,
      true,
    )
  }
  // The carved stiles, keystones, leaves and ceramic fruits all use
  // stacked sections. A tiny end face avoids singular pole normals.
  shape(
    n: number,
    m: number,
    point: (t: number, a: number) => XYZ,
    dye: Dye,
    fine = false,
    grain = 0,
    cap = false,
  ) {
    this.surface(n, m, (t, u) => point(t, -u * circle), dye, fine, grain, cap, !cap)
  }
  fruit(center: XYZ, r: XYZ, dye: Dye, fine = false, joints = 7) {
    this.shape(
      joints,
      joints + 3,
      (t, a) => {
        const v = PI * (0.001 + 0.998 * t)
        const flare = sin(v) * (1 + 0.055 * cos(5 * a) + 0.14 * cos(v))
        return [
          center[0] + r[0] * flare * cos(a),
          center[1] - r[1] * cos(v),
          center[2] + r[2] * flare * sin(a),
        ]
      },
      dye,
      fine,
      0.087,
    )
  }
  leaf(base: XYZ, theta: number, length: number, width: number, depth: number, c: Dye, fine = true) {
    this.shape(
      9,
      6,
      (t, a) => {
        const w = width * (0.001 + pow(sin(PI * t), 0.76)) * (0.93 + 0.118 * sin(23 * t))
        const l = length * t
        const lateral = w * cos(a) + 0.077 * length * sin(4 * t)
        return [
          base[0] + cos(theta) * l - sin(theta) * lateral,
          base[1] + sin(theta) * l + cos(theta) * lateral,
          base[2] + depth * t + 0.146 * length * sin(PI * t) - 0.29 * abs(lateral) - w * 0.283 * sin(a),
        ]
      },
      c,
      fine,
    )
  }
  terrace(x: number, z: number, layers: number[][], tone: Dye, n = 12, lobes = 0, fine = false) {
    this.shape(
      layers.length - 1,
      n,
      (t, a) => {
        const [y, r, b, offset = 0, jog = 0] = layers[Math.round(t * (layers.length - 1))]
        const f = 1 + lobes * cos(6 * a + 1.3 * t)
        return [x + jog + r * f * cos(a), y, z + offset + b * sin(a) * f]
      },
      tone,
      fine,
      0.029,
      true,
    )
  }
  add(f: Fabric, m: T.Material, name: string, placement: Instance[], limit = 47) {
    const near = new T.BufferGeometry()
    near.name = 'Außenwerk / ' + name
    near.setAttribute('position', new T.Float32BufferAttribute(this.points, 3))
    near.setAttribute('color', new T.Float32BufferAttribute(this.colour, 3))
    near.setIndex(this.faces)
    near.computeVertexNormals()
    near.userData.detail = limit
    if (placement.length > 20) near.userData.cell = 62
    if (this.wide.length && this.wide.length < this.faces.length) {
      const far = new T.BufferGeometry()
      far.name = near.name
      for (const [key, attr] of Object.entries(near.attributes)) far.setAttribute(key, attr)
      far.setIndex(this.wide)
      distantGeometry.set(near, far)
    }
    for (const [point, scale, yaw] of placement) f.add(m, near, point, scale, yaw)
  }
}

// One deep reveal outside every lancet. No horizontal members cross the
// existing mullions. The asymmetric vegetable bosses project under the arch.
function splay(f: Fabric, m: Palette, slots: Instance[]) {
  const jamb = new Relief(),
    stone = new Relief(),
    light = new Relief(),
    copper = new Relief()
  const random = seed(5129)
  const ring =
    (r: number, d: number, start = 0, span = circle): Path =>
    (t) => [r * 2.9175 * cos(start + span * t), 23.85 + 3.42 * r * sin(start + span * t), d]
  // Elliptical rose, individually seated blocks and a beaded drip edge.
  stone.band(ring(1.062, 0.406), 56, 0.136, 0.179, 0.724)
  light.band(ring(1.051, 0.565), 64, 0.064, 0.112, 1.073)
  copper.band(ring(0.946, 0.356), 56, 0.027, 0.041, 1.04)
  for (let j = 0; j < 26; j++) {
    const a = (circle * (j + 0.018)) / 26
    const rise = random() * 0.049
    jamb.band(
      ring(1.113, 0.499 + rise, a, (circle * 0.964) / 26),
      3,
      0.113,
      0.144,
      0.812 + random() * 0.23,
      true,
    )
    const [x, y, d] = ring(0.996, 0.489)(j / 26)
    if (j % 2 === 1) light.fruit([x, y, d], [0.087, 0.091, 0.102], 0.978, true, 4)
  }
  for (const s of [-1, 1]) {
    // Two returns. The first turns into the ogee over the outer rose.
    const reveal: Path = (t) => [
      s * (3.202 - 0.128 * sin(t * PI)),
      3.704 + 19.824 * t,
      0.453 + 0.091 * sin(t * PI),
    ]
    stone.band(reveal, 12, 0.136, 0.209, 0.809)
    light.band(
      (t) => {
        const [x, y, d] = reveal(t)
        return [x - s * 0.072, y, d + 0.171]
      },
      15,
      0.037,
      0.056,
      1.021,
      true,
    )
    for (let k = 0; k < 3; k++) {
      const r = 3.301 + k * 0.149
      const scroll: Path = (t) => [
        s * r * (1 - t * t * (1.58 - 0.58 * t)),
        22.947 + (4.99 + 0.375 * k) * (t + 0.101 * sin(PI * t)),
        0.671 + 0.168 * k + 0.061 * sin(PI * t),
      ]
      const cut = k === 2 ? jamb : light
      cut.band(scroll, 18, 0.143 - k * 0.021, 0.249, 0.819 + 0.093 * k, k === 1)
    }
    for (const h of [3.796, 12.608, 19.988]) {
      jamb.terrace(
        s * 3.205,
        0.608,
        [
          [h - 0.543, 0.101, 0.128],
          [h - 0.079, 0.301, 0.322],
          [h + 0.116, 0.321, 0.34],
          [h + 0.186, 0.241, 0.256],
          [h + 0.23, 0.187, 0.18],
        ],
        0.862,
      )
      for (let i = 0; i < 4; i++)
        light.leaf(
          [s * 3.12, h - 0.241, 0.879],
          PI * 0.5 + s * (0.247 + i * 0.257),
          0.784 - i * 0.066,
          0.126,
          0.151 - 0.016 * i,
          0.877 + 0.124 * random(),
        )
    }
    // Ogee under the spring line of the rose, with recessed hanging cusps.
    stone.band(
      (t) => [s * (3.059 - 3.052 * t), 16.764 + 3.57 * pow(t, 0.481), 0.531 + 0.153 * sin(PI * t)],
      16,
      0.106,
      0.139,
      0.889,
    )
    for (let i = 0; i < 2; i++) {
      const x = s * (1.135 + i * 1.457)
      const y = 20.411 - i * 0.078
      const r = 0.33 + i * 0.178
      const flower: Path = (t) => {
        const a = t * circle
        return [x + r * (1 + 0.144 * sin(a * 3)) * cos(a), y + r * (1 + 0.144 * sin(a * 3)) * sin(a), 0.391]
      }
      light.band(flower, 23, 0.084, 0.134, 1.03, true)
      jamb.band((t) => [x + s * t * 0.62, y + 0.235 + 0.396 * t, 0.325], 1, 0.092, 0.164, 0.722, true)
    }
  }
  for (let i = -2; i <= 2; i++) {
    const x = i * 1.275
    light.terrace(
      x,
      0.326,
      [
        [3.401, 0.047, 0.089],
        [3.788, 0.231, 0.22],
        [3.869, 0.195, 0.168],
        [4.163, 0.083, 0.095],
        [8.477, 0.067, 0.094],
        [12.354, 0.075, 0.096],
        [12.564, 0.153, 0.169],
        [12.742, 0.122, 0.155],
        [12.861, 0.076, 0.084],
        [16.827, 0.071, 0.086],
        [17.531, 0.118, 0.106],
        [18.339, 0.036, 0.046],
      ],
      0.969,
      9,
      0.053,
    )
    for (const s of [-1, 1]) {
      light.band((t) => [x + s * 0.6375 * t * t, 16.875 + 3.041 * t, 0.35], 9, 0.056, 0.093, 0.916, true)
    }
  }
  // English-bond plinth. The top bevel pitches down away from the pane.
  for (let j = 0; j < 6; j++) {
    const y = 0.049 + 0.571 * j
    const shift = j % 2 ? -0.713 : 0
    for (let k = 0; k < 6; k++) {
      const a = Math.max(-3.738, -3.736 + k * 1.493 + shift)
      const b = Math.min(3.738, -3.736 + (k + 1) * 1.493 + shift)
      if (b - a < 0.11) continue
      const d = 0.451 + 0.027 * random()
      jamb.band(
        (t) => [a + 0.012 + (b - a - 0.024) * t, y + 0.271, d],
        1,
        0.276,
        0.068,
        0.659 + j * 0.035 + random() * 0.151,
      )
    }
  }
  stone.band((t) => [(t - 0.5) * 7.453, 0.179, 0.546], 1, 0.19, 0.119, 0.754)
  light.band((t) => [(t - 0.5) * 7.462, 3.592, 0.566], 1, 0.178, 0.173, 0.921)
  copper.band((t) => [(t - 0.5) * 7.416, 3.438, 0.659], 1, 0.024, 0.034, 0.915, true)
  for (let i = -3; i <= 3; i++) {
    const x = i * 1.016
    jamb.terrace(
      x,
      0.544,
      [
        [1.987, 0.044, 0.038],
        [2.303, 0.113, 0.057],
        [2.874, 0.113, 0.089],
        [3.212, 0.308, 0.155],
        [3.414, 0.329, 0.213],
      ],
      0.941,
      11,
      0.102,
      true,
    )
    for (let k = -1; k <= 1; k++)
      light.leaf(
        [x, 2.815, 0.651],
        PI / 2 + 0.582 * k,
        0.534 - 0.08 * abs(k),
        0.147,
        0.067,
        0.903 + random() * 0.171,
      )
  }
  jamb.add(f, m.dressed, 'Fenstergewände', slots)
  stone.add(f, m.honeyStone, 'Laibung', slots)
  light.add(f, m.chalkStone, 'Blattkapitelle', slots)
  copper.add(f, m.copper, 'Tropfkante', slots)
}

// Hollow-sided gables catch the raking afternoon light. The steep ribs
// straddle the joint between the aisle vault and the outer wall.
function gables(f: Fabric, m: Palette, bays: Instance[], piers: Instance[]) {
  const ridge = new Relief(),
    pier = new Relief(),
    trim = new Relief()
  pier.terrace(
    0,
    0.476,
    [
      [0.055, 0.483, 0.199],
      [0.428, 0.476, 0.197],
      [0.578, 0.428, 0.172],
      [2.039, 0.413, 0.171],
      [3.121, 0.584, 0.621],
      [3.282, 0.639, 0.658],
      [3.443, 0.642, 0.632],
      [3.596, 0.458, 0.6],
      [4.209, 0.439, 0.609],
      [8.863, 0.364, 0.528],
      [14.105, 0.349, 0.483],
      [19.183, 0.387, 0.576],
      [23.073, 0.524, 0.778],
      [26.65, 0.738, 0.902],
      [27.183, 0.804, 0.893],
      [28.966, 0.742, 0.794],
      [30.266, 0.551, 0.786],
      [31.673, 0.372, 0.729],
      [34.581, 0.115, 0.351, -0.195],
    ],
    0.897,
    18,
    0.087,
  )
  for (const s of [-1, 1]) {
    pier.band(
      (t) => [
        s * (0.238 + 0.081 * cos(t * circle)),
        3.157 + 23.84 * t,
        1.052 - 0.153 * sin(PI * t) + 0.132 * t,
      ],
      16,
      0.095,
      0.135,
      0.999,
      true,
    )
    for (let k = 0; k < 4; k++) {
      const h = 21.515 + 1.218 * k
      pier.leaf([0.19 * s, h, 1.119 + 0.064 * k], PI / 2 - s * 0.287, 1.446, 0.219, 0.053, 0.957)
    }
    // Spring from the two shoulders of the rose. A second, more slender
    // branch curls back into the pier above the cornice.
    ridge.band((t) => [s * 3.64 * (1 - t), 27.728 + 5.32 * t * t, 0.683 + 0.413 * t], 17, 0.35, 0.418, 0.959)
    trim.band((t) => [s * 3.57 * (1 - t), 28.041 + 5.32 * t * t, 1.022 + 0.413 * t], 16, 0.092, 0.128, 1.044)
    ridge.band(
      (t) => [s * (0.251 + 3.533 * t), 28.983 + 4.42 * t * t * t, 0.654 + 0.257 * t],
      14,
      0.264,
      0.298,
      0.861,
    )
    trim.band(
      (t) => [s * (0.212 + 3.53 * t), 28.971 + 4.42 * t * t * t, 0.948 + 0.257 * t],
      13,
      0.059,
      0.067,
      0.921,
      true,
    )
    for (let i = 0; i < 5; i++) {
      const t = 0.343 + 0.124 * i
      trim.leaf(
        [s * 3.57 * (1 - t), 28.041 + 5.32 * t * t, 1.024 + 0.413 * t],
        PI * 0.5 - 0.795 * s,
        0.927,
        0.175,
        0.147,
        1.047,
      )
    }
  }
  // Fluted basket suspended above a carved oculus.
  ridge.terrace(
    0,
    1.082,
    [
      [27.698, 0.067, 0.102, -0.193],
      [28.097, 0.398, 0.265, -0.155],
      [28.27, 0.493, 0.329, -0.106],
      [28.675, 0.413, 0.371],
      [29.267, 0.251, 0.259],
      [29.585, 0.342, 0.389],
    ],
    0.964,
    18,
    0.117,
  )
  for (const k of [0, 1]) {
    const r = 1.055 + 0.179 * k
    const oculus: Path = (t) => [r * cos(circle * t), 30.468 + 1.121 * r * sin(circle * t), 0.916 + 0.198 * k]
    if (k === 0) ridge.band(oculus, 39, 0.193, 0.249, 0.978)
    else trim.band(oculus, 39, 0.086, 0.118, 0.931, true)
  }
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * circle
    trim.band(
      (t) => {
        const r = 0.779 + 0.158 * cos(3 * (a + (t * circle) / 3))
        return [r * sin(a + (t * circle) / 3), 30.468 + 1.121 * r * cos(a + (t * circle) / 3), 1.058]
      },
      14,
      0.142,
      0.131,
      0.986,
    )
  }
  ridge.terrace(
    0,
    0.936,
    [
      [31.492, 0.428, 0.469],
      [32.653, 0.312, 0.403],
      [32.971, 0.448, 0.488],
      [33.351, 0.598, 0.668],
      [33.747, 0.799, 0.816],
      [33.915, 0.796, 0.778],
      [34.074, 0.612, 0.601],
    ],
    0.913,
    24,
    0.122,
  )
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * circle
    trim.terrace(
      0.578 * cos(a),
      0.94 + 0.578 * sin(a),
      [
        [33.21, 0.07, 0.073],
        [33.725, 0.198, 0.191, 0.18 * sin(a), 0.18 * cos(a)],
        [34.102, 0.159, 0.152, 0.207 * sin(a), 0.225 * cos(a)],
        [34.505, 0.023, 0.024, 0.255 * sin(a), 0.274 * cos(a)],
      ],
      1.009,
      7,
      0,
      true,
    )
  }
  ridge.add(f, m.honeyStone, 'Giebel', bays)
  trim.add(f, m.chalkStone, 'Giebelblätter', bays)
  pier.add(f, m.dressed, 'Strebepfeiler', piers)
}

// Fruit from opposite seasons at sunrise and sunset. Varied sizes, gravity,
// slight asymmetry and visible stems keep the clusters from forming a grid.
function ceramics(f: Fabric, m: Palette, east: Instance[], west: Instance[]) {
  const rng = seed(914)
  for (const warm of [true, false]) {
    const crown = new Relief()
    const count = warm ? [5, 4, 3, 1] : [8, 7, 5, 4, 3, 1]
    const hue: XYZ[] = warm
      ? [
          [0.884, 0.238, 0.039],
          [0.937, 0.459, 0.062],
          [0.718, 0.079, 0.027],
        ]
      : [
          [0.293, 0.347, 0.061],
          [0.518, 0.666, 0.145],
          [0.227, 0.321, 0.044],
        ]
    const r = warm ? 0.386 : 0.243
    for (let j = 0; j < count.length; j++) {
      const n = count[j],
        radius = n === 1 ? 0 : r * 0.299 * n
      for (let k = 0; k < n; k++) {
        const a = (circle * k) / n + j * 2.31
        const x = radius * cos(a) + 0.053 * j,
          z = 0.932 + radius * sin(a)
        const y = 34.081 + r * 1.355 * j + 0.126 * rng()
        const b = r * (0.908 + 0.131 * rng())
        crown.fruit([x, y, z], [b, b * (warm ? 1.208 : 1.057), b], hue[Math.floor(3 * rng())])
        if (warm)
          crown.terrace(
            x,
            z,
            [
              [y + b * 0.99, 0.049, 0.049],
              [y + b * 1.392, 0.019, 0.019, 0.046, 0.057],
            ],
            [0.217, 0.109, 0.035],
            6,
            0,
            true,
          )
      }
    }
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * circle
      crown.leaf(
        [0.557 * cos(a), 34.033, 0.916 + 0.578 * sin(a)],
        PI * 0.5 - 1.067 * cos(a),
        0.765 + rng() * 0.346,
        0.211,
        0.704 * sin(a),
        [0.069, 0.248 + 0.132 * rng(), 0.089],
        false,
      )
    }
    crown.add(f, m.ceramic, warm ? 'Korb / Äpfel' : 'Korb / Trauben', warm ? east : west)
  }
}

// Boundary piers follow the normals between the seven apse facets.
// A carved snail, head turned away from the roof, bridges each spout.
function apse(f: Fabric, m: Palette, joins: Instance[]) {
  const pillar = new Relief(),
    snail = new Relief()
  pillar.terrace(
    0,
    0.51,
    [
      [2.263, 0.323, 0.205],
      [3.148, 0.466, 0.576],
      [3.314, 0.476, 0.615],
      [4.329, 0.299, 0.415],
      [20.373, 0.392, 0.518],
      [25.217, 0.581, 0.892],
      [26.924, 0.702, 0.886],
      [27.283, 0.725, 0.888],
      [27.572, 0.467, 0.655],
      [30.012, 0.455, 0.657],
      [31.286, 0.298, 0.382],
      [45.562, 0.392, 0.416],
      [51.031, 0.534, 0.727],
      [55.102, 0.752, 1.038],
      [55.397, 0.737, 1.035],
      [55.738, 0.532, 0.846],
      [59.694, 0.233, 0.336],
      [60.085, 0.389, 0.457],
      [60.463, 0.228, 0.233],
      [61.515, 0.026, 0.028],
    ],
    0.853,
    18,
    0.084,
  )
  for (const side of [-1, 1]) {
    pillar.band(
      (t) => [side * (0.331 - 0.209 * sin(PI * t)), 31 + 24.392 * t, 0.856 + 0.361 * t * t],
      17,
      0.103,
      0.135,
      1.068,
      true,
    )
    for (const y of [27, 55, 59.67]) {
      for (const z of [-0.067, 0.436])
        pillar.leaf([side * 0.238, y - 0.413, 0.798 + z], PI * 0.5 - 0.61 * side, 1.24, 0.221, 0.212, 0.915)
    }
  }
  pillar.terrace(
    0,
    1.132,
    [
      [24.21, 0.242, 0.211],
      [25.039, 0.39, 0.388, 0.152],
      [25.686, 0.419, 0.635, 0.49],
      [26.171, 0.46, 1.126, 0.793],
      [26.379, 0.473, 1.147, 0.803],
      [26.551, 0.388, 1.102, 0.793],
    ],
    0.954,
    14,
  )
  snail.terrace(
    0,
    1.96,
    [
      [26.452, 0.298, 1.171],
      [26.727, 0.352, 1.136],
      [26.856, 0.265, 1.088],
      [27.128, 0.241, 0.369, 0.873],
      [27.344, 0.295, 0.35, 0.935],
      [27.494, 0.174, 0.166, 0.958],
    ],
    0.892,
    15,
  )
  snail.fruit([0, 27.281, 1.914], [0.617, 0.772, 0.772], 0.941, false, 12)
  for (const s of [-1, 1]) {
    // Spiral in the yz plane, with a lip that thickens near the mouth.
    snail.shape(
      63,
      8,
      (t, a) => {
        const theta = 13.032 * t,
          r = 0.031 + 0.676 * t,
          w = 0.037 + 0.098 * t
        return [
          s * (0.595 - 0.355 * t * t + w * cos(a)),
          27.281 + (r + w * sin(a)) * cos(theta),
          1.914 + (r + w * sin(a)) * sin(theta),
        ]
      },
      0.815,
      true,
      0.037,
    )
    const x = 0.241 * s
    snail.terrace(
      0,
      2.914,
      [
        [27.355, 0.075, 0.083, 0.022, x * 0.414],
        [27.806, 0.048, 0.049, 0.289, x],
        [27.927, 0.039, 0.038, 0.352, x * 1.307],
      ],
      0.819,
      8,
      0,
      true,
    )
    snail.fruit([x * 1.307, 27.929, 3.266], [0.084, 0.081, 0.078], 0.706, true)
    snail.fruit([s * 0.443, 26.324, 2.113], [0.072, 0.085, 0.736], 1.056, true, 5)
  }
  pillar.add(f, m.dressed, 'Streben der Apsis', joins)
  snail.add(f, m.honeyStone, 'Wasserspeier', joins, 33)
}

export function flanks(f: Fabric, m: Palette) {
  const bays: Instance[] = [],
    east: Instance[] = [],
    west: Instance[] = [],
    piers: Instance[] = [],
    joins: Instance[] = []
  for (const s of [-1, 1]) {
    for (let k = 0; k <= 6; k++) {
      const z = -7.5 * k
      piers.push([[s * 22.5, 0, z], [1, 1, 1], (s * PI) / 2])
      if (k < 6) (s === 1 ? east : west).push([[s * 22.5, 0, z - 3.75], [1, 1, 1], (s * PI) / 2])
    }
    for (const z of [-45, -75]) bays.push([[s * 26.25, 0, z], [1, 1, 1], z === -45 ? 0 : PI])
  }
  for (let k = -3; k <= 3; k++) {
    const a = (k * PI) / 7
    for (const y of [0, 28])
      bays.push([[14.63 * sin(a), y, -75 - 14.63 * cos(a)], [6.74 / 7.5, 28 / 30, 1], PI - a])
  }
  for (let k = 0; k <= 7; k++) {
    const a = ((k - 3.5) * PI) / 7
    const r = 14.63 / cos(PI / 14)
    joins.push([[r * sin(a), 0, -75 - r * cos(a)], [1, 1, 1], PI - a])
  }
  splay(f, m, [...east, ...west, ...bays])
  gables(f, m, [...east, ...west], piers)
  ceramics(f, m, east, west)
  apse(f, m, joins)
}
