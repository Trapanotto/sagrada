import { walks } from './walks'

// Reuse the first tour photograph of each camera position.
const photos = new Map<string, string>()
for (const walk of walks) {
  walk.stops.forEach(({ place }, i) => {
    const hash = typeof place === 'number' ? '#ort/' + (place + 1) : place
    if (!photos.has(hash)) photos.set(hash, 'walks/stops/' + walk.cover + '-' + (i + 1) + '.webp')
  })
}

/** Only call with catalogue keys, never arbitrary URL fragments. */
export function viewImage(hash: string) {
  return photos.get(hash) ?? 'views/' + hash.slice(1).replaceAll('/', '-') + '.webp'
}
