import sizes from './sizes.json'
import type { Meter } from './meter'

const size = (path: string) => (sizes as Record<string, number>)[path] ?? 0

/** Downloads the files of the visit. Unpacking happens in a thread of its own. */
export function depot(meter: Meter) {
  const base = new URL(import.meta.env.BASE_URL + 'pack/', location.href).href
  let worker: Worker | undefined
  type Order = { path: string; done: (data: ArrayBuffer) => void; failed: (e: Error) => void }
  const orders = new Map<string, Order>()
  const downloads = new AbortController()
  function close(error: Error = new DOMException('Loading stopped', 'AbortError')) {
    if (downloads.signal.aborted) return
    worker?.terminate()
    downloads.abort(error)
    // A pending portrait order also owns the lifetime of the sculpture workers.
    for (const { failed } of orders.values()) failed(error)
    orders.clear()
    early.clear()
    textures = undefined
  }
  const receive = ({ data: m }: MessageEvent<{ url: string; read?: number; data?: ArrayBuffer; error?: string }>) => {
    const order = orders.get(m.url)
    if (!order) return
    if (m.read) return meter.loaded(order.path, m.read)
    orders.delete(m.url)
    if (!orders.size) {
      worker?.terminate()
      worker = undefined
    }
    if (!m.data) return order.failed(Error(m.error))
    meter.loaded(order.path, size(order.path))
    order.done(m.data)
  }
  // These promises are consumed once. In particular do not retain the
  // uncompressed meshes or preview blobs for the lifetime of the visit.
  const early = new Map<string, Promise<ArrayBuffer>>()
  let textures: Promise<Map<string, Blob>> | undefined
  return {
    prime() {
      textures = this.previews()
      textures.catch(() => {})
      for (const path of ['../atelier/portraits.sgz', 'portal-preview.sgz', 'familia-preview.sgz', '../atelier/indirect.sgz', 'sky-preview.sgz']) {
        const pending = this.file(path, !path.startsWith('../atelier/'))
        pending.catch(() => {})
        early.set(path, pending)
      }
    },
    signal: downloads.signal,
    file(path: string, packed = true) {
      downloads.signal.throwIfAborted()
      const pending = early.get(path)
      if (pending) {
        early.delete(path)
        return pending
      }
      if (!worker) {
        worker = new Worker(new URL('./depot.worker.ts', import.meta.url), { type: 'module' })
        worker.onmessage = receive
        worker.onerror = e => close(Error(e.message || 'Hintergrundprozess nicht verfügbar'))
      }
      const active = worker
      meter.expect(path, size(path))
      const url = new URL(path, base).href
      return new Promise<ArrayBuffer>((done, failed) => {
        orders.set(url, { path, done, failed })
        active.postMessage({ url, packed })
      })
    },
    async previews(): Promise<Map<string, Blob>> {
      if (textures) {
        const pending = textures
        textures = undefined
        return pending
      }
      const path = 'textures.pack'
      meter.expect(path, size(path))
      const response = await fetch(base + path, { signal: downloads.signal })
      if (!response.ok) throw Error(response.status + ' ' + path)
      const bytes = await response.arrayBuffer()
      const view = new DataView(bytes)
      const images = new Map<string, Blob>()
      for (let at = 0; at < bytes.byteLength;) {
        const length = view.getUint8(at)
        const count = view.getUint32(at + 1, true)
        at += 5
        const name = new TextDecoder().decode(new Uint8Array(bytes, at, length))
        at += length
        images.set(name, new Blob([new Uint8Array(bytes, at, count)], { type: 'image/webp' }))
        at += count
      }
      meter.loaded(path, size(path))
      return images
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
