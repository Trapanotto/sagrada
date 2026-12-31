import { cardName, modest, strength } from './card'

/**
 * Four settings of the same building and light, from phone to large graphics card.
 * `?qualitaet=leicht`, `mittel`, `hoch` or `ultra` overrides the choice.
 */
export const tiers = ['leicht', 'mittel', 'hoch', 'ultra'] as const
export type Tier = (typeof tiers)[number]
/** What the device tells about itself. Speed 1 is an RTX 3080, NaN is unknown. */
export type Device = { name: string; speed: number; memory: number; touch: boolean }
/** The best setting that should hold sixty pictures a second. */
export function advise({ name, speed, memory, touch }: Device): Tier {
  if (memory < 4) return 'leicht'
  if (Number.isNaN(speed)) return touch || modest(name) ? 'leicht' : 'hoch'
  // A phone gets warm and slows down. It has to show more than it needs at first.
  if (touch) {
    if (speed < 0.06) return 'leicht'
    if (speed < 0.36 || memory <= 4) return 'mittel'
    return speed < 0.95 ? 'hoch' : 'ultra'
  }
  if (speed < 0.045) return 'leicht'
  // Units built into the processor share its memory, which this test does not see.
  if (speed < 0.12 || modest(name)) return 'mittel'
  return speed < 0.75 ? 'hoch' : 'ultra'
}

const wish = new URLSearchParams(typeof location === 'undefined' ? '' : location.search).get('qualitaet')
const memory = typeof navigator === 'undefined' ? 8 : ((navigator as { deviceMemory?: number }).deviceMemory ?? 8)
/** Fingers are the main way to point. A laptop with a touch screen keeps the mouse. */
export const touch = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches

type Memory = { card?: string; speed?: number; measuredAt?: number; tooMuch?: Tier; when?: number }
function recall(): Memory {
  try {
    return JSON.parse(localStorage.getItem('leistung') ?? '{}') ?? {}
  } catch {
    return {}
  }
}
function keep(value: Memory) {
  try {
    localStorage.setItem('leistung', JSON.stringify(value))
  } catch {}
}
const known = (value: unknown): Tier | undefined => tiers.find((t) => t === value)
/** What the visitor has chosen for this browser, if anything. */
function chosen() {
  try {
    return known(localStorage.getItem('stufe'))
  } catch {
    return
  }
}
const hour = 3600e3
const month = 30 * 24 * hour
function measure(): Tier {
  if (typeof document === 'undefined') return 'hoch'
  // Do not block the first paint with a GPU readback when the result
  // cannot change the choice, or CPU and shared memory are both scarce.
  if (memory < 4) return 'leicht'
  const name = cardName()
  if (memory <= 4 && navigator.hardwareConcurrency <= 4 && (touch || modest(name))) return 'leicht'
  const old = recall()
  const same = name && old.card === name ? old : {}
  const now = Date.now()
  const limitTier = known(same.tooMuch)
  const fresh = limitTier && same.when && now >= same.when && now - same.when < month
  // Reloading a visit should not synchronously read back GPU pixels again.
  // Keep the original timestamp so repeated visits cannot extend the hour.
  const age = now - (same.measuredAt ?? 0)
  const saved = same.speed
  let speed = saved !== undefined && Number.isFinite(saved) && saved > 0 ? saved : NaN
  if (!Number.isFinite(speed) || !(age >= 0 && age < hour)) {
    const measured = strength()
    // A busy computer measures too low. Keep the best valid result for this card.
    if (Number.isFinite(measured) && measured > 0) {
      speed = Number.isFinite(speed) ? Math.max(measured, speed) : measured
      keep({ card: name, speed, measuredAt: now, ...(fresh && { tooMuch: limitTier, when: same.when }) })
    }
  }
  const best = advise({ name, speed, memory, touch })
  const limit = fresh ? tiers.indexOf(limitTier) - 1 : Infinity
  return tiers[Math.max(0, Math.min(tiers.indexOf(best), limit))]
}
// The lightweight view is still using the GPU during progressive startup.
const upgrading = typeof document !== 'undefined' && !!document.getElementById('quick-walk')
const modestStart = upgrading && (memory < 4 || (memory <= 4 && navigator.hardwareConcurrency <= 4))
export const selectedTier = known(wish) ?? chosen()
export const tier: Tier = selectedTier ?? (modestStart ? 'leicht' : measure())
/** This setting has turned out to be too much. The next visit begins one lower. */
export function overstrained() {
  if (!selectedTier && tier !== tiers[0]) keep({ ...recall(), tooMuch: tier, when: Date.now() })
}
/** Smaller textures and simpler trees. */
export const light = tier === 'leicht' || tier === 'mittel'

/** Limit both the expensive scene pass and the full-size temporal history.
 * A photograph supplies its own dimensions and bypasses both limits. */
export function renderSize(tier: Tier, touch: boolean, width: number, height: number, dpr: number) {
  const scene = tier === 'leicht' ? (touch ? 1250000 : 1600000)
    : tier === 'mittel' ? (touch ? 1900000 : 2500000) : 8300000
  const display = tier === 'leicht' ? (touch ? 1700000 : 2100000)
    : tier === 'mittel' ? (touch ? 2600000 : 3200000) : 8300000
  const area = Math.max(1, width * height)
  // During the fade the initial picture is retained as a texture. Limit
  // live history on high-DPI phones without changing photo exports.
  const pixels = tier === 'leicht' && memory <= 2
    ? Math.min(display, memory <= 1 ? 480000 : 840000)
    : upgrading && tier === 'leicht' ? Math.min(display, touch ? 1000000 : 1400000) : display
  const ratio = Math.min(dpr, Math.sqrt(pixels / area))
  return { ratio, native: Math.min(1, Math.sqrt(scene / area) / ratio) }
}

/** Carving and simplification overlap during loading. Leave the main thread
 * and browser room on small CPUs and avoid counting all phone cores as fast. */
export function workerPlan(cores: number, light: boolean) {
  if (light) {
    if (upgrading) cores = Math.min(cores, 4)
    const total = Math.max(2, Math.min(6, cores - 1))
    const simplify = Math.max(1, Math.floor(total / 3))
    return { carve: total - simplify, simplify }
  }
  return {
    carve: Math.max(1, Math.min(6, cores - 2)),
    simplify: Math.max(1, Math.min(6, cores > 8 ? Math.ceil(cores / 2) : 4, cores - 1)),
  }
}

const high = {
  /** Leave out what a phone or a weak laptop can do without. */
  thrifty: false,
  shadow: 4096,
  anisotropy: 8,
  /** Relative size at which shapes change to a coarser version. */
  detail: 1,
  mirror: 0.54,
  mirrorDetail: 0.6,
  dust: 57000,
  /** Where the trees along the streets turn into pictures of trees, in metres. */
  trees: 90,
  /** How far blades of grass stand around the visitor, in metres. */
  turf: 12,
  /** How far the eye may move, in metres and radians, before objects are chosen anew. */
  stride: 0.32,
  turn: 0.05,
  /** Leaves, water and lifts record their own movement for a sharper picture. */
  moves: true,
  motionBlur: true,
  /** What gives way when the graphics card cannot keep up, see pace.ts. */
  steps: [
    { share: 1, soft: 1, detail: 1, contact: 90 },
    { share: 1, soft: 0.8, detail: 0.72, contact: 45 },
    { share: 1, soft: 0.65, detail: 0.5, contact: 25 },
    { share: 0.92, soft: 0.6, detail: 0.45, contact: 20 },
    { share: 0.85, soft: 0.6, detail: 0.4, contact: 15 },
    { share: 0.7, soft: 0.5, detail: 0.4, contact: 15 },
  ],
  /** Average frame time in milliseconds that calls for the next step. */
  slow: 17.6,
  roomy: 13,
  /** Settings of the shaders. */
  defines: { LAMPS: 24, SLICES: 2, STEPS: 4, CONTACT: 10, MARCH: 26, DETAIL: 2 },
}
const low: typeof high = {
  thrifty: true,
  shadow: 2048,
  anisotropy: 4,
  detail: 0.2,
  mirror: 0.34,
  mirrorDetail: 0.25,
  dust: 16000,
  trees: 60,
  turf: 0,
  stride: 0.8,
  turn: 0.12,
  moves: true,
  motionBlur: false,
  steps: [
    { share: 1, soft: 1, detail: 1, contact: 60 },
    { share: 1, soft: 0.8, detail: 0.85, contact: 25 },
    { share: 1, soft: 0.65, detail: 0.72, contact: 0 },
    { share: 0.92, soft: 0.6, detail: 0.68, contact: 0 },
    { share: 0.85, soft: 0.6, detail: 0.65, contact: 0 },
    { share: 0.7, soft: 0.6, detail: 0.65, contact: 0 },
  ],
  slow: 21,
  roomy: 15,
  defines: { LAMPS: 8, SLICES: 1, STEPS: 3, CONTACT: 6, MARCH: 14, DETAIL: 0 },
}
/** A laptop with a small graphics card, or a fast phone. */
const middle: typeof high = {
  ...low,
  shadow: 3072,
  anisotropy: 8,
  detail: 0.4,
  mirror: 0.42,
  mirrorDetail: 0.4,
  dust: 30000,
  trees: 72,
  turf: 6,
  slow: 19,
  roomy: 14,
  defines: { LAMPS: 14, SLICES: 1, STEPS: 4, CONTACT: 8, MARCH: 18, DETAIL: 1 },
}
const ultra: typeof high = {
  ...high,
  anisotropy: 16,
  detail: 1.4,
  mirror: 0.82,
  mirrorDetail: 1,
  trees: 118,
  turf: 16,
  defines: { LAMPS: 32, SLICES: 3, STEPS: 6, CONTACT: 14, MARCH: 38, DETAIL: 3 },
}
const profiles = { leicht: low, mittel: middle, hoch: high, ultra }
export const quality = profiles[tier]

/** Keep the main light, stained glass and portal sharp. The city, skyline,
 * roof probe and shared street/sculpture atlas have their own pixel budget. */
export function shadowPlan(tier: Tier, textureLimit: number) {
  const main = Math.min(textureLimit, profiles[tier].shadow)
  const secondary = Math.min(main, tier === 'leicht' ? 1024 : tier === 'mittel' ? 1536 : main)
  return {
    sun: main, room: main, entrance: Math.min(main, 3072),
    city: Math.min(secondary, 3072), skyline: secondary,
    roof: Math.min(secondary, 2304), niche: Math.min(secondary, 2048),
  }
}
