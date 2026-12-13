import { MathUtils, type PerspectiveCamera } from 'three'
import type { Leg } from './directions'
import { ride, rideTime } from './directions'
import { elevation } from './land'
type Lift = (side: number, height: number, open: number) => void

export class Escort {
  private leg = 0
  private clock = 0
  paused = false
  constructor(
    private legs: Leg[],
    private lift: Lift,
  ) {}
  get done() {
    return this.leg >= this.legs.length
  }
  get riding() {
    return this.legs[this.leg]?.kind === 'lift'
  }
  get stairs() {
    return this.legs[this.leg]?.kind === 'steps'
  }
  stop() {
    if (this.riding) this.lift(Math.sign(this.legs[this.leg].x), 0, 0)
  }
  advance(
    camera: PerspectiveCamera,
    height: number,
    dt: number,
    fast: boolean,
    steady: boolean,
    freeLook = false,
  ) {
    const p = camera.position,
      rot = camera.rotation
    if (this.done || this.paused) return height
    let time = dt * (fast ? 3 : 1)
    const look = (yaw: number, pitch: number, seconds: number) => {
      if (freeLook) return
      const delta = yaw - rot.y
      const k = steady ? 1 : 1 - Math.exp(-8 * seconds)
      rot.y += k * Math.atan2(Math.sin(delta), Math.cos(delta))
      rot.x += (pitch - rot.x) * k
    }
    while (time > 0 && !this.done) {
      const next = this.legs[this.leg]
      if (next.kind === 'lift') {
        this.clock = Math.min(rideTime, this.clock + time)
        const { height: y, z, yaw, open } = ride(this.clock)
        this.lift(Math.sign(next.x), y, open)
        p.set(next.x, 1.67 + y, z)
        look(yaw, -0.04, time)
        if (this.clock >= rideTime) {
          this.leg++
          this.clock = 0
        }
        return y
      }
      const dx = next.x - p.x,
        dz = next.z - p.z
      const distance = Math.hypot(dx, dz, next.h - height)
      const speed = this.stairs ? 1.58 : 2.32
      const seconds = Math.min(time, distance / speed)
      const t = distance < 1e-8 ? 1 : Math.min((seconds * speed) / distance, 1)
      const pitch = this.stairs ? (next.h < height ? -0.52 : 0.124) : -0.055
      if (dx || dz) look(Math.atan2(-dx, -dz), pitch, seconds)
      height += t * (next.h - height)
      p.set(p.x + t * dx, 1.67 + height, p.z + t * dz)
      p.y += elevation(p.x, p.z)
      if (t < 0.999999) return height
      p.set(next.x, 1.67 + next.h + elevation(next.x, next.z), next.z)
      height = next.h
      this.leg++
      time -= seconds
    }
    return height
  }
}
