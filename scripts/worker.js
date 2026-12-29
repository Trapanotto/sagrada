// Generated after the Vite build. Each deployment and Pages subdirectory owns its caches.
const base = self.registration.scope
const prefix = 'sagrada:' + base + ':'
const name = (mode) => prefix + release.version + ':' + mode
const marker = base + '.offline-ready'
const staged = base + '.offline-staged'
const modes = ['basic', 'full']
let busy = false

// Only the active worker writes a ready marker. A waiting release may be
// replaced or stay installed for days while visitors change their selection.
async function committed() {
  const keys = (await caches.keys()).filter(key => key.startsWith(prefix))
  for (const key of keys.reverse()) {
    const ready = await caches.match(marker, { cacheName: key })
    if (!ready) continue
    const mode = await ready.text()
    if (modes.includes(mode)) return { mode, key }
  }
  return null
}

async function prepare(mode, send, source) {
  const key = name(mode)
  const target = await caches.open(key)
  const files = release.packages[mode]
  const controller = new AbortController()
  let timer, done = 0
  const watch = () => {
    clearTimeout(timer)
    timer = setTimeout(() => controller.abort(), 300000)
  }
  watch()
  try {
    for (let i = 0; i < files.length; i += 5) {
      await Promise.all(
        files.slice(i, i + 5).map(async (file) => {
          const url = base + file
          const cached = source && await caches.match(url, { cacheName: source })
          const response = cached || await fetch(url, {
            cache: 'reload', redirect: 'error', signal: controller.signal,
          })
          if (!response.ok) throw Error(file)
          await target.put(url, response)
          if (controller.signal.aborted) throw Error('Interrupted')
          watch()
          send({ done: ++done, total: files.length })
        }),
      )
    }
    await target.put(staged, new Response(mode))
  } catch (error) {
    controller.abort()
    await caches.delete(key)
    throw error
  } finally {
    clearTimeout(timer)
  }
}

async function promote(mode) {
  const key = name(mode)
  const target = await caches.open(key)
  if (!(await target.match(staged))) throw Error('Incomplete package')
  await target.put(marker, new Response(mode))
  return { mode, key }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const old = await committed()
      if (old && old.key !== name(old.mode)) await prepare(old.mode, () => {})
    })(),
  )
})

let active
const selected = () => (active ??= committed())
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      // Re-read the previous worker's choice after its last tab closes.
      let keep = await committed()
      if (keep && keep.key !== name(keep.mode)) {
        const { mode } = keep
        try {
          if (!(await caches.match(staged, { cacheName: name(mode) }))) {
            // A downgrade can use the staged full package even without network.
            const full = name('full')
            const source = mode === 'basic' && await caches.match(staged, { cacheName: full })
            await prepare(mode, () => {}, source ? full : undefined)
          }
          keep = await promote(mode)
        } catch {
          // A late upgrade without connectivity must keep its last complete build.
        }
      }
      active = Promise.resolve(keep)
      for (const key of await caches.keys()) {
        if (key.startsWith(prefix) && key !== keep?.key) await caches.delete(key)
      }
      await self.clients.claim()
    })(),
  )
})

async function save(mode, send) {
  const old = await selected()
  if (mode && old?.key === name(mode)) return
  let next = null
  if (mode) {
    await prepare(mode, send)
    next = await promote(mode)
  }
  if (old) await caches.delete(old.key)
  active = Promise.resolve(next)
}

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
        send({ mode: (await selected())?.mode ?? null, bytes: release.bytes, busy })
      } catch {
        send({ error: true })
      }
    })(),
  )
})
self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET' || !request.url.startsWith(base)) return
  const relative = request.url.slice(base.length).split('?')[0] || 'index.html'
  if (relative.startsWith('.offline-')) return
  event.respondWith(
    (async () => {
      const pack = await selected()
      if (pack) {
        const cached = await caches.match(base + relative, { cacheName: pack.key })
        if (cached) return cached
      }
      try {
        return await fetch(request)
      } catch (error) {
        if (pack && request.mode === 'navigate') {
          const gallery = new URL('tour.html', base)
          gallery.search = new URL(request.url).search
          return Response.redirect(gallery)
        }
        throw error
      }
    })(),
  )
})
