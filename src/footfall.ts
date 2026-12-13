import { MathUtils, type PerspectiveCamera } from 'three'

export function enclosure(x: number, y: number, z: number) {
  if (y < 0 && z > -125 && z < -20 && x > -67 && x < 196) return 1
  const transept = MathUtils.smoothstep(-z, 43, 49) * (1 - MathUtils.smoothstep(-z, 71, 79))
  const wall = 22.5 + 7.5 * transept
  return (
    MathUtils.smoothstep(wall - Math.abs(x), -4, 5) *
    MathUtils.smoothstep(-z, -3, 5) *
    MathUtils.smoothstep(z, -95, -86) *
    (1 - MathUtils.smoothstep(y, 42, 57))
  )
}

// No oscillation based on wall-clock time. A blocked step must be silent, and a
// teleport or flight must never count towards the next footfall.
export class Gait {
  private phase = 0.53
  private weight = 0
  private leg = 1
  reset() {
    this.phase = 0.53
    this.weight = 0
    this.leg = 1
  }
  advance(distance: number, dt: number, step: (side: number) => void) {
    const moving = distance > 1e-5
    const stride = 0.835 + MathUtils.smoothstep(distance / Math.max(0.001, dt), 2.32, 6.15) * 0.847
    this.phase += distance / stride
    while (this.phase >= 1) {
      this.phase--
      step(this.leg)
      this.leg *= -1
    }
    const active = this.weight > 0 || moving
    this.weight = MathUtils.damp(this.weight, moving ? 1 : 0, moving ? 11 : 16, dt)
    if (this.weight < 0.003) this.weight = 0
    return active
  }
  draw(camera: PerspectiveCamera, draw: () => void) {
    if (!this.weight) return draw()
    const { position: p, rotation: r } = camera
    const { x, y, z } = p
    const roll = r.z,
      pitch = r.x
    const swing = -this.leg * Math.sin(Math.PI * (this.phase + 0.292)) * this.weight
    const lift = -Math.cos(2 * Math.PI * (this.phase - 0.103)) * this.weight
    p.set(x + 0.016 * swing * Math.cos(r.y), y + 0.013 * lift, z - 0.016 * swing * Math.sin(r.y))
    r.z = roll + 0.00163 * swing
    r.x = pitch - 0.00097 * lift
    try {
      draw()
    } finally {
      p.set(x, y, z)
      r.x = pitch
      r.z = roll
    }
  }
}
