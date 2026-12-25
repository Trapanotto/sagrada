import puppeteer from 'puppeteer-core'
import { watchCamera, checkFlight } from './flight.mjs'
import { checkMouseLook } from './look.mjs'
import { begin, freeMouse, loose } from './mouse.mjs'
import { checkCity } from './city.mjs'
import { preview } from 'vite'
import { mkdirSync, existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import assert from 'node:assert/strict'
// The build ships the packed files only, not the originals they were made from.
assert.deepEqual(readdirSync('dist/atelier').sort(), ['indirect.sgz', 'portraits.sgz'])
assert.ok(!existsSync('dist/materials'))
for (const [path, size] of Object.entries(JSON.parse(readFileSync('src/sizes.json', 'utf8'))))
  assert.equal(statSync('dist/pack/' + path).size, size, 'Run node scripts/pack.mjs: ' + path)
for (const file of readdirSync('dist/assets').filter((name) => name.endsWith('.js'))) {
  assert.doesNotMatch(readFileSync('dist/assets/' + file, 'utf8'), /WebGLRenderer|EffectComposer|N8AOPass/)
}
const model = /\.(?:glb|gltf|bin|fbx|obj|stl|blend|ply|dae|usdz)(?:$|[?#])/i
assert.deepEqual(
  readdirSync('dist', { recursive: true }).filter((path) => model.test(path)),
  [],
)
const executablePath = [
  process.env.BROWSER_PATH,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
].find((p) => p && existsSync(p))
const browser = await puppeteer.launch({
  executablePath,
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
const server = await preview({ preview: { port: 0, host: '127.0.0.1' } })
try {
  const page = await browser.newPage(),
    issues = []
  await freeMouse(page)
  await page.evaluateOnNewDocument(watchCamera)
  page.on('request', (req) => {
    if (model.test(req.url()) || req.url().includes('/models/')) issues.push(req.url())
  })
  page.on('response', (res) => {
    if (res.status() >= 400) issues.push(res.url())
  })
  page.on('console', (m) => {
    if (m.type() === 'error') {
      issues.push(m.text())
      console.error(m.text(), ...m.args().map((a) => a.toString()))
    }
  })
  page.on('pageerror', (e) => {
    issues.push(e.message)
    console.error(e.message)
  })
  await page.setViewport({ width: process.env.HD ? 1920 : 1120, height: process.env.HD ? 1080 : 720 })
  // Listen after the compressor without changing the physical output or system volume.
  await page.evaluateOnNewDocument(() => {
    const Original = AudioContext
    window.AudioContext = class extends Original {
      constructor(...args) {
        super(...args)
        window.audioProbe = { context: this, steps: 0, peak: 0 }
      }
      createDynamicsCompressor() {
        const limiter = super.createDynamicsCompressor()
        const meter = this.createAnalyser()
        limiter.connect(meter)
        const signal = new Float32Array(meter.fftSize)
        setInterval(() => {
          meter.getFloatTimeDomainData(signal)
          for (const value of signal) audioProbe.peak = Math.max(audioProbe.peak, Math.abs(value))
        }, 24)
        return limiter
      }
      createBufferSource() {
        const source = super.createBufferSource()
        const start = source.start.bind(source)
        source.start = (...args) => {
          if (source.buffer?.duration < 0.5) audioProbe.steps++
          start(...args)
        }
        return source
      }
    }
  })
  await page.evaluateOnNewDocument(() => {
    window.percents = []
    addEventListener('DOMContentLoaded', () => {
      const bar = document.querySelector('#progress')
      new MutationObserver(() => percents.push(Number(bar.getAttribute('aria-valuenow')))).observe(bar, {
        attributeFilter: ['aria-valuenow'],
      })
    })
  })
  await page.goto(server.resolvedUrls.local[0])
  await page.waitForSelector('aside.ready,aside > button:not([hidden])', { timeout: 60000 })
  assert.equal(await page.$eval('aside', (el) => el.className), 'ready', issues.join('\n'))
  await begin(page)
  const counts = await page.evaluate(() => window.percents)
  assert.ok(counts.length > 25, 'The loading bar should move often: ' + counts)
  assert.ok(counts.every((v, i) => !i || v > counts[i - 1]) && counts.at(-1) === 100, 'Loading ran backwards: ' + counts)
  // The full scans and the simplified shapes arrive while the visit already runs.
  await page.waitForSelector('html[data-complete]', { timeout: 60000 })
  const capture = async (n) => {
    await page.evaluate(
      () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
    )
    // Allow all sixteen subpixel samples to settle at stationary viewpoints.
    if (!['-approach', '-doors'].includes(n))
      await page.evaluate(async () => {
        for (let i = 0; i < 20; i++) await new Promise(requestAnimationFrame)
      })
    const jpg = await page.screenshot({ path: 'view' + n + '.jpg', quality: 97 })
    console.log(n, await page.$eval('h1', (h) => h.innerText))
    return jpg
  }
  const choosePlace = async (index) => {
    const area = [[0, 1, 2, 3, 4, 12, 14], [5, 6, 7], [9, 10, 13], [8]].findIndex((group) =>
      group.includes(index),
    )
    await page.click('#areas button:nth-child(' + (area + 1) + ')')
    await page.click('#links button[data-index="' + index + '"]')
    await loose(page)
  }
  if (!process.env.VIEWS || process.env.ENTRY) {
    const locationOnMap = async () => {
      await page.keyboard.press('m')
      await page.click('#show-map')
      const xy = await page.$eval('#plan .visitor', (e) => {
        const { matrix } = e.transform.baseVal.getItem(0)
        return [matrix.e, matrix.f]
      })
      await page.keyboard.press('Escape')
      return xy
    }
    const ground = async () => assert.equal(await page.$eval('#mode', (b) => b.ariaPressed), 'false')
    await ground()
    await capture('-start')
    assert.deepEqual(await locationOnMap(), [64, -60])
    await page.keyboard.press('h')
    await capture('-outside')
    await page.keyboard.press('Escape')
    assert.equal(await page.evaluate(() => !!window.audioProbe), false)
    await page.click('#sound')
    await page.waitForFunction(() => audioProbe.context.state === 'running')
    assert.equal(await page.$eval('#sound', (b) => b.ariaPressed), 'true')
    // Traverse the door using keyboard input alone, independent of the optional walk.
    await page.keyboard.down('w')
    await page.waitForFunction(() => document.querySelector('h1').textContent === 'Querschiff', {
      timeout: 60000,
    })
    await page.keyboard.up('w')
    await ground()
    const [x, z] = await locationOnMap()
    assert.ok(x < 29 && x > 25 && Math.abs(z + 60) < 0.01, JSON.stringify([x, z]))
    await page.keyboard.press('h')
    await capture('-inside')
    const sound = await page.evaluate(() => ({ steps: audioProbe.steps, peak: audioProbe.peak }))
    console.log('Audio', sound)
    assert.ok(sound.steps >= 40 && sound.steps <= 48 && sound.peak > 0.001 && sound.peak < 1)
    await page.keyboard.press('t')
    await page.waitForFunction(() => audioProbe.context.state === 'suspended')
    assert.equal(await page.$eval('#sound', (b) => b.ariaPressed), 'false')
    await page.keyboard.press('Escape')
    await page.click('#menu')
    await choosePlace(7)
    await page.click('#enter')
    await new Promise((r) => setTimeout(r, 1100))
    await page.keyboard.press('Escape')
    const [paused] = await locationOnMap()
    assert.ok(paused < 64 && paused > 53)
    await page.keyboard.press('r')
    await page.click('#enter')
    await page.keyboard.press('h')
    await new Promise((r) => setTimeout(r, 10500))
    await capture('-approach')
    await new Promise((r) => setTimeout(r, 1950))
    await capture('-doors')
    await page.waitForSelector('#arrival[hidden]', { timeout: 60000 })
    await capture('-arrival')
    assert.equal(await page.$eval('h1', (e) => e.textContent), 'Vierung')
    await page.keyboard.press('Escape')
    const [end, endZ] = await locationOnMap()
    assert.ok(Math.abs(end) < 0.01 && Math.abs(endZ + 60) < 0.01, JSON.stringify([end, endZ]))
    await ground()
    await page.click('#clock')
    await page.click('#sun button[data-hour="16.5"]')
    await page.keyboard.press('Escape')
    await page.click('#clock')
    for (const pressed of ['true', 'false']) {
      await page.click('#rain')
      assert.equal(await page.$eval('#rain', (b) => b.getAttribute('aria-pressed')), pressed)
    }
    // The time lapse moves the clock by itself. Choosing an hour ends it.
    const hour = () => page.$eval('#sun input[type=range]', (range) => range.valueAsNumber)
    const before = await hour()
    await page.click('#lapse')
    await page.waitForFunction(
      (t) => document.querySelector('#sun input[type=range]').valueAsNumber !== t,
      { timeout: 20_000 },
      before,
    )
    assert.equal(await page.$eval('#lapse', (b) => b.getAttribute('aria-pressed')), 'true')
    await page.click('#sun button[data-hour="16.5"]')
    assert.equal(await page.$eval('#lapse', (b) => b.getAttribute('aria-pressed')), 'false')
    const chosen = await hour()
    await new Promise((done) => setTimeout(done, 1500))
    assert.equal(await hour(), chosen)
    await page.keyboard.press('Escape')
    // A photograph is a real picture, finer than the screen, and the walk goes on afterwards.
    const photo = await page.evaluate(async () => {
      const canvas = document.querySelector('canvas'),
        width = canvas.width
      const click = HTMLAnchorElement.prototype.click
      const file = new Promise((resolve) => {
        HTMLAnchorElement.prototype.click = function () {
          resolve({ name: this.download, url: this.href })
        }
      })
      document.querySelector('#photo').click()
      const { name, url } = await file
      HTMLAnchorElement.prototype.click = click
      const picture = await createImageBitmap(await (await fetch(url)).blob())
      await new Promise((next) => setTimeout(next, 300))
      return { name, wide: picture.width, high: picture.height, before: width, after: canvas.width }
    })
    assert.match(photo.name, /^sagrada-vierung-16-30\.jpg$/)
    assert.ok(photo.wide >= 2 * photo.before && Math.abs(photo.wide / photo.high - 1.6) < 0.4, JSON.stringify(photo))
    assert.equal(photo.after, photo.before)
    console.log('Foto', photo.wide, 'x', photo.high)
  }
  if (process.env.COVERS) {
    mkdirSync('public/walks', { recursive: true })
    await page.setViewport({ width: 736, height: 460 })
    for (const [name, i] of [
      ['licht', 0],
      ['aufstieg', 13],
      ['stadt', 8],
    ]) {
      await page.click('#menu')
      await choosePlace(i)
      await page.keyboard.press('h')
      await page.evaluate(
        () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
      )
      await page.screenshot({ path: 'public/walks/' + name + '.jpg', quality: 91 })
      await page.keyboard.press('Escape')
    }
    await page.setViewport({ width: process.env.HD ? 1920 : 1120, height: process.env.HD ? 1080 : 720 })
  }
  // The view over the city keeps its link, but no list leads there.
  const names = Object.fromEntries(
    await page.$$eval('#links [data-index]', (bs) => bs.map((b) => [b.dataset.index, b.textContent.slice(2)])),
  )
  assert.equal(Object.keys(names).length, 14)
  assert.ok(!('11' in names))
  for (const n of (process.env.VIEWS || Object.keys(names).join(',')).split(',')) {
    await page.click('#menu')
    await choosePlace(+n)
    assert.equal(await page.$eval('h1', (h) => h.textContent), names[n])
    if ([12, 13, 14].includes(+n)) assert.equal(await page.$eval('#mode', (b) => b.ariaPressed), 'false')
    await capture(n)
    if (n === '5' || n === '6') {
      const time = await page.$eval('time', (e) => e.textContent)
      // The full walk chose evening explicitly. Preserve that exposure when comparing photos.
      if (!process.env.VIEWS || process.env.ENTRY) assert.equal(time, '16:30')
      else if (process.env.VIEWS?.startsWith('5,6')) assert.equal(time, n === '5' ? '17:15' : '11:45')
    }
    if (+n === 7) {
      await page.click('#clock')
      await page.click('#sun button[data-hour="7.5"]')
      await page.keyboard.press('Escape')
      await page.click('#reliefs')
      assert.ok(await page.$eval('#sculpture', (b) => !b.hidden))
      for (const [id, name] of [
        ['group', 'group'],
        ['closeup', 'closeup'],
        ['hope', 'hope-detail'],
        ['group', 'hope'],
        ['faith', 'faith'],
        ['closeup', 'faith-detail'],
      ]) {
        await page.click('#' + id)
        assert.equal(await page.$eval('#' + id, (b) => b.ariaPressed), 'true')
        assert.equal(
          await page.$eval(
            name.includes('detail') || name === 'closeup' ? '#closeup' : '#group',
            (b) => b.ariaPressed,
          ),
          'true',
        )
        assert.equal(await page.$eval('#mode', (b) => b.ariaPressed), 'true')
        await page.keyboard.press('h')
        await capture('-' + name)
        await page.keyboard.press('Escape')
      }
      await page.click('#street')
      await page.click('#clock')
      await page.click('#sun button[data-hour="16.5"]')
      await page.keyboard.press('Escape')
      assert.equal(await page.$eval('#mode', (b) => b.ariaPressed), 'false')
    }
    if (process.env.HD && [0, 3, 7, 8, 10, 11, 12, 13].includes(+n)) {
      await page.keyboard.press('h')
      await page.screenshot({ path: 'view' + n + '-clean.jpg', quality: 98 })
      await page.keyboard.press('Escape')
    }
  }
  if (!process.env.VIEWS) {
    await page.keyboard.press('m')
    assert.equal(await page.$$eval('#areas button', (bs) => bs.length), 4)
    await page.$$eval('#areas img', (images) => Promise.all(images.map((im) => im.decode())))
    assert.ok(await page.$eval('#results', (e) => e.hidden))
    await capture('-places')
    for (const far of ['glories', 'strand', 'barcelona']) {
      await page.$eval('#find-place', (input) => (input.value = ''))
      await page.type('#find-place', far)
      assert.equal(await page.$eval('#no-match', (e) => e.hidden), false, far)
    }
    await page.$eval('#find-place', (input) => (input.value = ''))
    await page.type('#find-place', 'Harfenist')
    await page.keyboard.press('Enter')
    await page.waitForFunction(() => document.querySelector('h1').textContent.includes('Harfenist'))
    await loose(page)
    await checkFlight(page)
    await page.keyboard.press('m')
    await page.type('#find-place', 'Gaudi')
    assert.equal(await page.$eval('#links div:not([hidden]) [data-index]', (b) => b.dataset.index), '8')
    await page.keyboard.press('Escape')
    assert.ok(await page.$eval('dialog', (d) => d.open))
    await page.type('#find-place', 'xyznotfound')
    assert.equal(await page.$eval('#no-match', (e) => e.hidden), false)
    await page.click('#show-map')
    await capture('-map')
    await page.click('#map-destinations [data-hash="#ort/1"]')
    await loose(page)
    await page.keyboard.press('f')
    assert.equal(await page.$eval('#mode', (b) => b.ariaPressed), 'true')
    await checkFlight(page)
    await page.click('#clock')
    await page.focus('#sun input')
    await page.keyboard.press('ArrowLeft')
    assert.equal(await page.$eval('time', (e) => e.textContent), '07:45')
    await page.keyboard.press('Escape')
    await page.keyboard.press('h')
    assert.equal(await page.$eval('main', (e) => e.hidden), true)
    await page.keyboard.press('Escape')
    assert.equal(await page.$eval('main', (e) => e.hidden), false)
  }
  if (!process.env.VIEWS || process.env.WALKS) {
    const title = () => page.$eval('h1', (h) => h.textContent)
    const time = () => page.$eval('time', (t) => t.textContent)
    const idle = () => page.$eval('#observation', (n) => n.hidden)
    const openWalk = async (i) => {
      await page.keyboard.press('g')
      await page.$$eval('#choices img', (imgs) => Promise.all(imgs.map((img) => img.decode())))
      if (i === 0) await capture('-walks')
      await page.click('#choices button:nth-child(' + (i + 1) + ')')
      assert.equal(await idle(), false)
      assert.equal(await page.$eval('#back', (b) => b.disabled), true)
    }
    const seen = new Set()
    for (let i = 0; i < 3; i++) {
      await openWalk(i)
      for (let j = 0; j < 5; j++) {
        const stop = await title()
        seen.add(stop)
        assert.equal(await page.$eval('#steps button[aria-current=true]', (b) => b.title), stop)
        assert.equal(await page.$$eval('#steps button', (bs) => bs.length), 5)
        assert.ok(await page.$eval('#observation p', (p) => p.textContent.length > 30))
        assert.equal(
          await page.evaluate(
            () =>
              document.body.scrollWidth <= innerWidth &&
              document.querySelector('.tools').getBoundingClientRect().right <= innerWidth,
          ),
          true,
        )
        if (!j || process.env.WALKS) await capture('-trip-' + i + '-' + j)
        if (!i && !j) {
          assert.equal(await time(), '16:30')
          const samples = []
          for (const t of [7.5, 12, 16.5]) {
            await page.click('#clock')
            await page.click('#sun button[data-hour="' + t + '"]')
            assert.equal(await time(), { 7.5: '07:30', 12: '12:00', 16.5: '16:30' }[t])
            if (t === 7.5) await capture('-presets')
            await page.keyboard.press('Escape')
            await page.keyboard.press('h')
            const frame = await capture('-light-' + t)
            // Compare downsampled luminance in the scene with all UI hidden.
            const grid = await page.evaluate(async (data) => {
              const img = new Image()
              img.src = 'data:image/jpeg;base64,' + data
              await img.decode()
              const ctx = new OffscreenCanvas(24, 16).getContext('2d')
              ctx.imageSmoothingQuality = 'high'
              ctx.drawImage(img, 0, 0, 24, 16)
              const pixels = ctx.getImageData(0, 0, 24, 16).data
              return Array.from(
                { length: 384 },
                (_, i) => (pixels[4 * i] + pixels[4 * i + 1] + pixels[4 * i + 2]) / 3,
              )
            }, Buffer.from(frame).toString('base64'))
            assert.ok(Math.max(...grid) - Math.min(...grid) > 55, 'Scene has insufficient contrast')
            for (const prev of samples) {
              const delta = grid.reduce((sum, n, i) => sum + Math.abs(n - prev[i]), 0) / grid.length
              assert.ok(delta > 2, 'No visible lighting change at ' + t)
            }
            samples.push(grid)
            await page.keyboard.press('Escape')
          }
          await page.keyboard.press('n')
          assert.equal(await time(), '07:30')
          await page.keyboard.press('p')
          assert.equal(await title(), stop)
          assert.equal(await time(), '16:30')
        }
        if (j === 4) assert.match(await page.$eval('#next', (n) => n.textContent), /Fertig/)
        await page.click('#next')
        if (j === 4) {
          assert.ok(await idle())
          assert.equal(await title(), stop)
        }
      }
    }
    assert.deepEqual(seen, new Set(Object.values(names)))
    await page.click('#walks')
    await page.click('#choices button')
    await page.click('#steps button:nth-child(3)')
    assert.equal(await title(), names[2])
    await page.click('#leave')
    assert.ok(await idle())
    assert.equal(await title(), names[2])
    await page.click('#walks')
    await page.click('#all-places')
    await choosePlace(0)
    assert.equal(await title(), names[0])
    console.log('3 tours, 15 stops, light controls and free visit OK')
  }
  if (!process.env.VIEWS || process.env.VIEWS?.split(',').includes('11')) {
    await page.click('#menu')
    await page.click('#areas button:nth-child(2)')
    assert.equal(await page.$eval('#more', (e) => e.open), false)
    await page.click('#more summary')
    await page.click('#studies button')
    await loose(page)
    assert.equal(await page.$eval('h1', (h) => h.textContent), 'Maria mit Kind')
    for (const [hash, title] of [
      ['madonna', 'Maria mit Kind'],
      ['kind', 'Das schlafende Kind'],
      ['josef', 'Josef mit Lilienstab'],
      ['giebel', 'Giebel des Langhauses'],
      ['passion', 'Passionsportal'],
      ['kreuzweg', 'Veronika mit dem Tuch'],
      ['gloria', 'Baustelle der Glorie'],
      ['vorhalle', 'Gerüst am Südportal'],
      ['apsis', 'Chorumgang'],
      ['wasserspeier', 'Schnecke der Apsis'],
      ['fruechte', 'Früchte des Langhauses'],
      ['lebensbaum', 'Lebensbaum'],
      ['mosaik', 'Mosaik der Türme'],
      ['ufer', 'Seerosen am Ufer'],
      ['garten', 'Am Teich'],
      ['fenster', 'Maßwerk'],
      ['harfe', 'Harfe'],
      ['lilie', 'Lilie'],
      ['palme', 'Palmsäule'],
      ['platane', 'Platane'],
      ['stadt', 'Straßenecke'],
      ['dach', 'Dachterrassen'],
      ['costa', 'Blick zum Meer'],
      ['serra', 'Über den Dächern'],
      ['musiker', 'Harfenist'],
      ['dorn', 'Am Agavenbeet'],
      ['krone', 'Morgens unter Platanen'],
      ['blatt', 'Am Zweig'],
      ['aeste', 'Licht im Laub'],
      ['saum', 'Faltenwurf der Harfe'],
      ['mantel', 'Verleugnung des Petrus'],
      ['glories', 'Stadt am Meer'],
      ['dachmeer', 'Dächer im Abendlicht'],
      ['augen', 'Blick des Harfenisten'],
      ['trommeln', 'Säulentrommeln'],
      ['schmerz', 'Christus an der Säule'],
      ['lichtblatt', 'Blätter im Gegenlicht'],
      ['fenstermeer', 'Stadt im Morgenlicht'],
      ['patios', 'Blick zur Torre Glòries'],
      ['eixample', 'Eixample'],
    ]) {
      await page.goto(server.resolvedUrls.local[0] + '#' + hash)
      await page.waitForFunction((name) => document.querySelector('h1').textContent === name, {}, title)
      await page.keyboard.press('h')
      const shot = await capture('-' + hash)
      if (hash === 'ufer' && process.env.HD) {
        // Detect horizontal seams in the open water below the pads.
        // Compare the mean green channel with the two adjacent scanlines.
        const jump = await page.evaluate(async (data) => {
          const img = new Image()
          img.src = 'data:image/jpeg;base64,' + data
          await img.decode()
          const w = img.width,
            h = img.height
          const ctx = new OffscreenCanvas(w, h).getContext('2d')
          ctx.drawImage(img, 0, 0)
          const p = ctx.getImageData(0, 0, w, h).data
          let worst = 0
          for (let y = Math.ceil(0.825 * h); y < h - 4; y++) {
            let sum = 0
            for (let x = 200; x < w - 60; x++) {
              const i = (y * w + x) * 4 + 1
              sum += 0.5 * (p[i - 4 * w] + p[i + 4 * w]) - p[i]
            }
            worst = Math.max(worst, Math.abs(sum / (w - 260)))
          }
          return worst
        }, Buffer.from(shot).toString('base64'))
        assert.ok(jump < 3, 'Horizontal seam in lake reflection ' + jump)
        console.log('Water row contrast', jump.toFixed(2))
      }
      await page.keyboard.press('Escape')
    }
  }
  if (!process.env.VIEWS || process.env.VIEWS === '7') {
    for (const [hash, id, title] of [
      ['hoffnungsportal', 'hope', 'Flucht nach Ägypten'],
      ['glaubensportal', 'faith', 'Maria und Elisabeth'],
      ['geburtsportal', 'birth', 'Geburt Jesu'],
    ]) {
      await page.goto(server.resolvedUrls.local[0] + '#' + hash)
      await page.waitForSelector('#' + id + '[aria-pressed=true]')
      assert.equal(await page.$eval('#group', (b) => b.ariaPressed), 'true')
      assert.equal(await page.$eval('time', (e) => e.textContent), '07:30')
      assert.equal(await page.$eval('h1', (e) => e.textContent), title)
    }
    await capture('-portal')
    for (const [id, title] of [
      ['platz', 'Geburtsfassade'],
      ['portal', 'Mittelportal'],
      ['schwelle', 'Schwelle'],
      ['querschiff', 'Querschiff'],
      ['vierung', 'Vierung'],
    ]) {
      await page.goto(server.resolvedUrls.local[0] + '#' + id)
      await page.waitForFunction((name) => document.querySelector('h1').textContent === name, {}, title)
      assert.equal(await page.$eval('#mode', (b) => b.ariaPressed), 'false')
      assert.equal(await page.$eval('time', (e) => e.textContent), '08:00')
    }
  }
  if (!process.env.VIEWS) {
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])
    await page.keyboard.press('m')
    await choosePlace(7)
    // The small plan follows the visitor, hides on request and keeps out of the way far from the basilica.
    const small = () => page.$eval('#minimap', (e) => (e.hidden ? '' : e.querySelector('.plan').style.transform))
    const settled = () => new Promise((resolve) => setTimeout(resolve, 400))
    await settled()
    const drawn = await small()
    assert.match(drawn, /translate/)
    await page.keyboard.press('v')
    await settled()
    assert.equal(await small(), '')
    await page.keyboard.press('v')
    await settled()
    assert.equal(await small(), drawn)
    await checkMouseLook(page)
    await checkCity(page)
    await page.keyboard.press('m')
    await choosePlace(7)
    await page.keyboard.press('r')
    await page.click('#enter')
    await new Promise((resolve) => setTimeout(resolve, 510))
    await page.keyboard.press('Escape')
    await page.setViewport({ width: 880, height: 680 })
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(r)))
    assert.ok(
      await page.evaluate(() =>
        [...document.querySelectorAll('footer button')].every(
          (b) => b.getBoundingClientRect().right <= innerWidth,
        ),
      ),
    )
  }
  assert.equal(await page.evaluate(() => document.querySelector('canvas').getContext('webgl2').getError()), 0)
  assert.deepEqual(issues, [])
} finally {
  server.httpServer.close()
  await browser.close()
}
