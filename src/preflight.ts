// Inlined in the document head by Vite. Use the same Cache Storage entry
// and the same response for speculation and decoding, also on repeat visits.
export {}
declare const PLAZA_FILE: string
declare const WALK_MODULES: string[]
declare global {
  interface Window {
    sagradaWalk: boolean
    sagradaPlaza?: Promise<{ response: Response; cached: boolean } | undefined>
    sagradaPreview?: Promise<ArrayBuffer | null>
  }
}

window.sagradaStops = new Map([[7, 'stadt-2'], [0, 'licht-1'], [2, 'licht-3'], [3, 'licht-4'], [5, 'stadt-3'], [9, 'aufstieg-4']])
window.sagradaPhoto = hash => {
  const trip = /^#rundgang\/(stadt|licht|krypta|aufstieg|gewoelbe|skulptur)\/([1-5])(?:\/|$)/.exec(hash)
  return trip ? trip[1] + '-' + trip[2] : window.sagradaStops.get(hash ? Number(hash.replace(/^#ort\//, '')) - 1 : 7)
}
const query = new URLSearchParams(location.search)
window.sagradaWalk = (!location.hash || /^#(?:ort\/(?:[1-9]|1[0-5])|krypta)$/.test(location.hash)) &&
  query.get('modell') !== '1' &&
  (query.get('schnell') === '1' || (!query.has('schnell') && !query.has('qualitaet')))
if (window.sagradaWalk) {
  for (const path of WALK_MODULES) {
    const link = document.createElement('link')
    link.rel = 'modulepreload'
    link.crossOrigin = 'anonymous'
    link.href = './' + path
    document.head.append(link)
  }
  const url = './pack/' + PLAZA_FILE
  window.sagradaPlaza = (async () => {
    try {
      const response = await caches.match(url, { cacheName: 'sagrada-walk-1' })
      if (response) return { response, cached: true }
    } catch {}
    const response = await fetch(url, { priority: 'high', signal: AbortSignal.timeout(20000) })
    return { response, cached: false }
  })().catch(() => undefined)
} else {
  const first = window.sagradaPhoto(location.hash)
  if (first) {
    const link = document.createElement('link')
    link.rel = 'preload'
    link.as = 'image'
    link.fetchPriority = 'high'
    link.href = './walks/stops/' + first + '.webp'
    document.head.append(link)
  }
  if ((!location.hash || location.hash === '#ort/8') &&
      'transferControlToOffscreen' in HTMLCanvasElement.prototype && 'DecompressionStream' in window) {
    window.sagradaPreview = fetch('./pack/mini-v2-0.gzbin', { priority: 'low' })
      .then(response => response.ok ? response.arrayBuffer() : null)
      .catch(() => null)
  }
}
