// Hardware hints affect scheduling only. Every camera converges to the same scene.
export type Capacity = { cores: number; memory: number; touch: boolean; network?: string; downlink?: number }
export function visitPlan({ cores, memory, touch, network, downlink }: Capacity) {
  const small = memory <= 4 || cores <= 4 || (touch && cores <= 6)
  const limited = (network && ['slow-2g', '2g', '3g'].includes(network)) || (downlink ?? Infinity) < 2
  return {
    small,
    limited: !!limited,
    power: small ? 'low-power' as const : 'high-performance' as const,
    pixels: cores <= 2 || memory <= 1 ? 320000 : small ? 550000 : touch || cores <= 8 ? 920000 : 2073600,
    delay: limited ? 550 : small ? 240 : touch ? 120 : 0,
  }
}

export function resolutionGovernor() {
  let scale = 1,
    frames = 0,
    duration = 0,
    slow = 0
  return {
    get strained() {
      return slow >= 2
    },
    sample(ms: number) {
      duration += Math.min(ms, 150)
      frames++
      if (duration >= 500) {
        const average = duration / frames
        if (average > 36) {
          scale = Math.max(0.5, scale * Math.max(0.79, Math.sqrt(30 / average)))
          slow++
        } else if (average < 22) {
          scale = Math.min(1, scale * Math.min(1.09, Math.sqrt(23 / average)))
          slow = 0
        }
        frames = duration = 0
      }
      return scale
    },
  }
}

// Ease the visibility boundary every frame without resizing the drawing
// buffer at that frequency. Structural geometry is independent of reach.
export function detailRange() {
  let current = 1
  return (scale: number, ms: number, immediate: boolean) => {
    const gap = scale - current
    current = immediate || Math.abs(gap) < 0.002 ? scale : current + gap * (1 - Math.exp(-Math.min(80, ms) / 105))
    return { reach: 22 + 360 * (2 * current - 1) ** 2, moving: current !== scale }
  }
}
