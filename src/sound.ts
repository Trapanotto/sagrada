import { seed } from './fabric'
import type { Era } from './ground'
import { enclosure } from './footfall'
import { chirps, cricket, lengthOf, sing, song, voices } from './nature'
import { Vector3, type PerspectiveCamera } from 'three'

// Original, synthesized foley. All times are seconds and positions are metres.
function soundscape(ctx: AudioContext) {
  const random = seed(3017),
    sr = ctx.sampleRate
  const bus = (volume: number) => {
    const g = ctx.createGain()
    g.gain.value = volume
    return g
  }
  const master = bus(0),
    stone = bus(0.57),
    outdoors = bus(1),
    wet = bus(0),
    dry = bus(0.83)
  const limiter = ctx.createDynamicsCompressor()
  limiter.threshold.value = -13
  limiter.ratio.value = 4
  master.connect(limiter).connect(ctx.destination)
  const impulse = ctx.createBuffer(2, Math.round(4.8 * sr), sr)
  for (let channel = 0; channel < 2; channel++) {
    const y = impulse.getChannelData(channel)
    let low = 0
    for (let i = 0; i < y.length; i++) {
      const t = i / sr
      low += 0.24 * (2 * random() - 1 - low)
      if (t > 0.087) y[i] = low * Math.exp(-t * 1.58) * 0.27
    }
    // Discrete early arrivals from the side aisles before the diffuse vault tail.
    for (const d of [8.2, 15.3, 22.4, 29.7, 37.4, 51.3, 67.1, 82.4]) {
      y[Math.round((d / 343 + random() * 0.006) * sr)] =
        (random() < 0.5 ? 1 : -1) * 1.4 * Math.exp(-d * 0.029)
    }
  }
  const reverb = ctx.createConvolver()
  reverb.buffer = impulse
  stone.connect(reverb).connect(wet).connect(master)
  stone.connect(dry).connect(master)
  outdoors.connect(master)
  const noise = () => 2 * random() - 1
  function buffer(seconds: number, fn: (t: number) => number) {
    const b = ctx.createBuffer(1, Math.floor(sr * seconds), sr)
    const x = b.getChannelData(0)
    for (let i = 0; i < x.length; i++) x[i] = fn(i / sr)
    return b
  }
  function place(x: number, y: number, z: number, range: number) {
    const p = ctx.createPanner()
    p.panningModel = 'HRTF'
    p.positionX.value = x
    p.positionY.value = y
    p.positionZ.value = z
    p.refDistance = range
    p.rolloffFactor = 0.89
    return p
  }
  function voice(b: AudioBuffer, pan: PannerNode, target: GainNode, vol: number, rate = 1, loop = false) {
    const source = ctx.createBufferSource()
    source.buffer = b
    source.playbackRate.value = rate
    source.loop = loop
    source.connect(bus(vol)).connect(pan).connect(target)
    source.onended = () => {
      source.disconnect()
      pan.disconnect()
    }
    source.start()
  }
  const feet = Array.from({ length: 8 }, (_, i) => {
    const freq = 82 + random() * 31
    const delay = 0.058 + random() * 0.036
    let low = 0,
      mid = 0
    return buffer(0.39, (t) => {
      const n = noise()
      low += 0.058 * (n - low)
      mid += 0.34 * (n - mid)
      const u = Math.max(0, t - delay)
      const heel = Math.sin(6.283 * t * (freq + 44 * Math.exp(-t * 76))) * 0.344 + low * 0.89 + mid * 0.178
      const toe = (mid * 0.229 + low * 0.56) * Math.min(1, u * 183) * Math.exp(-u * 32)
      const grit = (n - mid) * Math.exp(-t * 19) * 0.055 * (i < 4 ? 1 : 0.32)
      return Math.min(1, t * 566) * Math.exp(-t * 39) * heel + toe + Math.min(1, t * 124) * grit
    })
  })
  // A thin film of water: a bright slap as the sole lands, then a few drops.
  const splashes = Array.from({ length: 4 }, () => {
    let low = 0,
      slow = 0,
      drop = 0,
      pitch = 0
    return buffer(0.42, (t) => {
      const n = noise()
      low += 0.42 * (n - low)
      slow += 0.09 * (n - slow)
      if (t > 0.06 && random() < 0.0006) {
        drop = 1
        pitch = 1400 + random() * 1900
      }
      drop *= 0.9975
      const slap = (low - slow) * Math.min(1, t * 210) * (Math.exp(-t * 27) + 0.22 * Math.exp(-t * 9))
      return 0.5 * slap + 0.035 * drop * Math.sin(6.283 * pitch * t) * Math.exp(-t * 6)
    })
  })
  // Two separate beds give the garden and street a bearing as the listener turns.
  for (const [x, z, length, freq] of [
    [61, -73, 11, 1160],
    [57, -46, 14, 721],
    [-68, -51, 17, 822],
  ]) {
    let low = 0,
      air = 0
    const b = buffer(length, (t) => {
      const n = noise()
      low += 0.009 * (n - low)
      air += 0.086 * (n - air)
      const wind =
        0.49 + 0.13 * Math.sin((6.283 * t * 3) / length) + 0.18 * Math.sin((6.283 * t * 7) / length)
      return (low * 0.29 + air * 0.029 * wind) * Math.min(1, t * 6, (length - t) * 6)
    })
    const filter = ctx.createBiquadFilter()
    filter.frequency.value = freq
    const gain = bus(0.77)
    gain.connect(filter).connect(outdoors)
    voice(b, place(x, 6, z, 11), gain, 1, 1, true)
  }
  // Distant cast bell. Inharmonic partials decay independently.
  const bell = buffer(8.6, (t) => {
    let value = 0
    for (const [ratio, amp, fade] of bellModes)
      value += amp * Math.cos(2 * Math.PI * 293.66 * ratio * t) * Math.exp(-fade * t)
    return value * (1 - Math.exp(-213 * t)) * Math.min(1, 8.6 - t)
  })
  // Lower D3 bourdon bell in the completed Glory belfry answering Nativity antiphonally.
  const bourdon = buffer(9.6, (t) => {
    let value = 0
    for (const [ratio, amp, fade] of bellModes)
      value += amp * Math.cos(2 * Math.PI * 146.83 * ratio * t) * Math.exp(-fade * 0.85 * t)
    return value * (1 - Math.exp(-160 * t)) * Math.min(1, 9.6 - t)
  })
  let currentEra: Era = '2026'
  let answer = 0
  function strike() {
    voice(bell, place(25, 67, -51, 28), outdoors, 0.137)
    if (currentEra === 'complete') {
      clearTimeout(answer)
      answer = window.setTimeout(() => voice(bourdon, place(7.5, 62, -2, 30), outdoors, 0.16), 1350)
    }
  }
  const first = setTimeout(strike, 2350),
    repeat = setInterval(strike, 53000)
  // Birds sit in the crowns around the pond and on the western square.
  const perches: [number, number, number][] = [
    [55.6, 7, -68],
    [57, 8, -47],
    [83, 6, -46],
    [70, 9, -88],
    [-61, 7, -51],
    [-70, 8, -78],
    [36, 21, -30],
    [-9, 47, 2],
  ]
  const recorded = (make: typeof song, count: number) =>
    Array.from({ length: count }, () => {
      const notes = make(random)
      return buffer(lengthOf(notes), sing(notes))
    })
  const songs = recorded(song, 7),
    calls = recorded(chirps, 7)
  let hour = 12,
    waiting = 0
  const pick = <T>(list: T[]) => list[Math.floor(random() * list.length)]
  function bird() {
    const now = voices(hour)
    if (random() < now.song * 0.7) voice(pick(songs), place(...pick(perches), 9), outdoors, 0.11, 0.94 + 0.1 * random())
    if (random() < now.chirps * 0.8) voice(pick(calls), place(...pick(perches), 6), outdoors, 0.05, 0.92 + 0.18 * random())
    waiting = window.setTimeout(bird, 1300 + 5200 * random())
  }
  waiting = window.setTimeout(bird, 1500)
  const night = bus(0)
  night.connect(outdoors)
  for (const [x, z, pitch, beat] of [
    [90, -40, 4210, 0.5],
    [64, -82, 4475, 0.4],
    [-66, -58, 4330, 0.625],
  ]) {
    const b = buffer(10, (t) => cricket(t, pitch, beat))
    voice(b, place(x, 0.4, z, 5), night, 0.05, 1, true)
  }
  // Seamless post-rain eaves droplets and damp foliage bed (duration >= 10.5 s).
  const rainBus = bus(0)
  rainBus.connect(outdoors)
  let dampLow = 0,
    dampHigh = 0,
    dropEnv = 0,
    dropPitch = 1600
  const rainBed = buffer(10.5, (t) => {
    const n = noise()
    dampLow += 0.03 * (n - dampLow)
    dampHigh += 0.22 * (n - dampHigh)
    if (random() < 0.00045) {
      dropEnv = 0.7 + 0.3 * random()
      dropPitch = 1250 + random() * 2100
    }
    dropEnv *= 0.9986
    const patter = (dampHigh - dampLow) * 0.24
    const drip = dropEnv * 0.18 * Math.sin(6.2832 * dropPitch * t)
    return (patter + drip) * Math.min(1, t * 4, (10.5 - t) * 4)
  })
  voice(rainBed, place(56, 3.2, -58, 12), rainBus, 1, 1, true)
  voice(rainBed, place(-44, 3.2, -54, 12), rainBus, 0.85, 0.93, true)
  // Small waves between the stones of the pond.
  let slow = 0,
    quick = 0
  const lap = buffer(12, (t) => {
    const n = noise()
    slow += 0.05 * (n - slow)
    quick += 0.3 * (n - quick)
    const wave = Math.max(0, Math.sin(6.2832 * t * 0.75) * Math.sin((6.2832 * t * 5) / 12)) ** 2
    return (quick - slow) * wave * 0.5 * Math.min(1, t * 6, (12 - t) * 6)
  })
  voice(lap, place(70.5, 0.1, -52, 1.6), outdoors, 0.34, 0.8, true)
  let toll = 0
  /** The bell strikes the hour once the time has been still for a moment. */
  function time(next: number, silent: boolean) {
    if (next === hour) return
    hour = next
    night.gain.setTargetAtTime(voices(hour).crickets, ctx.currentTime, 0.8)
    clearTimeout(toll)
    if (silent || hour % 1) return
    let left = hour % 12 || 12
    const ring = () => {
      strike()
      if (--left) toll = window.setTimeout(ring, 1900)
    }
    toll = window.setTimeout(ring, 900)
  }
  const look = new Vector3(),
    up = new Vector3(),
    listener = ctx.listener
  function follow(camera: PerspectiveCamera) {
    const { x, y, z } = camera.position
    const interior = enclosure(x, y, z)
    look.set(0, 0, -1).applyQuaternion(camera.quaternion)
    up.set(0, 1, 0).applyQuaternion(camera.quaternion)
    if (listener.positionX) {
      listener.positionX.value = x
      listener.positionY.value = y
      listener.positionZ.value = z
      listener.forwardX.value = look.x
      listener.forwardY.value = look.y
      listener.forwardZ.value = look.z
      listener.upX.value = up.x
      listener.upY.value = up.y
      listener.upZ.value = up.z
    } else {
      listener.setPosition(x, y, z)
      listener.setOrientation(look.x, look.y, look.z, up.x, up.y, up.z)
    }
    const t = ctx.currentTime
    outdoors.gain.setTargetAtTime(1 - 0.924 * interior, t, 0.124)
    const underground = y < 0 && interior === 1
    const reflection = underground ? (y < -11 ? 2.32 : z < -65 && Math.abs(x) < 20 ? 1.91 : 0.87) : 1.715
    wet.gain.setTargetAtTime(0.095 + reflection * interior, t, 0.107)
    dry.gain.setTargetAtTime(0.896 - 0.197 * interior, t, 0.065)
  }
  return {
    follow,
    time,
    step(camera: PerspectiveCamera, side: number, rain = false) {
      const { x, y, z } = camera.position
      const angle = camera.rotation.y
      const pan = place(
        x + side * 0.161 * Math.cos(angle),
        y - 1.55,
        z - side * 0.161 * Math.sin(angle),
        1.45,
      )
      const inside = enclosure(x, y, z) > 0.49
      const sample = Math.floor(4 * random()) + (inside ? 4 : 0)
      voice(
        feet[sample],
        pan,
        stone,
        0.681 + 0.192 * random(),
        0.921 + 0.126 * random() + (inside ? 0.119 : 0),
      )
      if (rain && !inside && y < 3)
        voice(splashes[Math.floor(4 * random())], place(x, y - 1.55, z, 1.45), stone, 0.42 + 0.2 * random(), 0.85 + 0.3 * random())
    },
    audible(enabled: boolean) {
      master.gain.setTargetAtTime(enabled ? 0.83 : 0, ctx.currentTime, 0.021)
    },
    rain(on: boolean) {
      rainBus.gain.setTargetAtTime(on ? 0.22 : 0, ctx.currentTime, 0.45)
    },
    era(next: Era) {
      currentEra = next
      if (next !== 'complete') clearTimeout(answer)
    },
    dispose() {
      clearTimeout(first)
      clearInterval(repeat)
      clearTimeout(waiting)
      clearTimeout(toll)
      clearTimeout(answer)
      void ctx.close()
    },
  }
}
const bellModes = [
  [0.5, 0.23, 0.61],
  [1, 0.19, 0.7],
  [1.2, 0.148, 0.86],
  [1.499, 0.096, 1.17],
  [2.002, 0.09, 1.26],
  [2.741, 0.078, 1.382],
  [3.03, 0.048, 2.42],
  [4.177, 0.057, 3.13],
]

export function acoustics(button: HTMLButtonElement, camera: PerspectiveCamera, label?: (enabled: boolean) => string) {
  let sound: ReturnType<typeof soundscape> | undefined
  let rain = false
  let era: Era = '2026'
  let context: AudioContext | undefined
  let enabled = false,
    timeout = 0,
    hour = 12
  function update() {
    clearTimeout(timeout)
    const play = enabled && !document.hidden && document.hasFocus()
    if (play) {
      void context?.resume()
      sound?.follow(camera)
    } else if (context) timeout = window.setTimeout(() => void context?.suspend(), 185)
    sound?.audible(play)
    button.setAttribute('aria-pressed', String(enabled))
    button.title = label ? label(enabled) : enabled ? 'Ton ausschalten (T)' : 'Raumklang einschalten (T)'
  }
  button.disabled = !window.AudioContext
  button.onclick = () => {
    if (!sound) {
      context = new AudioContext({ latencyHint: 'interactive' })
      sound = soundscape(context)
      sound.time(hour, true)
      sound.rain(rain)
      sound.era(era)
    }
    enabled = !enabled
    update()
    document.querySelector('canvas')?.focus()
  }
  addEventListener('focus', update)
  addEventListener('blur', update)
  document.addEventListener('visibilitychange', update)
  addEventListener('pagehide', (e) => {
    if (!e.persisted) sound?.dispose()
  })
  return {
    follow() {
      if (enabled) sound?.follow(camera)
    },
    time(next: number) {
      hour = next
      sound?.time(next, !enabled)
    },
    step(side: number) {
      if (enabled) sound?.step(camera, side, rain)
    },
    rain(on: boolean) {
      rain = on
      sound?.rain(on)
    },
    era(next: Era) {
      era = next
      sound?.era(next)
    },
  }
}
