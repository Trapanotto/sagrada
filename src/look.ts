interface LookControls {
  focus(): void
  turn(dx: number, dy: number): void
  capture(active: boolean): void
  fallback(): void
  fov(): number
  zoom(fov: number): void
}

/** Pointer lock delivers relative mouse motion even at a screen edge.
 * Keep a separate drag path for touch, pens and denied mouse capture. */
export function mouseLook(canvas: HTMLCanvasElement, controls: LookControls) {
  let drag: number | undefined
  // Fingers on the picture. The walking pad has its own.
  const fingers = new Map<number, { x: number; y: number }>()
  let pinch = 0
  const gap = () => {
    const [a, b] = [...fingers.values()]
    return Math.hypot(a.x - b.x, a.y - b.y)
  }
  let requested = false
  let active = false

  function release() {
    requested = false
    if (drag !== undefined && canvas.hasPointerCapture(drag)) canvas.releasePointerCapture(drag)
    drag = undefined
    fingers.clear()
    if (document.pointerLockElement === canvas) document.exitPointerLock()
  }

  function grab() {
    if (active || requested) return
    requested = true
    try {
      // Some browsers only dispatch events and return no promise.
      if (canvas.requestPointerLock) canvas.requestPointerLock()?.catch(denied)
      else denied()
    } catch {
      denied()
    }
  }

  function denied() {
    if (!requested) return
    requested = false
    controls.fallback()
  }

  // Escape may be consumed by the browser. Use the actual lock state for
  // leaving first person, including focus loss and browser-initiated unlocks.
  document.addEventListener('pointerlockchange', () => {
    const locked = document.pointerLockElement === canvas
    if (locked && !requested) {
      // A menu may have opened while the browser was asking for permission.
      release()
      return
    }
    requested = false
    if (active === locked) return
    active = locked
    drag = undefined
    controls.capture(locked)
  })
  document.addEventListener('pointerlockerror', denied)

  // The scene uses pointer events. A synthetic mouse click after a touch can
  // otherwise hit a toolbar button that appeared under the finger on wake.
  canvas.addEventListener('touchend', (event) => {
    if (event.cancelable) event.preventDefault()
  }, { passive: false })
  canvas.onpointerdown = (event) => {
    if (event.pointerType === 'touch') {
      if (fingers.size > 1) return
      canvas.setPointerCapture(event.pointerId)
      fingers.set(event.pointerId, { x: event.clientX, y: event.clientY })
      // Anchor both fingers to the initial view. Separate pointer events can
      // briefly hit a zoom limit even when the fingers move in parallel.
      if (fingers.size === 2) pinch = gap() * controls.fov()
      controls.focus()
      return
    }
    if (active || !event.isPrimary || event.button !== 0) return
    canvas.focus()
    controls.focus()
    drag = event.pointerId
    canvas.setPointerCapture(drag)
    if (event.pointerType === 'mouse') grab()
  }
  canvas.onlostpointercapture = (event) => {
    fingers.delete(event.pointerId)
    if (event.pointerId === drag) drag = undefined
  }
  canvas.onpointermove = (event) => {
    // Not every phone reports movementX, so measure the way here.
    const finger = fingers.get(event.pointerId)
    if (finger) {
      const dx = event.clientX - finger.x,
        dy = event.clientY - finger.y
      finger.x = event.clientX
      finger.y = event.clientY
      if (fingers.size === 2) {
        const distance = gap()
        if (distance && pinch) controls.zoom(pinch / distance)
        else if (distance) pinch = distance * controls.fov()
      } else if (dx || dy) controls.turn(1.7 * dx, 1.7 * dy)
      return
    }
    if (!active && event.pointerId === drag && (event.movementX || event.movementY))
      controls.turn(event.movementX, event.movementY)
  }
  document.addEventListener('mousemove', (event) => {
    if (active && document.pointerLockElement === canvas && (event.movementX || event.movementY))
      controls.turn(event.movementX, event.movementY)
  })
  canvas.addEventListener('webglcontextlost', release)
  return {
    release,
    /** Take the mouse without a click on the picture. Only works right after some other click or key. */
    grab,
    get locked() {
      return active
    },
  }
}
