import { familySculpture } from './familia'
import * as T from 'three'
import type { Palette } from './atelier'
import { type Fabric, type XYZ } from './fabric'

interface Piece {
  group: 'Tortuga' | 'Palm' | 'Reed' | 'Archivolt'
  material: string
  rgb: XYZ
  count: number
  indices: number
}
export async function stoneworks(response: Response, familyResponse: Response) {
  const family = await familySculpture(familyResponse)
  if (!response.ok || !response.body) throw Error('Portal fehlt')
  const data = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  const end = new DataView(data).getUint32(0, true) + 4
  const manifest = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, end - 4)))
  if (manifest.version !== 2) throw Error('Unbekannte Portalversion')
  let cursor = end
  const parts = (manifest.items as Piece[]).map((part) => {
    const shape = new T.BufferGeometry()
    shape.name = part.group + ' / ' + part.material
    shape.setAttribute('position', new T.BufferAttribute(new Float32Array(data, cursor, part.count * 3), 3))
    cursor += part.count * 12
    shape.setIndex(new T.BufferAttribute(new Uint32Array(data, cursor, part.indices), 1))
    cursor += part.indices * 4
    const packed = new Uint8Array(data, cursor, part.count * 4)
    const color = new Float32Array(part.count * 3)
    for (let i = 0; i < part.count; i++)
      for (let k = 0; k < 3; k++) color[3 * i + k] = packed[4 * i + k] / 204
    cursor += packed.byteLength
    shape.setAttribute('color', new T.BufferAttribute(color, 3))
    shape.computeVertexNormals()
    return { part, shape }
  })
  if (cursor !== data.byteLength) throw Error('Beschädigtes Portal')
  return (f: Fabric, m: Palette, point: (x: number, y: number, d: number) => XYZ, yaw: number) => {
    m.familia.userData.atlas = family.atlas
    f.add(m.familia, family.near, point(0, 13.46, 3.5), [1, 1, 1], yaw)
    for (const { part, shape } of parts) {
      const mat = (part.material === 'bronze' ? m.brass : m.ivory).clone()
      mat.color.setRGB(...part.rgb).multiplyScalar(4.7)
      mat.vertexColors = true
      mat.name = 'portal-' + part.material
      mat.userData = { scale: 1.6 }
      if (part.group === 'Archivolt') f.add(mat, shape, point(0, 0, 0), [1, 1, 1], yaw)
      else
        for (const s of [-1, 1]) {
          if (part.group === 'Tortuga') f.add(mat, shape, point(3.8 * s, 0, 5), [1, 1, 1], yaw - 0.636 * s)
          else if (part.group === 'Reed') {
            for (let i = 1; i < 5; i++) {
              const start = point(s * (3.8 + i * 2.84), 0, 5)
              const dir = new T.Vector3(...point(s * (2.1 + i * 2.6), 15 - i * 0.68, 1.1)).sub(
                new T.Vector3(...start),
              )
              const length = dir.length()
              f.add(
                mat,
                shape,
                start,
                [1, length / 14.01, 1],
                new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize()),
              )
            }
          } else {
            const foot = point(3.8 * s, 1.18, 5)
            const dir = new T.Vector3(...point(2.1 * s, 15, 1.1)).sub(new T.Vector3(...foot))
            const length = dir.length()
            f.add(
              mat,
              shape,
              foot,
              [1, length / 14.01, 1],
              new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize()),
            )
          }
        }
    }
  }
}
export type Stoneworks = Awaited<ReturnType<typeof stoneworks>>
