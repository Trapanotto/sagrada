import * as T from 'three'
import { distantGeometry } from './fabric'

interface Level {
  count: number
  indices: number
}

// The two meshes have independent vertices. UV (0, 0) is reserved for
// parts without a portrait chart, including the hands and all textiles.
export async function familySculpture(response: Response) {
  if (!response.ok || !response.body) throw Error('Geburtsrelief fehlt')
  const data = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  let at = new DataView(data).getUint32(0, true) + 4
  const { version, levels, width, height } = JSON.parse(
    new TextDecoder().decode(new Uint8Array(data, 4, at - 4)),
  )
  if (version !== 1 || levels.length !== 2 || height !== 3 * width) throw Error('Unbekanntes Geburtsrelief')
  const [near, far] = (levels as Level[]).map(({ count, indices }) => {
    const geometry = new T.BufferGeometry()
    geometry.name = 'Heilige Familie'
    geometry.setAttribute('position', new T.BufferAttribute(new Float32Array(data, at, count * 3), 3))
    at += 12 * count
    geometry.setIndex(new T.BufferAttribute(new Uint32Array(data, at, indices), 1))
    at += 4 * indices
    const packed = new Uint8Array(data, at, count * 4)
    at += 4 * count
    const t = new Uint16Array(data, at, count * 2)
    at += 4 * count
    const color = new Float32Array(count * 3)
    const uv = new Float32Array(count * 2)
    for (let i = 0; i < count; i++) {
      for (let c = 0; c < 3; c++) color[3 * i + c] = packed[4 * i + c] / 180
      uv[2 * i] = t[2 * i] / 65535
      uv[2 * i + 1] = t[2 * i + 1] / 65535
    }
    geometry.setAttribute('color', new T.BufferAttribute(color, 3))
    geometry.setAttribute('uv', new T.BufferAttribute(uv, 2))
    geometry.computeVertexNormals()
    return geometry
  })
  if (at + width * height * 4 !== data.byteLength) throw Error('Beschädigte Detailkarte')
  const atlas = new T.DataTexture(new Uint8Array(data, at), width, height)
  atlas.name = 'Familia • object normals, depth, cavity'
  near.userData.detail = 31
  distantGeometry.set(near, far)
  return { near, atlas }
}
