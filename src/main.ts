import { clamp, frustum, mix, multiply, perspective, smooth, view, type Vec3 } from './math'
import { daylight, indoors } from './sun'
import { Governor, guess, tiers } from './quality'
import { Renderer } from './gfx/renderer'
import { World, gunzip } from './world'
import { Ground } from './nav'
import { Input } from './input'
import { lang, text } from './text'

declare const __ASSETS__: string // content hash of the files with fixed names

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const root = document.documentElement
const query = new URLSearchParams(location.search)
const eyeHeight = 1.67
const asset = (path: string) => `./${path}?v=${__ASSETS__}`
const store = {
  get(k: string) { try { return localStorage.getItem('sagrada.' + k) } catch { return null } },
  set(k: string, v: string) { try { localStorage.setItem('sagrada.' + k, v) } catch { /* Private windows may refuse. */ } },
}

interface Place { id: string; eye: Vec3; at: Vec3; hour: number }
const places: Place[] = [
  { id: 'geburt', eye: [66, eyeHeight, -60], at: [30, 21, -60], hour: 9 },
  { id: 'langhaus', eye: [0.6, eyeHeight, -7], at: [-1, 12, -40], hour: 16.6 },
  { id: 'vierung', eye: [0, eyeHeight, -55], at: [0, 40, -63], hour: 11 },
  { id: 'altar', eye: [0, eyeHeight, -58], at: [0, 9, -80], hour: 10 },
  { id: 'glas', eye: [-1.6, eyeHeight, -22], at: [22, 12, -32], hour: 8.6 },
  { id: 'passion', eye: [-66, eyeHeight, -56], at: [-32, 22, -60], hour: 17.6 },
  { id: 'glorie', eye: [16, 36, 72], at: [0, 33, -6], hour: 13 },
  { id: 'teich', eye: [104, eyeHeight, -46], at: [30, 46, -60], hour: 8 },
  { id: 'dach', eye: [92, 118, 38], at: [0, 74, -52], hour: 18.2 },
]

function fault(message: string) {
  const box = $('fault')
  box.hidden = false
  box.querySelector('p')!.textContent = message
  const button = box.querySelector('button')!
  button.textContent = text.retry
  button.onclick = () => location.reload()
}

async function start() {
  root.lang = lang
  const canvas = $<HTMLCanvasElement>('view')
  canvas.setAttribute('aria-label', text.view)
  const tree = gunzip(asset('world/tree.bin')), land = gunzip(asset('world/nav.bin'))
  tree.catch(() => {}); land.catch(() => {})
  const weak = (navigator as { deviceMemory?: number }).deviceMemory! <= 2
  const gl = canvas.getContext('webgl2', { antialias: !weak, alpha: false, depth: true, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: query.has('capture') })
  if (!gl || typeof DecompressionStream === 'undefined') return fault(text.webgl)

  const wanted = query.get('q') ?? store.get('quality')
  const chosen = tiers.findIndex((t) => t.name === wanted)
  const learned = Number(store.get('tier') ?? NaN)
  const save = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData
  // Phones have the speed for more, but not the memory: tabs that use too much are closed.
  const touch = matchMedia('(pointer: coarse)').matches, top = save ? 1 : touch ? 2 : 3
  // A tier that failed is left alone for a few days.
  const [limit, since] = (store.get('limit') ?? '').split(':').map(Number)
  const ceiling = Date.now() - since < 5 * 864e5 ? Math.min(top, limit) : top
  let first = chosen >= 0 ? chosen : clamp(store.get('tier') !== null && Number.isInteger(learned) ? learned : guess(gl), 0, ceiling)
  const world = new World(gl, await tree, save ? 3 : 6)
  const renderer = new Renderer(gl, world)
  const use = (tier: number) => {
    renderer.setTier(tiers[tier])
    if (touch) world.memory = Math.min(world.memory, 220e6)
  }
  use(first)
  let sheets = '', wish = 0, switching = false, dirty = false
  const governor = new Governor(first, chosen >= 0, (tier) => void change(tier), ceiling)
  governor.onFail = (tier) => store.set('limit', `${tier - 1}:${Date.now()}`)
  // Should a driver refuse the shaders of a tier, the next simpler one takes over.
  const compiled = (async () => {
    for (;;) try { return await renderer.warm(tiers[first]) } catch (e) {
      if (!first) throw e
      use(--first)
      governor.tier = first
      governor.ceiling = Math.min(governor.ceiling, first)
    }
  })()
  compiled.catch(() => {})
  /** Builds the shaders of the new tier first and shows the old one meanwhile. */
  async function change(tier: number) {
    const mine = ++wish
    switching = true
    const fine = await renderer.warm(tiers[tier]).then(() => true, () => false)
    if (mine !== wish) return
    switching = false
    if (!fine) {
      governor.ceiling = Math.max(0, tier - 1)
      governor.tier = tiers.indexOf(tiers.find((t) => t.name === renderer.tier.name)!)
      mark()
      return
    }
    use(tier)
    if (!governor.fixed) store.set('tier', String(tier))
    dirty = true
    void pictures()
    wake()
  }

  // ---- visitor
  const place = places.find((p) => p.id === location.hash.slice(1)) ?? places[0]
  const eye: Vec3 = [...place.eye]
  const input = new Input(canvas, $('stick'))
  let hour = clamp(Number(query.get('h') ?? place.hour) || place.hour, 6, 22), shown = hour, flying = place.eye[1] > 3, here = places.indexOf(place)
  let ground: Ground | undefined, path: [number, number][] = [], stride = 0, vx = 0, vz = 0, vy = 0, exposure = 0
  const face = (from: Vec3, at: Vec3) => {
    input.yaw = Math.atan2(-(at[0] - from[0]), -(at[2] - from[2]))
    input.pitch = Math.atan2(at[1] - from[1], Math.hypot(at[0] - from[0], at[2] - from[2]))
  }
  face(eye, place.at)
  const direction = (): Vec3 => [-Math.sin(input.yaw) * Math.cos(input.pitch), Math.sin(input.pitch), -Math.cos(input.yaw) * Math.cos(input.pitch)]
  // Tall screens need a taller view, or the church becomes a slit.
  const lens = () => { const a = innerWidth / innerHeight; return a > 1 ? 0.62 : clamp(0.46 / a, 0.62, 0.92) }

  function resize() {
    const t = renderer.tier, css = innerWidth * innerHeight
    const density = Math.min(devicePixelRatio || 1, t.density, Math.sqrt(t.pixels / css))
    // Without the HDR path the canvas itself changes size, in coarse steps.
    const inner = t.effects ? 1 : Math.round(governor.scale * 12) / 12
    const w = Math.max(1, Math.round(innerWidth * density * inner)), h = Math.max(1, Math.round(innerHeight * density * inner))
    renderer.scale = t.effects ? governor.scale : 1
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
    renderer.width = w
    renderer.height = h
  }
  let still = 0
  function wake() { still = 0 }
  addEventListener('resize', () => { resize(); wake() })
  resize()

  // ---- pictures
  async function pictures() {
    const size = renderer.tier.sheets
    if (sheets === size || (sheets === 'l' && size === 's')) return
    sheets = size
    const load = async (name: string, columns: number, rows: number) => {
      const r = await fetch(asset(`surface/${name}.webp`))
      if (!r.ok) throw Error(name)
      const blob = await r.blob(), options: ImageBitmapOptions = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }
      const whole = await createImageBitmap(blob, options), w = whole.width / columns, h = whole.height / rows
      const parts = await Promise.all(Array.from({ length: columns * rows }, (_, i) => createImageBitmap(whole, (i % columns) * w, Math.floor(i / columns) * h, w, h, options)))
      whole.close()
      return parts
    }
    const put = async (kind: 'scan' | 'leaves' | 'glass', name: string, columns: number, rows: number) => {
      const parts = await load(name, columns, rows)
      renderer.sheet(kind, parts, kind === 'leaves')
      parts.forEach((p) => p.close())
      wake()
    }
    const jobs = [put('glass', 'glass-' + size, 2, 1), put('scan', 'scans-' + size, 1, 10)]
    if (!leaves) { leaves = true; jobs.push(put('leaves', 'leaves', 1, 5).catch((e) => { leaves = false; throw e })) }
    const results = await Promise.allSettled(jobs)
    if (results.some((r) => r.status === 'rejected')) { sheets = ''; setTimeout(pictures, 8000) }
  }
  let leaves = false

  // ---- interface
  const hint = $('hint')
  let hintTimer = 0
  function tell(message: string, ms: number) {
    hint.innerHTML = message
    hint.classList.remove('off')
    clearTimeout(hintTimer)
    hintTimer = window.setTimeout(() => hint.classList.add('off'), ms)
  }
  const panels = [['open-light', 'light'], ['open-places', 'places']].map(([b, p]) => ({ button: $<HTMLButtonElement>(b), panel: $(p) }))
  function toggle(which?: (typeof panels)[number]) {
    for (const p of panels) {
      const open = p === which && p.panel.hidden
      p.panel.hidden = !open
      p.button.setAttribute('aria-expanded', String(open))
    }
    hint.classList.add('off')
  }
  panels[0].button.ariaLabel = panels[0].button.title = text.openLight
  panels[1].button.ariaLabel = panels[1].button.title = text.openPlaces
  panels.forEach((p) => (p.button.onclick = () => toggle(p)))
  canvas.addEventListener('pointerdown', () => { if (panels.some((p) => !p.panel.hidden)) { toggle(); swallow = true } })
  addEventListener('keydown', (e) => {
    const open = panels.find((p) => !p.panel.hidden)
    if (e.key === 'Escape' && open) { toggle(); open.button.focus() }
  })
  let swallow = false
  const list = $('places')
  const entries = places.map((p, i) => {
    const b = document.createElement('button')
    b.textContent = text.places[i]
    b.onclick = () => { toggle(); canvas.focus(); void visit(i) }
    list.append(b)
    return b
  })
  const quality = document.createElement('div')
  quality.id = 'quality'
  quality.setAttribute('role', 'group')
  quality.ariaLabel = text.qualityLabel
  text.quality.forEach((label, i) => {
    const b = document.createElement('button')
    b.textContent = label
    b.onclick = () => {
      governor.fixed = i > 0
      governor.scale = 1
      governor.ceiling = top
      governor.reset()
      store.set('limit', '')
      store.set('quality', i ? tiers[i - 1].name : 'auto')
      governor.tier = i ? i - 1 : Math.min(top, guess(gl!))
      void change(governor.tier)
      mark()
    }
    quality.append(b)
  })
  list.append(quality)
  function mark() {
    entries.forEach((b, i) => (i === here ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')))
    ;[...quality.children].forEach((b, i) => b.setAttribute('aria-pressed', String(governor.fixed ? i === governor.tier + 1 : i === 0)))
  }
  const slider = $<HTMLInputElement>('hour'), clock = slider.nextElementSibling as HTMLOutputElement
  slider.ariaLabel = text.hour
  const showHour = () => {
    const h = Math.floor(hour), m = Math.floor((hour - h) * 60 + 0.01)
    clock.textContent = slider.ariaValueText = `${h}:${String(m).padStart(2, '0')}`
    slider.value = String(hour)
  }
  slider.oninput = () => { hour = Number(slider.value); showHour(); wake() }
  showHour()
  mark()

  const veil = $('veil')
  let trip = 0
  async function visit(i: number) {
    const mine = ++trip, p = places[i]
    veil.classList.add('on')
    await new Promise((r) => setTimeout(r, 230))
    if (mine !== trip) return
    here = i
    path = []
    vx = vy = vz = 0
    eye.splice(0, 3, ...p.eye)
    flying = p.eye[1] > 3
    face(eye, p.at)
    hour = p.hour
    shown = hour
    exposure = 0
    showHour()
    mark()
    history.replaceState(null, '', '#' + p.id)
    wake()
    // Lift the veil once the first sharp cells of the new place are there.
    const until = performance.now() + 1600
    await new Promise((r) => setTimeout(r, 90))
    while (world.busy > 1 && performance.now() < until && mine === trip) await new Promise((r) => setTimeout(r, 60))
    if (mine !== trip) return
    veil.classList.remove('on')
    if (flying) tell(text.fly, 4000)
  }
  addEventListener('hashchange', () => { const i = places.findIndex((p) => p.id === location.hash.slice(1)); if (i >= 0 && i !== here) void visit(i) })

  input.onMove = () => { path = []; if (here >= 0) { here = -1; mark() } hint.classList.add('off'); wake() }
  input.onTap = (x, y) => {
    if (swallow) { swallow = false; return }
    if (!ground || flying) return
    const f = direction(), tan = lens(), u = (x / innerWidth) * 2 - 1, v = 1 - (y / innerHeight) * 2
    const r: Vec3 = [Math.cos(input.yaw), 0, -Math.sin(input.yaw)]
    const up: Vec3 = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]]
    const s = tan * (innerWidth / innerHeight)
    const d = f.map((_, i) => f[i] + r[i] * u * s + up[i] * v * tan) as Vec3
    const goal = ground.aim(eye, d)
    if (!goal) return
    path = ground.route([eye[0], eye[2]], goal)?.slice(1) ?? []
    input.looked = false
    if (path.length && here >= 0) { here = -1; mark() }
    wake()
  }
  canvas.addEventListener('pointerdown', () => { if (!swallow) return; setTimeout(() => (swallow = false), 450) })

  // ---- movement
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  function walk(dt: number) {
    input.step(dt)
    const sin = Math.sin(input.yaw), cos = Math.cos(input.yaw)
    let x = input.x, y = input.y, tx = 0, tz = 0, ty = 0
    if (flying) {
      const speed = input.fast ? 34 : 14, c = Math.cos(input.pitch)
      tx = (-sin * c * y + cos * x) * speed
      tz = (-cos * c * y - sin * x) * speed
      ty = Math.sin(input.pitch) * y * speed
    } else {
      let speed = input.fast ? 4.6 : 2.5
      if (path.length && !x && !y) {
        let [px, pz] = path[0]
        while (path.length && Math.hypot(px - eye[0], pz - eye[2]) < (path.length > 1 ? 0.7 : 0.18)) { path.shift(); if (path.length) [px, pz] = path[0] }
        if (path.length) {
          const l = Math.hypot(px - eye[0], pz - eye[2])
          const total = l + path.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - path[i][0], p[1] - path[i][1]), 0)
          speed = Math.min(total > 14 ? 4.2 : 2.7, 0.5 + total * 1.6)
          tx = ((px - eye[0]) / l) * speed
          tz = ((pz - eye[2]) / l) * speed
          // Turn gently into the direction of travel, unless the visitor looks around.
          if (total > 2.5 && !input.looked) {
            const want = Math.atan2(-(px - eye[0]), -(pz - eye[2]))
            const turn = Math.atan2(Math.sin(want - input.yaw), Math.cos(want - input.yaw))
            input.yaw += turn * (1 - Math.exp(-dt * 1.3))
            input.pitch += (0.1 - input.pitch) * (1 - Math.exp(-dt * 0.5))
          }
        }
      } else {
        tx = (-sin * y + cos * x) * speed
        tz = (-cos * y - sin * x) * speed
      }
    }
    const k = 1 - Math.exp(-dt * (flying ? 3.2 : 11))
    vx += (tx - vx) * k
    vz += (tz - vz) * k
    vy += (ty - vy) * k
    const speed = Math.hypot(vx, vz, vy)
    if (speed < 0.004) { vx = vz = vy = 0 }
    if (flying) {
      eye[0] = clamp(eye[0] + vx * dt, -170, 180)
      eye[2] = clamp(eye[2] + vz * dt, -190, 100)
      eye[1] = clamp(eye[1] + vy * dt, eyeHeight, 190)
      if (eye[1] <= eyeHeight + 0.01 && ground) {
        const [x, z] = ground.free(eye[0], eye[2], 0.2)
        if (Math.hypot(x - eye[0], z - eye[2]) < 3) { eye[0] = x; eye[2] = z; flying = false }
      }
    } else if (ground && speed) {
      const p = { x: eye[0], z: eye[2] }
      ground.move(p, vx * dt, vz * dt)
      const went = Math.hypot(p.x - eye[0], p.z - eye[2])
      stride += went
      if (path.length && went < speed * dt * 0.12) path = []
      eye[0] = p.x
      eye[2] = p.z
      eye[1] = eyeHeight + (reduced.matches ? 0 : Math.sin(stride * 4.3) * 0.016 * smooth(0.3, 2, speed))
    }
    return speed > 0 || input.active || path.length > 0
  }

  // ---- frames
  let last = 0, time = 0, frames = 0, firstDraw = 0, lost = false
  function frame(now: number) {
    requestAnimationFrame(frame)
    if (lost || document.hidden) return
    const raw = (now - last) / 1000
    const dt = Math.min(0.05, raw)
    const effects = renderer.tier.effects
    // A resting view costs nothing on weak devices and half elsewhere.
    if (still > 90 && !input.active && (renderer.tier.name === 'light' || (!effects && raw < 0.03))) {
      const pad = navigator.getGamepads?.().some((p) => p?.connected)
      if (!pad) { if (renderer.tier.name === 'light') last = now; return }
    }
    last = now
    if (dirty) { dirty = false; resize() }
    if (frames) time += dt
    // Slow devices walk just as fast, in several short steps per picture.
    let moving = walk(dt)
    for (let rest = Math.min(0.4, raw) - dt; frames && rest > 0.001; rest -= 0.05) moving = walk(Math.min(0.05, rest)) || moving
    const sliding = Math.abs(hour - shown) > 0.004
    shown = sliding ? mix(shown, hour, 1 - Math.exp(-dt * 9)) : hour
    const arriving = world.update(moving ? (effects ? 5e6 : 1.4e6) : 1.2e7)
    const inside = indoors(...eye), l = daylight(shown)
    const target = Math.exp(mix(Math.log(l.outside), Math.log(l.inside), inside))
    exposure = exposure ? exposure * Math.exp((Math.log(target) - Math.log(exposure)) * (1 - Math.exp(-dt * 1.9))) : target
    const settling = Math.abs(exposure / target - 1) > 0.003
    const stale = renderer.render({ eye, dir: direction(), tan: lens() }, l, exposure, inside, time, renderer.tier.name === 'light' || reduced.matches ? 0 : 1, moving)
    const quiet = !moving && !sliding && !settling && !arriving && !stale && !world.busy
    still = quiet ? still + 1 : 0
    frames++
    if (frames === 1) { firstDraw = now; performance.mark('first-frame') }
    if (now - firstDraw > 2500 && raw < 1.5 && still < 60 && !switching) {
      const before = governor.scale
      governor.frame(raw, world.busy > 0 || arriving)
      if (before !== governor.scale) dirty = true // resizing clears the picture, so do it right before drawing
    }
  }
  canvas.addEventListener('webglcontextlost', (e) => { 
    e.preventDefault()
    lost = true
    // Usually too little memory. Come back one tier lower.
    if (document.hidden) return
    const lower = Math.max(0, governor.tier - 1)
    store.set('tier', String(lower))
    store.set('limit', `${lower}:${Date.now()}`)
    store.set('quality', 'auto')
  })
  canvas.addEventListener('webglcontextrestored', () => location.reload())

  // ---- opening: draw as soon as the start is recognisable
  world.onRetry = wake
  addEventListener('online', () => { world.retry(); wake() })
  const settle = (p: Promise<ArrayBuffer>) => void p.then((b) => { ground = new Ground(b); world.readSights(b); wake() })
    .catch(() => setTimeout(() => settle(gunzip(asset('world/nav.bin'))), 3000))
  settle(land)
  // How often does this screen refresh while there is nothing to draw?
  const beats: number[] = []
  let beat = 0
  const count = (t: number) => { if (beat) beats.push((t - beat) / 1000); beat = t; if (!root.classList.contains('ready')) requestAnimationFrame(count) }
  requestAnimationFrame(count)
  $('bar').ariaLabel = text.loading
  const bar = $('bar').firstElementChild as HTMLElement
  const planned = Date.now()
  let known = false
  land.catch(() => {}).then(() => { known = true; performance.mark('sights') })
  const recognisable = new Promise<void>((done) => {
    let peak = 1
    const planes = new Float32Array(24)
    frustum(multiply(perspective(lens(), innerWidth / innerHeight, 0.08, 1400), view(eye, direction())), planes)
    const check = () => {
      world.look(eye)
      world.update(2e7)
      // Everything within 90 metres one step better than the roughest. The rest follows during the visit.
      world.finest = known ? 3 : 4
      world.select(eye, planes, 1, 1 / 45, [], true)
      const open = world.files.filter((f) => f.want > 0 || f.state === 1).length
      peak = Math.max(peak, open)
      const part = Math.max(0.06, 1 - open / (peak + 1))
      bar.style.transform = `scaleX(${part.toFixed(3)})`
      $('bar').ariaValueNow = String(Math.round(part * 100))
      const ready = world.started && known
      if (ready && (!open || Date.now() - planned > 2500)) return done()
      if (!ready && Date.now() - planned > 25000 && !fallen) { fallen = true; fault(text.network) }
      setTimeout(check, 16)
    }
    let fallen = false
    check()
  })
  await compiled
  performance.mark('shaders')
  await recognisable
  world.finest = renderer.tier.finest
  $('fault').hidden = true
  if (beats.length > 7) governor.pace = beats.sort((a, b) => a - b)[beats.length >> 2]
  root.classList.add('ready')
  requestAnimationFrame((t) => { last = t; frame(t) })
  performance.mark('ready')
  void pictures()
  setTimeout(() => root.classList.add('away'), 900)
  setTimeout(() => { if (!input.used) tell(flying ? text.fly : touch ? text.touch : text.mouse, 6500) }, 1700)
  // Storing the visit for later must not compete with the visit itself.
  if (import.meta.env.PROD && !save && 'serviceWorker' in navigator) {
    let calm = 0
    const timer = setInterval(() => {
      calm = world.busy ? 0 : calm + 1
      if (calm < 5) return
      clearInterval(timer)
      navigator.serviceWorker.register('./sw.js').catch(() => {})
    }, 500)
  }

  // Handle for tests and curious visitors.
  Object.assign(window, {
    sagrada: {
      world, renderer, governor, input, eye, places,
      visit,
      go(p: Vec3, at: Vec3, h = hour) { trip++; eye.splice(0, 3, ...p); face(p, at); flying = p[1] > 3; path = []; hour = shown = h; exposure = 0; wake() },
      state: () => ({ tier: renderer.tier.name, scale: governor.scale, triangles: renderer.triangles, calls: renderer.calls, busy: world.busy, loaded: world.loadedBytes, gpu: world.gpuBytes, slack: renderer.slack, flying, still, hour, path: path.length, size: [canvas.width, canvas.height] }),
    },
  })
}

start().catch((e) => { console.error(e); fault(text.network) })
