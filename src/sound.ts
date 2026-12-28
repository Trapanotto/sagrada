import { ambience, bronze, foot, rate, render, splash } from './foley'
import { seed } from './fabric'
import type { Era } from './ground'
import { enclosure } from './footfall'
import { chirps, cricket, lengthOf, sing, song, voices } from './nature'
import { Vector3, type PerspectiveCamera } from 'three'

// Original, synthesized foley. All times are seconds and positions are metres.
function soundscape(ctx: AudioContext) {
  const random = seed(92731),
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
  const impulse = ctx.createBuffer(2, Math.round(5.7 * sr), sr)
  for (let channel = 0; channel < 2; channel++) {
    const y = impulse.getChannelData(channel)
    const damping = 1 - Math.exp(-2 * Math.PI * 1280 / sr)
    let low = 0
    for (let i = Math.floor(sr * 0.052); i < y.length; i++) {
      const t = i / sr
      const n = random() * 2 - 1
      low += damping * (n - low)
      const bloom = Math.min(1, (t - 0.052) * 8)
      y[i] = bloom * (0.29 * low * Math.exp(-1.31 * t) + 0.055 * (n - low) * Math.exp(-2.98 * t))
    }
    for (const d of [6.5, 11.8, 17.7, 24.3, 32.1, 43.7, 54.6, 73.8, 88.5]) {
      y[Math.round((d / 343 + random() * 0.009) * sr)] +=
        (random() < 0.5 ? 1 : -1) * 1.62 * Math.exp(-d * 0.026)
    }
  }
  const reverb = ctx.createConvolver()
  reverb.buffer = impulse
  stone.connect(reverb).connect(wet).connect(master)
  stone.connect(dry).connect(master)
  outdoors.connect(master)
  function sample(data: Float32Array) {
    const b = ctx.createBuffer(1, data.length, rate)
    b.getChannelData(0).set(data)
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
  const steps = (floor: Parameters<typeof foot>[1]) => Array.from({ length: 5 }, () => sample(foot(random, floor)))
  const paving = steps('paving'), marble = steps('marble'), crypt = steps('crypt')
  const splashes = Array.from({ length: 5 }, () => sample(splash(random)))
  voice(sample(ambience(random, 'leaves', 9)), place(61, 6, -73, 17), outdoors, 0.82, 1, true)
  voice(sample(ambience(random, 'avenue', 17)), place(57, 2, -39, 13), outdoors, 0.69, 1, true)
  voice(sample(ambience(random, 'leaves', 13)), place(-64, 7, -56, 19), outdoors, 0.85, 0.87, true)
  const hush = bus(0)
  hush.connect(master)
  voice(sample(ambience(random, 'nave', 11)), place(0, 14, -52, 25), hush, 0.56, 1, true)
  const bell = sample(bronze(false, random))
  const bourdon = sample(bronze(true, random))
  let currentEra: Era = '2026'
  let playing = false
  let answer = 0
  function strike() {
    if (!playing) return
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
      return sample(render(lengthOf(notes), sing(notes)))
    })
  const songs = recorded(song, 7),
    calls = recorded(chirps, 7)
  let hour = 12,
    waiting = 0
  const pick = <T>(list: T[]) => list[Math.floor(random() * list.length)]
  function bird() {
    const now = voices(hour)
    if (playing && random() < now.song * 0.7) voice(pick(songs), place(...pick(perches), 9), outdoors, 0.11, 0.94 + 0.1 * random())
    if (playing && random() < now.chirps * 0.8) voice(pick(calls), place(...pick(perches), 6), outdoors, 0.05, 0.92 + 0.18 * random())
    waiting = window.setTimeout(bird, 1300 + 5200 * random())
  }
  waiting = window.setTimeout(bird, 1500)
  const night = bus(0)
  night.connect(outdoors)
  for (const [x, z, pitch, beat] of [
    [90, -40, 3840, 0.5],
    [64, -82, 4090, 0.4],
    [-66, -58, 3670, 0.625],
  ]) {
    const b = sample(render(10, t => cricket(t, pitch, beat)))
    voice(b, place(x, 0.4, z, 8), night, 0.043, 1, true)
  }
  const rainBus = bus(0)
  rainBus.connect(outdoors)
  const rainBed = sample(ambience(random, 'rain', 12))
  voice(rainBed, place(56, 3.2, -58, 17), rainBus, 1, 1, true)
  voice(rainBed, place(-44, 3.2, -54, 17), rainBus, 0.85, 0.91, true)
  voice(sample(ambience(random, 'pond', 13)), place(70.5, 0.1, -52, 3.5), outdoors, 0.51, 1, true)
  let toll = 0
  /** The bell strikes the hour once the time has been still for a moment. */
  function time(next: number, silent: boolean) {
    if (next === hour) return
    hour = next
    night.gain.setTargetAtTime(voices(hour).crickets, ctx.currentTime, 0.8)
    clearTimeout(toll)
    if (silent || !playing || hour % 1) return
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
    hush.gain.setTargetAtTime(interior * (y < 0 ? 0.55 : 1), t, 0.32)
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
      const bank = inside ? (y < 0 ? crypt : marble) : paving
      voice(pick(bank), pan, stone, 0.71 + 0.17 * random(), 0.93 + 0.13 * random())
      if (rain && !inside && y < 3)
        voice(pick(splashes), place(x, y - 1.55, z, 1.45), stone, 0.42 + 0.2 * random(), 0.85 + 0.3 * random())
    },
    audible(enabled: boolean) {
      playing = enabled
      if (!enabled) {
        clearTimeout(toll)
        clearTimeout(answer)
      }
      master.gain.setTargetAtTime(enabled ? 0.83 : 0, ctx.currentTime, 0.021)
    },
    rain(on: boolean) {
      rainBus.gain.setTargetAtTime(on ? 0.46 : 0, ctx.currentTime, 0.45)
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
      if (enabled && context?.state === 'running') sound?.step(camera, side, rain)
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
