import * as T from 'three'
import type { Ground, Point } from './ground'
import type { Palette } from './atelier'
import { elevation } from './land'
import { balcony, display, displayCenter, goods, hasBlade, store, storeHeight, storeWidth } from './shopBays'
import { shopAtlas, shops } from './shopAtlas'

const { abs, hypot, round, max, min } = Math

// Stable variations in neighbouring bays, independent of camera direction
// and the order of the spatial index after crossing a cell boundary.
function variation(x: number, z: number) {
  let h = Math.imul(round(x * 19), 0x45d9f3b) ^ Math.imul(round(z * 19), 0x119de1f3)
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b)
  return (h ^ (h >>> 16)) >>> 0
}

export function shopfronts(ground: Ground, _palette: Palette) {
  const material = new T.MeshStandardMaterial({ name: 'shops', vertexColors: true, map: shopAtlas() })
  const meshes: T.InstancedMesh[] = []
  function templates(count: number, make: (id: number) => T.BufferGeometry, capacity: number) {
    return Array.from({ length: count }, (_, i) => {
      const mesh = new T.InstancedMesh(make(i), material, capacity)
      mesh.castShadow = true
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      mesh.count = 0
      meshes.push(mesh)
      return mesh
    })
  }
  const signs = templates(shops.length, display, 48)
  const displays = templates(4, goods, 48)
  const bases = templates(8, store, 64)
  const floors = templates(9, balcony, 192)
  const matrix = new T.Matrix4()

  let previousX = Infinity,
    previousZ = Infinity
  function update(x: number, z: number) {
    if (hypot(x - previousX, z - previousZ) < 8) return
    previousX = x
    previousZ = z
    for (const mesh of meshes) mesh.count = 0

    // Keep only outward-facing street walls in the local working set.
    // The signed-distance margin prevents a pop at a corner being rounded.
    const radius = 124
    for (const { outline, facade } of ground.nearby(x, z, radius)) {
      if (!facade || !outline) continue
      const cx = outline.reduce((v, p) => v + p[0], 0) / outline.length
      const cz = outline.reduce((v, p) => v + p[1], 0) / outline.length
      const style = facade.style
      const facadeEdge = (a: Point, b: Point, height: number, rows: number, bays: number) => {
        const length = hypot(b[0] - a[0], b[1] - a[1])
        if (length < 4.5 || height < 2.9) return
        const u = (a[0] + b[0]) * 0.5,
          v = (a[1] + b[1]) * 0.5
        if (hypot(x - u, z - v) > radius + length / 2) return
        let tx = (b[0] - a[0]) / length,
          tz = (b[1] - a[1]) / length
        if ((u - cx) * -tz + (v - cz) * tx < 0) {
          tx = -tx
          tz = -tz
        }
        if ((x - u) * -tz + (z - v) * tx < -10) return
        const at = (t: number): Point => [u + tx * t, v + tz * t]
        const distance = (t: number) => hypot(x - u - tx * t, z - v - tz * t)
        function add(
          mesh: T.InstancedMesh,
          t: number,
          y: number,
          depth: number,
          sx: number,
          sy: number,
          sz = 1,
        ) {
          if (mesh.count >= mesh.instanceMatrix.count) return
          matrix.set(
            tx * sx,
            0,
            -tz * sz,
            u + tx * t - tz * depth,
            0,
            sy,
            0,
            y,
            tz * sx,
            0,
            tx * sz,
            v + tz * t + tx * depth,
            0,
            0,
            0,
            1,
          )
          mesh.setMatrixAt(mesh.count++, matrix)
        }
        function addWindow(id: number, t: number, y: number, depth: number, sx: number, sy: number, sz = 1) {
          add(signs[id % signs.length], t, y, depth, sx, sy, sz)
          if (distance(t) < 51) add(displays[id % displays.length], t, y, depth, sx, sy, sz)
        }
        const code = variation(u, v)
        if (style === 0) {
          // Match the two existing window apertures exactly, including
          // their steel uprights. Preserve entrances, awnings and balconies.
          const houses = round(length / 16.4)
          for (let j = 0; j < houses; j++) {
            const mid = (j - (houses - 1) / 2) * 16.4
            for (const s of [-1, 1]) {
              const t = mid + s * 4.573
              const id = (code + 7 * j + (s > 0 ? 3 : 0)) % signs.length
              if (distance(t) < radius)
                addWindow(hasBlade(id) ? id + 1 : id, t, 0.129, 0.254, 1.108, 0.934, 0.177)
            }
          }
          return
        }
        const units = max(1, round(length / 8.26)),
          pitch = length / units
        const baseHeight = min(3.64, max(3.09, height / max(1, rows)), height - 0.06)
        const sy = baseHeight / storeHeight
        const sx = pitch / storeWidth
        for (let j = 0; j < units; j++) {
          const t = (j + 0.5) * pitch - length / 2
          if (distance(t) > radius) continue
          const y = elevation(...at(t))
          // Omit steep cuts in the hillside where this level has no floor.
          if (abs(elevation(...at(t - pitch * 0.47)) - elevation(...at(t + pitch * 0.47))) > 0.84) continue
          add(bases[(code + 3 * j) % bases.length], t, y, 0, sx, sy)
          addWindow((code >>> 8) + 7 * j, t + sx * displayCenter, y, 0, sx, sy)
        }
        if (style === 3 || rows < 2 || !bays) return
        const step = (height - baseHeight) / (rows - 1)
        if (step < 2.25 || step > 4.2) return
        const bay = length / bays
        for (let j = 0; j < bays; j++) {
          const t = (j + 0.5) * bay - length / 2
          if (distance(t) > 72) continue
          const y = elevation(...at(t))
          for (let k = 0; k < rows - 1; k++) {
            const i = ((code >>> 12) + (j % 3 === 0 ? 2 : 0) + (k % 3)) % floors.length
            add(floors[i], t, y + baseHeight + step * k, 0, bay / 3.2, step / 3.157)
          }
        }
      }
      if (facade.lots?.length) {
        for (const lot of facade.lots) facadeEdge(lot.a, lot.b, lot.height, lot.floors, lot.bays)
      } else {
        for (let i = 0; i < outline.length; i++)
          facadeEdge(outline[i], outline[(i + 1) % outline.length], facade.height, 1, 0)
      }
    }
    for (const mesh of meshes) {
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
    }
  }
  update(64, -60)
  return { meshes, update }
}
