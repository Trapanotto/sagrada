import { uiText } from './i18n'

/** One timer for the visible public tour. Manual exploration always takes priority. */
export function tourPlayback(signal: AbortSignal, speaking: () => boolean, advance: (restart: boolean) => void) {
  const button = document.querySelector<HTMLButtonElement>('#auto-tour')!
  const ring = button.querySelector('circle')!
  const seconds = 15
  let timer: number | undefined
  let last = false
  let elapsed = 0

  function stop() {
    if (timer === undefined) return
    clearInterval(timer)
    timer = undefined
    button.ariaPressed = 'false'
  }
  function move(restart: boolean) {
    const focused = document.activeElement === button
    advance(restart)
    if (focused && !button.hidden) button.focus({ preventScroll: true })
  }
  function reset() {
    elapsed = 0
    ring.style.strokeDashoffset = '0'
  }
  function tick() {
    if (document.hidden || signal.aborted) return stop()
    if (elapsed < seconds) {
      elapsed++
      ring.style.strokeDashoffset = String(elapsed)
    }
    if (elapsed < seconds || speaking()) return
    reset()
    move(false)
  }
  button.onclick = () => {
    if (timer !== undefined) return stop()
    if (button.hidden || document.hidden || signal.aborted) return
    if (last) move(true)
    reset()
    button.ariaPressed = 'true'
    timer = window.setInterval(tick, 1000)
  }
  function interrupt(event: Event) {
    if (timer === undefined) return
    if (event instanceof KeyboardEvent) {
      if (event.code === 'KeyU' || event.key === 'Tab') return
      if (event.key !== 'Enter' && event.key !== ' ') return stop()
    }
    if (event.target instanceof Element && event.target.closest('#auto-tour, #narrate')) return
    stop()
  }
  for (const type of ['pointerdown', 'keydown', 'click'])
    addEventListener(type, interrupt, { capture: true, signal })
  addEventListener('wheel', stop, { passive: true, signal })
  addEventListener('pagehide', stop, { signal })
  signal.addEventListener('abort', stop, { once: true })
  return {
    stop,
    get playing() { return timer !== undefined },
    update(visible: boolean, end: boolean) {
      if (!visible || end) stop()
      button.hidden = !visible
      if (!visible) return
      last = end
      button.title = end ? uiText().restartTour : uiText().autoTour
      button.setAttribute('aria-label', button.title)
    },
  }
}
