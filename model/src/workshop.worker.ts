import type { BufferAttribute, BufferGeometry } from 'three'
import type { Busts } from './busts'
import { readBusts } from './busts'
import { ownedCarvings } from './carving'
import { carveTrade } from './carvers'
import { distantGeometry } from './fabric'

type Indices = Uint16Array<ArrayBuffer> | Uint32Array<ArrayBuffer>
export type Parcel = {
  name: string
  attributes: Record<string, { array: Float32Array<ArrayBuffer>; size: number }>
  index?: Indices
  /** Triangles of the distant version, which shares all points. */
  far?: Indices
}
export type Delivery = { name: string; parcels?: Record<string, Parcel>; error?: string }

function wrap(g: BufferGeometry): Parcel {
  // Both detail levels share positions. Reserve 0xffff for WebGL primitive restart.
  const Index = g.attributes.position.count <= 65535 ? Uint16Array : Uint32Array
  // Transfer fresh carvings directly. Other trades may reuse cached buffers.
  const owned = ownedCarvings.delete(g)
  const list = (a: BufferAttribute | null | undefined): Indices | undefined => {
    if (!a) return
    if (owned && a.array instanceof Index && a.array.buffer instanceof ArrayBuffer) return a.array as Indices
    return new Index(a.array)
  }
  const attributes: Parcel['attributes'] = {}
  for (const [key, a] of Object.entries(g.attributes)) {
    const array = owned && a.array instanceof Float32Array && a.array.buffer instanceof ArrayBuffer
      ? a.array as Float32Array<ArrayBuffer>
      : new Float32Array(a.array)
    attributes[key] = { array, size: a.itemSize }
  }
  return { name: g.name, attributes, index: list(g.index), far: list(distantGeometry.get(g)?.index) }
}
const port = self as unknown as {
  onmessage: (e: MessageEvent<{ name?: string; portraits?: ArrayBuffer }>) => void
  postMessage(message: Delivery, transfer?: Transferable[]): void
}
let busts: Busts | undefined
let chain = Promise.resolve()
port.onmessage = ({ data: { name, portraits } }) => {
  chain = chain.then(async () => {
    if (portraits) busts = await readBusts(portraits)
    if (!name) return
    try {
      const made = carveTrade(name, () => busts!)
      const single = 'isBufferGeometry' in made
      const parcels = Object.fromEntries(
        Object.entries(single ? { '': made as BufferGeometry } : (made as Record<string, BufferGeometry>)).map(
          ([key, g]) => [key, wrap(g)],
        ),
      )
      const buffers = Object.values(parcels).flatMap((p) => [
        ...Object.values(p.attributes).map((a) => a.array.buffer),
        ...(p.index ? [p.index.buffer] : []),
        ...(p.far ? [p.far.buffer] : []),
      ])
      port.postMessage({ name, parcels }, buffers)
    } catch (error) {
      port.postMessage({ name, error: String(error) })
    }
  })
}
