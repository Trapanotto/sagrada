import { contents, type Source } from './unpack'
import * as T from 'three'
import { smooth } from './normals'
import { numbering } from './numbering'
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
  /** Missing in the light version, where `high` holds the coarse shape. */
  low?: Level
}
export async function fronts(source: Source) {
  const data = await contents(source, 'West- und Südportal fehlen')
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
    smooth(g)
    return g
  }
  // The finished Glory porch stays in the file, but it is not built yet. Skip
  // over it instead of decoding half a million triangles nobody sees.
  const parts = (manifest.parts as Part[]).flatMap(({ side, part, stone, high, low }) => {
    if (side === 'South') {
      for (const { n, i } of low ? [high, low] : [high]) cursor = ((cursor + 9 * n + 3) & ~3) + 4 * i
      return []
    }
    const title = side + ' / ' + part + ' / ' + stone
    const g = part === 'Calvary' && stone === 'lime' ? chiselled(read(title, high)) : read(title, high)
    g.userData.detail = side === 'West' ? 10 : 13
    if (low) distantGeometry.set(g, read(title, low))
    return [{ side, g, stone }]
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
                ? m.ashen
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
    }
  }
}

/**
 * Subirachs cut his figures in hard planes. Gather the smooth normals of each
 * small region into a few directions, so light breaks on edges instead of
 * rolling over soft cloth. The outline of the sculpture stays as it is.
 */
function chiselled(g: T.BufferGeometry) {
  const p = g.attributes.position.array,
    n = g.attributes.normal.array
  const cell = 0.17
  const groups = numbering(p.length / 30)
  const group = new Uint32Array(p.length / 3)
  const sums: number[] = []
  const at = (v: number) => Math.floor(v / cell) + 512
  const facing = (v: number) => Math.round(v * 1.15) + 1
  for (let i = 0; i < p.length; i += 3) {
    const facet = facing(n[i]) + 3 * (facing(n[i + 1]) + 3 * facing(n[i + 2]))
    const id = groups.of(facet + 27 * (at(p[i]) + 1024 * (at(p[i + 1]) + 1024 * at(p[i + 2]))))
    group[i / 3] = id
    for (let k = 0; k < 3; k++) sums[3 * id + k] = (sums[3 * id + k] ?? 0) + n[i + k]
  }
  for (let i = 0; i < sums.length; i += 3) {
    const l = Math.hypot(sums[i], sums[i + 1], sums[i + 2]) || 1
    for (let k = 0; k < 3; k++) sums[i + k] /= l
  }
  for (let i = 0; i < n.length; i += 3) {
    const s = 3 * group[i / 3]
    const x = n[i] * 0.18 + sums[s] * 0.82,
      y = n[i + 1] * 0.18 + sums[s + 1] * 0.82,
      z = n[i + 2] * 0.18 + sums[s + 2] * 0.82
    const l = Math.hypot(x, y, z) || 1
    n[i] = x / l
    n[i + 1] = y / l
    n[i + 2] = z / l
  }
  return g
}
