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
  const body = new Uint8Array(file).slice(start)
  for (const [at, n, size, step] of sections) {
    const planes = new Uint8Array(file, start + at, n * size)
    const Values = size === 4 ? Uint32Array : size === 2 ? Uint16Array : Uint8Array
    const v = new Values(n)
    for (let i = 0; i < n; i++) {
      let x = planes[i]
      for (let k = 1; k < size; k++) x |= planes[k * n + i] << (8 * k)
      v[i] = ((x >>> 1) ^ -(x & 1)) + (i >= step ? v[i - step] : 0)
    }
    body.set(new Uint8Array(v.buffer), at)
  }
  return body.buffer
}
