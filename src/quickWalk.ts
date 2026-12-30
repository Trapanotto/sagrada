import { getLang } from './startText'
import { quickRenderer, type Part } from './quickRenderer'
import './quickWalk.css'

const labels = {
  de: [
    'Vorplatz',
    'Kirchenschiff',
    'Glockenbrücke',
    'Krypta',
    'Vollansicht',
    'Menü',
    'Gehen mit WASD oder Pfeilen · Ziehen zum Umsehen',
    'Lädt …',
    'Laden fehlgeschlagen · erneut auswählen',
    'Ort',
    'Vorwärts',
    'Links',
    'Rückwärts',
    'Rechts',
    'Pfeile zum Gehen · Ziehen zum Umsehen',
  ],
  en: [
    'Square',
    'Nave',
    'Bell bridge',
    'Crypt',
    'Full view',
    'Menu',
    'WASD or arrows to walk · Drag to look',
    'Loading …',
    'Load failed · select again',
    'Place',
    'Forward',
    'Left',
    'Back',
    'Right',
    'Arrows to walk · Drag to look',
  ],
  es: [
    'Plaza',
    'Nave',
    'Puente',
    'Cripta',
    'Vista completa',
    'Menú',
    'WASD o flechas para caminar · Arrastra para mirar',
    'Cargando …',
    'Error · vuelve a elegir',
    'Lugar',
    'Adelante',
    'Izquierda',
    'Atrás',
    'Derecha',
    'Flechas para caminar · Arrastra para mirar',
  ],
  ca: [
    'Plaça',
    'Nau',
    'Pont',
    'Cripta',
    'Vista completa',
    'Menú',
    'WASD o fletxes per caminar · Arrossega per mirar',
    'Carregant …',
    'Error · torna a triar',
    'Lloc',
    'Endavant',
    'Esquerra',
    'Enrere',
    'Dreta',
    'Fletxes per caminar · Arrossega per mirar',
  ],
}
const rooms = ['plaza', 'nave', 'tower', 'crypt'] as const
type Room = (typeof rooms)[number]
const directions = ['ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight']
const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n))
export async function quickWalk(firstFrame: Promise<void>, saving: () => boolean) {
  const events = new AbortController()
  const opts = { signal: events.signal }
  const root = document.createElement('section')
  root.id = 'quick-walk'
  const t = labels[getLang()]
  const help = t[matchMedia('(pointer: coarse)').matches ? 14 : 6]
  root.innerHTML = `<canvas tabindex="0" aria-label="${help}"></canvas>
    <div class="bar"><a href="?modell=1&lang=${getLang()}">${t[5]}</a>
    <select aria-label="${t[9]}">${rooms.map((room, i) => `<option value="${room}">${t[i]}</option>`).join('')}</select>
    <button class="detail">${t[4]} ↗</button></div>
    <button class="near" hidden></button>
    <div class="pad">${['↑', '←', '↓', '→'].map((arrow, i) => `<button aria-label="${t[10 + i]}">${arrow}</button>`).join('')}</div>
    <div class="note" role="status">${help}</div>`
  const canvas = root.querySelector('canvas')!
  const select = root.querySelector('select')!
  const note = root.querySelector<HTMLElement>('.note')!
  const renderer = quickRenderer(canvas)
  await Promise.all([firstFrame, renderer.load('plaza')])
  if (location.hash) return false
  let room: Room = 'plaza',
    x = 0,
    z = 32,
    yaw = 0,
    pitch = 0.48,
    quality = 1
  let request = 0,
    last = 0,
    sample = 0,
    frames = 0,
    target = 0
  const keys = new Set<string>()
  const held = new Map<number, string>()
  const down = (key: string, arrow: string) =>
    Number(keys.has(key) || keys.has(arrow) || [...held.values()].includes(arrow))
  const near = root.querySelector<HTMLButtonElement>('.near')!
  let nearby: Room | undefined
  function proximity() {
    const next =
      room === 'nave' && z < -40
        ? 'crypt'
        : room === 'nave' && z < -11 && z > -24 && x > 8
          ? 'tower'
          : room === 'crypt' || room === 'tower'
            ? 'nave'
            : undefined
    if (next === nearby) return
    nearby = next
    near.hidden = !next
    if (next) {
      near.textContent = (next === 'tower' ? '↑ ' : next === 'crypt' ? '↓ ' : '↩ ') + t[rooms.indexOf(next)]
      if (!saving()) void renderer.load(next).catch(() => {})
    }
  }
  near.onclick = () => {
    if (!nearby) return
    select.value = nearby
    select.dispatchEvent(new Event('change'))
  }
  let approaching = false,
    looking = false
  function loadNearEntrance() {
    if (approaching || renderer.has('nave')) return
    approaching = true
    renderer
      .load('nave')
      .then(() => {
        note.textContent = help
        draw()
      })
      .catch(() => {
        note.textContent = t[8]
      })
  }
  function clear(u: number, v: number) {
    if (room === 'tower') return Math.abs(u) < 1.54 && Math.abs(v) < 9.4
    if (room === 'crypt') return Math.hypot(u, v) < 7.9 && !(Math.abs(u) < 2.4 && Math.abs(v + 6) < 1.2)
    if (v > 1.6) return Math.abs(u) < 19 && v < 42
    if (!renderer.has('nave')) return false
    if (v > -10) return Math.abs(u) < 2.3
    if (v < -48 || Math.abs(u) > 16.8) return false
    const dx = Math.min(Math.abs(Math.abs(u) - 5), Math.abs(Math.abs(u) - 13))
    const dz = v + 14 + 7 * clamp(Math.round((-v - 14) / 7), 0, 5)
    return dx * dx + dz * dz > 1.25 * 1.25
  }
  function move(dt: number) {
    const forward = down('KeyW', 'ArrowUp') - down('KeyS', 'ArrowDown')
    const side = down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft')
    yaw += dt * 1.5 * (Number(keys.has('KeyL')) - Number(keys.has('KeyJ')))
    pitch = clamp(pitch + dt * (Number(keys.has('KeyI')) - Number(keys.has('KeyK'))), -1.28, 1.44)
    if (!looking && room === 'plaza' && forward > 0)
      pitch = Math.min(pitch, 0.08 + 0.4 * clamp((z - 4) / 28, 0, 1))
    const step = (dt * 6) / Math.max(1, Math.hypot(forward, side))
    const u = x + step * (side * Math.cos(yaw) + forward * Math.sin(yaw))
    const v = z + step * (side * Math.sin(yaw) - forward * Math.cos(yaw))
    if (clear(u, z)) x = u
    if (clear(x, v)) z = v
    if (room === 'plaza' || room === 'nave') {
      if (z < 12 && Math.abs(x) < 8) loadNearEntrance()
      if (z < 2 && !renderer.has('nave') && approaching && note.textContent !== t[8]) note.textContent = t[7]
      room = z < 0 ? 'nave' : 'plaza'
      if (!target && select.value !== room) select.value = room
    }
  }
  function draw() {
    const parts: Part[] = room === 'crypt' || room === 'tower' ? [room] : ['plaza', 'facade', 'nave']
    renderer.draw(parts, x, z, yaw, pitch, quality)
    if (root.dataset.room !== room) root.dataset.room = room
    proximity()
  }
  function frame(now: number) {
    request = 0
    const elapsed = last ? now - last : 16
    last = now
    if (keys.size || held.size) {
      move(Math.min(60, elapsed) / 1000)
      // Adjust only under continuous movement. A sleeping view costs no frames.
      sample += elapsed
      if (++frames === 18) {
        quality = clamp(quality + (sample > 680 ? -0.15 : sample < 410 ? 0.05 : 0), 0.55, 1)
        frames = sample = 0
      }
      wake()
    } else {
      last = sample = frames = 0
    }
    draw()
  }
  function wake() {
    if (!request) request = requestAnimationFrame(frame)
  }
  function reset() {
    keys.clear()
    held.clear()
    last = 0
  }
  select.onchange = async () => {
    reset()
    const next = select.value as Room
    const token = ++sequence
    target = token
    note.textContent = t[7]
    try {
      await renderer.load(next)
      if (target !== token) return
      looking = false
      room = next
      x = yaw = 0
      z = room === 'plaza' ? 32 : room === 'nave' ? -12 : room === 'tower' ? 7 : 5
      pitch = room === 'plaza' ? 0.48 : room === 'nave' ? 0.35 : room === 'tower' ? -0.22 : 0.14
      if (room === 'tower') yaw = 0.54
      note.textContent = help
      draw()
    } catch {
      if (target === token) {
        select.value = room
        note.textContent = t[8]
      }
    } finally {
      if (target === token) target = 0
    }
    canvas.focus()
  }
  let sequence = 0
  const detail = root.querySelector<HTMLButtonElement>('.detail')!
  function fallback() {
    const hash =
      room === 'tower'
        ? 'ort/14'
        : room === 'crypt'
          ? 'krypta'
          : 'karte/' + (z + 34).toFixed(2) + '/' + (-60 - x).toFixed(2)
    location.assign('?qualitaet=leicht&lang=' + getLang() + '#' + hash)
  }
  root.onkeydown = (e) => {
    if (e.target === select || e.altKey || e.metaKey || e.ctrlKey) return
    if (!directions.includes(e.code) && !/^Key[WASDIJKL]$/.test(e.code)) return
    e.preventDefault()
    if (/^Key[IK]$/.test(e.code)) looking = true
    keys.add(e.code)
    wake()
  }
  window.addEventListener('keyup', (e) => keys.delete(e.code), opts)
  window.addEventListener('blur', reset, opts)
  window.addEventListener('resize', wake, opts)
  document.addEventListener('visibilitychange', reset, opts)
  root.querySelectorAll<HTMLButtonElement>('.pad button').forEach((button, i) => {
    button.onpointerdown = (e) => {
      button.setPointerCapture(e.pointerId)
      held.set(e.pointerId, directions[i])
      wake()
    }
    button.onlostpointercapture = (e) => held.delete(e.pointerId)
    button.onclick = (e) => {
      if (e.detail === 0) {
        held.set(-1, directions[i])
        move(0.06)
        held.delete(-1)
        wake()
      }
    }
  })
  let px = 0,
    py = 0
  canvas.onpointerdown = (e) => {
    if (!e.isPrimary) return
    canvas.focus()
    canvas.setPointerCapture(e.pointerId)
    px = e.clientX
    py = e.clientY
  }
  canvas.onpointermove = (e) => {
    if (!canvas.hasPointerCapture(e.pointerId)) return
    looking = true
    yaw -= (e.clientX - px) * 0.005
    pitch = clamp(pitch + (e.clientY - py) * 0.005, -1.28, 1.44)
    px = e.clientX
    py = e.clientY
    wake()
  }
  canvas.addEventListener('webglcontextlost', () => location.replace('?modell=1&lang=' + getLang()), opts)
  document.body.append(root)
  draw()
  canvas.focus()
  performance.mark('walk-ready')
  if (!saving())
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        void renderer
          .load('facade')
          .then(draw)
          .catch(() => {})
      }),
    )
  // Do not replace the controls beneath a finger, a held key or an open picker.
  let revision = 0,
    lastInput = performance.now()
  const pointers = new Set<number>()
  function changed() {
    revision++
    lastInput = performance.now()
  }
  root.addEventListener(
    'pointerdown',
    (e) => {
      pointers.add(e.pointerId)
      changed()
    },
    opts,
  )
  for (const type of ['pointerup', 'pointercancel'] as const)
    window.addEventListener(
      type,
      (e) => {
        if (pointers.delete(e.pointerId)) changed()
      },
      opts,
    )
  window.addEventListener(
    'blur',
    () => {
      pointers.clear()
      changed()
    },
    opts,
  )
  for (const type of ['keydown', 'keyup', 'change', 'focusin']) root.addEventListener(type, changed, opts)
  window.addEventListener('resize', changed, opts)
  function idle() {
    return (
      !document.hidden &&
      !target &&
      !keys.size &&
      !held.size &&
      !pointers.size &&
      document.activeElement !== select &&
      performance.now() - lastInput > 420
    )
  }
  let observer: MutationObserver | undefined
  return {
    prepare(begin: () => void) {
      let started = false
      const launch = () => {
        if (started || events.signal.aborted) return
        if (document.hidden) {
          document.addEventListener('visibilitychange', launch, { ...opts, once: true })
          return
        }
        started = true
        if (document.activeElement === detail) canvas.focus()
        detail.disabled = true
        root.dataset.detail = 'loading'
        const update = () => {
          detail.textContent = t[4] + ' · ' + document.getElementById('percent')!.textContent
        }
        observer = new MutationObserver(update)
        observer.observe(document.getElementById('percent')!, { childList: true })
        update()
        begin()
      }
      detail.onclick = launch
      if (!saving()) setTimeout(launch, 1400)
    },
    failed() {
      observer?.disconnect()
      root.dataset.detail = 'failed'
      detail.textContent = t[4] + ' ↗'
      detail.disabled = false
      detail.onclick = fallback
      note.textContent = {
        de: 'Vollansicht nicht verfügbar · Erneut versuchen ↗',
        en: 'Full view unavailable · Retry ↗',
        es: 'Vista completa no disponible · Reintentar ↗',
        ca: 'Vista completa no disponible · Torna-ho a provar ↗',
      }[getLang()]
    },
    async pause(signal: AbortSignal) {
      while (!idle()) {
        signal.throwIfAborted()
        await new Promise((resolve) => setTimeout(resolve, 100))
      }
      signal.throwIfAborted()
      return { x, z, yaw, pitch, room, revision }
    },
    unchanged(version: number) {
      return idle() && revision === version
    },
    finish() {
      observer?.disconnect()
      events.abort()
      cancelAnimationFrame(request)
      root.inert = true
      const remove = () => {
        root.remove()
        canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext()
      }
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return remove()
      root
        .animate([{ opacity: 1 }, { opacity: 0 }], { duration: 320, fill: 'forwards' })
        .finished.then(remove, remove)
    },
  }
}
export type QuickVisit = Exclude<Awaited<ReturnType<typeof quickWalk>>, false>
