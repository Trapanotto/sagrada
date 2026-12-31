import obstacles from './obstacles.json'
import start from './startPositions.json'
import { walkFloor } from './walking'

type Wall = [number[], number[] | null]
const walls = obstacles as Wall[]
let outside: Wall[] | undefined
let pending: Promise<void> | undefined
export async function roads(signal: AbortSignal) {
  if (outside) return
  return (pending ??= (async () => {
    const response = await fetch('./pack/' + start.roadFile, { signal })
    if (!response.ok || !response.body) throw Error(start.roadFile)
    outside = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).json()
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
  return clear(walls, x, z) && (!outside || clear(outside, x, z))
}
