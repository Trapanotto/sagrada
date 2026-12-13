import * as T from 'three'
import type { XYZ } from './fabric'

export const iron = 0x303536,
  lime = 0xd6c7ad,
  sill = 0xc2b29c,
  brass = 0xb68b4c,
  oak = 0x65412d,
  shade = 0x271d1b
export const colours = [
  0xc8ae91, 0xdec49a, 0xc5b7a4, 0xd39873, 0xa99785, 0xe4cbab, 0xae7760, 0xb1aea1, 0xcdaf8c,
]
export const cloth = [0x436450, 0x933e29, 0x365861, 0xb58a57, 0x623e43, 0x344046]
export const frames = [0x31463f, 0x695244, 0x463324, 0x414949, 0x39555c, 0x625444]
const pigment = new Map<number, T.Color>()

// A complete shop or upper-level bay is a single mesh. All parts use
// per-vertex linear colour and one continuous chart on each face.
export class Kit {
  constructor(private freestanding = false) {}
  private xyz: number[] = []
  private uv: number[] = []
  private rgb: number[] = []
  private index: number[] = []

  protected quad(a: XYZ, b: XYZ, c: XYZ, d: XYZ, color: number, kind: number, u = 0, v = 0, w = 1, h = 1) {
    const n = this.xyz.length / 3
    this.xyz.push(...a, ...b, ...c, ...d)
    let tone = pigment.get(color)
    if (!tone) pigment.set(color, (tone = new T.Color(color)))
    for (let j = 0; j < 4; j++) this.rgb.push(tone.r, tone.g, tone.b)
    const x = kind * 2 + u
    this.uv.push(x, v, x + w, v, x + w, v + h, x, v + h)
    this.index.push(n, n + 1, n + 2, n, n + 2, n + 3)
  }

  pane(x: number, y: number, z: number, w: number, h: number, kind: number, color = 0x25303a) {
    this.quad(
      [x - w / 2, y - h / 2, z],
      [x + w / 2, y - h / 2, z],
      [x + w / 2, y + h / 2, z],
      [x - w / 2, y + h / 2, z],
      color,
      kind,
    )
  }

  sign(x: number, y: number, z: number, w: number, h: number, id: number, turn = 0) {
    const a = w * 0.5 * Math.cos(turn),
      b = w * 0.5 * Math.sin(turn)
    this.quad(
      [x - a, y - h / 2, z + b],
      [x + a, y - h / 2, z - b],
      [x + a, y + h / 2, z - b],
      [x - a, y + h / 2, z + b],
      0xffffff,
      5,
      (id % 4) * 0.25 + 0.003,
      1 - (Math.floor(id / 4) + 1) / 16 + 0.002,
      0.244,
      0.0585,
    )
  }

  box(color: number, x: number, y: number, z: number, w: number, h: number, d: number, kind = 0, tilt = 0) {
    const ca = Math.cos(tilt),
      sa = Math.sin(tilt)
    const p = (i: number, j: number, k: number): XYZ => [
      x + (i * w) / 2,
      y + (j * h * ca - k * d * sa) / 2,
      z + (k * d * ca + j * h * sa) / 2,
    ]
    const a = p(-1, -1, 1),
      b = p(1, -1, 1),
      c = p(1, 1, 1),
      e = p(-1, 1, 1)
    const f = p(-1, -1, -1),
      g = p(1, -1, -1),
      l = p(1, 1, -1),
      m = p(-1, 1, -1)
    this.quad(a, b, c, e, color, kind)
    this.quad(f, a, e, m, color, kind)
    this.quad(b, g, l, c, color, kind)
    this.quad(e, c, l, m, color, kind)
    this.quad(f, g, b, a, color, kind)
    if (this.freestanding || z > d / 2 || tilt) this.quad(g, f, m, l, color, kind)
  }

  // Tapered hexagonal profiles for bottles, terracotta pots and finials.
  profile(
    color: number,
    x: number,
    y: number,
    z: number,
    r: number,
    u: number,
    h: number,
    kind = 0,
    sides = 6,
  ) {
    const at = (i: number, top: boolean): XYZ => {
      const a = (2 * Math.PI * i) / sides
      return [x + Math.cos(a) * (top ? u : r), y + (top ? h : 0), z + Math.sin(a) * (top ? u : r)]
    }
    for (let i = 0; i < sides; i++)
      this.quad(at(i + 1, false), at(i, false), at(i, true), at(i + 1, true), color, kind)
  }

  frond(x: number, y: number, z: number, colour: number, angle: number, length: number, height: number) {
    const c = Math.cos(angle),
      s = Math.sin(angle),
      width = length * 0.246
    const tip: XYZ = [x + c * length, y + height, z + s * length]
    this.quad(
      [x, y, z],
      [x + c * length * 0.59 - s * width, y + height * 0.82, z + s * length * 0.59 + c * width],
      tip,
      [x + c * length * 0.59 + s * width, y + height * 0.82, z + s * length * 0.59 - c * width],
      colour,
      0,
    )
  }

  geometry(label: string) {
    const g = new T.BufferGeometry()
    g.name = 'Barcelona / ' + label
    g.setAttribute('position', new T.Float32BufferAttribute(this.xyz, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.rgb, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    g.setIndex(this.index)
    g.computeVertexNormals()
    g.computeBoundingSphere()
    return g
  }
}

// A retractable striped canvas carried by two hinged arms. The scalloped
// valance hangs free at the outer edge and casts a separate shadow.
export function awning(
  g: Kit,
  x: number,
  y: number,
  z: number,
  width: number,
  length: number,
  tone: number,
  striped: boolean,
) {
  const tilt = 0.332
  const height = length * Math.sin(tilt),
    reach = length * Math.cos(tilt)
  const count = striped ? Math.round(width / 0.26) | 1 : 1
  const step = width / count
  const bottom = y - height
  g.box(iron, x, y, z, width + 0.087, 0.09, 0.154, 1)
  for (let i = 0; i < count; i++) {
    const u = x + (i - (count - 1) / 2) * step
    const color = i % 2 === 0 ? tone : 0xf0e2bf
    g.box(color, u, y - height / 2, z + reach / 2, step, 0.029, length, 3, tilt)
    g.box(color, u, bottom - 0.09, z + reach, step, 0.18, 0.024, 3)
  }
  for (const side of [-1, 1]) {
    const edge = x + side * width * 0.457
    g.box(iron, edge, y - height * 0.59, z + reach * 0.228, 0.041, 0.046, reach * 0.566, 1, 0.43)
    g.box(iron, edge, y - height * 0.949, z + reach * 0.728, 0.041, 0.046, reach * 0.531, 1, 0.038)
    g.box(iron, edge, y - 0.119, z, 0.06, 0.32, 0.088, 1)
  }
  g.box(iron, x, bottom - 0.028, z + reach - 0.045, width + 0.068, 0.043, 0.043, 1)
}
