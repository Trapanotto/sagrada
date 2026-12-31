/** A file of public/atelier, or its contents once the depot has unpacked them. */
export type Source = Response | ArrayBuffer

export async function contents(source: Source, missing: string) {
  if (source instanceof ArrayBuffer) return source
  if (!source.ok || !source.body) throw Error(missing)
  return new Response(source.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
}

/** Undo the filter of scripts/pack.mjs. Returns the original file, byte for byte. */
export function unpack(file: ArrayBuffer) {
  const start = 4 + new DataView(file).getUint32(0, true)
  const sections: [number, number, number, number][] = JSON.parse(
    new TextDecoder().decode(new Uint8Array(file, 4, start - 4)),
  )
  // pack.mjs emits aligned sections in ascending order. Decode directly into
  // the final buffer and only copy gaps (e.g. the geometry manifest).
  const source = new Uint8Array(file, start)
  const body = new Uint8Array(source.length)
  let end = 0
  for (const [at, n, size, step] of sections) {
    if (at > end) body.set(source.subarray(end, at), end)
    end = at + n * size
    const planes = source.subarray(at, end)
    // Keep a single typed array and a fixed number of planes in each hot loop.
    if (size === 1) {
      const v = body.subarray(at, end)
      for (let i = 0; i < n; i++) v[i] = delta(planes[i]) + (i >= step ? v[i - step] : 0)
    } else if (size === 2) {
      const v = new Uint16Array(body.buffer, at, n)
      for (let i = 0; i < n; i++) {
        const x = planes[i] | (planes[n + i] << 8)
        v[i] = delta(x) + (i >= step ? v[i - step] : 0)
      }
    } else {
      const v = new Uint32Array(body.buffer, at, n)
      for (let i = 0; i < n; i++) {
        const x = planes[i] | (planes[n + i] << 8) | (planes[2 * n + i] << 16) | (planes[3 * n + i] << 24)
        v[i] = delta(x) + (i >= step ? v[i - step] : 0)
      }
    }
  }
  if (end < source.length) body.set(source.subarray(end), end)
  return body.buffer
}

function delta(x: number) {
  return (x >>> 1) ^ -(x & 1)
}
