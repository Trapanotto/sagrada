import type { Manual } from './instrument/spec.ts'

// Shared by the drawn console and the hands on it. No sound in here, so the
// building can be loaded without the instrument.
/** Middle of the lower manual's front edge. The player faces the pipes, to the north. */
export const desk = { x: -7.5, z: -78.3 }
/** Eyes of a player on the bench. */
export const seat = { x: desk.x, y: 1.34, z: desk.z + 0.74 }
export const black = (k: number) => [1, 3, 6, 8, 10].includes(k % 12)
export interface Lever {
  manual: Manual
  midi: number
  sharp: boolean
  x: number
  y: number
  z: number
  /** Half width and length towards the pipes. */
  half: number
  length: number
}
/** Two manuals of five octaves and a pedal of two and a half. */
export const levers: Lever[] = []
for (const [manual, y, z, last, pitch] of [
  ['Great', 0.79, 0, 96, 0.0235],
  ['Swell', 0.868, -0.125, 96, 0.0235],
  ['Pedal', 0.14, -0.02, 67, 0.0555],
] as const) {
  const white = manual === 'Pedal' ? 19 : 36
  let i = 0
  for (let midi = 36; midi <= last; midi++) {
    const sharp = black(midi)
    const foot = manual === 'Pedal'
    levers.push({
      manual,
      midi,
      sharp,
      x: desk.x + (i + (sharp ? 0 : 0.5) - white / 2) * pitch,
      y: y + (sharp ? (foot ? 0.035 : 0.011) : 0),
      z: desk.z + z + (foot ? 0.42 : 0) - (sharp ? (foot ? 0.3 : 0.05) : 0),
      half: foot ? 0.016 : sharp ? 0.0068 : 0.0112,
      length: foot ? (sharp ? 0.22 : 0.62) : sharp ? 0.096 : 0.146,
    })
    if (!sharp) i++
  }
}
export interface Knob {
  /** Number of the stop in the instrument, or the name of a coupler. */
  id: number | string
  name: string
  pitch: string
  x: number
  y: number
  z: number
}
type Label = [id: number | string, name: string, pitch: string]
const swell: Label[] = [
  [97, 'Bordun', '16′'], [98, 'Prinzipal', '8′'], [100, 'Salicional', '8′'], [101, 'Vox coelestis', '8′'],
  [102, 'Rohrflöte', '8′'], [104, 'Oktave', '4′'], [106, 'Flöte', '4′'], [108, 'Oktavin', '2′'],
  [110, 'Mixtur', 'V'], [113, 'Oboe', '8′'],
]
const great: Label[] = [
  [68, 'Bordun', '16′'], [72, 'Prinzipal', '8′'], [75, 'Hohlflöte', '8′'], [77, 'Gedackt', '8′'],
  [80, 'Oktave', '4′'], [82, 'Flöte', '4′'], [83, 'Quinte', '2⅔′'], [85, 'Superoktave', '2′'],
  [88, 'Mixtur', 'IV'], [94, 'Trompete', '8′'],
]
const pedal: Label[] = [
  [9, 'Prinzipal', '16′'], [11, 'Subbass', '16′'], [16, 'Oktave', '8′'], [18, 'Flöte', '8′'],
  [20, 'Choralbass', '4′'], [26, 'Posaune', '16′'],
]
const couplers: Label[] = [['Swell-Great', 'II an I', ''], ['Great-Pedal', 'I an Pedal', ''], ['Swell-Pedal', 'II an Pedal', '']]
export const sections: [string, Label[]][] = [
  ['Hauptwerk · I', great],
  ['Schwellwerk · II', swell],
  ['Pedal', pedal],
  ['Koppeln', couplers],
]
export const knobs: Knob[] = [
  ...[...pedal, ...swell].map((k, i) => ({ k, i, side: -1 })),
  ...[...great, ...couplers].map((k, i) => ({ k, i, side: 1 })),
].map(({ k: [id, name, pitch], i, side }) => ({
  id,
  name,
  pitch,
  x: desk.x + side * (0.53 + 0.07 * (i % 4)),
  y: 1.12 - 0.075 * Math.floor(i / 4),
  z: desk.z - 0.13 + 0.035 * (i % 4),
}))
/** How far a drawn stop stands out. */
export const drawn = 0.042
export const leverId = (manual: string, midi: number) => manual + midi
