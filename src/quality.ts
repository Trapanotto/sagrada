import { cardName, modest } from './card'

/**
 * Two settings. Phones, tablets and computers with little memory or a graphics
 * unit built into the processor get the light one: the same building and light, with fewer pixels, samples and triangles.
 * `?qualitaet=leicht` or `?qualitaet=hoch` overrides the choice.
 */
const page = typeof location === 'undefined' ? '' : location.search
const wish = new URLSearchParams(page).get('qualitaet')
const memory = typeof navigator === 'undefined' ? 8 : ((navigator as { deviceMemory?: number }).deviceMemory ?? 8)
/** Fingers are the main way to point. A laptop with a touch screen keeps the mouse. */
export const touch = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches
export const light = wish === 'leicht' || (wish !== 'hoch' && (touch || memory < 4 || modest(cardName())))

const high = {
  /** Most pixels of the finished picture. */
  pixels: 8300000,
  shadow: 4096,
  anisotropy: 8,
  /** Relative size at which shapes change to a coarser version. */
  detail: 1,
  mirror: 0.54,
  mirrorDetail: 0.6,
  dust: 57000,
  /** How far blades of grass stand around the visitor, in metres. */
  turf: 12,
  /** How far the eye may move, in metres and radians, before objects are chosen anew. */
  stride: 0.32,
  turn: 0.05,
  /** Leaves, water and lifts record their own movement for a sharper picture. */
  moves: true,
  motionBlur: true,
  /** Sizes of the scene picture to fall back to, as shares of the finished one. */
  shares: [1, 0.84, 0.7, 0.58],
  /** Average frame time in milliseconds that calls for a smaller picture. */
  slow: 17.6,
  roomy: 13,
  /** Settings of the shaders. */
  defines: { LAMPS: 24, SLICES: 2, STEPS: 4, CONTACT: 10, MARCH: 26 },
}
export const quality: typeof high = light
  ? {
      pixels: 1500000,
      shadow: 2048,
      anisotropy: 4,
      detail: 0.2,
      mirror: 0.4,
      mirrorDetail: 0.25,
      dust: 16000,
      turf: 0,
      stride: 0.8,
      turn: 0.12,
      moves: false,
      motionBlur: false,
      shares: [1, 0.85, 0.72, 0.6, 0.5],
      slow: 21,
      roomy: 15,
      defines: { LAMPS: 8, SLICES: 1, STEPS: 3, CONTACT: 6, MARCH: 14 },
    }
  : high
