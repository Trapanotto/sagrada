import * as T from 'three'
import type { Palette } from './atelier'
import { Fabric, circle, distantGeometry, seed, vec, type XYZ } from './fabric'
import type { Ground } from './ground'
import { engrave, wordWidth } from './letters'
import { Masonry } from './masonry'
import { pinnacle, spire } from './pinnacles'
import { bellTower, towerCorbel } from './towers'

const { sin, cos, PI, abs } = Math

function mosaicDisc(
  out: { xyz: number[]; col: number[]; idx: number[] },
  cx: number,
  cy: number,
  cz: number,
  radius: number,
  rings: number,
  segs: number,
  colors: number[],
) {
  const base = out.xyz.length / 3
  const c = new T.Color()
  const rand = seed(Math.round(abs(cx * 37 + cy * 19 + radius * 101)) + 7)
  c.setHex(colors[0])
  out.xyz.push(cx, cy, cz + 0.08)
  out.col.push(c.r, c.g, c.b)
  for (let r = 1; r <= rings; r++) {
    const t = r / rings
    const rad = radius * t
    const z = cz + 0.08 * (1 - t * t)
    const ringHex = colors[Math.min(colors.length - 1, r % colors.length)]
    for (let i = 0; i < segs; i++) {
      const a = (i * circle) / segs
      const jitter = 0.9 + 0.18 * rand()
      c.setHex(ringHex).multiplyScalar(jitter)
      out.xyz.push(cx + rad * cos(a), cy + rad * sin(a), z)
      out.col.push(c.r, c.g, c.b)
    }
  }
  for (let i = 0; i < segs; i++) {
    out.idx.push(base, base + 1 + i, base + 1 + ((i + 1) % segs))
  }
  for (let r = 1; r < rings; r++) {
    const r0 = base + 1 + (r - 1) * segs
    const r1 = base + 1 + r * segs
    for (let i = 0; i < segs; i++) {
      const n = (i + 1) % segs
      out.idx.push(r0 + i, r1 + i, r1 + n, r0 + i, r1 + n, r0 + n)
    }
  }
}

function buildFlutedShaft(
  out: Masonry,
  x: number,
  z: number,
  tall: number,
  segs: number,
  sides: number,
  rand: () => number,
) {
  for (let j = 0; j < segs; j++) {
    const t0 = j / segs,
      t1 = (j + 1) / segs
    const y0 = 1.45 + t0 * (tall - 1.45),
      y1 = 1.45 + t1 * (tall - 1.45)
    const r = (t: number) => 1.06 * (1 - 0.16 * sin(PI * t)) * (1 + 0.1 * t ** 3)
    const lean = (t: number) => -2.2 * t ** 1.4
    for (let i = 0; i < sides; i++) {
      const a0 = (i * circle) / sides,
        a1 = ((i + 1) * circle) / sides
      const flute = (a: number, t: number) => 1 + 0.085 * cos(8 * a + t * PI * 1.5)
      const pt = (a: number, t: number, y: number): XYZ => [
        x + r(t) * flute(a, t) * cos(a),
        y,
        z + lean(t) + r(t) * flute(a, t) * sin(a),
      ]
      out.quad(pt(a0, t0, y0), pt(a1, t0, y0), pt(a1, t1, y1), pt(a0, t1, y1), 0.85 + 0.17 * rand())
    }
  }
}

function buildPaterNosterDoor(bronze: Masonry, gold: Masonry, cx: number, cy: number, cz: number, w: number, h: number, yaw: number) {
  const c = cos(yaw),
    s = sin(yaw)
  const at = (lx: number, ly: number, lz: number): XYZ => [cx + lx * c - lz * s, cy + ly, cz + lx * s + lz * c]
  const hw = w / 2,
    hh = h / 2
  // Deep recessed cast-bronze leaf slab.
  bronze.quad(at(-hw, -hh, 0.11), at(hw, -hh, 0.11), at(hw, hh, 0.11), at(-hw, hh, 0.11), 0.72)
  bronze.quad(at(hw, -hh, -0.11), at(-hw, -hh, -0.11), at(-hw, hh, -0.11), at(hw, hh, -0.11), 0.62)
  bronze.quad(at(-hw, -hh, -0.11), at(-hw, -hh, 0.11), at(-hw, hh, 0.11), at(-hw, hh, -0.11), 0.66)
  bronze.quad(at(hw, -hh, 0.11), at(hw, -hh, -0.11), at(hw, hh, -0.11), at(hw, hh, 0.11), 0.66)
  bronze.quad(at(-hw, hh, 0.11), at(hw, hh, 0.11), at(hw, hh, -0.11), at(-hw, hh, -0.11), 0.84)
  // Raised coffer grid inspired by Subirachs' chased bronze doors.
  const cols = 3,
    rows = 7
  const padX = w / (cols * 6),
    padY = h / (rows * 7)
  const cellW = (w - padX * (cols + 1)) / cols
  const cellH = (h - padY * (rows + 1)) / rows
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const x0 = -hw + padX + col * (cellW + padX)
      const y0 = -hh + padY + r * (cellH + padY)
      const x1 = x0 + cellW,
        y1 = y0 + cellH
      const depth = 0.145 + ((r * 3 + col) % 3) * 0.022
      bronze.quad(at(x0, y0, depth), at(x1, y0, depth), at(x1, y1, depth), at(x0, y1, depth), 0.92)
      bronze.quad(at(x0, y0, 0.11), at(x1, y0, 0.11), at(x1, y0, depth), at(x0, y0, depth), 0.52)
      bronze.quad(at(x0, y1, depth), at(x1, y1, depth), at(x1, y1, 0.11), at(x0, y1, 0.11), 1.05)
      // Highlighted gilded relief bars evoking raised bronze lettering lines.
      for (let line = 0; line < 3; line++) {
        const ly = y0 + cellH * (0.25 + line * 0.25)
        const margin = cellW * (0.12 + ((r + col + line) % 2) * 0.08)
        gold.quad(
          at(x0 + margin, ly - 0.026, depth + 0.014),
          at(x1 - margin, ly - 0.026, depth + 0.014),
          at(x1 - margin, ly + 0.026, depth + 0.014),
          at(x0 + margin, ly + 0.026, depth + 0.014),
          1.12,
        )
      }
    }
  }
}

function addWord(out: Masonry, word: string, cx: number, y: number, z: number, h: number, shade = 1.14) {
  const w = wordWidth(word, h)
  engrave(out, word, cx - w / 2, y, h, (lx, ly, lz) => [lx, ly, z + lz], 0.075, shade, 0.09)
}

/**
 * Gaudí's completed South / Glory Facade: four apostle bell towers completing all
 * 18 towers, the hyperboloid seven-virtues portico framing the open rose window,
 * open bronze Pater Noster doors with raised gilded inscriptions, Credo cloud-pinnacles,
 * Venetian mosaic medallions, and framed warm night sconces — keeping the central
 * portal axis open and walkable.
 */
export function buildGlory(m: Palette, ground?: Ground): T.InstancedMesh[] {
  const f = new Fabric(ground)
  const scene = new T.Scene()
  const rand = seed(2030)

  f.inEra('complete', () => {
    // 1. Four Glory Apostle bell towers (inner 112 m, outer 102 m) at z = -2 m.
    const corbel = towerCorbel(30.3)
    const shells = new Map<string, ReturnType<typeof bellTower>>()
    const specs: [number, number, number][] = [
      [-15, 102, 16],
      [-7.5, 112, 17],
      [7.5, 112, 18],
      [15, 102, 19],
    ]
    for (const [x, H, idx] of specs) {
      const corner = abs(x) > 10
      const gap: [number, number] | undefined = corner ? undefined : [57.5, 66.5]
      const key = H + '/' + gap
      const shell =
        shells.get(key) ?? bellTower(H - spire, gap, corner ? 30.3 : 26, corner ? [40, 51] : [43.5, 54.8])
      shells.set(key, shell)
      const yaw = Math.PI / 12 + (x > 0 ? Math.PI : 0)
      f.add(m.quarry, shell.wall, [x, 0, -2], [1, 1, 1], yaw)
      f.add(m.shade, shell.dark, [x, 0, -2], [1, 1, 1], yaw)
      if (corner) {
        f.add(m.quarry, corbel, [x, 0, -2], [1, 1, 1], x > 0 ? Math.PI / 2 : -Math.PI / 2)
        for (const [y, w] of [
          [62.6, 2.1],
          [72.6, 1.7],
        ])
          f.box(m.quarry, [x + (x > 0 ? -3.75 : 3.75), y, -2], [4.4, 1.1, w])
      }
      // Subtle warm belfry glow inside the completed towers at night.
      for (const y of corner ? [48, 59, 70] : [50, 62, 74]) {
        f.box(m.nightGlass, [x, y, -0.35], [1.45, 3.2, 0.14])
      }
      pinnacle(f, m, x, H - spire, -2, H, idx)
    }
    // Bridge linking the inner pair across the Glory axis.
    f.box(m.quarry, [0, 60.2, -2], [14.2, 2.2, 3.2])

    // 2. Monumental six flanking portico columns rising from the 2026 foundation drums.
    const stone = new Masonry()
    const shaftsNear = new Masonry()
    const shaftsFar = new Masonry()
    const plinths = new Masonry()
    const bronze = new Masonry()
    const gold = new Masonry()
    const mosaic = { xyz: [] as number[], col: [] as number[], idx: [] as number[] }
    stone.tint = [1.06, 1.0, 0.92]
    shaftsNear.tint = [1.05, 0.99, 0.9]
    shaftsFar.tint = [1.05, 0.99, 0.9]
    bronze.tint = [0.68, 0.56, 0.44]
    const cols = [-20, -13.6, -6.6, 6.6, 13.6, 20]
    for (const x of cols) {
      const z = 8.4
      const tall = abs(x) < 10 ? 27.2 : abs(x) < 16 ? 24.4 : 21.8
      // Stepped granite plinth matching the 2026 drum footprint.
      plinths.block(x, 0, z, 2.9, 0.55, 2.9, 0.85)
      plinths.block(x, 0.55, z, 2.55, 0.9, 2.55, 0.96)
      buildFlutedShaft(shaftsNear, x, z, tall, 24, 16, rand)
      buildFlutedShaft(shaftsFar, x, z, tall, 10, 8, () => 0.5)
      // Compact hyperboloid capital seated cleanly on the leaning column top.
      stone.block(x, tall, z - 2.2, 2.95, 0.72, 2.95, 1.02)
      stone.block(x, tall + 0.72, z - 2.2, 3.25, 0.98, 3.25, 1.08)
      // Pedestal collision only — central portal axis |x| < 4 remains completely open.
      f.solid(x, z, 2.6, 2.6)
    }

    // 3. Steep parabolic arches, ribbed vault canopy, and concentric Venetian mosaic medallions.
    const spans: [number, number, number][] = [
      [-20, -13.6, 27.6],
      [-13.6, -6.6, 30.8],
      [-6.6, 6.6, 36.2],
      [6.6, 13.6, 30.8],
      [13.6, 20, 27.6],
    ]
    for (const [a, b, peak] of spans) {
      const mid = (a + b) / 2
      const central = abs(mid) < 4
      const spring = central ? 26.8 : abs(mid) < 12 ? 24.0 : 21.4
      const steps = 16
      for (let i = 0; i < steps; i++) {
        const u0 = -1 + (2 * i) / steps,
          u1 = -1 + (2 * (i + 1)) / steps
        const x0 = mid + u0 * (b - mid),
          x1 = mid + u1 * (b - mid)
        const y0 = spring + (peak - spring) * (1 - u0 * u0),
          y1 = spring + (peak - spring) * (1 - u1 * u1)
        const z = 6.2
        stone.bar([x0, y0, z], [x1, y1, z], 1.18, 2.2, vec(0, 0, 1), 1.02)
        // Diagonal vault ribs tying portico arch back to the south nave wall.
        if (i % 4 === 0) stone.bar([x0, y0 + 0.25, z], [x0, y0 + 0.75, 0.3], 0.56, 1.32, vec(1, 0, 0), 0.92)
        // Warm recessed arch-soffit accent lighting for night visits.
        if (i % 4 === 2) {
          f.box(m.pendant, [(x0 + x1) / 2, (y0 + y1) / 2 - 1.16, z - 0.1], [0.42, 0.12, 0.42])
        }
      }
      // Slender golden gable cross-finial over each arch.
      const finH = central ? 9.6 : abs(mid) < 12 ? 6.8 : 4.8
      gold.bar([mid, peak, 6.2], [mid, peak + finH, 6.2], 0.44, 0.44, vec(1, 0, 0), 1.08)
      gold.bar([mid - 1.35, peak + finH * 0.68, 6.2], [mid + 1.35, peak + finH * 0.68, 6.2], 0.32, 0.32, vec(0, 1, 0), 1.08)
      // Concentric Venetian mosaic medallion seated cleanly inside each arch crown (never overlapping text).
      mosaicDisc(
        mosaic,
        mid,
        central ? peak - 3.6 : peak - 2.0,
        7.28,
        central ? 1.35 : 0.92,
        4,
        24,
        central ? [0xe8b546, 0x9b2d26, 0x1e5a96, 0xede6d3] : [0x1e5a96, 0xe8b546, 0x2f7d57, 0xede6d3],
      )
    }

    // Elevated portico vault roof deck keeping the facade bright and the rose window fully clear.
    for (let x = -20; x < 20; x += 4) {
      const h = 29.8 - 0.14 * abs(x + 2)
      stone.quad([x, h, 0.3], [x + 4, h, 0.3], [x + 4, h - 1.4, 6.2], [x, h - 1.4, 6.2], 0.9 + 0.1 * rand())
      stone.quad([x, h - 0.9, 0.3], [x, h - 2.3, 6.2], [x + 4, h - 2.3, 6.2], [x + 4, h - 0.9, 0.3], 0.72)
    }

    // 4. Gaudí's Credo Cloud-Pinnacles ("Núvols del Credo") climbing the central gable.
    for (const s of [-1, 1]) {
      for (let k = 0; k < 5; k++) {
        const x = s * (5.2 + k * 3.5)
        const base = 27.6 - k * 1.4
        const h = 7.5 + (k === 0 ? 5.5 : (4 - k) * 1.4)
        stone.bar([x, base, 6.2], [x, base + h, 6.2], 1.1 - k * 0.1, 1.1 - k * 0.1, vec(1, 0, 0), 0.96, 0.18)
      }
      // Sculpted ascending cloud tiers framing the central Credo axis.
      for (let tier = 0; tier < 4; tier++) {
        const y = 34.5 + tier * 5.2
        const x = s * (4.6 - tier * 0.75)
        const z = 4.6 - tier * 0.55
        stone.block(x, y, z, 2.9 - tier * 0.3, 2.6, 1.85, 1.04 - tier * 0.03)
        stone.bar([x, y + 2.4, z], [x * 0.72, y + 6.2, z - 0.5], 0.85, 0.9, vec(0, 0, 1), 1.02, 0.25)
      }
    }
    // Central Credo gable crest & starburst crown linking to the bridge tier.
    stone.block(0, 52.8, 2.2, 5.4, 3.6, 2.2, 1.05)
    gold.bar([0, 56.2, 2.2], [0, 62.6, 2.2], 0.42, 0.42, vec(1, 0, 0), 1.15)
    gold.bar([-1.9, 59.8, 2.2], [1.9, 59.8, 2.2], 0.34, 0.34, vec(0, 1, 0), 1.15)
    mosaicDisc(mosaic, 0, 54.6, 3.3, 1.15, 4, 20, [0xe8b546, 0x9b2d26, 0x1e5a96, 0xede6d3])

    // 5. Open sculpted bronze Pater Noster doors, framed wall sconces & carved inscriptions.
    for (const s of [-1, 1]) {
      // Flanking open monumental doors — clear central axis |x| < 3.5 m completely unobstructed.
      buildPaterNosterDoor(bronze, gold, s * 4.35, 4.3, 1.08, 1.65, 8.6, s * 0.34)
      // Secondary bronze portal panels on the outer side bays.
      buildPaterNosterDoor(bronze, gold, s * 10.6, 3.85, 1.16, 2.35, 7.7, 0)
      buildPaterNosterDoor(bronze, gold, s * 16.4, 3.85, 1.16, 2.35, 7.7, 0)
      // Side screen walls enclosing the lower aisles outside |x| = 7.5 m.
      stone.block(s * 14.5, 0, 0.4, 14, 13.5, 1.1, 0.92)
      // Framed wrought-iron cathedral wall sconces flanking the central threshold.
      const sx = s * 5.45,
        sz = 1.52
      f.box(m.oldBronze, [sx, 4.65, sz - 0.12], [0.46, 1.05, 0.1])
      f.box(m.oldBronze, [sx, 5.2, sz], [0.44, 0.12, 0.32])
      f.box(m.oldBronze, [sx, 4.1, sz], [0.4, 0.1, 0.28])
      f.box(m.oldBronze, [sx, 3.92, sz - 0.04], [0.16, 0.28, 0.16])
      for (const side of [-0.17, 0.17]) f.box(m.oldBronze, [sx + side, 4.65, sz + 0.11], [0.05, 0.96, 0.05])
      f.box(m.lantern, [sx, 4.65, sz], [0.28, 0.86, 0.2])
    }
    // Carved stone lintel band over the Pater Noster portal + gilded inscriptions.
    stone.block(0, 9.2, 0.95, 10.8, 2.3, 1.05, 0.98)
    addWord(gold, 'PATER NOSTER', 0, 10.0, 1.48, 0.72, 1.15)
    // Flanking side lintel inscriptions & crisp architrave crown words (well clear of the rose window).
    stone.block(0, 35.1, 6.2, 7.6, 1.65, 1.55, 1.02)
    addWord(gold, 'GLORIA', 0, 35.55, 6.98, 0.82, 1.18)
    stone.block(-13.6, 25.4, 6.2, 7.2, 1.35, 1.25, 1.02)
    stone.block(13.6, 25.4, 6.2, 7.2, 1.35, 1.25, 1.02)
    addWord(gold, 'SANCTUS', -13.6, 25.75, 6.84, 0.54, 1.12)
    addWord(gold, 'CREDO', 13.6, 25.75, 6.84, 0.54, 1.12)
    addWord(gold, 'AMEN', 10.6, 8.2, 1.26, 0.48, 1.12)
    addWord(gold, 'AMEN', -10.6, 8.2, 1.26, 0.48, 1.12)

    // Register near/far LOD for the fluted portico columns.
    const nearCols = shaftsNear.geometry('Glorienfassade / Säulen', 24)
    const farCols = shaftsFar.geometry('Glorienfassade / Säulen (fern)', 10)
    distantGeometry.set(nearCols, farCols)
    f.add(m.palestone, nearCols, [0, 0, 0])

    f.add(m.palestone, stone.geometry('Glorienfassade / Vollendet', 28), [0, 0, 0])
    f.add(m.granito, plinths.geometry('Glorienfassade / Sockel', 24), [0, 0, 0])
    f.add(m.oldBronze, bronze.geometry('Glorienfassade / Bronzetore', 32), [0, 0, 0])
    f.add(m.wordGold, gold.geometry('Glorienfassade / Inschriften und Kreuze', 28), [0, 0, 0])

    const mg = new T.BufferGeometry()
    mg.setAttribute('position', new T.Float32BufferAttribute(mosaic.xyz, 3))
    mg.setAttribute('color', new T.Float32BufferAttribute(mosaic.col, 3))
    mg.setIndex(mosaic.idx)
    mg.computeVertexNormals()
    mg.name = 'Glorienfassade / Mosaik'
    f.add(m.ceramic, mg, [0, 0, 0])
  })

  f.mount(scene)
  const meshes = scene.children as T.InstancedMesh[]
  for (const mesh of meshes) {
    mesh.userData.era = 'complete'
    mesh.computeBoundingBox()
    mesh.computeBoundingSphere()
  }
  return meshes
}
