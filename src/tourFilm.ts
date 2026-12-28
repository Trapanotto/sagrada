import { Euler, Quaternion, Vector3, type PerspectiveCamera } from 'three'
import { uiText } from './i18n'
import { minFov } from './route'
import type { Walk } from './walks'

// Pan and tilt in fractions of the vertical field, lens contraction, lateral track in metres.
// Only open views have a track. In confined spaces the camera pivots on the station itself.
type Shot = [number, number, number, number]
const shots: Record<string, Shot> = {
  0: [0.045, 0.065, 0.18, 0],
  1: [-0.035, 0.092, 0.22, 0],
  2: [0, 0.03, 0.19, 0],
  3: [0, 0.045, 0.25, 0],
  4: [0.045, 0.08, 0.14, 0],
  5: [0.03, 0.09, 0.12, -2],
  6: [-0.025, 0.08, 0.14, 1.6],
  7: [0, 0.095, 0.19, 0.66],
  8: [0.048, 0.035, 0.15, 1.2],
  9: [-0.04, 0.065, 0.12, 0],
  10: [0.03, -0.052, 0.18, -6],
  12: [-0.07, -0.04, 0.11, 0],
  13: [0.046, 0.036, 0.14, 0],
  14: [0, 0.115, 0.09, 0],
  '#harfe': [-0.015, 0.048, 0.21, 0],
  '#mantel': [0.022, -0.055, 0.18, 0],
  '#modell': [-0.052, -0.024, 0.12, 0],
  '#vierungsblick': [0.042, 0, 0.16, 0],
  '#baldachin': [0, 0.028, 0.23, 0],
}
const duration = 15
const ease = (t: number) => t * t * (3 - 2 * t)

export function filmPose(camera: PerspectiveCamera, place: number | string) {
  const origin = camera.position.clone()
  const orientation = camera.quaternion.clone()
  const right = new Vector3(1, 0, 0).applyQuaternion(orientation)
  const rotation = new Quaternion()
  const angles = new Euler(0, 0, 0, 'YXZ')
  const [pan, tilt, zoom, track] = shots[place] ?? [0.025, 0.028, 0.15, 0]
  let lens = camera.fov
  return (fraction: number, newLens?: number) => {
    if (newLens !== undefined) lens = newLens
    const t = ease(Math.max(0, Math.min(1, fraction)))
    const field = (t * lens * Math.PI) / 180
    angles.set(tilt * field, pan * field * Math.min(1, camera.aspect), 0)
    camera.quaternion.copy(orientation).multiply(rotation.setFromEuler(angles))
    camera.position.copy(origin).addScaledVector(right, track * t)
    camera.fov = lens - Math.min(lens * zoom, Math.max(0, lens - minFov)) * t
    camera.updateProjectionMatrix()
  }
}

export function tourFilm(
  camera: PerspectiveCamera,
  signal: AbortSignal,
  host: {
    steady: () => boolean
    visit: (trip: Walk, index: number) => { name: string; title: string; note: string }
    restore: () => void
    redraw: () => void
  },
) {
  const root = document.querySelector<HTMLElement>('#film')!
  const get = (id: string) => root.querySelector<HTMLButtonElement>('#film-' + id)!
  const previous = get('previous'),
    next = get('next'),
    toggle = get('toggle'),
    exit = get('exit')
  const shade = root.querySelector<HTMLElement>('.film-shade')!
  const bar = root.querySelector<HTMLElement>('.film-track i')!
  let trip: Walk | undefined
  let index = 0,
    seconds = 0,
    paused = false
  let pose: ReturnType<typeof filmPose> | undefined

  function pause(value: boolean) {
    paused = value
    toggle.textContent = paused ? '▶' : 'Ⅱ'
    toggle.ariaLabel = toggle.title = paused ? uiText().resumeWalk : uiText().pause
  }
  function paint(lens?: number) {
    if (!trip) return
    const steady = host.steady()
    if (!steady || lens !== undefined) {
      pose?.(steady ? 0 : seconds / duration, lens)
      host.redraw()
    }
    const remaining = duration - seconds
    const edge = Math.min(seconds, index + 1 === trip.stops.length ? duration : remaining)
    shade.style.opacity = steady || paused ? '0' : String(1 - ease(Math.min(1, edge / 0.75)))
    bar.style.transform = 'scaleX(' + (index + seconds / duration) / trip.stops.length + ')'
  }
  function cut(i: number) {
    if (!trip || i < 0) return
    if (i >= trip.stops.length) return close()
    const focus = document.activeElement
    index = i
    seconds = 0
    const { name, title, note } = host.visit(trip, i)
    pose = filmPose(camera, trip.stops[i].place)
    root.querySelector('small')!.textContent = name + '  ·  ' + (i + 1) + ' / ' + trip.stops.length
    root.querySelector('h2')!.textContent = title
    root.querySelector('p')!.textContent = note
    const u = uiText()
    previous.disabled = !i
    previous.ariaLabel = previous.title = u.backAria
    next.ariaLabel = next.title = i + 1 === trip.stops.length ? u.finishAria : u.nextAria
    next.textContent = i + 1 === trip.stops.length ? '✓' : '→'
    exit.ariaLabel = exit.title = u.close
    paint()
    if (focus instanceof HTMLButtonElement && root.contains(focus) && !focus.disabled) focus.focus()
    else toggle.focus({ preventScroll: true })
  }
  function close() {
    if (!trip) return
    trip = undefined
    pose?.(0)
    pose = undefined
    root.hidden = true
    host.restore()
  }
  function hold() {
    if (!trip) return
    pause(true)
    paint()
  }
  toggle.onclick = () => {
    pause(!paused)
    paint()
  }
  previous.onclick = () => cut(index - 1)
  next.onclick = () => cut(index + 1)
  exit.onclick = close
  addEventListener('blur', hold, { signal })
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) hold()
    },
    { signal },
  )
  signal.addEventListener('abort', close, { once: true })
  return {
    get active() {
      return !!trip
    },
    start(walk: Walk) {
      trip = walk
      root.hidden = false
      pause(false)
      cut(0)
    },
    close,
    resize: paint,
    motionChanged() {
      if (trip) {
        pose?.(0)
        paint()
        host.redraw()
      }
    },
    frame(dt: number) {
      if (!trip || paused || document.hidden) return
      seconds += dt
      if (seconds >= duration) cut(index + 1)
      else paint()
    },
    key(e: KeyboardEvent) {
      if (e.ctrlKey || !['Escape', 'Space', 'ArrowLeft', 'ArrowRight'].includes(e.code)) return
      e.preventDefault()
      if (e.repeat) return
      if (e.code === 'Escape') close()
      if (e.code === 'Space') toggle.click()
      if (e.code === 'ArrowLeft') previous.click()
      if (e.code === 'ArrowRight') next.click()
    },
  }
}
