// `release` is prepended by the build. Cells carry their content hash in the name,
// so they are kept across releases. The shell belongs to one release.
const shell = 'visit-shell-' + release.version
const cells = 'visit-cells-1'
const limit = 90 // bundles kept for the next visit, about 20 MB

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(shell)
    await cache.addAll(release.shell.map((f) => new Request(f, { cache: 'no-cache' })))
    await self.skipWaiting()
  })())
})
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    // Also clears the packages of the former app at this address.
    const scope = self.registration.scope
    for (const key of await caches.keys())
      if ((key.startsWith('visit-') && key !== shell && key !== cells) || key.startsWith('sagrada:' + scope) || key === 'sagrada-walk-1') await caches.delete(key)
    await self.clients.claim()
  })())
})
self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return
  if (request.mode === 'navigate') {
    // Fresh page when online, the stored one otherwise.
    event.respondWith(fetch(request.url, { cache: 'no-cache', credentials: 'same-origin' }).catch(async () => (await caches.match('./', { cacheName: shell, ignoreVary: true })) ?? Response.error()))
    return
  }
  const cell = /\/world\/[0-9a-f]{10}\.bin$/.test(url.pathname)
  event.respondWith((async () => {
    const hit = (await caches.match(request, { cacheName: shell, ignoreVary: true })) ?? (cell ? await caches.match(request, { cacheName: cells, ignoreVary: true }) : undefined)
    if (hit) return hit
    const response = await fetch(request)
    // The large pictures are only kept by devices that use them.
    if (url.pathname.includes('/surface/') && response.ok) {
      const copy = response.clone()
      event.waitUntil(caches.open(shell).then((c) => c.put(request, copy)).catch(() => {}))
    }
    if (cell && response.ok) {
      const copy = response.clone()
      event.waitUntil((async () => {
        try {
          const cache = await caches.open(cells)
          await cache.put(request, copy)
          const keys = await cache.keys()
          for (const old of keys.slice(0, Math.max(0, keys.length - limit))) await cache.delete(old)
        } catch { /* Storage may be full. The visit does not depend on it. */ }
      })())
    }
    return response
  })())
})
