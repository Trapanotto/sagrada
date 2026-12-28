import { walks, type Walk } from './walks'

/** Only visits within a public walk count. A place can belong to several walks.
 * Set insertion order records the last stop even if the visitor goes backwards. */
export function walkProgress() {
  const key = 'sagrada.walks.v1'
  const ids = new Map(walks.map(w => [w, w.stops.map(s => w.cover + '/' + s.place)]))
  const valid = new Set([...ids.values()].flat())
  const seen = new Set<string>()
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) ?? '[]')
    if (Array.isArray(saved)) for (const id of saved) if (valid.has(id)) seen.add(id)
  } catch { /* A visit can still be tracked in memory. */ }

  return {
    record(walk: Walk, i: number) {
      const id = ids.get(walk)?.[i]
      if (!id || [...seen].at(-1) === id) return
      seen.delete(id)
      seen.add(id)
      try {
        sessionStorage.setItem(key, JSON.stringify([...seen]))
      } catch { /* Storage is optional. */ }
    },
    summary(walk: Walk) {
      const stations = ids.get(walk)!
      const visited = stations.map(id => seen.has(id))
      const count = visited.filter(Boolean).length
      // Start after the most recently opened stop and wrap to fill any gaps.
      let next = -1
      if (count && count < stations.length) {
        const last = [...seen].reverse().find(id => stations.includes(id))!
        next = stations.indexOf(last)
        do next = (next + 1) % stations.length
        while (visited[next])
      }
      return { visited, count, next }
    },
  }
}
