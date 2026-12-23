import { unpack } from './unpack'

const port = self as unknown as {
  onmessage: (e: MessageEvent<{ url: string; packed: boolean }>) => void
  postMessage(message: unknown, transfer?: Transferable[]): void
}
port.onmessage = async ({ data: { url, packed } }) => {
  try {
    const response = await fetch(url)
    if (!response.ok || !response.body) throw Error(response.status + ' ' + url)
    let last = 0,
      read = 0
    const counted = response.body.pipeThrough(
      new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>({
        transform(chunk, out) {
          read += chunk.byteLength
          if (read - last > 150000) port.postMessage({ url, read: (last = read) })
          out.enqueue(chunk)
        },
      }),
    )
    const raw = await new Response(counted.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
    const data = packed ? unpack(raw) : raw
    port.postMessage({ url, data }, [data])
  } catch (error) {
    port.postMessage({ url, error: String(error) })
  }
}
