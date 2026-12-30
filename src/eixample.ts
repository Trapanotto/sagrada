import { carPaint, city } from './city'
import * as T from 'three'
import { car } from './car'
import { Markings } from './markings'
import { lawnAt } from './flora'
import { type Fabric, type XYZ, seed, distantGeometry, circle, closedStone } from './fabric'
import { standingTree } from './streetTrees'
import type { Palette } from './atelier'

const { sin, cos, PI } = Math
const town = new T.MeshStandardMaterial({
  name: 'neighbourhood',
  vertexColors: true,
  roughness: 0.85,
  side: T.DoubleSide,
})
const palette = [
  0xd6b282, 0xe7dfcf, 0xc48166, 0xe0af72, 0xe0bdae, 0xbbc5b5, 0xc7a99a, 0xe5d1a3, 0xe1b787, 0xd3c5b6,
  0xbec6c7, 0xe7cdba,
]
const shutters = [0x516c61, 0x46443a, 0x703f30, 0x557777, 0x776443, 0x3f553d]
const canvas = [0x477963, 0x904635, 0xc9a66e, 0x44536a, 0xc87134, 0x922f36]
const clay = 0xb86543,
  cream = 0xeee2c9,
  iron = 0x343137,
  glass = 0x51616a
const colors = new Map<number, T.Color>()
// Each property has one material batch. UV.x encodes plaster, glazing, ironwork,
// roof tiles or canvas. The distant index keeps the cornice and balcony silhouettes.
class Lot {
  private pos: number[] = []
  private dye: number[] = []
  private normal: number[] = []
  private uv: number[] = []
  private faces: number[] = []
  private far: number[] = []
  fine = false
  quad(p: XYZ[], color: number, kind = 0) {
    const i = this.pos.length / 3
    let rgb = colors.get(color)
    if (!rgb) colors.set(color, (rgb = new T.Color(color)))
    const a = p[0],
      b = p[1],
      c = p[2]
    const ax = b[0] - a[0],
      ay = b[1] - a[1],
      az = b[2] - a[2],
      bx = c[0] - a[0],
      by = c[1] - a[1],
      bz = c[2] - a[2]
    const x = ay * bz - az * by,
      y = az * bx - ax * bz,
      z = ax * by - ay * bx,
      l = 1 / Math.max(0.0000001, Math.hypot(x, y, z))
    for (const pt of p) {
      this.pos.push(...pt)
      this.dye.push(rgb.r, rgb.g, rgb.b)
      this.normal.push(x * l, y * l, z * l)
      this.uv.push(kind, 0)
    }
    this.faces.push(i, i + 1, i + 2, i, i + 2, i + 3)
    if (!this.fine) this.far.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }
  box(col: number, x: number, y: number, z: number, w: number, h: number, d: number, kind = 0, slope = 0) {
    const corner = (a: number, b: number, c: number): XYZ => [
      x + (a * w) / 2,
      y + (b * h) / 2 + (c * slope) / 2,
      z + (c * d) / 2,
    ]
    const A = corner(-1, -1, 1),
      B = corner(1, -1, 1),
      C = corner(1, 1, 1),
      D = corner(-1, 1, 1)
    const E = corner(-1, -1, -1),
      F = corner(1, -1, -1),
      G = corner(1, 1, -1),
      H = corner(-1, 1, -1)
    this.quad([A, B, C, D], col, kind)
    this.quad([F, E, H, G], col, kind)
    this.quad([B, F, G, C], col, kind)
    this.quad([E, A, D, H], col, kind)
    this.quad([D, C, G, H], col, kind)
    this.quad([A, E, F, B], col, kind)
  }
  drum(col: number, x: number, y: number, z: number, r: number, h: number, top = r, n = 12) {
    for (let i = 0; i < n; i++) {
      const pt = (k: number, t: number): XYZ => [
        x + (t ? top : r) * sin((circle * k) / n),
        y + h * t,
        z + (t ? top : r) * cos((circle * k) / n),
      ]
      this.quad([pt(i, 0), pt(i + 1, 0), pt(i + 1, 1), pt(i, 1)], col)
    }
  }
  /** The distant shape without anything narrower than this, in metres. */
  private broad(width: number) {
    const { pos, far } = this
    const edge = (a: number, b: number) =>
      Math.hypot(pos[a * 3] - pos[b * 3], pos[a * 3 + 1] - pos[b * 3 + 1], pos[a * 3 + 2] - pos[b * 3 + 2])
    const kept: number[] = []
    for (let i = 0; i < far.length; i += 6)
      if (Math.min(edge(far[i], far[i + 1]), edge(far[i + 1], far[i + 2])) > width) kept.push(...far.slice(i, i + 6))
    return kept
  }
  geometry(name: string) {
    const g = new T.BufferGeometry()
    for (const [key, data] of Object.entries({
      position: this.pos,
      color: this.dye,
      normal: this.normal,
      uv: this.uv,
    }))
      g.setAttribute(key, new T.Float32BufferAttribute(data, key === 'uv' ? 2 : 3))
    g.name = name
    g.setIndex(this.faces)
    const low = new T.BufferGeometry()
    for (const [key, a] of Object.entries(g.attributes)) low.setAttribute(key, a)
    low.setIndex(this.far)
    low.name = name
    g.userData.detail = 14
    if (name.startsWith('Eixample')) g.userData.cell = 60
    distantGeometry.set(g, low)
    // From the far end of the street bars, sills and mouldings are thinner than a pixel.
    const coarse = new T.BufferGeometry()
    for (const [key, a] of Object.entries(g.attributes)) coarse.setAttribute(key, a)
    coarse.setIndex(this.broad(0.17))
    coarse.name = name
    low.userData.detail = 3
    distantGeometry.set(low, coarse)
    return g
  }
}
const panes = [0x37464c, 0x516369, 0x282c2c, 0x3c4145, 0x1c272d, 0x566167]
// A single chamfer on the street facing the square. The bowed galleries
// are built from curved stone courses, timber sashes and small upper lights.
function winterGarden(lot: Lot, step: number, height: number) {
  const green = 0x315951,
    lead = 0x3e4141,
    honey = 0xcb994e
  const box = lot.box.bind(lot)
  const panels = [0x689093, 0x527f78, 0xd4a361, 0x467370, 0xa1b4a5]
  for (const sign of [-1, 1]) {
    const offset = sign * 1.831
    const at = (a: number, h: number, r: number): XYZ => [
      offset + 1.42 * r * sin(a),
      h,
      0.075 + 1.667 * r * cos(a),
    ]
    function course(y: number, h: number, r: number, r2: number, color: number, kind = 0) {
      for (let j = -12; j < 12; j++) {
        const a = (j * PI) / 24,
          b = ((j + 1) * PI) / 24
        lot.quad([at(a, y, r), at(b, y, r), at(b, y + h, r2), at(a, y + h, r2)], color, kind)
      }
    }
    course(3.48, 0.59, 0.32, 1.07, 0xc6aa81)
    for (let row = 0; row < 4; row++) {
      const y = 4.07 + row * step
      course(y, 0.156, 1.074, 1.14, cream)
      course(y + 0.156, 0.144, 1.14, 0.995, 0xbfa983)
      course(y + 0.3, 0.674, 1, 0.986, green)
      course(y + 0.974, 0.053, 1.025, 1.01, honey)
      course(y + 1.027, step - 1.631, 0.988, 0.988, panes[(row + (sign + 1) * 2) % 6], 1)
      course(y + step - 0.61, 0.564, 0.986, 1.01, lead)
      course(y + step - 0.046, 0.046, 1.01, 1.074, cream)
      for (let k = -4; k <= 4; k++) {
        const a = (k * PI) / 8
        const [x, , d] = at(a, y, 1.006)
        lot.drum(green, x, y + 0.294, d, 0.061, step - 0.365, 0.049, 8)
        lot.drum(honey, x, y + step - 0.301, d, 0.09, 0.155, 0.109, 8)
        if (k === 4) continue
        lot.fine = true
        for (let j = 0; j < 3; j++) {
          const left = a + (j * PI) / 24 + 0.008,
            right = left + PI / 24 - 0.016,
            mid = (left + right) * 0.5
          const pane = (u: number, v: number) => at(u, y + step - 0.578 + v, 1.018)
          lot.quad(
            [pane(left, 0), pane(right, 0), pane(right, 0.341), pane(left, 0.341)],
            panels[(k + j + row + 4) % 5],
            1,
          )
          lot.quad([pane(left, 0.346), pane(right, 0.346), pane(mid, 0.49), pane(mid, 0.49)], honey)
        }
        const med = (u: number, v: number) => at(a + PI / 16 + u, y + 0.638 + v, 1.022)
        lot.quad([med(0, -0.249), med(0.121, 0), med(0, 0.249), med(-0.121, 0)], honey)
        lot.quad(
          [med(0, -0.147), med(0.081, 0), med(0, 0.147), med(-0.081, 0)].map(
            ([x, y, z]): XYZ => [x, y, z + 0.018],
          ),
          cream,
        )
        lot.fine = false
      }
    }
    const cap = 4.07 + 4 * step
    course(cap, 0.23, 1.07, 1.19, cream)
    for (let i = 0; i < 9; i++) {
      const u = i / 9,
        v = (i + 1) / 9
      course(
        cap + 0.23 + 1.82 * u,
        1.82 / 9,
        1.188 * cos(u * 1.49),
        1.202 * cos(v * 1.49),
        i % 2 ? 0x54847a : 0x477671,
        2,
      )
    }
    lot.drum(honey, offset, cap + 2.04, 0.103, 0.123, 0.542, 0.021)
    for (const x of [sign * 3.644, sign * 6.921]) {
      box(cream, x, height / 2, 0.161, 0.29, height, 0.342)
      for (let j = 0; j < 5; j++) {
        const y = 4.173 + j * step
        box(cream, x, y, 0.217, 0.485, 0.237, 0.482)
        box(0x9e754d, x, y + 0.212, 0.197, 0.372, 0.139, 0.371)
      }
    }
  }
  for (let i = -19; i <= 19; i++) {
    const x = i * 0.384
    const dot = (a: number, b: number): XYZ => [x + a, height + 0.322 + b, 0.057]
    lot.quad([dot(-0.185, 0), dot(0, -0.27), dot(0.185, 0), dot(0, 0.27)], i % 2 ? green : honey)
  }
}
function residence(id: number, corner = false) {
  const gallery = corner && id === 14
  const mesh = new Lot(),
    rng = seed(9139 + id * 177 + (corner ? 642 : 0))
  const box = mesh.box.bind(mesh)
  const trim = id % 3 === 0 ? 0xcaba9f : cream
  const hue = palette[id % palette.length],
    frame = shutters[id % 6]
  const style = id % 4
  const floors = [5, 6, 4, 7, 5, 6, 4, 5, 7, 6, 5, 7][id % 12] - (corner ? -1 : 0)
  const step = 3.11 + (id % 3) * 0.16,
    height = 4.26 + step * floors
  const width = corner ? 11 * Math.SQRT2 : 16.4,
    edge = width / 2
  const depth = corner ? 7.775 : 15.99
  const bays = corner ? 4 : [5, 4, 6, 5][style],
    pitch = (width - 1.06) / bays
  // Stone base and a different cornice on each property. The chamfer is a
  // triangular prism seated between the two end houses, not an overlapping box.
  if (corner) {
    const a: XYZ = [-edge, -0.12, 0],
      b: XYZ = [edge, -0.12, 0],
      c: XYZ = [0, -0.12, -edge],
      d: XYZ = [-edge, height, 0],
      e: XYZ = [edge, height, 0],
      g: XYZ = [0, height, -edge]
    mesh.quad([a, b, e, d], hue)
    mesh.quad([b, c, g, e], hue)
    mesh.quad([c, a, d, g], hue)
    mesh.quad([d, e, g, d], clay, 3)
  } else {
    box(hue, 0, height / 2 - 0.06, -depth / 2, width, height + 0.12, depth)
    box(id % 3 ? 0xb86949 : 0xbf9779, 0, height + 0.03, -depth / 2, width - 0.045, 0.06, depth, 3)
  }
  box(0xb4a18b, 0, 2.043, 0.041, width, 4.29, 0.104)
  box(trim, 0, 4.214, 0.124, width + 0.012, 0.321, 0.36)
  box(trim, 0, 0.24, 0.136, width, 0.518, 0.261)
  box(trim, 0, height - 0.119, 0.179, width, 0.248, 0.521)
  box(trim, 0, height - 0.446, 0.079, width, 0.133, 0.234)
  box(hue, 0, height + 0.348, -0.096, width, 0.707, 0.237)
  box(trim, 0, height + 0.751, -0.101, width, 0.083, 0.355)
  mesh.fine = true
  for (let j = 0; j < 21; j++) box(trim, ((j - 10) * width) / 21, height - 0.312, 0.219, 0.179, 0.228, 0.189)
  for (const s of [-1, 1]) {
    box(trim, s * (edge - 0.27), height * 0.5, 0.064, 0.404, height, 0.209)
    for (let j = 0; j < height / 0.57; j++) box(trim, s * (edge - 0.263), j * 0.57, 0.13, 0.474, 0.474, 0.089)
  }
  mesh.fine = false
  for (let row = 0; row < floors; row++) {
    const floor = 4.26 + row * step
    const connected = style === 1 || row === 0 || (style === 3 && row === 2)
    const balcony = style !== 2 || row % 2 === 0
    if (connected) box(trim, 0, floor + 0.063, 0.427, width - 0.649, 0.193, 1.201)
    if (style === 0 || style === 3) box(trim, 0, floor + step - 0.093, 0.041, width, 0.119, 0.186)
    for (let j = 0; j < bays; j++) {
      if (gallery && row < 4 && (j === 1 || j === 2)) continue
      const x = (j - (bays - 1) * 0.5) * pitch,
        w = style === 2 ? 1.218 : 1.438
      const y = floor + 1.346
      const awning = rng() < 0.19 && row !== 0
      const rail = connected ? pitch : 0.477 + w
      const d = balcony ? 0.872 : 0.277
      // Layered reveal, lintel, sill and a transom over two casements.
      box(trim, x, y, 0.053, w + 0.245, 2.622, 0.185)
      box(panes[Math.floor(rng() * panes.length)], x, y, 0.152, w, 2.374, 0.024, 1)
      if (!connected) box(trim, x, floor + 0.093, d * 0.5, rail + 0.131, 0.178, d + 0.16)
      if (!connected || j === 0) box(iron, x, floor + 1.161, d, 0.051, 1.035, 0.037, 2)
      box(iron, x, floor + 1.124, d, rail, 0.056, 0.053, 2)
      const blind = rng()
      if (blind < 0.341) {
        const len = 0.51 + 1.566 * rng()
        box(frame, x, y + 1.19 - len * 0.5, 0.187, w, len, 0.063, 5)
      }
      if (awning) box(canvas[(id + row) % 6], x, y + 1.053, 0.772, w + 0.437, 0.072, 1.214, 4, -0.591)
      mesh.fine = true
      for (const s of [-1, 1]) {
        box(trim, x + s * (w * 0.5 + 0.078), y, 0.151, 0.152, 2.524, 0.157)
        if (!connected || !j || j === bays - 1) {
          box(iron, x + s * rail * 0.497, floor + 0.638, d, 0.046, 1.024, 0.051, 2)
          box(iron, x + s * rail * 0.497, floor + 1.121, d * 0.5, 0.045, 0.045, d, 2)
        }
        if (blind > 0.55 && style !== 2)
          box(frame, x + s * (w * 0.5 + 0.331), y, 0.117, 0.437, 2.411, 0.149, 5)
        if (awning) box(iron, x + s * (w * 0.5 + 0.088), y + 1.018, 0.731, 0.026, 0.025, 1.204, 2, -0.593)
        box(trim, x + s * 0.49, floor - 0.149, d * 0.288, 0.167, 0.382, d * 0.546)
      }
      if (awning) box(canvas[(id + row) % 6], x, y + 0.681, 1.375, w + 0.427, 0.182, 0.041, 4)
      box(trim, x, y + 1.322, 0.169, w + 0.481, 0.174, 0.396)
      box(frame, x, y, 0.171, 0.071, 2.427, 0.068)
      box(frame, x, y + 0.749, 0.176, w, 0.083, 0.064)
      box(iron, x, floor + 0.32, d, rail, 0.035, 0.055, 2)
      const bars = Math.ceil(rail / 0.145)
      for (let i = 0; i < bars; i++)
        box(iron, x + rail * ((i + 0.5) / bars - 0.5), floor + 0.713, d, 0.024, 0.814, 0.029, 2)
      if (rng() < 0.219 && balcony) {
        box(clay, x - 0.235, floor + 0.321, d - 0.227, 0.936, 0.34, 0.374)
        for (let k = 0; k < 5; k++)
          mesh.drum(
            k % 3 === 0 ? 0x779239 : 0x485e32,
            x - 0.567 + k * 0.168,
            floor + 0.463,
            d - 0.224,
            0.117,
            0.137 + rng() * 0.382,
            0.037,
            5,
          )
      }
      mesh.fine = false
    }
  }
  if (gallery) winterGarden(mesh, step, height)
  // Street frontage. A recessed central door, stone voussoirs, retractable
  // awnings and repeated iron mullions divide each pair of shop windows.
  for (const s of [-1, 0, 1]) {
    const x = s * 4.573,
      w = s ? 5.319 : 2.362
    box(frame, x, 1.757, 0.151, w + 0.253, 3.571, 0.137)
    box(glass, x, 1.725, 0.224, w, 3.284, 0.046, 1)
    box(frame, x, 2.703, 0.272, w, 0.091, 0.086)
    const fabric = canvas[(id + (s > 0 ? 2 : 0)) % 6]
    if (s && style !== 2) {
      box(fabric, x, 3.413, 1.067, w + 0.294, 0.116, 1.784, 4, -0.677)
      box(fabric, x, 2.917, 1.925, w + 0.285, 0.334, 0.074, 4)
    }
    mesh.fine = true
    for (let k = -2; k <= 2; k++) box(s ? frame : iron, x + (w * k) / 5, 1.743, 0.264, 0.055, 3.335, 0.072)
    for (const d of [-1, 1]) {
      box(trim, x + d * (w * 0.5 + 0.223), 1.871, 0.211, 0.251, 3.731, 0.322)
      box(trim, x + d * (w * 0.5 + 0.223), 3.663, 0.243, 0.46, 0.257, 0.421)
      if (!s) box(0xc79a51, d * 0.132, 1.18, 0.336, 0.049, 0.563, 0.096)
      if (s && style !== 2) box(iron, x + d * w * 0.447, 2.86, 1.093, 0.044, 0.048, 1.611, 2, 0.367)
    }
    mesh.fine = false
  }
  const roof = (
    col: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    k = 0,
    slope = 0,
  ) => box(col, x, y + height, z, w, h, d, k, slope)
  if (!corner) {
    for (const s of [-1, 1]) roof(trim, s * (edge - 0.139), 0.392, -depth / 2, 0.148, 0.755, depth)
    roof(hue, 0, 0.394, -depth + 0.113, width, 0.804, 0.184)
    const x = (rng() - 0.5) * 8,
      z = -8.577 - 3 * rng(),
      r = 2.231 + 0.97 * rng()
    roof(hue, x, r / 2, z, 4.42, r, 5.12)
    roof(cream, x, r, z, 4.83, 0.177, 5.444)
    roof(frame, x - 0.71, 1.16, z + 2.605, 1.224, 2.16, 0.095, 5)
    roof(glass, x + 1.123, 1.517, z + 2.601, 1.291, 0.811, 0.12, 1)
    const deck = x > 0 ? -4.419 : 4.419
    // The service stair, roof light and the inhabited terrace each have a
    // separate footprint. Keep the large furniture visible in the distance.
    if (id % 4 === 0 || id % 4 === 3) {
      for (const end of [-1, 1]) {
        roof(frame, deck + end * 2.214, 2.506, -12.73, 0.111, 0.179, 4.04)
        for (const back of [-1, 1])
          roof(frame, deck + end * 2.17, 1.258, -12.73 + back * 1.82, 0.128, 2.566, 0.136)
      }
      for (let k = 0; k <= 8; k++) roof(frame, deck, 2.51, -14.617 + 0.47 * k, 4.644, 0.148, 0.138)
      const canopy = canvas[(id + 1) % canvas.length]
      for (let k = 0; k < 5; k++)
        roof(canopy, deck - 1.768 + 0.884 * k, 2.451, -12.73, 0.865, 0.04, 3.855, 4, 0.116)
      roof(cream, deck, 0.769, -12.73, 2.192, 0.103, 1.066)
      roof(iron, deck, 0.363, -12.73, 0.115, 0.733, 0.118, 2)
    } else {
      for (let j = 0; j < 3; j++) {
        const panel = deck + (j - 1) * 1.607
        roof(iron, panel, 0.54, -13.12, 1.55, 0.078, 2.885, 2, 0.869)
        roof(0x34495a, panel, 0.59, -13.12, 1.459, 0.055, 2.78, 1, 0.847)
        mesh.fine = true
        for (const s of [-1, 1]) roof(iron, panel + 0.622 * s, 0.417, -11.896, 0.064, 0.867, 0.066, 2)
        for (let k = 0; k < 6; k++)
          roof(0x7f939a, panel, 0.626 + (k - 2.5) * 0.122, -13.12 + (k - 2.5) * 0.404, 1.458, 0.019, 0.018, 2)
        mesh.fine = false
      }
    }
    mesh.fine = true
    for (const sign of [-1, 1]) {
      const x0 = deck + sign * 1.481
      roof(clay, x0, 0.375, -10.116, 1.284, 0.708, 0.523)
      roof(0x514439, x0, 0.747, -10.116, 1.171, 0.062, 0.442)
      for (let i = 0; i < 4; i++) {
        const dx = x0 + (i - 1.5) * 0.275
        const h = 0.31 + 0.414 * rng()
        mesh.drum([0x566732, 0x656f3a, 0x606535][i % 3], dx, height + 0.754, -10.116, 0.071, h, 0.206, 5)
        mesh.drum(0x798541, dx, height + 0.754 + h, -10.116, 0.206, 0.15, 0.026, 5)
      }
    }
    roof(0xcdc8bb, x + 1.072, r + 0.476, z - 0.247, 1.182, 0.776, 0.597)
    roof(0x637077, x + 1.082, r + 0.479, z + 0.071, 0.881, 0.589, 0.04, 5)
    for (const side of [-1, 1])
      roof(iron, x + 1.072 + side * 0.387, r + 0.128, z - 0.247, 0.073, 0.131, 0.864, 2)
    if (id % 3 === 0) {
      for (const side of [-1, 1]) roof(iron, deck + side * 2.273, 1.047, -7.29, 0.056, 2.096, 0.055, 2)
      for (let i = 0; i < 4; i++) {
        const span = 4.546 / 4
        const p = (u: number, v: number): XYZ => [
          deck - 2.273 + (i + u) * span,
          height + 2.034 - 0.119 * Math.sin(((i + u) * PI) / 4) - v,
          -7.29 + 0.318 * v + 0.075 * Math.cos(u * PI * 3.83),
        ]
        mesh.quad([p(0, 0), p(1, 0), p(1, 0.018), p(0, 0.018)], iron, 2)
        const fabric = [0xebddc6, 0x85a5a8, 0xcb7658, 0xefe1cf][i]
        const fall = 0.71 + 0.763 * rng()
        for (let k = 0; k < 6; k++) {
          const u = 0.074 + 0.138 * k
          mesh.quad([p(u, 0.016), p(u + 0.138, 0.016), p(u + 0.138, fall), p(u, fall)], fabric)
        }
      }
    }
    mesh.fine = false
    if (id % 3 !== 0) {
      const u = x > 0 ? -4.415 : 4.415
      roof(trim, u, 0.442, -7.246, 3.07, 0.832, 4.691)
      for (const s of [-1, 1]) {
        roof(0x91a0a3, u, 1.276, -7.246 + s * 1.123, 3.22, 0.113, 2.262, 1, -s * 0.871)
        for (let k = -2; k <= 2; k++)
          roof(iron, u + 0.734 * k, 1.356, -7.246 + s * 1.123, 0.046, 0.046, 2.312, 2, -s * 0.876)
      }
    }
    // Rear galleries face the inner courtyard.
    for (let i = 0; i < floors; i++) {
      roof(trim, 0, -(i + 1) * step, -depth - 0.245, width, 0.156, 0.613)
      for (let j = -2; j <= 2; j++)
        roof(
          panes[(j + i + 2) % 6],
          j * 3.114,
          -(i + 1) * step + 1.345,
          -depth - 0.06,
          1.693,
          2.339,
          0.157,
          1,
        )
    }
    if (id % 2) {
      const mx = x - 1.021
      roof(iron, mx, r + 2.321, z, 0.058, 4.649, 0.053, 2)
      roof(iron, mx, r + 4.137, z, 2.261, 0.049, 0.049, 2)
      for (let k = 0; k < 7; k++)
        roof(iron, mx + 0.319 * k - 0.969, r + 4.134, z, 0.026, 0.027, 0.596 + k * 0.116, 2)
    }
  } else if (id % 3 !== 1) {
    mesh.drum(hue, 0, height, -3.356, 2.106, 2.124)
    mesh.drum(trim, 0, height + 2.124, -3.356, 2.374, 0.22)
    mesh.drum(style === 0 ? 0x52847c : clay, 0, height + 2.344, -3.356, 2.351, 1.664, 1.01)
    mesh.drum(iron, 0, height + 4.008, -3.356, 1.01, 1.077, 0.141)
    mesh.drum(iron, 0, height + 5.085, -3.356, 0.046, 1.784, 0.031, 6)
  }
  for (let k = 0; k < (corner ? 1 : 3); k++) {
    const x = corner ? -3.66 : (k - 1) * 5.786 + rng() - 0.5,
      z = -1.33 - rng() * (corner ? 1 : 3.2),
      h = 0.826 + rng() * 1.269
    roof(id % 2 ? trim : hue, x, h / 2, z, 1.15, h, 0.641)
    roof(cream, x, h, z, 1.287, 0.119, 0.755)
    for (const s of [-1, 1]) {
      mesh.drum(clay, x + s * 0.288, height + h, z, 0.162, 0.474, 0.128, 7)
      mesh.drum(iron, x + s * 0.288, height + h + 0.476, z, 0.192, 0.085, 0.178, 7)
    }
  }
  return mesh.geometry('Eixample / ' + (corner ? 'Eckhaus ' : 'Wohnhaus ') + id)
}

const distant = palette.map((color) => new T.MeshStandardMaterial({ color, name: 'stucco' }))
const roofs = [0x984c30, 0xac694c, 0xbf8b75, 0xb98d70, 0xa98e78, 0xa86a50]
/** The pavement follows the cut corners of the block, edged with a granite kerb. */
let slab: T.BufferGeometry
function pavement(f: Fabric, m: Palette, X: number, Z: number) {
  const half = 56.5,
    cut = 42.9
  const corners = [[cut, -half], [half, -cut], [half, cut], [cut, half], [-cut, half], [-half, cut], [-half, -cut], [-cut, -half]]
  if (!slab!) {
    slab = closedStone(new T.Shape(corners.map(([x, y]) => new T.Vector2(x, y))), 0.167).rotateX(-PI / 2)
    slab.name = 'Eixample / Gehweg'
  }
  f.add(m.pavers, slab, [X, -0.2315, Z])
  corners.forEach(([x, z], i) => {
    const [u, v] = corners[(i + 1) % 8]
    f.box(m.granite, [X + (x + u) / 2, -0.143, Z + (z + v) / 2], [Math.hypot(u - x, v - z) + 0.09, 0.17, 0.24], -Math.atan2(v - z, u - x))
  })
}
export function* eixample(f: Fabric, m: Palette) {
  // Build façades during the neighbourhood pass, after the sculpture
  // workers have started. Each house is a safe point to yield for input.
  const homes: T.BufferGeometry[] = []
  const chamfers: T.BufferGeometry[] = []
  for (let i = 0; i < palette.length; i++) {
    homes.push(residence(i))
    yield
  }
  for (let i = 0; i < 6; i++) {
    chamfers.push(residence(i * 2 + 1, true))
    yield
  }
  yield* city(f, town)
  const rng = seed(441)
  for (let i = -1; i <= 1; i++)
    for (let j = -1; j <= 1; j++) {
      if (i === 0 && j === 0) continue
      const X = i * 123 + Math.sign(i) * (j === 0 ? 49 : 0),
        Z = -45 + j * 134
      f.bounds.polygon(
        [
          [X - 41, Z - 52],
          [X + 41, Z - 52],
          [X + 52, Z - 41],
          [X + 52, Z + 41],
          [X + 41, Z + 52],
          [X - 41, Z + 52],
          [X - 52, Z + 41],
          [X - 52, Z - 41],
        ],
        { style: 0, height: 16.7 },
      )
      pavement(f, m, X, Z)
      courtyard(f, m, X, Z, seed(i * 931 + j * 47))
      for (let k = 0; k < 4; k++) {
        const angle = (k * PI) / 2,
          s = sin(angle),
          c = cos(angle)
        const at = (u: number, y: number, d: number): XYZ => [X + c * u + s * d, y, Z - s * u + c * d]

        for (let t = -4; t <= 4; t++) {
          const h = 4 + rng() * 3,
            [x, , z] = at(t * 10, 0, 55)
          standingTree(f, m, x, 0, z, Math.max(5, h + 0.6), Math.floor(h * 97) % 3)
          f.solid(x, z, 0.416, 0.416)
          f.box(m.granite, [x, -0.041, z], [1.34, 0.286, 1.34])
          f.box(m.litter, [x, 0.097, z], [1.113, 0.056, 1.113])
        }
        const traffic = seed(129 * i + 745 * j + 313 * k)
        for (let t = -6; t <= 6; t++) {
          const u = 6.154 * t
          if (traffic() > 0.62 || t === 0) continue
          const spot = at(u, -0.118, 58.01)
          if (Math.abs(spot[0]) < 10 || Math.abs(spot[2] + 60) < 6.843) continue
          const model = vehicles[Math.floor(traffic() * vehicles.length)]
          const turn = angle + (traffic() > 0.5 ? PI : 0)
          if (!parkingSpace(f, spot[0], spot[2], turn)) continue
          f.add(town, model, spot, [1, 1, 1], turn)
          f.solid(
            spot[0],
            spot[2],
            4.57 * Math.abs(c) + 1.79 * Math.abs(s),
            4.57 * Math.abs(s) + 1.79 * Math.abs(c),
          )
        }
        for (const t of [-34.47, -14.48, 14.48, 34.47]) {
          const [x, , z] = at(t, 0, 55.625)
          f.line(m.iron, [x, -0.1, z], [x, 6.5, z], 0.073)
          f.line(m.iron, [x, 6.5, z], at(t, 6.847, 57.241), 0.062)
          f.box(m.iron, at(t, 6.84, 57.532), [0.472, 0.12, 1.062], angle)
          f.box(m.ivory, at(t, 6.73, 57.536), [0.351, 0.109, 0.772], angle)
          f.solid(x, z, 0.192, 0.192)
        }
        let last = -1
        for (let t = -2; t <= 2; t++) {
          let type = Math.floor(rng() * homes.length)
          if (type === last) type = (type + 5) % homes.length
          last = type
          f.add(town, homes[type], at(t * 16.4, 0, 52), [1, 1, 1], angle)
          const [x, , z] = at(t * 16.4, 0, 44)
          f.solid(x, z, 16.4 * Math.abs(c) + 16 * Math.abs(s), 16.4 * Math.abs(s) + 16 * Math.abs(c))
        }
        const corner = chamfers[Math.floor(rng() * chamfers.length)]
        f.add(
          town,
          i === 1 && j === 0 && k === 3 ? residence(14, true) : corner,
          at(46.5, 0, 46.5),
          [1, 1, 1],
          angle + PI / 4,
        )
        for (let n = 0; n < 11; n++) {
          const [x, , z] = at(41.5 + n, 0, 46.5 - n * 0.5)
          f.solid(x, z, Math.abs(c) + Math.abs(s) * (11 - n), Math.abs(s) + Math.abs(c) * (11 - n))
        }
      }
      yield
    }
  streets(f, m)
}

function courtyard(
  f: Fabric,
  m: Palette,
  X: number,
  Z: number,
  rng: () => number,
) {
  const offset = (rng() - 0.5) * 19
  const garden = 23.21
  const tops = new Lot()
  f.box(m.grass, [X + offset, -0.047, Z], [garden * 1.73, 0.176, garden * 2.19])
  for (let i = 0; i < 23; i++) {
    const x = X + offset + (rng() - 0.5) * garden * 1.536,
      z = Z + (rng() - 0.5) * garden * 1.877
    const h = 3.74 + rng() * 6.79
    standingTree(f, m, x, 0, z, Math.max(4, h * 0.95), i % 3)
    f.solid(x, z, 0.34, 0.34)
  }
  for (let k = 0; k < 4; k++) {
    const a = PI * k * 0.5,
      c = cos(a),
      s = sin(a)
    for (let n = 0; n < 4; n++) {
      if (rng() < 0.19) continue
      const u = (n - 1.5) * 15.812,
        v = 26.12 + rng() * 2.5
      const at = (l: number, h: number, d: number): XYZ => [
        X + c * (l + u) + s * (d + v),
        h,
        Z - s * (l + u) + c * (d + v),
      ]
      const h = 3.63 + rng() ** 2 * 11.821,
        w = 12.32 + rng() * 3.12,
        d = 10.22 + 3.771 * rng()
      const wall = distant[Math.floor(12 * rng())]
      f.box(wall, at(0, h * 0.5, 0), [w, h, d], a, true)
      const clayTone = roofs[Math.floor(rng() * 6)]
      const pitched = n !== 1 && k % 2 === 1
      if (pitched) {
        // A low saddle roof of pantiles with overhanging eaves.
        const e = w / 2 + 0.3,
          g = d / 2 + 0.45,
          top = h + 0.27 * d
        for (const s of [-1, 1]) {
          tops.quad([at(-e * s, h - 0.1, g * s), at(e * s, h - 0.1, g * s), at(e * s, top, 0), at(-e * s, top, 0)], clayTone, 3)
          tops.quad([at(-e * s, h - 0.24, g * s), at(e * s, h - 0.24, g * s), at(e * s, h - 0.1, g * s), at(-e * s, h - 0.1, g * s)], cream)
          tops.quad([at((w / 2) * s, h, (d / 2) * s), at((w / 2) * s, h, (-d / 2) * s), at((w / 2) * s, top - 0.12, 0), at((w / 2) * s, top - 0.12, 0)], 0xd3c5b6)
        }
      } else {
        // Flat tiled terrace behind a plastered parapet.
        const p = w / 2,
          q = d / 2
        tops.quad([at(-p, h + 0.04, q), at(p, h + 0.04, q), at(p, h + 0.04, -q), at(-p, h + 0.04, -q)], clayTone, 3)
        for (const s of [-1, 1]) {
          const [wide, deep] = k % 2 ? [0.2, w + 0.2] : [w + 0.2, 0.2]
          const [x, , z] = at(0, 0, q * s)
          tops.box(cream, x, h + 0.36, z, wide, 0.72, deep)
          const [X1, , Z1] = at(p * s, 0, 0)
          const [thin, long] = k % 2 ? [d + 0.2, 0.2] : [0.2, d + 0.2]
          tops.box(cream, X1, h + 0.36, Z1, thin, 0.72, long)
        }
      }
      if (n === 1) {
        f.box(m.blocks, at(-2.633, h + 1.324, -0.328), [4.321, 2.592, 3.344], a)
        f.box(m.ivory, at(-2.633, h + 2.624, -0.328), [4.512, 0.151, 3.713], a)
      }
      if (k % 2 === 0 && n !== 1)
        for (let j = -1; j <= 1; j++)
          f.box(m.granite, at(j * 3.422, h + 0.481, -0.66), [2.311, 0.671, 6.836], a)
    }
  }
  f.add(town, tops.geometry('Innenhof / Dächer ' + X + ' ' + Z), [0, 0, 0])
}
// Some parking strips at the edge of the original blocks extend into
// adjacent avenues. Test the bumper ends too before adding a second car.
function parkingSpace(f: Fabric, x: number, z: number, turn: number) {
  return [-2.2, -1.35, 0, 1.35, 2.2].every((u) => !lawnAt(x + u * cos(turn), z - u * sin(turn), -1.2) && (Math.abs(u) > 2 || f.bounds.clear(x + u * cos(turn), z - u * sin(turn), 1.015)))
}

const vehicles = carPaint.slice(0, -1).map((colour, i) => car(colour, i))
const cab = car(carPaint[vehicles.length], vehicles.length, true)
export const fleet = { material: town, models: [...vehicles, cab] }

// Align every parking strip with the curb of the walkable block. Leave
// both transept crossings and the processional approach unobstructed.
function streets(f: Fabric, m: Palette) {
  const lines = new Lot(),
    markings = new Markings(),
    rng = seed(142718)
  const faded = 0xdfdbca,
    ochre = 0xd9aa47,
    blue = 0x567b90
  function segment(x: number, z: number, span: number, turn: boolean, median: boolean, paint: number) {
    const orient = turn ? PI / 2 : 0
    const p = (u: number, v: number, y: number): XYZ => (turn ? [x + v, y, z - u] : [x + u, y, z + v])
    function line(u: number, v: number, length: number, w: number, c = faded, y?: number) {
      const l = length * 0.5,
        r = 0.5 * w
      if (y === undefined) {
        const [X, , Z] = p(u, v, 0)
        return markings.stripe(X, Z, turn ? w : length, turn ? length : w, c === blue ? 'blue' : c === ochre ? 'yellow' : 'white')
      }
      lines.quad([p(u - l, v + r, y), p(u + l, v + r, y), p(u + l, v - r, y), p(u - l, v - r, y)], c)
    }
    // A single line of T marks per parking lane. Gaps between strips
    // are the through lanes, including the bend where the grids meet.
    for (const s of [-1, 1]) {
      const stop = span / 2
      const n = Math.floor(span / 6.154)
      const pitch = span / n
      if (!turn) {
        line(0, 4.048 * s, span, 0.174, paint)
        for (let j = 0; j <= n; j++) {
          const u = j * pitch - stop
          line(u, 5.161 * s, 0.139, 1.89, paint)
          if (j > 0 && median && rng() > 0.523) {
            const [X, , Z] = p(u - pitch * 0.5, 5.266 * s, 0)
            vehicle(X, Z, orient + (s === 1 ? PI : 0), rng() < 0.247)
          }
        }
      }
      for (let j = -stop + 3; j < stop - 2.4; j += 6.128) {
        if (median || s > 0) line(j, median ? 1.431 * s : 0, 2.826, 0.162)
      }
      if (!turn) {
        for (let j = -2; j < 7; j++) line((stop + 1.71) * s, -2.806 + j * 1.403, 2.47, 0.627)
        line((stop - 0.544) * s, -2.813 * s, 0.466, 2.483)
      }
    }
    if (median) {
      line(0, 0, span, 2.514, 0xc7b9a3, -0.039)
      line(0, 0, span - 0.271, 2.106, 0x69653d, 0.009)
      for (let t = 4; t < span - 2; t += 11.821) {
        const [X, , Z] = p(t - span / 2, 0, 0)
        tree(X, Z)
      }
    }
    // Everything is parked. Nobody drives here, so nothing stands in the lanes.
    if (turn) return
    for (let j = 3.229; j < span - 2; j += 6.154) {
      if (rng() < 0.45) continue
      const s = rng() > 0.5 ? 1 : -1
      const [X, , Z] = p(j - span / 2, s * 5.266, 0)
      vehicle(X, Z, orient + (s > 0 ? PI : 0), rng() < 0.311)
    }
  }
  function tree(x: number, z: number) {
    const h = 5.457 + rng() * 3.16
    f.box(m.granite, [x, -0.048, z], [1.947, 0.206, 1.983])
    f.box(m.litter, [x, 0.067, z], [1.568, 0.048, 1.581])
    standingTree(f, m, x, 0.05, z, h, Math.floor(rng() * 3))
    f.solid(x, z, 0.516, 0.516)
  }
  function vehicle(x: number, z: number, turn: number, taxi: boolean) {
    const model = taxi ? cab : vehicles[Math.floor(rng() * vehicles.length)]
    if (!parkingSpace(f, x, z, turn)) return
    f.add(town, model, [x, -0.121, z], [1, 1, 1], turn)
    const s = Math.abs(sin(turn)),
      c = Math.abs(cos(turn))
    f.solid(x, z, 4.532 * c + 1.804 * s, 4.532 * s + 1.804 * c)
  }
  // Long east–west avenues flanking the two squares.
  for (const s of [-1, 1]) {
    for (const z of [-116.503, 24.751]) {
      segment(s * 80.593, z, 45.5, false, false, ochre)
      segment(s * 143.177, z, 43.39, false, false, blue)
      segment(s * 206.178, z, 42.21, false, false, faded)
      segment(s * 280.61, z, 65.364, false, false, blue)
    }
    // The next two garden medians break the otherwise wide strips
    // between the first eight blocks and the rest of the district.
    for (const z of [-245.437, 155.782]) {
      segment(s * 123.26, z, 80.2, false, true, blue)
      segment(s * 246.26, z, 80.2, false, true, blue)
    }
    for (const z of [-179, 89]) segment(s * 61.515, z, 76.44, true, false, faded)
    for (const z of [-84, -20]) {
      for (const offset of [-2.53, 2.53]) {
        const x = 48.826 * s + offset
        vehicle(x, z + (offset < 0 ? -3.617 : 2.812), offset < 0 ? PI / 2 : -PI / 2, rng() < 0.55)
      }
    }
    for (let k = 0; k < 6; k++) {
      const x = s * (57.08 + k * 9.465)
      tree(x, -103.29)
      tree(x, 12.483)
    }
    for (const z of [-116.47, 24.873]) {
      for (let i = 0; i < 4; i++) {
        const x = s * (14.914 + i * 6.14)
        if (i !== 1) vehicle(x, z + (i === 3 ? -2.286 : 2.297), i === 3 ? PI : 0, i === 2)
      }
    }
  }
  for (const z of [-245.437, 155.782]) segment(0, z, 80.2, false, true, blue)
  f.add(town, lines.geometry('Straße / Mittelstreifen'), [0, 0, 0])
  markings.lay(f, m, 'Markierungen')
}
