// Opt-in on-device measurement. Count only frames submitted by the visit.
// No telemetry, persistent storage or blocking GPU readback.
declare global {
  interface Window {
    sagradaSample?: (x: number) => void
  }
}
export function offerWalk() {
  const button = document.createElement('button')
  button.id = 'measure-walk'
  button.type = 'button'
  button.style.cssText =
    'position:fixed;right:12px;top:32%;z-index:50;padding:12px 16px;border:1px solid #ffe5ab;border-radius:20px;background:#191610ee;color:#ffe5ab;font:600 14px/1.5 system-ui;white-space:pre-line'
  const de = document.documentElement.lang === 'de'
  const compact = document.querySelector<HTMLElement>('#quick-walk .look')
  const enter = document.querySelector<HTMLButtonElement>('#enter')!
  const arrival = document.querySelector<HTMLElement>('#arrival')!
  if (!compact && arrival.hidden) return
  button.textContent = de ? 'Messgang starten' : 'Start FPS walk'
  document.body.append(button)
  button.onclick = () => {
    const frames: number[] = []
    let lastX = 66
    function finish(success: boolean) {
      clearTimeout(timer)
      delete window.sagradaSample
      document.removeEventListener('visibilitychange', cancel)
      if (compact) window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }))
      else if (arrival.classList.contains('travelling')) enter.click()
      if (!success || frames.length < 2) {
        button.textContent = de ? 'Abgebrochen · Schließen' : 'Cancelled · Close'
      } else {
        const times = frames
          .slice(1)
          .map((t, i) => t - frames[i])
          .sort((a, b) => a - b)
        const percentile = (p: number) => times[Math.ceil(times.length * p) - 1].toFixed(1)
        button.textContent = [
          ((1000 * times.length) / (frames.at(-1)! - frames[0])).toFixed(1) + ' FPS',
          'P50  ' + percentile(0.5) + ' ms',
          'P95  ' + percentile(0.95) + ' ms',
          'P99  ' + percentile(0.99) + ' ms',
          '> 50 ms   ' + times.filter((t) => t > 50).length,
          de ? 'Schließen' : 'Close',
        ].join('\n')
        button.dataset.done = 'true'
      }
      button.onclick = () => button.remove()
    }
    function cancel() {
      finish(false)
    }
    const timer = setTimeout(cancel, 150000)
    document.addEventListener('visibilitychange', cancel)
    button.textContent = de ? 'Messung stoppen' : 'Stop measurement'
    button.onclick = cancel
    window.sagradaSample = (x) => {
      if ((!frames.length && x < 60) || x > lastX + 1) {
        cancel()
        return
      }
      frames.push(performance.now())
      lastX = x
      if (x <= (compact ? 0.25 : 0.001)) finish(true)
    }
    if (compact) {
      compact.focus()
      compact.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', bubbles: true }))
    } else enter.click()
  }
}
