import * as T from 'three'

const { smoothstep } = T.MathUtils
const moonrise = 19.1

export const seasons = ['rundgang', 'winter', 'equinox', 'sommer'] as const
export type Season = (typeof seasons)[number]

const LAT = (41.4036 * Math.PI) / 180
const DECLINATION: Record<Exclude<Season, 'rundgang'>, number> = {
  winter: (-23.44 * Math.PI) / 180,
  equinox: 0,
  sommer: (23.44 * Math.PI) / 180,
}

function solarParams(hour: number, season: Exclude<Season, 'rundgang'>) {
  const dec = DECLINATION[season]
  const cosH0 = Math.max(-1, Math.min(1, -Math.tan(LAT) * Math.tan(dec)))
  const sunset = 12.5 + (Math.acos(cosH0) * 12) / Math.PI
  const sunrise = 12.5 - (Math.acos(cosH0) * 12) / Math.PI
  const H = ((hour - 12.5) * 15 * Math.PI) / 180
  const sinAlt = Math.sin(LAT) * Math.sin(dec) + Math.cos(LAT) * Math.cos(dec) * Math.cos(H)
  const alt = Math.asin(Math.max(-1, Math.min(1, sinAlt)))
  return { dec, sunset, sunrise, H, sinAlt, alt }
}

function moonVector(hour: number, start: number) {
  const t = Math.max(0, Math.min(1, (hour - start) / Math.max(1, 24 - start)))
  const height = 0.42 + 0.42 * t,
    turn = -0.62 + 0.95 * t
  return new T.Vector3(
    Math.cos(height) * Math.cos(turn),
    Math.sin(height),
    Math.cos(height) * Math.sin(turn),
  )
}

/** How far the night has come, and the strength of the sun, or later the moon. */
export function nightfall(hour: number, season: Season = 'rundgang'): [night: number, power: number] {
  if (season === 'rundgang') {
    return [
      smoothstep(hour, 18, 20.25),
      hour < moonrise ? 1 - smoothstep(hour, 18, 19) : 0.035 * smoothstep(hour, moonrise + 0.1, 20.5),
    ]
  }
  const { sunset, sunrise } = solarParams(hour, season)
  const nightStart = sunset - 0.35
  const nightEnd = sunset + 1.5
  const moonStart = sunset + 0.75
  const evening = smoothstep(hour, nightStart, nightEnd)
  const morning = 1 - smoothstep(hour, sunrise - 0.8, sunrise + 0.5)
  const night = Math.max(evening, morning)
  const sunPower =
    hour < sunrise
      ? smoothstep(hour, sunrise - 0.6, sunrise + 0.4)
      : hour < moonStart
        ? 1 - smoothstep(hour, nightStart, sunset + 0.5)
        : 0.035 * smoothstep(hour, moonStart + 0.1, moonStart + 1.2)
  return [night, sunPower]
}

// A composed solar arc by default, or Barcelona (41.4° N) seasonal ephemeris.
export function sunDirection(hour: number, season: Season = 'rundgang') {
  if (season !== 'rundgang') {
    const { dec, sunset, H, sinAlt, alt } = solarParams(hour, season)
    if (hour > sunset + 0.9) return moonVector(hour, sunset + 0.9)
    const cosAz = Math.max(
      -1,
      Math.min(1, (Math.sin(dec) - Math.sin(LAT) * sinAlt) / Math.max(1e-5, Math.cos(LAT) * Math.cos(alt))),
    )
    const az = H > 0 ? Math.PI * 2 - Math.acos(cosAz) : Math.acos(cosAz)
    // Rotate into model axes: Apse (-Z) = NW (315°), Nativity (+X) = NE (45°), Glory (+Z) = SE (135°).
    const angleFromPlusX = az - Math.PI / 4
    const clampedAlt = Math.max(0.02, alt)
    const horiz = Math.cos(clampedAlt)
    return new T.Vector3(horiz * Math.cos(angleFromPlusX), Math.sin(clampedAlt), horiz * Math.sin(angleFromPlusX))
  }
  if (hour > moonrise) return moonVector(hour, moonrise)
  const d = hour - 12
  // Swing over the south portico at noon. Interpolate angles so the sun
  // keeps moving west even while crossing the roof line.
  const side = Math.abs(d)
  const offset = Math.max(side, 4)
  const evening = Math.max(0, d - 4.5)
  const edge = new T.Vector3(
    offset / 4.5,
    Math.max(0.03, 1.47 - 0.216 * offset),
    -1.056 - 0.027 * offset + evening * (0.619 - 0.054 * evening),
  ).normalize()
  if (side >= 4) return edge.setX(-Math.sign(d) * edge.x)
  const x = (-d / 4) * edge.x
  const a = 0.487 + ((Math.atan2(edge.z, edge.y) - 0.487) * side) / 4
  const r = Math.sqrt(1 - x * x)
  return new T.Vector3(x, r * Math.cos(a), r * Math.sin(a))
}

// The renderer raises low rays and later switches to the moon. The diagram
// needs the underlying solar altitude, not the direction of that night light.
export function solarAltitude(hour: number, season: Season): number | null {
  if (season === 'rundgang') {
    return hour < 19 ? Math.asin(sunDirection(hour).y) * 180 / Math.PI : null
  }
  const { alt } = solarParams(hour, season)
  return alt >= 0 ? alt * 180 / Math.PI : null
}

export function solarWindow(season: Season) {
  if (season === 'rundgang') return { sunrise: null, sunset: 19 }
  const { sunrise, sunset } = solarParams(12.5, season)
  return { sunrise, sunset }
}

/** Direct light on vertical model planes, sampled at the clock's quarter hours.
 * Ignore occlusion and never count the night renderer's moon as sunlight. */
export function facadeLight(season: Season) {
  const rows = [7, 6, 5, 4].map(station => ({ station, samples: [] as number[], peak: -1 }))
  for (let quarter = 0; quarter <= 64; quarter++) {
    const hour = 7 + quarter / 4
    const { x, z } = sunDirection(hour, season)
    const power = solarAltitude(hour, season) === null ? 0 : nightfall(hour, season)[1]
    const facing = [x, z, -x, -z]
    rows.forEach((row, i) => {
      const light = Math.max(0, facing[i] * power)
      row.samples.push(light)
      if (light > (row.samples[row.peak] ?? 1e-8)) row.peak = quarter
    })
  }
  return rows
}

export const windowGLSL = `
uniform vec3 toSun;
// The six side windows face along X. PlaneGeometry's U decreases towards +Z.
vec2 windowHit(vec3 p){
  float distanceToWall=22.5-sign(toSun.x)*p.x;
  return p.zy+toSun.zy*(distanceToWall/max(abs(toSun.x),.0001));
}
vec2 paneOffset(vec2 center){
  return fract(center*vec2(.173,.091))*vec2(.91,.31);
}
vec2 paneUV(vec2 hit){
  float u=-hit.x/7.5;
  vec2 center=vec2(sign(toSun.x)*22.5,-7.5*(floor(u)+.5));
  return vec2(fract(u),(hit.y-3.66)/24.)+paneOffset(center);
}
float opening(vec2 hit) {
  float edge=abs(fract(-hit.x/7.5)-.5);
  float aperture=(1.-smoothstep(.397,.443,edge))*smoothstep(3.78,4.15,hit.y)*(1.-smoothstep(26.6,27.3,hit.y));
  return aperture*step(-45.,hit.x)*step(hit.x,0.)*smoothstep(.02,.15,abs(toSun.x));
}
// The north ends of the transept have a second pair of 7.5 metre lancets,
// perpendicular to the side windows. Return UV, aperture and the side of the nave.
vec4 endPane(vec3 p) {
  if(abs(toSun.z)<.0001)return vec4(0.);
  float t=(-75.-p.z)/toSun.z;
  vec2 hit=p.xy+t*toSun.xy;
  float s=sign(hit.x);
  float u=(hit.x-s*26.25)/7.5;
  float h=(hit.y-3.66)/24.;
  float mask=(1.-smoothstep(.406,.452,abs(u)))*smoothstep(.01,.035,h)*(1.-smoothstep(.956,.993,h));
  return vec4(vec2(u+.5,h)+paneOffset(vec2(s*26.25,-75.)),mask*smoothstep(.0,.22,t)*(1.-smoothstep(16.,30.,t)),s);
}
`
