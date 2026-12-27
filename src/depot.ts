import sizes from './sizes.json'
import type { Meter } from './meter'

const size = (path: string) => (sizes as Record<string, number>)[path] ?? 0

/** Downloads the files of the visit. Unpacking happens in a thread of its own. */
export function depot(meter: Meter) {
  const base = new URL(import.meta.env.BASE_URL + 'pack/', location.href).href
  const worker = new Worker(new URL('./depot.worker.ts', import.meta.url), { type: 'module' })
  type Order = { path: string; done: (data: ArrayBuffer) => void; failed: (e: Error) => void }
  const orders = new Map<string, Order>()
  const downloads = new AbortController()
  function close(error: Error = new DOMException('Loading stopped', 'AbortError')) {
    if (downloads.signal.aborted) return
    worker.terminate()
    downloads.abort(error)
    // A pending portrait order also owns the lifetime of the sculpture workers.
    for (const { failed } of orders.values()) failed(error)
    orders.clear()
  }
  worker.onmessage = ({ data: m }: MessageEvent<{ url: string; read?: number; data?: ArrayBuffer; error?: string }>) => {
    const order = orders.get(m.url)
    if (!order) return
    if (m.read) return meter.loaded(order.path, m.read)
    orders.delete(m.url)
    if (!m.data) return order.failed(Error(m.error))
    meter.loaded(order.path, size(order.path))
    order.done(m.data)
  }
  worker.onerror = (e) => close(Error(e.message || 'Hintergrundprozess nicht verfügbar'))
  return {
    signal: downloads.signal,
    file(path: string, packed = true) {
      meter.expect(path, size(path))
      const url = new URL(path, base).href
      return new Promise<ArrayBuffer>((done, failed) => {
        orders.set(url, { path, done, failed })
        worker.postMessage({ url, packed })
      })
    },
    /** A picture, decoded and turned the way WebGL expects it. */
    async image(path: string, counted = true) {
      if (counted) meter.expect(path, size(path))
      const response = await fetch(base + path, { signal: downloads.signal })
      if (!response.ok) throw Error(response.status + ' ' + path)
      const image = await createImageBitmap(await response.blob(), {
        imageOrientation: 'flipY',
        premultiplyAlpha: 'none',
        colorSpaceConversion: 'none',
      })
      if (counted) meter.loaded(path, size(path))
      return image
    },
    close,
  }
}
export type Depot = ReturnType<typeof depot>
