import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import puppeteer from 'puppeteer-core'
import { preview } from 'vite'
import { executablePath } from './browser.mjs'
import { watchCamera } from './flight.mjs'
import { begin, freeMouse, loose } from './mouse.mjs'

const downloads = await mkdtemp(join(tmpdir(), 'sagrada-tour-'))
const browser = await puppeteer.launch({ executablePath, headless: true, args: ['--enable-unsafe-swiftshader'] })
const server = await preview({ preview: { port: 0, host: '127.0.0.1' } })
try {
  const page = await browser.newPage()
  await freeMouse(page)
  await page.evaluateOnNewDocument(watchCamera)
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  const base = server.resolvedUrls.local[0] + '?qualitaet=leicht'
  const key = (k) => page.keyboard.press(k)
  const click = (s) => page.click(s)
  const camera = () => page.evaluate(async () => {
    for (let i = 0; i < 6; i++) await new Promise(requestAnimationFrame)
    return [...window.readEye(), ...window.readDirection(), window.readFov()]
  })
  const saved = (i) => '#saved-list > div:nth-child(' + i + ') button:first-child'
  const save = async () => {
    await key('m')
    await click('#save-view')
    await key('Escape')
  }
  const check = async (expected) => {
    const actual = await camera()
    assert.ok(actual.every((v, i) => Math.abs(v - expected[i]) < 0.001), JSON.stringify({ actual, expected }))
  }
  const current = () => page.$eval('#steps [aria-current=true]', (el) => el.title)
  await page.setViewport({ width: 1050, height: 780 })
  await page.goto(base + '#museum')
  await begin(page)
  const museum = await camera()
  await save()
  assert.ok(await page.$eval('#plan-views', (b) => b.hidden))
  await page.evaluate(() => { location.hash = 'mosaik' })
  await page.waitForFunction(() => window.readEye()[1] > 90)
  await key('x')
  const tower = await camera()
  await save()
  const plan = async () => {
    await key('m')
    await click('#plan-views')
    await click(saved(2))
    assert.ok(await page.$eval('#save-tour button', (el) => el.disabled))
    await click(saved(1))
  }
  const first = '#tour-list > div:first-child button:first-child'
  const remove = '#tour-list > div:first-child button:last-child'
  await plan()
  const name = 'Unter der Erde & über den Dächern'
  await page.type('#save-tour input', name)
  await key('Enter')
  assert.equal(await page.$eval(first, (el) => el.firstChild.textContent), name)
  assert.ok(await page.$eval(first, (el) => el === document.activeElement))
  const edit = '#tour-list > div:first-child button[aria-haspopup=dialog]'
  const stops = () => page.$$eval('#tour-editor li span', labels => labels.map(l => l.textContent))
  const collection = () => page.evaluate(() => JSON.parse(localStorage.getItem('sagrada.tours.v1')))
  const source = await collection()
  await click(edit)
  assert.deepEqual(await stops(), ['1. Museum', '2. Mosaik der Türme'])
  await click('#reverse-tour')
  await key('Escape')
  assert.deepEqual(await collection(), source)
  assert.ok(await page.$eval(edit, b => document.activeElement === b))
  await click(edit)
  await page.select('#tour-editor select', '0')
  assert.deepEqual(await stops(), ['1. Museum', '2. Mosaik der Türme', '3. Mosaik der Türme'])
  await click('#tour-editor li:last-child button:first-of-type')
  assert.deepEqual(await stops(), ['1. Museum', '2. Mosaik der Türme', '3. Mosaik der Türme'])
  await key('Enter')
  assert.deepEqual(await stops(), ['1. Mosaik der Türme', '2. Museum', '3. Mosaik der Türme'])
  await click('#tour-editor li:first-child button:last-child')
  assert.ok(await page.$eval('#tour-editor li button:last-child', b => b.disabled))
  await click('#tour-editor li:first-child button:nth-of-type(2)')
  assert.deepEqual(await stops(), ['1. Mosaik der Türme', '2. Museum'])
  await page.$eval('#tour-editor input', input => input.select())
  await page.keyboard.type('Reverse')
  await click('#copy-tour')
  const copied = await collection()
  assert.equal(copied[0].name, 'Reverse')
  assert.deepEqual(copied[0].stops, source[0].stops.slice().reverse())
  assert.deepEqual(copied[1], source[0])
  await click(edit)
  await click('#reverse-tour')
  await click('#apply-tour')
  assert.deepEqual((await collection())[0].stops, source[0].stops)
  await click(remove)
  const client = await page.createCDPSession()
  await client.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: downloads })
  await click('#tour-list button:nth-child(2)')
  let filename
  for (let i = 0; i < 100 && !filename; i++) {
    await new Promise(resolve => setTimeout(resolve, 50))
    filename = (await readdir(downloads)).find(f => f.endsWith('.json'))
  }
  assert.ok(filename)
  const path = join(downloads, filename)
  const file = await readFile(path, 'utf8')
  const data = JSON.parse(file)
  assert.equal(data.name, name)
  assert.equal(data.stops.length, 2)
  assert.equal(data.stops[1].format, '16:9')
  console.log('Tour download', Buffer.byteLength(file), 'bytes')
  await key('Escape')
  await plan()
  await click('#save-tour button')
  assert.match(await page.$eval(first, (el) => el.firstChild.textContent), /Museum → Mosaik/)
  await click(remove)
  await click('#undo-tour')
  assert.equal(await page.$$eval('#tour-list > div', (rows) => rows.length), 2)
  await click(remove)
  await click('#saved-toggle')
  for (let i = 0; i < 2; i++) await click('#saved-list > div:first-child button:last-child')
  // Import into an empty collection without any source bookmarks.
  await page.evaluate(() => localStorage.removeItem('sagrada.tours.v1'))
  await page.reload()
  await begin(page)
  await key('m')
  const upload = async (match) => {
    const [picker] = await Promise.all([page.waitForFileChooser(), click('#import-tour')])
    await picker.accept([path])
    await page.waitForFunction(text => document.querySelector('#tour-status').textContent.includes(text), {}, match)
  }
  await upload('importiert')
  assert.equal(await page.$eval(first, (el) => el.firstChild.textContent), name)
  await upload('bereits')
  assert.equal(await page.$$eval('#tour-list > div', rows => rows.length), 1)
  const original = await page.evaluate(() => localStorage.getItem('sagrada.tours.v1'))
  const invalid = [
    'oops', ' '.repeat(65537), JSON.stringify({ ...data, format: 'other' }),
    JSON.stringify({ ...data, stops: [data.stops[0]] }),
    ...[{ fov: 181 }, { fov: 1e-200 }, { yaw: 1e300 }, { link: 'invalid' }, { extra: true }, { grid: 'yes' }].map(fields =>
      JSON.stringify({ ...data, stops: [data.stops[0], { ...data.stops[1], ...fields }] })),
  ]
  for (const text of invalid) {
    await page.evaluate(text => {
      const input = document.querySelector('#tour-file')
      document.querySelector('#tour-status').textContent = ''
      const dt = new DataTransfer()
      dt.items.add(new File([text], 'test.json'))
      input.files = dt.files
      input.dispatchEvent(new Event('change'))
    }, text)
    await page.waitForFunction(() => document.querySelector('#tour-status').textContent.includes('gültige'))
    assert.equal(await page.evaluate(() => localStorage.getItem('sagrada.tours.v1')), original)
  }
  await page.reload()
  await begin(page)
  await page.setViewport({width: 320, height: 640})
  for (const [lang, label] of [['en','My tours'],['es','Mis rutas'],['ca','Les meves rutes'],['de','Meine Routen']]) {
    await page.select('#lang', lang)
    await key('m')
    assert.ok(await page.$eval('#plan-views', (el) => el.hidden))
    assert.equal(await page.$eval('#tour-toggle', (el) => el.textContent), label + ' · 1')
    await click('#tour-toggle')
    assert.ok(await page.$eval('dialog', (el) => el.scrollWidth <= el.clientWidth))
    await click(edit)
    assert.ok(await page.$eval('#tour-editor select', el => el.hidden))
    assert.ok(await page.$eval('#tour-editor', el => el.scrollWidth <= el.clientWidth))
    const titles = { en: 'Edit tour', de: 'Route bearbeiten', es: 'Editar ruta', ca: 'Edita la ruta' }
    assert.equal(await page.$eval('#edit-title', el => el.textContent), titles[lang])
    assert.match(await page.$eval('#tour-editor li:last-child', el => el.textContent), /16:9/)
    await click('#cancel-tour')
    await key('Escape')
  }
  await key('m')
  await click('#tour-toggle')
  await click(first)
  await loose(page)
  await check(museum)
  assert.equal(await current(), 'Museum')
  assert.equal(await page.$eval('#steps', (el) => el.ariaLabel), name)
  await key('n')
  await check(tower)
  assert.equal(await page.$eval('#photo-format', (el) => el.value), '16:9')
  await key('n')
  await page.evaluate(() => {
    const key = 'sagrada.tours.v1'
    const [original] = JSON.parse(localStorage.getItem(key))
    localStorage.setItem(key, JSON.stringify([null, { name: 'broken', stops: [null, null] }, original]))
  })
  await key('m')
  await click('#tour-toggle')
  assert.equal(await page.$$eval('#tour-list > div', (rows) => rows.length), 1)
  await click(remove)
  assert.ok(await page.$eval('#tour-toggle', (el) => el.hidden))
  await click('#undo-tour')
  assert.equal(await page.$eval(first, (el) => el.firstChild.textContent), name)
  await click(edit)
  await click('#reverse-tour')
  await page.evaluate(() => {
    const key = 'sagrada.tours.v1'
    const [tour] = JSON.parse(localStorage.getItem(key))
    localStorage.setItem(key, JSON.stringify([{...tour, name: 'New route'}, tour]))
  })
  await click('#apply-tour')
  assert.equal(await page.$eval(first, (el) => el.firstChild.textContent), 'New route')
  assert.equal(await page.$$eval('#tour-list > div', (rows) => rows.length), 2)
  assert.match(await page.$eval('#tour-status', (el) => el.textContent), /anderen Tab/)
  await key('Escape')
  const full = await page.evaluate(() => {
    const key = 'sagrada.tours.v1'
    const [tour] = JSON.parse(localStorage.getItem(key))
    const data = JSON.stringify(Array.from({ length: 12 }, (_, i) => ({ ...tour, name: 'Tour ' + i })))
    localStorage.setItem(key, data)
    return data
  })
  await key('m')
  await click('#tour-toggle')
  await click(edit)
  assert.ok(await page.$eval('#copy-tour', b => b.disabled))
  await click('#cancel-tour')
  await upload('12 Routen')
  assert.equal(await page.evaluate(() => localStorage.getItem('sagrada.tours.v1')), full)
  await page.evaluateOnNewDocument(() => {
    Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('Blocked', 'SecurityError') } })
  })
  await page.goto(base + '&lang=en#museum')
  await begin(page)
  await key('m')
  await upload('Tour imported')
  assert.match(await page.$eval('#tour-status', (el) => el.textContent), /reload/)
  assert.equal(await page.$eval(first, el => el.firstChild.textContent), name)
  await key('Escape')
  await save()
  await key('n')
  await save()
  await plan()
  await click('#save-tour button')
  assert.match(await page.$eval('#tour-status', (el) => el.textContent), /reload/)
  await key('Escape')
  await key('m')
  await click('#tour-toggle')
  await click(first)
  await loose(page)
  assert.equal(await current(), 'Museum')
  assert.deepEqual(errors, [])
  console.log('Saved tours: reorder, append, remove, reverse, copy, edit conflicts, file transfer, invalid files, duplicate imports, capacity, named and automatic titles, independent views, reload, camera and format, languages, undo, corrupt and blocked storage OK')
} finally {
  await rm(downloads, { recursive: true, force: true })
  await browser.close()
  await server.close()
}
