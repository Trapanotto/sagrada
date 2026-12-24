import * as T from 'three'

const { smoothstep } = T.MathUtils
const moonrise = 19.1
/** How far the night has come, and the strength of the sun, or later the moon. */
export const nightfall = (hour: number): [night: number, power: number] => [
  smoothstep(hour, 18, 20.25),
  hour < moonrise ? 1 - smoothstep(hour, 18, 19) : 0.035 * smoothstep(hour, moonrise + 0.1, 20.5),
]

// A composed solar arc for this model. Coordinates are shared with the two shadow cameras.
export function sunDirection(hour: number) {
  if (hour > moonrise) {
    // The moon climbs over the roofs beyond the pond and moves south.
    const t = (hour - moonrise) / (24 - moonrise)
    const height = 0.42 + 0.42 * t,
      turn = -0.62 + 0.95 * t
    return new T.Vector3(
      Math.cos(height) * Math.cos(turn),
      Math.sin(height),
      Math.cos(height) * Math.sin(turn),
    )
  }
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
