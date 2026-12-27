import { BufferAttribute, BufferGeometry } from 'three'
import { readBusts } from './busts'
import { ahead } from './engine/levels'
import { distantGeometry } from './fabric'
import { deliver, hasPiece } from './pieces'
import { westParts } from './westfront'
import { lattices } from './towers'
import type { Delivery, Parcel } from './workshop.worker'

// The longest jobs come first, so that no thread is left alone with one at the end.
const early = ['corpus/', 'crust/ornament', 'door/-1', 'door/1', 'crust/skin', 'being/Löwe', 'being/Adler', 'nativity']
  .concat('passion/doors', 'being/Stier', 'being/Mensch')
  .concat(lattices.map((name) => 'lattice/' + name))
  .concat(westParts.filter((name) => name !== 'doors').map((name) => 'passion/' + name))
  .concat(['hope-1', 'hope1', 'faith-1', 'faith1'].map((name) => 'gate/' + name))
  .concat('crust/windows')
const withFaces = ['flight', 'visitation', ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => 'attendant/' + i)]
const allJobs = [...early, ...withFaces]

function unwrap({ name, attributes, index, far }: Parcel) {
  const g = new BufferGeometry()
  g.name = name
  for (const [key, { array, size }] of Object.entries(attributes)) g.setAttribute(key, new BufferAttribute(array, size))
  if (index) g.setIndex(new BufferAttribute(index, 1))
  if (far) {
    const coarse = new BufferGeometry()
    coarse.name = name
    for (const [key, a] of Object.entries(g.attributes)) coarse.setAttribute(key, a)
    coarse.setIndex(new BufferAttribute(far, 1))
    distantGeometry.set(g, coarse)
  }
  return g
}

/**
 * Carve the sculptures in several threads while the other files arrive.
 * Whatever a thread fails to deliver is carved on demand from the lazy fallback chunk.
 */
export function workshop(portraits: Promise<ArrayBuffer>, progress: (fraction: number) => void) {
  const cores = navigator.hardwareConcurrency || 4
  const count = Math.max(1, Math.min(6, cores - 2))
  const jobs = [...early]
  let open = allJobs.length
  const total = open
  return new Promise<void>((finish, reject) => {
    const workers: Worker[] = []
    const idle = new Set<Worker>()
    let closed = false
    const close = () => {
      if (closed) return
      closed = true
      for (const w of workers) w.terminate()
      const missing = allJobs.filter((name) => !hasPiece(name))
      if (!missing.length) return finish()
      void Promise.all([import('./carvers'), portraits.then(readBusts)])
        .then(([{ carveTrade, useCarvers }, busts]) => {
          useCarvers(busts)
          for (const name of missing) {
            const made = carveTrade(name, () => busts)
            const list = 'isBufferGeometry' in made ? [made as BufferGeometry] : Object.values(made as Record<string, BufferGeometry>)
            for (const g of list) ahead(g)
            deliver(name, made)
          }
          finish()
        })
        .catch(reject)
    }
    const next = (w: Worker) => {
      const name = jobs.shift()
      if (name) w.postMessage({ name })
      else idle.add(w)
    }
    for (let i = 0; i < count; i++) {
      const w = new Worker(new URL('./workshop.worker.ts', import.meta.url), { type: 'module' })
      workers.push(w)
      w.onmessage = ({ data: { name, parcels } }: MessageEvent<Delivery>) => {
        if (parcels) {
          const made = Object.entries(parcels).map(([key, p]) => [key, unwrap(p)] as const)
          for (const [, g] of made) ahead(g)
          deliver(name, made[0][0] ? Object.fromEntries(made) : made[0][1])
        }
        progress((total - --open) / total)
        if (open) next(w)
        else close()
      }
      w.onerror = close
      next(w)
    }
    portraits.then((data) => {
      for (const w of workers) w.postMessage({ portraits: data })
      jobs.push(...withFaces)
      for (const w of [...idle]) {
        idle.delete(w)
        next(w)
      }
    }, close)
  })
}
