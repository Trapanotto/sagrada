import { createServer } from 'vite'
import { test } from 'node:test'
import assert from 'node:assert/strict'

const vite = await createServer({
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false, ws: false },
  appType: 'custom',
})
const { pacemaker, frameTimer } = await vite.ssrLoadModule('/src/pace.ts')
const { quality, advise } = await vite.ssrLoadModule('/src/quality.ts')
const { languages, getLang, setLang, dict, tr } = await vite.ssrLoadModule('/src/i18n.ts')
const { studies, cityStarts } = await vite.ssrLoadModule('/src/route.ts')
const { sites } = await vite.ssrLoadModule('/src/below.ts')
const { sunDirection, nightfall } = await vite.ssrLoadModule('/src/daylight.ts')
const { photoFrame, croppedFov } = await vite.ssrLoadModule('/src/photoFrame.ts')
await vite.close()

test('custom JPEG formats crop the viewfinder without exceeding the GPU or 16:9 pixel budget', () => {
  for (const [width, height] of [[1920, 1080], [390, 844], [600, 600]]) {
    for (const limit of [2560, 3840]) for (const texture of [2048, 8192]) {
      const edge = Math.min(limit, texture)
      for (const format of ['16:9', '3:2', '1:1', '4:5', '9:16', '21:9']) {
        const [x, y] = format.split(':').map(Number)
        const frame = photoFrame({ width, height, limit, format }, texture)
        assert.equal(frame.width * y, frame.height * x)
        assert.ok(Math.max(frame.width, frame.height) <= edge)
        assert.ok(frame.width * frame.height <= edge * edge * 9 / 16)
        const fov = croppedFov(80, frame.share)
        const visible = Math.tan(fov * Math.PI / 360) / Math.tan(80 * Math.PI / 360)
        assert.ok(Math.abs(visible - Math.min(1, width / height / (x / y))) < 1e-10)
      }
    }
  }
  assert.deepEqual(photoFrame({ width: 1400, height: 900, format: '', limit: 3840 }, 4096),
    { width: 3840, height: 2469, share: 1 })
})

/** A device whose full picture takes `cost` ms, seen for some seconds on a display with 60 beats. */
function watch(pace, cost, seconds) {
  const seen = []
  for (let i = 0; i < seconds; i++) {
    const at = quality.steps.indexOf(pace.step)
    const work = cost(i) * pace.step.share ** 2 * (1 - 0.08 * Math.min(at, 2))
    const time = Math.max(work, pace.even ? 33.4 : 16.7)
    pace.judge(time, 1)
    seen.push({ share: pace.step.share, even: pace.even, at: quality.steps.indexOf(pace.step) })
  }
  return seen
}

test('each speed sample spans a second of drawn frames at different refresh rates', () => {
  for (const fps of [20, 30, 60, 90, 120, 144]) {
    const timer = frameTimer()
    for (let i = 1; i <= 3 * fps; i++) {
      const sample = timer.add(1 / fps)
      if (i % fps) assert.equal(sample, undefined)
      else {
        assert.ok(Math.abs(sample.seconds - 1) < 1e-8)
        assert.ok(Math.abs(sample.ms - 1000 / fps) < 1e-8)
      }
    }
  }
})

test('isolated pauses are ignored, consecutive stalls trigger early adaptation and reset', () => {
  const timer = frameTimer()
  for (let i = 0; i < 4; i++) assert.equal(timer.add(0.07), undefined)
  assert.equal(timer.add(0.07).ms, 100)
  timer.add(0.04)
  timer.reset()
  timer.add(0.07)
  for (let i = 0; i < 24; i++) assert.equal(timer.add(0.04), undefined)
  assert.ok(Math.abs(timer.add(0.04).ms - 40) < 1e-8)
})

test('a fast device keeps everything', () => {
  const seen = watch(pacemaker(quality, true), () => 9, 120)
  assert.ok(seen.every((s) => s.at === 0 && !s.even))
})
test('a sharp picture stays whole at thirty pictures a second', () => {
  const seen = watch(pacemaker(quality, true), () => 30, 300)
  assert.ok(seen.every((s) => s.share === 1))
  assert.ok(seen.filter((s) => s.even).length > 240)
})
test('a sharp picture never loses more than fifteen percent of its width', () => {
  const seen = watch(pacemaker(quality, true), () => 200, 600)
  assert.ok(Math.min(...seen.map((s) => s.share)) >= 0.85)
})
test('a fluid picture may shrink and does not wait for every second beat', () => {
  const seen = watch(pacemaker(quality, false), () => 30, 120)
  assert.ok(seen.every((s) => !s.even))
  assert.ok(seen.at(-1).share < 0.85)
})
test('after a short jam the picture recovers', () => {
  for (const sharp of [true, false]) {
    const seen = watch(pacemaker(quality, sharp), (i) => (i < 6 ? 90 : 9), 400)
    assert.equal(seen.at(-1).at, 0)
    assert.equal(seen.at(-1).even, false)
  }
})
test('changing to a sharp picture brings all pixels back at once', () => {
  const pace = pacemaker(quality, false)
  watch(pace, () => 40, 60)
  pace.prefer(true)
  assert.equal(pace.step.share, 1)
})

test('every device gets a setting that suits it', () => {
  const device = (name, speed, more = {}) => advise({ name, speed, memory: 8, touch: false, ...more })
  assert.equal(device('NVIDIA GeForce RTX 3080', 1), 'ultra')
  assert.equal(device('NVIDIA GeForce GTX 1060', 0.15), 'hoch')
  assert.equal(device('Intel(R) Iris(R) Xe Graphics', 0.07), 'mittel')
  assert.equal(device('Intel(R) UHD Graphics 620', 0.014), 'leicht')
  // The processor's own graphics never get the large textures, however fast they calculate.
  assert.equal(device('Intel(R) Arc(TM) Graphics', 0.2), 'mittel')
  assert.equal(device('Adreno (TM) 750', 0.12, { touch: true }), 'mittel')
  assert.equal(device('Mali-G57', 0.02, { touch: true }), 'leicht')
  assert.equal(device('NVIDIA GeForce RTX 3080', 1, { memory: 2 }), 'leicht')
  // Without a measurement the name decides, as before.
  assert.equal(device('Mali-G57', NaN, { touch: true }), 'leicht')
  assert.equal(device('NVIDIA GeForce RTX 3080', NaN), 'hoch')
})

test('i18n defaults to German and covers all stations, tours and UI strings', () => {
  assert.equal(getLang(), 'de')
  for (const lang of languages) {
    setLang(lang, false)
    const d = dict()
    assert.equal(d.stations.length, 15, lang)
    assert.ok(d.stations.every((s) => s.length > 0), lang)
    assert.equal(d.walks.length, 3, lang)
    for (const w of d.walks) {
      assert.ok(w.title && w.description && w.notes.length === 5 && w.notes.every((n) => n.length > 15), lang)
    }
    assert.ok(Object.values(d.ui).every((v) => typeof v === 'string' && v.length > 0), lang)
    if (lang !== 'de') {
      for (const [, [, [name]]] of Object.entries(studies)) assert.ok(d.labels[name], lang + ' study ' + name)
      for (const [, [name]] of Object.entries(cityStarts)) assert.ok(d.labels[name], lang + ' city ' + name)
      for (const [, [name]] of Object.entries(sites)) assert.ok(d.labels[name], lang + ' site ' + name)
      assert.ok(tr('Harfe', lang).length > 0 && tr('Harfe', lang) !== 'Harfe', lang + ' harp')
    }
  }
  setLang('de', false)
})

test('seasonal Barcelona sun ephemeris matches solstice elevation and day length', () => {
  const w = sunDirection(12.5, 'winter')
  const e = sunDirection(12.5, 'equinox')
  const s = sunDirection(12.5, 'sommer')
  for (const v of [w, e, s]) assert.ok(Math.abs(v.length() - 1) < 1e-4)
  assert.ok(w.y < e.y && e.y < s.y, JSON.stringify([w.y, e.y, s.y]))
  assert.ok(nightfall(19, 'winter')[0] > 0.9)
  assert.ok(nightfall(19, 'sommer')[0] < 0.2)
})
