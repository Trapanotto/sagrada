/** Run the same construction stages synchronously for captures and geometry tests. */
export function buildNow<T>(parts: Generator<void, T>): T {
  let result = parts.next()
  while (!result.done) result = parts.next()
  return result.value
}

/** Allow input and worker deliveries without waiting a full frame per block. */
export async function buildInSlices<T>(parts: Generator<void, T>, signal: AbortSignal): Promise<T> {
  signal.throwIfAborted()
  const scheduler = (globalThis as { scheduler?: { yield?: () => Promise<void> } }).scheduler
  const budget = typeof document !== 'undefined' && document.getElementById('quick-walk') ? 6 : 24
  let deadline = performance.now() + budget
  for (;;) {
    const result = parts.next()
    if (result.done) return result.value
    if (performance.now() < deadline) continue
    await (scheduler?.yield?.() ?? new Promise<void>(resolve => setTimeout(resolve, 0)))
    signal.throwIfAborted()
    deadline = performance.now() + budget
  }
}
