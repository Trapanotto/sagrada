import files from './walkFiles.json'
import { decode, type Part } from './engine/mesh'
export type { Part }

type Mesh = ReturnType<typeof decode>
// Only large layers need a worker. Keep the first frame independent of it.
// One worker services concurrent requests. Its outputs transfer without copies.
type Job = { resolve: (mesh: Mesh) => void; reject: (error: unknown) => void }
let worker: Worker | undefined
const jobs = new Map<Part, Job>()
let unsupported = false
function stop() {
  worker?.terminate()
  worker = undefined
  for (const job of jobs.values()) job.reject(Error('Mesh worker closed'))
  jobs.clear()
}
async function prepare(part: Part, data: ArrayBuffer, signal: AbortSignal) {
  if (!unsupported && files[part].indices >= 200000) {
    try {
      if (!worker) {
        worker = new Worker(new URL('./engine/mesh.worker.ts', import.meta.url), { type: 'module' })
        signal.addEventListener('abort', stop, { once: true })
        worker.onerror = (event) => {
          event.preventDefault()
          stop()
        }
        worker.onmessageerror = stop
        worker.onmessage = ({ data }: { data: { part: Part; mesh: Mesh } }) => {
          jobs.get(data.part)?.resolve(data.mesh)
          jobs.delete(data.part)
        }
      }
      const timeout = setTimeout(stop, 8000)
      return await new Promise<Mesh>((resolve, reject) => {
        jobs.set(part, { resolve, reject })
        // Retain compressed coordinates for recovery when workers are blocked.
        worker!.postMessage({ part, data })
      }).finally(() => clearTimeout(timeout))
    } catch {
      signal.throwIfAborted()
      unsupported = true
      stop()
    }
  }
  return decode(part, new Uint8Array(data))
}

export async function sector(part: Part, signal: AbortSignal, priority: RequestPriority, retry = true): Promise<ReturnType<typeof decode>> {
  const url = new URL('./pack/' + files[part].file, location.href).href
  let cache: Cache | undefined
  try {
    cache = await caches.open('sagrada-walk-1')
  } catch {}
  const early = part === 'plaza' ? await window.sagradaPlaza : undefined
  if (part === 'plaza') delete window.sagradaPlaza
  const cached = early ? early.cached && early.response : retry && await cache?.match(url).catch(() => undefined)
  const controller = new AbortController()
  const cancel = () => controller.abort()
  signal.throwIfAborted()
  signal.addEventListener('abort', cancel, { once: true })
  const timer = setTimeout(cancel, 20000)
  try {
    const response = early?.response ?? (cached || await fetch(url, { signal: controller.signal, priority }))
    if (!response.ok || !response.body) throw Error(part)
    const copy = !cached && cache ? response.clone() : undefined
    const data = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
    signal.throwIfAborted()
    const mesh = await prepare(part, data, signal)
    if (copy) void cache!.put(url, copy).catch(() => {})
    return mesh
  } catch (error) {
    if (!cached || signal.aborted) throw error
    await cache?.delete(url).catch(() => {})
    return sector(part, signal, priority, false)
  } finally {
    clearTimeout(timer)
    signal.removeEventListener('abort', cancel)
  }
}
