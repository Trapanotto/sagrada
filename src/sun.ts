import { clamp, mix, normalize, smooth, type Vec3 } from './math.ts'

export interface Light {
  sun: Vec3 // direction towards the sun or moon
  sunColour: Vec3
  sky: Vec3 // irradiance of the open sky
  ground: Vec3 // light thrown back by sunlit ground
  zenith: Vec3
  horizon: Vec3
  east: Vec3 // daylight behind the glass of either side
  west: Vec3
  lamp: Vec3
  night: number
  outside: number // exposure in the open and in the nave
  inside: number
}

/** A composed day: the sun rises before the Nativity front and sets behind the Passion. */
export function daylight(hour: number): Light {
  const night = smooth(18.7, 20.4, hour) + 1 - smooth(5.6, 7, hour)
  const moon = hour > 19.6 || hour < 5.8
  const t = (hour - 12.9) / 6.9 // -1 sunrise, 1 sunset
  let sun: Vec3
  if (moon) sun = normalize([0.42, 0.62, 0.5])
  else {
    const height = Math.max(0.045, 1.02 * Math.cos((t * Math.PI) / 2) ** 0.85)
    const side = -Math.sin((t * Math.PI) / 2)
    // Morning light also falls across the apse, noon light on the Glory front.
    sun = normalize([side * Math.cos(height) * 1.05, Math.sin(height), Math.cos(height) * (0.34 + 0.55 * (1 - Math.abs(side)))])
  }
  const h = sun[1]
  const day = moon ? 0 : smooth(0.02, 0.16, h) * (1 - smooth(19.0, 19.6, hour)) * smooth(5.8, 6.5, hour)
  const warm = moon ? 0 : 1 - smooth(0.04, 0.62, h)
  const red = warm * warm
  const power = moon ? 0.055 * smooth(19.6, 20.6, hour < 6 ? 24 : hour) : 3.5 * day * mix(1, 0.8, red)
  const sunColour: Vec3 = moon ? [0.62 * power, 0.78 * power, 1.15 * power] : [power, power * mix(0.885, 0.54, red), power * mix(0.7, 0.21, red)]
  const lit = 1 - clamp(night, 0, 1)
  const dusk = red * lit
  const k = mix(0.018, 1, lit)
  const zenith: Vec3 = [mix(0.13, 0.16, dusk) * k, mix(0.3, 0.25, dusk) * k, mix(0.74, 0.55, dusk) * k * (1 + night * 0.7)]
  const horizon: Vec3 = [mix(0.62, 1.05, dusk) * k, mix(0.77, 0.62, dusk) * k, mix(0.96, 0.4, dusk) * k * (1 + night * 0.5)]
  const sky: Vec3 = [mix(0.68, 0.7, dusk) * k, mix(0.8, 0.62, dusk) * k, mix(1, 0.7, dusk) * k * (1 + night * 0.6)]
  // Each window side glows by the open sky and much more with the sun behind it.
  const behind = (s: number) => lit * (1.1 + 6.5 * day * smooth(-0.15, 0.75, s * sun[0]) + 1.4 * day * h)
  const e = behind(1), w = behind(-1)
  return {
    sun, sunColour, zenith, horizon, sky,
    ground: [sunColour[0] * h * 0.2, sunColour[1] * h * 0.18, sunColour[2] * h * 0.145],
    east: [e * 0.24, e * 0.66, e * 0.78],
    west: [w * 1.0, w * 0.4, w * 0.115],
    lamp: [mix(0.75, 1.5, night), mix(0.47, 0.92, night), mix(0.2, 0.38, night)],
    night: clamp(night, 0, 1),
    outside: mix(mix(0.52, 0.78, dusk), 6.5, clamp(night, 0, 1) ** 1.6),
    inside: mix(mix(3.1, 3.7, dusk), 5.2, clamp(night, 0, 1)),
  }
}

/** How far a point is inside the church, softened at the doors. */
export function indoors(x: number, y: number, z: number) {
  if (y > 60) return 0
  const nave = Math.min(22 - Math.abs(x), z + 45.5, -z)
  const transept = Math.min(29.5 - Math.abs(x), 14.6 - Math.abs(z + 60))
  const apse = 17.5 - Math.hypot(x, z + 75)
  const joint = Math.min(22 - Math.abs(x), 60 - Math.abs(z + 60) - 1)
  return smooth(-2.5, 3.5, Math.max(Math.min(nave, joint), transept, apse, Math.min(22 - Math.abs(x), z + 60, -z - 1)))
}
