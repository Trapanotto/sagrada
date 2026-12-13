interface LookControls {
  focus(): void
  turn(dx: number, dy: number): void
  capture(active: boolean): void
  fallback(): void
}

/** Pointer lock delivers relative mouse motion even at a screen edge.
 * Keep a separate drag path for touch, pens and denied mouse capture. */
export function mouseLook(canvas: HTMLCanvasElement, controls: LookControls) {
  let drag: number | undefined
  let requested = false
  let active = false

  function release() {
    requested = false
    if (drag !== undefined && canvas.hasPointerCapture(drag)) canvas.releasePointerCapture(drag)
    drag = undefined
    if (document.pointerLockElement === canvas) document.exitPointerLock()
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

  canvas.onpointerdown = (event) => {
    if (active || !event.isPrimary || event.button !== 0) return
    canvas.focus()
    controls.focus()
    drag = event.pointerId
    canvas.setPointerCapture(drag)
    if (event.pointerType !== 'mouse' || requested) return
    requested = true
    try {
      // Some browsers only dispatch events and return no promise.
      if (canvas.requestPointerLock) canvas.requestPointerLock()?.catch(denied)
      else denied()
    } catch {
      denied()
    }
  }
  canvas.onlostpointercapture = (event) => {
    if (event.pointerId === drag) drag = undefined
  }
  canvas.onpointermove = (event) => {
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
    get locked() {
      return active
    },
  }
}
