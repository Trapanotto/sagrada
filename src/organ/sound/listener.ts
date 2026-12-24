export interface Listener {
  x: number
  y: number
  z: number
  yaw: number
}
/** Here the visitor's place is worked out after the instrument, see setPlace() in audio.ts. */
export class Perspective {
  directL = new Float32Array(0)
  directR = new Float32Array(0)
  constructor(_rate: number) {}
  set(_listener: Listener) {}
  process(_left: Float32Array, _right: Float32Array, _wet: number) {
    return false
  }
}
