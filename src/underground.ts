import * as T from 'three'
import { Fabric, closedStone, seed, type XYZ } from './fabric'
import { apse, barriers, ribs, shafts, spiralZ, stairs } from './below'
import type { Point } from './ground'
import { buildMetro } from './metro'
import { buildCrypt } from './crypt'
import { buildMuseum } from './museum'
import { buildGarageAndTech } from './garageTech'
import { buildCanal } from './canal'

const { PI, sin, cos, hypot } = Math
const tau = PI * 2
const cream = 0xeed6ab,
  sand = 0xc8a57e,
  stone = 0xab947e,
  ivory = 0xffedc9,
  red = 0x994632,
  oak = 0x784426,
  dark = 0x40261c,
  iron = 0x282832,
  brass = 0xd69b48,
  green = 0x416359,
  white = 0xebdfcc
const sheet = new T.PlaneGeometry()
const tube = new T.CylinderGeometry(1, 1, 1, 24)
const ring = new T.TorusGeometry(1, 0.039, 7, 36)
const cache = new Map<string, T.MeshStandardMaterial>()
const pigment = (c: number, kind = 0) => {
  const key = c + '/' + kind
  if (!cache.has(key))
    cache.set(key, new T.MeshStandardMaterial({ name: 'sublevel', color: c, roughness: kind }))
  return cache.get(key)!
}
// Shared floor-space contact shadows. Use the same footprints as the map and
// collision solver, with a finer texel size in the chapels than in the tunnel.
function floorShadows(h: number) {
  const c = document.createElement('canvas')
  const density = h === -10 ? 20 : 8
  const left = h === -10 ? -44 : -62,
    top = h === -10 ? -101 : -121
  c.width = (h === -10 ? 88 : 256) * density
  c.height = (h === -10 ? 76 : 96) * density
  const g = c.getContext('2d')!
  g.fillStyle = 'white'
  g.fillRect(0, 0, c.width, c.height)
  g.scale(density, density)
  g.translate(-left, -top)
  g.fillStyle = 'black'
  function shade(x: number, z: number, w: number, d: number, yaw = 0, round = false) {
    g.save()
    g.translate(x, z)
    g.rotate(-yaw)
    for (const [spread, alpha] of [
      [0.83, 0.09],
      [0.48, 0.15],
      [0.25, 0.21],
      [0.12, 0.35],
      [0.046, 0.58],
      [0, 0.75],
    ]) {
      g.globalAlpha = alpha
      const r = w / 2 + spread,
        t = d / 2 + spread
      g.beginPath()
      g.roundRect(-r, -t, 2 * r, 2 * t, round ? Math.min(r, t) : spread)
      g.fill()
    }
    g.restore()
  }
  for (const piece of barriers) {
    if (piece.h !== h) continue
    const {
      box: [l, r, t, b],
      kind,
    } = piece
    const x = (l + r) / 2,
      z = (t + b) / 2,
      w = r - l,
      d = b - t
    if (kind === 'pew') {
      for (const i of [-1, 0, 1]) shade(x + i * (w / 2 - 0.064), z, 0.09, 0.51)
    } else if (kind === 'column' || kind === 'pilaster') shade(x, z, 1.32, 1.32, 0, true)
    else shade(x, z, w * 0.9, d * 0.88, kind === 'chapel' ? -Math.atan2(x, -z - 79) : 0, kind === 'post')
  }
  if (h === -10) {
    for (const s of [-1, 1]) shade(s * 21, spiralZ, 5.67, 5.67, 0, true)
    for (const a of ribs.slice(0, 7)) {
      const m = a + PI / 14
      shade(...apse(m, 19.51), 9.2, 0.46, -m)
    }
  }
  const map = new T.CanvasTexture(c)
  map.flipY = false
  return map
}
export function lowerWorld() {
  const surfaceFabric = new Fabric()
  let f = surfaceFabric
  const box = (c: number, p: XYZ, size: XYZ, rot = 0, kind = 0) => f.box(pigment(c, kind), p, size, rot)
  const rod = (c: number, p: XYZ, q: XYZ, r: number, k = 0) => f.line(pigment(c, k), p, q, r)
  const ball = (c: number, p: XYZ, size: XYZ, k = 0) => f.jewel(pigment(c, k), p, size)
  const disc = (c: number, p: XYZ, r: number, h: number, k = 0) => f.add(pigment(c, k), tube, p, [r, h, r])
  const halo = (p: XYZ, r: number, yaw = 0) => f.add(pigment(brass, 2), ring, p, [r, r, r], yaw)
  const curve = (c: number, a: XYZ, b: XYZ, m: XYZ, r: number, k = 0) => f.arch(pigment(c, k), a, b, m, r, 12)
  const tile = (c: number, p: XYZ, w: number, h: number, yaw: number, k: number) =>
    f.add(pigment(c, k), sheet, p, [w, h, 1], yaw)
  const letter = (
    title: string,
    line: string,
    x: number,
    y: number,
    z: number,
    w: number,
    a = 0,
    base = '#28403e',
  ) => {
    const el = document.createElement('canvas')
    el.width = 768
    el.height = 192
    const ctx = el.getContext('2d')!
    ctx.fillStyle = base
    ctx.fillRect(0, 0, 768, 192)
    ctx.strokeStyle = '#d2b57e'
    ctx.lineWidth = 3
    ctx.strokeRect(9, 9, 750, 174)
    ctx.fillStyle = '#fff2d7'
    ctx.font = 'bold 66px Georgia'
    ctx.textAlign = 'center'
    ctx.fillText(title, 384, 93, 704)
    ctx.font = '500 34px system-ui'
    ctx.fillStyle = '#f3ca88'
    ctx.fillText(line, 384, 151, 698)
    const map = new T.CanvasTexture(el)
    map.colorSpace = T.SRGBColorSpace
    const mat = new T.MeshStandardMaterial({ name: 'sublevel', map, roughness: 7 })
    f.add(mat, sheet, [x, y, z], [w, w * 0.25, 1], a)
  }
  const lamp = (x: number, y: number, z: number, r = 0.18) => {
    disc(brass, [x, y + 0.086, z], r * 1.64, 0.154, 2)
    disc(0xffdfa7, [x, y - 0.02, z], r, 0.095, 4)
  }
  const cross = (x: number, y: number, z: number, s: number) => {
    box(brass, [x, y, z], [0.075 * s, 1.1 * s, 0.078 * s], 0, 2)
    box(brass, [x, y + 0.214 * s, z], [0.68 * s, 0.079 * s, 0.079 * s], 0, 2)
  }
  // Pointed arches with an inner archivolt, between two springing points.
  function arch(a: Point, b: Point, y: number, rise: number, r: number, c = cream) {
    const mid: XYZ = [(a[0] + b[0]) / 2, y + rise, (a[1] + b[1]) / 2]
    for (const p of [a, b]) {
      const [x, z] = p
      curve(c, [x, y, z], mid, [x, y + rise * 0.68, z], r)
      curve(
        brass,
        [x, y - r * 0.78, z],
        [mid[0], mid[1] - r * 0.9, mid[2]],
        [x, y + rise * 0.68 - r * 0.78, z],
        r * 0.25,
        2,
      )
    }
  }

  // Stage 1: build only surface entrances, spiral stairwells and elevator shafts.
  for (const s of [-1, 1]) {
    letter('Cripta   ↑', 'Sagrada Família', s * 21, -0.255 + 2.17, spiralZ - 2.06, 2.47)
    const x = s * 21
    const shape = new T.Shape()
    shape.absarc(0, 0, 2.812, -PI / 34, PI / 34, false)
    shape.absarc(0, 0, 0.67, PI / 34, -PI / 34, true)
    shape.closePath()
    const tread = closedStone(shape, 10 / 68, 4)
    tread.rotateX(-PI / 2)
    // At the upper doorway the last turn is ten metres below the approach.
    // A sector joins the paving to the first tread, mirrored on the west.
    const landing = new T.Shape()
    landing.absarc(0, 0, 2.834, -0.235, 0.235, false)
    landing.absarc(0, 0, 0.67, 0.235, -0.235, true)
    landing.closePath()
    const slab = closedStone(landing, 0.19).rotateX(-PI / 2)
    f.add(pigment(cream), slab, [x, -0.192, spiralZ], [1, 1, 1], s * 0.235 - PI / 2)
    disc(stone, [x, -4.44, spiralZ], 0.761, 11.23)
    for (let j = 0; j < 68; j++) {
      const y = (-j * 10) / 68
      const a = stairs(s, y, 2.73),
        b = stairs(s, y - 10 / 68, 2.73)
      f.add(pigment(cream), tread, [x, y - 10 / 68, spiralZ], [1, 1, 1], s * (y - 5 / 68) * PI * 0.4 - PI / 2)
      rod(oak, [a[0], y + 0.94, a[1]], [b[0], y + 0.793, b[1]], 0.05, 1)
      rod(iron, [a[0], y, a[1]], [a[0], y + 0.95, a[1]], 0.024)
      const c = stairs(s, y, 0.79)
      rod(brass, [c[0], y + 0.005, c[1]], [a[0], y + 0.005, a[1]], 0.013, 2)
      if (j % 8 === 0) lamp(c[0], y + 0.81, c[1], 0.113)
    }
    const pt = (i: number, y: number): XYZ => [x + 2.86 * sin(i), y, spiralZ + 2.86 * cos(i)]
    for (let j = 0; j < 40; j++) {
      const a = 0.344 + (j * (tau - 0.688)) / 40,
        b = a + (tau - 0.688) / 40
      rod(iron, pt(a, -0.073), pt(a, 1.06), 0.038)
      rod(brass, pt(a, 1.06), pt(b, 1.06), 0.067, 2)
      box(stone, pt((a + b) / 2, -5.05), [0.432, 9.86, 0.149], (a + b) / 2)
    }
  }
  const surfaceScene = new T.Scene()
  const moving: T.InstancedMesh[] = [],
    actuators: ((active: number, h: number, open: number) => void)[] = []
  const cube = new T.BoxGeometry()
  function movingBox(
    x: number,
    z: number,
    y: number,
    w: number,
    h: number,
    d: number,
    c: number,
    id: number,
    door = 0,
    deck?: number,
    k = 2,
  ) {
    const mesh = new T.InstancedMesh(cube, pigment(c, k), 1)
    const mat = new T.Matrix4().makeScale(w, h, d)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    moving.push(mesh)
    actuators.push((active, height, open) => {
      const car = deck === undefined
      mesh.count = car && active !== id ? 0 : 1
      if (!mesh.count) return
      const offset = active === id && (car || Math.abs(height - deck!) < 0.02) ? open * door * 0.868 : 0
      mesh.setMatrixAt(0, mat.setPosition(x + offset, y + (car ? height : 0), z))
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
    })
  }
  for (const [id, [x, z, h]] of shafts.entries()) {
    const height = 3.27 - h
    box(iron, [x, h + 0.5 * height, z - 1.43], [3, height, 0.14], 0, 2)
    box(iron, [x, 3.2, z], [3.2, 0.24, 3.13], 0, 2)
    for (const s of [-1, 1]) {
      box(green, [x + s * 1.44, h + 0.5 * height, z], [0.16, height, 3], 0, 2)
      box(iron, [x + s * 1.15, h + 0.5 * height, z + 1.398], [0.598, height, 0.176], 0, 2)
      box(brass, [x + s * 0.864, h + 0.5 * height, z + 1.5], [0.055, height, 0.066], 0, 2)
      for (const v of [0, h]) {
        movingBox(x + s * 0.424, z + 1.386, v + 1.22, 0.846, 2.44, 0.071, stone, id, s, v)
        box(brass, [x + s * 1.142, v + 1.25, z + 1.5], [0.171, 0.357, 0.054], 0, 2)
      }
      movingBox(x + s * 0.432, z + 1.18, 1.22, 0.86, 2.44, 0.069, brass, id, s)
      movingBox(x + s * 1.215, z, 1.2, 0.1, 2.47, 2.48, oak, id, 0, undefined, 1)
      movingBox(x + s * 1.1, z, 1.01, 0.065, 0.078, 2.25, brass, id)
    }
    movingBox(x, z - 1.146, 1.2, 2.44, 2.51, 0.085, green, id)
    movingBox(x, z, 2.478, 2.44, 0.072, 2.49, white, id, 0, undefined, 4)
    movingBox(x, z, -0.05, 2.46, 0.1, 2.88, stone, id)
    box(iron, [x, h * 0.5 + 1.225, z + 1.351], [1.74, -h - 2.45, 0.081])
    for (const v of [0, h]) {
      box(green, [x, v + 2.78, z + 1.407], [2.86, 0.686, 0.19])
      letter(
        v ? 'Sortida ↑' : h === -10 ? 'Cripta  ·  Museu' : 'M   Eixample',
        v ? 'Oberfläche   ·   E' : 'Ascensor   ·   E',
        x,
        v + 2.79,
        z + 1.528,
        2.36,
      )
    }
  }
  surfaceFabric.mount(surfaceScene)
  const setLowerLift = (id: number, h: number, open: number) => {
    for (const fn of actuators) fn(id, h, open)
  }
  setLowerLift(-1, 0, 0)
  const surfaceFixed = surfaceScene.children as T.InstancedMesh[]
  for (const mesh of surfaceFixed) {
    mesh.computeBoundingBox()
    mesh.computeBoundingSphere()
  }
  const entrances = [...surfaceFixed.filter((mesh) => mesh.boundingBox!.max.y >= -0.25), ...moving]

  // Stage 2: lazily build crypt, museum, metro platforms, canal and contact-shadow canvases.
  let allParts: T.InstancedMesh[] | undefined
  function buildRooms() {
    if (allParts) return allParts
    f = new Fabric()
    const shadows = new Map([
      [-10, floorShadows(-10)],
      [-18, floorShadows(-18)],
    ])
    const floor = (x: number, z: number, w: number, d: number, h: number, c: number, k: number) => {
      const mat = pigment(c, k).clone()
      mat.map = shadows.get(h)!
      f.box(mat, [x, h - 0.106, z], [w, 0.212, d])
    }
  // The nave fits the chord of the seven-sided chevet. The smaller vaults
  // rise beside the central dome and meet its bundled shafts.
  floor(0, -82.5, 40, 35, -10, cream, 3)
  for (const s of [-1, 1]) floor(31 * s, -57.5, 22, 65, -10, stone, 6)
  floor(0, -45, 40, 40, -10, stone, 6)
  // Only structural slabs take shaft cutouts. Treads and cabins cross these
  // same heights during the descent and need to keep their complete surfaces.
  const piercedSlab = 8
  box(sand, [0, -0.92, -81], [40, 0.25, 39], 0, piercedSlab)
  for (const s of [-1, 1]) box(sand, [31 * s, -4.8, -57.5], [22, 0.18, 65], 0, piercedSlab)
  box(cream, [0, -4.8, -43.3], [40, 0.18, 36.6])
  box(stone, [0, -7.4, -25], [84, 5.2, 0.4])
  for (const s of [-1, 1]) {
    box(stone, [42 * s, -7.4, -57.5], [0.42, 5.2, 65])
    box(stone, [31 * s, -7.4, -90], [22, 5.2, 0.38])
    box(sand, [19.9 * s, -3.48, -70.97], [0.28, 5.2, 15.94])
    box(sand, [10 * s, -3.84, -65], [20, 5.62, 0.45])
  }
  function saint(x: number, y: number, z: number, s: number, c: number, yaw = 0) {
    const p = (a: number, b: number, d = 0): XYZ => [
      x + s * (a * cos(yaw) + d * sin(yaw)),
      y + s * b,
      z + s * (d * cos(yaw) - a * sin(yaw)),
    ]
    const robe = new T.CylinderGeometry(0.146, 0.269, 0.93, 60, 14)
    const vertices = robe.attributes.position
    for (let i = 0; i < vertices.count; i++) {
      const a = vertices.getX(i),
        b = vertices.getY(i),
        d = vertices.getZ(i)
      const t = Math.atan2(a, d)
      const fold = (0.09 - 0.072 * b) * sin(12 * t + 1.05 * b + sin(3 * t)) + 0.035 * cos(5 * t - 3 * b)
      vertices.setXYZ(i, a * (1 + fold) + 0.026 * sin(b * 6), b, d * (1 + fold))
    }
    robe.computeVertexNormals()
    f.add(pigment(c, 1), robe, p(0, 0.48), [s, s, s], yaw)
    ball(c, p(0, 0.887), [0.19 * s, 0.16 * s, 0.136 * s], 1)
    ball(0xb0794a, p(0, 1.136, 0.016), [0.12 * s, 0.159 * s, 0.136 * s], 1)
    ball(dark, p(0, 1.191, 0.096), [0.126 * s, 0.132 * s, 0.13 * s], 1)
    ball(sand, p(0, 1.126, -0.116), [0.02 * s, 0.038 * s, 0.029 * s], 1)
    rod(dark, p(-0.027, 1.066, -0.104), p(0.027, 1.066, -0.104), 0.007 * s, 1)
    curve(brass, p(-0.16, 0.956, -0.045), p(0.16, 0.956, -0.045), p(0, 0.756, -0.277), 0.013 * s, 2)
    for (const sign of [-1, 1]) {
      rod(dark, p(0.025 * sign, 1.159, -0.113), p(0.071 * sign, 1.163, -0.093), 0.009 * s, 1)
      for (let j = 0; j < 6; j++)
        ball(
          dark,
          p(sign * (0.045 + 0.07 * sin(0.4 * j)), 1.293 - 0.029 * j, 0.003),
          [0.044 * s, 0.041 * s, 0.057 * s],
          1,
        )
      ball(dark, p(0.1 * sign, 0.046, -0.208), [0.071 * s, 0.041 * s, 0.12 * s], 1)
      rod(c, p(0.184 * sign, 0.88), p(0.237 * sign, 0.596, -0.063), 0.068 * s)
      rod(c, p(0.237 * sign, 0.596, -0.063), p(0.043 * sign, 0.799, -0.195), 0.062 * s)
      ball(sand, p(0.039 * sign, 0.81, -0.204), [0.045 * s, 0.062 * s, 0.047 * s], 1)
    }
    halo(p(0, 1.19, 0.199), 0.207 * s, yaw)
    for (let i = -3; i <= 3; i++)
      curve(
        c,
        p(0.041 * i, 0.79, -0.138),
        p(0.069 * i, 0.049, -0.262 + 0.012 * i * i),
        p(0.081 * i + 0.036, 0.287, -0.271 + 0.018 * i * i),
        0.021 * s,
        1,
      )
  }
  const random = seed(1934)
  function basilicaModel(x: number, z: number, y: number, s: number) {
    const stone = 0xe2d4bf
    box(stone, [x, y + 0.26 * s, z], [s * 1.18, s * 0.52, s * 2.04])
    for (const sign of [-1, 1])
      for (const dz of [-0.52, -0.17, 0.17, 0.52]) {
        const dx = sign * 0.54
        const h = (1.54 - 0.28 * Math.abs(dz)) * s
        f.add(
          pigment(ivory),
          new T.CylinderGeometry(0.035, 0.139, 1, 9),
          [x + dx * s, y + h / 2, z + dz * s],
          [s, h, s],
        )
        for (let k = 0; k < 6; k++)
          disc(
            cream,
            [x + dx * s, y + 0.5 * s + k * 0.136 * s, z + dz * s],
            (0.125 - 0.012 * k) * s,
            0.033 * s,
          )
        ball(brass, [x + dx * s, y + h, z + dz * s], [0.055 * s, 0.085 * s, 0.055 * s], 2)
      }
    for (const [dx, dz, h] of [
      [0, 0, 2.13],
      [0, -0.658, 1.8],
      [0.243, 0.225, 1.51],
      [-0.243, 0.225, 1.51],
      [0.243, -0.225, 1.51],
      [-0.243, -0.225, 1.51],
    ]) {
      f.add(
        pigment(white),
        new T.CylinderGeometry(0.053, 0.147, 1, 12),
        [x + dx * s, y + (h * s) / 2, z + dz * s],
        [s, h * s, s],
      )
      cross(x + dx * s, y + h * s, z + dz * s, 0.23 * s)
    }
  }
  for (const {
    box: [l, r, t, b],
    kind,
    h,
  } of barriers) {
    const x = (l + r) / 2,
      z = (t + b) / 2,
      w = r - l,
      d = b - t
    if (kind === 'wall') {
      const height = Math.abs(z + 65) < 0.01 ? 8.93 : 5.2
      box(cream, [x, h + height / 2, z], [w, height, d])
      for (const y of [0.28, 3.22, 4.67]) box(sand, [x, h + y, z], [w + 0.088, 0.146, d + 0.088])
    }
  }
  buildCrypt({ f, sheet, tube, ring, box, rod, ball, disc, halo, curve, tile, lamp, cross, arch, letter, pigment, saint, random })
  buildMuseum({ f, sheet, tube, box, rod, ball, disc, curve, arch, letter, basilicaModel, pigment, random })
  buildGarageAndTech({ f, sheet, tube, box, rod, ball, disc, pigment })
    for (const s of [-1, 1]) {
    for (let j = 0; j < 48; j++) {
      const z = -71 - (j + 0.5) / 3,
        y = -10 - (j + 1) / 6
      box(cream, [37 * s, y - 0.09, z], [3.33, 0.18, 0.338])
      box(brass, [37 * s, y + 0.004, z + 0.133], [3.22, 0.012, 0.035], 0, 2)
    }
    // Yellow tactile warning strips at top (y = -10) and bottom (y = -18) stair landings
    box(0xe3b133, [37 * s, -9.988, -70.65], [3.26, 0.022, 0.34], 0, 2)
    box(0xe3b133, [37 * s, -17.988, -87.42], [3.26, 0.022, 0.34], 0, 2)
    for (const side of [-1, 1]) {
      const u = 37 * s + side * 1.65
      box(stone, [u, -14, -79], [0.18, 8, 16])
      rod(iron, [u, -9.04, -71], [u, -17.04, -87], 0.061)
      for (let j = 0; j < 16; j++)
        rod(brass, [u, -9.01 - j / 2, -71 - j], [u, -10.32 - j / 2, -71 - j], 0.027, 2)
      if (s === -1 && side === -1) {
        box(stone, [-39, -15.4, -101], [0.22, 5.2, 8])
        box(stone, [-39, -15.4, -90], [0.22, 5.2, 6])
        box(stone, [-39, -13.48, -95], [0.22, 1.36, 4])
        // Heavy bolted iron bulkhead portal frame around the x = -39, z = -95 sewer doorway (full 4 m opening clear)
        box(iron, [-39, -14.18, -95], [0.34, 0.22, 4.18], 0, 2)
        for (const pz of [-97.02, -92.98]) box(iron, [-39, -16.12, pz], [0.34, 3.82, 0.18], 0, 2)
        letter('ACCÉS TÈCNIC', 'Clavegueram · 1891', -38.82, -13.52, -95, 2.9, PI / 2, '#153a63')
      } else box(stone, [37 * s + side * 2, -15.4, -96], [0.22, 5.2, 18])
      // TMB ceramic white & anthracite wainscoting along lower corridor walls
      if (!(s === -1 && side === -1)) {
        box(0xe5e2db, [37 * s + side * 1.86, -15.65, -96], [0.05, 4.5, 17.6], 0, 0)
        box(0x3b3d42, [37 * s + side * 1.84, -17.78, -96], [0.07, 0.44, 17.6], 0, 0)
        box(0xc01e2e, [37 * s + side * 1.83, -14.12, -96], [0.07, 0.28, 17.6], 0, 2)
      }
    }
    for (const v of [-96, -102]) {
      box(0x3d424b, [37 * s, -13.14, v], [2.4, 0.08, 0.24], 0, 2)
      box(0xf4f9ff, [37 * s, -13.19, v], [2.25, 0.04, 0.14], 0, 4)
    }
    // Overhead illuminated corridor wayfinding boxes
    letter('M · L2 · L5', '← Andana · Sagrada Família', 37 * s, -14.08, -93, 3.1, PI, '#1b1f26')
    letter('Sortida ↑', 'Cripta · Museu · Eixample', 37 * s, -14.08, -101.2, 3.1, 0, '#0b7a4b')
    box(0x3b3d42, [37 * s, -14, -71], [3.29, 8, 0.24], 0, 0)
    box(0xc01e2e, [37 * s, -13.42, -105.05], [4.1, 0.52, 0.14], 0, 2)
    box(white, [37 * s, -13, -96], [4, 0.22, 18])
    floor(37 * s, -96, 4, 18, -18, 0xb9b4aa, 6)
    // Slim wall-mounted T-mobilitat validator bars along the corridor edges (keeps walkway fully clear).
    for (const side of [-1, 1]) {
      box(0x3d424b, [37 * s + side * 1.72, -17.46, -104.2], [0.16, 1.08, 0.34], 0, 2)
      box(0x24e06b, [37 * s + side * 1.72, -16.9, -104.2], [0.12, 0.05, 0.24], 0, 4)
    }
    letter('Metro   ↓', 'M · L2 · L5 · Sagrada Família', 37 * s, -6.3, -89.77, 3.71)
    }
  buildMetro({ f, sheet, tube, box, rod, ball, disc, curve, floor, pigment, piercedSlab })
  buildCanal({ f, sheet, tube, box, rod, ball, disc, curve, arch, floor, lamp })

    const roomsScene = new T.Scene()
    f.mount(roomsScene)
    const roomMeshes = roomsScene.children as T.InstancedMesh[]
    for (const mesh of roomMeshes) {
      mesh.computeBoundingBox()
      mesh.computeBoundingSphere()
    }
    allParts = [...surfaceFixed, ...roomMeshes, ...moving]
    return allParts
  }
  return {
    entrances,
    moving,
    parts: () => allParts ?? buildRooms(),
    warm: () => {
      if (!allParts) buildRooms()
    },
    setLowerLift,
  }
}
