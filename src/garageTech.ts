import * as T from 'three'
import type { Fabric, XYZ } from './fabric'
import { barriers } from './below'

const { PI } = Math

export interface GarageTechCtx {
  f: Fabric
  sheet: T.BufferGeometry
  tube: T.BufferGeometry
  box: (c: number, p: XYZ, size: XYZ, rot?: number, kind?: number) => void
  rod: (c: number, p: XYZ, q: XYZ, r: number, k?: number) => void
  ball: (c: number, p: XYZ, size: XYZ, k?: number) => void
  disc: (c: number, p: XYZ, r: number, h: number, k?: number) => void
  pigment: (c: number, kind?: number) => T.MeshStandardMaterial
}

const concrete = 0x9ea2a6
const concreteDark = 0x4b4f54
const steel = 0xc5cbd2
const steelDark = 0x2f343c
const hazardYellow = 0xe3b133
const safetyRed = 0xc2272d
const evGreen = 0x1ca858
const ledWhite = 0xf4f9ff
const ledGreen = 0x26e373
const ledAmber = 0xffb338
const carGlass = 0x16222c
const tyreRubber = 0x1c1e22
const tealTank = 0x385c54
const pipeBlue = 0x1f6fb2
const pipeRed = 0xb82e2e
const pipeYellow = 0xd9a626
const pipeGreen = 0x2a7d4f

const wheelRot = new T.Quaternion().setFromEuler(new T.Euler(PI / 2, 0, 0))
const gaugeDisc = new T.CircleGeometry(0.5, 24)

function makeCanvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return [c, c.getContext('2d')!] as const
}

function panel(ctx: GarageTechCtx, canvas: HTMLCanvasElement, p: XYZ, w: number, h: number, yaw = 0, backlit = true, geom: T.BufferGeometry = ctx.sheet) {
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const mat = new T.MeshStandardMaterial({
    name: 'sublevel',
    map,
    roughness: backlit ? 10 : 7,
  })
  ctx.f.add(mat, geom, p, [w, h, 1], yaw)
}

function signCanvas(title: string, subtitle: string, bg: string, fg: string, accent: string) {
  const [c, g] = makeCanvas(768, 180)
  g.fillStyle = bg
  g.fillRect(0, 0, 768, 180)
  g.fillStyle = accent
  g.fillRect(0, 0, 768, 16)
  g.strokeStyle = accent
  g.lineWidth = 4
  g.strokeRect(8, 8, 752, 164)
  g.fillStyle = fg
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.font = 'bold 52px system-ui, sans-serif'
  g.fillText(title, 384, 78, 710)
  g.font = '600 30px system-ui, sans-serif'
  g.fillStyle = accent
  g.fillText(subtitle, 384, 134, 710)
  return c
}

function bayNumberCanvas(label: string) {
  const [c, g] = makeCanvas(256, 128)
  g.fillStyle = '#1b2026'
  g.fillRect(0, 0, 256, 128)
  g.strokeStyle = '#e3b133'
  g.lineWidth = 8
  g.strokeRect(6, 6, 244, 116)
  g.fillStyle = '#ffffff'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.font = 'bold 64px system-ui, sans-serif'
  g.fillText(label, 128, 66)
  return c
}

function pressureGaugeCanvas(bar: number) {
  const [c, g] = makeCanvas(256, 256)
  g.fillStyle = '#24282e'
  g.beginPath(); g.arc(128, 128, 124, 0, PI * 2); g.fill()
  g.fillStyle = '#f2f4f6'
  g.beginPath(); g.arc(128, 128, 108, 0, PI * 2); g.fill()
  g.strokeStyle = '#c2272d'
  g.lineWidth = 14
  g.beginPath(); g.arc(128, 128, 82, -0.3, 0.7); g.stroke()
  for (let i = 0; i <= 10; i++) {
    const a = PI * 0.75 + (i / 10) * PI * 1.5
    g.strokeStyle = '#1d2228'
    g.lineWidth = i % 2 === 0 ? 7 : 4
    g.beginPath()
    g.moveTo(128 + 68 * Math.cos(a), 128 + 68 * Math.sin(a))
    g.lineTo(128 + 92 * Math.cos(a), 128 + 92 * Math.sin(a))
    g.stroke()
  }
  const na = PI * 0.75 + (bar / 10) * PI * 1.5
  g.strokeStyle = '#c2272d'
  g.lineWidth = 8
  g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + 74 * Math.cos(na), 128 + 74 * Math.sin(na)); g.stroke()
  g.fillStyle = '#1d2228'
  g.beginPath(); g.arc(128, 128, 14, 0, PI * 2); g.fill()
  g.font = 'bold 28px monospace'
  g.textAlign = 'center'
  g.fillText('BAR', 128, 198)
  return c
}

function scadaCanvas() {
  const [c, g] = makeCanvas(768, 448)
  g.fillStyle = '#0d1b26'
  g.fillRect(0, 0, 768, 448)
  g.fillStyle = '#143347'
  g.fillRect(0, 0, 768, 54)
  g.fillStyle = '#6fe3ff'
  g.font = 'bold 26px monospace'
  g.textAlign = 'left'
  g.textBaseline = 'middle'
  g.fillText('SCADA · CLIMA & ENERGIA · SAGRADA FAMÍLIA', 24, 28)
  const cards = [
    ['NAU CENTRAL', '21.4 °C', '48% HR', '#26e373'],
    ['CRIPTA · MUSEU', '20.8 °C', '51% HR', '#26e373'],
    ['GEOTÈRMIA', '4.6 BAR', '118 kW', '#6fe3ff'],
    ['TENSIÓ MITJA', '11.2 kV', 'OK', '#ffb338'],
  ] as const
  cards.forEach(([title, v1, v2, col], i) => {
    const cx = 24 + (i % 2) * 366
    const cy = 78 + Math.floor(i / 2) * 124
    g.fillStyle = '#142a3a'
    g.fillRect(cx, cy, 348, 108)
    g.strokeStyle = col
    g.lineWidth = 3
    g.strokeRect(cx, cy, 348, 108)
    g.fillStyle = '#a8c6d8'
    g.font = 'bold 20px monospace'
    g.fillText(title, cx + 18, cy + 28)
    g.fillStyle = col
    g.font = 'bold 34px monospace'
    g.fillText(v1, cx + 18, cy + 72)
    g.fillStyle = '#e6f3fa'
    g.font = '600 22px monospace'
    g.fillText(v2, cx + 216, cy + 72)
  })
  // Bottom schematic trend line
  g.fillStyle = '#102230'
  g.fillRect(24, 332, 720, 92)
  g.strokeStyle = '#26e373'
  g.lineWidth = 4
  g.beginPath()
  for (let x = 0; x <= 680; x += 20) {
    const y = 378 + Math.sin(x * 0.032) * 22 + Math.cos(x * 0.08) * 7
    if (x === 0) g.moveTo(44 + x, y)
    else g.lineTo(44 + x, y)
  }
  g.stroke()
  return c
}

function taxiSignCanvas() {
  const [c, g] = makeCanvas(256, 96)
  g.fillStyle = '#181b20'
  g.fillRect(0, 0, 256, 96)
  g.fillStyle = '#e3b133'
  g.font = 'bold 54px system-ui, sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText('TAXI', 128, 50)
  return c
}

function buildCar(ctx: GarageTechCtx, x: number, z: number, color: number, dir: -1 | 1, isTaxi: boolean) {
  const h = -10
  const { box, f, pigment, tube } = ctx
  // Lower chassis, bumpers & body beltline
  box(isTaxi ? 0x16181c : color, [x, h + 0.56, z], [4.38, 0.52, 1.8], 0, 2)
  box(steelDark, [x, h + 0.3, z], [4.26, 0.14, 1.72], 0, 2)
  // Barcelona taxi yellow lower doors & roof cap
  if (isTaxi) {
    box(hazardYellow, [x, h + 0.58, z], [2.26, 0.5, 1.83], 0, 2)
  }
  // Hood & rear deck
  box(isTaxi ? 0x16181c : color, [x + dir * 1.48, h + 0.78, z], [1.26, 0.18, 1.74], 0, 2)
  box(isTaxi ? 0x16181c : color, [x - dir * 1.56, h + 0.84, z], [0.98, 0.18, 1.72], 0, 2)
  // Recessed dark reflective cabin glasshouse + solid pillars & roof
  box(carGlass, [x - dir * 0.16, h + 1.12, z], [2.28, 0.54, 1.52], 0, 11)
  for (const px of [-0.95, 0.0, 0.82]) {
    box(isTaxi ? 0x16181c : color, [x + px * dir, h + 1.12, z], [0.1, 0.56, 1.56], 0, 2)
  }
  box(isTaxi ? 0x16181c : color, [x - dir * 0.16, h + 1.42, z], [2.02, 0.09, 1.54], 0, 2)
  if (isTaxi) {
    // Illuminated Barcelona green-free roof taxi lamp
    box(0x16181c, [x - dir * 0.12, h + 1.54, z], [0.22, 0.16, 0.56], 0, 2)
    box(ledGreen, [x - dir * 0.12, h + 1.54, z + 0.3], [0.16, 0.1, 0.06], 0, 4)
    panel(ctx, taxiSignCanvas(), [x + dir * 0.0, h + 1.54, z], 0.44, 0.14, dir > 0 ? PI / 2 : -PI / 2, true)
  }
  // Side mirrors
  for (const s of [-1, 1]) {
    box(isTaxi ? 0x16181c : color, [x + dir * 0.68, h + 0.96, z + s * 0.92], [0.18, 0.12, 0.16], 0, 2)
  }
  // Front dark grille, LED headlights & rear red tail-light bar
  box(0x14171c, [x + dir * 2.18, h + 0.52, z], [0.05, 0.24, 0.96], 0, 2)
  box(safetyRed, [x - dir * 2.18, h + 0.72, z], [0.05, 0.11, 1.52], 0, 4)
  for (const s of [-1, 1]) {
    box(ledWhite, [x + dir * 2.18, h + 0.68, z + s * 0.64], [0.05, 0.12, 0.34], 0, 4)
    // Bumpers & number plates
    box(0xebeef2, [x + dir * 2.2, h + 0.39, z], [0.03, 0.11, 0.44], 0, 0)
  }
  // Four rubber tyres + silver alloy rims
  for (const ax of [-1.36, 1.36]) {
    for (const az of [-0.84, 0.84]) {
      f.add(pigment(tyreRubber, 0), tube, [x + ax, h + 0.31, z + az], [0.31, 0.22, 0.31], wheelRot)
      f.add(pigment(steel, 2), tube, [x + ax, h + 0.31, z + az * 1.07], [0.19, 0.14, 0.19], wheelRot)
    }
  }
}

/** Builds the detailed underground Parking Garage & Technical Plant Room (y = -10). */
export function buildGarageAndTech(ctx: GarageTechCtx) {
  const { box, rod, ball, disc } = ctx
  const h = -10

  // ==================== 1. TIEFGARAGE (x = -42..-20, z = -65..-25) ====================
  const carColors = [0xd4d6d8, 0x3b4e5c, 0x8d3428, 0x26323d, 0x9aa2ab, 0x3c5247, 0xc3bbb0, 0x2c3c54, 0x5c3a31]
  let bay = 1
  for (const { box: [l, r, t, b], kind } of barriers) {
    if (kind !== 'parking' && !(kind === 'bench' && (l + r) / 2 < 0)) continue
    const x = (l + r) / 2
    const z = (t + b) / 2
    const dir: -1 | 1 = x < -31 ? 1 : -1
    const isTaxi = Math.abs(x + 24) < 0.5 && Math.abs(z + 53) < 0.5
    buildCar(ctx, x, z, carColors[(bay - 1) % carColors.length], dir, isTaxi)

    // Crisp painted white parking bay markings & wheel-stop kerb
    box(0xf0f2f4, [x, h + 0.012, z + 1.5], [4.9, 0.018, 0.1], 0, 0)
    box(0xf0f2f4, [x, h + 0.012, z - 1.5], [4.9, 0.018, 0.1], 0, 0)
    box(hazardYellow, [x - dir * 1.9, h + 0.06, z], [0.18, 0.12, 1.95], 0, 0)
    // Hanging bay-number sign
    const bayLabel = `P-${String(bay).padStart(2, '0')}`
    box(steelDark, [x, -5.92, z], [0.76, 0.38, 0.06], 0, 2)
    rod(steel, [x, -4.92, z], [x, -5.72, z], 0.015, 2)
    const bc = bayNumberCanvas(bayLabel)
    panel(ctx, bc, [x, -5.92, z + 0.036], 0.72, 0.34, 0, true)
    panel(ctx, bc, [x, -5.92, z - 0.036], 0.72, 0.34, PI, true)
    bay++
  }

  // EV charging wallboxes on east garage wall (x = -20.32 at z = -58, -53)
  for (const ez of [-58, -53]) {
    box(evGreen, [-20.28, h + 0.012, ez], [0.35, 0.018, 2.2], 0, 0)
    box(0xeff2f4, [-20.32, h + 1.32, ez], [0.22, 0.62, 0.38], 0, 2)
    box(steelDark, [-20.43, h + 1.36, ez], [0.03, 0.34, 0.28], 0, 2)
    box(ledGreen, [-20.44, h + 1.54, ez], [0.02, 0.05, 0.24], 0, 4)
    rod(steelDark, [-20.42, h + 1.06, ez], [-20.42, h + 0.65, ez - 0.14], 0.022, 0)
  }

  // Wall-flush parking payment machine ("CAIXER AUTOMÀTIC")
  box(0x214a6b, [-20.34, h + 1.02, -45], [0.28, 1.85, 0.92], 0, 2)
  box(steelDark, [-20.49, h + 1.25, -45], [0.03, 0.56, 0.56], 0, 2)
  box(ledWhite, [-20.49, h + 1.68, -45], [0.03, 0.14, 0.76], 0, 4)
  panel(ctx, signCanvas('CAIXER AUTOMÀTIC', 'Pagament · Pàrquing', '#143347', '#ffffff', '#6fe3ff'), [-20.5, h + 1.68, -45], 0.84, 0.2, -PI / 2, true)

  // Concrete ceiling beams every 6 m, industrial twin-LED fixtures & central galvanized air duct
  box(steel, [-31, -5.32, -45], [1.2, 0.42, 38], 0, 2)
  for (let z = -60; z <= -28; z += 6) {
    box(concreteDark, [-31, -5.06, z], [21.6, 0.34, 0.48], 0, 0)
    // West & east aisle LED strips
    for (const lx of [-36, -26]) {
      box(steelDark, [lx, -5.28, z], [3.6, 0.08, 0.24], 0, 2)
      box(ledWhite, [lx, -5.33, z], [3.45, 0.04, 0.16], 0, 4)
    }
    // Hazard stripes on west wall pilasters
    box(hazardYellow, [-41.74, h + 1.15, z], [0.06, 1.6, 0.38], 0, 0)
    box(steelDark, [-41.76, h + 0.75, z], [0.05, 0.28, 0.38], 0, 0)
    box(steelDark, [-41.76, h + 1.35, z], [0.05, 0.28, 0.38], 0, 0)
  }

  // Fire-hose & extinguisher cabinets flush against west wall
  for (const fz of [-50, -34]) {
    box(safetyRed, [-41.72, h + 1.25, fz], [0.22, 0.92, 0.72], 0, 2)
    box(carGlass, [-41.6, h + 1.28, fz], [0.02, 0.64, 0.5], 0, 11)
  }

  // Overhead illuminated exit wayfinding signs
  const exitGarage = signCanvas('SORTIDA · MUSEU →', 'Ascensor ↑ · Cripta', '#0b7a4b', '#ffffff', '#26e373')
  box(steelDark, [-31, -5.98, -48.5], [3.4, 0.58, 0.1], 0, 2)
  panel(ctx, exitGarage, [-31, -5.98, -48.44], 3.24, 0.5, 0, true)
  panel(ctx, exitGarage, [-31, -5.98, -48.56], 3.24, 0.5, PI, true)

  // Full-width corrugated metallic roller ramp gate on south wall (z = -25.25)
  box(concreteDark, [-31, h + 2.1, -25.22], [7.6, 4.2, 0.16], 0, 0)
  for (let ry = 0.2; ry < 3.85; ry += 0.22) {
    box(steel, [-31, h + ry, -25.32], [6.8, 0.16, 0.08], 0, 2)
  }
  box(steelDark, [-31, h + 4.15, -25.36], [7.2, 0.52, 0.28], 0, 2)
  panel(ctx, signCanvas('SORTIDA VEHICLES', 'C/ Sardenya · Alç. màx. 2,2 m', '#181b20', '#ffffff', '#e3b133'), [-31, h + 4.15, -25.52], 4.6, 0.68, PI, true)
  // Red/green ramp traffic signal & convex mirror
  box(steelDark, [-26.9, h + 2.55, -25.36], [0.28, 0.68, 0.24], 0, 2)
  disc(safetyRed, [-26.9, h + 2.72, -25.5], 0.09, 0.04, 4)
  disc(0x1f3628, [-26.9, h + 2.38, -25.5], 0.09, 0.04, 0)
  ball(steel, [-35.2, h + 2.65, -25.44], [0.42, 0.42, 0.12], 2)

  // ==================== 2. TECHNIKRAUM (x = -42..-20, z = -90..-65) ====================
  const gaugeTexA = pressureGaugeCanvas(4.6)
  const gaugeTexB = pressureGaugeCanvas(6.8)
  const scada = scadaCanvas()

  for (const { box: [l, r, t, b], kind } of barriers) {
    if (kind !== 'pump') continue
    const x = (l + r) / 2
    const z = (t + b) / 2
    // Raised concrete plinth with yellow/black safety border
    box(concrete, [x, h + 0.11, z], [4.0, 0.22, 2.42], 0, 0)
    box(hazardYellow, [x, h + 0.225, z], [4.04, 0.03, 2.46], 0, 0)
    for (const s of [-1, 1]) {
      const u = x + s * 1.02
      // Twin geothermal pressure vessels with bolted end-flanges
      disc(tealTank, [u, h + 1.48, z], 0.68, 2.42, 2)
      for (const fy of [0.34, 1.48, 2.64]) disc(steelDark, [u, h + fy, z], 0.74, 0.12, 2)
      // Red spoked handwheel gate valve
      rod(steel, [u, h + 1.38, z + 0.7], [u, h + 1.38, z + 0.96], 0.038, 2)
      disc(safetyRed, [u, h + 1.38, z + 0.98], 0.18, 0.04, 2)
      // Analog circular pressure gauge mounted on front
      rod(steel, [u, h + 1.88, z + 0.66], [u, h + 1.88, z + 0.86], 0.025, 2)
      panel(ctx, s < 0 ? gaugeTexA : gaugeTexB, [u, h + 1.88, z + 0.89], 0.28, 0.28, 0, true, gaugeDisc)
      // Stainless riser pipes ascending into ceiling distribution headers
      rod(steel, [u, h + 2.68, z], [u, -5.35, z], 0.12, 2)
    }
    // Cross-manifold pipe linking twin units
    rod(steel, [x - 1.02, h + 2.15, z - 0.15], [x + 1.02, h + 2.15, z - 0.15], 0.09, 2)
  }

  // Colour-coded overhead distribution headers on steel trapeze hangers (y = -5.4..-5.15)
  const pipes: [number, number, number][] = [
    [-26.6, -5.35, pipeBlue],
    [-25.9, -5.35, pipeRed],
    [-25.2, -5.35, pipeYellow],
    [-24.5, -5.35, pipeGreen],
  ]
  for (const [px, py, col] of pipes) {
    rod(col, [px, py, -89.4], [px, py, -65.4], 0.11, 2)
  }
  for (let pz = -88; pz <= -66; pz += 4) {
    box(steelDark, [-25.55, -5.52, pz], [2.8, 0.06, 0.12], 0, 2)
    rod(steelDark, [-26.9, -4.92, pz], [-26.9, -5.52, pz], 0.022, 2)
    rod(steelDark, [-24.2, -4.92, pz], [-24.2, -5.52, pz], 0.022, 2)
  }

  // Overhead perforated cable tray carrying bundled power feeds along west side (anchored to ceiling)
  box(steel, [-39.2, -5.62, -77.5], [0.64, 0.08, 22], 0, 2)
  rod(0x16191f, [-39.32, -5.56, -88.2], [-39.32, -5.56, -66.5], 0.045, 0)
  rod(0xd96b27, [-39.1, -5.56, -88.2], [-39.1, -5.56, -66.5], 0.038, 0)
  for (let tz = -87; tz <= -67; tz += 4) {
    rod(steelDark, [-39.48, -4.9, tz], [-39.48, -5.62, tz], 0.02, 2)
    rod(steelDark, [-38.92, -4.9, tz], [-38.92, -5.62, tz], 0.02, 2)
  }

  // Wall-flush HV switchgear & SCADA telemetry cabinets along west wall (x = -41.68)
  const hvWarn = signCanvas('PERILL · ALTA TENSIÓ', '11,2 kV · Accés restringit', '#e3b133', '#181b20', '#181b20')
  for (let cz = -86; cz <= -69; cz += 4.2) {
    box(steelDark, [-41.68, h + 1.24, cz], [0.36, 2.38, 2.8], 0, 2)
    box(0x495059, [-41.48, h + 1.24, cz - 0.68], [0.04, 2.04, 1.18], 0, 2)
    box(0x495059, [-41.48, h + 1.24, cz + 0.68], [0.04, 2.04, 1.18], 0, 2)
    // Status indicator LEDs
    for (let li = 0; li < 4; li++) {
      box(li % 2 ? ledGreen : ledAmber, [-41.45, h + 2.02, cz - 0.9 + li * 0.24], [0.02, 0.06, 0.06], 0, 4)
    }
    if (Math.abs(cz + 77.6) < 0.8) {
      panel(ctx, scada, [-41.44, h + 1.48, cz + 0.68], 1.12, 0.66, PI / 2, true)
    } else {
      panel(ctx, hvWarn, [-41.44, h + 1.56, cz + 0.68], 0.82, 0.26, PI / 2, true)
    }
  }
  // North wall SCADA panel + industrial doorway plaque
  box(steelDark, [-31, h + 1.48, -89.68], [3.2, 2.1, 0.28], 0, 2)
  panel(ctx, scada, [-31, h + 1.56, -89.52], 2.55, 1.48, 0, true)
  panel(ctx, signCanvas('SALA DE MÀQUINES', 'Geotèrmia · Clima · AT', '#181b20', '#ffffff', '#e3b133'), [-31, -6.1, -65.24], 3.8, 0.72, PI, true)

  // Industrial caged ceiling luminaires
  for (const lz of [-84, -77.5, -71]) {
    for (const lx of [-34.5, -28]) {
      disc(steelDark, [lx, -5.06, lz], 0.24, 0.14, 2)
      disc(ledWhite, [lx, -5.16, lz], 0.18, 0.08, 4)
    }
  }
}
