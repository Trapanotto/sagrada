// Mono sources are spatialised by Web Audio. Keep their bandwidth and cost
// independent of the output device, including 96 kHz studio interfaces.
export const rate = 24000
const tau = 2 * Math.PI
type Random = () => number
type Wave = (t: number) => number

export function render(seconds: number, wave: Wave, loop = false) {
  const frames = Math.round(rate * seconds)
  const data = new Float32Array(frames)
  for (let i = 0; i < frames; i++) data[i] = wave(i / rate)
  if (loop) {
    // Continue each stateful generator past the splice. At frame zero the
    // listener hears the next sample after the last frame of the loop.
    const overlap = Math.min(frames, rate / 3)
    for (let i = 0; i < overlap; i++) {
      const p = Math.PI * 0.5 * i / overlap
      data[i] = data[i] * Math.sin(p) + wave((i + frames) / rate) * Math.cos(p)
    }
  }
  return data
}

function pole(hz: number) {
  const a = 1 - Math.exp(-tau * hz / rate)
  let memory = 0
  return (x: number) => (memory += a * (x - memory))
}

export function foot(random: Random, floor: 'marble' | 'paving' | 'crypt') {
  const smooth = floor === 'marble'
  const hz = (smooth ? 163 : floor === 'crypt' ? 101 : 124) * (0.91 + random() * 0.18)
  const roll = 0.074 + 0.048 * random()
  const leather = pole(380), scrape = pole(smooth ? 2600 : 4100)
  const grit = smooth ? 0.025 : floor === 'crypt' ? 0.08 : 0.16
  return render(0.46, t => {
    const n = 2 * random() - 1
    const low = leather(n), edge = scrape(n) - low
    const u = Math.max(0, t - roll)
    const heel = Math.sin(tau * hz * t + 1.9 * (1 - Math.exp(-95 * t)))
    const impact = (heel * 0.32 + low * 0.74 + edge * 0.16) * Math.exp(-t * 46)
    const sole = (0.13 * Math.sin(tau * hz * 0.69 * u) + 0.46 * low + 0.13 * edge) *
      (1 - Math.exp(-u * 370)) * Math.exp(-u * 26)
    const scuff = grit * edge * Math.exp(-((t - roll * 1.34) ** 2) * 240)
    return Math.min(1, t * 480) * (impact + sole + scuff)
  })
}

// Each drop gets its own rising bubble resonance and a short noise transient.
function drops(data: Float32Array, random: Random, count: number, depth: number) {
  for (let i = 0; i < count; i++) {
    const start = Math.floor(random() * (data.length - 0.12 * rate))
    const f = depth * (0.65 + 1.55 * random())
    const vol = 0.024 + 0.115 * random() ** 3
    for (let j = 0; j < 0.115 * rate; j++) {
      const t = j / rate
      data[start + j] += vol * Math.min(1, t * 1100) * Math.exp(-77 * t) *
        (Math.sin(tau * f * t * (1 + 3 * t)) + (random() - 0.5) * Math.exp(-270 * t))
    }
  }
  return data
}

export function splash(random: Random) {
  const wash = pole(3400), body = pole(620)
  return drops(render(0.34, t => {
    const n = 2 * random() - 1
    return (wash(n) - body(n)) * 0.43 * Math.min(1, t * 160) *
      (Math.exp(-31 * t) + 0.47 * Math.exp(-((t - 0.084) ** 2) * 980))
  }), random, 9, 1320)
}

export type Bed = 'leaves' | 'avenue' | 'rain' | 'pond' | 'nave'
export function ambience(random: Random, kind: Bed, seconds: number) {
  const rumble = pole(42), breeze = pole(205), rustle = pole(1920), gust = pole(0.58)
  const data = render(seconds, t => {
    const n = random() * 2 - 1
    const low = rumble(n), air = breeze(n) - low, high = rustle(n) - low - air
    const swell = Math.max(0, Math.min(1, 0.5 + 54 * gust(random() * 2 - 1)))
    switch (kind) {
      case 'avenue': {
        const pass = Math.exp(-0.31 * (t - seconds * 0.46) ** 2)
        return low * 0.26 + air * 0.069 + pass * (air * 0.19 + high * 0.043)
      }
      case 'leaves': return (air * 0.106 + high * 0.059) * (0.25 + swell ** 2)
      case 'nave': return low * 0.23 + air * 0.038 + 0.005 * Math.sin(tau * 87 * t) * swell
      case 'rain': return (0.067 * high + 0.028 * n) * (0.6 + swell)
      case 'pond': {
        const ripple = Math.sin(tau * 0.59 * t + 0.72 * Math.sin(2.4 * t))
        return (high * 0.125 + air * 0.27) * (0.08 + ripple ** 4) * (0.46 + swell)
      }
    }
  }, true)
  if (kind === 'pond') return drops(data, random, 67, 580)
  if (kind === 'rain') return drops(data, random, 334, 1960)
  return data
}

// Split casting modes produce a slow natural beat. Rotate a damped complex
// phasor instead of evaluating a sine and exponential for every partial/frame.
export function bronze(deep: boolean, random: Random) {
  const length = deep ? 11 : 8
  const base = deep ? 130.81 : 261.63
  const data = render(length, () => 0)
  const modes = [
    [0.498, 0.22, 0.63], [0.501, 0.097, 0.79], [1, 0.21, 0.86], [1.003, 0.092, 0.94],
    [1.184, 0.154, 1.08], [1.512, 0.07, 1.39], [2.007, 0.114, 1.65], [2.683, 0.068, 2.13],
    [3.22, 0.063, 2.9], [4.34, 0.052, 4.1], [5.79, 0.036, 5.3], [7.18, 0.024, 6.2],
  ]
  for (const [ratio, level, loss] of modes) {
    const step = tau * ratio * base / rate
    const damping = Math.exp(-loss * (deep ? 0.77 : 1) / rate)
    const a = damping * Math.cos(step), b = damping * Math.sin(step)
    let x = level, y = 0
    for (let i = 0; i < data.length; i++) {
      data[i] += y
      const next = a * x - b * y
      y = b * x + a * y
      x = next
    }
  }
  const hammer = pole(deep ? 930 : 1820)
  for (let i = 0; i < data.length; i++) {
    const t = i / rate
    if (t < 0.09) data[i] += hammer(random() - 0.5) * Math.exp(-t * 94)
    data[i] *= Math.min(1, t * (deep ? 108 : 172), (length - t) * 2)
  }
  return data
}
