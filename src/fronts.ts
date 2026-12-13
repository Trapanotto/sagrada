import * as T from 'three'
import { distantGeometry, type Fabric, type XYZ } from './fabric'
import type { Palette } from './atelier'

interface Level {
  n: number
  i: number
  origin: XYZ
  extent: XYZ
}
interface Part {
  side: 'West' | 'South'
  part: string
  stone: 'lime' | 'bronze' | 'metal' | 'glaze'
  high: Level
  low: Level
}
export async function fronts(response: Response) {
  if (!response.ok || !response.body) throw Error('West- und Südportal fehlen')
  const data = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  let cursor = new DataView(data).getUint32(0, true) + 4
  const manifest = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, cursor - 4)))
  if (manifest.version !== 1) throw Error('Unbekannte Fassadenversion')
  function read(name: string, { n, i, origin, extent }: Level) {
    const pos = new Float32Array(n * 3),
      rgb = new Float32Array(n * 3)
    const local = new Uint16Array(data, cursor, n * 3)
    const tint = new Uint8Array(data, cursor + n * 6, n * 3)
    cursor = (cursor + 9 * n + 3) & ~3
    for (let j = 0; j < pos.length; j++) {
      pos[j] = origin[j % 3] + (extent[j % 3] * local[j]) / 65535
      rgb[j] = tint[j] / 195
    }
    const g = new T.BufferGeometry()
    g.name = name
    g.setAttribute('position', new T.BufferAttribute(pos, 3))
    g.setAttribute('color', new T.BufferAttribute(rgb, 3))
    g.setIndex(new T.BufferAttribute(new Uint32Array(data, cursor, i), 1))
    cursor += 4 * i
    g.computeVertexNormals()
    return g
  }
  const parts = (manifest.parts as Part[]).map(({ side, part, stone, high, low }) => {
    const title = side + ' / ' + part + ' / ' + stone
    const g = read(title, high)
    g.userData.detail = side === 'West' ? 10 : 13
    distantGeometry.set(g, read(title, low))
    return { side, g, stone }
  })
  if (cursor !== data.byteLength) throw Error('Beschädigtes Fassadenmodell')
  return (f: Fabric, m: Palette) => {
    for (const { side, g, stone } of parts) {
      const west = side === 'West'
      const mat =
        stone === 'bronze'
          ? m.copper
          : stone === 'metal'
            ? m.gilt
            : stone === 'glaze'
              ? m.ceramic
              : west
                ? m.honeyStone
                : m.chalkStone
      f.add(mat, g, west ? [-30, 0, -60] : [0, 0, 0], [1, 1, 1], west ? -Math.PI / 2 : 0)
    }
    // Keep the axes and the space beneath the high central bifurcation free.
    for (const s of [-1, 1]) {
      for (const [x, z, r] of [
        [4.69, 7.731, 2.19],
        [10.483, 7.31, 2.58],
        [16.28, 6.25, 2.9],
      ])
        f.solid(-30 - z, -60 + s * x, r, r)
      for (const x of [4.15, 9.4, 15.66]) f.solid(x * s, 7.55, 2.76, 2.76)
      for (const x of [3.624, 7.101, 10.788, 14.11]) f.solid(x * s, 2.671, 1.718, 1.718)
      for (const x of [18.9 - 3.176, 18.9 + 3.176]) f.solid(x * s * 0.949, 5.182, 1.733, 1.733)
      f.solid(2.727 * s, 1.649, 0.201, 2.742)
    }
  }
}
