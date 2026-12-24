/** Position of the thumb on the walking pad, each axis from -1 to 1. Up is forward. */
export interface Thumb {
  side: number
  forward: number
  /** 1 = rise, -1 = sink, only while flying. */
  climb: number
}

/** A walking pad for one thumb, so that the other hand can look around. */
export function walkingPad(parent: HTMLElement, begin: () => void, hop: () => void) {
  const thumb: Thumb = { side: 0, forward: 0, climb: 0 }
  const pad = document.createElement('div')
  pad.id = 'pad'
  pad.setAttribute('aria-hidden', 'true')
  const knob = document.createElement('span')
  pad.append(knob)
  let finger: number | undefined
  function place(e: PointerEvent) {
    const box = pad.getBoundingClientRect()
    const reach = box.width * 0.36
    let x = (e.clientX - box.left - box.width / 2) / reach,
      y = (e.clientY - box.top - box.height / 2) / reach
    const far = Math.max(1, Math.hypot(x, y))
    x /= far
    y /= far
    knob.style.transform = `translate(${x * reach}px,${y * reach}px)`
    // Ignore a resting thumb, then start gently.
    const size = Math.hypot(x, y)
    const strength = size < 0.12 ? 0 : (size - 0.12) / 0.88 / size
    thumb.side = x * strength
    thumb.forward = -y * strength
  }
  function release() {
    finger = undefined
    thumb.side = thumb.forward = 0
    knob.style.transform = ''
  }
  pad.onpointerdown = (e) => {
    if (finger !== undefined) return
    e.preventDefault()
    finger = e.pointerId
    pad.setPointerCapture(finger)
    begin()
    place(e)
  }
  pad.onpointermove = (e) => {
    if (e.pointerId === finger) place(e)
  }
  pad.onlostpointercapture = pad.onpointercancel = pad.onpointerup = (e) => {
    if (e.pointerId === finger) release()
  }
  const climb = document.createElement('div')
  climb.id = 'climb'
  climb.hidden = true
  for (const [text, label, value] of [
    ['↑', 'Steigen', 1],
    ['↓', 'Sinken', -1],
  ] as const) {
    const b = document.createElement('button')
    b.textContent = text
    b.setAttribute('aria-label', label)
    b.onpointerdown = (e) => {
      b.setPointerCapture(e.pointerId)
      begin()
      thumb.climb = value
    }
    b.onlostpointercapture = b.onpointercancel = b.onpointerup = () => (thumb.climb = 0)
    climb.append(b)
  }
  // The same corner holds the hop while walking and the two arrows while flying.
  const jump = document.createElement('button')
  jump.id = 'jump'
  jump.textContent = '⤒'
  jump.setAttribute('aria-label', 'Hüpfen')
  jump.onpointerdown = (e) => {
    e.preventDefault()
    hop()
  }
  jump.onclick = (e) => {
    // Keyboards and screen readers send a click without a pointer.
    if (!e.detail) hop()
  }
  parent.append(pad, climb, jump)
  return {
    thumb,
    get active() {
      return !!(thumb.side || thumb.forward || thumb.climb)
    },
    flying(on: boolean) {
      climb.hidden = !on
      jump.hidden = on
      if (!on) thumb.climb = 0
    },
    release() {
      if (finger !== undefined && pad.hasPointerCapture(finger)) pad.releasePointerCapture(finger)
      release()
      thumb.climb = 0
    },
  }
}
