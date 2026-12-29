import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import puppeteer from 'puppeteer-core'
import { executablePath } from './browser.mjs'

// A real registration with a tab holding the previous worker open. Only the
// release ID changes, except for the accelerated idle timer in the last test.
const worker = readFileSync('dist/sw.js', 'utf8')
let revision = 1
let disconnected = false
let stalled = false
const server = createServer((req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname
  res.setHeader('Cache-Control', 'no-store')
  if (path === '/observer') return res.writeHead(200, { 'Content-Type': 'text/html' }).end('<title>Observer</title>')
  if (disconnected) return req.socket.destroy()
  if (path === '/sagrada/sw.js') {
    const code = revision === 6 ? worker.replace('controller.abort(), 300000', 'controller.abort(), 3000') : worker
    return res.writeHead(200, { 'Content-Type': 'text/javascript' })
      .end(code.replace(/"version":"[^"]+"/, '"version":"test-' + revision + '"'))
  }
  if (!/^\/sagrada\/[\w./-]+$/.test(path)) return res.writeHead(404).end()
  if (stalled && path.endsWith('/pack/familia.sgz')) return
  const mime = { js: 'text/javascript', css: 'text/css', html: 'text/html', webp: 'image/webp', webmanifest: 'application/manifest+json' }
  try {
    const bytes = readFileSync('dist/' + path.slice('/sagrada/'.length))
    res.writeHead(200, { 'Content-Type': mime[path.split('.').pop()] || 'application/octet-stream' }).end(bytes)
  } catch {
    res.writeHead(404).end()
  }
})
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
const browser = await puppeteer.launch({ executablePath, headless: true })
try {
  const base = 'http://127.0.0.1:' + server.address().port
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.setDefaultTimeout(90000)
  const open = async () => {
    await page.goto(base + '/sagrada/tour.html?lang=de')
    await page.click('#offline')
    await page.waitForSelector('#basic:enabled, #full:enabled')
  }
  const choose = async mode => {
    await page.click('#' + (mode ?? 'remove'))
    await page.waitForFunction(choice => {
      const status = document.querySelector('#status').textContent
      return choice ? status === 'Offline verfügbar · ' + (choice === 'basic' ? '2D' : '2D + 3D')
        : !status && document.querySelector('#basic').disabled === false
    }, {}, mode)
  }
  const stage = async () => {
    revision++
    await page.evaluate(async () => (await navigator.serviceWorker.ready).update().then(() => true))
    await page.waitForFunction(async () => (await navigator.serviceWorker.ready).waiting?.state === 'installed')
  }
  const activate = async expected => {
    await page.goto(base + '/observer')
    await page.waitForFunction(async () => {
      const r = await navigator.serviceWorker.getRegistration('/sagrada/')
      return r?.active?.state === 'activated' && !r.waiting && !r.installing
    })
    const keys = await page.evaluate(() => caches.keys())
    assert.deepEqual(keys, expected ? ['sagrada:' + base + '/sagrada/:' + expected] : [])
    disconnected = false
    await open()
  }
  await open()
  // Count watchdog resets during a real download, without waiting five minutes.
  await page.evaluate(() => {
    const schedule = window.setTimeout
    window.renewals = 0
    window.setTimeout = (fn, delay, ...args) => {
      if (delay === 300000) window.renewals++
      return schedule(fn, delay, ...args)
    }
  })
  await choose('basic')
  assert.ok(await page.evaluate(() => window.renewals > 2))
  await stage()
  await choose(null)
  await activate(null)
  console.log('Deletion while a new worker waits survives activation')

  await choose('full')
  await stage()
  await choose('basic')
  disconnected = true
  await activate('test-3:basic')
  assert.equal(await page.$eval('#basic', el => el.disabled), true)
  assert.ok(await page.evaluate(async () => !(await caches.match('/sagrada/index.html'))))
  console.log('Downgrade during update stays 2D without network')

  await stage()
  await choose('full')
  disconnected = true
  await activate('test-3:full')
  assert.equal(await page.$eval('#full', el => el.disabled), true)
  assert.ok(await page.evaluate(async () => !!(await caches.match('/sagrada/index.html'))))
  await stage()
  await activate('test-5:full')
  console.log('Last complete 3D build retained until a successful update')

  // Drop the final response after a successful save and expire the watchdog.
  await page.evaluate(() => {
    const post = ServiceWorker.prototype.postMessage
    const schedule = window.setTimeout
    let expire
    window.setTimeout = (fn, delay, ...args) => {
      if (delay === 300000) expire = fn
      return schedule(fn, delay, ...args)
    }
    ServiceWorker.prototype.postMessage = function (mode, ports) {
      if (mode !== 'basic') return post.call(this, mode, ports)
      const bridge = new MessageChannel()
      bridge.port1.onmessage = ({ data }) => {
        if (data.total) ports[0].postMessage(data)
        else expire()
      }
      post.call(this, mode, [bridge.port2])
    }
  })
  await choose('basic')
  console.log('Progress resets the watchdog and lost acknowledgements trigger a status check')
  await stage()
  await activate('test-6:basic')
  stalled = true
  await page.click('#full')
  await page.waitForFunction(() => document.querySelector('#status').textContent.includes('fehlgeschlagen'))
  assert.equal(await page.$eval('#basic', el => el.disabled), true)
  assert.equal(await page.$eval('#full', el => el.disabled), false)
  stalled = false
  await choose('full')
  assert.deepEqual(errors, [])
  console.log('Stalled transfer aborted, prior package intact and retry successful')
} finally {
  await browser.close()
  server.close()
}
