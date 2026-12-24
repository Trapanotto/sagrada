import type { BufferAttribute, BufferGeometry } from 'three'
import { attendant } from './attendants'
import { readBusts, type Busts } from './busts'
import { corpus } from './corpus'
import { ornament, skin, windows } from './crust'
import { thicket } from './doors'
import { distantGeometry } from './fabric'
import { nativity } from './nativity'
import type { Piece } from './pieces'
import { sidePortal } from './portals'
import { figure, type Being } from './summits'
import { casting } from './threshold'
import { lattice } from './towers'
import { westPart } from './westfront'

/** Everything the workshop can carve. The key is the name that piece() asks for. */
const trades: Record<string, (what: string, busts: () => Busts) => Piece> = {
  door: (side) => casting(Number(side)),
  gate: (name) => thicket(name.startsWith('hope'), name.endsWith('-1') ? -1 : 1),
  attendant: (i, busts) => attendant(Number(i), busts()),
  flight: (_, busts) => sidePortal(true, busts()),
  visitation: (_, busts) => sidePortal(false, busts()),
  nativity,
  being: (kind) => figure(kind as Being),
  crust: (part) => ({ skin, ornament, windows })[part as 'skin']!(),
  corpus,
  lattice,
  passion: westPart,
}
export type Parcel = {
  name: string
  attributes: Record<string, { array: Float32Array<ArrayBuffer>; size: number }>
  index?: Uint32Array<ArrayBuffer>
  /** Triangles of the distant version, which shares all points. */
  far?: Uint32Array<ArrayBuffer>
}
export type Delivery = { name: string; parcels?: Record<string, Parcel>; error?: string }

function wrap(g: BufferGeometry): Parcel {
  const list = (a: BufferAttribute | null | undefined) => (a ? Uint32Array.from(a.array) : undefined)
  const attributes: Parcel['attributes'] = {}
  for (const [key, a] of Object.entries(g.attributes))
    attributes[key] = { array: Float32Array.from(a.array), size: a.itemSize }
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
      const [trade, what] = name.split('/')
      const made = trades[trade](what, () => busts!)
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
