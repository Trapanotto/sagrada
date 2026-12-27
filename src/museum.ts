import * as T from 'three'
import type { Fabric, XYZ } from './fabric'
import { barriers } from './below'

const { PI, sin, cos } = Math

export interface MuseumCtx {
  f: Fabric
  sheet: T.BufferGeometry
  tube: T.BufferGeometry
  box: (c: number, p: XYZ, size: XYZ, rot?: number, kind?: number) => void
  rod: (c: number, p: XYZ, q: XYZ, r: number, k?: number) => void
  ball: (c: number, p: XYZ, size: XYZ, k?: number) => void
  disc: (c: number, p: XYZ, r: number, h: number, k?: number) => void
  curve: (c: number, a: XYZ, b: XYZ, m: XYZ, r: number, k?: number) => void
  arch: (a: [number, number], b: [number, number], y: number, rise: number, r: number, c?: number) => void
  letter: (title: string, line: string, x: number, y: number, z: number, w: number, a?: number, base?: string) => void
  basilicaModel: (x: number, z: number, y: number, s: number) => void
  pigment: (c: number, kind?: number) => T.MeshStandardMaterial
  random: () => number
}

const cream = 0xeed6ab,
  sand = 0xc8a57e,
  ivory = 0xffedc9,
  oak = 0x784426,
  dark = 0x40261c,
  anthracite = 0x262930,
  steel = 0xbec5cc,
  iron = 0x282832,
  brass = 0xd69b48,
  white = 0xefe9de,
  glassTint = 0x20303b,
  ledWarm = 0xfff0d4

function makeCanvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return [c, c.getContext('2d')!] as const
}

function panel(ctx: MuseumCtx, canvas: HTMLCanvasElement, p: XYZ, w: number, h: number, yaw = 0, backlit = true) {
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const mat = new T.MeshStandardMaterial({
    name: 'sublevel',
    map,
    roughness: backlit ? 10 : 7,
  })
  ctx.f.add(mat, ctx.sheet, p, [w, h, 1], yaw)
}

function blueprintCanvas(title: string, subtitle: string, kind: 'elevation' | 'section' | 'hyperboloid' | 'plan') {
  const [c, g] = makeCanvas(768, 512)
  g.fillStyle = '#183354'
  g.fillRect(0, 0, 768, 512)
  // Technical blueprint grid
  g.strokeStyle = 'rgba(180, 215, 255, 0.14)'
  g.lineWidth = 1
  for (let x = 0; x <= 768; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 512); g.stroke() }
  for (let y = 0; y <= 512; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(768, y); g.stroke() }
  g.strokeStyle = '#d9ecff'
  g.lineWidth = 3
  g.strokeRect(20, 20, 728, 472)
  // Architectural line drawing
  g.strokeStyle = '#f2f8ff'
  g.lineWidth = 2.5
  if (kind === 'elevation') {
    const heights = [230, 260, 290, 385, 290, 260, 230]
    heights.forEach((h, i) => {
      const tx = 174 + i * 70
      g.beginPath()
      g.moveTo(tx - 16, 420)
      g.lineTo(tx - 6, 420 - h)
      g.lineTo(tx + 6, 420 - h)
      g.lineTo(tx + 16, 420)
      g.stroke()
    })
    g.beginPath(); g.moveTo(384, 35); g.lineTo(384, 70); g.moveTo(366, 52); g.lineTo(402, 52); g.stroke()
    g.strokeRect(140, 300, 488, 120)
  } else if (kind === 'section') {
    for (const x of [170, 260, 350, 418, 508, 598]) {
      g.beginPath(); g.moveTo(x, 420); g.lineTo(x, 220); g.stroke()
      for (const s of [-1, 1]) {
        g.beginPath(); g.moveTo(x, 220); g.lineTo(x + s * 42, 120); g.stroke()
      }
    }
    g.beginPath(); g.moveTo(140, 420); g.lineTo(628, 420); g.stroke()
  } else if (kind === 'hyperboloid') {
    for (let i = -8; i <= 8; i++) {
      g.beginPath()
      g.moveTo(384 + i * 18, 96)
      g.lineTo(384 - i * 24, 380)
      g.stroke()
    }
    g.beginPath(); g.ellipse(384, 238, 160, 62, 0, 0, PI * 2); g.stroke()
  } else {
    g.beginPath()
    g.moveTo(384, 78); g.lineTo(464, 150); g.lineTo(464, 210); g.lineTo(540, 210); g.lineTo(540, 300)
    g.lineTo(464, 300); g.lineTo(464, 410); g.lineTo(304, 410); g.lineTo(304, 300); g.lineTo(228, 300)
    g.lineTo(228, 210); g.lineTo(304, 210); g.lineTo(304, 150); g.closePath(); g.stroke()
    g.beginPath(); g.arc(384, 255, 40, 0, PI * 2); g.stroke()
  }
  // Caption bar
  g.fillStyle = 'rgba(12, 24, 40, 0.85)'
  g.fillRect(28, 426, 712, 58)
  g.fillStyle = '#ffffff'
  g.font = 'bold 28px Georgia, serif'
  g.textAlign = 'left'
  g.textBaseline = 'middle'
  g.fillText(title, 48, 456)
  g.fillStyle = '#b4d3f5'
  g.font = '500 20px system-ui, sans-serif'
  g.textAlign = 'right'
  g.fillText(subtitle, 720, 456)
  return c
}

function timelineCanvas() {
  const [c, g] = makeCanvas(1280, 420)
  g.fillStyle = '#1e2128'
  g.fillRect(0, 0, 1280, 420)
  g.fillStyle = '#d69b48'
  g.fillRect(0, 0, 1280, 10)
  g.fillStyle = '#f8f2e4'
  g.font = 'bold 38px Georgia, serif'
  g.textAlign = 'left'
  g.fillText('HISTÒRIA DEL TEMPLE  ·  1882 – 2026', 44, 62)
  // Axis line
  g.strokeStyle = '#d69b48'
  g.lineWidth = 6
  g.beginPath(); g.moveTo(68, 224); g.lineTo(1212, 224); g.stroke()
  const events: [string, string, number][] = [
    ['1882', 'Primera pedra', 100],
    ['1883', 'Antoni Gaudí', 310],
    ['1926', 'Mort de Gaudí', 520],
    ['1936', 'Guerra Civil', 730],
    ['2010', 'Consagració', 940],
    ['2026', 'Torre de Jesús', 1150],
  ]
  for (const [yr, label, x] of events) {
    g.fillStyle = '#f3d17a'
    g.beginPath(); g.arc(x, 224, 14, 0, PI * 2); g.fill()
    g.fillStyle = '#f5dea9'
    g.font = 'bold 34px Georgia, serif'
    g.textAlign = 'center'
    g.fillText(yr, x, 174)
    g.fillStyle = '#d9dee6'
    g.font = '500 24px system-ui, sans-serif'
    g.fillText(label, x, 286)
  }
  return c
}

function spectrumCanvas() {
  const [c, g] = makeCanvas(512, 320)
  const stops = ['#14248a', '#1b6fc9', '#06bbc4', '#16ab73', '#d4e679', '#f7b42c', '#ec5219', '#a31637']
  const w = 512 / stops.length
  stops.forEach((col, i) => {
    g.fillStyle = col
    g.fillRect(i * w, 0, w + 1, 320)
  })
  g.strokeStyle = '#181818'
  g.lineWidth = 6
  for (let i = 1; i < stops.length; i++) {
    g.beginPath(); g.moveTo(i * w, 0); g.lineTo(i * w, 320); g.stroke()
  }
  for (let y = 64; y < 320; y += 64) {
    g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke()
  }
  return c
}

function mirrorPlanCanvas() {
  const [c, g] = makeCanvas(768, 512)
  g.fillStyle = '#141920'
  g.fillRect(0, 0, 768, 512)
  g.strokeStyle = 'rgba(220, 185, 110, 0.35)'
  g.lineWidth = 3
  g.strokeRect(18, 18, 732, 476)
  // Soft reflective upright cathedral silhouette mirroring the hanging catenary strings above
  g.strokeStyle = 'rgba(255, 232, 178, 0.85)'
  g.lineWidth = 3
  for (const offset of [-180, -90, 0, 90, 180]) {
    const h = offset === 0 ? 340 : Math.abs(offset) === 90 ? 250 : 180
    g.beginPath()
    g.moveTo(384 + offset - 52, 440)
    g.quadraticCurveTo(384 + offset, 440 - h * 1.45, 384 + offset + 52, 440)
    g.stroke()
  }
  g.fillStyle = 'rgba(248, 224, 166, 0.72)'
  g.font = 'italic 26px Georgia, serif'
  g.textAlign = 'center'
  g.fillText('Reflexió erecta del model funicular', 384, 472)
  return c
}

function plaqueCanvas(title: string, subtitle: string) {
  const [c, g] = makeCanvas(512, 140)
  g.fillStyle = '#1d2026'
  g.fillRect(0, 0, 512, 140)
  g.strokeStyle = '#d69b48'
  g.lineWidth = 4
  g.strokeRect(8, 8, 496, 124)
  g.fillStyle = '#f8f0df'
  g.font = 'bold 34px Georgia, serif'
  g.textAlign = 'center'
  g.fillText(title, 256, 62, 464)
  g.fillStyle = '#d9b56e'
  g.font = '500 22px system-ui, sans-serif'
  g.fillText(subtitle, 256, 102, 464)
  return c
}

/** Builds the Museum, Funicular Hanging Model, Obrador Workshop & Sacristy at y = -10. */
export function buildMuseum(ctx: MuseumCtx) {
  const { box, rod, ball, disc, curve, arch, letter, basilicaModel } = ctx
  const h = -10
  const spectrum = spectrumCanvas()
  const mirrorPlan = mirrorPlanCanvas()
  const timeline = timelineCanvas()

  // 1. Museum exhibit cases, workshop benches, garage cars & sacristy cabinets
  const caseSpecs: [string, string][] = [
    ['El Temple · 1:50', '18 torres · model complet'],
    ['Hiperboloides', 'Reglades de llum · guix'],
    ['Columnes de doble gir', 'Pòrfir, basalt, granit'],
    ['Voltes catenàries', 'Geometria de l’equilibri'],
    ['Motlles del Naixement', 'Escultures i eines'],
    ['Llum i Vitralls', 'Espectre solar · Est / Oest'],
  ]
  // Explicit coordinate-based exhibit assignment so facing pairs never duplicate!
  const exhibitAt = (x: number, z: number) => {
    if (z < -54) return x < -10 ? 2 : x < 0 ? 0 : x < 10 ? 1 : 3
    if (z < -48) return x < -10 ? 5 : x < 0 ? 4 : x < 10 ? 5 : 2
    if (z < -35) return x < 0 ? 3 : 1
    return x < 0 ? 2 : 0
  }
  for (const { box: [l, r, t, b], kind, h: bh } of barriers) {
    if (bh !== -10) continue
    const x = (l + r) / 2,
      z = (t + b) / 2,
      w = r - l,
      d = b - t
    if (kind === 'case') {
      const exhibit = exhibitAt(x, z)
      const [label, sub] = caseSpecs[exhibit]
      // Anthracite plinth with brass shadow gap & stainless display vitrine
      box(anthracite, [x, h + 0.43, z], [w - 0.24, 0.86, d - 0.24], 0, 2)
      box(brass, [x, h + 0.87, z], [w - 0.12, 0.045, d - 0.12], 0, 2)
      box(cream, [x, h + 0.92, z], [w, 0.07, d], 0, 0)
      for (const side of [-1, 1]) {
        panel(ctx, plaqueCanvas(label, sub), [x, h + 0.56, z + side * (d * 0.5 - 0.11)], Math.min(1.85, w * 0.54), 0.48, side < 0 ? PI : 0, true)
      }
      // Corner glass-case frames & LED canopy light
      for (const i of [-1, 1])
        for (const j of [-1, 1])
          rod(steel, [x + w * 0.49 * i, h + 0.95, z + d * 0.48 * j], [x + w * 0.49 * i, h + 3.08, z + d * 0.48 * j], 0.022, 2)
      box(anthracite, [x, h + 3.1, z], [w, 0.09, d], 0, 2)
      box(ledWarm, [x, h + 3.03, z], [w - 0.6, 0.04, d - 0.6], 0, 4)
      // Six unique Gaudí exhibits inside
      if (exhibit === 0) {
        basilicaModel(x, z, h + 0.96, 0.86)
      } else if (exhibit === 1) {
        // Hyperboloid ring & parabolic saddle plaster models
        for (const s of [-1, 1]) {
          disc(brass, [x + s * 0.9, h + 1.05, z], 0.18, 0.16, 2)
          rod(brass, [x + s * 0.9, h + 1.12, z], [x + s * 0.9, h + 1.5, z], 0.025, 2)
          for (let k = 0; k < 12; k++) {
            const a = (k * PI * 2) / 12
            const px = x + s * 0.9
            rod(white, [px + 0.38 * cos(a), h + 1.48, z + 0.38 * sin(a)], [px + 0.38 * cos(a + 1.15), h + 2.48, z + 0.38 * sin(a + 1.15)], 0.032, 0)
          }
        }
      } else if (exhibit === 2) {
        // Double-twisted columns + material rock swatches
        for (let i = -1; i <= 1; i++) {
          const u = x + i * 1.04,
            y = h + 2.19 - 0.19 * Math.abs(i)
          disc(sand, [u, h + 1.04, z], 0.23, 0.16)
          rod(white, [u, h + 1.07, z], [u, y, z], 0.12)
          ball(ivory, [u, y, z], [0.16, 0.25, 0.16])
          for (const dx of [-1, 1])
            for (const dz of [-1, 1])
              rod(ivory, [u, y, z], [u + 0.36 * dx, h + 2.82, z + 0.48 * dz], 0.055)
        }
        // Stone sample blocks along front edge: porphyry, basalt, granite, sandstone
        const swatches = [0x8b4d46, 0x45474c, 0xa8a49c, 0xd4ba92]
        swatches.forEach((sc, si) => box(sc, [x - 0.9 + si * 0.6, h + 1.03, z + 0.64], [0.24, 0.14, 0.24], 0, 2))
      } else if (exhibit === 3) {
        // Catenary arches plaster study on oak jig
        box(oak, [x, h + 1.0, z], [w - 0.7, 0.08, d - 0.6], 0, 1)
        for (let i = -4; i <= 4; i++) {
          const u = x + i * 0.37
          arch([u, z - 0.7], [u, z + 0.7], h + 1.04, 1.72 - i * i * 0.045, 0.054, white)
        }
      } else if (exhibit === 4) {
        // Plaster relief casts & brass dividers
        box(white, [x - 0.85, h + 1.72, z], [1.4, 1.32, 0.18], 0, 0)
        for (let i = -2; i <= 2; i++) ball(ivory, [x - 0.85 + i * 0.24, h + 1.72, z + 0.11], [0.12, 0.26, 0.08], 0)
        disc(white, [x + 0.85, h + 1.24, z], 0.38, 0.48, 0)
        rod(brass, [x + 0.62, h + 1.0, z + 0.48], [x + 1.08, h + 1.0, z + 0.62], 0.018, 2)
      } else {
        // Backlit stained-glass spectrum panel
        box(anthracite, [x, h + 1.88, z], [w * 0.74, 1.66, 0.16], 0, 2)
        panel(ctx, spectrum, [x, h + 1.88, z + 0.09], w * 0.7, 1.54, 0, true)
        panel(ctx, spectrum, [x, h + 1.88, z - 0.09], w * 0.7, 1.54, PI, true)
      }
    } else if (kind === 'parking' || (kind === 'bench' && x < 0)) {
      const c = [0xc1b9b5, 0x3e4e59, 0x923c2b][Math.floor(ctx.random() * 3)]
      box(c, [x, h + 0.617, z], [4.42, 0.71, 1.82], 0, 2)
      box(0x30404a, [x, h + 1.126, z], [2.55, 0.628, 1.6], 0, 2)
      box(c, [x, h + 1.466, z], [2.62, 0.093, 1.63], 0, 2)
      for (const a of [-1, 1])
        for (const b of [-1, 1]) {
          rod(iron, [x + a * 1.427, h + 0.31, z + b * 0.737], [x + a * 1.427, h + 0.31, z + b * 0.963], 0.314)
          box(ivory, [x + a * 2.216, h + 0.66, z + b * 0.63], [0.03, 0.19, 0.39], 0, 4)
        }
      box(ivory, [x, h + 0.011, z + 1.54], [5, 0.018, 0.1])
    } else if (kind === 'bench' || kind === 'mould') {
      // Model workshop benches with angled drafting boards, blueprints, plaster studies & work lamps
      box(oak, [x, h + 0.9, z], [w, 0.12, d], 0, 1)
      box(anthracite, [x, h + 0.44, z], [w - 0.28, 0.87, d - 0.28], 0, 2)
      box(brass, [x, h + 0.78, z], [w - 0.22, 0.06, d - 0.22], 0, 2)
      if (kind === 'bench') {
        // Drafting board with mini blueprint & rolled tubes
        panel(ctx, blueprintCanvas('Estudi de façana', 'Obrador 1:20', 'elevation'), [x - 1.4, h + 1.0, z], 1.6, 1.05, 0, false)
        disc(0xded7c8, [x + 0.5, h + 1.04, z - 0.45], 0.06, 0.92)
        basilicaModel(x + 2.1, z, h + 0.96, 0.48)
        // Warm articulated work lamp
        rod(anthracite, [x - 0.2, h + 0.96, z - 0.65], [x - 0.2, h + 1.68, z - 0.45], 0.02, 2)
        disc(brass, [x - 0.2, h + 1.7, z - 0.32], 0.16, 0.12, 2)
        ball(ledWarm, [x - 0.2, h + 1.62, z - 0.32], [0.06, 0.06, 0.06], 4)
      } else {
        for (let i = 0; i < 6; i++) {
          const u = x + (ctx.random() - 0.5) * (w - 0.9),
            v = z + (ctx.random() - 0.5) * (d - 0.5)
          if (i % 2) disc(white, [u, h + 1.12, v], 0.13, 0.36)
          else box(cream, [u, h + 1.06, v], [0.64, 0.2, 0.42], ctx.random() * 0.4, 0)
        }
      }
    } else if (kind === 'pump' || kind === 'oak') {
      for (const s of [-1, 1]) {
        const u = x + s * 1.024
        if (kind === 'pump') {
          disc(0x416359, [u, h + 1.314, z], 0.716, 2.56, 2)
          for (const y of [0.189, 2.526]) disc(iron, [u, h + y, z], 0.76, 0.12, 2)
          rod(brass, [u, h + 2.5, z], [u, h + 4.39, z], 0.13, 2)
        } else {
          // Sacristy oak vestment cabinet with panelled doors, brass pulls, chalices & vestments
          box(oak, [u, h + 1.566, z], [1.97, 3.13, 2.14], 0, 1)
          for (let j = 0; j < 5; j++) box(brass, [u, h + 0.34 + 0.565 * j, z], [2.005, 0.055, 2.185], 0, 2)
          for (const face of [-1, 1]) {
            const fz = z + face * 1.08
            for (const dx of [-0.46, 0.46]) {
              box(dark, [u + dx, h + 1.72, fz], [0.76, 1.85, 0.04], 0, 1)
              box(oak, [u + dx, h + 1.72, fz + face * 0.015], [0.64, 1.7, 0.03], 0, 1)
              ball(brass, [u + dx + (dx < 0 ? 0.24 : -0.24), h + 1.48, fz + face * 0.055], [0.038, 0.038, 0.038], 2)
            }
          }
          // Folded liturgical vestments (red/gold/emerald) & chalices visible on top cornice
          const chasuble = [0x8c2328, 0xd4a442, 0x265c42][Math.abs(Math.round(z)) % 3]
          box(chasuble, [u, h + 3.22, z + 0.35], [1.1, 0.16, 0.7], 0, 0)
          disc(brass, [u - 0.48, h + 3.3, z - 0.45], 0.1, 0.32, 2)
          disc(brass, [u + 0.48, h + 3.28, z - 0.45], 0.08, 0.28, 2)
        }
      }
    }
  }

  // 2. Highlight: Gaudí's Hanging Funicular Model (#modell, x = 0, z = -36.4)
  // Upper ceiling floor-plan plate
  box(oak, [0, -5.24, -36.43], [7.8, 0.16, 5.4], 0, 1)
  for (let j = -3; j <= 3; j++) {
    const x = j * 1.064
    rod(dark, [x, -5.32, -38.97], [x, -5.32, -33.89], 0.067)
    for (let i = -2; i <= 2; i++) {
      const z = -36.43 + i * 1.18
      const p: XYZ = [x * 0.76, -8.82 + 0.18 * Math.abs(j) + 0.18 * Math.abs(i), z]
      for (const s of [-1, 1]) rod(brass, [x, -5.32, z + 0.32 * s], p, 0.014, 2)
      ball(0xd6c7aa, p, [0.115, 0.19, 0.115], 0)
      if (j < 3)
        curve(
          iron,
          p,
          [x * 0.76 + 0.808, p[1] + 0.16 * Math.sign(j + 0.1), z],
          [x * 0.76 + 0.408, p[1] - 0.65, z],
          0.017,
        )
    }
  }
  for (const z of [-38.97, -33.89]) rod(oak, [-3.36, -5.32, z], [3.36, -5.32, z], 0.083)
  // Oak & brass cabinet with upright-reflection mirror table directly underneath
  box(anthracite, [0, -9.76, -36.43], [8.03, 0.48, 5.69], 0, 2)
  box(brass, [0, -9.51, -36.43], [7.96, 0.04, 5.62], 0, 2)
  const mirrorMat = new T.MeshStandardMaterial({
    name: 'sublevel',
    map: (() => {
      const t = new T.CanvasTexture(mirrorPlan)
      t.colorSpace = T.SRGBColorSpace
      return t
    })(),
    roughness: 10,
  })
  ctx.f.add(
    mirrorMat,
    ctx.sheet,
    [0, -9.48, -36.43],
    [7.4, 5.1, 1],
    new T.Quaternion().setFromEuler(new T.Euler(-PI / 2, 0, 0)),
  )
  // Low protective brass railing corners inside model footprint
  for (const sx of [-3.88, 3.88]) {
    for (const sz of [-39.12, -33.74]) rod(brass, [sx, -9.52, sz], [sx, -8.56, sz], 0.032, 2)
    rod(brass, [sx, -8.56, -39.12], [sx, -8.56, -33.74], 0.024, 2)
  }
  for (const sz of [-39.12, -33.74]) rod(brass, [-3.88, -8.56, sz], [3.88, -8.56, sz], 0.024, 2)
  // Info lectern at front edge
  for (const x of [-1.22, 1.22]) rod(brass, [x, -9.57, -39.2], [x, -8.36, -39.2], 0.042, 2)
  box(oak, [0, -8.67, -39.24], [3.15, 0.83, 0.119], 0, 1)
  letter('La maqueta funicular', '1898–1908 · Schnüre und Gewichte', 0, -8.67, -39.31, 3.05, PI)
  letter('Taller de models', 'Sagrada Família · Obrador', 19.78, -6.22, -49.55, 3.65, -PI / 2)

  // 3. Museum backlit blueprints, historical timeline & seating (solid walls only)
  const bpElev = blueprintCanvas('Alçat · 18 Torres', 'Projecte original · 1:100', 'elevation')
  const bpSect = blueprintCanvas('Secció · Bosc de columnes', 'Estructura arborescent', 'section')
  const bpHyp = blueprintCanvas('Hiperboloides i llum', 'Geometria reglada', 'hyperboloid')
  const bpPlan = blueprintCanvas('Planta de la Basílica', 'Creu llatina · 5 naus', 'plan')

  // South wall z = -25 (free solid expanse x = -18..+18)
  box(anthracite, [0, -7.2, -25.24], [6.4, 2.24, 0.14], 0, 2)
  panel(ctx, timeline, [0, -7.2, -25.32], 6.1, 2.02, PI, true)
  box(anthracite, [-11.5, -7.25, -25.24], [4.2, 2.86, 0.14], 0, 2)
  panel(ctx, bpElev, [-11.5, -7.25, -25.32], 3.96, 2.64, PI, true)
  box(anthracite, [11.5, -7.25, -25.24], [4.2, 2.86, 0.14], 0, 2)
  panel(ctx, bpPlan, [11.5, -7.25, -25.32], 3.96, 2.64, PI, true)
  // Two sleek leather & oak museum benches tucked against south wall (outside walk axis)
  for (const bx of [-5.2, 5.2]) {
    box(anthracite, [bx, -9.76, -25.55], [2.4, 0.48, 0.56], 0, 2)
    box(oak, [bx, -9.5, -25.55], [2.46, 0.08, 0.62], 0, 1)
    box(0x3a2a24, [bx, -9.44, -25.55], [2.32, 0.08, 0.52], 0, 0)
  }

  // Solid side walls of main museum (x = ±19.8, z = -62..-54) + divider wall z = -47 (x = ±3.2)
  panel(ctx, bpSect, [-19.82, -7.2, -57.5], 3.9, 2.6, PI / 2, true)
  panel(ctx, bpHyp, [19.82, -7.2, -57.5], 3.9, 2.6, -PI / 2, true)
  box(anthracite, [-3.3, -7.25, -47.2], [3.6, 2.4, 0.12], 0, 2)
  panel(ctx, bpElev, [-3.3, -7.25, -47.28], 3.4, 2.2, PI, true)
  box(anthracite, [3.3, -7.25, -47.2], [3.6, 2.4, 0.12], 0, 2)
  panel(ctx, bpPlan, [3.3, -7.25, -47.28], 3.4, 2.2, PI, true)

  // 4. Museum black ceiling lighting tracks & cylindrical spotlights
  for (const x of [-12, 0, 12]) {
    box(anthracite, [x, -4.96, -44], [0.14, 0.12, 34], 0, 2)
    for (let z = -58; z <= -28; z += 6) {
      box(anthracite, [x, -5.08, z], [0.14, 0.14, 0.14], 0, 2)
      disc(anthracite, [x, -5.22, z], 0.12, 0.24, 2)
      ball(ledWarm, [x, -5.34, z], [0.085, 0.055, 0.085], 4)
    }
  }
  // Keep side-room ceiling strip lighting for workshop & garage
  for (const x of [-31, 31]) {
    for (let z = -60; z < -25; z += 7) {
      box(dark, [x, -5.02, z], [0.108, 0.185, 6.98])
      disc(brass, [x, -5.1, z], 0.28, 0.12, 2)
      disc(ledWarm, [x, -5.18, z], 0.2, 0.08, 4)
    }
  }

  // 5. Open Workshop (Obrador) east-wall shelving stocked with visible plaster models
  for (let z = -60; z <= -32; z += 7) {
    // Thin backing panel flush to wall + slender steel corner uprights so models stay visible!
    box(anthracite, [41.78, -7.5, z], [0.06, 4.9, 5.2], 0, 2)
    for (const uz of [z - 2.55, z, z + 2.55]) {
      box(anthracite, [41.22, -7.5, uz], [0.07, 4.9, 0.07], 0, 2)
    }
    for (const sy of [-9.1, -8.0, -6.9, -5.8]) {
      box(oak, [41.48, sy, z], [0.58, 0.06, 5.1], 0, 1)
      for (let k = -2; k <= 2; k++) {
        const mz = z + k * 0.96
        if ((k + Math.round(sy)) % 2 === 0) disc(white, [41.46, sy + 0.28, mz], 0.14, 0.48, 0)
        else box(cream, [41.46, sy + 0.22, mz], [0.34, 0.36, 0.42], 0, 0)
      }
    }
  }
  // Glass-front wall plaque inside sacristy
  letter('Sagristia', 'Paramenta · Calzes · Ornements', 31, -6.8, -89.76, 3.6, 0, '#3a2b24')
}
