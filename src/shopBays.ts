import { seed } from './fabric'
import { Kit, awning, lime, brass, iron, sill, colours, cloth, frames, shade, oak } from './shopKit'
import { shops } from './shopAtlas'

// A 4.8 m display, with a glazed interior and a near layer of individually
// modelled merchandise set behind the brass trims and timber mullions.
export function display(id: number) {
  const g = new Kit()
  const ochre = 0x976436
  const frame = frames[id % frames.length]
  const sx = id % 3 === 1 ? 3 : 2
  const stamp = Number.parseInt(shops[id][2].slice(1), 16)
  g.pane(0, 1.48, 0.063, 4.8, 2.26, 8 + id)
  g.box(stamp, 0, 2.543, 0.119, 4.817, 0.525, 0.158, 2)
  g.sign(0, 2.546, 0.201, 3.15, 0.499, id)
  // The enamel blade can be read from either end of the street.
  if (hasBlade(id)) {
    const x = -2.571
    g.box(iron, x, 2.992, 0.622, 0.055, 0.054, 1.248, 1)
    g.box(iron, x, 2.899, 0.152, 0.095, 0.46, 0.066, 1)
    g.box(brass, x, 2.984, 1.241, 0.073, 0.086, 0.069, 6)
    for (const z of [0.382, 1.021]) g.box(iron, x, 2.886, z, 0.018, 0.193, 0.019, 1)
    g.box(brass, x, 2.602, 0.694, 0.086, 0.427, 1.102, 6)
    for (const side of [-1, 1])
      g.sign(x + side * 0.048, 2.602, 0.694, 1.061, 0.393, id + 16, side * Math.PI * 0.5)
  }
  for (const y of [2.279, 2.805]) g.box(brass, 0, y, 0.198, 4.856, 0.017, 0.045, 6)
  for (const x of [-2.178, 2.178]) {
    g.box(brass, x, 2.55, 0.201, 0.159, 0.014, 0.021, 6)
    g.box(brass, x, 2.55, 0.202, 0.014, 0.159, 0.021, 6)
    g.box(lime, x, 2.55, 0.205, 0.053, 0.053, 0.023)
  }
  // Trimmed merchandise shelves, frosted counters and upright grab bars.
  g.box(oak, 0, 0.531, 0.121, 4.82, 0.361, 0.132, 2)
  g.box(brass, 0, 0.733, 0.128, 4.84, 0.036, 0.174, 6)
  g.box(0xb89b74, 0, 0.453, 0.186, 4.74, 0.019, 0.017, 6)
  for (let i = 0; i <= sx; i++) {
    const x = 4.8 * (i / sx - 0.5)
    g.box(frame, x, 1.377, 0.183, 0.064, 1.794, 0.081, 2)
    g.box(brass, x, 1.383, 0.226, 0.015, 1.781, 0.014, 6)
  }
  g.box(frame, 0, 1.953, 0.183, 4.805, 0.063, 0.078, 2)
  for (let i = 0; i < 2; i++) {
    const x = (i * 2 - 1) * 1.621
    g.box(iron, x, 2.106, 0.081, 0.013, 0.285, 0.014, 1)
    g.profile(ochre, x, 1.818, 0.119, 0.139, 0.029, 0.142, 6, 8)
    g.profile(0xfec17a, x, 1.779, 0.119, 0.035, 0.069, 0.039, 7)
  }
  return g.geometry('Aparador · ' + shops[id][0])
}

export const hasBlade = (id: number) => id % 3 === 1

// Reserve the discrete goods for nearby windows. In a distant view the
// same merchandise remains visible on the shelves behind the glass.
export function goods(id: number) {
  const g = new Kit(),
    green = 0x31584a
  const rng = seed(319 + id * 93)
  const hue = [0x73483a, 0x934234, 0x69754a, 0xb37538, 0x977755, 0x334958, 0xb0a57d, 0xc58e57, 0x524244]
  const pick = () => hue[Math.floor(rng() * hue.length)]
  const group = id % 4
  if (group === 0) {
    for (let j = -2; j <= 2; j++) {
      const x = j * 0.823
      const tone = [0xc98339, 0xa93425, 0x748737, 0xb16a32, 0xa6a044][(j + 2 + id) % 5]
      for (let i = 0; i < 7; i++) {
        const y = 0.833 + (i > 3 ? 0.105 : 0)
        const dx = x + ((i % 4) - 1.5) * 0.158 + (i > 3 ? 0.073 : 0)
        g.profile(tone, dx, y, 0.136, 0.058, 0.077, 0.072)
        g.profile(tone, dx, y + 0.071, 0.136, 0.077, 0.013, 0.072)
        g.frond(dx, y + 0.202, 0.136, green, i, 0.09, 0.037)
      }
      for (const y of [0.793, 0.883]) g.box(0xad7345, x, y, 0.212, 0.805, 0.062, 0.024, 2)
      for (const s of [-1, 1]) g.box(oak, x + s * 0.355, 0.836, 0.186, 0.058, 0.184, 0.03, 2)
      g.box(lime, x + 0.103, 0.903, 0.228, 0.16, 0.091, 0.009)
    }
  } else if (group === 1) {
    for (let row = 0; row < 2; row++) {
      const base = 0.762 + row * 0.362
      g.box(oak, 0, base, 0.137, 4.63, 0.022, 0.146, 2)
      for (let i = 0; i < 14; i++) {
        const x = (i - 6.5) * 0.317,
          tall = 0.053 + rng() * 0.051
        g.box(0xc8833d, x, base + tall * 0.56, 0.126, 0.248, tall, 0.126, 2)
        g.box(0xe4ac5b, x, base + tall * 1.25, 0.126, 0.209, tall * 0.453, 0.086, 2)
        for (const off of [-0.065, 0.015, 0.071])
          g.box(0x8a4c20, x + off, base + tall * 1.36, 0.166, 0.011, 0.021, 0.025, 2)
        if (i % 3 === 0) g.box(lime, x, base, 0.212, 0.117, 0.061, 0.009)
      }
    }
    for (const x of [-2.11, 0, 2.11]) g.box(brass, x, 0.931, 0.185, 0.029, 0.443, 0.031, 6)
  } else if (group === 2) {
    for (let i = 0; i < 45; i++) {
      const x = (i - 22) * 0.098,
        h = 0.224 + rng() * 0.212
      g.box(pick(), x, 0.751 + h * 0.5, 0.121, 0.088, h, 0.11, 2)
      for (const y of [0.798, 0.692 + h]) g.box(0xcca766, x, y, 0.181, 0.068, 0.013, 0.009)
    }
    g.box(oak, 0, 1.23, 0.152, 4.63, 0.049, 0.117, 2)
    for (let i = -6; i <= 6; i++) {
      const h = 0.291 + rng() * 0.273
      g.box(pick(), i * 0.347, 1.253 + h * 0.5, 0.12, 0.251, h, 0.063)
      g.box(lime, i * 0.347, 1.21 + h, 0.155, 0.186, 0.032, 0.013)
    }
  } else {
    for (let i = -9; i <= 9; i++) {
      if (!i) continue
      const x = i * 0.232,
        h = 0.17 + 0.174 * rng()
      const glass = i % 3 === 0 ? green : i % 3 === 1 ? 0x51402b : 0x2e312a
      g.profile(glass, x, 0.747, 0.13, 0.063, 0.061, h, 1)
      g.profile(glass, x, 0.747 + h, 0.13, 0.061, 0.022, 0.047, 1)
      g.profile(glass, x, 0.794 + h, 0.13, 0.022, 0.022, 0.084, 1)
      g.profile(pick(), x, 0.871 + h, 0.13, 0.026, 0.026, 0.061, 6)
      g.box(i % 4 === 0 ? 0xbab597 : 0xd8b671, x, 0.814 + h * 0.29, 0.184, 0.086, 0.109, 0.017)
    }
  }
  return g.geometry('Mercaderia ' + id)
}

export const storeWidth = 7.6,
  displayCenter = 0.958,
  storeHeight = 3.58
export function store(id: number) {
  const g = new Kit(),
    color = colours[id % colours.length],
    trim = frames[id % frames.length]
  g.box(color, 0, 1.636, -0.126, storeWidth, 3.91, 0.311)
  g.box(sill, 0, 0.152, 0.065, storeWidth, 0.625, 0.118)
  g.box(lime, 0, 3.447, 0.078, storeWidth, 0.117, 0.324)
  g.box(sill, 0, 3.531, 0.091, storeWidth, 0.093, 0.404)
  g.box(shade, 0, 3.367, 0.049, storeWidth, 0.052, 0.116)
  for (const x of [-3.632, -1.586, 3.626]) {
    g.box(lime, x, 1.814, 0.059, 0.304, 3.225, 0.136)
    for (let i = 0; i < 6; i++) g.box(i === 0 ? sill : color, x, 0.53 + i * 0.457, 0.126, 0.321, 0.423, 0.072)
    g.box(sill, x, 0.198, 0.069, 0.338, 0.396, 0.263)
    g.box(lime, x, 3.246, 0.082, 0.378, 0.155, 0.274)
    g.box(sill, x, 3.116, 0.092, 0.333, 0.061, 0.221)
  }
  // Transom fanlights and dual brass pulls on the apartment door.
  const door = -2.617
  g.box(trim, door, 1.314, 0.083, 1.714, 2.985, 0.066, 2)
  g.box(shade, door, 2.927, 0.048, 1.74, 0.15, 0.149)
  g.box(lime, door, 3.008, 0.096, 1.88, 0.077, 0.216)
  for (const sign of [-1, 1]) {
    const x = door + sign * 0.387
    g.pane(x, 1.544, 0.119, 0.636, 1.359, 4, 0x28333b)
    g.box(oak, x, 0.508, 0.131, 0.606, 0.541, 0.034, 2)
    g.box(trim, x, 0.505, 0.149, 0.539, 0.473, 0.02, 2)
    g.box(brass, door + sign * 0.108, 1.135, 0.184, 0.037, 0.544, 0.053, 6)
    for (const y of [0.893, 1.377]) g.box(brass, door + sign * 0.108, y, 0.159, 0.057, 0.055, 0.093, 6)
    for (let k = -2; k <= 2; k++) g.box(iron, x + k * 0.11, 1.554, 0.131, 0.014, 1.36, 0.016, 1)
  }
  g.pane(door, 2.531, 0.126, 1.526, 0.399, 4)
  for (let i = -3; i <= 3; i++) g.box(brass, door + i * 0.197, 2.534, 0.154, 0.018, 0.409, 0.023, 6)
  g.box(lime, displayCenter, 0.399, 0.17, 4.954, 0.097, 0.156)
  for (const x of [-1, 1]) g.box(trim, displayCenter + x * 2.4, 1.588, 0.114, 0.088, 2.417, 0.119, 2)
  g.box(trim, displayCenter, 2.868, 0.092, 4.938, 0.117, 0.179, 2)
  if (id % 4 !== 3)
    awning(g, displayCenter, 3.327, 0.207, 4.864, 1.467, cloth[id % cloth.length], id % 2 === 1)
  else {
    for (const x of [-0.822, 0.958, 2.738]) {
      g.box(iron, x, 3.193, 0.282, 0.043, 0.041, 0.526, 1, 0.088)
      g.profile(iron, x, 3.109, 0.535, 0.13, 0.064, 0.106, 1)
      g.box(0xffd391, x, 3.092, 0.53, 0.142, 0.034, 0.119, 7)
    }
  }
  // Downpipes sit clear of the glazing, brackets fastened into stone courses.
  g.profile(id % 2 ? 0x74553c : 0x4d554e, 3.729, -0.06, 0.177, 0.051, 0.051, 3.678, 1, 9)
  for (const y of [0.387, 1.878, 2.969]) g.profile(iron, 3.729, y, 0.177, 0.061, 0.061, 0.064, 1, 9)
  return g.geometry('Planta baixa ' + id)
}

export function balcony(id: number) {
  const g = new Kit(),
    tint = colours[id % colours.length],
    trim = frames[(id + 3) % frames.length]
  // Tinted stucco carried to the edges of the lot, including the inner
  // faces of the window reveals. No decal coplanar with the original wall.
  const width = 3.2
  g.box(tint, 0, 1.573, -0.028, width, 3.157, 0.133)
  g.box(sill, 0, 3.074, 0.063, width, 0.119, 0.149)
  g.box(lime, 0, 3.128, 0.064, width, 0.051, 0.232)
  g.box(lime, 0, 1.482, 0.066, 1.776, 2.536, 0.172)
  g.pane(0, 1.429, 0.157, 1.489, 2.264, 4, 0x384145)
  g.box(trim, 0, 1.437, 0.191, 0.075, 2.266, 0.056, 2)
  g.box(trim, 0, 2.11, 0.19, 1.504, 0.079, 0.059, 2)
  for (const x of [-0.733, 0.733]) g.box(trim, x, 1.427, 0.184, 0.053, 2.259, 0.068, 2)
  g.box(sill, 0, 2.718, 0.148, 2.017, 0.146, 0.233)
  g.box(lime, 0, 2.798, 0.164, 2.151, 0.06, 0.301)
  if (id % 4 === 0 || id % 4 === 3) {
    for (const s of [-1, 1]) {
      g.box(trim, s * 1.103, 1.448, 0.096, 0.411, 2.393, 0.128, 2)
      for (let i = 0; i < 14; i++)
        g.box(trim, s * 1.103, 0.376 + i * 0.164, 0.176, 0.323, 0.102, 0.041, 2, 0.23)
    }
  } else if (id % 4 === 2) {
    const count = 3 + (id % 5) * 3
    for (let k = 0; k < count; k++) g.box(trim, 0, 2.498 - k * 0.086, 0.213, 1.49, 0.084, 0.046, 2, 0.09)
  }
  const deep = id % 3 !== 1
  const d = deep ? 0.861 : 0.277,
    length = id % 4 === 2 ? 3.199 : 2.087
  g.box(sill, 0, 0.152, d * 0.488, length, 0.17, d + 0.144)
  g.box(lime, 0, 0.256, d * 0.484, length + 0.01, 0.054, d + 0.172)
  for (const y of [0.403, 1.174, 1.265]) g.box(iron, 0, y, d, length, 0.042, 0.037, 1)
  const bars = Math.round(length / 0.139)
  for (let k = 0; k <= bars; k++) {
    const x = length * (k / bars - 0.5)
    g.box(iron, x, 0.773, d, 0.019, 0.986, 0.024, 1)
    if (id % 3 === 0) g.box(iron, x, 0.752, d, 0.051, 0.094, 0.045, 1)
  }
  for (const side of [-1, 1]) {
    const x = side * length * 0.491
    for (const y of [0.407, 1.262]) g.box(iron, x, y, d / 2, 0.042, 0.048, d, 1)
    if (deep) {
      g.box(lime, side * 0.641, -0.033, 0.284, 0.133, 0.229, 0.589)
      for (let i = 1; i <= 4; i++) g.box(iron, x, 0.788, (d * i) / 5, 0.023, 0.973, 0.029, 1)
    }
  }
  if (deep && id % 2 === 0) {
    const x = id % 4 === 0 ? -0.323 : 0.419
    g.box(0xa04f33, x, 0.472, d - 0.206, 0.681, 0.336, 0.281)
    g.box(0xb46640, x, 0.625, d - 0.206, 0.72, 0.064, 0.302)
    const rng = seed(1543 + id)
    for (let i = 0; i < 21; i++) {
      const leaf = [0x789547, 0x515f27, 0x3f562c, 0x7e8a34][i % 4]
      g.frond(
        x + (rng() - 0.5) * 0.63,
        0.644,
        d - 0.21,
        leaf,
        rng() * 6.28,
        0.115 + 0.213 * rng(),
        0.128 + 0.413 * rng(),
      )
    }
  }
  if (id % 5 === 0) awning(g, 0, 2.671, 0.226, 1.878, 1.074, cloth[id % cloth.length], true)
  return g.geometry('Balcó ' + id)
}
