import type { Part } from './sector'
import type { Room } from './visitSpace'
import { floor, roads } from './worldFloor'
import type { visitPlan } from './visitPlan'

type Renderer = {
  has(part: Part): boolean
  load(part: Part, priority?: RequestPriority): Promise<void>
}
type Plan = ReturnType<typeof visitPlan>

// Explicit destinations and collision checks bypass the single background
// slot. Never queue the rest of a room behind a download for an old camera.
export function worldStream(
  renderer: Renderer,
  plan: Plan,
  signal: AbortSignal,
  wake: () => void,
  status: (state: 'ready' | 'loading' | 'failed') => void,
) {
  const exterior: Part[] = plan.limited
    ? ['facade', 'plaza-city']
    : ['facade', 'plaza-city', 'ornament', 'gardens', 'facade-city']
  const interior: Part[] = plan.limited ? [] : plan.small ? ['interior', 'facade'] : ['interior', 'tower', 'facade']
  const skipped = new Set<Part>()
  const waiting = new Set<Part>()
  let busy = false
  let retryAt = 0
  let streets = false

  async function destination(room: Room, index?: number) {
    const tasks = [renderer.load(room)]
    if (room !== 'crypt' && (room !== 'plaza' || index !== undefined))
      tasks.push(renderer.load('surround'))
    if (room === 'tower') tasks.push(renderer.load('nave'))
    if (room === 'crypt') tasks.push(renderer.load('below'))
    if (index !== undefined && room === 'plaza') tasks.push(renderer.load('plaza-city'), roads(signal))
    if (index === 14 || index === 12) tasks.push(renderer.load('interior'))
    await Promise.all(tasks)
  }

  function refine(room: Room, moving: boolean, strained: boolean) {
    if (busy || signal.aborted || room === 'crypt' || waiting.size || (moving && (plan.small || strained))) return
    const list = room === 'nave' ? interior : exterior
    const part = list.find((id) => !renderer.has(id) && !skipped.has(id))
    if (!part) return
    busy = true
    void renderer.load(part, 'low')
      .catch(() => skipped.add(part))
      .finally(() => {
        busy = false
        wake()
      })
  }

  // Called repeatedly while walking. Attach a single completion handler per
  // missing layer, even when several substeps hit the same boundary.
  function request(part: Part) {
    if (renderer.has(part)) return true
    if (waiting.has(part) || performance.now() < retryAt) return false
    waiting.add(part)
    void renderer.load(part)
      .catch(() => {
        retryAt = performance.now() + 4000
        status('failed')
      })
      .finally(() => {
        waiting.delete(part)
        if (!waiting.size && performance.now() >= retryAt) status('ready')
        wake()
      })
    return false
  }

  function approach(x: number, z: number, level: number) {
    if (level < 0) return
    if (Math.abs(x) < 50 && z > -110 && z < 12) request('nave')
    if (x > 70 || x < -23 || z > -9 || z < -90) {
      request('plaza-city')
      if (!streets && performance.now() >= retryAt) {
        streets = true
        void roads(signal).catch(() => {
          streets = false
          retryAt = performance.now() + 4000
        })
      }
    }
  }

  function attempt(x: number, z: number, height: number) {
    const next = floor(x, z, height)
    if (next === null) return null
    let ready = true
    if (Math.abs(x) < 35 && z > -100 && z < 5) ready = request('nave')
    if (next < 0) {
      ready = request('crypt') && ready
      ready = request('below') && ready
    }
    if (next > 0 && Math.abs(x) > 23) ready = request('tower') && ready
    if (!ready && waiting.size) status('loading')
    return ready ? next : null
  }
  return { destination, refine, approach, attempt }
}
