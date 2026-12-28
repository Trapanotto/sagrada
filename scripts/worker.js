// Generated after the Vite build. Each deployment and Pages subdirectory owns its caches.
const base = self.registration.scope
const prefix = 'sagrada:' + base + ':'
const name = (mode) => prefix + release.version + ':' + mode
const marker = base + '.offline-ready'
const modes = ['basic', 'full']
let busy = false
async function selected() {
  for (const mode of modes) {
    if (await caches.match(marker, { cacheName: name(mode) })) return mode
  }
  return null
}
async function save(mode, send) {
  const old = await selected()
  if (mode === old) return
  if (mode) {
    const files = release.packages[mode]
    const target = await caches.open(name(mode))
    let done = 0
    // A partial package never serves requests. Leave the previous choice intact on failure.
    try {
      for (let i = 0; i < files.length; i += 5) {
        await Promise.all(
          files.slice(i, i + 5).map(async (file) => {
            const url = base + file
            const response = await fetch(url, { cache: 'reload', redirect: 'error' })
            if (!response.ok) throw Error(file)
            await target.put(url, response)
          }),
        )
        done = Math.min(files.length, i + 5)
        send({ done, total: files.length })
      }
      await target.put(marker, new Response(mode))
    } catch (error) {
      await caches.delete(name(mode))
      throw error
    }
  }
  if (old) await caches.delete(name(old))
}
self.addEventListener('install', (event) => {
  // Keep the user's package on upgrade. A failed update leaves the old worker serving it.
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (!key.startsWith(prefix)) continue
        const ready = await caches.match(marker, { cacheName: key })
        if (!ready) continue
        const mode = await ready.text()
        if (modes.includes(mode)) await save(mode, () => {})
        break
      }
    })(),
  )
})
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith(prefix) && !modes.some((mode) => key === name(mode))) await caches.delete(key)
      }
      await self.clients.claim()
    })(),
  )
})
self.addEventListener('message', (event) => {
  const port = event.ports[0]
  if (!port) return
  const send = (data) => port.postMessage(data)
  const mode = event.data
  event.waitUntil(
    (async () => {
      try {
        if (mode !== 'status') {
          if (busy || (!modes.includes(mode) && mode !== null)) throw Error('Unavailable')
          busy = true
          try {
            await save(mode, send)
          } finally {
            busy = false
          }
        }
        send({ mode: await selected(), bytes: release.bytes })
      } catch {
        send({ error: true })
      }
    })(),
  )
})
const known = new Set(release.packages.full)
self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET' || !request.url.startsWith(base)) return
  const relative = request.url.slice(base.length).split('?')[0] || 'index.html'
  if (!known.has(relative)) return
  event.respondWith(
    (async () => {
      const mode = await selected()
      if (mode) {
        const cached = await caches.match(base + relative, { cacheName: name(mode) })
        if (cached) return cached
      }
      try {
        return await fetch(request)
      } catch (error) {
        if (mode && request.mode === 'navigate') return Response.redirect(base + 'tour.html')
        throw error
      }
    })(),
  )
})
