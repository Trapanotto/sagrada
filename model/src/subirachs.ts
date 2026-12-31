import { add, Chisel, cross, frame, heading, mix, sub, unit, within, type Frame } from './chisel'
import type { XYZ } from './fabric'

const { sin, cos, PI, hypot, max, abs } = Math
type Pair<V> = [V, V]
export type Headdress = 'bare' | 'long' | 'hood' | 'helmet' | 'veil' | 'cap' | 'none'
export interface Person {
  /** Where the feet stand, on the floor of the group. */
  at: XYZ
  yaw?: number
  /** Turn of the chest and the head against the hips. */
  twist?: number
  look?: [yaw: number, pitch: number, roll?: number]
  /** All in human metres from `at`, before the figure is enlarged. */
  pelvis?: XYZ
  neck?: XYZ
  hands?: Pair<XYZ | undefined>
  elbows?: Pair<XYZ | undefined>
  feet?: Pair<XYZ>
  knees?: Pair<XYZ | undefined>
  dress: 'robe' | 'armour' | 'nude' | 'seated' | 'tunic'
  head?: Headdress
  beard?: boolean
  thorns?: boolean
  swags?: number
  faceless?: boolean
  size?: number
  tone?: number
  folds?: number
  /** Width of the cloak that gathers body and arms into one mass. 0 leaves it out. */
  mantle?: number
}
/** Half of the face from the middle to the back of the head: [x, z] for each height. */
const face: [number, [number, number][]][] = [
  [0, [[0, 0.083], [0.02, 0.081], [0.034, 0.066], [0.046, 0.04], [0.05, 0], [0.042, -0.04], [0, -0.05]]],
  [0.03, [[0, 0.099], [0.023, 0.092], [0.044, 0.068], [0.06, 0.034], [0.065, -0.01], [0.052, -0.06], [0, -0.078]]],
  [0.047, [[0, 0.082], [0.023, 0.08], [0.047, 0.064], [0.063, 0.032], [0.07, -0.01], [0.057, -0.07], [0, -0.09]]],
  [0.061, [[0, 0.1], [0.02, 0.092], [0.045, 0.064], [0.066, 0.03], [0.073, -0.01], [0.062, -0.076], [0, -0.1]]],
  [0.076, [[0, 0.132], [0.021, 0.1], [0.041, 0.07], [0.068, 0.034], [0.075, -0.01], [0.067, -0.08], [0, -0.106]]],
  [0.108, [[0, 0.121], [0.014, 0.096], [0.047, 0.08], [0.073, 0.037], [0.077, -0.01], [0.071, -0.086], [0, -0.112]]],
  [0.125, [[0, 0.112], [0.012, 0.084], [0.038, 0.058], [0.073, 0.042], [0.078, -0.01], [0.073, -0.089], [0, -0.116]]],
  [0.141, [[0, 0.105], [0.013, 0.071], [0.04, 0.05], [0.07, 0.043], [0.079, -0.01], [0.074, -0.09], [0, -0.118]]],
  [0.155, [[0, 0.112], [0.016, 0.104], [0.048, 0.094], [0.076, 0.05], [0.08, -0.01], [0.075, -0.09], [0, -0.119]]],
  [0.2, [[0, 0.1], [0.022, 0.097], [0.05, 0.078], [0.073, 0.04], [0.078, -0.012], [0.071, -0.085], [0, -0.112]]],
  [0.237, [[0, 0.062], [0.02, 0.06], [0.04, 0.045], [0.054, 0.02], [0.056, -0.015], [0.047, -0.06], [0, -0.08]]],
  [0.252, [[0, 0.02], [0.006, 0.019], [0.012, 0.014], [0.016, 0.004], [0.016, -0.01], [0.012, -0.022], [0, -0.03]]],
]
/** The corners of the mouth hang, nobody smiles here. */
const ring = (half: [number, number][], y: number): XYZ[] => {
  const droop = y > 0.02 && y < 0.08 ? 0.34 : 0
  const at = (s: number) => ([x, z]: [number, number]): XYZ => [s * x, y - (z > 0 ? droop * x : 0), z]
  return half.map(at(1)).concat(half.slice(1, -1).reverse().map(at(-1)))
}

export function head(c: Chisel, f: Frame, o: Partial<Person> & { k?: number }) {
  const kind = o.head ?? 'bare'
  // No two of them are brothers: breadth, length and beard differ from place to place.
  const chance = (k: number) => abs(sin(f.o[0] * 12.99 + f.o[2] * 78.23 + f.o[1] * 3.7 + k * 4.31) * 437.5) % 1
  const plain = !o.faceless && !o.thorns
  const broad = plain ? 0.92 + 0.2 * chance(1) : 1, tall = plain ? 0.94 + 0.16 * chance(2) : 1
  const form = ([x, y, z]: XYZ): XYZ => [x * broad, 0.13 + (y - 0.13) * tall, z]
  const cut = o.beard && plain ? Math.floor(chance(3) * 4) : 0
  c.within(f, o.k ?? 1, () => {
    if (kind === 'helmet') return helmet(c)
    if (o.faceless) {
      // Veronica has no face: her likeness would distract from the cloth.
      c.limb([[0, -0.01, 0.01], [0, 0.05, 0.02], [0, 0.15, 0.02], [0, 0.23, 0], [0, 0.26, -0.01]], [[0.035, 0.05], [0.062, 0.08], [0.076, 0.095], [0.055, 0.07], [0.01, 0.015]], [1, 0, 0], { n: 12, square: 0.95 })
    } else
      c.loft(face.map(([y, half]) => ring(half, y).map(form)), (j, k) => {
        const x = k > 6 ? 12 - k : k
        return (j === 7 || j === 6) && x > 0 && x < 3 ? 0.42 : j === 2 && x < 2 ? 0.5 : 1
      })
    if (o.beard)
      c.loft(
        [
          [[-0.063, 0.05, 0.045], [-0.03, 0.036, 0.092], [0, 0.034, 0.1], [0.03, 0.036, 0.092], [0.063, 0.05, 0.045], [0, 0.04, 0.01]],
          [[-0.052, -0.02, 0.05], [-0.024, -0.03, 0.098], [0, -0.028, 0.108], [0.024, -0.03, 0.098], [0.052, -0.02, 0.05], [0, -0.01, 0.02]],
          // Pointed, squared, short or parted in two.
          (
            [
              [[-0.022, -0.095, 0.07], [-0.012, -0.105, 0.095], [0, -0.108, 0.1], [0.012, -0.105, 0.095], [0.022, -0.095, 0.07], [0, -0.09, 0.055]],
              [[-0.05, -0.1, 0.05], [-0.03, -0.112, 0.1], [0, -0.115, 0.112], [0.03, -0.112, 0.1], [0.05, -0.1, 0.05], [0, -0.1, 0.03]],
              [[-0.036, -0.05, 0.062], [-0.018, -0.06, 0.096], [0, -0.062, 0.102], [0.018, -0.06, 0.096], [0.036, -0.05, 0.062], [0, -0.05, 0.04]],
              [[-0.04, -0.12, 0.066], [-0.026, -0.13, 0.092], [0, -0.055, 0.1], [0.026, -0.13, 0.092], [0.04, -0.12, 0.066], [0, -0.05, 0.045]],
            ] as XYZ[][]
          )[cut],
        ].map((row) => (row as XYZ[]).map(form)),
        (j, k) => (k % 2 ? 0.72 : 1) * (j ? 1 : 0.8),
      )
    if (kind === 'bare' || kind === 'long' || kind === 'cap') {
      // Hair is a slab cut in parallel locks, set around the skull like a cap.
      const locks = 19
      const low = kind === 'long' ? -0.13 : kind === 'cap' ? 0.15 : 0.02
      const rows = [0.262, 0.243, 0.2, 0.13, kind === 'long' ? 0.02 : low + 0.02, low]
      c.sheet(
        locks,
        rows.length - 1,
        (u, _, i, j) => {
          const reach = [1, 0.97, 0.86, 0.66, 0.62, 0.6][j]
          const a = -PI * reach + u * PI * 2 * reach + PI
          const wide = [0.012, 0.068, 0.089, 0.095, kind === 'long' ? 0.098 : 0.09, kind === 'long' ? 0.088 : 0.074][j]
          const r = wide * (1 + (i % 2 ? 0.085 : -0.03))
          return form([sin(a) * r, rows[j] + 0.004 * (i % 2), cos(a) * r * 1.3 - 0.008])
        },
        (i) => (i % 2 ? 1 : 0.5),
      )
    }
    if (kind === 'hood' || kind === 'veil') {
      const wide = kind === 'hood' ? 1.32 : 1.14
      const n = 14
      c.sheet(
        n,
        5,
        (u, _, i, j) => {
          const a = -PI * 0.8 + u * PI * 1.6
          const back = [0.105, 0.112, 0.03, -0.06, -0.13, -0.165][j]
          const r = [0.092, 0.107, 0.112, 0.108, 0.082, 0.02][j] * wide * (1 + (i % 2 ? 0.035 : 0))
          // The cloth falls straight down below the cheeks.
          const y = 0.128 + cos(a) * r * 1.22
          return [sin(a) * r * 0.86, cos(a) < -0.2 ? y - 0.05 : y, back]
        },
        (i, j) => (j === 0 ? 0.6 : i % 2 ? 1 : 0.78),
      )
    }
    if (o.thorns)
      for (let t = 0; t < 3; t++) {
        const at = (k: number): XYZ => {
          const a = (k * PI) / 8
          return [sin(a) * 0.094, 0.172 + 0.013 * t + 0.012 * sin(a * 3 + t * 2), cos(a) * 0.118 - 0.008]
        }
        for (let k = 0; k < 16; k++) {
          c.limb([at(k), at(k + 1)], [[0.007, 0.007], [0.007, 0.007]], [0, 1, 0], { n: 4, caps: false, shade: 0.8 })
          if ((k + t) % 2) c.limb([at(k), add(at(k), [sin((k * PI) / 8) * 0.03, 0.022 - 0.02 * (k % 3), cos((k * PI) / 8) * 0.03])], [[0.006, 0.006], [0.0005, 0.0005]], [0, 1, 0], { n: 3 })
        }
      }
  })
}
/** Soldiers wear the chimney heads of the Casa Milà: two scooped hollows and a crown of points. */
function helmet(c: Chisel) {
  const n = 36
  const ring = (r: number, y: number, scoop = 0, turn = 0): XYZ[] =>
    Array.from({ length: n }, (_, k) => {
      const a = (k * 2 * PI) / n
      // Two hollows look ahead, a rounded ridge stays between them.
      const front = Math.abs(Math.atan2(sin(a), cos(a)))
      const hollow = scoop * Math.exp(-(((front - 0.56) / 0.27) ** 2))
      const q = r * (1 - hollow) * (1 + 0.045 * cos(4 * (a + turn)))
      return [sin(a) * q, y, cos(a) * q * 1.12]
    })
  const rows: [number, number, number, number][] = [
    [0.082, -0.05, 0, 0], [0.102, 0.0, 0, 0], [0.108, 0.04, 0.05, 0], [0.111, 0.07, 0.24, 0], [0.113, 0.1, 0.4, 0], [0.114, 0.135, 0.42, 0], [0.115, 0.165, 0.24, 0],
    [0.124, 0.186, 0, 0.1], [0.121, 0.215, 0, 0.25], [0.11, 0.25, 0, 0.45], [0.09, 0.285, 0, 0.7], [0.062, 0.306, 0, 0.95], [0.034, 0.32, 0, 1.15], [0.012, 0.327, 0, 1.3], [0.002, 0.328, 0, 1.4],
  ]
  c.loft(rows.map(([q, y, s, t]) => ring(q, y, s, t)), (j, k) => {
    const front = Math.min(k, n - k)
    return j > 2 && j < 6 && front > 1 && front < 5 ? 0.66 : 1
  })
}

export function hand(c: Chisel, wrist: XYZ, dir: XYZ, palm: XYZ, curl = 0.35, k = 1) {
  const f = frame(wrist, dir, palm)
  c.within(f, k, () => {
    c.limb([[0, -0.01, 0], [0, 0.03, 0], [0, 0.092, 0.004]], [[0.036, 0.026], [0.05, 0.026], [0.055, 0.02]], [1, 0, 0], { n: 6, square: 0.6 })
    for (let i = 0; i < 4; i++) {
      const x = -0.033 + 0.022 * i,
        l = [0.07, 0.083, 0.08, 0.062][i]
      const a: XYZ = [x, 0.088, 0.004],
        b: XYZ = [x * 1.08, 0.088 + l * 0.55 * cos(curl), 0.004 + l * 0.55 * sin(curl)]
      const e: XYZ = [x * 1.08, b[1] + l * 0.5 * cos(2.2 * curl), b[2] + l * 0.5 * sin(2.2 * curl)]
      c.limb([a, b, e], [[0.0125, 0.013], [0.0125, 0.012], [0.009, 0.008]], [1, 0, 0], { n: 4, square: 1, start: PI / 4 })
    }
    c.limb([[-0.04, 0.02, 0.005], [-0.066, 0.055, 0.018], [-0.066, 0.092, 0.03]], [[0.017, 0.017], [0.015, 0.014], [0.01, 0.01]], [1, 0, 0], { n: 4, square: 1, start: PI / 4 })
  })
}
/** Middle joint of an arm or leg with two equal bones, bent towards `hint`. */
function joint(a: XYZ, b: XYZ, length: number, hint: XYZ): XYZ {
  const d = sub(b, a),
    l = hypot(...d) || 0.001
  const u = unit(d)
  const h = unit(add(hint, u, -(hint[0] * u[0] + hint[1] * u[1] + hint[2] * u[2])))
  return add(mix(a, b, 0.5), h, Math.sqrt(max(0.0004, (length * length - l * l) / 4)))
}
export function foot(c: Chisel, p: XYZ, yaw: number) {
  const f = frame(p, [0, 1, 0], heading(yaw))
  c.within(f, 1, () => {
    c.loft(
      [
        [[-0.036, 0, -0.07], [0.036, 0, -0.07], [0.036, 0.09, -0.06], [-0.036, 0.09, -0.06]],
        [[-0.042, 0, 0.03], [0.042, 0, 0.03], [0.036, 0.085, 0.02], [-0.036, 0.085, 0.02]],
        [[-0.052, 0, 0.12], [0.052, 0, 0.12], [0.046, 0.045, 0.11], [-0.046, 0.045, 0.11]],
        [[-0.045, 0, 0.18], [0.045, 0, 0.18], [0.04, 0.022, 0.178], [-0.04, 0.022, 0.178]],
      ],
      1,
    )
  })
}

export function person(c: Chisel, o: Person) {
  const size = o.size ?? 1.8
  const yaw = o.yaw ?? 0,
    turn = yaw + (o.twist ?? 0)
  const tone = o.tone ?? 1
  const base = frame(o.at, [0, 1, 0], [0, 0, 1])
  c.within(base, size, () => {
    const seated = o.dress === 'seated'
    const pelvis = o.pelvis ?? [0, 0.96, 0],
      // Nobody stands upright under this load. The place decides who leans where.
      sway = o.dress === 'robe' ? 0.05 * sin(o.at[0] * 5.1 + o.at[1]) : 0,
      neck = o.neck ?? add(pelvis, [sway, 0.545, o.dress === 'robe' ? 0.07 : 0.015])
    const up = unit(sub(neck, pelvis))
    const hips = frame(pelvis, up, heading(yaw)),
      chest = frame(neck, up, heading(turn))
    const shoulders = [-1, 1].map((s) => within(chest, [s * 0.168, -0.075, 0])) as Pair<XYZ>
    const [lookYaw, pitch, roll = 1.6 * sway] = o.look ?? [0, 0]
    const ahead = heading(turn + lookYaw)
    const gaze = add([ahead[0] * cos(pitch), 0, ahead[2] * cos(pitch)], [0, sin(pitch), 0])
    const crown = add(add([0, cos(pitch), 0], ahead, -sin(pitch)), cross([0, 1, 0], ahead), roll)
    // Neck, slightly forward as under a weight.
    const chin = add(neck, crown, 0.085)
    c.limb([add(neck, up, -0.07), chin, add(chin, crown, 0.05)], [[0.105, 0.075], [0.07, 0.066], [0.06, 0.056]], chest.x, { n: 8, square: 0.9, shade: 0.94 * tone })
    head(c, frame(add(add(chin, crown, 0.0), gaze, 0.03), crown, gaze), { ...o, k: 1.1 })
    const at = (y: number, x = 0, z = 0) => within(y < 0.28 ? hips : { ...chest, o: hips.o }, [x, y, z])
    const height = hypot(...sub(neck, pelvis))
    const bare = o.dress === 'nude'
    // Trunk.
    if (o.dress === 'armour' || bare) {
      const rows: [number, number, number, number][] = [
        [-0.07, 0.15, 0.1, 0], [0.04, 0.155, 0.1, 0], [0.16, 0.128, 0.086, 0.004], [0.27, 0.156, 0.11, 0.012],
        [0.4, 0.19, 0.128, 0.018], [0.48, 0.2, 0.108, 0.006], [0.525, 0.15, 0.085, -0.004], [height + 0.005, 0.085, 0.062, -0.006],
      ]
      // Armour is cut from one broad block, a bare body is lean.
      if (o.dress === 'armour') for (const row of rows) { row[1] *= 1.24; row[2] *= 1.1 }
      c.limb(rows.map(([y, , , z]) => at(y, 0, z)), rows.map(([, w, d]) => [w, d]), chest.x, { n: 10, square: 0.72, shade: tone })
      // Breast plates and ribs are cut as separate planes.
      for (const s of [-1, 1]) {
        c.loft(
          [
            [at(0.47, s * 0.018, 0.092), at(0.47, s * 0.15, 0.075), at(0.38, s * 0.165, 0.09), at(0.355, s * 0.02, 0.112)],
            [at(0.455, s * 0.028, 0.128), at(0.45, s * 0.135, 0.108), at(0.392, s * 0.14, 0.122), at(0.375, s * 0.03, 0.15)],
          ],
          (j) => (j ? tone : 0.7 * tone),
        )
        for (let k = 0; k < 4; k++) {
          const y = 0.335 - 0.036 * k
          c.limb([at(y - 0.035, s * 0.024, 0.118 - 0.006 * k), at(y - 0.005, s * 0.088, 0.112 - 0.008 * k), at(y + 0.018, s * 0.142, 0.052)], [[0.011, 0.012], [0.012, 0.014], [0.007, 0.008]], chest.y, { n: 4, square: 1, shade: tone })
        }
        if (o.dress === 'nude') for (let k = 0; k < 2; k++) c.block(at(0.03 + 0.07 * k, s * 0.035, 0.07), at(0.03 + 0.07 * k, s * 0.035, 0.1), 0.055, 0.055, chest.x, 0.8, tone)
      }
    } else {
      c.limb(
        [at(-0.05), at(0.14), at(0.3), at(0.43), at(0.5), at(height - 0.005)],
        [[0.175, 0.135], [0.158, 0.12], [0.172, 0.132], [0.192, 0.128], [0.17, 0.1], [0.085, 0.075]],
        chest.x,
        { n: 22, square: 0.6, fold: (t) => 0.05 * (1 - t) ** 0.5, twist: 0.4, shade: tone },
      )
    }
    const feet = o.feet ?? [add(within(hips, [-0.1, 0, 0]), [0, -pelvis[1], 0]), add(within(hips, [0.1, 0, 0.05]), [0, -pelvis[1], 0])]
    const knees = [0, 1].map((i) => {
      const s = i * 2 - 1
      const hip = within(hips, [s * 0.09, -0.03, 0]),
        ankle = add(feet[i], [0, 0.08, 0])
      return joint(hip, ankle, 0.9, o.knees?.[i] ?? add(heading(yaw), hips.x, s * 0.12))
    }) as Pair<XYZ>
    if (o.dress === 'robe' || o.dress === 'tunic') {
      const floor = mix(feet[0], feet[1], 0.5)
      const hem: XYZ = o.dress === 'tunic' ? mix(at(-0.05), floor, 0.55) : add(floor, [0, 0.03, 0])
      const spread = hypot(feet[0][0] - feet[1][0], feet[0][2] - feet[1][2])
      const n = o.folds ?? 26
      const line = [0, 0.2, 0.45, 0.72, 1].map((t) => add(mix(at(0.05), hem, t), heading(yaw), 0.03 * sin(PI * t)))
      c.limb(line, [[0.17, 0.13], [0.185, 0.145], [0.19, 0.155], [0.205 + spread * 0.12, 0.17], [0.235 + spread * 0.3, 0.2]], hips.x, {
        n,
        square: 0.62,
        fold: (t) => 0.03 + 0.085 * t,
        twist: 0.5 * (o.yaw && o.yaw < 0 ? -1 : 1),
        shade: tone,
      })
    }
    if (seated) {
      // One heavy cloth over both thighs, breaking at the knees.
      const K = mix(knees[0], knees[1], 0.5),
        F = mix(feet[0], feet[1], 0.5)
      const wide = hypot(...sub(knees[0], knees[1])) / 2
      c.limb([at(-0.02, 0, -0.06), mix(at(-0.02), K, 0.55), add(K, heading(yaw), 0.03), mix(K, F, 0.3), mix(K, F, 0.65), add(F, [0, 0.03, 0])], [[0.19, 0.12], [0.15 + wide * 0.7, 0.115], [0.115 + wide, 0.1], [0.12 + wide, 0.09], [0.13 + wide, 0.1], [0.17 + wide, 0.13]], hips.x, {
        n: 22,
        square: 0.7,
        fold: (t) => 0.04 + 0.16 * t,
        shade: tone,
      })
    }
    if (!seated && o.dress !== 'robe')
      for (const i of [0, 1]) {
        const s = i * 2 - 1
        const hip = within(hips, [s * 0.085, -0.02, 0]),
          ankle = add(feet[i], [0, 0.08, 0])
        const k = knees[i]
        c.limb([hip, mix(hip, k, 0.4), mix(hip, k, 0.88), mix(k, ankle, 0.1), mix(k, ankle, 0.35), ankle], [[0.095, 0.1], [0.09, 0.096], [0.07, 0.082], [0.066, 0.076], [0.07, 0.08], [0.046, 0.05]], hips.x, { n: 8, square: 0.7, shade: tone })
      }
    // The stone between the legs was never cut away.
    if ((o.dress === 'armour' || bare) && pelvis[1] > 0.85 && hypot(...sub(feet[0], feet[1])) < 0.5) {
      const floor = add(mix(feet[0], feet[1], 0.5), heading(yaw), -0.09)
      c.limb([add(at(-0.06), heading(yaw), -0.06), floor], [[0.13, 0.05], [0.16, 0.075]], hips.x, { n: 6, square: 0.6, shade: 0.88 * tone })
    }
    if (o.dress === 'armour') {
      c.limb([at(0.02), at(-0.1), at(-0.27)], [[0.165, 0.115], [0.19, 0.14], [0.215, 0.17]], hips.x, { n: 24, square: 0.85, fold: (t) => 0.08 + 0.1 * t, shade: tone })
      c.limb([at(0.0), at(0.05)], [[0.17, 0.122], [0.168, 0.12]], hips.x, { n: 10, shade: tone })
      for (const s of [-1, 1]) c.limb([within(chest, [s * 0.08, 0.0, 0]), within(chest, [s * 0.2, -0.03, 0]), within(chest, [s * 0.275, -0.17, 0])], [[0.085, 0.05], [0.105, 0.06], [0.095, 0.045]], chest.z, { n: 6, square: 0.6, shade: tone })
    }
    if (bare) {
      c.limb([at(0.06), at(-0.04), at(-0.17)], [[0.165, 0.115], [0.175, 0.13], [0.165, 0.12]], hips.x, { n: 20, square: 0.8, fold: () => 0.1, twist: 0.9, shade: tone })
      c.limb([at(0.02, 0.1, 0.11), at(-0.12, 0.13, 0.13), at(-0.33, 0.12, 0.12)], [[0.05, 0.03], [0.055, 0.03], [0.07, 0.02]], hips.x, { n: 10, fold: () => 0.25, shade: tone })
    }
    if (feet.every((p) => p[1] > -1)) for (const i of [0, 1]) foot(c, feet[i], yaw + (i * 2 - 1) * 0.16)
    // Arms.
    for (const i of [0, 1]) {
      const s = i * 2 - 1
      const target = o.hands?.[i] ?? within(hips, [s * 0.24, -0.02, 0.05])
      const a = shoulders[i]
      const reach = sub(target, a)
      const l = hypot(...reach)
      const to = l > 0.57 ? add(a, reach, 0.57 / l) : target
      const elbow = joint(a, to, 0.58, o.elbows?.[i] ?? add(add([0, -1, 0], chest.x, s * 0.26), chest.z, -0.5))
      const cloth = o.dress === 'robe' || seated
      if (cloth) {
        const w = mix(elbow, to, 0.72)
        c.limb([within(chest, [s * 0.05, -0.02, 0]), within(chest, [s * 0.15, -0.045, 0]), mix(a, elbow, 0.45), elbow], [[0.05, 0.05], [0.082, 0.075], [0.078, 0.085], [0.068, 0.078]], chest.z, { n: 8, square: 0.8, fold: (t) => 0.1 * t, shade: tone })
        c.limb([elbow, mix(elbow, w, 0.5), w], [[0.068, 0.078], [0.07, 0.085], [0.066, 0.1]], chest.z, { n: 10, square: 0.8, fold: (t) => 0.06 + 0.12 * t, shade: tone })
      } else {
        c.limb([within(chest, [s * 0.06, -0.035, 0]), within(chest, [s * 0.15, -0.055, 0]), mix(a, elbow, 0.45), elbow], [[0.045, 0.045], [0.068, 0.066], [0.056, 0.062], [0.042, 0.045]], chest.z, { n: 6, shade: tone })
      }
      c.limb([elbow, mix(elbow, to, 0.3), to], [[0.044, 0.046], [0.046, 0.05], [0.027, 0.032]], chest.z, { n: 6, shade: tone })
      hand(c, to, unit(sub(to, elbow)), add([0, -0.6, 0], chest.x, -s))
    }
    const mantle = o.mantle ?? (o.dress === 'robe' ? 1 : 0)
    if (mantle) {
      // Broad planes fall from one shoulder to the ground and swallow the arm.
      const s = sin(o.at[0] * 3.3 + o.at[2] * 1.7) > 0 ? 1 : -1
      const back = heading(turn + PI)
      const hem = add(add(add(mix(feet[0], feet[1], 0.5), [0, 0.02, 0]), back, 0.09), hips.x, s * 0.06 * mantle)
      const top = within(chest, [s * 0.03, -0.015, -0.05])
      const line = [0, 0.12, 0.36, 0.68, 1].map((t) => add(mix(top, hem, t), back, 0.05 * sin(PI * t)))
      c.limb(line, [[0.12, 0.08], [0.225, 0.13], [0.262, 0.15], [0.27 + 0.05 * mantle, 0.17], [0.2 + 0.13 * mantle, 0.2]], chest.x, { n: 16, square: 0.6, fold: (t) => 0.02 + 0.055 * t, twist: 0.3 * s, shade: tone })
      const edge = [within(chest, [-s * 0.13, 0.0, 0.07]), within(chest, [s * 0.06, -0.2, 0.17]), add(within(hips, [s * 0.17, 0.02, 0]), chest.z, 0.17), add(add(hem, hips.x, s * 0.16), chest.z, 0.26)]
      c.limb(edge, [[0.05, 0.03], [0.1, 0.035], [0.12, 0.045], [0.15, 0.06]], chest.x, { n: 10, square: 0.8, fold: () => 0.18, shade: tone })
    }
    if (o.swags) {
      const z = chest.z
      c.swags(within(chest, [-0.2, -0.03, 0.02]), within(chest, [0.2, -0.03, 0.02]), [0.05, 0.5], [0.11, 0.19], z, o.swags, -0.1)
    }
    if (o.head === 'hood' || o.head === 'veil')
      c.limb([add(chin, crown, 0.04), add(neck, up, 0.02), within(chest, [0, -0.09, -0.01])], [[0.105, 0.1], [0.13, 0.115], [0.225, 0.14]], chest.x, { n: 16, square: 0.85, fold: (t) => 0.05 + 0.07 * t, shade: tone })
  })
}
