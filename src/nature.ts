/**
 * Voices of the square, written as formulas over time in seconds. Each returns
 * a sample between -1 and 1. `r` holds random numbers that vary the call.
 */
const { sin, exp, min, max, PI } = Math

export type Notes = { at: number; length: number; from: number; to: number; loud: number }[]

/** A pair of short, downward calls with a softer answer. */
export function chirps(random: () => number): Notes {
  const f = 2850 + random() * 680
  const notes: Notes = []
  for (let i = 0, at = 0.017; i < 2 + Math.floor(f / 1500); i++) {
    const pitch = f * (0.92 + random() * 0.17)
    notes.push({ at, length: 0.076, from: pitch * 1.27, to: pitch * 0.92, loud: 0.87 })
    notes.push({ at: at + 0.087, length: 0.042, from: pitch, to: pitch * 1.19, loud: 0.46 })
    at += 0.23 + random() * 0.21
  }
  return notes
}

/** A fluted rising phrase and a descending trill with uneven spacing. */
export function song(random: () => number): Notes {
  const base = 1450 + 530 * random()
  const notes: Notes = []
  let at = 0.03
  for (const ratio of [1, 1.26, 1.13, 1.44]) {
    const length = 0.112 + random() * 0.113
    const from = base * ratio
    notes.push({ at, length, from, to: from * (0.94 + 0.21 * random()), loud: 0.92 })
    at += length + random() * 0.053
  }
  at += 0.1
  for (let i = 0; i < 7; i++) {
    const f = base * (2.1 - 0.076 * i)
    notes.push({ at, length: 0.039, from: f, to: f * 0.86, loud: 0.51 - i * 0.04 })
    at += 0.051 + random() * 0.012
  }
  return notes
}

export const lengthOf = (notes: Notes) => max(...notes.map(n => n.at + n.length)) + 0.05
export const sing = (notes: Notes) => (t: number) => {
  for (const { at, length, from, to, loud } of notes) {
    const x = t - at
    if (x < 0 || x >= length) continue
    const u = x / length
    const phase = 2 * PI * (x * (from + 0.5 * (to - from) * u) + 0.41 * sin(PI * u) + 0.11 * sin(83 * x))
    return loud * sin(PI * u) * (0.61 * sin(phase) + 0.048 * sin(phase * 2))
  }
  return 0
}

export function cricket(t: number, pitch: number, beat: number) {
  const x = t % beat
  if (x > 0.13) return 0
  const u = x / 0.026
  const pulse = sin(PI * (u % 1)) ** 2 * sin(PI * x / 0.13)
  return sin(2 * PI * pitch * x + 0.65 * sin(78 * x)) * pulse * (0.37 + 0.12 * sin(t * 3.7))
}

/** Loudness of the voices through the day. */
export function voices(hour: number) {
  const bump = (at: number, wide: number) => exp(-(((hour - at) / wide) ** 2))
  return {
    song: min(1, bump(7, 1.6) + 0.9 * bump(18.4, 1.1)),
    chirps: hour < 5.8 || hour > 18.6 ? 0 : 0.35 + 0.65 * bump(9.5, 4),
    crickets: min(1, max(0, (hour - 18.7) / 1.3, (6 - hour) / 1.4)),
  }
}
