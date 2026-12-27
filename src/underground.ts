import * as T from 'three'
import { Fabric, closedStone, seed, type XYZ } from './fabric'
import { apse, barriers, ribs, shafts, spiralZ, stairs } from './below'
import type { Point } from './ground'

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
      box(cream, at(u, -8.21, 0.16), [1.99, 0.18, 0.47], rot)
    }
    arch(apse(a, 16), apse(b, 16), -5.62, 3.47, 0.265)
    arch(apse(a, 10.85), apse(b, 10.85), -5.19, 2.97, 0.245)
    const crown = apse(m, 13.43)
    for (const p of [apse(a, 10.85), apse(b, 10.85), apse(a, 16), apse(b, 16)]) {
      curve(cream, [p[0], -5.36, p[1]], [crown[0], -1.88, crown[1]], [p[0], -2.1, p[1]], 0.108)
    }
    disc(brass, [crown[0], -1.96, crown[1]], 0.34, 0.24, 2)
    const [u, v] = apse(m, 15.55)
    rod(brass, [u, -2.18, v], [u, -5, v], 0.024, 2)
    lamp(u, -5.07, v, 0.26)
  }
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
    } else if (kind === 'column' || kind === 'pilaster') {
      const ht = kind === 'column' && hypot(x, z + 79) > 14 ? 4.32 : 4.78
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
    } else if (kind === 'pew') {
      for (const [y, depth, width, height] of [
        [0.447, 0, 0.484, 0.086],
        [0.717, -0.238, 0.062, 0.51],
        [0.977, -0.238, 0.096, 0.082],
        [0.159, 0.268, 0.15, 0.059],
      ])
        box(oak, [x, h + y, z + depth], [w, height, width], 0, 1)
      for (const j of [-1, 0, 1]) {
        box(dark, [x + j * (w / 2 - 0.064), h + 0.46, z], [0.086, 0.92, 0.51], 0, 1)
        box(oak, [x + j * (w / 2 - 0.064), h + 0.92, z], [0.134, 0.073, 0.552], 0, 1)
      }
    } else if (kind === 'grave' || kind === 'altar' || kind === 'table' || kind === 'chapel') {
      const grave = kind === 'grave',
        a = kind === 'chapel' ? -Math.atan2(x, -z - 79) : 0
      const height = grave ? 0.195 : 0.912
      box(
        grave ? stone : cream,
        [x, h + height / 2, z],
        [w * (grave ? 0.965 : 0.85), height, d * (grave ? 0.965 : 0.85)],
        a,
      )
      box(grave ? 0x473c38 : ivory, [x, h + height, z], [w, 0.14, d], a)
      box(brass, [x, h + height - 0.09, z], [w * 0.97, 0.04, d * 0.97], a, 2)
      if (grave) {
        const mat = new T.MeshStandardMaterial({ name: 'sublevel', roughness: 7 })
        const c = document.createElement('canvas')
        c.width = 640
        c.height = 880
        const ctx = c.getContext('2d')!
        ctx.fillStyle = '#39332e'
        ctx.fillRect(0, 0, 640, 880)
        ctx.strokeStyle = '#c7a76d'
        ctx.lineWidth = 5
        for (const i of [12, 24]) ctx.strokeRect(i, i, 640 - 2 * i, 880 - 2 * i)
        ctx.fillStyle = '#f5deb3'
        ctx.textAlign = 'center'
        ctx.font = '160px Georgia'
        ctx.fillText('✝', 320, 260)
        ctx.font = 'bold 56px Georgia'
        ctx.fillText(x < 0 ? 'ANTONI GAUDÍ' : 'J. M. BOCABELLA', 320, 454, 560)
        ctx.font = '38px Georgia'
        ctx.fillText(x < 0 ? '1852   ·   1926' : '1815   ·   1892', 320, 571)
        ctx.fillText('R. I. P.', 320, 759)
        mat.map = new T.CanvasTexture(c)
        mat.map.colorSpace = T.SRGBColorSpace
        f.add(
          mat,
          sheet,
          [x, h + 0.269, z],
          [w * 0.92, d * 0.94, 1],
          new T.Quaternion().setFromEuler(new T.Euler(-PI / 2, 0, PI)),
        )
        letter(
          x < 0 ? 'Mare de Déu del Carme' : 'Sant Crist',
          x < 0 ? 'Antoni Gaudí' : 'Josep M. Bocabella',
          x,
          -7.98,
          -65.195,
          3.41,
          PI,
          '#513a2c',
        )
        cross(x, -6.28, -65.49, 1.92)
        for (const side of [-1, 1]) {
          const u = x + side * 0.842
          disc(brass, [u, -9.72, z + 1.124], 0.126, 0.051, 2)
          disc(0x931a0f, [u, -9.596, z + 1.124], 0.092, 0.214, 1)
          disc(ivory, [u, -9.492, z + 1.124], 0.078, 0.025)
          ball(0xffad43, [u, -9.415, z + 1.124], [0.031, 0.084, 0.031], 4)
        }
      } else {
        for (const j of [-1, 1]) {
          const u = x + cos(a) * j * w * 0.34,
            v = z - sin(a) * j * w * 0.34
          disc(brass, [u, h + 1.18, v], 0.081, 0.38, 2)
          disc(ivory, [u, h + 1.47, v], 0.055, 0.26)
          ball(0xffb53a, [u, h + 1.67, v], [0.041, 0.112, 0.04], 4)
        }
        if (kind === 'chapel')
          saint(
            x,
            -9.01,
            z,
            1.18,
            [green, red, 0x385171, 0x734826][Math.round((Math.abs(a) * 7) / PI) % 4],
            a + PI,
          )
      }
    } else if (kind === 'case' || kind === 'bench' || kind === 'mould' || kind === 'parking') {
      if (kind === 'parking' || (kind === 'bench' && x < 0)) {
        const c = [0xc1b9b5, 0x3e4e59, 0x923c2b][Math.floor(random() * 3)]
        box(c, [x, h + 0.617, z], [4.42, 0.71, 1.82], 0, 2)
        box(0x30404a, [x, h + 1.126, z], [2.55, 0.628, 1.6], 0, 2)
        box(c, [x, h + 1.466, z], [2.62, 0.093, 1.63], 0, 2)
        for (const a of [-1, 1])
          for (const b of [-1, 1]) {
            rod(
              iron,
              [x + a * 1.427, h + 0.31, z + b * 0.737],
              [x + a * 1.427, h + 0.31, z + b * 0.963],
              0.314,
            )
            box(ivory, [x + a * 2.216, h + 0.66, z + b * 0.63], [0.03, 0.19, 0.39], 0, 4)
          }
        box(ivory, [x, h + 0.011, z + 1.54], [5, 0.018, 0.1])
        continue
      }
      const table = kind !== 'case'
      box(table ? oak : cream, [x, h + 0.9, z], [w, 0.123, d], 0, table ? 1 : 0)
      box(table ? iron : green, [x, h + 0.44, z], [w - 0.288, 0.877, d - 0.29])
      box(brass, [x, h + 0.78, z], [w - 0.23, 0.071, d - 0.23], 0, 2)
      if (!table) {
        const exhibit = (z === -57 || z === -31 ? 0 : 1) + (x > 0 ? 1 : 0)
        const label = ['El temple', 'Les columnes', 'Els arcs'][exhibit]
        for (const side of [-1, 1])
          letter(label, 'Obrador de Gaudí', x, h + 0.5, z + side * (d * 0.5 - 0.134), 1.56, side < 0 ? PI : 0)
        if (exhibit === 0) basilicaModel(x, z, h + 0.967, 0.81)
        else if (exhibit === 1) {
          for (let i = -1; i <= 1; i++) {
            const u = x + i * 1.04,
              y = h + 2.19 - 0.19 * Math.abs(i)
            disc(sand, [u, h + 1.042, z], 0.228, 0.167)
            rod(white, [u, h + 1.073, z], [u, y, z], 0.122)
            ball(ivory, [u, y, z], [0.16, 0.253, 0.16])
            for (const dx of [-1, 1])
              for (const dz of [-1, 1]) {
                rod(ivory, [u, y, z], [u + 0.38 * dx, h + 2.871, z + 0.522 * dz], 0.063)
                rod(white, [u + 0.38 * dx, h + 2.871, z + 0.522 * dz], [u, h + 2.9, z], 0.039)
              }
          }
        } else
          for (let i = -4; i <= 4; i++) {
            const u = x + i * 0.37
            arch([u, z - 0.732], [u, z + 0.732], h + 0.982, 1.76 - i * i * 0.047, 0.056, white)
          }
        for (const i of [-1, 1])
          for (const j of [-1, 1])
            rod(
              brass,
              [x + w * 0.49 * i, h + 0.956, z + d * 0.48 * j],
              [x + w * 0.49 * i, h + 3.086, z + d * 0.48 * j],
              0.023,
              2,
            )
        box(iron, [x, h + 3.109, z], [w, 0.078, d])
        lamp(x, h + 2.968, z, 0.237)
      } else
        for (let i = 0; i < 6; i++) {
          const u = x + (random() - 0.5) * (w - 1.1),
            v = z + (random() - 0.5) * (d - 0.56)
          if (i === 1) basilicaModel(u, v, h + 0.97, 0.44)
          else if (i % 2) disc(white, [u, h + 1.103, v], 0.121, 0.32)
          else
            for (let j = 0; j < 5; j++)
              box(j % 2 ? cream : white, [u, h + 0.989 + j * 0.034, v], [0.792, 0.031, 0.48], random() * 0.37)
        }
    } else if (kind === 'pump' || kind === 'oak') {
      for (const s of [-1, 1]) {
        const u = x + s * 1.024
        if (kind === 'pump') {
          disc(green, [u, h + 1.314, z], 0.716, 2.56, 2)
          for (const y of [0.189, 2.526]) disc(iron, [u, h + y, z], 0.76, 0.12, 2)
          rod(brass, [u, h + 2.5, z], [u, h + 4.39, z], 0.13, 2)
        } else {
          box(oak, [u, h + 1.566, z], [1.97, 3.13, 2.14], 0, 1)
          for (let j = 0; j < 5; j++) box(brass, [u, h + 0.34 + 0.565 * j, z], [2.005, 0.055, 2.185], 0, 2)
        }
      }
    }
  }

  // Five recesses on the straight wall, including the Carmel chapel.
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
  saint(1.05, -8.94, -66.47, 1.78, red)
  saint(0, -8.91, -66.72, 1.14, white)
  cross(0, -5.36, -66.02, 2.6)
  for (const s of [-1, 1]) {
    for (let j = 0; j < 14; j++) {
      const p: XYZ = [s * (2.29 + random() * 0.79), -8.85 + random() * 0.33, -66.71 - random() * 0.82]
      disc(0xecce96, p, 0.05, 0.352)
      ball(0xffab30, [p[0], p[1] + 0.238, p[2]], [0.039, 0.102, 0.038], 4)
    }
    letter('Museu   →', 'Taller de models', s * 14, -7.8, -64.783, 3.18)
    letter('Cripta', '←   Museu   ·   Taller   →', s * 4, -7.79, -64.786, 3.54)
  }
  // Weighted funicular model. Consecutive links sag to the load point.
  for (let j = -3; j <= 3; j++) {
    const x = j * 1.064
    rod(dark, [x, -5.29, -38.97], [x, -5.29, -33.89], 0.067)
    for (let i = -2; i <= 2; i++) {
      const z = -36.43 + i * 1.18
      const p: XYZ = [x * 0.76, -8.95 + 0.16 * Math.abs(j) + 0.17 * Math.abs(i), z]
      for (const s of [-1, 1]) rod(brass, [x, -5.29, z + 0.32 * s], p, 0.014, 2)
      ball(oak, p, [0.127, 0.2, 0.127], 1)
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
  for (const z of [-38.97, -33.89]) rod(oak, [-3.36, -5.29, z], [3.36, -5.29, z], 0.083)
  box(iron, [0, -9.76, -36.43], [8.03, 0.48, 5.69])
  for (const x of [-1.22, 1.22]) rod(brass, [x, -9.57, -39.2], [x, -8.36, -39.2], 0.042, 2)
  box(oak, [0, -8.67, -39.24], [3.15, 0.83, 0.119], 0, 1)
  letter('La maqueta funicular', 'Modell aus Schnüren und Gewichten', 0, -8.67, -39.31, 3.05, PI)
  letter('Taller de models', 'Sagrada Família   ·   Obrador', 19.78, -6.22, -49.55, 3.65, -PI / 2)
  for (const x of [-31, -11, 0, 11, 31])
    for (let z = -60; z < -25; z += 7) {
      box(dark, [x, -5.02, z], [0.108, 0.185, 6.98])
      lamp(x, -5.184, z, 0.293)
    }
    for (const s of [-1, 1]) {
    for (let j = 0; j < 48; j++) {
      const z = -71 - (j + 0.5) / 3,
        y = -10 - (j + 1) / 6
      box(cream, [37 * s, y - 0.09, z], [3.33, 0.18, 0.338])
      box(brass, [37 * s, y + 0.004, z + 0.133], [3.22, 0.012, 0.035], 0, 2)
    }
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
      } else box(stone, [37 * s + side * 2, -15.4, -96], [0.22, 5.2, 18])
    }
    for (const v of [-96, -102]) lamp(37 * s, -13.29, v)
    box(stone, [37 * s, -14, -71], [3.29, 8, 0.24])
    box(white, [37 * s, -13, -96], [4, 0.22, 18])
    floor(37 * s, -96, 4, 18, -18, stone, 6)
    letter('Metro   ↓', 'Sagrada Família', 37 * s, -6.3, -89.77, 3.71)
    }
  // Platforms, a lit service walkway alongside the tracks and a vaulted drain.
  floor(71, -112, 236, 14, -18, stone, 6)
  box(iron, [71, -18.01, -116.6], [236, 0.04, 4.31])
  for (const z of [-117.4, -115.8]) box(0xaaa19b, [71, -17.81, z], [236, 0.134, 0.105], 0, 2)
  for (let x = -46; x < 189; x += 0.87) box(dark, [x, -17.917, -116.6], [0.217, 0.117, 2.76], 0, 1)
  box(0xdca649, [71, -17.985, -114.45], [236, 0.029, 0.362])
  box(cream, [71, -15.4, -119], [236, 5.24, 0.312])
  for (const [l, r] of [
    [-47, -39],
    [-35, 35],
    [39, 189],
  ])
    box(cream, [(l + r) / 2, -15.4, -105], [r - l, 5.24, 0.23])
  box(iron, [71, -12.8, -112], [236, 0.31, 14], 0, piercedSlab)
  for (const x of [-47, 189]) box(stone, [x, -15.4, -112], [0.28, 5.32, 14])
  for (let x = -44; x < 188; x += 6) {
    box(white, [x, -13.173, -111.81], [0.396, 0.162, 13.78])
    box(0xf9ffe9, [x, -13.34, -110.49], [4.18, 0.095, 0.21], 0, 4)
    const tunnel = x > 46 && x < 140
    if (tunnel) {
      curve(iron, [x, -18, -105.6], [x, -13.31, -112], [x, -13.2, -105.6], 0.164)
      curve(iron, [x, -18, -118.5], [x, -13.31, -112], [x, -13.2, -118.5], 0.164)
    } else {
      box(red, [x, -15.6, -118.771], [6, 0.947, 0.196])
      if (x % 18 === 10 || x % 18 === -8)
        letter(
          x < 100 ? 'Sagrada Família' : 'Eixample',
          'M   ·   Barcelona',
          x,
          -15.61,
          -118.66,
          3.68,
          0,
          '#89281e',
        )
    }
  }
  for (const {
    box: [x, , z],
    kind,
  } of barriers)
    if (kind === 'post') disc(red, [x + 0.355, -15.4, z + 0.355], 0.31, 5.13)
  // Continuous western connector into the brick water gallery.
  floor(-56, -62, 8, 74, -18, sand, 6)
  floor(-45.5, -95, 13, 4, -18, stone, 6)
  box(stone, [-45.5, -14.1, -95], [13, 0.27, 4])
  for (const z of [-97, -93]) box(stone, [-45.5, -16, z], [13, 4, 0.18])
  box(0x19514d, [-56, -18, -59], [3.29, 0.058, 68], 0, 9)
  for (const x of [-57.7, -54.3]) {
    rod(iron, [x, -17.12, -25], [x, -17.12, -93], 0.05)
    for (let z = -26; z > -93; z -= 2) rod(iron, [x, -18, z], [x, -17.12, z], 0.027)
  }
  for (const z of [-99, -25]) box(stone, [-56, -15.3, z], [8.18, 5.43, 0.2])
  box(red, [-60, -15.47, -62], [0.28, 5.14, 74])
  for (const z of [-98, -59]) box(red, [-52, -15.47, z], [0.28, 5.14, z === -98 ? 2 : 68])
  box(stone, [-56, -12.98, -62], [8, 0.19, 74])
  for (let z = -98; z < -25; z += 4) {
    arch([-59.69, z], [-52.31, z], -15.67, 2.39, 0.21, red)
    lamp(-56, -13.77, z, 0.214)
  }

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
