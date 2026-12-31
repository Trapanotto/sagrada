// The visible layer owns input until the new frame has actually reached the
// GPU. A resize, gesture or destination change invalidates an in-flight pose.
export function arrival(root: HTMLElement, signal: AbortSignal, busy: () => boolean) {
  const opts = { signal }
  const pointers = new Set<number>()
  let revision = 0
  let lastInput = -Infinity
  function changed() {
    revision++
    lastInput = performance.now()
  }
  root.addEventListener('pointerdown', e => {
    pointers.add(e.pointerId)
    changed()
  }, opts)
  for (const type of ['pointerup', 'pointercancel'] as const)
    window.addEventListener(type, e => {
      if (pointers.delete(e.pointerId)) changed()
    }, opts)
  window.addEventListener('blur', () => {
    pointers.clear()
    changed()
  }, opts)
  for (const type of ['keydown', 'keyup', 'change', 'focusin']) root.addEventListener(type, changed, opts)
  for (const type of ['resize', 'hashchange', 'visibilitychange']) window.addEventListener(type, changed, opts)

  const clear = () => !document.hidden && !pointers.size && !busy() && performance.now() - lastInput > 360
  return {
    changed,
    async capture(lifetime: AbortSignal) {
      while (!clear()) {
        lifetime.throwIfAborted()
        await new Promise(resolve => setTimeout(resolve, 60))
      }
      lifetime.throwIfAborted()
      return revision
    },
    valid: (version: number) => revision === version && clear(),
  }
}
