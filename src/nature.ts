/**
 * Voices of the square, written as formulas over time in seconds. Each returns
 * a sample between -1 and 1. `r` holds random numbers that vary the call.
 */
const { sin, exp, min, max, PI } = Math

/** One note that slides from f to g with a soft beginning and end. */
function slide(t: number, length: number, f: number, g: number, reed = 0.12) {
  if (t < 0 || t > length) return 0
  const u = t / length
  const phase = 2 * PI * (f * t + ((g - f) * t * u) / 2)
  return (sin(phase) + reed * sin(2 * phase)) * sin(PI * u) ** 0.7
}

export type Notes = { at: number; length: number; from: number; to: number; loud: number }[]

/** Sparrow: a few short chirps, each a quick arch from high to higher and down. */
export function chirps(random: () => number): Notes {
  const notes: Notes = []
  let at = 0.02
  const base = 3300 + 700 * random()
  for (let i = 0, n = 2 + Math.floor(random() * 4); i < n; i++) {
    const f = base * (0.94 + 0.12 * random())
    notes.push({ at, length: 0.035, from: f, to: f * 1.34, loud: 0.7 })
    notes.push({ at: at + 0.032, length: 0.055, from: f * 1.32, to: f * 0.82, loud: 1 })
    at += 0.19 + 0.22 * random()
  }
  return notes
}

/** Blackbird: slow, flute-like notes and a hurried, scratchy ending. */
export function song(random: () => number): Notes {
  const notes: Notes = []
  let at = 0.03
  for (let i = 0, n = 4 + Math.floor(random() * 3); i < n; i++) {
    const f = 1750 + 950 * random(),
      length = 0.14 + 0.2 * random()
    notes.push({ at, length, from: f, to: f * (0.82 + 0.4 * random()), loud: 0.8 + 0.2 * random() })
    at += length * 0.93 + (random() < 0.3 ? 0.07 : 0)
  }
  for (let i = 0; i < 6; i++) {
    const f = 3400 + 2300 * random()
    notes.push({ at, length: 0.045, from: f, to: f * (0.7 + 0.6 * random()), loud: 0.26 })
    at += 0.05
  }
  return notes
}

export const lengthOf = (notes: Notes) => max(...notes.map((n) => n.at + n.length)) + 0.05
export const sing = (notes: Notes) => (t: number) =>
  notes.reduce((sum, n) => sum + n.loud * slide(t - n.at, n.length, n.from, n.to), 0) * 0.6

/** Tree cricket: three pulses of a pure high tone, again and again. The loop closes without a seam. */
export function cricket(t: number, pitch: number, beat: number) {
  const u = (t % beat) / 0.021
  const pulse = u < 3 ? sin(PI * (u % 1)) ** 2 : 0
  return sin(2 * PI * pitch * t) * pulse * 0.5
}

/** Loudness of the voices through the day. */
export function voices(hour: number) {
  const bump = (at: number, wide: number) => exp(-(((hour - at) / wide) ** 2))
  return {
    song: min(1, bump(7, 1.6) + 0.9 * bump(18.4, 1.1)),
    chirps: hour > 18.6 ? 0 : 0.35 + 0.65 * bump(9.5, 4),
    crickets: min(1, max(0, (hour - 18.7) / 1.3)),
  }
}
