/** Four tiers share one world and one look. They differ in what is added on top. */
export interface Tier {
  name: 'light' | 'medium' | 'high' | 'ultra'
  pixels: number // most pixels drawn per frame
  density: number // highest device pixel ratio
  error: number // tolerated geometric error in pixels
  triangles: number
  finest: number // finest detail level that is loaded
  memory: number
  shadow: number
  near: boolean // second shadow map around the visitor
  taps: number
  relief: boolean
  gloss: boolean
  clouds: number
  effects: boolean // HDR, bloom, ambient occlusion, light shafts and mirror
  beams: number
  samples: number
  sheets: 's' | 'l'
}
export const tiers: Tier[] = [
  { name: 'light', pixels: 0.62e6, density: 1.25, error: 3.6, triangles: 420e3, finest: 2, memory: 70e6, shadow: 1024, near: false, taps: 1, relief: false, gloss: false, clouds: 0, effects: false, beams: 0, samples: 0, sheets: 's' },
  { name: 'medium', pixels: 1.5e6, density: 2, error: 2.6, triangles: 900e3, finest: 1, memory: 150e6, shadow: 2048, near: true, taps: 4, relief: true, gloss: true, clouds: 3, effects: false, beams: 0, samples: 4, sheets: 's' },
  { name: 'high', pixels: 3.2e6, density: 2, error: 1.7, triangles: 2.2e6, finest: 0, memory: 380e6, shadow: 2048, near: true, taps: 4, relief: true, gloss: true, clouds: 4, effects: true, beams: 20, samples: 4, sheets: 'l' },
  { name: 'ultra', pixels: 8.3e6, density: 2, error: 1.1, triangles: 4.5e6, finest: 0, memory: 800e6, shadow: 4096, near: true, taps: 8, relief: true, gloss: true, clouds: 5, effects: true, beams: 44, samples: 4, sheets: 'l' },
]

/** First guess from what the browser reveals. Frame times correct it later. */
export function guess(gl: WebGL2RenderingContext) {
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean; effectiveType?: string } }
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  const gpu = String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER))
  const memory = nav.deviceMemory ?? 8, cores = navigator.hardwareConcurrency || 4
  const touch = matchMedia('(pointer: coarse)').matches
  if (/swiftshader|llvmpipe|software|basic render/i.test(gpu)) return 0
  if (memory <= 2 || cores <= 2 || nav.connection?.saveData) return 0
  if (touch) {
    if (/Adreno.*\b[2-5]\d\d\b|Mali-(4|T|G3|G5[12])|PowerVR.*(Rogue|SGX|GE8)/i.test(gpu)) return 0
    return 1
  }
  if (/RTX|Radeon (RX|Pro)|Apple M\d+ (Pro|Max|Ultra)|GTX 1[06]|Arc\b/i.test(gpu)) return 3
  if (/Apple/i.test(gpu)) return 2
  if (/Intel|UHD|HD Graphics|Iris|Vega \d\b/i.test(gpu)) return 1
  return memory >= 8 && cores >= 8 ? 2 : 1
}

/**
 * Holds the frame rate. First the resolution gives way, then a whole tier.
 * Climbs back carefully, and never to a tier that has failed twice.
 */
export class Governor {
  tier: number
  fixed: boolean
  ceiling: number
  scale = 1
  pace = 0 // shortest frame the screen offers, measured before anything is drawn
  onFail: (tier: number) => void = () => {}
  private change: (tier: number) => void
  private times: number[] = []
  private span = 0
  private fails = [0, 0, 0, 0]
  private calm = 0
  private strain = 0
  private best = 1
  private failed = 9 // resolution that was too much
  private patience = 3 // calm windows before trying it again
  private before = 0 // frame time before the last reduction
  private futile = 0

  constructor(tier: number, fixed: boolean, change: (tier: number) => void, ceiling = 3) {
    this.tier = tier
    this.fixed = fixed
    this.change = change
    this.ceiling = ceiling
  }

  frame(dt: number, busy: boolean) {
    if (dt > 1.5 || dt <= 0) return
    this.times.push(dt)
    this.span += dt
    // Forty frames, or on a crawling device whatever two seconds bring.
    if (this.times.length < 40 && (this.span < 2 || this.times.length < 4)) return
    this.span = 0
    const sorted = this.times.splice(0).sort((a, b) => a - b)
    const middle = sorted[sorted.length >> 1], slow = sorted[Math.floor(sorted.length * 0.85)]
    this.best = Math.min(this.best, middle)
    // 120 Hz screens may settle at 60. Screens held at 30 by a battery saver are not overloaded.
    const refresh = Math.max(1 / 61, Math.min(Math.max(1 / 58, Math.min(this.pace, 1 / 29)), this.best))
    const load = (middle * 0.6 + slow * 0.4) / refresh
    if (load > 1.18) {
      this.calm = 0
      // Uploads and shader builds disturb single windows. Wait for a second one.
      // Giving up a whole tier has to wait longer: loading ends, a tier rarely comes back.
      const least = this.tier === 0 ? (load > 2 ? 0.34 : 0.5) : 0.62
      if (busy && load < 1.9 && this.strain++ < (this.scale > least ? 1 : 5)) return
      this.strain = 0
      // An even 30 that ignores every reduction is a limit of the browser, not of the device.
      this.futile = Math.abs(middle * 30 - 1) < 0.03 && slow < middle * 1.05 && Math.abs(middle / this.before - 1) < 0.02 ? this.futile + 1 : 0
      this.before = middle
      if (this.futile > 2) { this.pace = middle; this.futile = 0; this.scale = 1; return }
      if (this.scale > least) {
        this.failed = this.scale
        this.patience = Math.min(48, this.patience * 2)
        this.scale = Math.max(least, this.scale * Math.max(load > 3 ? 0.5 : 0.78, Math.sqrt(1.04 / load)))
      } else if (!this.fixed && this.tier > 0) {
        if (++this.fails[this.tier] > 1) { this.ceiling = this.tier - 1; this.onFail(this.tier) }
        this.forget()
        this.scale = 0.85
        this.change(--this.tier)
      }
    } else if (load < 1.07) {
      this.strain = 0
      const wait = this.scale < 1 ? (this.scale * 1.09 >= this.failed ? this.patience : 3) : this.fails[this.tier + 1] ? 40 : 12
      if (++this.calm < wait) return
      this.calm = 0
      if (this.scale < 1) {
        // What was too much before has just held for a while. Times have changed.
        if (this.scale >= this.failed) this.forget()
        this.scale = Math.min(1, this.scale * 1.09)
      }
      else if (!this.fixed && !busy && this.tier < this.ceiling && middle < refresh * 1.03) {
        this.forget()
        this.change(++this.tier)
      }
    }
  }
  private forget() { this.failed = 9; this.patience = 3; this.before = 0; this.futile = 0 }
  reset() { this.times.length = this.span = 0; this.calm = 0; this.strain = 0; this.forget() }
}
