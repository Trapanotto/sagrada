import { Vector3, type PerspectiveCamera } from 'three'
import { enclosure } from './footfall'
import { uiText } from './i18n'

type Subject = { hash: string; el: HTMLButtonElement; target: number[]; eye: number[]; deck: number }

/** Project catalogue subjects only while the camera is stationary in the open directory. */
export function sights(camera: PerspectiveCamera, subjects: (direct: boolean) => Subject[], redraw: () => void) {
  const find = (id: string) => document.getElementById(id)!
  const dialog = find('places').closest('dialog')!
  const section = find('sights')
  const toggle = find('sight-toggle')
  const pins = find('sight-pins')
  const jump = find('sight-open')
  const caption = find('sight-caption')
  let direct = false
  let selected = ''
  let scroll = 0
  const zoom = find('sight-zoom')
  const optics = find('sight-optics')
  const scales = [...optics.querySelectorAll<HTMLButtonElement>('[data-scale]')]
  const rotation = camera.quaternion.clone()
  let baseFov = 0
  let factor = 2
  let subject: Subject | undefined
  let sequence: Subject[] = []
  const previous = find('sight-prev')
  const next = find('sight-next')
  const name = (s: Subject) => s.el.title || s.el.textContent!

  function describe(item: Subject) {
    const index = sequence.indexOf(item)
    const n = sequence.length
    const u = uiText()
    find('sight-name').textContent = name(item)
    find('sight-count').textContent = (index + 1) + ' / ' + n
    previous.hidden = next.hidden = n < 2
    previous.ariaLabel = previous.title = u.previousSubject + ' · ' + name(sequence[(index + n - 1) % n])
    next.ariaLabel = next.title = u.nextSubject + ' · ' + name(sequence[(index + 1) % n])
  }
  function inspect(item: Subject) {
    subject = item
    selected = item.hash
    find('sight-message').hidden = true
    camera.lookAt(new Vector3().fromArray(item.target))
    describe(item)
    redraw()
  }
  function browse(delta: number) {
    if (!subject || sequence.length < 2) return
    inspect(sequence[(sequence.indexOf(subject) + delta + sequence.length) % sequence.length])
  }
  previous.onclick = () => browse(-1)
  next.onclick = () => browse(1)
  function key(event: KeyboardEvent) {
    if (!subject || event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return
    switch (event.key) {
      case '+': setScale(factor * 2); break
      case '-': setScale(factor / 2); break
      case 'ArrowLeft': browse(-1); break
      case 'ArrowRight': browse(1); break
      case 'Home': inspect(sequence[0]); break
      case 'End': inspect(sequence[sequence.length - 1]); break
      default: return
    }
    event.preventDefault()
  }

  const lens = (fov: number, scale: number) => Math.atan(Math.tan(fov * Math.PI / 360) / scale) * 360 / Math.PI
  function magnify(scale: number) {
    if (!subject) return
    // Saved binocular views can themselves be inspected. Keep every resulting
    // lens within the one-degree minimum supported by imported tours.
    for (const b of scales) b.disabled = lens(baseFov, Number(b.dataset.scale)) < 1
    factor = lens(baseFov, scale) >= 1 ? scale : 2
    camera.fov = lens(baseFov, factor)
    camera.updateProjectionMatrix()
    scales.forEach(b => { b.ariaPressed = String(Number(b.dataset.scale) === factor) })
    redraw()
  }
  function setScale(scale: number) {
    if (scale !== factor && scales.some(b => !b.disabled && Number(b.dataset.scale) === scale)) magnify(scale)
  }
  const resetGesture = sightGestures(find('sight-gesture'), browse, () => factor, setScale)
  for (const b of scales) b.onclick = () => magnify(Number(b.dataset.scale))
  zoom.onclick = () => {
    const item = sequence.find(s => s.hash === selected)
    if (!item || subject) return
    rotation.copy(camera.quaternion)
    baseFov = camera.fov
    subject = item
    camera.lookAt(new Vector3().fromArray(item.target))
    pins.hidden = find('sight-info').hidden = true
    optics.hidden = false
    magnify(2)
    label()
    scales[0].focus()
  }
  function restore() {
    if (!subject) return false
    resetGesture()
    subject = undefined
    camera.quaternion.copy(rotation)
    camera.fov = baseFov
    camera.updateProjectionMatrix()
    optics.hidden = true
    find('sight-message').hidden = true
    pins.hidden = find('sight-info').hidden = false
    redraw()
    return true
  }
  function resized(stationLens?: number) {
    if (!subject) return draw()
    resetGesture()
    if (stationLens !== undefined) baseFov = stationLens
    magnify(factor)
  }

  function draw() {
    if (section.hidden || !dialog.open || subject) return
    const u = uiText()
    const point = new Vector3()
    camera.updateMatrixWorld()
    const origin = camera.position
    const inside = enclosure(origin.x, origin.y, origin.z) >= .5
    const candidates = subjects(direct).flatMap(item => {
      const { hash, el, target, eye, deck } = item
      // Separate interior studies from exterior views. Outside, reject directions
      // that pass through the bulk of the nave, without reading GPU depth.
      if (!deck && inside !== (enclosure(eye[0], eye[1], eye[2]) >= .5)) return []
      if (!deck && !inside) {
        for (let i = 1; i < 8; i++) {
          point.fromArray(target).lerp(origin, i / 8)
          if (enclosure(point.x, point.y, point.z) > .8) return []
        }
      }
      point.fromArray(target)
      const distance = point.distanceTo(camera.position)
      if (distance > 130 || distance < .2) return []
      point.project(camera)
      const x = (1 + point.x) * innerWidth / 2
      const y = (1 - point.y) * innerHeight / 2
      if (point.z < -1 || point.z > 1 || x < 26 || x > innerWidth - 26 || y < 84 || y > innerHeight - 110) return []
      return [{ x, y, distance, hash, el, label: name(item), item }]
    }).sort((a, b) => a.distance - b.distance)
    // Keep the inspected detail selectable even when another marker would cover it.
    const visible = candidates.filter(item => item.hash === selected)
    for (const item of candidates) {
      if (visible.every(p => Math.hypot(item.x - p.x, item.y - p.y) >= 48)) visible.push(item)
      if (visible.length === 8) break
    }
    // Start with the most central of the separated markers.
    const centre = (p: typeof visible[number]) => Math.hypot(p.x - innerWidth / 2, p.y - innerHeight / 2)
    visible.sort((a, b) => centre(a) - centre(b))
    // The finder can show more subjects than can fit as touch targets. Keep the
    // original field of view and group nearby details behind each numbered pin.
    const gap = (a: typeof candidates[number], b: typeof candidates[number]) => Math.hypot(a.x - b.x, a.y - b.y)
    const groups = visible.map(() => [] as typeof candidates)
    for (const item of candidates) {
      const nearest = visible.reduce((best, pin) => gap(item, pin) < gap(item, best) ? pin : best)
      groups[visible.indexOf(nearest)].push(item)
    }
    sequence = groups.flatMap((items, i) =>
      items.sort((a, b) => gap(a, visible[i]) - gap(b, visible[i])).map(c => c.item))
    const focused = pins.contains(document.activeElement)
    const buttons = visible.map(({ x, y, label, hash }, i) => {
      const pin = document.createElement('button')
      pin.textContent = String(i + 1)
      pin.dataset.hash = hash
      pin.style.left = x + 'px'
      pin.style.top = y + 'px'
      pin.title = label
      pin.ariaLabel = pin.textContent + ' · ' + label
      pin.onclick = () => select(i)
      return pin
    })
    function select(i: number) {
      const item = visible[i]
      selected = item.hash
      buttons.forEach((b, j) => {
        b.ariaPressed = String(j === i)
        b.tabIndex = j === i ? 0 : -1
      })
      caption.textContent = (i + 1) + ' · ' + item.label + ' · ' + Math.round(item.distance) + ' m'
      zoom.ariaLabel = u.binoculars + ' · ' + item.label
      jump.ariaLabel = u.openView + ' · ' + item.label
      jump.onclick = () => item.el.click()
    }
    pins.replaceChildren(...buttons)
    jump.hidden = !visible.length
    zoom.hidden = !visible.length || lens(camera.fov, 2) < 1
    if (!visible.length) {
      caption.textContent = u.noSights
      if (focused) find('sight-back').focus()
      return
    }
    const index = Math.max(0, visible.findIndex(v => v.hash === selected))
    select(index)
    if (focused) buttons[index].focus()
    pins.onkeydown = event => {
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return
      event.preventDefault()
      const delta = ['ArrowLeft', 'ArrowUp'].includes(event.key) ? -1 : 1
      const next = (visible.findIndex(v => v.hash === selected) + delta + visible.length) % visible.length
      select(next)
      buttons[next].focus()
    }
  }
  function back() {
    if (section.hidden) return false
    if (restore()) {
      label()
      if (zoom.hidden) find('sight-back').focus()
      else zoom.focus()
      return true
    }
    if (direct) {
      dialog.close()
      return true
    }
    section.hidden = true
    find('places').hidden = false
    dialog.setAttribute('aria-labelledby', 'places-title')
    toggle.focus({ preventScroll: true })
    dialog.scrollTop = scroll
    return true
  }
  toggle.onclick = () => open(false)
  function open(shortcut: boolean, magnified = false) {
    direct = shortcut
    scroll = dialog.scrollTop
    selected = ''
    find('places').hidden = true
    section.hidden = false
    dialog.setAttribute('aria-labelledby', 'sight-title')
    dialog.scrollTop = 0
    label()
    if (magnified && !zoom.hidden) return zoom.click()
    const first = pins.querySelector<HTMLButtonElement>('[tabindex="0"]')
    ;(first ?? find('sight-back')).focus()
  }
  find('sight-back').onclick = back
  function label() {
    const u = uiText()
    toggle.textContent = find('sight-title').textContent = u.sights
    find('sight-back').ariaLabel = subject ? u.sights : u.sights + ' · ' + (direct ? u.close : u.nearby)
    find('open-sights').ariaLabel = u.sights + ' · ' + u.binoculars
    find('open-sights').title = u.sights + ' (Y) · ' + u.binoculars + ' (⇧Y)'
    zoom.title = u.binoculars
    find('sight-save').title = u.saveView
    find('sight-save').ariaLabel = u.saveView
    optics.querySelector('[role=group]')!.ariaLabel = u.binoculars
    if (subject) describe(subject)
    pins.ariaLabel = u.sights
    jump.textContent = u.openView
    draw()
  }
  return {
    resized, label, back, restore, open, key,
    get bookmarkName() {
      return subject ? name(subject) + ' · ' + factor + '×' : undefined
    },
    get photoName() {
      return subject ? name(subject) + '-' + factor + 'x' : undefined
    },
  }
}

/** Keep touch gestures on the picture, separate from the camera and photo buttons. */
function sightGestures(
  area: HTMLElement, browse: (delta: number) => void,
  scale: () => number, setScale: (value: number) => void,
) {
  const points = new Map<number, { x: number; y: number }>()
  let swipe: { x: number; y: number } | undefined
  let pinch: { span: number; scale: number } | undefined
  function reset() {
    points.clear()
    swipe = pinch = undefined
  }
  function span() {
    const [a, b] = points.values()
    return Math.hypot(a.x - b.x, a.y - b.y)
  }
  area.onpointerdown = e => {
    if (e.button !== 0) return
    area.setPointerCapture(e.pointerId)
    const point = { x: e.clientX, y: e.clientY }
    points.set(e.pointerId, point)
    swipe = points.size === 1 ? { ...point } : undefined
    pinch = points.size === 2 ? { span: Math.max(20, span()), scale: scale() } : undefined
  }
  area.onpointermove = e => {
    const p = points.get(e.pointerId)
    if (!p) return
    p.x = e.clientX
    p.y = e.clientY
    if (!pinch) return
    // Compare with the starting span, so an overshoot at either limit is reversible.
    const ratio = span() / pinch.span
    const steps = ratio > 1.4 ? 1 : ratio < .7 ? -1 : 0
    setScale(Math.min(8, Math.max(2, pinch.scale * 2 ** steps)))
  }
  area.onpointerup = e => {
    if (!points.delete(e.pointerId)) return
    // The remaining finger must lift before another swipe can begin.
    const start = swipe
    swipe = pinch = undefined
    if (!start) return
    const dx = e.clientX - start.x
    const dy = e.clientY - start.y
    if (Math.abs(dx) >= 44 && Math.abs(dx) > Math.abs(dy) * 1.5) browse(dx < 0 ? 1 : -1)
  }
  area.onpointercancel = reset
  area.onlostpointercapture = e => { if (points.has(e.pointerId)) reset() }
  return reset
}
