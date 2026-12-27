import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'

const vite = await createServer({
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false, ws: false },
  appType: 'custom',
})
after(() => vite.close())
const load = (id) => vite.ssrLoadModule('/src/organ/' + id + '.ts')
const { Engine } = await load('sound/engine')
const { Player } = await load('sound/player')
const { makeBank } = await load('sound/voicing')
const { works } = await load('instrument/concert')
const { registration, resolve } = await load('instrument/action')
const { stop, home } = await load('instrument/spec')
const { levers, knobs, desk, seat } = await load('layout')
const { parseMidiMessage } = await load('midi')

const rate = 48000
const mix = { concert: 440, volume: 0.72, room: 0.42, decay: 7.6 }
function loudness(engine, seconds) {
  const l = new Float32Array(128),
    r = new Float32Array(128)
  let peak = 0
  for (let i = 0; i < (seconds * rate) / 128; i++) {
    engine.render(l, r)
    for (const x of l) {
      assert.ok(Number.isFinite(x))
      peak = Math.max(peak, Math.abs(x))
    }
  }
  return peak
}

test('a chord sounds and dies away in the long echo', () => {
  const engine = new Engine(rate, makeBank(rate))
  const player = new Player(works[0].score)
  const reg = registration([11, 72, 77, 98], ['Swell-Great'])
  const held = new Map([48, 55, 64].map((midi) => ['Key' + midi, { manual: 'Great', midi }]))
  engine.send(player.input({ held, reg, mix }, 0))
  const loud = loudness(engine, 1)
  assert.ok(loud > 0.02 && loud < 0.99, 'peak ' + loud)
  engine.send(player.input({ held: new Map(), reg, mix }, 1))
  assert.ok(loudness(engine, 0.6) > 0.002)
  loudness(engine, 7)
  assert.ok(loudness(engine, 0.3) < loud / 40)
})

test('every knob on the console belongs to a stop that speaks on its keys', () => {
  assert.equal(new Set(knobs.map((k) => k.id)).size, knobs.length)
  for (const { id, name } of knobs) {
    if (typeof id === 'string') continue
    const manual = home[stop(id).division]
    assert.ok(resolve(registration([id]), [{ manual, midi: 48 }]).size, name)
  }
  assert.ok(resolve(registration([98], ['Swell-Great']), [{ manual: 'Great', midi: 60 }]).size)
})

test('the keys lie within reach of the bench, without overlaps', () => {
  for (const manual of ['Great', 'Swell', 'Pedal']) {
    const row = levers.filter((l) => l.manual === manual)
    assert.equal(row.length, manual === 'Pedal' ? 32 : 61)
    const whites = row.filter((l) => !l.sharp)
    for (let i = 1; i < whites.length; i++) assert.ok(whites[i].x - whites[i - 1].x > 2 * whites[i].half)
    assert.ok(Math.abs((whites[0].x + whites.at(-1).x) / 2 - desk.x) < 1e-6)
    for (const l of row) assert.ok(Math.hypot(l.x - seat.x, l.z - seat.z) < 1.1)
  }
})

test('all organ pieces run in order and stay on the keyboards', () => {
  assert.ok(works.length >= 4, 'Expected at least 4 organ works')
  for (const { score, title } of works) {
    for (let i = 1; i < score.length; i++) assert.ok(score[i].at >= score[i - 1].at, title[1])
    for (const { keys } of score)
      for (const { manual, midi } of keys) assert.ok(midi >= 36 && midi <= (manual === 'Pedal' ? 67 : 96), title[1] + ' ' + midi)
    assert.equal(score.at(-1).keys.length, 0)
  }
})

test('MIDI messages map to organ manuals, swell, tremulant and presets', () => {
  assert.deepEqual(parseMidiMessage([0x90, 60, 100], 'Great'), {
    kind: 'noteOn',
    owner: 'midi:0:60',
    key: { manual: 'Great', midi: 60 },
  })
  assert.deepEqual(parseMidiMessage([0x91, 64, 90], 'Great'), {
    kind: 'noteOn',
    owner: 'midi:1:64',
    key: { manual: 'Swell', midi: 64 },
  })
  assert.deepEqual(parseMidiMessage([0x92, 48, 80], 'Great'), {
    kind: 'noteOn',
    owner: 'midi:2:48',
    key: { manual: 'Pedal', midi: 48 },
  })
  assert.equal(parseMidiMessage([0x92, 72, 80], 'Great'), null)
  assert.deepEqual(parseMidiMessage([0x80, 60, 0], 'Great'), { kind: 'noteOff', owner: 'midi:0:60' })
  assert.deepEqual(parseMidiMessage([0x90, 60, 0], 'Great'), { kind: 'noteOff', owner: 'midi:0:60' })
  assert.deepEqual(parseMidiMessage([0xb0, 11, 127], 'Great'), { kind: 'swell', value: 1 })
  assert.deepEqual(parseMidiMessage([0xb0, 1, 100], 'Great'), { kind: 'tremulant', on: true })
  assert.deepEqual(parseMidiMessage([0xb0, 1, 10], 'Great'), { kind: 'tremulant', on: false })
  assert.deepEqual(parseMidiMessage([0xb1, 64, 127], 'Great'), { kind: 'sustain', channel: 1, on: true })
  assert.deepEqual(parseMidiMessage([0xb1, 64, 0], 'Great'), { kind: 'sustain', channel: 1, on: false })
  assert.deepEqual(parseMidiMessage([0xb0, 123, 0], 'Great'), { kind: 'allNotesOff', prefix: 'midi:0:' })
  assert.deepEqual(parseMidiMessage([0xc0, 3], 'Great'), { kind: 'preset', index: 3 })
  assert.equal(parseMidiMessage([0xc0, 6], 'Great'), null)
  assert.equal(parseMidiMessage([0xf8], 'Great'), null)
})
