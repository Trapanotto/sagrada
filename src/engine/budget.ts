// Storage stays fixed while the viewport follows the measured cost of a frame.
// With approximately constant work per pixel, time scales with the square of
// the linear resolution. Limit both the response and the rate of recovery.
export function bufferBudget(slow: number, light: boolean) {
  let request = 1,
    scale = 1,
    soft = 1,
    spare = 0
  // Only trade extra resolution for motion after two slow measurement windows.
  let overload = 0
  const minimum = (sharp: boolean) => (sharp && overload < 2 ? 0.85 : light ? 0.56 : 0.64)
  return {
    get scale() {
      return scale
    },
    get soft() {
      return soft
    },
    get demand() {
      return request
    },
    observe(ms: number, seconds: number, sharp: boolean, even: boolean, ceiling = 1) {
      if (!(ms > 0 && seconds > 0 && Number.isFinite(ms))) return false
      if (!sharp || ms < 29) overload = 0
      else if (ms > 38) overload = Math.min(2, overload + 1)
      else if (overload < 2) overload = 0
      const target = even ? 33.34 : slow
      const previous = request
      if (ms > target * 1.035) {
        request *= Math.max(0.77, Math.sqrt(target / ms))
        spare = 0
      } else if (ms < target * 0.98) {
        spare += seconds
        if (spare >= 1.8) request *= Math.min(1.065, Math.sqrt(target / ms))
      } else spare = 0
      request = Math.min(even ? 1 : ceiling, Math.max(minimum(sharp), request))
      return request !== previous
    },
    advance(dt: number, sharp: boolean, rest: boolean, effects: number, peak: number) {
      request = Math.min(peak, Math.max(minimum(sharp), request))
      const goal = rest ? peak : request
      const auxiliary = rest ? 1 : Math.min(1, Math.max(0.38, effects * request))
      const ease = (a: number, b: number) =>
        Math.abs(a - b) < 0.0008 ? b : a + (b - a) * (1 - Math.exp(-Math.min(80, Math.max(0, dt)) / (b < a ? 95 : 165)))
      scale = ease(scale, goal)
      soft = ease(soft, auxiliary)
      return scale !== goal || soft !== auxiliary
    },
  }
}

export function peakScale(ultra: boolean, w: number, h: number, limit: number) {
  // Supersample only when there is room within the 4K pixel and texture limits.
  return ultra ? Math.max(1, Math.min(1.25, Math.sqrt(8300000 / (w * h)), limit / Math.max(w, h))) : 1
}
