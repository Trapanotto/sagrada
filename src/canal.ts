import * as T from 'three'
import type { Fabric, XYZ } from './fabric'
import type { Point } from './ground'

const { PI } = Math

export interface CanalCtx {
  f: Fabric
  sheet: T.BufferGeometry
  tube: T.BufferGeometry
  box: (c: number, p: XYZ, size: XYZ, rot?: number, kind?: number) => void
  rod: (c: number, p: XYZ, q: XYZ, r: number, k?: number) => void
  ball: (c: number, p: XYZ, size: XYZ, k?: number) => void
  disc: (c: number, p: XYZ, r: number, h: number, k?: number) => void
  curve: (c: number, a: XYZ, b: XYZ, m: XYZ, r: number, k?: number) => void
  arch: (a: Point, b: Point, y: number, rise: number, r: number, c?: number) => void
  floor: (x: number, z: number, w: number, d: number, h: number, c: number, k: number) => void
  lamp: (x: number, y: number, z: number, r?: number) => void
}

const brick = 0x8f412e
const brickDark = 0x5c2b20
const stone = 0x9b8c78
const graniteWet = 0x3b3d3b
const sand = 0xbfa079
const iron = 0x262a30
const ironRust = 0x3b302a
const waterDeep = 0x154d48

function makeCanvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return [c, c.getContext('2d')!] as const
}

function panel(ctx: CanalCtx, canvas: HTMLCanvasElement, p: XYZ, w: number, h: number, yaw = 0, backlit = true) {
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const mat = new T.MeshStandardMaterial({
    name: 'sublevel',
    map,
    roughness: backlit ? 10 : 7,
  })
  ctx.f.add(mat, ctx.sheet, p, [w, h, 1], yaw)
}

function enamelPlaque(line1: string, line2: string) {
  const [c, g] = makeCanvas(768, 224)
  g.fillStyle = '#153a63'
  g.fillRect(0, 0, 768, 224)
  g.strokeStyle = '#f2f0e8'
  g.lineWidth = 10
  g.strokeRect(14, 14, 740, 196)
  g.lineWidth = 3
  g.strokeRect(28, 28, 712, 168)
  g.fillStyle = '#f8f6ee'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.font = 'bold 46px Georgia, serif'
  g.fillText(line1, 384, 86, 680)
  g.font = '600 32px Georgia, serif'
  g.fillStyle = '#d7e3f0'
  g.fillText(line2, 384, 148, 660)
  return c
}

function depthGaugeCanvas() {
  const [c, g] = makeCanvas(160, 512)
  g.fillStyle = '#f0eadb'
  g.fillRect(0, 0, 160, 512)
  g.strokeStyle = '#252930'
  g.lineWidth = 8
  g.strokeRect(4, 4, 152, 504)
  g.fillStyle = '#1a1e24'
  g.font = 'bold 40px monospace'
  g.textAlign = 'center'
  for (let i = 0; i < 6; i++) {
    const y = 60 + i * 76
    g.fillStyle = i % 2 === 0 ? '#181c22' : '#c2272d'
    g.fillRect(16, y, 42, 32)
    g.fillStyle = '#181c22'
    if (i % 2 === 0) g.fillText(`${(1.5 - i * 0.25).toFixed(1)}m`, 108, y + 28)
  }
  return c
}

/** Builds the historic Catalan vaulted brick sewer & water gallery (*Clavegueram 1891*, y = -18). */
export function buildCanal(ctx: CanalCtx) {
  const { box, rod, ball, disc, curve, floor, lamp } = ctx

  // Split walkways flanking the open recessed water channel (zero overlap with water surface)
  floor(-58.85, -62, 2.3, 74, -18, sand, 6)
  floor(-53.15, -62, 2.3, 74, -18, sand, 6)
  floor(-56, -96, 3.4, 6, -18, sand, 6)
  floor(-56, -25.15, 3.4, 0.5, -18, sand, 6)
  floor(-45.5, -95, 13, 4, -18, stone, 6)
  box(stone, [-45.5, -14.1, -95], [13, 0.27, 4])
  for (const z of [-97, -93]) box(brick, [-45.5, -16, z], [13, 4, 0.22], 0, 0)
  // Connector brick ribs
  for (const cx of [-49, -45, -41]) {
    box(brickDark, [cx, -16, -96.88], [0.28, 3.8, 0.16], 0, 0)
    box(brickDark, [cx, -16, -93.12], [0.28, 3.8, 0.16], 0, 0)
  }

  // Dark solid trough bed directly beneath the reflective canal water (zero sky bleed)
  box(0x0c1b19, [-56, -18.28, -59], [3.5, 0.18, 69], 0, 0)
  box(waterDeep, [-56, -18.14, -59], [3.34, 0.06, 68], 0, 9)

  // Molded damp granite channel curbs & weathered iron safety railings with stanchion balls
  for (const x of [-57.7, -54.3]) {
    box(graniteWet, [x, -18.02, -59], [0.26, 0.24, 68.4], 0, 0)
    rod(iron, [x, -17.12, -25], [x, -17.12, -93], 0.052, 2)
    rod(ironRust, [x, -17.56, -25], [x, -17.56, -93], 0.032, 2)
    for (let z = -26; z > -93; z -= 2) {
      rod(iron, [x, -18, z], [x, -17.12, z], 0.03, 2)
      ball(iron, [x, -17.08, z], [0.052, 0.052, 0.052], 2)
    }
  }

  // Outer vaulted gallery shell walls & ceiling
  for (const z of [-99, -25]) box(brickDark, [-56, -15.3, z], [8.18, 5.8, 0.28], 0, 0)
  box(brick, [-60, -15.47, -62], [0.28, 5.4, 74], 0, 0)
  for (const z of [-98, -59]) box(brick, [-52, -15.47, z], [0.28, 5.4, z === -98 ? 2 : 68], 0, 0)
  box(stone, [-56, -12.98, -62], [8.2, 0.22, 74], 0, 0)
  // Longitudinal brick vault spine rib
  box(brickDark, [-56, -13.18, -62], [0.34, 0.2, 73.6], 0, 0)

  // Catalan vaulted brick barrel arches, stone impost corbels & bulkhead lamps every 4 m
  for (let z = -98; z < -25; z += 4) {
    box(brickDark, [-59.78, -16.8, z], [0.28, 2.4, 0.42], 0, 0)
    box(stone, [-59.74, -15.56, z], [0.36, 0.22, 0.54], 0, 0)
    box(brickDark, [-52.22, -16.8, z], [0.28, 2.4, 0.42], 0, 0)
    box(stone, [-52.26, -15.56, z], [0.36, 0.22, 0.54], 0, 0)
    curve(brick, [-59.69, -15.6, z], [-56, -13.26, z], [-59.69, -13.2, z], 0.22, 0)
    curve(brick, [-52.31, -15.6, z], [-56, -13.26, z], [-52.31, -13.2, z], 0.22, 0)
    lamp(-56, -13.78, z, 0.2)
  }

  // Heavy bolted flanged cast-iron water mains high along both walls (clear of walkway)
  for (const [wx, brX] of [
    [-59.5, -59.82],
    [-52.5, -52.18],
  ] as const) {
    rod(iron, [wx, -15.22, -92.5], [wx, -15.22, -25.4], 0.16, 2)
    for (let z = -90; z <= -28; z += 6) {
      disc(ironRust, [wx, -15.22, z], 0.21, 0.12, 2)
      box(iron, [brX, -15.32, z], [0.42, 0.1, 0.12], 0, 2)
    }
  }

  // Recessed arched side storm-drain grates along the west brick wall
  for (const gz of [-88, -72, -56, -40]) {
    box(0x111518, [-59.84, -17.15, gz], [0.08, 1.56, 1.56], 0, 0)
    box(stone, [-59.8, -16.32, gz], [0.22, 0.18, 1.88], 0, 0)
    for (let i = -3; i <= 3; i++) {
      rod(iron, [-59.78, -17.92, gz + i * 0.21], [-59.78, -16.4, gz + i * 0.21], 0.025, 2)
    }
    rod(iron, [-59.78, -17.2, gz - 0.78], [-59.78, -17.2, gz + 0.78], 0.022, 2)
  }

  // Iron escape ladder rungs descending into the channel every 16 m
  for (const lz of [-82, -66, -50, -34]) {
    rod(ironRust, [-57.58, -18.2, lz - 0.24], [-57.58, -17.1, lz - 0.24], 0.02, 2)
    rod(ironRust, [-57.58, -18.2, lz + 0.24], [-57.58, -17.1, lz + 0.24], 0.02, 2)
    for (let ry = -18.08; ry <= -17.25; ry += 0.26) {
      rod(ironRust, [-57.58, ry, lz - 0.24], [-57.58, ry, lz + 0.24], 0.016, 2)
    }
  }

  // Enameled water-level depth gauge staff in the canal
  panel(ctx, depthGaugeCanvas(), [-57.52, -17.52, -61.5], 0.24, 1.15, PI / 2, false)

  // Large riveted cast-iron sluice gate (*compuerta*) with spindle & spoked handwheel at south end
  box(iron, [-56, -16.7, -25.35], [3.5, 2.8, 0.22], 0, 2)
  for (const sx of [-57.7, -54.3]) box(ironRust, [sx, -15.65, -25.38], [0.24, 4.9, 0.26], 0, 2)
  box(ironRust, [-56, -13.6, -25.38], [3.7, 0.28, 0.3], 0, 2)
  rod(0x8c8f94, [-56, -15.3, -25.38], [-56, -13.1, -25.38], 0.055, 2)
  disc(0xc2272d, [-56, -13.85, -25.56], 0.44, 0.06, 2)
  box(iron, [-56, -16.4, -25.48], [3.1, 0.12, 0.08], 0, 2)
  box(iron, [-56, -17.1, -25.48], [3.1, 0.12, 0.08], 0, 2)

  // Vintage blue-and-white Barcelona enamel plaques
  const plaqueA = enamelPlaque('CLAVEGUERAM DE BARCELONA', 'Galeria · Any 1891')
  const plaqueB = enamelPlaque("GALERIA D'AIGÜES · EIXAMPLE", 'Col·lector Principal · S. Família')
  panel(ctx, plaqueA, [-59.82, -16.1, -86], 2.2, 0.64, PI / 2, false)
  panel(ctx, plaqueB, [-52.18, -16.1, -60], 2.4, 0.7, -PI / 2, false)
  panel(ctx, plaqueA, [-56, -15.05, -25.2], 2.4, 0.7, PI, false)
}
