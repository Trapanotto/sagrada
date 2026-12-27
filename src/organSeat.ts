import type { PerspectiveCamera } from 'three'
import type { XYZ } from './fabric'
import type { ConsoleAction } from './organ/console'
import { desk, seat } from './organ/layout'
import type { Organist } from './organ/play'
import { enclosure } from './footfall'

interface OrganSeatOptions {
  canvas: HTMLCanvasElement
  camera: PerspectiveCamera
  consoleAction: ConsoleAction
  curtain: HTMLElement
  main: HTMLElement
  passage: HTMLElement
  onDirty: () => void
  rotate: (yaw: number, pitch: number) => void
  onSitPrepare: () => void
  onMarkOrgan: () => void
  getState: () => { fly: boolean; walk: boolean; guided: boolean; escorting: boolean; level: number; lift: number }
}

/** Lazy-loaded organ console interaction, welcome toccata, and seating transitions. */
export function createOrganSeat(opts: OrganSeatOptions) {
  let organ: Organist | undefined
  let bench: Promise<unknown> | undefined
  let before: { at: XYZ; yaw: number; pitch: number; fov: number } | undefined
  let inside = false
  let unwanted = false
  const p = opts.camera.position

  const byOrgan = () => {
    const s = opts.getState()
    return (
      !s.fly &&
      !s.walk &&
      !s.guided &&
      !s.escorting &&
      s.level === 0 &&
      !organ?.seated &&
      Math.abs(p.x - desk.x) < 2.6 &&
      Math.abs(p.z - desk.z - 1.2) < 2.1
    )
  }

  const player = () =>
    (bench ??= import('./organ/play').then(({ organist }) => {
      organ = organist(opts.canvas, opts.camera, opts.consoleAction, opts.onDirty, (dx, dy) =>
        opts.rotate(dx * 0.0021, dy * 0.0021),
      )
      organ.quit.onclick = () => rise()
    }))

  function welcome() {
    if (!opts.curtain.hidden) return
    const s = opts.getState()
    const share = s.level < 0 ? 0 : enclosure(p.x, p.y + (s.fly ? 0 : s.lift), p.z)
    if (inside ? share > 0.05 : share < 0.7) return
    inside = !inside
    if (!inside || unwanted || organ?.playing || organ?.seated) return
    void player().then(
      () => {
        if (inside && !organ!.seated) organ!.greet()
        opts.onDirty()
      },
      (error) => {
        bench = undefined
        console.warn(error)
      },
    )
  }

  function sit() {
    const from = p.clone()
    if (organ?.greeting) organ.stop()
    void player().then(
      () => {
        if (organ!.seated || p.distanceTo(from) > 2) return
        opts.onSitPrepare()
        before = { at: p.toArray(), yaw: opts.camera.rotation.y, pitch: opts.camera.rotation.x, fov: opts.camera.fov }
        p.set(seat.x, seat.y, seat.z)
        opts.camera.rotation.set(-0.4, 0, 0, 'YXZ')
        opts.camera.fov = innerWidth < innerHeight ? 74 : 62
        opts.camera.updateProjectionMatrix()
        opts.onMarkOrgan()
        opts.passage.hidden = true
        opts.main.hidden = false
        organ!.sit()
        opts.canvas.focus()
        opts.onDirty()
      },
      (error) => {
        bench = undefined
        console.warn(error)
      },
    )
  }

  function rise(back = true) {
    if (!organ?.seated) return
    organ.rise()
    if (back && before) {
      p.set(...before.at)
      opts.camera.rotation.set(before.pitch, before.yaw, 0, 'YXZ')
      opts.camera.fov = before.fov
      opts.camera.updateProjectionMatrix()
    }
    before = undefined
    opts.onDirty()
    opts.canvas.focus()
  }

  function decline() {
    unwanted = true
    organ?.stop()
  }

  return {
    get organ() {
      return organ
    },
    byOrgan,
    welcome,
    sit,
    rise,
    decline,
  }
}
