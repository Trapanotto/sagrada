import * as T from 'three'
import type { Fabric, XYZ } from './fabric'
import { barriers } from './below'

const { PI } = Math

export interface MetroCtx {
  f: Fabric
  sheet: T.BufferGeometry
  tube: T.BufferGeometry
  box: (c: number, p: XYZ, size: XYZ, rot?: number, kind?: number) => void
  rod: (c: number, p: XYZ, q: XYZ, r: number, k?: number) => void
  ball: (c: number, p: XYZ, size: XYZ, k?: number) => void
  disc: (c: number, p: XYZ, r: number, h: number, k?: number) => void
  curve: (c: number, a: XYZ, b: XYZ, m: XYZ, r: number, k?: number) => void
  floor: (x: number, z: number, w: number, d: number, h: number, c: number, k: number) => void
  pigment: (c: number, kind?: number) => T.MeshStandardMaterial
  piercedSlab: number
}

// Barcelona TMB palette
const tileCream = 0xe5e2db
const terrazzo = 0xb9b4aa
const graniteDark = 0x3b3d42
const steel = 0xcbd0d6
const steelDark = 0x3d424b
const pitConcrete = 0x2a2c31
const tmbRed = 0xc01e2e
const l2Purple = 0x9b368d
const l5Blue = 0x0065b0
const safetyYellow = 0xe3b133
const benchWood = 0x9e6f46
const carWhite = 0xe9ecef
const carSkirt = 0x25282f
const carGlass = 0x16202a
const ceilingDark = 0x2c3038
const ledWhite = 0xf4f9ff
const ledWarm = 0xffeed0
const signalGreen = 0x24e06b
const signalRed = 0xff2f28
const exitGreen = 0x0b7a4b
const copper = 0xb87344

const clockDisc = new T.CircleGeometry(0.5, 32)
const signMaterials = new Map<string, T.MeshStandardMaterial>()

function makeCanvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return [c, c.getContext('2d')!] as const
}

function panel(
  ctx: MetroCtx,
  canvas: HTMLCanvasElement,
  p: XYZ,
  w: number,
  h: number,
  yaw = 0,
  backlit = true,
  geom: T.BufferGeometry = ctx.sheet,
) {
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const key = backlit ? 'bl' : 'pl'
  const mat = new T.MeshStandardMaterial({
    name: 'sublevel',
    map,
    roughness: backlit ? 10 : 7,
  })
  signMaterials.set(key + ':' + map.id, mat)
  ctx.f.add(mat, geom, p, [w, h, 1], yaw)
}

function stationSignCanvas(name: string, lines: { label: string; color: string }[]) {
  const [c, g] = makeCanvas(1024, 240)
  g.fillStyle = '#f2f2ef'
  g.fillRect(0, 0, 1024, 240)
  // Top crimson TMB accent stripe
  g.fillStyle = '#c01e2e'
  g.fillRect(0, 0, 1024, 28)
  // TMB red diamond logo on the left
  g.save()
  g.translate(104, 132)
  g.rotate(PI / 4)
  g.fillStyle = '#c01e2e'
  g.fillRect(-44, -44, 88, 88)
  g.restore()
  g.fillStyle = '#ffffff'
  g.font = 'bold 58px system-ui, sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText('M', 104, 136)
  // Station title
  g.fillStyle = '#181b20'
  g.textAlign = 'left'
  g.font = 'bold 66px system-ui, sans-serif'
  g.fillText(name, 192, 136, 560)
  // Line badges on the right
  lines.forEach((ln, i) => {
    const bx = 928 - (lines.length - 1 - i) * 96
    g.fillStyle = ln.color
    g.beginPath()
    g.roundRect(bx - 38, 92, 76, 80, 10)
    g.fill()
    g.fillStyle = '#ffffff'
    g.font = 'bold 42px system-ui, sans-serif'
    g.textAlign = 'center'
    g.fillText(ln.label, bx, 135)
  })
  return c
}

function wayfindingCanvas(leftText: string, rightText: string, lineColor = '#9b368d', lineTag = 'L2') {
  const [c, g] = makeCanvas(1024, 180)
  g.fillStyle = '#1b1f26'
  g.fillRect(0, 0, 1024, 180)
  g.fillStyle = lineColor
  g.fillRect(0, 0, 1024, 16)
  g.fillStyle = lineColor
  g.beginPath()
  g.roundRect(28, 52, 86, 86, 12)
  g.fill()
  g.fillStyle = '#ffffff'
  g.font = 'bold 46px system-ui, sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(lineTag, 71, 97)
  g.fillStyle = '#f5f7fa'
  g.font = 'bold 40px system-ui, sans-serif'
  g.textAlign = 'left'
  g.fillText(leftText, 138, 96, 470)
  g.fillStyle = '#ffd15c'
  g.textAlign = 'right'
  g.font = '600 36px system-ui, sans-serif'
  g.fillText(rightText, 990, 96, 360)
  return c
}

function departureCanvas(rows: [string, string, string, string][], clock: string) {
  const [c, g] = makeCanvas(1024, 240)
  g.fillStyle = '#0d1014'
  g.fillRect(0, 0, 1024, 240)
  g.fillStyle = '#202630'
  g.fillRect(0, 0, 1024, 52)
  g.fillStyle = '#d7dde6'
  g.font = 'bold 28px system-ui, sans-serif'
  g.textAlign = 'left'
  g.textBaseline = 'middle'
  g.fillText('PRÒXIMS TRENS', 28, 27)
  g.textAlign = 'right'
  g.fillStyle = '#ffb838'
  g.font = 'bold 30px monospace'
  g.fillText(clock, 994, 27)
  rows.forEach(([badge, color, dest, eta], i) => {
    const y = 104 + i * 80
    g.fillStyle = color
    g.beginPath()
    g.roundRect(24, y - 26, 70, 52, 8)
    g.fill()
    g.fillStyle = '#ffffff'
    g.font = 'bold 30px system-ui, sans-serif'
    g.textAlign = 'center'
    g.fillText(badge, 59, y + 2)
    g.fillStyle = '#ffb838'
    g.textAlign = 'left'
    g.font = 'bold 42px monospace'
    g.fillText(dest, 118, y + 2, 650)
    g.textAlign = 'right'
    g.fillStyle = '#ffe082'
    g.fillText(eta, 994, y + 2)
  })
  return c
}

function networkMapCanvas(highlight: 'sagrada' | 'eixample') {
  const [c, g] = makeCanvas(1024, 620)
  g.fillStyle = '#f5f6f8'
  g.fillRect(0, 0, 1024, 620)
  // Header bar
  g.fillStyle = '#1b1f26'
  g.fillRect(0, 0, 1024, 72)
  g.fillStyle = '#c01e2e'
  g.fillRect(0, 72, 1024, 10)
  g.fillStyle = '#ffffff'
  g.font = 'bold 36px system-ui, sans-serif'
  g.textAlign = 'left'
  g.textBaseline = 'middle'
  g.fillText('METRO DE BARCELONA  ·  XARXA L2 · L5', 32, 37)
  // Subtle grid lines evoking Eixample chamfered blocks
  g.strokeStyle = '#e5e8ec'
  g.lineWidth = 2
  for (let x = 60; x < 1024; x += 64) {
    g.beginPath(); g.moveTo(x, 82); g.lineTo(x, 620); g.stroke()
  }
  for (let y = 120; y < 620; y += 64) {
    g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y); g.stroke()
  }
  // L1 red (crosses at Clot / Plaça Catalunya)
  g.strokeStyle = '#e2231a'
  g.lineWidth = 10
  g.beginPath(); g.moveTo(100, 520); g.lineTo(480, 420); g.lineTo(900, 290); g.stroke()
  // L3 green
  g.strokeStyle = '#2fa84f'
  g.lineWidth = 10
  g.beginPath(); g.moveTo(160, 140); g.lineTo(350, 340); g.lineTo(480, 530); g.stroke()
  // L4 yellow
  g.strokeStyle = '#f2b705'
  g.lineWidth = 10
  g.beginPath(); g.moveTo(520, 130); g.lineTo(660, 350); g.lineTo(840, 540); g.stroke()
  // L5 blue (passes Sagrada Família)
  g.strokeStyle = '#0065b0'
  g.lineWidth = 14
  g.beginPath(); g.moveTo(90, 360); g.lineTo(350, 340); g.lineTo(540, 290); g.lineTo(760, 220); g.lineTo(920, 160); g.stroke()
  // L2 purple (passes Sagrada Família & Eixample)
  g.strokeStyle = '#9b368d'
  g.lineWidth = 14
  g.beginPath(); g.moveTo(220, 560); g.lineTo(430, 400); g.lineTo(540, 290); g.lineTo(700, 330); g.lineTo(920, 380); g.stroke()

  const stations: [number, number, string, boolean][] = [
    [220, 560, 'Paral·lel', false],
    [350, 340, 'Diagonal', false],
    [430, 400, 'Pg. de Gràcia', false],
    [540, 290, 'Sagrada Família', highlight === 'sagrada'],
    [700, 330, 'Eixample · Encants', highlight === 'eixample'],
    [920, 380, 'Badalona', false],
    [760, 220, 'Sant Pau', false],
    [90, 360, 'Sants Estació', false],
  ]
  for (const [sx, sy, label, active] of stations) {
    g.fillStyle = active ? '#c01e2e' : '#ffffff'
    g.strokeStyle = active ? '#ffffff' : '#1b1f26'
    g.lineWidth = active ? 5 : 4
    g.beginPath()
    g.arc(sx, sy, active ? 18 : 10, 0, PI * 2)
    g.fill()
    g.stroke()
    g.fillStyle = active ? '#c01e2e' : '#1e232a'
    g.font = active ? 'bold 28px system-ui, sans-serif' : '600 21px system-ui, sans-serif'
    g.textAlign = 'center'
    g.fillText(label, sx, sy - (active ? 32 : 22))
  }
  // "Sou aquí" footer pill
  g.fillStyle = '#c01e2e'
  g.beginPath()
  g.roundRect(32, 540, 380, 52, 10)
  g.fill()
  g.fillStyle = '#ffffff'
  g.font = 'bold 26px system-ui, sans-serif'
  g.textAlign = 'left'
  g.fillText(highlight === 'sagrada' ? '● Sou aquí: Sagrada Família' : '● Sou aquí: Eixample', 52, 567)
  return c
}

function posterCanvas(title: string, subtitle: string, bgA: string, bgB: string, accent: string) {
  const [c, g] = makeCanvas(512, 720)
  const grad = g.createLinearGradient(0, 0, 512, 720)
  grad.addColorStop(0, bgA)
  grad.addColorStop(1, bgB)
  g.fillStyle = grad
  g.fillRect(0, 0, 512, 720)
  // Geometric modernist arch motif
  g.strokeStyle = accent
  g.lineWidth = 10
  for (let i = 0; i < 4; i++) {
    g.globalAlpha = 0.25 + i * 0.18
    g.beginPath()
    g.moveTo(96 + i * 32, 510)
    g.quadraticCurveTo(256, 80 + i * 54, 416 - i * 32, 510)
    g.stroke()
  }
  g.globalAlpha = 1
  g.fillStyle = accent
  g.fillRect(46, 544, 420, 6)
  g.fillStyle = '#ffffff'
  g.font = 'bold 54px Georgia, serif'
  g.textAlign = 'left'
  g.fillText(title, 46, 606, 420)
  g.fillStyle = '#eef0f4'
  g.font = '500 28px system-ui, sans-serif'
  g.fillText(subtitle, 46, 658, 420)
  return c
}

function ticketScreenCanvas() {
  const [c, g] = makeCanvas(384, 288)
  g.fillStyle = '#122c4a'
  g.fillRect(0, 0, 384, 288)
  g.fillStyle = '#c01e2e'
  g.fillRect(0, 0, 384, 48)
  g.fillStyle = '#ffffff'
  g.font = 'bold 26px system-ui, sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText('T-mobilitat  ·  TMB', 192, 24)
  const btns = [
    ['T-casual · 10 viatges', '#1f6fb2', 88],
    ['Bitllet senzill', '#2c8a56', 158],
    ['T-usual · 1 mes', '#9b368d', 228],
  ] as const
  for (const [label, col, y] of btns) {
    g.fillStyle = col
    g.beginPath()
    g.roundRect(34, y - 24, 316, 48, 8)
    g.fill()
    g.fillStyle = '#ffffff'
    g.font = 'bold 22px system-ui, sans-serif'
    g.fillText(label, 192, y)
  }
  return c
}

function clockCanvas(timeText: string) {
  const [c, g] = makeCanvas(256, 256)
  g.fillStyle = '#15181e'
  g.beginPath(); g.arc(128, 128, 124, 0, PI * 2); g.fill()
  g.fillStyle = '#f8f9fb'
  g.beginPath(); g.arc(128, 128, 110, 0, PI * 2); g.fill()
  for (let i = 0; i < 12; i++) {
    const a = (i * PI) / 6
    g.strokeStyle = '#1b1f26'
    g.lineWidth = i % 3 === 0 ? 10 : 5
    g.beginPath()
    g.moveTo(128 + 80 * Math.sin(a), 128 - 80 * Math.cos(a))
    g.lineTo(128 + 98 * Math.sin(a), 128 - 98 * Math.cos(a))
    g.stroke()
  }
  const [hh, mm] = timeText.split(':').map(Number)
  const ha = (((hh % 12) + mm / 60) * PI) / 6
  const ma = (mm * PI) / 30
  g.lineCap = 'round'
  g.strokeStyle = '#1b1f26'
  g.lineWidth = 11
  g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + 56 * Math.sin(ha), 128 - 56 * Math.cos(ha)); g.stroke()
  g.lineWidth = 7
  g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + 80 * Math.sin(ma), 128 - 80 * Math.cos(ma)); g.stroke()
  g.fillStyle = '#c01e2e'
  g.beginPath(); g.arc(128, 128, 10, 0, PI * 2); g.fill()
  return c
}

function destinationCanvas(line: string, lineColor: string, dest: string) {
  const [c, g] = makeCanvas(512, 96)
  g.fillStyle = '#090b0f'
  g.fillRect(0, 0, 512, 96)
  g.fillStyle = lineColor
  g.fillRect(10, 12, 86, 72)
  g.fillStyle = '#ffffff'
  g.font = 'bold 46px system-ui, sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(line, 53, 50)
  g.fillStyle = '#ffc145'
  g.font = 'bold 34px monospace'
  g.textAlign = 'left'
  g.fillText(dest, 114, 50, 382)
  return c
}

function tunnelSignCanvas(left: string, right: string) {
  const [c, g] = makeCanvas(1024, 180)
  g.fillStyle = '#0b7a4b'
  g.fillRect(0, 0, 1024, 180)
  g.strokeStyle = '#ffffff'
  g.lineWidth = 8
  g.strokeRect(12, 12, 1000, 156)
  g.fillStyle = '#ffffff'
  g.font = 'bold 44px system-ui, sans-serif'
  g.textBaseline = 'middle'
  g.textAlign = 'left'
  g.fillText(left, 44, 92, 460)
  g.textAlign = 'right'
  g.fillText(right, 980, 92, 460)
  return c
}

function metroBench(ctx: MetroCtx, x: number, z: number) {
  // Contemporary Barcelona stainless-steel & slatted timber platform bench hugging the south wall.
  ctx.box(steelDark, [x - 1.05, -17.78, z], [0.1, 0.44, 0.46], 0, 2)
  ctx.box(steelDark, [x + 1.05, -17.78, z], [0.1, 0.44, 0.46], 0, 2)
  ctx.box(steel, [x, -17.56, z], [2.5, 0.06, 0.5], 0, 2)
  for (let i = 0; i < 4; i++) {
    ctx.box(benchWood, [x, -17.52, z - 0.18 + i * 0.12], [2.46, 0.035, 0.095], 0, 1)
  }
  // Low backrest & sleek slim brushed-steel armrests
  for (const s of [-1, 0, 1]) {
    ctx.box(steel, [x + s * 1.15, -17.4, z], [0.035, 0.24, 0.42], 0, 2)
    ctx.box(steelDark, [x + s * 1.05, -17.28, z + 0.21], [0.06, 0.5, 0.055], 0, 2)
  }
  ctx.box(benchWood, [x, -17.16, z + 0.2], [2.46, 0.24, 0.055], 0, 1)
}

function ticketMachine(ctx: MetroCtx, x: number, z: number, screenMat: HTMLCanvasElement) {
  // T-mobilitat vending kiosk tucked flush against the south wall.
  ctx.box(tmbRed, [x, -17.02, z], [1.18, 1.96, 0.56], 0, 2)
  ctx.box(steelDark, [x, -17.05, z - 0.29], [1.02, 1.56, 0.04], 0, 2)
  ctx.box(carWhite, [x, -16.16, z - 0.31], [1.06, 0.22, 0.05], 0, 2)
  panel(ctx, screenMat, [x, -16.72, z - 0.32], 0.72, 0.54, PI, true)
  // Contactless reader, coin/card slot & ticket tray
  ctx.box(0x1f6fb2, [x - 0.32, -17.18, z - 0.315], [0.22, 0.16, 0.04], 0, 2)
  ctx.box(steel, [x + 0.24, -17.18, z - 0.315], [0.26, 0.12, 0.04], 0, 2)
  ctx.box(0x101318, [x, -17.56, z - 0.31], [0.58, 0.16, 0.05], 0, 2)
  ctx.box(ledWhite, [x, -16.03, z - 0.22], [1.08, 0.05, 0.14], 0, 4)
}

function buildTrain(
  ctx: MetroCtx,
  xStart: number,
  cars: number,
  line: string,
  lineColor: string,
  dest: string,
  frontDir: -1 | 1,
  openDoors: boolean,
) {
  const carLen = 17.4
  const gap = 0.7
  const trackZ = -116.6
  const bodyW = 2.94
  const halfW = bodyW / 2
  const railTop = -18.52
  const floorY = -17.88
  const roofY = -14.88
  const bodyH = roofY - floorY // 3.0 m
  const destCanvas = destinationCanvas(line, lineColor, dest)
  const frontEnd = frontDir === -1 ? xStart : xStart + cars * carLen + (cars - 1) * gap
  const rearEnd = frontDir === -1 ? xStart + cars * carLen + (cars - 1) * gap : xStart

  for (let c = 0; c < cars; c++) {
    const cx0 = xStart + c * (carLen + gap)
    const cx = cx0 + carLen / 2

    // Bogies (2 per car) resting cleanly on rails at y = -18.52
    for (const bx of [cx - 5.6, cx + 5.6]) {
      ctx.box(carSkirt, [bx, -18.18, trackZ], [2.5, 0.26, 2.05], 0, 2)
      // Side bolster frames & coil springs
      for (const s of [-1, 1]) {
        ctx.box(steelDark, [bx, -18.18, trackZ + s * 1.02], [2.7, 0.2, 0.14], 0, 2)
        for (const ox of [-0.95, 0.95]) {
          // Steel wheels resting on rail top -18.52
          ctx.f.add(
            ctx.pigment(steelDark, 2),
            ctx.tube,
            [bx + ox, -18.13, trackZ + s * 0.75],
            [0.39, 0.14, 0.39],
            new T.Quaternion().setFromEuler(new T.Euler(PI / 2, 0, 0)),
          )
          ctx.f.add(
            ctx.pigment(steel, 2),
            ctx.tube,
            [bx + ox, -18.13, trackZ + s * 0.83],
            [0.2, 0.04, 0.2],
            new T.Quaternion().setFromEuler(new T.Euler(PI / 2, 0, 0)),
          )
        }
        for (const ox of [-0.36, 0.36]) {
          ctx.disc(tmbRed, [bx + ox, -18.02, trackZ + s * 0.98], 0.09, 0.24, 2)
        }
      }
    }
    // Underfloor traction / inverter boxes
    ctx.box(carSkirt, [cx, -18.14, trackZ], [6.2, 0.42, 2.15], 0, 2)

    // Car interior shell: floor, ceiling LED strip, longitudinal TMB seats & stainless handrails
    ctx.box(0x525760, [cx, floorY + 0.04, trackZ], [carLen - 0.1, 0.08, bodyW - 0.16], 0, 0)
    ctx.box(0xe2e6ea, [cx, roofY - 0.06, trackZ], [carLen - 0.1, 0.12, bodyW - 0.16], 0, 0)
    ctx.box(ledWhite, [cx, roofY - 0.16, trackZ - 0.38], [carLen - 1.2, 0.05, 0.22], 0, 4)
    ctx.box(ledWhite, [cx, roofY - 0.16, trackZ + 0.38], [carLen - 1.2, 0.05, 0.22], 0, 4)
    // Interior longitudinal seats aligned with window bays (never blocking doorways!)
    const seatCol = c % 2 === 0 ? l5Blue : tmbRed
    for (const sx of [cx - 4.0, cx, cx + 4.0]) {
      for (const s of [-1, 1]) {
        ctx.box(seatCol, [sx, floorY + 0.46, trackZ + s * 1.12], [2.15, 0.09, 0.44], 0, 2)
        ctx.box(seatCol, [sx, floorY + 0.72, trackZ + s * 1.32], [2.15, 0.44, 0.07], 0, 2)
      }
      // Subtle dark opposite-wall window band & interior doorway frame depth
      ctx.box(carGlass, [sx, floorY + 1.72, trackZ - halfW + 0.14], [2.35, 1.16, 0.04], 0, 11)
    }
    // End-of-car priority seat benches
    for (const sx of [cx - 7.7, cx + 7.7]) {
      ctx.box(seatCol, [sx, floorY + 0.46, trackZ - 1.12], [1.4, 0.09, 0.44], 0, 2)
      ctx.box(seatCol, [sx, floorY + 0.72, trackZ - 1.32], [1.4, 0.44, 0.07], 0, 2)
    }
    // Vertical stainless grab poles at doorways & overhead rails with hanging straps
    for (const px of [cx - 4.0, cx, cx + 4.0]) {
      ctx.rod(steel, [px, floorY + 0.08, trackZ], [px, roofY - 0.12, trackZ], 0.024, 2)
    }
    for (const s of [-1, 1]) {
      ctx.rod(steel, [cx - carLen / 2 + 1.0, roofY - 0.56, trackZ + s * 0.78], [cx + carLen / 2 - 1.0, roofY - 0.56, trackZ + s * 0.78], 0.02, 2)
      for (let gx = -6.8; gx <= 6.8; gx += 1.7) {
        ctx.rod(steelDark, [cx + gx, roofY - 0.56, trackZ + s * 0.78], [cx + gx, roofY - 0.78, trackZ + s * 0.78], 0.008, 2)
        ctx.box(safetyYellow, [cx + gx, roofY - 0.82, trackZ + s * 0.78], [0.06, 0.08, 0.02], 0, 2)
      }
    }

    // Exterior white skirt, lower crimson TMB band, roofline, HVAC pods
    ctx.box(carSkirt, [cx, floorY + 0.08, trackZ], [carLen, 0.16, bodyW], 0, 2)
    ctx.box(carWhite, [cx, roofY + 0.08, trackZ], [carLen, 0.22, bodyW - 0.14], 0, 2)
    ctx.box(steelDark, [cx - 4.4, roofY + 0.28, trackZ], [3.6, 0.24, 1.9], 0, 2)
    ctx.box(steelDark, [cx + 4.4, roofY + 0.28, trackZ], [3.6, 0.24, 1.9], 0, 2)

    // Back wall (-Z side, facing away from platform)
    ctx.box(carWhite, [cx, floorY + bodyH / 2, trackZ - halfW + 0.06], [carLen, bodyH, 0.12], 0, 2)
    ctx.box(tmbRed, [cx, floorY + 0.58, trackZ - halfW - 0.01], [carLen, 0.78, 0.03], 0, 2)

    // Platform-facing (+Z) side wall built with 4 real double-door bays & tinted windows
    const pz = trackZ + halfW - 0.05
    // Continuous lower band below windows (split only at open doors!)
    // Door centres relative to car centre: -6.0, -2.0, +2.0, +6.0 (each 1.32 m wide)
    const doorOffsets = [-6.0, -2.0, 2.0, 6.0]
    const pillarSpans: [number, number][] = [
      [-carLen / 2, -6.66],
      [-5.34, -2.66],
      [-1.34, 1.34],
      [2.66, 5.34],
      [6.66, carLen / 2],
    ]
    // Header fascia across entire side above doors/windows
    ctx.box(carWhite, [cx, roofY - 0.28, pz], [carLen, 0.56, 0.1], 0, 2)
    ctx.box(tmbRed, [cx, roofY - 0.42, pz + 0.055], [carLen, 0.14, 0.02], 0, 2)
    for (const [a, b] of pillarSpans) {
      const pw = b - a
      const px = cx + (a + b) / 2
      // Lower white + red side body panel
      ctx.box(carWhite, [px, floorY + 0.52, pz], [pw, 0.96, 0.1], 0, 2)
      ctx.box(tmbRed, [px, floorY + 0.5, pz + 0.055], [pw, 0.34, 0.02], 0, 2)
      // Open glazed window bay so the bright LED-lit passenger interior, benches & grab poles shine through
      ctx.box(steelDark, [px, floorY + 1.01, pz + 0.015], [pw, 0.05, 0.12], 0, 2)
      ctx.box(steelDark, [px, floorY + 2.41, pz + 0.015], [pw, 0.05, 0.12], 0, 2)
      // Thin vertical mullions framing each window
      ctx.box(carWhite, [cx + a + 0.08, floorY + 1.72, pz], [0.16, 1.48, 0.1], 0, 2)
      ctx.box(carWhite, [cx + b - 0.08, floorY + 1.72, pz], [0.16, 1.48, 0.1], 0, 2)
    }
    // 4 double sliding doors per car (open on middle bays of Train 1 at Sagrada Família)
    doorOffsets.forEach((off, dIdx) => {
      const dx = cx + off
      const isOpen = openDoors && c === 1 && (dIdx === 1 || dIdx === 2)
      const slide = isOpen ? 0.56 : 0
      // Yellow threshold safety strip inside open door
      ctx.box(safetyYellow, [dx, floorY + 0.06, pz + 0.02], [1.32, 0.05, 0.18], 0, 2)
      for (const s of [-1, 1]) {
        const lx = dx + s * (0.33 + slide)
        ctx.box(tmbRed, [lx, floorY + 1.16, pz + 0.065], [0.64, 2.24, 0.05], 0, 2)
        // Bright subtle inner door window frame (dark tinted strip flush inside leaf)
        ctx.box(steelDark, [lx, floorY + 1.62, pz + 0.092], [0.46, 1.02, 0.018], 0, 2)
        ctx.box(carGlass, [lx, floorY + 1.62, pz + 0.102], [0.4, 0.96, 0.012], 0, 11)
        ctx.box(steel, [lx - s * 0.28, floorY + 1.16, pz + 0.095], [0.05, 2.2, 0.02], 0, 2)
      }
      if (isOpen) {
        // Green illuminated door-open indicator above doorway
        ctx.box(signalGreen, [dx, roofY - 0.36, pz + 0.07], [0.42, 0.07, 0.03], 0, 4)
      }
    })

    // Flexible rubber inter-car gangway bellows
    if (c < cars - 1) {
      ctx.box(carSkirt, [cx0 + carLen + gap / 2, floorY + 1.38, trackZ], [gap + 0.08, 2.52, 2.18], 0, 1)
    }

    // Diamond/single-arm pantograph on the middle car (or car 0 for 2-car train) touching rigid catenary y = -14.42
    if (c === (cars === 3 ? 1 : 0)) {
      const py = roofY + 0.2
      const contactY = -14.42
      ctx.box(steelDark, [cx, py + 0.08, trackZ], [1.1, 0.14, 1.3], 0, 2)
      ctx.rod(steelDark, [cx - 0.35, py + 0.12, trackZ - 0.4], [cx + 0.45, (py + contactY) / 2, trackZ - 0.4], 0.032, 2)
      ctx.rod(steelDark, [cx - 0.35, py + 0.12, trackZ + 0.4], [cx + 0.45, (py + contactY) / 2, trackZ + 0.4], 0.032, 2)
      ctx.rod(tmbRed, [cx + 0.45, (py + contactY) / 2, trackZ - 0.4], [cx, contactY - 0.06, trackZ - 0.4], 0.026, 2)
      ctx.rod(tmbRed, [cx + 0.45, (py + contactY) / 2, trackZ + 0.4], [cx, contactY - 0.06, trackZ + 0.4], 0.026, 2)
      // Carbon collector shoe pressing on rigid catenary
      ctx.box(steel, [cx, contactY - 0.05, trackZ], [0.22, 0.07, 1.48], 0, 2)
    }
  }

  // Sculpted aerodynamic front & rear cab ends
  for (const isFront of [true, false]) {
    const endX = isFront ? frontEnd : rearEnd
    const out = isFront ? frontDir : -frontDir
    const yaw = out === -1 ? -PI / 2 : PI / 2
    // Nose bulk & TMB crimson front mask with dark panoramic surround & bumper trim
    ctx.box(carWhite, [endX + out * 0.24, floorY + 1.45, trackZ], [0.56, 2.86, bodyW - 0.08], 0, 2)
    ctx.box(tmbRed, [endX + out * 0.5, floorY + 1.18, trackZ], [0.2, 2.26, bodyW - 0.16], 0, 2)
    ctx.box(carSkirt, [endX + out * 0.48, floorY + 0.12, trackZ], [0.36, 0.4, bodyW - 0.12], 0, 2)
    ctx.box(steel, [endX + out * 0.65, floorY + 0.34, trackZ], [0.08, 0.09, bodyW - 0.2], 0, 2)
    // Black framed panoramic dark windshield + side grab rails
    ctx.box(0x111419, [endX + out * 0.56, floorY + 1.94, trackZ], [0.1, 1.24, bodyW - 0.32], 0, 2)
    ctx.box(carGlass, [endX + out * 0.60, floorY + 1.94, trackZ], [0.06, 1.08, bodyW - 0.5], 0, 11)
    for (const s of [-1, 1]) {
      ctx.rod(steel, [endX + out * 0.64, floorY + 0.6, trackZ + s * 1.32], [endX + out * 0.64, floorY + 1.45, trackZ + s * 1.32], 0.018, 2)
    }
    // Windshield wiper
    ctx.rod(carSkirt, [endX + out * 0.64, floorY + 1.42, trackZ - 0.1], [endX + out * 0.64, floorY + 2.22, trackZ + 0.24], 0.02, 2)
    // Glowing LED destination display above windshield
    panel(ctx, destCanvas, [endX + out * 0.63, floorY + 2.66, trackZ], 1.72, 0.32, yaw, true)
    // Twin bright LED headlights (front) or crimson taillights (rear)
    for (const s of [-1, 1]) {
      ctx.box(isFront ? ledWarm : signalRed, [endX + out * 0.62, floorY + 0.78, trackZ + s * 0.96], [0.06, 0.24, 0.44], 0, 4)
    }
    // Scharfenberg automatic central coupler
    ctx.box(steelDark, [endX + out * 0.88, railTop + 0.56, trackZ], [0.68, 0.24, 0.42], 0, 2)
    ctx.box(steel, [endX + out * 1.18, railTop + 0.56, trackZ], [0.16, 0.34, 0.56], 0, 2)
  }
}

function staffDoorCanvas() {
  const [c, g] = makeCanvas(512, 160)
  g.fillStyle = '#c01e2e'
  g.fillRect(0, 0, 512, 160)
  g.strokeStyle = '#ffffff'
  g.lineWidth = 6
  g.strokeRect(10, 10, 492, 140)
  g.fillStyle = '#ffffff'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.font = 'bold 42px system-ui, sans-serif'
  g.fillText('PERSONAL TMB', 256, 58)
  g.font = '600 28px system-ui, sans-serif'
  g.fillText('Accés restringit · Sortida emerg.', 256, 112)
  return c
}

function tunnelPortalSignCanvas() {
  const [c, g] = makeCanvas(512, 140)
  g.fillStyle = '#e3b133'
  g.fillRect(0, 0, 512, 140)
  g.fillStyle = '#181b20'
  g.fillRect(10, 10, 492, 120)
  g.fillStyle = '#e3b133'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.font = 'bold 38px system-ui, sans-serif'
  g.fillText('TÚNEL · VIA ACTIVA', 256, 50)
  g.fillStyle = '#ffffff'
  g.font = '600 26px system-ui, sans-serif'
  g.fillText('PROHIBIT PASSAR · 750 V', 256, 98)
  return c
}

function speedLimitCanvas(kmh: string) {
  const [c, g] = makeCanvas(256, 256)
  g.fillStyle = '#c01e2e'
  g.beginPath(); g.arc(128, 128, 120, 0, PI * 2); g.fill()
  g.fillStyle = '#f4f6f8'
  g.beginPath(); g.arc(128, 128, 92, 0, PI * 2); g.fill()
  g.fillStyle = '#181b20'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.font = 'bold 112px system-ui, sans-serif'
  g.fillText(kmh, 128, 134)
  return c
}

/** Builds the complete high-detail Barcelona TMB Metro level at y = -18. */
export function buildMetro(ctx: MetroCtx) {
  // 1. Split floor: terrazzo platform (z = -114.65..-105.0) & continuous recessed track bed (x = -95..237)
  ctx.floor(71, -109.825, 236, 9.65, -18, terrazzo, 6)
  // Vertical pit wall dropping cleanly from platform edge below recessed track pit floor (-18.92..-18.00)
  ctx.box(graniteDark, [71, -18.46, -114.68], [236, 0.92, 0.18], 0, 0)
  // Overhanging granite coping slab & yellow tactile warning strip along platform edge
  ctx.box(graniteDark, [71, -17.995, -114.74], [236, 0.08, 0.34], 0, 0)
  ctx.box(safetyYellow, [71, -17.988, -114.28], [236, 0.022, 0.34], 0, 2)
  for (let x = -46; x < 188; x += 1.2) {
    ctx.box(0xcfa026, [x, -17.974, -114.28], [0.5, 0.008, 0.24], 0, 2)
  }

  // Continuous recessed track bed trough (x = -95..237), sleepers, rails, fasteners & HV wall cables
  ctx.box(pitConcrete, [71, -18.84, -116.85], [332, 0.16, 4.6], 0, 0)
  ctx.box(0x16181c, [71, -18.75, -116.6], [332, 0.04, 0.38], 0, 0) // central drain trough
  // Dark concrete lower plinth sealing the entire north track wall below tiled zone (-18.94..-17.98)
  ctx.box(pitConcrete, [71, -18.46, -119.0], [332, 0.96, 0.36], 0, 0)
  for (const rz of [-117.35, -115.85]) {
    // Rail foot, web and polished running head (top y = -18.52)
    ctx.box(steelDark, [71, -18.69, rz], [332, 0.05, 0.16], 0, 2)
    ctx.box(steelDark, [71, -18.61, rz], [332, 0.12, 0.05], 0, 2)
    ctx.box(steel, [71, -18.545, rz], [332, 0.05, 0.09], 0, 2)
  }
  for (let x = -94; x < 236; x += 0.78) {
    ctx.box(0x4b4a46, [x, -18.74, -116.6], [0.22, 0.11, 2.38], 0, 0)
    // Rail clip chairs
    for (const rz of [-117.35, -115.85]) {
      ctx.box(steelDark, [x, -18.675, rz], [0.24, 0.035, 0.28], 0, 2)
    }
  }
  // Trackside red HV cables on concrete brackets along the full north track wall
  for (const [cy, col] of [
    [-17.4, tmbRed],
    [-17.18, tmbRed],
    [-16.96, safetyYellow],
  ] as const) {
    ctx.box(col, [71, cy, -118.76], [332, 0.06, 0.08], 0, 2)
  }

  // 2. Overhead rigid catenary (*catenària rígida*) across station + continuation bores (x = -95..237)
  ctx.box(steel, [71, -14.34, -116.6], [332, 0.11, 0.14], 0, 2)
  ctx.box(copper, [71, -14.42, -116.6], [332, 0.03, 0.04], 0, 2)
  for (let x = -92; x < 236; x += 6) {
    ctx.box(steelDark, [x, -13.62, -116.6], [0.1, 1.38, 0.1], 0, 2)
    ctx.box(0xd9d2c5, [x, -14.12, -116.6], [0.14, 0.26, 0.14], 0, 2) // ceramic insulator
    ctx.box(steelDark, [x, -14.22, -116.6], [0.26, 0.08, 0.34], 0, 2)
  }

  // 3. Outer station/tunnel shell walls & pierced ceiling slab
  ctx.box(tileCream, [71, -15.4, -119], [236, 5.24, 0.312], 0, 0)
  for (const [l, r] of [
    [-47, -39],
    [-35, 35],
    [39, 189],
  ]) {
    ctx.box(tileCream, [(l + r) / 2, -15.4, -105], [r - l, 5.24, 0.23], 0, 0)
    // Dark granite skirting along south platform wall
    ctx.box(graniteDark, [(l + r) / 2, -17.78, -105.13], [r - l, 0.44, 0.05], 0, 0)
  }
  ctx.box(ceilingDark, [71, -12.8, -112], [236, 0.31, 14], 0, ctx.piercedSlab)

  // Platform end bulkheads (z = -114.65..-105) + open track tunnel portals + 48 m continuation bore tunnels
  const staffSign = staffDoorCanvas()
  const portalWarn = tunnelPortalSignCanvas()
  const speed50 = speedLimitCanvas('50')
  for (const [endX, inward, boreStart, boreEnd] of [
    [-47, 1, -95, -47],
    [189, -1, 189, 237],
  ] as const) {
    // Full-height tiled platform bulkhead wall (-18.98..-12.74) with skirting & TMB trim
    ctx.box(tileCream, [endX, -15.86, -109.825], [0.28, 6.24, 9.65], 0, 0)
    ctx.box(graniteDark, [endX + inward * 0.16, -17.78, -109.825], [0.06, 0.44, 9.65], 0, 0)
    ctx.box(endX < 0 ? tmbRed : l5Blue, [endX + inward * 0.17, -14.08, -109.825], [0.06, 0.34, 9.4], 0, 2)
    ctx.box(steel, [endX + inward * 0.16, -15.4, -114.48], [0.08, 5.2, 0.1], 0, 2)
    // Recessed steel technical staff door
    const doorX = endX + inward * 0.18
    ctx.box(steelDark, [doorX, -16.82, -108.6], [0.08, 2.36, 1.32], 0, 2)
    ctx.box(steel, [doorX + inward * 0.03, -16.84, -108.6], [0.05, 2.22, 1.14], 0, 2)
    ctx.box(carGlass, [doorX + inward * 0.055, -16.32, -108.6], [0.03, 0.46, 0.38], 0, 11)
    ctx.box(steelDark, [doorX + inward * 0.06, -16.92, -109.02], [0.08, 0.05, 0.16], 0, 2)
    panel(ctx, staffSign, [doorX + inward * 0.05, -15.32, -108.6], 1.24, 0.38, inward > 0 ? PI / 2 : -PI / 2, true)
    // Stainless platform-end safety guardrail keeping passengers clear of track portal
    const railX = endX + inward * 0.28
    ctx.rod(steel, [railX, -16.95, -114.55], [railX, -16.95, -113.15], 0.032, 2)
    ctx.rod(steel, [railX, -17.45, -114.55], [railX, -17.45, -113.15], 0.025, 2)
    for (const rz of [-114.5, -113.82, -113.15]) {
      ctx.rod(steelDark, [railX, -18.0, rz], [railX, -16.92, rz], 0.032, 2)
    }
    // Concrete track tunnel portal spandrel & jambs framing the open bore
    ctx.box(pitConcrete, [endX, -13.12, -116.825], [0.42, 0.86, 4.7], 0, 0)
    ctx.box(pitConcrete, [endX, -15.86, -114.68], [0.42, 6.24, 0.24], 0, 0)
    ctx.box(pitConcrete, [endX, -15.86, -118.88], [0.42, 6.24, 0.3], 0, 0)
    panel(ctx, portalWarn, [endX + inward * 0.24, -13.18, -116.6], 1.78, 0.48, inward > 0 ? PI / 2 : -PI / 2, true)
    // Trackside speed limit disc & portal block signal
    ctx.f.add(
      ctx.pigment(steelDark, 2),
      ctx.tube,
      [endX + inward * 0.26, -16.05, -114.92],
      [0.26, 0.06, 0.26],
      new T.Quaternion().setFromEuler(new T.Euler(0, 0, PI / 2)),
    )
    panel(ctx, speed50, [endX + inward * 0.3, -16.05, -114.92], 0.48, 0.48, inward > 0 ? PI / 2 : -PI / 2, true, clockDisc)
    ctx.rod(steelDark, [endX + inward * 0.8, -18.78, -118.42], [endX + inward * 0.8, -15.6, -118.42], 0.055, 2)
    ctx.box(0x13161b, [endX + inward * 0.8, -15.72, -118.42], [0.22, 0.92, 0.34], 0, 2)
    ctx.disc(inward > 0 ? signalRed : signalGreen, [endX + inward * 0.92, -15.5, -118.42], 0.1, 0.04, 4)
    ctx.disc(inward > 0 ? 0x26322b : 0x352224, [endX + inward * 0.92, -15.92, -118.42], 0.1, 0.04, 0)

    // 48 m sealed continuation bore tunnel (-18.98..-12.65) receding into dark fog
    const boreLen = boreEnd - boreStart
    const boreMid = (boreStart + boreEnd) / 2
    ctx.box(pitConcrete, [boreMid, -15.86, -119.0], [boreLen + 0.4, 6.24, 0.34], 0, 0)
    ctx.box(pitConcrete, [boreMid, -15.86, -114.65], [boreLen + 0.4, 6.24, 0.28], 0, 0)
    ctx.box(0x1d2026, [boreMid, -12.78, -116.825], [boreLen + 0.4, 0.32, 4.75], 0, 0)
    // Pitch-black far bulkhead closing the end of the tunnel bore cleanly
    const farX = endX < 0 ? boreStart : boreEnd
    ctx.box(0x080a0d, [farX, -15.86, -116.825], [0.35, 6.32, 4.9], 0, 0)
    // Precast TBM ribs every 3 m & dim maintenance LEDs every 12 m
    for (let bx = boreStart + 1.5; bx < boreEnd; bx += 3) {
      ctx.curve(0x52565e, [bx, -18.7, -114.88], [bx, -13.06, -116.825], [bx, -13.1, -114.88], 0.18, 0)
      ctx.curve(0x52565e, [bx, -18.7, -118.78], [bx, -13.06, -116.825], [bx, -13.1, -118.78], 0.18, 0)
    }
    for (let bx = boreStart + 6; bx < boreEnd - 3; bx += 12) {
      ctx.box(steelDark, [bx, -13.45, -115.0], [2.2, 0.08, 0.18], 0, 2)
      ctx.box(ledWhite, [bx, -13.49, -115.06], [2.0, 0.045, 0.09], 0, 4)
    }
  }

  // Shared high-resolution canvases
  const sfSign = stationSignCanvas('Sagrada Família', [
    { label: 'L2', color: '#9b368d' },
    { label: 'L5', color: '#0065b0' },
  ])
  const eixSign = stationSignCanvas('Eixample', [
    { label: 'L2', color: '#9b368d' },
    { label: 'L5', color: '#0065b0' },
  ])
  const sfMap = networkMapCanvas('sagrada')
  const eixMap = networkMapCanvas('eixample')
  const screenCanvas = ticketScreenCanvas()
  const sfDepart = departureCanvas(
    [
      ['L2', '#9b368d', 'Badalona Pompeu Fabra', '1 min'],
      ['L5', '#0065b0', "Vall d'Hebron", '4 min'],
    ],
    '16:30',
  )
  const eixDepart = departureCanvas(
    [
      ['L2', '#9b368d', 'Paral·lel', '2 min'],
      ['L5', '#0065b0', 'Cornellà Centre', '6 min'],
    ],
    '16:30',
  )
  const wfExitSf = wayfindingCanvas('Sortida · Basílica · C/ Provença', '← Escales · Ascensor', '#c01e2e', 'M')
  const wfTransfer = wayfindingCanvas('L2 · L5 · Connexió Eixample', 'Andana →', '#9b368d', 'L2')
  const wfExitEix = wayfindingCanvas('Sortida ↑ Eixample · Carrer de Mallorca', 'Ascensor →', '#0065b0', 'L5')
  const clockFace = clockCanvas('16:30')
  const posters = [
    posterCanvas('Sagrada Família', 'La llum de Gaudí · Barcelona', '#162842', '#2c4c70', '#f3b749'),
    posterCanvas('Modernisme', 'Arquitectura · Exposició permanent', '#4a1b2b', '#7b2a3c', '#f5d27a'),
    posterCanvas('Orgue', 'Concerts a la Basílica · 2026', '#19352f', '#285a4f', '#e7c16c'),
  ]
  const tunnelDist = tunnelSignCanvas('← 50 m  Sagrada Família', 'Eixample  40 m →')

  // 4. Station & tunnel bays (6 m rhythm across x = -44..188)
  for (let x = -44; x < 188; x += 6) {
    const tunnel = x > 46 && x < 140
    if (tunnel) {
      // Precast TBM concrete segmental lining ribs every 3 m
      for (const rx of [x, x + 3]) {
        ctx.curve(0x63676e, [rx, -18, -105.4], [rx, -13.12, -112], [rx, -13.05, -105.4], 0.22, 0)
        ctx.curve(0x63676e, [rx, -18, -118.6], [rx, -13.12, -112], [rx, -13.05, -118.6], 0.22, 0)
      }
      // Subtle maintenance light strip every 12 m
      if ((x - 52) % 12 === 0) {
        ctx.box(steelDark, [x, -13.38, -109.2], [2.6, 0.08, 0.24], 0, 2)
        ctx.box(ledWhite, [x, -13.43, -109.2], [2.4, 0.05, 0.14], 0, 4)
      }
      // Steel track-edge safety fence keeping tunnel pedestrians clear of live track pit
      ctx.rod(steelDark, [x, -17.0, -114.32], [x + 6, -17.0, -114.32], 0.04, 2)
      ctx.rod(steelDark, [x, -17.48, -114.32], [x + 6, -17.48, -114.32], 0.03, 2)
      for (const px of [x, x + 3]) {
        ctx.rod(steelDark, [px, -18.0, -114.32], [px, -16.95, -114.32], 0.035, 2)
      }
      // Emergency escape signage centered cleanly between concrete tunnel ribs (3 m bay)
      if (x === 64 || x === 88 || x === 112) {
        const sx = x + 1.5
        ctx.box(exitGreen, [sx, -15.9, -105.22], [2.36, 0.56, 0.08], 0, 2)
        panel(ctx, tunnelDist, [sx, -15.9, -105.28], 2.22, 0.46, PI, true)
        // Twin suspended tunnel jet ventilation fans anchored to ceiling slab
        for (const fz of [-108.4, -111.0]) {
          ctx.box(steelDark, [sx, -13.16, fz], [0.14, 0.42, 0.14], 0, 2)
          ctx.f.add(
            ctx.pigment(steelDark, 2),
            ctx.tube,
            [sx, -13.52, fz],
            [0.36, 2.1, 0.36],
            new T.Quaternion().setFromEuler(new T.Euler(0, 0, PI / 2)),
          )
          ctx.f.add(
            ctx.pigment(0x16191f, 0),
            ctx.tube,
            [sx - 1.07, -13.52, fz],
            [0.29, 0.05, 0.29],
            new T.Quaternion().setFromEuler(new T.Euler(0, 0, PI / 2)),
          )
        }
        // Red fire hydrant cabinet tucked cleanly inside bay
        ctx.box(tmbRed, [sx + 3.0, -16.9, -105.24], [0.76, 1.05, 0.22], 0, 2)
        ctx.box(carGlass, [sx + 3.0, -16.9, -105.36], [0.54, 0.72, 0.02], 0, 11)
      }
      continue
    }

    // Station acoustic ceiling baffles & suspended dual LED linear luminaires
    ctx.box(steelDark, [x, -13.14, -112], [0.34, 0.16, 13.78], 0, 2)
    for (const bx of [x + 1.5, x + 3.0, x + 4.5]) {
      ctx.box(ceilingDark, [bx, -13.22, -110.2], [0.06, 0.26, 9.2], 0, 2)
    }
    for (const lz of [-108.2, -112.1, -116.2]) {
      ctx.box(steelDark, [x, -13.42, lz], [4.6, 0.07, 0.26], 0, 2)
      ctx.box(ledWhite, [x, -13.47, lz], [4.45, 0.045, 0.18], 0, 4)
      ctx.rod(steel, [x - 1.8, -12.96, lz], [x - 1.8, -13.38, lz], 0.012, 2)
      ctx.rod(steel, [x + 1.8, -12.96, lz], [x + 1.8, -13.38, lz], 0.012, 2)
    }

    // Vertical stainless wall trim strips & TMB colour frieze along north track wall
    ctx.box(steel, [x, -15.4, -118.82], [0.08, 5.18, 0.05], 0, 2)
    ctx.box(x < 100 ? tmbRed : l5Blue, [x + 3, -15.55, -118.81], [6.0, 0.88, 0.08], 0, 2)
    ctx.box(x < 100 ? l2Purple : tmbRed, [x + 3, -14.98, -118.8], [6.0, 0.18, 0.09], 0, 2)
    if (x % 18 === 10 || x % 18 === -8) {
      panel(ctx, x < 100 ? sfSign : eixSign, [x, -15.56, -118.74], 4.2, 0.96, 0, true)
    }
    // South wall frieze (skip stairwell openings x = -39..-35 and 35..39)
    const southFree = (x > -33 && x < 33) || x < -41 || x > 41
    if (southFree) {
      ctx.box(steel, [x, -15.4, -105.13], [0.08, 5.18, 0.05], 0, 2)
      ctx.box(x < 100 ? tmbRed : l5Blue, [x + 3, -14.08, -105.14], [5.8, 0.34, 0.06], 0, 2)
    }
  }

  // 5. Dressed stainless-steel platform columns (preserving exact `post` barrier positions)
  for (const { box: [l, , t], kind } of barriers) {
    if (kind !== 'post') continue
    const px = l + 0.355
    const pz = t + 0.355
    const accent = px < 100 ? tmbRed : l5Blue
    ctx.disc(graniteDark, [px, -17.78, pz], 0.355, 0.44, 0)
    ctx.disc(steel, [px, -15.32, pz], 0.305, 4.65, 2)
    ctx.disc(accent, [px, -15.62, pz], 0.316, 0.72, 2)
    ctx.disc(steelDark, [px, -13.06, pz], 0.36, 0.24, 2)
    // Compact column-mounted waste bin & SOS intercom on selected columns (within footprint)
    if (Math.round(px) === -27 || Math.round(px) === 9 || Math.round(px) === 158) {
      ctx.box(tmbRed, [px + 0.33, -16.65, pz], [0.08, 0.56, 0.24], 0, 2)
      ctx.box(signalGreen, [px + 0.375, -16.46, pz], [0.02, 0.06, 0.06], 0, 4)
    }
    if (Math.round(px) === -9 || Math.round(px) === 27 || Math.round(px) === 167) {
      ctx.box(steelDark, [px - 0.39, -17.56, pz], [0.22, 0.76, 0.34], 0, 2)
      ctx.box(steel, [px - 0.39, -17.18, pz], [0.24, 0.06, 0.36], 0, 2)
    }
  }

  // 6. South platform wall furniture: benches, backlit maps, posters, ticket kiosks
  const benchXs = [-29, -15, -3, 9, 21, 152, 166, 176]
  for (const bx of benchXs) metroBench(ctx, bx, -105.48)

  const mapPlacements: [number, HTMLCanvasElement][] = [
    [-22, sfMap],
    [15, sfMap],
    [160, eixMap],
  ]
  for (const [mx, canvas] of mapPlacements) {
    ctx.box(steelDark, [mx, -16.18, -105.18], [3.36, 2.08, 0.14], 0, 2)
    panel(ctx, canvas, [mx, -16.18, -105.26], 3.16, 1.9, PI, true)
  }

  const posterXs = [-9, 3, 28, 171]
  posterXs.forEach((px, i) => {
    ctx.box(steelDark, [px, -16.15, -105.18], [1.46, 2.0, 0.14], 0, 2)
    panel(ctx, posters[i % posters.length], [px, -16.15, -105.26], 1.32, 1.84, PI, true)
  })

  for (const kx of [-42, 42, 144]) {
    ticketMachine(ctx, kx, -105.42, screenCanvas)
  }

  // 7. Overhead wayfinding gantries, LED departure boards & station clocks (all >= -15.25 m)
  const gantries: [number, number, HTMLCanvasElement][] = [
    [-33, -110.2, wfExitSf],
    [-10, -110.2, wfTransfer],
    [18, -110.2, wfExitSf],
    [154, -110.2, wfExitEix],
    [176, -110.2, wfExitEix],
  ]
  for (const [gx, gz, canvas] of gantries) {
    ctx.box(steelDark, [gx, -14.78, gz], [0.16, 0.62, 3.2], 0, 2)
    ctx.rod(steel, [gx, -12.96, gz - 1.3], [gx, -14.47, gz - 1.3], 0.02, 2)
    ctx.rod(steel, [gx, -12.96, gz + 1.3], [gx, -14.47, gz + 1.3], 0.02, 2)
    panel(ctx, canvas, [gx - 0.09, -14.78, gz], 3.04, 0.54, -PI / 2, true)
    panel(ctx, canvas, [gx + 0.09, -14.78, gz], 3.04, 0.54, PI / 2, true)
  }

  for (const [dx, canvas] of [
    [-24, sfDepart],
    [4, sfDepart],
    [159, eixDepart],
    [175, eixDepart],
  ] as const) {
    ctx.box(0x11151a, [dx, -14.84, -112.4], [0.22, 0.66, 2.7], 0, 2)
    ctx.rod(steel, [dx, -12.96, -113.4], [dx, -14.51, -113.4], 0.02, 2)
    ctx.rod(steel, [dx, -12.96, -111.4], [dx, -14.51, -111.4], 0.02, 2)
    panel(ctx, canvas, [dx - 0.12, -14.84, -112.4], 2.54, 0.56, -PI / 2, true)
    panel(ctx, canvas, [dx + 0.12, -14.84, -112.4], 2.54, 0.56, PI / 2, true)
    // Round double-sided Barcelona station clock using circular geometry (no square corners)
    ctx.f.add(
      ctx.pigment(steelDark, 2),
      ctx.tube,
      [dx, -14.84, -110.65],
      [0.34, 0.14, 0.34],
      new T.Quaternion().setFromEuler(new T.Euler(0, 0, PI / 2)),
    )
    panel(ctx, clockFace, [dx - 0.075, -14.84, -110.65], 0.63, 0.63, -PI / 2, true, clockDisc)
    panel(ctx, clockFace, [dx + 0.075, -14.84, -110.65], 0.63, 0.63, PI / 2, true, clockDisc)
  }

  // 8. Block trackside railway signals (*semàfors*) at tunnel portals & midpoint
  for (const [sx, green] of [
    [47.5, true],
    [93, false],
    [138.5, true],
  ] as const) {
    ctx.rod(steelDark, [sx, -18.78, -118.42], [sx, -15.6, -118.42], 0.055, 2)
    ctx.box(0x13161b, [sx, -15.72, -118.42], [0.22, 0.92, 0.34], 0, 2)
    ctx.disc(green ? signalGreen : 0x26322b, [sx - 0.12, -15.5, -118.42], 0.1, 0.04, green ? 4 : 0)
    ctx.disc(!green ? signalRed : 0x352224, [sx - 0.12, -15.92, -118.42], 0.1, 0.04, !green ? 4 : 0)
  }

  // 9. Two iconic Barcelona TMB 9000 trains resting on the tracks
  buildTrain(ctx, -18, 3, 'L2', '#9b368d', 'BADALONA POMPEU FABRA', -1, true)
  buildTrain(ctx, 149, 2, 'L5', '#0065b0', "VALL D'HEBRON", -1, false)
}
