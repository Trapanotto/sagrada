import * as T from 'three'
import type { Fabric, XYZ } from './fabric'
import { apse, barriers, ribs } from './below'
import type { Point } from './ground'

const { PI, sin, cos } = Math
const tau = PI * 2

export interface CryptCtx {
  f: Fabric
  sheet: T.BufferGeometry
  tube: T.BufferGeometry
  ring: T.BufferGeometry
  box: (c: number, p: XYZ, size: XYZ, rot?: number, kind?: number) => void
  rod: (c: number, p: XYZ, q: XYZ, r: number, k?: number) => void
  ball: (c: number, p: XYZ, size: XYZ, k?: number) => void
  disc: (c: number, p: XYZ, r: number, h: number, k?: number) => void
  halo: (p: XYZ, r: number, yaw?: number) => void
  curve: (c: number, a: XYZ, b: XYZ, m: XYZ, r: number, k?: number) => void
  tile: (c: number, p: XYZ, w: number, h: number, yaw: number, k: number) => void
  lamp: (x: number, y: number, z: number, r?: number) => void
  cross: (x: number, y: number, z: number, s: number) => void
  arch: (a: Point, b: Point, y: number, rise: number, r: number, c?: number) => void
  letter: (title: string, line: string, x: number, y: number, z: number, w: number, a?: number, base?: string) => void
  pigment: (c: number, kind?: number) => T.MeshStandardMaterial
  saint: (x: number, y: number, z: number, s: number, c: number, yaw?: number) => void
  random: () => number
}

const cream = 0xeed6ab,
  sand = 0xc8a57e,
  stone = 0xab947e,
  ivory = 0xffedc9,
  oak = 0x784426,
  dark = 0x40261c,
  iron = 0x282832,
  brass = 0xd69b48,
  velvet = 0x7a1f24,
  flame = 0xffc04d

function makeCanvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return [c, c.getContext('2d')!] as const
}

function panel(ctx: CryptCtx, canvas: HTMLCanvasElement, p: XYZ, w: number, h: number, yaw = 0, k = 7) {
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const mat = new T.MeshStandardMaterial({ name: 'sublevel', map, roughness: k })
  ctx.f.add(mat, ctx.sheet, p, [w, h, 1], yaw)
}

function altarpieceCanvas(title: string, accent: string, bgA: string, bgB: string, motif: 'holy' | 'cross' | 'lilies' | 'star') {
  const [c, g] = makeCanvas(512, 768)
  const grad = g.createLinearGradient(0, 0, 0, 768)
  grad.addColorStop(0, bgA)
  grad.addColorStop(1, bgB)
  g.fillStyle = grad
  g.fillRect(0, 0, 512, 768)
  // Pointed Gothic gold border arch
  g.strokeStyle = '#e5bf69'
  g.lineWidth = 14
  g.beginPath()
  g.moveTo(28, 740)
  g.lineTo(28, 260)
  g.quadraticCurveTo(28, 60, 256, 30)
  g.quadraticCurveTo(484, 60, 484, 260)
  g.lineTo(484, 740)
  g.closePath()
  g.stroke()
  // Golden sunburst halo
  const rx = 256,
    ry = 270
  g.save()
  g.translate(rx, ry)
  g.strokeStyle = 'rgba(245, 209, 118, 0.55)'
  g.lineWidth = 5
  for (let i = 0; i < 24; i++) {
    const a = (i * tau) / 24
    const len = i % 2 === 0 ? 155 : 112
    g.beginPath()
    g.moveTo(Math.cos(a) * 44, Math.sin(a) * 44)
    g.lineTo(Math.cos(a) * len, Math.sin(a) * len)
    g.stroke()
  }
  g.fillStyle = accent
  g.beginPath()
  g.arc(0, 0, 58, 0, tau)
  g.fill()
  g.strokeStyle = '#f8df93'
  g.lineWidth = 6
  g.stroke()
  // Central symbolic iconography
  g.fillStyle = '#fff0c8'
  if (motif === 'cross') {
    g.fillRect(-10, -88, 20, 176)
    g.fillRect(-60, -32, 120, 18)
  } else if (motif === 'star') {
    g.beginPath()
    for (let i = 0; i < 16; i++) {
      const r = i % 2 === 0 ? 78 : 30
      const a = (i * PI) / 8 - PI / 2
      if (i === 0) g.moveTo(Math.cos(a) * r, Math.sin(a) * r)
      else g.lineTo(Math.cos(a) * r, Math.sin(a) * r)
    }
    g.closePath()
    g.fill()
  } else {
    g.strokeStyle = '#fff0c8'
    g.lineWidth = 7
    g.beginPath()
    g.moveTo(0, 120)
    g.lineTo(0, -30)
    g.stroke()
    for (const s of [-1, 0, 1]) {
      g.beginPath()
      g.ellipse(s * 24, -22 + Math.abs(s) * 14, 16, 36, s * 0.45, 0, tau)
      g.fill()
    }
  }
  g.restore()
  // Stylized robed figure silhouette below
  g.fillStyle = 'rgba(24, 16, 14, 0.25)'
  g.beginPath()
  g.moveTo(160, 620)
  g.quadraticCurveTo(256, 340, 352, 620)
  g.closePath()
  g.fill()
  // Title ribbon at bottom
  g.fillStyle = '#241813'
  g.fillRect(46, 636, 420, 86)
  g.strokeStyle = '#d9b15e'
  g.lineWidth = 4
  g.strokeRect(46, 636, 420, 86)
  g.fillStyle = '#f8e6bd'
  g.font = 'bold 34px Georgia, serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(title, 256, 679, 390)
  return c
}

function antependiumCanvas(symbol: string) {
  const [c, g] = makeCanvas(768, 256)
  g.fillStyle = '#731d22'
  g.fillRect(0, 0, 768, 256)
  g.strokeStyle = '#e0b85c'
  g.lineWidth = 10
  g.strokeRect(18, 18, 732, 220)
  g.lineWidth = 3
  g.strokeRect(34, 34, 700, 188)
  // Central gold medallion
  g.strokeStyle = '#f3d17a'
  g.lineWidth = 6
  g.beginPath()
  g.arc(384, 128, 72, 0, tau)
  g.stroke()
  g.fillStyle = '#f8e1a2'
  g.font = 'bold 58px Georgia, serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(symbol, 384, 132)
  // Flanked crosses
  for (const x of [150, 618]) {
    g.fillStyle = '#e0b85c'
    g.fillRect(x - 6, 78, 12, 100)
    g.fillRect(x - 32, 106, 64, 12)
  }
  return c
}

function gaudiSlabCanvas(isGaudi: boolean) {
  const [c, g] = makeCanvas(768, 1024)
  g.fillStyle = '#2c2724'
  g.fillRect(0, 0, 768, 1024)
  g.strokeStyle = '#d8b467'
  g.lineWidth = 10
  g.strokeRect(24, 24, 720, 976)
  g.lineWidth = 3
  g.strokeRect(44, 44, 680, 936)
  g.fillStyle = '#f5dea9'
  g.textAlign = 'center'
  g.font = '156px Georgia, serif'
  g.fillText('✝', 384, 265)
  g.font = 'bold 52px Georgia, serif'
  g.fillText(isGaudi ? 'ANTONIUS GAUDÍ' : 'JOSEP M. BOCABELLA', 384, 456, 620)
  g.font = '40px Georgia, serif'
  g.fillStyle = '#e3c37f'
  g.fillText(isGaudi ? 'CORNET · ARCHITECTUS' : 'I VERDAGUER', 384, 524, 600)
  g.font = '44px Georgia, serif'
  g.fillText(isGaudi ? '1852  ·  1926' : '1815  ·  1892', 384, 622)
  g.font = 'italic 36px Georgia, serif'
  g.fillStyle = '#f5dea9'
  g.fillText('R.  I.  P.', 384, 830)
  return c
}

function chandelier(ctx: CryptCtx, cx: number, y: number, cz: number, radius: number, candles: number) {
  // Horizontal wrought-iron & gilded brass corona de luz suspended from the vault boss above.
  const flat = new T.Quaternion().setFromEuler(new T.Euler(PI / 2, 0, 0))
  ctx.f.add(ctx.pigment(iron, 2), ctx.ring, [cx, y, cz], [radius * 0.96, radius * 0.96, radius], flat)
  ctx.f.add(ctx.pigment(brass, 2), ctx.ring, [cx, y + 0.055, cz], [radius, radius, radius * 1.15], flat)
  ctx.f.add(ctx.pigment(brass, 2), ctx.ring, [cx, y - 0.055, cz], [radius, radius, radius * 0.85], flat)
  // Upper crown ring & 4 suspension chains rising into the vault ceiling
  ctx.disc(brass, [cx, y + 1.18, cz], 0.14, 0.22, 2)
  for (let i = 0; i < 4; i++) {
    const a = (i * tau) / 4
    ctx.rod(iron, [cx + radius * cos(a), y + 0.05, cz + radius * sin(a)], [cx, y + 1.2, cz], 0.018, 2)
  }
  ctx.rod(brass, [cx, y + 1.2, cz], [cx, y + 2.4, cz], 0.028, 2)
  // Central brass pendant & candles around perimeter
  ctx.ball(brass, [cx, y - 0.14, cz], [0.09, 0.16, 0.09], 2)
  for (let i = 0; i < candles; i++) {
    const a = (i * tau) / candles
    const px = cx + radius * cos(a),
      pz = cz + radius * sin(a)
    ctx.disc(brass, [px, y + 0.07, pz], 0.075, 0.04, 2)
    ctx.disc(ivory, [px, y + 0.2, pz], 0.032, 0.22)
    ctx.ball(flame, [px, y + 0.36, pz], [0.028, 0.068, 0.028], 4)
  }
}

function lilyVase(ctx: CryptCtx, x: number, y: number, z: number) {
  ctx.disc(brass, [x, y + 0.16, z], 0.085, 0.32, 2)
  ctx.disc(brass, [x, y + 0.33, z], 0.115, 0.04, 2)
  for (let i = 0; i < 5; i++) {
    const a = (i * tau) / 5
    const tx = x + 0.12 * cos(a),
      tz = z + 0.12 * sin(a)
    ctx.rod(0x2e5c3b, [x, y + 0.32, z], [tx, y + 0.64 + (i % 2) * 0.08, tz], 0.012, 1)
    ctx.ball(0xf9f5eb, [tx, y + 0.67 + (i % 2) * 0.08, tz], [0.055, 0.045, 0.055], 0)
  }
}

const chapelMeta: [string, string, string, string, 'holy' | 'cross' | 'lilies' | 'star'][] = [
  ['Sant Pau', '#b88b35', '#2a3748', '#151c26', 'cross'],
  ['Santa Eulàlia', '#9b2e35', '#3d2833', '#1e141a', 'lilies'],
  ['Sant Jordi', '#b83228', '#2a2f3d', '#141720', 'cross'],
  ['Sant Josep', '#d1a23f', '#243a4d', '#13202c', 'lilies'],
  ['Anunciació', '#2d6296', '#21334d', '#121b2b', 'star'],
  ['Sagrat Cor', '#9c2429', '#3b1e23', '#1d1012', 'holy'],
  ['Montserrat', '#c99b38', '#283645', '#151d26', 'star'],
]

/** Builds the high-detail neo-Gothic crypt of the Sagrada Família at y = -10. */
export function buildCrypt(ctx: CryptCtx) {
  const { box, rod, ball, disc, curve, tile, arch, cross, letter, saint } = ctx
  const h = -10
  const mainAnte = antependiumCanvas('IHS')
  const chapelAnte = antependiumCanvas('M')
  const carmelArt = altarpieceCanvas('Mare de Déu del Carme', '#9b6e3c', '#2a3548', '#161b26', 'star')
  const cristArt = altarpieceCanvas('Sant Crist', '#7c2125', '#361f21', '#1a1012', 'cross')
  const mainCenterArt = altarpieceCanvas('Sagrada Família', '#c9963a', '#1e324a', '#101b29', 'holy')
  const mainWingArt = altarpieceCanvas('Àngels · Lilium', '#8c3135', '#293242', '#141a24', 'lilies')
  const gaudiSlab = gaudiSlabCanvas(true)
  const bocaSlab = gaudiSlabCanvas(false)

  // 1. Seven apse bays: stained glass with stone tracery, ribs & radial chandeliers
  for (const [i, a] of ribs.slice(0, -1).entries()) {
    const b = ribs[i + 1],
      m = (a + b) / 2
    const [x, z] = apse(m, 19.51),
      rot = -m
    const at = (u: number, y: number, v = 0): XYZ => [
      x + cos(m) * u - sin(m) * v,
      y,
      z + sin(m) * u + cos(m) * v,
    ]
    box(sand, at(0, -5.48, -0.21), [9.2, 9.07, 0.46], rot)
    for (const u of [-2, 0, 2]) {
      const high = u === 0 ? 4.98 : 4.17
      tile(0xffffff, at(u, -8.12 + high / 2, 0.063), 1.737, high, rot, 5)
      // Central gothic mullion & upper tracery rosette ring
      rod(cream, at(u, -8.15, 0.12), at(u, -8.12 + high - 0.95, 0.12), 0.048)
      ctx.halo(at(u, -8.12 + high - 1.0, 0.13), 0.34, rot)
      for (const side of [-1, 1]) {
        rod(cream, at(u + side * 0.884, -8.28, 0.14), at(u + side * 0.884, -8.12 + high - 1.25, 0.14), 0.104)
        curve(
          cream,
          at(u + side * 0.884, -8.12 + high - 1.25, 0.14),
          at(u, -8.12 + high, 0.14),
          at(u + side * 0.891, -8.12 + high - 0.51, 0.14),
          0.097,
        )
      }
      for (let j = 1; j <= 4; j++)
        rod(iron, at(u - 0.82, -8.12 + j * 0.71, 0.097), at(u + 0.82, -8.12 + j * 0.71, 0.097), 0.022)
      box(cream, at(u, -8.22, 0.18), [2.04, 0.2, 0.5], rot)
    }
    arch(apse(a, 16), apse(b, 16), -5.62, 3.47, 0.265)
    arch(apse(a, 10.85), apse(b, 10.85), -5.19, 2.97, 0.245)
    const crown = apse(m, 13.43)
    for (const p of [apse(a, 10.85), apse(b, 10.85), apse(a, 16), apse(b, 16)]) {
      curve(cream, [p[0], -5.36, p[1]], [crown[0], -1.88, crown[1]], [p[0], -2.1, p[1]], 0.108)
    }
    disc(brass, [crown[0], -1.96, crown[1]], 0.34, 0.24, 2)
    // Radial corona de luz chandelier suspended over each chapel bay
    const [u, v] = apse(m, 14.9)
    chandelier(ctx, u, -4.55, v, 0.92, 8)
  }
  // Grand central nave corona de luz chandelier
  chandelier(ctx, 0, -4.35, -78.8, 1.85, 12)

  // Vault ribs converging on the central apse boss
  for (const a of ribs) {
    const [x, z] = apse(a, 10.85)
    for (const t of [-0.135, 0, 0.135]) {
      const p: XYZ = [x + t * cos(a), -5.14, z + t * sin(a)]
      curve(t ? cream : sand, p, [0, -1.22, -79], [x, -1.18, z], t ? 0.1 : 0.19)
    }
    arch([x, z], apse(a, 16), -5.29, 3.32, 0.224)
  }
  for (let i = 0; i < 28; i++) {
    const a = (i * tau) / 28
    const r = 1.28
    ball(i % 2 ? brass : cream, [r * sin(a), -1.525, -79 + r * cos(a)], [0.21, 0.133, 0.225], 2)
  }
  for (const [r, y, c] of [
    [1.31, -1.27, cream],
    [1.19, -1.45, brass],
    [1.07, -1.547, 0x354f63],
    [0.36, -1.59, brass],
  ])
    disc(c, [0, y, -79], r, 0.13, 2)
  for (const x of [-18.9, -13, -8, -4, 4, 8, 13, 18.9]) {
    curve(cream, [x, -5.1, -68.44], [0, -1.27, -79], [x, -1.65, -69], 0.16)
  }

  // 2. Crypt barriers: pews w/ cushions, columns, altars, Gaudí/Bocabella graves & 7 radial chapels
  let chapelIdx = 0
  for (const { box: [l, r, t, b], kind, h: bh } of barriers) {
    if (bh !== -10) continue
    const x = (l + r) / 2,
      z = (t + b) / 2,
      w = r - l,
      d = b - t
    if (kind === 'column' || kind === 'pilaster') {
      const ht = kind === 'column' && Math.hypot(x, z + 79) > 14 ? 4.32 : 4.78
      disc(cream, [x, h + ht * 0.5, z], 0.392, ht)
      for (let j = 0; j < 8; j++) {
        const a = (j * PI) / 4,
          dx = sin(a),
          dz = cos(a)
        disc(j % 2 ? sand : cream, [x + 0.36 * dx, h + ht / 2, z + 0.36 * dz], 0.117, ht)
        ball(brass, [x + 0.51 * dx, h + ht - 0.17, z + 0.51 * dz], [0.102, 0.273, 0.105], 2)
        for (const s of [-1, 1])
          rod(
            cream,
            [x + 0.39 * dx, h + ht - 0.67, z + 0.39 * dz],
            [x + 0.69 * dx + 0.12 * s * dz, h + ht - 0.11, z + 0.69 * dz - 0.12 * s * dx],
            0.065,
          )
      }
      for (const [v, rad, y, col] of [
        [0.12, 0.674, 0.24, stone],
        [0.31, 0.573, 0.14, sand],
        [0.44, 0.522, 0.09, cream],
        [ht - 0.68, 0.483, 0.12, brass],
        [ht - 0.12, 0.646, 0.13, sand],
        [ht, 0.73, 0.115, cream],
        [ht + 0.09, 0.766, 0.06, brass],
      ])
        disc(col, [x, h + v, z], rad, y, col === brass ? 2 : 0)
      // Marble & brass holy-water stoups on the two inner choir pilasters
      if (kind === 'pilaster' && Math.abs(Math.abs(x) - 4) < 0.2) {
        const sz = z - 0.68
        disc(ivory, [x, h + 0.94, sz], 0.24, 0.12, 0)
        disc(brass, [x, h + 1.0, sz], 0.2, 0.04, 2)
        disc(stone, [x, h + 0.46, sz], 0.09, 0.88, 0)
      }
    } else if (kind === 'pew') {
      for (const [y, depth, width, height] of [
        [0.447, 0, 0.484, 0.086],
        [0.717, -0.238, 0.062, 0.51],
        [0.977, -0.238, 0.096, 0.082],
        [0.159, 0.268, 0.15, 0.059],
      ])
        box(oak, [x, h + y, z + depth], [w, height, width], 0, 1)
      // Crimson velvet seat cushion, kneeler pad & brass book rail
      box(velvet, [x, h + 0.5, z + 0.02], [w - 0.24, 0.045, 0.42], 0, 0)
      box(velvet, [x, h + 0.195, z + 0.268], [w - 0.28, 0.032, 0.13], 0, 0)
      rod(brass, [x - w / 2 + 0.2, h + 0.84, z - 0.2], [x + w / 2 - 0.2, h + 0.84, z - 0.2], 0.012, 2)
      for (const j of [-1, 0, 1]) {
        box(dark, [x + j * (w / 2 - 0.064), h + 0.46, z], [0.086, 0.92, 0.51], 0, 1)
        box(oak, [x + j * (w / 2 - 0.064), h + 0.92, z], [0.134, 0.073, 0.552], 0, 1)
        ball(brass, [x + j * (w / 2 - 0.064), h + 0.985, z], [0.042, 0.058, 0.042], 2)
      }
    } else if (kind === 'grave' || kind === 'altar' || kind === 'table' || kind === 'chapel') {
      const grave = kind === 'grave',
        a = kind === 'chapel' ? -Math.atan2(x, -z - 79) : 0
      const height = grave ? 0.195 : 0.912
      // Stepped marble predella base under main altar
      if (kind === 'altar' && Math.abs(x) < 1) {
        box(sand, [x, h + 0.06, z], [w + 0.9, 0.12, d + 0.7], 0, 0)
      }
      box(
        grave ? stone : cream,
        [x, h + height / 2, z],
        [w * (grave ? 0.965 : 0.85), height, d * (grave ? 0.965 : 0.85)],
        a,
      )
      box(grave ? 0x3b3330 : ivory, [x, h + height, z], [w, 0.14, d], a)
      box(brass, [x, h + height - 0.09, z], [w * 0.97, 0.04, d * 0.97], a, 2)

      if (grave) {
        const isGaudi = x < 0
        const mat = new T.MeshStandardMaterial({
          name: 'sublevel',
          map: (() => {
            const tex = new T.CanvasTexture(isGaudi ? gaudiSlab : bocaSlab)
            tex.colorSpace = T.SRGBColorSpace
            return tex
          })(),
          roughness: 7,
        })
        ctx.f.add(
          mat,
          ctx.sheet,
          [x, h + 0.271, z],
          [w * 0.92, d * 0.94, 1],
          new T.Quaternion().setFromEuler(new T.Euler(-PI / 2, 0, PI)),
        )
        // Devotional framed altarpiece raised cleanly above the rear plaque (zero overlap)
        box(dark, [x, -7.25, -65.24], [2.16, 2.52, 0.14], 0, 1)
        box(brass, [x, -7.25, -65.3], [2.0, 2.36, 0.05], 0, 2)
        panel(ctx, isGaudi ? carmelArt : cristArt, [x, -7.25, -65.33], 1.84, 2.2, PI, 7)
        cross(x, -5.65, -65.46, 1.25)
        letter(
          isGaudi ? 'Mare de Déu del Carme' : 'Sant Crist',
          isGaudi ? 'Antoni Gaudí · 1852–1926' : 'Josep M. Bocabella · 1815–1892',
          x,
          -9.05,
          -65.22,
          2.6,
          PI,
          '#4b3426',
        )
        // Tall flanking brass candelabra & fresh white lilies in brass vases
        for (const side of [-1, 1]) {
          const u = x + side * 0.86
          disc(brass, [u, -9.72, z + 1.1], 0.135, 0.05, 2)
          rod(brass, [u, -9.7, z + 1.1], [u, -9.15, z + 1.1], 0.024, 2)
          disc(brass, [u, -9.15, z + 1.1], 0.09, 0.035, 2)
          disc(ivory, [u, -9.02, z + 1.1], 0.05, 0.24)
          ball(flame, [u, -8.84, z + 1.1], [0.032, 0.088, 0.032], 4)
          lilyVase(ctx, x + side * 0.72, -9.72, z - 1.1)
          // Low modernist wrought-iron corner guards within grave footprint
          rod(iron, [x + side * (w * 0.5), -10, z - d * 0.45], [x + side * (w * 0.5), -9.28, z - d * 0.45], 0.02, 2)
        }
      } else {
        // Embroidered antependium on the front of the main altar & radial chapels
        if (kind === 'altar' && Math.abs(x) < 1) {
          panel(ctx, mainAnte, [x, h + 0.46, z - d * 0.44], w * 0.78, 0.68, PI, 7)
          // Gilded dome tabernacle & 6 altar candles
          box(brass, [x, h + 1.24, z + 0.08], [0.58, 0.56, 0.46], 0, 2)
          disc(brass, [x, h + 1.6, z + 0.08], 0.24, 0.22, 2)
          cross(x, h + 1.88, z + 0.08, 0.42)
          for (const j of [-2.0, -1.35, -0.72, 0.72, 1.35, 2.0]) {
            disc(brass, [x + j, h + 1.18, z + 0.28], 0.078, 0.36, 2)
            disc(ivory, [x + j, h + 1.46, z + 0.28], 0.048, 0.24)
            ball(flame, [x + j, h + 1.64, z + 0.28], [0.034, 0.095, 0.034], 4)
          }
          lilyVase(ctx, x - 2.38, h + 0.98, z - 0.15)
          lilyVase(ctx, x + 2.38, h + 0.98, z - 0.15)
        } else {
          for (const j of [-1, 1]) {
            const u = x + cos(a) * j * w * 0.34,
              v = z - sin(a) * j * w * 0.34
            disc(brass, [u, h + 1.18, v], 0.081, 0.38, 2)
            disc(ivory, [u, h + 1.47, v], 0.055, 0.26)
            ball(flame, [u, h + 1.67, v], [0.041, 0.112, 0.04], 4)
          }
        }
        if (kind === 'chapel') {
          const meta = chapelMeta[chapelIdx++ % chapelMeta.length]
          const art = altarpieceCanvas(meta[0], meta[1], meta[2], meta[3], meta[4])
          const backX = x - sin(a) * 0.62
          const backZ = z - cos(a) * 0.62
          // Gothic retable frame & painted chapel altarpiece framed cleanly above statue
          box(dark, [backX, -7.52, backZ], [1.76, 2.52, 0.12], a, 1)
          box(brass, [backX, -7.52, backZ], [1.62, 2.38, 0.06], a, 2)
          panel(ctx, art, [x - sin(a) * 0.54, -7.52, z - cos(a) * 0.54], 1.48, 2.22, a, 7)
          panel(ctx, chapelAnte, [x + sin(a) * 0.56, h + 0.45, z + cos(a) * 0.56], w * 0.72, 0.62, a, 7)
          saint(x, -9.01, z, 1.18, [0x416359, 0x994632, 0x385171, 0x734826][chapelIdx % 4], a + PI)
        }
      }
    }
  }

  // 3. Five straight-wall sanctuary recesses & monumental main triptych retable
  for (const [a, b] of [
    [-18.9, -13],
    [-8, -4],
    [-4, 4],
    [4, 8],
    [13, 18.9],
  ]) {
    arch([a, -68.44], [b, -68.44], -5.18, Math.min(3.25, (b - a) * 0.65), 0.231)
  }
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.874,
      peak = -4.41 - 0.46 * Math.abs(i)
    box(i % 2 ? oak : dark, [x, (-9 + peak) / 2, -65.39], [0.844, peak + 9, 0.281], 0, 1)
    box(brass, [x, peak, -65.4], [0.935, 0.138, 0.36], 0, 2)
    rod(brass, [x + 0.425, -9.13, -65.59], [x + 0.425, peak + 0.063, -65.59], 0.052, 2)
    ball(brass, [x, peak + 0.175, -65.39], [0.074, 0.191, 0.074], 2)
  }
  // Triptych altarpiece panels flanking the central sanctuary sculptures
  panel(ctx, mainCenterArt, [0, -7.25, -65.56], 1.72, 2.55, PI, 7)
  panel(ctx, mainWingArt, [-1.92, -7.45, -65.56], 1.24, 2.15, PI, 7)
  panel(ctx, mainWingArt, [1.92, -7.45, -65.56], 1.24, 2.15, PI, 7)
  for (let j = 0; j < 31; j++) {
    const a = (j * tau) / 31
    rod(
      brass,
      [0.34 * cos(a), -6.44 + 0.34 * sin(a), -65.64],
      [1.58 * cos(a), -6.44 + 1.55 * sin(a), -65.64],
      0.021,
      2,
    )
  }
  saint(-1.05, -8.94, -66.47, 1.65, 0x436780)
  saint(1.05, -8.94, -66.47, 1.78, 0x994632)
  saint(0, -8.91, -66.72, 1.14, 0xebdfcc)
  cross(0, -5.36, -66.02, 2.6)
  for (const s of [-1, 1]) {
    for (let j = 0; j < 14; j++) {
      const p: XYZ = [s * (2.29 + ctx.random() * 0.79), -8.85 + ctx.random() * 0.33, -66.71 - ctx.random() * 0.82]
      disc(0xecce96, p, 0.05, 0.352)
      ball(flame, [p[0], p[1] + 0.238, p[2]], [0.039, 0.102, 0.038], 4)
    }
    letter('Museu   →', 'Taller de models', s * 14, -7.8, -64.783, 3.18)
    letter('Cripta', '←   Museu   ·   Taller   →', s * 4, -7.79, -64.786, 3.54)
  }
}
