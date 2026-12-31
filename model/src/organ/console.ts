import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { Fabric, XYZ } from '../fabric'
import { Masonry } from '../masonry'
import { engrave, wordWidth } from '../letters'
import type { Palette } from '../atelier'
import { desk, drawn, knobs, leverId, levers } from './layout'

const { sin, cos } = Math
const round = new RoundedBoxGeometry(1, 1, 1, 2, 0.06)
/** The case around the keys, the bench and the music desk. */
export function consoleCase(f: Fabric, m: Palette) {
  const { x, z } = desk
  const wood = (dx: number, y: number, dz: number, w: number, h: number, d: number) => f.add(m.timber, round, [x + dx, y, z + dz], [w, h, d])
  const dark = m.iron, ink = new T.MeshStandardMaterial({ color: 0x1c1712, roughness: 0.9 })
  const ivory = new T.MeshStandardMaterial({ color: 0xe2d8c0, roughness: 0.4 })
  const names = new Masonry()
  // Hairlines print grey: black ones would be thinner than a pixel and shimmer.
  const staff = new T.MeshStandardMaterial({ color: 0x8f8572, roughness: 0.9 })
  // A low body, so that the pipes stay in view above the music.
  wood(0, 0.62, -0.62, 1.96, 1.24, 0.42)
  wood(0, 1.25, -0.6, 2.02, 0.03, 0.5)
  for (const s of [-1, 1]) {
    wood(s * 0.95, 0.62, -0.14, 0.05, 1.24, 0.62)
    wood(s * 0.45, 0.4, -0.2, 0.04, 0.7, 0.44)
    // Blocks at the ends of both manuals.
    wood(s * 0.447, 0.787, -0.075, 0.045, 0.034, 0.155)
    wood(s * 0.447, 0.865, -0.2, 0.045, 0.034, 0.155)
    // The jambs turn a little towards the player.
    f.add(m.timber, round, [x + s * 0.68, 1.01, z - 0.115], [0.44, 0.38, 0.03], -s * 0.46)
    // An ivory plate under every stop names it.
    const turn = -s * 0.46, front = 0.0155
    const on = (u: number, y: number, d: number): XYZ => [x + s * 0.68 + u * cos(turn) + (front + d) * sin(turn), y, z - 0.115 - u * sin(turn) + (front + d) * cos(turn)]
    for (const k of knobs) {
      if (Math.sign(k.x - x) !== s) continue
      const u = ((k.x - x) * s + 0.036 - 0.68) * s / cos(turn), y = k.y - 0.052
      f.add(ivory, round, on(u, y, 0), [0.0725, 0.0165, 0.002], turn)
      const word = (k.name + ' ' + (/[⅔]/.test(k.pitch) ? '' : k.pitch.replace('′', ''))).trim().toUpperCase()
      const h = Math.min(0.0102, 0.067 / wordWidth(word, 1))
      engrave(names, word, u - wordWidth(word, h) / 2 + h * 0.12, y - h / 2, h, on, 0.0016, 0.3, 0.125)
    }
    wood(s * 0.69, 0.79, -0.12, 0.48, 0.03, 0.34)
  }
  wood(0, 0.745, -0.1, 0.94, 0.03, 0.26)
  wood(0, 0.823, -0.225, 0.94, 0.03, 0.2)
  f.box(dark, [x, 0.838, z - 0.149], [0.85, 0.05, 0.004])
  wood(0, 0.93, -0.292, 0.94, 0.15, 0.03)
  f.box(m.gold, [x, 0.868, z - 0.275], [0.86, 0.004, 0.003])
  // Desk with an open score.
  const lean = new T.Quaternion().setFromEuler(new T.Euler(-0.32, 0, 0))
  f.add(m.timber, round, [x, 1.15, z - 0.36], [0.78, 0.26, 0.016], lean)
  wood(0, 1.028, -0.3, 0.78, 0.016, 0.05)
  for (const s of [-1, 1]) {
    f.add(m.ivory, round, [x + s * 0.112, 1.142, z - 0.3387], [0.218, 0.21, 0.007], lean)
    const on = (h: number): [number, number] => [1.058 + h, z - 0.3063 - h * 0.331]
    for (let i = 0; i < 6; i++) {
      for (let j = 0; j < 5; j++) f.add(staff, round, [x + s * 0.112, ...on(i * 0.032 + j * 0.0036)], [0.184, 0.0015, 0.0012], lean)
      // Notes with their stems, a melody that wanders over the lines.
      for (let k = 0; k < 13; k++) {
        const h = i * 0.032 + 0.0018 * Math.round(4 + 3.4 * Math.sin(k * 1.9 + i * 2.3 + s))
        const at = x + s * 0.112 - 0.084 + k * 0.0138
        f.add(ink, round, [at, ...on(h)], [0.0046, 0.0032, 0.0013], lean)
        f.add(ink, round, [at + 0.002, ...on(h + 0.006)], [0.0008, 0.012, 0.0013], lean)
      }
    }
  }
  // A small lamp over the page.
  f.line(m.brass, [x - 0.3, 1.27, z - 0.4], [x - 0.22, 1.42, z - 0.32], 0.006)
  f.line(m.brass, [x - 0.24, 1.42, z - 0.31], [x + 0.24, 1.42, z - 0.31], 0.011)
  f.line(m.lamp, [x - 0.2, 1.411, z - 0.306], [x + 0.2, 1.411, z - 0.306], 0.005)
  // Pedal frame and bench.
  for (const s of [-1, 1]) wood(s * 0.59, 0.075, 0.08, 0.05, 0.15, 0.78)
  wood(0, 0.05, 0.42, 1.2, 0.1, 0.05)
  f.box(dark, [x, 0.03, z + 0.08], [1.14, 0.04, 0.68])
  wood(0, 0.55, 0.66, 1.25, 0.05, 0.34)
  for (const s of [-1, 1]) wood(s * 0.66, 0.27, 0.66, 0.05, 0.54, 0.34)
  f.solid(x, z - 0.4, 2, 0.9)
  f.solid(x, z + 0.66, 1.35, 0.34)
  f.add(ink, names.geometry('Spieltisch / Registernamen', 20), [0, 0, 0])
}

/** Keys and stop knobs that move. One mesh per shape. */
export function consoleAction() {
  const parts: T.InstancedMesh[] = []
  const matrix = new T.Matrix4()
  const material = (color: number, roughness: number, metalness = 0) => new T.MeshStandardMaterial({ color, roughness, metalness })
  const colours: Record<string, [number, number]> = {
    ivory: [0xe9dfc8, 0.32],
    ebony: [0x17120f, 0.36],
    oak: [0xa9764a, 0.5],
    rosewood: [0x3a1d12, 0.42],
  }
  const places = new Map<string, (down: number) => void>()
  const depth = new Map<string, { now: number; goal: number }>()
  const groups = new Map<string, typeof levers>()
  for (const l of levers) {
    const id = l.manual === 'Pedal' ? (l.sharp ? 'rosewood' : 'oak') : l.sharp ? 'ebony' : 'ivory'
    groups.set(id, [...(groups.get(id) ?? []), l])
  }
  for (const [name, list] of groups) {
    const { half, length, manual } = list[0]
    const foot = manual === 'Pedal'
    const h = foot ? 0.04 : name === 'ebony' ? 0.022 : 0.018
    // The front edge is the origin, the hinge lies towards the pipes.
    const g = new RoundedBoxGeometry(half * 2, h, length, 2, foot ? 0.006 : 0.0016).translate(0, -h / 2, -length / 2)
    g.name = 'Spieltisch / ' + name
    const mesh = new T.InstancedMesh(g, material(...colours[name]), list.length)
    list.forEach((l, i) => {
      const id = leverId(l.manual, l.midi)
      const travel = foot ? 0.022 : 0.009
      places.set(id, (down) => {
        matrix.makeRotationX((down * travel) / (length * 1.5)).setPosition(l.x, l.y - down * travel, l.z)
        mesh.setMatrixAt(i, matrix)
        mesh.instanceMatrix.needsUpdate = true
      })
    })
    parts.push(mesh)
  }
  const knob = new T.LatheGeometry(
    [[0, 0], [0.011, 0], [0.0225, -0.005], [0.024, -0.012], [0.02, -0.02], [0.009, -0.026], [0.008, -0.075]].map(([r, y]) => new T.Vector2(r, y)),
    20,
  ).rotateX(Math.PI / 2)
  knob.name = 'Spieltisch / Registerzug'
  knob.computeVertexNormals()
  const pulls = new T.InstancedMesh(knob, new T.MeshStandardMaterial({ color: 0xe6dac0, roughness: 0.3, side: T.DoubleSide }), knobs.length)
  knobs.forEach((k, i) =>
    places.set('zug' + k.id, (out) => {
      matrix.makeTranslation(k.x, k.y, k.z + 0.012 + out * drawn)
      pulls.setMatrixAt(i, matrix)
      pulls.instanceMatrix.needsUpdate = true
    }),
  )
  parts.push(pulls)
  for (const [id, place] of places) {
    depth.set(id, { now: 0, goal: 0 })
    place(0)
  }
  for (const mesh of parts) {
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.computeBoundingSphere()
  }
  return {
    parts,
    set(id: string, down: boolean) {
      const d = depth.get(id)
      if (d) d.goal = Number(down)
    },
    /** Returns whether anything is still moving. */
    advance(dt: number) {
      let moving = false
      for (const [id, d] of depth) {
        if (d.now === d.goal) continue
        const step = dt / (id.startsWith('zug') ? 0.16 : 0.035)
        d.now += Math.max(-step, Math.min(step, d.goal - d.now))
        places.get(id)!(d.now)
        moving = true
      }
      return moving
    },
  }
}
export type ConsoleAction = ReturnType<typeof consoleAction>
