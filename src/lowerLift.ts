import type { PerspectiveCamera } from 'three'
import type { XYZ } from './fabric'
import { shafts } from './below'

interface LowerLiftOptions {
  camera: PerspectiveCamera
  dialog: HTMLDialogElement
  setLowerLift: (id: number, h: number, open: number) => void
  onDirty: () => void
  onArrive: (x: number, z: number, level: number) => void
}

type Carriage = {
  id: number
  start: number
  end: number
  time: number
  paused: boolean
  from: XYZ
}

/** Kinematics and state for the three subterranean elevator shafts. */
export function createLowerLift(opts: LowerLiftOptions) {
  let carriage: Carriage | undefined
  const p = opts.camera.position

  const shaftHere = (level: number) =>
    shafts.findIndex(
      ([x, z, h]) =>
        (level === 0 || level === h) && Math.abs(p.x - x) < 1.47 && p.z - z > 1.52 && p.z - z < 4.78,
    )

  function start(id: number, level: number) {
    carriage = {
      id,
      start: level,
      end: level === 0 ? shafts[id][2] : 0,
      time: 0,
      paused: false,
      from: p.toArray(),
    }
    opts.onDirty()
  }

  function rideDown(dt: number, level: number, fast: boolean, locked: boolean): number {
    if (!carriage || carriage.paused || opts.dialog.open) return level
    const trip = carriage
    const [x, z] = shafts[trip.id]
    const t = (trip.time += dt * (fast ? 2 : 1))
    const ease = (a: number, b: number) => {
      const u = Math.max(0, Math.min(1, (t - a) / (b - a)))
      return u * u * (3 - 2 * u)
    }
    const travel = 3 + Math.abs(trip.end - trip.start) / 2.7
    const door =
      ease(0.38, 1) - ease(2.26, 2.93) + ease(travel, travel + 0.65) - ease(travel + 1.96, travel + 2.62)
    const next = trip.start + (trip.end - trip.start) * ease(3, travel)
    const approach = ease(0, 0.54),
      enter = ease(1, 2.21),
      leave = ease(travel + 0.69, travel + 1.91)
    p.set(
      trip.from[0] + (x - trip.from[0]) * approach,
      1.67 + next,
      trip.from[2] + (z + 2.46 - trip.from[2]) * approach - 2.46 * (enter - leave),
    )
    if (!locked) opts.camera.rotation.set(-0.07, Math.PI * ease(2.21, 3.95), 0, 'YXZ')
    opts.setLowerLift(trip.id, next, door)
    opts.onDirty()
    if (t >= travel + 2.62) {
      carriage = undefined
      opts.setLowerLift(-1, 0, 0)
      opts.onArrive(p.x, p.z, next)
    }
    return next
  }

  function togglePause() {
    if (carriage) carriage.paused = !carriage.paused
  }

  function halt() {
    if (!carriage) return
    carriage = undefined
    opts.setLowerLift(-1, 0, 0)
  }

  return {
    get active() {
      return !!carriage
    },
    get paused() {
      return !!carriage?.paused
    },
    shaftHere,
    start,
    rideDown,
    togglePause,
    halt,
  }
}
