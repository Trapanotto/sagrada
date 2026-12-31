import { MeshoptDecoder } from 'meshoptimizer/decoder'

/** Per node: vertex offset and length, index offset and length, vertex and index count. */
export interface Order { id: number; url: string; parts: number[][]; data?: ArrayBuffer }

const failed = (id: number) => self.postMessage({ id, failed: true })
self.onmessage = async ({ data: { id, url, parts, data } }: MessageEvent<Order>) => {
  // Gives up when nothing has arrived for a while, not when a slow line takes its time.
  const stop = new AbortController()
  let timer = 0
  const alive = () => { clearTimeout(timer); timer = self.setTimeout(() => stop.abort(), 15000) }
  try {
    alive()
    const response = data ? new Response(data) : await fetch(url, { signal: stop.signal })
    if (!response.ok || !response.body) return failed(id)
    const raw = new Uint8Array(await new Response(response.body.pipeThrough(new TransformStream({ transform(c, t) { alive(); t.enqueue(c) } })).pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
    await MeshoptDecoder.ready
    const out = parts.map(([vo, vl, io, il, nv, ni]) => {
      const v = new Uint8Array(nv * 16)
      const i = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni)
      if (nv) MeshoptDecoder.decodeVertexBuffer(v, nv, 16, raw.subarray(vo, vo + vl))
      if (ni) MeshoptDecoder.decodeIndexBuffer(new Uint8Array(i.buffer), ni, i.BYTES_PER_ELEMENT, raw.subarray(io, io + il))
      return { v, i }
    })
    self.postMessage({ id, out }, { transfer: out.flatMap(({ v, i }) => [v.buffer, i.buffer]) as Transferable[] })
  } catch {
    failed(id)
  } finally {
    clearTimeout(timer)
  }
}
