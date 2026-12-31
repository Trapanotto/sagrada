import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { createServer } from 'vite'
import { BoxGeometry, DynamicDrawUsage, InstancedMesh, SphereGeometry, Float32BufferAttribute, Uint32BufferAttribute } from 'three'
import { test } from 'node:test'
import assert from 'node:assert/strict'

const vite = await createServer({
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false, ws: false },
  appType: 'custom',
})
const { pacemaker, frameTimer } = await vite.ssrLoadModule('/src/pace.ts')
const { quality, advise, shadowPlan, renderSize, workerPlan } = await vite.ssrLoadModule('/src/quality.ts')
const { languages, getLang, setLang, dict, tr } = await vite.ssrLoadModule('/src/i18n.ts')
const { studies, cityStarts, route } = await vite.ssrLoadModule('/src/route.ts')
const { sites } = await vite.ssrLoadModule('/src/below.ts')
const { facadeLight, sunDirection, nightfall, solarAltitude, solarWindow } = await vite.ssrLoadModule('/src/daylight.ts')
const { photoFrame, croppedFov } = await vite.ssrLoadModule('/src/photoFrame.ts')
const { levelsOf } = await vite.ssrLoadModule('/src/engine/levels.ts')
const { simplify, materialMarks } = await vite.ssrLoadModule('/src/engine/simplify.ts')
const { buildNow, buildInSlices } = await vite.ssrLoadModule('/src/build.ts')
const { numbering } = await vite.ssrLoadModule('/src/numbering.ts')
const { Masonry } = await vite.ssrLoadModule('/src/masonry.ts')
const { Carving } = await vite.ssrLoadModule('/src/carving.ts')
const { distantGeometry } = await vite.ssrLoadModule('/src/fabric.ts')
const { releaseUploaded } = await vite.ssrLoadModule('/src/engine/device.ts')
const { floor, obstacleGrid } = await vite.ssrLoadModule('/src/worldFloor.ts')
const { rooms, landmarks, landmark, station, mapLink, lens } = await vite.ssrLoadModule('/src/visitSpace.ts')
const { decode } = await vite.ssrLoadModule('/src/engine/mesh.ts')
const { worldStream } = await vite.ssrLoadModule('/src/worldStream.ts')
const { frustum } = await vite.ssrLoadModule('/src/engine/clusters.ts')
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
  assert.equal(device('Fast tablet', 0.52, { touch: true }), 'hoch')
  assert.equal(device('Touch workstation', 1, { touch: true }), 'ultra')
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
    assert.equal(d.walks.length, 6, lang)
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


test('Solar diagram follows the seasonal model and excludes the moon', () => {
  for (const season of ['winter', 'equinox', 'sommer']) {
    const { sunrise, sunset } = solarWindow(season)
    assert.ok(Math.abs(sunrise + sunset - 25) < 1e-8)
    assert.equal(solarAltitude(sunrise - 0.01, season), null)
    assert.equal(solarAltitude(sunset + 0.01, season), null)
    assert.equal(solarAltitude(23, season), null)
    for (let hour = 8; hour <= 17; hour += .25) {
      const degrees = solarAltitude(hour, season)
      if (degrees > 2) assert.ok(Math.abs(Math.sin(degrees * Math.PI / 180) - sunDirection(hour, season).y) < 1e-8)
    }
  }
  assert.ok(solarAltitude(8, 'rundgang') > 0)
  assert.equal(solarAltitude(19, 'rundgang'), null)
  assert.equal(solarAltitude(21, 'rundgang'), null)
})

test('Facade profiles respect opposite normals, seasonal peaks and darkness', () => {
  for (const season of ['rundgang', 'winter', 'equinox', 'sommer']) {
    const rows = facadeLight(season)
    assert.deepEqual(rows.map(r => r.station), [7, 6, 5, 4])
    for (const row of rows) {
      assert.equal(row.samples.length, 65)
      assert.ok(row.peak >= 0)
      assert.equal(Math.max(...row.samples), row.samples[row.peak])
      assert.ok(row.samples.every(v => v >= 0 && v <= 1))
    }
    for (let q = 0; q <= 64; q++) {
      const [east, south, west, north] = rows.map(r => r.samples[q])
      assert.equal(east * west, 0)
      assert.equal(north * south, 0)
      const hour = 7 + q / 4
      if (solarAltitude(hour, season) === null) assert.equal(east + south + west + north, 0)
      else {
        const light = sunDirection(hour, season)
        const strength = nightfall(hour, season)[1]
        assert.equal(east - west, light.x * strength || 0)
        assert.equal(south - north, light.z * strength || 0)
      }
    }
  }
  assert.equal(facadeLight('winter')[3].peak, 39)
  assert.equal(facadeLight('sommer')[3].peak, 50)
})

test('secondary shadows fit mobile budgets and preserve the portal, glass and high presets', () => {
  for (const [tier, main, secondary] of [['leicht', 2048, 1024], ['mittel', 3072, 1536], ['hoch', 4096, 4096], ['ultra', 4096, 4096]]) {
    const plan = shadowPlan(tier, 8192)
    assert.deepEqual(plan, {
      sun: main, room: main, entrance: Math.min(3072, main),
      city: Math.min(3072, secondary), skyline: secondary,
      roof: Math.min(2304, secondary), niche: Math.min(2048, secondary),
    })
    for (const limit of [1024, 2048]) {
      const capped = shadowPlan(tier, limit)
      for (const [key, side] of Object.entries(plan)) assert.equal(capped[key], Math.min(limit, side))
    }
  }
})

test('mesh simplification keeps independent, transferable levels after scratch reuse', () => {
  const box = new BoxGeometry(2, 3, 4, 10, 12, 14)
  box.computeBoundingSphere()
  const steps = simplify({
    position: box.attributes.position.array,
    normal: box.attributes.normal.array,
    index: new Uint32Array(box.index.array),
    radius: box.boundingSphere.radius,
    low: [-1, -1.5, -2],
  })
  assert.deepEqual(steps.map(s => [s.error, s.index.length, ...s.index.slice(0, 3)]), [
    [1 / 6, 1248, 1, 31, 2],
    [1 / 3, 312, 0, 45, 3],
  ])
  assert.ok(steps.every(step => step.index instanceof Uint16Array))
  const delivered = structuredClone(steps, { transfer: steps.map(s => s.index.buffer) })
  for (const { index } of delivered) assert.equal(index.buffer.byteLength, index.byteLength)
})

test('render budgets bound high DPI screens, preserve small views and never depend on orientation', () => {
  for (const touch of [true, false]) {
    let previous = 0
    for (const tier of ['leicht', 'mittel', 'hoch', 'ultra']) {
      assert.deepEqual(renderSize(tier, touch, 1280, 720, 1), { ratio: 1, native: 1 })
      const size = renderSize(tier, touch, 1920, 1080, 2)
      assert.deepEqual(size, renderSize(tier, touch, 1080, 1920, 2))
      const display = 1920 * 1080 * size.ratio ** 2
      const scene = Math.round(display * size.native ** 2)
      assert.ok(scene >= previous && scene <= Math.round(display))
      if (tier === 'leicht') assert.equal(scene, touch ? 1250000 : 1600000)
      if (tier === 'mittel') assert.equal(scene, touch ? 1900000 : 2500000)
      if (tier === 'hoch' || tier === 'ultra') assert.equal(scene, 8294400)
      previous = scene
    }
  }
})

test('concurrent geometry pools share a CPU budget on smaller devices', () => {
  for (let cores = 1; cores <= 24; cores++) {
    const { carve, simplify } = workerPlan(cores, true)
    assert.ok(carve >= 1 && simplify >= 1)
    assert.ok(carve + simplify <= Math.max(2, Math.min(cores - 1, 6)))
  }
  assert.deepEqual(workerPlan(4, true), { carve: 2, simplify: 1 })
  assert.deepEqual(workerPlan(12, false), { carve: 6, simplify: 6 })
})

test('coarse indices preserve vertices above the WebGL primitive restart boundary', () => {
  const box = new BoxGeometry(2, 3, 4, 10, 12, 14)
  box.computeBoundingSphere()
  const offset = 65536
  const position = new Float32Array(offset * 3 + box.attributes.position.array.length)
  position.set(box.attributes.position.array, offset * 3)
  const mesh = { radius: box.boundingSphere.radius, low: [-1, -1.5, -2] }
  const small = simplify({ ...mesh, position: box.attributes.position.array, index: Uint32Array.from(box.index.array) })
  const large = simplify({ ...mesh, position, index: Uint32Array.from(box.index.array, i => i + offset) })
  assert.ok(large.length > 0)
  assert.equal(large.length, small.length)
  for (const [i, step] of large.entries()) {
    assert.ok(step.index instanceof Uint32Array)
    assert.deepEqual(step.index, Uint32Array.from(small[i].index, value => value + offset))
  }
})

test('static cleanup releases uploaded level indices but protects pending, shared and dynamic data', () => {
  const sphere = new SphereGeometry(2, 24, 16)
  const mesh = new InstancedMesh(sphere, undefined, 1)
  const dynamic = new InstancedMesh(sphere.clone(), undefined, 1)
  dynamic.instanceMatrix.setUsage(DynamicDrawUsage)
  dynamic.geometry.setAttribute('position', sphere.attributes.position)
  const uploaded = new WeakSet([sphere.index, sphere.attributes.position, dynamic.geometry.index])
  releaseUploaded([mesh, dynamic], uploaded)
  assert.ok(sphere.index.array.length)
  const [coarse, other] = levelsOf(sphere).levels.map(level => level.shape.index)
  const size = coarse.count
  const type = coarse.array.constructor
  uploaded.add(coarse)
  releaseUploaded([mesh, mesh, dynamic], uploaded)
  assert.equal(sphere.index.array.length, 0)
  assert.equal(coarse.array.length, 0)
  assert.equal(coarse.array.constructor, type)
  assert.equal(coarse.count, size)
  assert.ok(other.array.length && sphere.attributes.position.array.length && dynamic.geometry.index.array.length)
  assert.ok(sphere.boundingSphere.radius > 0 && sphere.boundingBox)
  releaseUploaded([mesh], uploaded)
  assert.equal(sphere.attributes.position.array.length, 0)
  assert.ok(sphere.attributes.normal.array.length)
})

test('carved grids keep partial last cells and wrap only closed seams at both detail levels', () => {
  const carving = new Carving()
  carving.grid(7, 6, 1, (u, v) => [u, v, 0])
  carving.grid(13, 7, 1, (u, v) => [Math.sin(2 * Math.PI * u), v, Math.cos(2 * Math.PI * u)], true)
  const mesh = carving.geometry('seams')
  const far = distantGeometry.get(mesh)
  assert.equal(far.attributes.position, mesh.attributes.position)
  for (const [g, open, closed, lastRow] of [[mesh, 7 * 6, 13 * 7, 5], [far, 4 * 3, 5 * 4, 4]]) {
    const index = g.index.array
    assert.equal(index.length, 6 * (open + closed))
    assert.equal(index[6 * open - 2], 55)
    assert.equal(index[6 * open - 5], lastRow * 8 + 7)
    assert.equal(index[6 * open], 56)
    assert.equal(index.at(-2), 56 + 7 * 13)
    assert.equal(index.at(-1), 56 + 7 * 13 + 12)
  }
})

test('masonry keeps exact buffers when creases split vertices and empty faces drop out', () => {
  const wall = new Masonry()
  for (const p of [[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]]) wall.vertex(p, p[0], p[1])
  wall.triangle(0, 1, 2)
  wall.triangle(1, 1, 2)
  wall.triangle(0, 3, 1)
  for (const [angle, indices] of [[30, [0, 1, 2, 3, 4, 5]], [120, [0, 1, 2, 0, 3, 1]]]) {
    const mesh = wall.geometry('corner', angle)
    assert.deepEqual(mesh.index.array, new Uint16Array(indices))
    const count = new Set(indices).size
    for (const attr of Object.values(mesh.attributes)) {
      assert.equal(attr.count, count)
      assert.equal(attr.array.buffer.byteLength, count * attr.itemSize * 4)
    }
    assert.deepEqual([...mesh.attributes.position.array.slice(9, 12)], angle === 30 ? [0, 0, 0] : [0, 0, 1])
  }
})

test('geometry numbering preserves IDs when growing and ignores stale keys after clear', () => {
  const table = numbering(0)
  const keys = Array.from({ length: 400 }, (_, i) => i * 2 ** 32 - 1)
  for (const order of [keys, keys.slice().reverse(), keys.slice(33)]) {
    table.clear()
    assert.equal(table.count, 0)
    order.forEach((key, i) => assert.equal(table.of(key), i))
    order.forEach((key, i) => assert.equal(table.of(key), i))
    assert.equal(table.count, order.length)
  }
})

test('material marks retain the layer key without copying tiled UVs', () => {
  const uv = (values) => new Float32BufferAttribute(values.flatMap(v => [-81, v]), 2)
  assert.equal(materialMarks(uv([0, 0.5, 1, 2, -0.49, -32])), undefined)
  const values = [0, -0.5, -1.49, -1.5, -31, -32, -33, -1022, -1024, -5000, 0.25]
  const original = uv(values)
  const marks = materialMarks(original)
  assert.deepEqual(marks, Uint8Array.of(0, 1, 1, 2, 31, 0, 1, 30, 31, 31, 0))
  structuredClone(marks, { transfer: [marks.buffer] })
  assert.deepEqual(original.array, uv(values).array)
})

test('street construction preserves order and never starts an aborted visit', async () => {
  function* build(stages) {
    stages.push('terrain')
    yield
    stages.push('parking')
    yield
    stages.push('lamps')
    return stages
  }
  const visit = new AbortController()
  const expected = ['terrain', 'parking', 'lamps']
  assert.deepEqual(buildNow(build([])), expected)
  assert.deepEqual(await buildInSlices(build([]), visit.signal), expected)
  visit.abort()
  const skipped = []
  await assert.rejects(buildInSlices(build(skipped), visit.signal), { name: 'AbortError' })
  assert.deepEqual(skipped, [])
})

test('a distance level exactly at the triangle limit survives, an oversized one is never truncated', () => {
  const mesh = (visible) => {
    const position = new Float32Array(50 * 9)
    for (let i = 0; i < visible; i++) position.set([0, 0, 0, 1, 0, 0, 0, 1, 0], i * 9)
    return { position, radius: 1, low: [0, 0, 0] }
  }
  const exact = simplify(mesh(31))
  assert.equal(exact.length, 1)
  assert.equal(exact[0].index.length, 31 * 3)
  assert.deepEqual(simplify(mesh(32)), [])
})

test('compact index transfers preserve the renderer buffers and match 32-bit simplification', () => {
  const box = new BoxGeometry(2, 3, 4, 10, 12, 14)
  const original = box.index.array
  const { levels } = levelsOf(box, (describe, done) => {
    const worker = describe('worker')
    assert.ok(worker.index instanceof Uint16Array)
    const received = structuredClone(worker, { transfer: [worker.index.buffer] })
    const local = describe('local')
    assert.equal(local.index, original)
    assert.equal(received.index.byteLength, original.length * 2)
    assert.deepEqual(received.index, original)
    const steps = simplify(received)
    assert.deepEqual(steps, simplify({ ...local, index: new Uint32Array(original) }))
    done(steps)
  })
  assert.ok(levels.length > 0)
})

test('local simplification reuses geometry even after an interrupted worker transfer', () => {
  const box = new BoxGeometry(2, 3, 4, 10, 12, 14)
  box.setIndex(new Uint32BufferAttribute(box.index.array, 1))
  box.setAttribute('color', box.attributes.normal.clone())
  const source = [box.attributes.position.array, box.attributes.normal.array, box.attributes.color.array, box.index.array]
  const originals = source.map(array => array.slice())
  const { levels } = levelsOf(box, (describe, done) => {
    const worker = describe('worker')
    const transfer = [worker.position, worker.normal, worker.color, worker.index].map(a => a.buffer)
    const received = structuredClone(worker, { transfer })
    const local = describe('local')
    assert.equal(local.position, source[0])
    assert.equal(local.normal, source[1])
    assert.equal(local.color, source[2])
    assert.equal(local.index, source[3])
    const steps = simplify(local)
    assert.deepEqual(steps, simplify(received))
    done(steps)
  })
  assert.ok(levels.length > 0)
  assert.deepEqual(source, originals)
})

test('automatic construction starts on every device, with a short head start for input on slow devices', async () => {
  const { visitPlan, resolutionGovernor } = await import('../src/visitPlan.ts')
  const powerful = { cores: 12, memory: 8, touch: false }
  assert.equal(visitPlan(powerful).delay, 0)
  assert.equal(visitPlan({ ...powerful, cores: 2 }).pixels, 320000)
  assert.equal(visitPlan({ ...powerful, memory: 1 }).pixels, 320000)
  assert.equal(visitPlan({ ...powerful, memory: 2 }).pixels, 550000)
  for (const override of [{ memory: 4 }, { cores: 4 }, { touch: true, cores: 6 }, { network: '3g' }, { downlink: 1 }])
    assert.ok(visitPlan({ ...powerful, ...override }).delay > 0 && visitPlan({ ...powerful, ...override }).delay < 600)
  const governor = resolutionGovernor()
  for (let i = 0; i < 20; i++) governor.sample(50)
  assert.equal(governor.strained, true)
  for (let i = 0; i < 400; i++) governor.sample(16)
  assert.equal(governor.strained, false)
  assert.equal(governor.sample(16), 1)
})

test('background loading yields to movement, destinations and slow networks', async () => {
  const { visitPlan } = await import('../src/visitPlan.ts')
  const requests = []
  const loaded = new Set(['plaza'])
  const renderer = {
    has: part => loaded.has(part),
    async load(part, priority = 'high') {
      requests.push([part, priority])
      loaded.add(part)
    },
  }
  const life = new AbortController()
  const stream = worldStream(renderer, visitPlan({ memory: 2, cores: 4, touch: true, network: '3g' }),
    life.signal, () => {}, () => {})
  stream.refine('plaza', true, false)
  stream.refine('nave', false, false)
  assert.equal(requests.length, 0)
  stream.refine('plaza', false, false)
  stream.refine('plaza', false, false)
  await stream.destination('crypt')
  assert.deepEqual(requests, [['facade', 'low'], ['crypt', 'high'], ['below', 'high']])
  life.abort()
  stream.refine('plaza', false, false)
  assert.equal(requests.length, 3)
})

test('sparse collision lookup matches all walls, including cell edges and sloped faces', () => {
  const { roadFile } = JSON.parse(readFileSync('src/startPositions.json'))
  const walls = [...JSON.parse(readFileSync('src/obstacles.json')),
    ...JSON.parse(gunzipSync(readFileSync('public/pack/' + roadFile)))]
  const grid = obstacleGrid(walls)
  const reference = (x, z) => !walls.some(([[l, r, near, far], planes]) => {
    if (x <= l || x >= r || z <= near || z >= far) return false
    if (planes) for (let i = 0; i < planes.length; i += 3)
      if (x * planes[i] + z * planes[i + 1] >= planes[i + 2]) return false
    return true
  })
  for (const [[l, r, near, far]] of walls) {
    const x = (l + r) / 2, z = (near + far) / 2
    for (const [a, b] of [[x, z], [l, z], [r, z], [x, near], [x, far], [8 * Math.floor(x / 8), z]])
      assert.equal(grid(a, b), reference(a, b))
  }
})

test('landmarks and camera directions use the world coordinate system', () => {
  const { x, z, yaw } = station('nave')
  assert.equal(mapLink(x, z), '#karte/22.00/-60.00')
  assert.equal(yaw, Math.PI / 2)
  assert.equal(landmarks.length, 15)
  assert.deepEqual(landmarks, route.map(([, eye, target]) => [eye, target]))
  for (const room of rooms) {
    const p = station(room)
    assert.equal(floor(p.x, p.z, p.y - 1.67), p.y - 1.67)
  }
  for (const [i, [origin, [u, v, w]]] of landmarks.entries()) {
    const p = landmark(i)
    if (i < 5 || i >= 12) assert.equal(floor(p.x, p.z, p.y - 1.67), p.y - 1.67)
    assert.deepEqual([p.x, p.y, p.z], origin)
    const inView = frustum(p.x, p.y, p.z, p.yaw, p.pitch, 1, 1)
    assert.ok(inView({ x: u, y: v, z: w, radius: 0 }, 500))
    assert.ok(!inView({ x: 2 * p.x - u, y: 2 * p.y - v, z: 2 * p.z - w, radius: 0 }, 500))
  }
})

test('compact visibility keeps all in-frame vertices across portrait and landscape viewpoints', () => {
  const files = JSON.parse(readFileSync('src/walkFiles.json'))
  const meshes = Object.entries(files).map(([name, info]) => ({
    underground: ['crypt', 'below'].includes(name),
    ...decode(name, gunzipSync(readFileSync('public/pack/' + info.file))),
  }))
  for (const aspect of [390 / 844, 16 / 9]) {
    let triangles = 0
    const fy = lens(aspect), fx = fy / aspect
    const poses = [station('plaza'), station('nave'), station('crypt'), ...landmarks.map((_, i) => landmark(i))]
    for (const { x, y, z, yaw, pitch } of poses) {
      const visible = frustum(x, y, z, yaw, pitch, fx, fy)
      const a = Math.sin(yaw), b = Math.cos(yaw), c = Math.sin(pitch), d = Math.cos(pitch)
      for (const { vertices, indices, groups, underground } of meshes) {
        if ((y < 0) !== underground) continue
        const xyz = new Int16Array(vertices.buffer)
        for (const g of groups) {
          if (visible(g, 1200)) {
            triangles += (g.end - g.first) / 3
            continue
          }
          for (let j = g.first; j < g.end; j++) {
            const i = indices[j] * 5
            const u = xyz[i] / 100 - x, v = xyz[i + 1] / 100 - y, w = xyz[i + 2] / 100 - z
            const flat = -a * u - b * w
            const depth = flat * d + v * c
            if (depth >= .09 && Math.abs(b * u - a * w) * fx <= depth && Math.abs(v * d - flat * c) * fy <= depth)
              assert.fail('Culled a visible point')
          }
        }
      }
    }
    console.log('Submitted triangles across 18 cameras', { aspect, triangles })
  }
})

test('every streamed triangle is inside its culling box and sphere', () => {
  const files = JSON.parse(readFileSync('src/walkFiles.json'))
  for (const [name, info] of Object.entries(files)) {
    const bytes = readFileSync('public/pack/' + info.file)
    assert.equal(bytes.length, info.bytes)
    const data = gunzipSync(bytes)
    const { vertices, indices, groups } = decode(name, data)
    assert.throws(() => decode(name, data.subarray(0, -1)))
    const xyz = new Int16Array(vertices.buffer)
    let cursor = 0
    for (const g of groups) {
      assert.equal(g.first, cursor)
      assert.ok(g.end > cursor)
      assert.ok(g.hx >= 0 && g.hy >= 0 && g.hz >= 0)
      assert.equal(g.end % 3, 0)
      for (; cursor < g.end; cursor++) {
        const i = indices[cursor] * 5
        assert.ok(Math.abs(xyz[i] / 100 - g.x) <= g.hx + 1e-9)
        assert.ok(Math.abs(xyz[i+1] / 100 - g.y) <= g.hy + 1e-9)
        assert.ok(Math.abs(xyz[i+2] / 100 - g.z) <= g.hz + 1e-9)
        assert.ok(Math.hypot(xyz[i] / 100 - g.x, xyz[i + 1] / 100 - g.y, xyz[i + 2] / 100 - g.z) <= g.radius + 1e-9)
      }
    }
    assert.equal(cursor, info.indices)
  }
})

test('detail reach follows elapsed time and settles without a permanent repaint', async () => {
  const { detailRange } = await import('../src/visitPlan.ts')
  const range = detailRange()
  const before = range(1, 16, false)
  const half = range(0.5, 16, false)
  assert.ok(half.moving && half.reach < before.reach && half.reach > 22)
  const next = range(0.5, 16, false)
  assert.ok(Math.abs(next.reach - detailRange()(0.5, 32, false).reach) < 1e-8)
  for (let i = 0; i < 50; i++) range(0.5, 16, false)
  assert.deepEqual(range(0.5, 16, false), { reach: 22, moving: false })
  assert.deepEqual(range(1, 16, true), before)
})

test('render area follows cost continuously and is independent of refresh rate', async () => {
  const { bufferBudget } = await import('../src/engine/budget.ts')
  const simulate = (ms, Hz) => {
    const budget = bufferBudget(20, true)
    budget.observe(ms, 1, false, false)
    for (let i = 0; i < Hz / 2; i++) budget.advance(1000 / Hz, false, false, 0.8, 1)
    return budget
  }
  const slow = simulate(30, 60)
  assert.ok(slow.scale < 0.85 && slow.scale > 0.8)
  assert.ok(slow.soft < slow.scale)
  assert.ok(Math.abs(slow.scale - simulate(30, 120).scale) < 1e-8)
  assert.ok(simulate(29, 60).scale > slow.scale)
  assert.equal(simulate(19, 60).scale, 1)
  assert.equal(simulate(NaN, 60).scale, 1)
  for (let i = 0; i < 12; i++) slow.observe(80, 1, false, false)
  assert.equal(slow.demand, 0.56)
  for (let i = 0; i < 12; i++) slow.advance(20, true, false, 0.5, 1)
  assert.equal(slow.demand, 0.85)
  for (let i = 0; i < 80; i++) slow.advance(20, true, true, 0.5, 1.25)
  assert.equal(slow.scale, 1.25)
  assert.equal(slow.soft, 1)
  for (let i = 0; i < 20; i++) slow.observe(12, 1, true, false)
  assert.equal(slow.demand, 1)
  for (let i = 0; i < 10; i++) slow.observe(12, 1, true, false, 1.25)
  assert.equal(slow.demand, 1.25)
  for (let i = 0; i < 80; i++) slow.advance(20, true, false, 1, 1.25)
  assert.equal(slow.scale, 1.25)
  assert.equal(slow.soft, 1)
  slow.observe(33, 1, true, true, 1.25)
  assert.equal(slow.demand, 1)
})

test('supersampling respects display, pixel and texture ceilings', async () => {
  const { peakScale } = await import('../src/engine/budget.ts')
  assert.equal(peakScale(false, 1920, 1080, 8192), 1)
  assert.equal(peakScale(true, 1920, 1080, 8192), 1.25)
  assert.ok(peakScale(true, 3200, 1800, 8192) ** 2 * 3200 * 1800 <= 8300000.01)
  assert.equal(peakScale(true, 4000, 1000, 4096), 4096 / 4000)
  assert.equal(peakScale(true, 4096, 900, 4096), 1)
})

test('sharp mode tolerates a spike, relieves sustained overload and recovers', async () => {
  const { bufferBudget } = await import('../src/engine/budget.ts')
  const budget = bufferBudget(20, false)
  const sample = ms => budget.observe(ms, 1, true, true)
  sample(60)
  assert.equal(budget.demand, 0.85)
  sample(33)
  sample(60)
  assert.equal(budget.demand, 0.85)
  sample(60)
  sample(60)
  assert.equal(budget.demand, 0.64)
  sample(27)
  assert.equal(budget.demand, 0.85)
})

test('the two opening layers preserve every original indexed triangle and its colour', () => {
  const files = JSON.parse(readFileSync('src/walkFiles.json'))
  const triangles = []
  for (const part of ['plaza', 'surround']) {
    const { vertices, indices } = decode(part, gunzipSync(readFileSync('public/pack/' + files[part].file)))
    const data = Buffer.from(vertices.buffer)
    for (let i = 0; i < indices.length; i += 3) {
      let face = ''
      for (let j = i; j < i + 3; j++) face += data.toString('hex', indices[j] * 10, indices[j] * 10 + 9)
      triangles.push(face)
    }
  }
  assert.equal(triangles.length, 15776)
  assert.ok(files.plaza.bytes < 34000)
  assert.equal(createHash('sha256').update(triangles.sort().join('')).digest('hex'), 'f0336200b67620721cc73778a1cc1d2ed4f57ab25e81b432b8e28931af7df8f2')
})
