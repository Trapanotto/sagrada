import type { Ground, Point } from './ground'
import { coast, extent, north, quay } from './land'

// SVG geometry is in metres. Keep the visitor at the centre of a
// neighbourhood view and indicate the direction of the church off screen.
export function cityMap(map: SVGSVGElement, ground: Ground, x: number, z: number, inside: boolean) {
  const far = Math.max(Math.abs(x), Math.abs(z + 45)) > 145
  const background = map.querySelector('#district')!
  const direction = map.querySelector('#bearing')!
  const distance = document.getElementById('distance')!
  distance.hidden = !far
  map.classList.toggle('inside', inside)
  map.classList.toggle('city', far)
  if (!far) {
    map.setAttribute('viewBox', inside ? '-66 -65 132 130' : '-178 -180 356 360')
    return
  }
  const radius = 260
  map.setAttribute('viewBox', [x - radius, z + 45 - radius, radius * 2, radius * 2].join(' '))
  const outline = (points: Point[]) =>
    'M' + points.map(([a, b]) => Math.round(a) + ' ' + Math.round(b)).join('L') + 'Z'
  const sea: Point[] = []
  for (let i = Math.max(-extent, x - radius); i <= Math.min(extent, x + radius); i += 8)
    sea.push([i, coast(i)])
  const right = Math.min(extent, x + radius)
  const land = sea.length
    ? outline([...sea, [right, coast(right)], [right, -north], [sea[0][0], -north]])
    : ''
  const blocks = []
  for (const {
    box: [l, r, t, b],
    outline: shape,
  } of ground.nearby(x, z, radius)) {
    if ((r - l) * (b - t) < 7) continue
    blocks.push(
      outline(
        shape ?? [
          [l, t],
          [r, t],
          [r, b],
          [l, b],
        ],
      ),
    )
  }
  background.querySelector('#land')!.setAttribute('d', land)
  const pier = background.querySelector('rect')!
  pier.setAttribute('transform', `translate(${quay.x} ${quay.z}) rotate(${(quay.yaw * 180) / Math.PI})`)
  pier.setAttribute('x', String(-quay.w))
  pier.setAttribute('y', String(-quay.d))
  pier.setAttribute('width', String(2 * quay.w))
  pier.setAttribute('height', String(2 * quay.d))
  background.querySelector('#buildings')!.setAttribute('d', blocks.join(''))
  const length = Math.hypot(x, z + 45)
  const angle = (Math.atan2(-z - 45, -x) * 180) / Math.PI
  direction.setAttribute('transform', `translate(${x} ${z + 45}) rotate(${angle})`)
  const span = Math.min(214, length - 30)
  direction.querySelector('line')!.setAttribute('x2', String(span))
  direction.querySelector('path')!.setAttribute('transform', `translate(${span} 0)`)
  const value =
    length < 1000
      ? Math.round(length) + ' m'
      : (length / 1000).toLocaleString('de-DE', { maximumFractionDigits: 2 }) + ' km'
  distance.textContent = 'Sagrada Família · ' + value + ' Luftlinie'
}
