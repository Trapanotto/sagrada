import { walk } from './walking'
import { rooms, type Room, station, landmark, landmarks, mapLink } from './visitSpace'
import { plan, measuring } from './startMode'
import { resolutionGovernor } from './visitPlan'
import { getLang, stationTitle } from './startText'
import { world } from './engine/world'
import { floor, roads } from './worldFloor'
import type { Part } from './sector'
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

const directions = ['ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight']
const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n))
export async function quickWalk(firstFrame: Promise<void>, saving: () => boolean) {
  const events = new AbortController()
  const opts = { signal: events.signal }
  const root = document.createElement('section')
  root.id = 'quick-walk'
  const t = labels[getLang()]
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const help = t[matchMedia('(pointer: coarse)').matches ? 14 : 6]
  root.innerHTML = `<div class="look" tabindex="0" role="application" aria-label="${help}"></div>
    <div class="bar"><a href="?modell=1&lang=${getLang()}">${t[5]}</a>
    <select aria-label="${t[9]}">${rooms.map((room, i) => `<option value="${room}">${t[i]}</option>`).join('')}</select>
    <button class="detail">${t[4]} ↗</button></div>
    <button class="near" hidden></button>
    <div class="pad">${['↑', '←', '↓', '→'].map((arrow, i) => `<button aria-label="${t[10 + i]}">${arrow}</button>`).join('')}</div>
    <div class="note" role="status">${help}</div>`
  const clock = document.createElement('label')
  clock.className = 'walk-clock'
  const title = { de: 'Tageszeit', en: 'Time of day', es: 'Hora del día', ca: 'Hora del dia' }[getLang()]
  clock.innerHTML = `<span aria-hidden="true">☀</span><input type="range" min="7" max="19" value="16.5" step=".25" aria-label="${title}"><time>16:30</time>`
  root.append(clock)
  const slider = clock.querySelector('input')!
  slider.oninput = () => {
    const minutes = slider.valueAsNumber * 60
    const text = String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0')
    clock.querySelector('time')!.textContent = text
    slider.setAttribute('aria-valuetext', text)
    changed()
    wake()
  }
  const canvas = root.querySelector<HTMLElement>('.look')!
  const surface = document.querySelector<HTMLCanvasElement>('body>canvas')!
  const select = root.querySelector('select')!
  for (const index of landmarks.keys()) select.add(new Option(stationTitle(index), 'ort/' + (index + 1)))
  const note = root.querySelector<HTMLElement>('.note')!
  const renderer = world(surface, events.signal, reduced)
  const governor = resolutionGovernor()
  async function loadDestination(next: Room, index?: number) {
    const tasks = [renderer.load(next)]
    if (next === 'tower') tasks.push(renderer.load('nave'))
    if (next === 'crypt') tasks.push(renderer.load('below'))
    if (index !== undefined && next === 'plaza') tasks.push(renderer.load('plaza-city'), roads(events.signal))
    if (index === 14 || index === 12) tasks.push(renderer.load('interior'))
    await Promise.all(tasks)
  }
  const original = location.hash
  let point = original.startsWith('#ort/') ? Number(original.slice(5)) - 1 : undefined
  let { room, x, y, z, yaw, pitch } =
    point === undefined ? station(original === '#krypta' ? 'crypt' : 'plaza', reduced) : landmark(point)
  let flying = point !== undefined && point >= 8 && point <= 11
  let level = flying ? 0 : y - 1.67
  select.value = point === undefined ? room : 'ort/' + (point + 1)
  try {
    await Promise.all([firstFrame, renderer.load('plaza'), loadDestination(room, point)])
  } catch (error) {
    events.abort()
    throw error
  }
  if (location.hash !== original) {
    events.abort()
    return false
  }
  let quality = 1,
    dragUntil = 0
  const pose = () => ({ room, x, y, z, yaw, pitch, level, flying, point, hour: slider.valueAsNumber })
  surface.classList.add('streaming')
  surface.dataset.world = 'base'
  let presenting = false
  const exterior: Part[] = ['facade', 'plaza-city', 'ornament', 'gardens', 'facade-city']
  const interior: Part[] = ['interior', 'tower', 'facade']
  const underground: Part[] = ['below']
  let busy = false,
    enabled = false
  const skipped = new Set<Part>()
  let roadRequest = false
  const extend = () => {
    if (!roadRequest) {
      roadRequest = true
      void roads(events.signal).catch(() => {
        roadRequest = false
      })
    }
  }
  // Re-evaluate after each download. A change of room or falling frame
  // rate can supersede the rest of a queue. Critical movement always wins.
  function refine() {
    if (busy || !enabled || saving() || events.signal.aborted || presenting || target || document.hidden) return
    if (governor.strained && (keys.size || held.size || quality < 1)) return
    const list = room === 'crypt' ? underground : room === 'nave' ? interior : exterior
    const next = list.find((part) => !renderer.has(part) && !skipped.has(part))
    if (!next) return
    busy = true
    void renderer
      .load(next)
      .catch(() => skipped.add(next))
      .finally(() => {
        busy = false
        wake()
      })
  }
  let request = 0,
    last = 0,
    target = 0
  const keys = new Set<string>()
  const held = new Map<number, string>()
  const down = (key: string, arrow: string) =>
    Number(keys.has(key) || keys.has(arrow) || [...held.values()].includes(arrow))
  const near = root.querySelector<HTMLButtonElement>('.near')!
  let nearby: Room | undefined
  function proximity() {
    const next =
      room === 'nave' && z < -69
        ? 'crypt'
        : room === 'nave' && x > 16 && Math.abs(z + 52) < 6
          ? 'tower'
          : room === 'crypt' || room === 'tower'
            ? 'nave'
            : undefined
    if (next === nearby) return
    nearby = next
    near.hidden = !next
    if (next) {
      near.textContent = (next === 'tower' ? '↑ ' : next === 'crypt' ? '↓ ' : '↩ ') + t[rooms.indexOf(next)]
      if (!saving())
        void renderer
          .load(next)
          .then(wake)
          .catch(() => {})
    }
  }
  near.onclick = () => {
    if (!nearby) return
    select.value = nearby
    select.dispatchEvent(new Event('change'))
  }
  let retryAt = 0
  let approaching = false,
    looking = point !== undefined
  function loadNearEntrance() {
    if (performance.now() < retryAt || approaching || renderer.has('nave')) return
    approaching = true
    renderer
      .load('nave')
      .then(() => {
        note.textContent = help
        draw()
      })
      .catch(() => {
        approaching = false
        retryAt = performance.now() + 4000
        note.textContent = t[8]
      })
  }
  function attempt(u: number, v: number, height: number) {
    const next = floor(u, v, height)
    if (next === null) return null
    const required: Part[] = []
    if (u < 35 && u > -35 && v > -100 && v < 5 && !renderer.has('nave')) required.push('nave')
    if (next < 0) {
      if (!renderer.has('crypt')) required.push('crypt')
      if (!renderer.has('below')) required.push('below')
    }
    if (next > 0 && Math.abs(u) > 23 && !renderer.has('tower')) required.push('tower')
    if (required.length) {
      if (performance.now() < retryAt) return null
      for (const part of required)
        if (!waiting.has(part)) {
          waiting.add(part)
          note.textContent = t[7]
          renderer
            .load(part)
            .then(() => {
              note.textContent = help
              wake()
            })
            .catch(() => {
              retryAt = performance.now() + 4000
              note.textContent = t[8]
            })
            .finally(() => waiting.delete(part))
        }
      return null
    }
    return next
  }
  const waiting = new Set<Part>()
  function move(dt: number) {
    const forward = down('KeyW', 'ArrowUp') - down('KeyS', 'ArrowDown')
    const side = down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft')
    yaw -= dt * 1.5 * (Number(keys.has('KeyL')) - Number(keys.has('KeyJ')))
    pitch = clamp(pitch + dt * (Number(keys.has('KeyI')) - Number(keys.has('KeyK'))), -1.28, 1.44)
    if (!looking && !reduced && room === 'plaza' && forward > 0)
      pitch = Math.min(pitch, 0.08 + 0.4 * clamp((x - 38) / 28, 0, 1))
    const step = (dt * (flying ? 11 : 4.5)) / Math.max(1, Math.hypot(forward, side))
    const dx = step * (side * Math.cos(yaw) - forward * Math.sin(yaw))
    const dz = step * (-side * Math.sin(yaw) - forward * Math.cos(yaw))
    if (!forward && !side) return
    point = undefined
    if (x < 50 && x > -50 && z > -110 && z < 12) loadNearEntrance()
    if (x > 70 || x < -23 || z > -9 || z < -90) {
      extend()
      if (!renderer.has('plaza-city'))
        void renderer
          .load('plaza-city')
          .then(wake)
          .catch(() => {})
    }
    if (flying) {
      x = clamp(x + dx, -140, 154)
      z = clamp(z + dz, -177, 68)
    } else {
      ;[x, z, level] = walk(x, z, dx, dz, level, attempt)
      y = level + 1.67
    }
    room = level < 0 ? 'crypt' : level > 20 ? 'tower' : Math.abs(x) < 30 && z < 0 && z > -91 ? 'nave' : 'plaza'
    if (!target && select.value !== room) select.value = room
  }
  function draw() {
    if (events.signal.aborted || presenting) return
    if (renderer.draw(pose(), quality)) wake()
    const place = point === undefined ? room : 'ort/' + (point + 1)
    if (root.dataset.place !== place) root.dataset.place = place
    if (root.dataset.room !== room) {
      root.dataset.room = room
    }
    proximity()
    refine()
  }
  function frame(now: number) {
    request = 0
    const elapsed = last ? now - last : 16
    last = now
    const moving = keys.size || held.size || now < dragUntil
    if (keys.size || held.size) move(Math.min(60, elapsed) / 1000)
    const goal = moving ? governor.sample(elapsed) : 1
    const gap = goal - quality
    quality =
      Math.abs(gap) < 0.001 ? goal : quality + gap * (1 - Math.exp(-Math.min(80, elapsed) / (gap < 0 ? 90 : 130)))
    if (moving || quality !== goal) wake()
    else last = 0
    draw()
    if (!presenting) window.sagradaSample?.(x)
  }
  function wake() {
    if (!events.signal.aborted && !request) request = requestAnimationFrame(frame)
  }
  function reset() {
    keys.clear()
    held.clear()
    last = 0
  }
  select.onchange = async () => {
    reset()
    const value = select.value
    const index = value.startsWith('ort/') ? Number(value.slice(4)) - 1 : undefined
    const destination = index === undefined ? station(value as Room, reduced) : landmark(index)
    const next = destination.room
    const token = ++sequence
    target = token
    note.textContent = t[7]
    try {
      await loadDestination(next, index)
      if (target !== token) return
      looking = index !== undefined
      point = index
      ;({ room, x, y, z, yaw, pitch } = destination)
      flying = index !== undefined && index >= 8 && index <= 11
      level = flying ? 0 : y - 1.67
      if (Math.abs(level) < 0.0001) level = 0
      note.textContent = help
      draw()
    } catch {
      if (target === token) {
        select.value = room
        note.textContent = t[8]
      }
    } finally {
      if (target === token) {
        target = 0
        refine()
      }
    }
    canvas.focus()
  }
  let sequence = 0
  const detail = root.querySelector<HTMLButtonElement>('.detail')!
  function fallback() {
    const hash = room === 'tower' ? 'ort/14' : room === 'crypt' ? 'krypta' : mapLink(x, z).slice(1)
    location.assign('?qualitaet=leicht&lang=' + getLang() + '#' + hash)
  }
  root.onkeydown = (e) => {
    if (e.target === slider || e.target === select || e.altKey || e.metaKey || e.ctrlKey) return
    if (!directions.includes(e.code) && !/^Key[WASDIJKL]$/.test(e.code)) return
    e.preventDefault()
    if (/^Key[IK]$/.test(e.code)) looking = true
    keys.add(e.code)
    wake()
  }
  window.addEventListener('keyup', (e) => keys.delete(e.code), opts)
  window.addEventListener(
    'hashchange',
    () => {
      if (!location.hash || location.hash === '#krypta' || /^#ort\/(?:[1-9]|1[0-5])$/.test(location.hash)) {
        select.value = location.hash === '#krypta' ? 'crypt' : location.hash.slice(1) || 'plaza'
        select.dispatchEvent(new Event('change', { bubbles: true }))
      } else location.reload()
    },
    opts,
  )
  window.addEventListener('blur', reset, opts)
  window.addEventListener('resize', wake, opts)
  document.addEventListener(
    'visibilitychange',
    () => {
      reset()
      if (!document.hidden) wake()
    },
    opts,
  )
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
    dragUntil = performance.now() + 90
    yaw += (e.clientX - px) * 0.005
    pitch = clamp(pitch + (e.clientY - py) * 0.005, -1.28, 1.44)
    px = e.clientX
    py = e.clientY
    wake()
  }
  surface.addEventListener('webglcontextlost', () => location.replace('?modell=1&lang=' + getLang()), opts)
  document.body.append(root)
  draw()
  canvas.focus()
  performance.mark('walk-ready')
  if (!saving())
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        enabled = true
        refine()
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
      if (measuring) void import('./walkReport').then(m => m.offerWalk())
      if (!measuring && plan.automatic && !saving()) {
        const timer = setTimeout(() => {
          if (!governor.strained && !saving()) launch()
        }, plan.delay)
        events.signal.addEventListener('abort', () => clearTimeout(timer), { once: true })
      }
    },
    failed() {
      presenting = false
      wake()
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
    async prepareFrame(signal: AbortSignal) {
      while (!idle()) {
        signal.throwIfAborted()
        await new Promise((resolve) => setTimeout(resolve, 60))
      }
      signal.throwIfAborted()
      renderer.draw(pose(), 1)
      presenting = true
      return { ...pose(), revision, reduced }
    },
    unchanged(version: number) {
      if (idle() && revision === version) return true
      presenting = false
      draw()
      return false
    },
    finish() {
      observer?.disconnect()
      events.abort()
      cancelAnimationFrame(request)
      surface.dataset.world = 'lit'
      surface.classList.remove('streaming')
      root.remove()
    },
  }
}
export type QuickVisit = Exclude<Awaited<ReturnType<typeof quickWalk>>, false>
