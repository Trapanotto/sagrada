import { light, workerPlan } from '../quality'
import Simplifier from './simplify.worker?worker&inline'
import {
  BufferGeometry,
  CylinderGeometry,
  SphereGeometry,
  TorusGeometry,
  BufferAttribute,
  type Vector3,
} from 'three'
import { materialMarks, simplify, type Mesh, type Step } from './simplify'

/** A coarser version of a shape, used while its reference size stays below `limit` pixels. */
export type Level = { shape: BufferGeometry; limit: number }
export type Shape = {
  levels: Level[]
  /** Judge rods by their thickness. Everything else goes by its bounding sphere. */
  rod: boolean
}

// Largest deviation from the original outline, in pixels.
const tolerance = 0.6
const sagitta = (sides: number) => 1 - Math.cos(Math.PI / sides)

const triangles = (g: BufferGeometry) => (g.index?.count ?? g.attributes.position.count) / 3
const cache = new WeakMap<BufferGeometry, Shape>()

/** Whether coarser versions of this shape are finished or were never wanted. */
export const settledShape = (shape: BufferGeometry) => cache.has(shape)

type Destination = 'local' | 'worker'
type Describe = (destination: Destination) => Mesh

/** Local simplification only reads the source. Transferring it would detach the renderer’s buffers. */
function plain(a: BufferAttribute | undefined, size: number, destination: Destination) {
  if (!a) return
  if (a.array instanceof Float32Array && a.itemSize === size) {
    if (destination === 'local' && a.array.length === a.count * size) return a.array
    return a.array.slice(0, a.count * size)
  }
  const out = new Float32Array(a.count * size)
  for (let i = 0; i < a.count; i++) for (let k = 0; k < size; k++) out[i * size + k] = a.getComponent(i, k)
  return out
}

/**
 * How far a finished shape was moved after it was made from its parameters.
 * Undefined if it was turned or stretched as well, as those no longer describe it.
 */
function shift(shape: BufferGeometry, fresh: BufferGeometry) {
  if (!shape.boundingBox) shape.computeBoundingBox()
  fresh.computeBoundingBox()
  const a = shape.boundingBox!,
    b = fresh.boundingBox!
  const from = a.min.clone().sub(b.min),
    to = a.max.clone().sub(b.max)
  return from.distanceTo(to) < 1e-4 * b.min.distanceTo(b.max) ? from : undefined
}

/** Hands a shape to another thread. Its answer arrives between two frames. */
export type Helper = {
  (describe: Describe, done: (steps: Step[]) => void): void
  /** Resolves once nothing is waiting any more. */
  idle(): Promise<void>
}

/** With a helper, coarser versions follow later. Until then the shape is drawn in full. */
export function levelsOf(shape: BufferGeometry, helper?: Helper): Shape {
  const known = cache.get(shape)
  if (known) return known
  const result: Shape = { levels: [], rod: false }
  cache.set(shape, result)
  let moved: Vector3 | undefined
  const add = (g: BufferGeometry, limit: number) => {
    g.name = shape.name
    if (moved?.lengthSq()) g.translate(moved.x, moved.y, moved.z)
    result.levels.push({ shape: g, limit })
  }
  if (shape instanceof CylinderGeometry) {
    const c = shape.parameters
    if (c.radiusTop !== c.radiusBottom || c.radialSegments <= 6 || c.heightSegments !== 1) return result
    // Lines and arches consist of unit cylinders stretched along Y.
    moved = shift(
      shape,
      new CylinderGeometry(c.radiusTop, c.radiusBottom, c.height, c.radialSegments, c.heightSegments, c.openEnded, c.thetaStart, c.thetaLength),
    )
    if (moved) {
      result.rod = true
      for (const n of [6, 4])
        add(new CylinderGeometry(c.radiusTop, c.radiusBottom, c.height, n, 1, true), tolerance / sagitta(n))
    }
    return result
  }
  if (shape instanceof TorusGeometry) {
    const { radius, tube, radialSegments, tubularSegments, arc } = shape.parameters
    for (const [r, t] of [
      [4, 0.5],
      [3, 0.25],
    ]) {
      const n = Math.max(6, Math.round(tubularSegments * t))
      if (n >= tubularSegments) continue
      const outline = sagitta((n * Math.PI * 2) / arc)
      add(
        new TorusGeometry(radius, tube, Math.min(radialSegments, r), n, arc),
        tolerance / Math.max(outline, (sagitta(r) * tube) / (radius + tube)),
      )
    }
    return result
  }
  if (shape instanceof SphereGeometry) {
    for (const [w, h] of [
      [8, 6],
      [5, 4],
    ])
      if (w < shape.parameters.widthSegments) add(new SphereGeometry(shape.parameters.radius, w, h), tolerance / sagitta(w))
    return result
  }
  if (triangles(shape) < 90 || shape.attributes.uv2) return result
  if (!shape.boundingBox) shape.computeBoundingBox()
  if (!shape.boundingSphere) shape.computeBoundingSphere()
  const { attributes: at, index } = shape
  const { min } = shape.boundingBox!
  const describe: Describe = (destination) => ({
    position: plain(at.position as BufferAttribute, 3, destination)!,
    normal: plain(at.normal as BufferAttribute, 3, destination),
    color: plain(at.color as BufferAttribute, 3, destination),
    marks: at.normal && at.uv ? materialMarks(at.uv) : undefined,
    // Keep compact indices compact. Workers need a transferable copy,
    // while the local fallback can read directly from the source.
    index: !index ? undefined
      : index.array instanceof Uint16Array || index.array instanceof Uint32Array
        ? destination === 'local' ? index.array : index.array.slice()
        : new Uint32Array(index.array),
    radius: shape.boundingSphere!.radius,
    low: [min.x, min.y, min.z],
  })
  const finish = (steps: Step[]) => {
    for (const { index, error } of steps) {
      const coarse = new BufferGeometry()
      for (const [name, attribute] of Object.entries(shape.attributes)) coarse.setAttribute(name, attribute)
      coarse.setIndex(new BufferAttribute(index, 1))
      // A vertex moves by half a cell at most, on average by a quarter.
      add(coarse, 1.15 / error)
    }
  }
  if (helper) helper(describe, finish)
  else finish(simplify(describe('local')))
  return result
}

let staff: Helper | undefined
let tell = () => {}
/** The threads that simplify shapes. `changed` hears of every shape that got its coarser versions. */
export function helpers(changed: () => void) {
  tell = changed
  return (staff ??= recruit())
}
/** Have the coarser versions of a finished shape made while the building still goes up. */
export const ahead = (shape: BufferGeometry) => void levelsOf(shape, (staff ??= recruit()))

function recruit(): Helper | undefined {
  if (typeof Worker === 'undefined') return
  const cores = navigator.hardwareConcurrency || 2
  let count = workerPlan(cores, light).simplify
  type Job = { describe: Describe; done: (steps: Step[]) => void }
  const waiting: (() => void)[] = []
  const queue: Job[] = []
  const running = new Map<Worker, Job>()
  const idle: Worker[] = []
  let next = 0
  let local = false
  function settle() {
    if (running.size || queue.length || local) return
    for (const w of idle.splice(0)) w.terminate()
    for (const done of waiting.splice(0)) done()
  }
  // Under memory pressure even an available Worker API may refuse new
  // threads. Keep healthy ones, or yield between batches on the main thread.
  function batch() {
    const until = performance.now() + 8
    while (queue.length) {
      const job = queue.shift()!
      let steps: Step[] = []
      try {
        steps = simplify(job.describe('local'))
      } catch {
        // The full-resolution shape remains drawable without distance levels.
      }
      job.done(steps)
      if (steps.length) tell()
      if (performance.now() >= until) break
    }
    local = false
    hand()
  }
  function failed(event: Event) {
    event.preventDefault()
    retire(event.currentTarget as Worker)
    hand()
  }
  function retire(worker: Worker) {
    worker.onmessage = null
    worker.removeEventListener('error', failed)
    worker.removeEventListener('messageerror', failed)
    worker.terminate()
    const job = running.get(worker)
    if (job) {
      running.delete(worker)
      queue.unshift(job) // describe() recreates any detached transfer buffers.
    } else {
      const i = idle.indexOf(worker)
      if (i >= 0) idle.splice(i, 1)
    }
    count = running.size + idle.length
  }
  function hand() {
    while (queue.length && !local) {
      const worker = idle.pop() ?? (running.size < count ? start() : undefined)
      if (!worker) {
        if (!running.size) {
          local = true
          setTimeout(batch, 0)
        }
        return
      }
      const job = queue.shift()!
      running.set(worker, job)
      try {
        // Copy the shape only now, or hundreds of copies would fill the memory.
        const m = job.describe('worker')
        const parts = [m.position, m.normal, m.color, m.marks, m.index].flatMap((a) => (a ? [a.buffer as ArrayBuffer] : []))
        worker.postMessage({ id: next++, mesh: m }, parts)
      } catch {
        retire(worker)
      }
    }
    settle()
  }
  function start() {
    let worker: Worker
    try {
      worker = new Simplifier({ name: 'simplify' })
    } catch {
      count = running.size
      return
    }
    worker.addEventListener('error', failed)
    worker.addEventListener('messageerror', failed)
    worker.onmessage = ({ data }: MessageEvent<{ steps: Step[] }>) => {
      running.get(worker)?.done(data.steps)
      running.delete(worker)
      idle.push(worker)
      if (data.steps.length) tell()
      hand()
    }
    return worker
  }
  const helper = (describe: Describe, done: (steps: Step[]) => void) => {
    queue.push({ describe, done })
    hand()
  }
  const rest = () => new Promise<void>((done) => (running.size || queue.length || local ? waiting.push(done) : done()))
  return Object.assign(helper, { idle: rest })
}
