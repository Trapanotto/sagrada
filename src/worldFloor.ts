import obstacles from './obstacles.json'
import start from './startPositions.json'
import { walkFloor } from './walking'

type Wall = [number[], number[] | null]
// A step can test several points per axis. Index each obstacle once in
// every eight-metre cell touched by its footprint, including cell borders.
export function obstacleGrid(walls: Wall[]) {
  const cells = new Map<number, Wall[]>()
  const cell = (metres: number) => Math.floor(metres / 8)
  const key = (x: number, z: number) => x * 1024 + z
  for (const wall of walls) {
    const [west, east, north, south] = wall[0]
    for (let x = cell(west); x <= cell(east); x++) {
      for (let z = cell(north); z <= cell(south); z++) {
        const id = key(x, z)
        const group = cells.get(id)
        if (group) group.push(wall)
        else cells.set(id, [wall])
      }
    }
  }
  return (x: number, z: number) => {
    const group = cells.get(key(cell(x), cell(z)))
    return !group || clear(group, x, z)
  }
}
const local = obstacleGrid(obstacles as Wall[])
let outside: ReturnType<typeof obstacleGrid> | undefined
let pending: Promise<void> | undefined
export async function roads(signal: AbortSignal) {
  if (outside) return
  return (pending ??= (async () => {
    const response = await fetch('./pack/' + start.roadFile, { signal })
    if (!response.ok || !response.body) throw Error(start.roadFile)
    const walls = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).json()
    outside = obstacleGrid(walls)
  })().finally(() => (pending = undefined)))
}
function clear(list: Wall[], x: number, z: number) {
  next: for (const [box, planes] of list) {
    if (x <= box[0] || x >= box[1] || z <= box[2] || z >= box[3]) continue
    if (planes)
      for (let i = 0; i < planes.length; i += 3) if (x * planes[i] + z * planes[i + 1] >= planes[i + 2]) continue next
    return false
  }
  return true
}
export function floor(x: number, z: number, h: number) {
  if (x > 153 || x < -130 || z < -151 || z > 65) return null
  return walkFloor(x, z, h, unobstructed)
}
function unobstructed(x: number, z: number) {
  if (!outside && (x > 79 || x < -31 || z < -98 || z > 2)) return false
  return local(x, z) && (!outside || outside(x, z))
}
