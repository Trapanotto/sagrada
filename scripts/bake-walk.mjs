// A deliberately small architectural study in metres. +Z faces the square.
// Bake flat lighting, colours and shared vertices once, outside the browser.
import { Vector3 as V } from 'three'
import { writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'
const files = {}
const sand = 0xd8b48c,
  cream = 0xffe5bd,
  ochre = 0xb07a4a,
  bronze = 0x493832,
  gold = 0xffc057
const gems = [0x44c8da, 0x2861ab, 0xf5ad32, 0xe65036, 0x65b084, 0xffde79]
const sun = new V(0.55, 0.8, 0.4).normalize()
let vertices = [],
  ids = [],
  known = new Map()
function vertex(p, color, l) {
  const row = [
    ...p.toArray().map((v) => Math.round(v * 100)),
    ...[16, 8, 0].map((s) => Math.min(255, Math.round(((color >> s) & 255) * l))),
  ]
  const key = row.join()
  if (!known.has(key)) {
    known.set(key, vertices.length)
    vertices.push(row)
  }
  ids.push(known.get(key))
}
function quad(a, b, c, d, color, lit = false) {
  const n = b.clone().sub(a).cross(d.clone().sub(a)).normalize()
  const l = lit ? 1 : 0.59 + 0.42 * Math.max(0, n.dot(sun)) + 0.08 * n.y
  for (const p of [a, b, c, c, d, a]) vertex(p, color, l)
}
function save(name) {
  if (vertices.length >= 65535) throw Error(name + ' too large')
  const data = Buffer.alloc(4 + vertices.length * 10 + ids.length * 2)
  data.writeUInt32LE(vertices.length)
  vertices.forEach((v, i) =>
    v.forEach((n, k) => (k < 3 ? data.writeInt16LE(n, 4 + i * 10 + k * 2) : (data[4 + i * 10 + 3 + k] = n))),
  )
  ids.forEach((id, i) => data.writeUInt16LE(id, 4 + vertices.length * 10 + i * 2))
  const compressed = gzipSync(data, { level: 9 })
  const hash = createHash('sha256').update(compressed).digest('hex').slice(0, 12)
  files[name] = 'walk-' + name + '-' + hash + '.gzbin'
  console.log(name, ids.length / 3, 'triangles', compressed.length, 'bytes')
  writeFileSync('public/pack/' + files[name], compressed)
  vertices = []
  ids = []
  known = new Map()
}
function pole(a, b, r, t, color, n = 8) {
  const axis = b.clone().sub(a).normalize()
  const u = new V().crossVectors(axis, Math.abs(axis.z) < 0.9 ? new V(0, 0, 1) : new V(1, 0, 0)).normalize()
  const v = new V().crossVectors(axis, u)
  const point = (i, p, s) =>
    p
      .clone()
      .addScaledVector(u, s * Math.cos((i * 2 * Math.PI) / n))
      .addScaledVector(v, s * Math.sin((i * 2 * Math.PI) / n))
  for (let i = 0; i < n; i++) quad(point(i, a, r), point(i + 1, a, r), point(i + 1, b, t), point(i, b, t), color)
}
function pillar(x, y, z, h, r, t, c, n) {
  pole(new V(x, y, z), new V(x, y + h, z), r, t, c, n)
}
function box(x, y, z, w, h, d, c, lit = false) {
  const p = Array.from(
    { length: 8 },
    (_, i) => new V(x + (i & 1 ? 0.5 : -0.5) * w, y + (i & 2 ? h : 0), z + (i & 4 ? 0.5 : -0.5) * d),
  )
  for (const [a, b, e, f] of [
    [4, 5, 7, 6],
    [1, 0, 2, 3],
    [0, 4, 6, 2],
    [5, 1, 3, 7],
    [6, 7, 3, 2],
    [0, 1, 5, 4],
  ])
    quad(p[a], p[b], p[e], p[f], c, lit)
}
function spire(x, z, y, h, r) {
  for (const [lo, hi, a, b, c] of [
    [0, 0.42, 1, 0.9, sand],
    [0.42, 0.8, 0.9, 0.54, sand],
    [0.8, 0.93, 0.54, 0.21, cream],
    [0.93, 0.96, 0.21, 0.45, gold],
    [0.96, 1, 0.45, 0.04, 0xe88850],
  ])
    pillar(x, y + h * lo, z, (hi - lo) * h, r * a, r * b, c, 12)
}
function arch(x, z, w, h, c) {
  for (const side of [-1, 1]) {
    let p = new V(x + side * w, 0, z)
    for (const [u, v] of [
      [1, 0.46],
      [0.82, 0.7],
      [0.5, 0.88],
      [0, 1],
    ]) {
      const q = new V(x + side * w * u, h * v, z)
      pole(p, q, w * 0.12, w * 0.12, c, 6)
      p = q
    }
  }
}
function city() {
  for (const s of [-1, 1])
    for (let i = 0; i < 6; i++) {
      const x = s * 55,
        z = i * 14 - 18,
        h = 15 + ((i * 13) % 7)
      box(x, 0, z, 12, h, 13.9, i % 2 ? 0xc4845e : 0xefcc9d)
      box(x, h, z, 12.6, 0.6, 14, cream)
      for (let k = 0; k < 4; k++) box(s * 48.95, 2 + k * 3.4, z, 0.25, 1.9, 11, bronze)
    }
  for (let i = -5; i <= 5; i++) box(i * 10, 0, 74, 10, 17 + Math.sin(i) * 4, 8, 0xd1ac88)
  for (const x of [-22, 22])
    for (let i = 0; i < 6; i++) {
      const z = i * 8 + 5
      pillar(x, 0, z, 6, 0.26, 0.15, bronze)
      pillar(x, 3, z, 3, 1, 3.8, 0x486037)
      pillar(x, 6, z, 4, 3.8, 0.05, 0x8b9c4d)
      // Baked canopy shadow
      pillar(x - 2, 0.025, z - 1, 0.005, 3.3, 0.001, 0x998675)
    }
}
// Plaza and skyline. Keep the central passage open into the nave.
box(0, -0.16, 20, 150, 0.16, 120, 0xd8c3a6)
for (const x of [-18, 18]) box(x, 0.012, 23, 0.25, 0.004, 50, ochre)
for (const x of [-12, 12]) box(x, 0, -5, 18, 22, 9, sand)
box(0, 7, -5, 6, 15, 9, sand)
box(0, 22, -10, 34, 12, 10, ochre)
box(0, 0, -55.5, 38, 30, 0.4, bronze)
box(0, 7, -10, 6, 14, 6, ochre)
for (const s of [-1, 1]) {
  box(s * 3.2, 0, -10, 0.5, 7, 4, ochre)
  box(s * 25, 0, -24, 12, 18, 38, sand)
  for (let i = 0; i < 5; i++) pillar(s * (22 + i * 2), 0, -5, 19 - i * 1.5, 1.6, 0.08, cream)
}
for (const x of [-14, -5, 5, 14]) spire(x, -6, 11, Math.abs(x) > 10 ? 87 : 98, 4.3)
spire(0, -34, 28, 136, 8)
for (const x of [-11, 11]) spire(x, -24, 30, 103, 5.6)
for (const x of [-9, 0, 9]) arch(x, 0.45, 4.4, x ? 13 : 17, cream)
for (const s of [-1, 1]) {
  box(s * 2.7, 0.011, 24, 0.13, 0.003, 48, ochre)
  box(s * 13.5, 0.011, 24, 0.08, 0.003, 48, ochre)
}
city()
save('plaza')
// Recessed belfry slots, mosaic crowns and the cypress above the portal.
for (const x of [-14, -5, 5, 14]) {
  const h = Math.abs(x) > 10 ? 87 : 98
  for (let i = 0; i < 15; i++) {
    const t = 0.29 + i * 0.035
    const r = 4.3 * (t < 0.42 ? 1 - (0.1 * t) / 0.42 : 0.9 - (0.36 * (t - 0.42)) / 0.38)
    pillar(x, 11 + h * t, -6, 1.65, r + 0.08, r + 0.03, bronze, 12)
  }
  for (let i = -3; i <= 3; i++) {
    const a = (i * Math.PI) / 6
    const pt = (t, r) => new V(x + r * Math.sin(a), 11 + h * t, -6 + r * Math.cos(a))
    pole(pt(0.16, 4.3), pt(0.42, 4), 0.38, 0.36, cream, 5)
    pole(pt(0.42, 4), pt(0.82, 2.3), 0.36, 0.18, cream, 5)
  }
  for (let j = 0; j < 5; j++) box(x + (j - 2) * 0.55, 11 + h * 0.95, -4.32, 0.5, 1.9, 0.6, gems[j], true)
  box(x, h + 10, -6, 0.44, 4, 0.44, gold, true)
  box(x, h + 12, -6, 2.4, 0.45, 0.44, gold, true)
}
for (const x of [-9, 0, 9]) {
  if (x) box(x, 0, -0.45, 6, 6, 0.15, 0x40645b)
  for (let i = 0; i < 3; i++)
    arch(x, 0.6 + i * 0.32, 3.1 + i * 0.47, (x ? 9 : 13) + i * 1.35, i === 1 ? ochre : cream)
  for (let i = -3; i <= 3; i++) {
    const h = (x ? 15 : 21) - Math.abs(i) * 1.6
    pillar(x + i * 1.05, h - 4, 0.28, 5, 0.82, 0.05, cream, 6)
    pillar(x + i * 1.05, h + 0.8, 0.28, 0.8, 0.3, 0.02, gold, 6)
  }
}
pillar(0, 17, 1, 12, 2.1, 0.08, 0x337455)
for (let i = 0; i < 8; i++)
  box(Math.sin(i * 4) * (1.7 - i * 0.16), 18 + i * 1.2, 2.4, 0.63, 0.34, 0.27, cream, true)
box(0, 28, 1, 0.44, 4, 0.44, gold, true)
box(0, 30, 1, 2.4, 0.45, 0.44, gold, true)
for (const s of [-1, 1]) {
  for (const j of [4.6, 13.6, 17.3, 20]) {
    pillar(j * s, 0, 0.1, 16, 1.1, 0.53, sand)
    pillar(j * s, 15, 0.1, 8, 1.35, 0.04, cream)
    for (let i = 0; i < 4; i++) pillar(j * s, 2 + i * 4, 0.1, 0.38, 1.1 - i * 0.12, 1.17 - i * 0.12, ochre)
  }
  for (let j = 0; j < 7; j++) box(9 * s + (j - 3) * 0.85, 0.1, -0.33, 0.065, 5.85, 0.14, gold)
  for (let i = 0; i < 6; i++) box(9 * s, i + 0.2, -0.31, 5.9, 0.065, 0.14, gold)
  for (const x of [5.8, 9, 12.2, 16.5, 19.4]) {
    const cx = x * s,
      y = x > 14 ? 10 : 17
    box(cx, y, -0.34, 2, 4, 0.2, bronze)
    arch(cx, 0.07, 1.3, y + 5, cream)
    for (let j = 0; j < 3; j++)
      box(cx + (j - 1) * 0.58, y + 0.2, -0.16, 0.44, 3.6 - Math.abs(j - 1) * 0.55, 0.12, gems[(j + 2) % 6])
  }
  for (let i = 0; i < 9; i++) pillar(s * (3 + i * 2), 21, -0.12, 4 + Math.cos(i) * 2, 0.95, 0, sand, 6)
}
for (let j = 0; j < 12; j++) {
  const a = (Math.PI * j) / 6
  const pt = (r, z) => new V(Math.sin(a) * r, 10 + Math.cos(a) * r, z)
  pole(pt(0.35, 0.65), pt(1.9, 0.65), 0.16, 0.43, gems[j % 6], 6)
}
save('facade')
// The nave and its coloured glazing share a central walkable aisle.
box(0, -0.15, -32, 38, 0.16, 48, cream)
box(0, 30, -32, 38, 0.2, 48, sand)
box(0, 0, -55, 38, 30, 0.3, sand)
for (const s of [-1, 1]) {
  box(s * 18, 0, -32, 0.5, 30, 47, ochre)
  for (let i = 0; i < 6; i++) {
    const z = -14 - i * 7
    for (const a of [5, 13]) {
      const x = s * a
      pillar(x, 0, z, 1, 1, 0.73, ochre)
      pillar(x, 1, z, 12, 0.73, 0.48, cream)
      pillar(x, 13, z, 2, 0.48, 1.12, sand)
      for (const u of [-1, 1])
        for (const v of [-1, 1]) pole(new V(x, 14, z), new V(x + u * 3.9, 30, z + v * 3.5), 0.43, 0.22, cream, 6)
    }
    for (let k = 0; k < 5; k++) {
      const c = gems[(i + k + (s > 0 ? 2 : 0)) % 6]
      box(s * 17.65, 2, z + (k - 2) * 1.13, 0.14, 16 - Math.abs(k - 2) * 2, 0.98, c, true)
      box(s * 9, 0.021, z + (k - 2) * 1.13, 12, 0.004, 0.8, c)
    }
  }
}
box(0, 0, -50, 6, 1.3, 2, cream)
box(0, 4, -53, 0.4, 9, 0.4, gold, true)
box(0, 10, -53, 5, 0.42, 0.4, gold, true)
pillar(0, 7, -50, 0.6, 4, 3.2, gold, 16)
save('nave')
for (let i = 0; i < 12; i++) {
  const a = ((i + 0.5) * Math.PI) / 6
  pillar(9 * Math.cos(a), 0, 9 * Math.sin(a), 8, 0.58, 0.39, cream)
  pole(new V(9 * Math.cos(a), 6, 9 * Math.sin(a)), new V(0, 9, 0), 0.36, 0.18, sand)
}
box(0, -0.2, 0, 26, 0.2, 26, 0x916958)
box(0, 9, 0, 26, 0.2, 26, ochre)
for (const s of [-1, 1]) {
  box(s * 12, 0, 0, 0.4, 9, 24, ochre)
  box(0, 0, s * 12, 24, 9, 0.4, ochre)
  for (let i = -2; i <= 2; i++) arch(i * 4.6, s * 11.4, 2, 7, cream)
}
box(0, 0, -6, 4, 1.2, 1.5, cream)
box(0, 2, -10, 0.3, 4, 0.3, gold, true)
box(0, 4.6, -10, 2, 0.3, 0.3, gold, true)
save('crypt')
box(0, -0.3, 0, 4, 0.3, 22, sand)
for (const s of [-1, 1]) {
  box(s * 1.9, 0, 0, 0.22, 0.2, 22, ochre)
  box(s * 1.9, 1, 0, 0.16, 0.12, 22, cream)
  for (let i = -10; i <= 10; i++) pillar(s * 1.9, 0, i, 1, 0.075, 0.06, bronze, 5)
  box(0, 0, s * 10, 4, 1.1, 0.24, sand)
  spire(0, s * 15, -60, 108, 4.4)
  spire(s * 24, -13, -60, 146, 7)
}
for (let i = -6; i <= 6; i++)
  for (let j = -6; j <= 6; j++)
    box(i * 17, -61, j * 17, 15, 12 + Math.sin(i * 78 + j * 4) * 6, 15, (i + j) % 2 ? 0xc39672 : 0xefcb9e)
save('tower')
writeFileSync('src/walkFiles.json', JSON.stringify(files, null, 2) + '\n')
