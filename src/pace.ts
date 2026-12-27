/**
 * What a device does when it cannot keep up. Reflections, distant detail and
 * small shadows give way first, the size of the picture last and only a little.
 */
export type Step = {
  /** Size of the scene picture as a share of the finished one. */
  share: number
  /** Size of reflections and of the haze in the beams. */
  soft: number
  /** Relative size at which shapes change to a coarser version. */
  detail: number
  /** How far the fine contact shadows reach, in metres. */
  contact: number
}
type Limits = {
  steps: Step[]
  /** Average frame time in milliseconds that calls for the next step, and the one that allows a return. */
  slow: number
  roomy: number
}
/** Slower than this, thirty even pictures a second are out of reach as well. */
const crawl = 37
/** Seconds of even thirty pictures before the device may try for more again. */
const patience = 40

/** Measure a second of rendered frames, independent of the display refresh rate.
 * A single long delay can be a hidden tab or a jump. Five in the same sample
 * indicate sustained overload and call for a faster response.
 */
export function frameTimer() {
  let seconds = 0, count = 0, pauses = 0
  function reset() {
    seconds = count = pauses = 0
  }
  return {
    reset,
    add(dt: number) {
      if (dt > 0.069) {
        if (++pauses < 5) return
        const span = seconds + pauses * 0.07
        reset()
        return { ms: 100, seconds: span }
      }
      seconds += dt
      count++
      // Allow for accumulated rounding of fractional frame intervals.
      if (seconds < 1 - 1e-9) return
      const sample = { ms: (1000 * seconds) / count, seconds }
      reset()
      return sample
    },
  }
}

/**
 * `sharp` keeps the full picture down to thirty pictures a second. Otherwise the
 * picture shrinks as far as the steps allow in order to stay at sixty.
 */
export function pacemaker({ steps, slow, roomy }: Limits, sharp: boolean) {
  // The last step that still draws every pixel.
  const whole = steps.findLastIndex((s) => s.share === 1)
  // For a sharp picture the later steps, far below, are out of bounds.
  const last = () => (sharp ? steps.findLastIndex((s) => s.share >= 0.85) : steps.length - 1)
  let now = 0,
    calm = 0,
    ceiling = 0,
    even = false,
    rested = 0,
    steady = 0,
    wait = patience
  const go = (to: number) => {
    const next = Math.max(0, Math.min(to, last()))
    const changed = next !== now
    now = next
    return changed
  }
  /** Rough saving of a step compared with the one before. */
  const saving = (i: number) => Math.max(1.12, (steps[i - 1].share / steps[i].share) ** 2)
  return {
    get step() {
      return steps[now]
    },
    /** Draw thirty even pictures a second instead of an uneven number in between. */
    get even() {
      return even
    },
    get sharp() {
      return sharp
    },
    /** Returns true when the step has changed. */
    prefer(value: boolean) {
      if (value === sharp) return false
      sharp = value
      even = false
      calm = ceiling = rested = 0
      wait = patience
      return go(value ? Math.min(now, whole) : now)
    },
    /** Average frame time in milliseconds over about `span` seconds. Returns true when the step has changed. */
    judge(time: number, span = 1) {
      if (even) {
        if (time > crawl) {
          rested = 0
          return go(now + 1)
        }
        if ((rested += span) < wait) return false
        // Perhaps the view is lighter by now. A failed attempt doubles the wait.
        even = false
        rested = 0
        calm = -4
        wait = Math.min(wait * 2, 600)
        return go(Math.min(now, whole))
      }
      if (time > slow) {
        steady = 0
        const end = sharp ? whole : last()
        if (now >= end) {
          if (sharp) {
            even = true
            rested = 0
            if (time > crawl) return go(now + 1)
          }
          return false
        }
        // Far too slow: do not lose several more seconds step by step.
        const next = Math.min(now + (time > 2 * slow ? 2 : 1), end)
        if (calm < 0) ceiling = next
        calm = 0
        return go(next)
      }
      steady += span
      const room = now > ceiling && time * saving(now) < roomy
      calm = room ? calm + 1 : Math.min(0, calm + 1)
      // A display that waits for its own beat never shows how much room there is.
      if (calm > 5 || (now > ceiling && steady > 25)) {
        // Watch the first seconds after a return.
        calm = -8
        steady = 0
        return go(now - 1)
      }
      return false
    },
  }
}
