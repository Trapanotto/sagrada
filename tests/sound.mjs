import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { createServer } from 'vite'
import puppeteer from 'puppeteer-core'
import { executablePath } from './browser.mjs'

// Drive the actual mixer without a GPU or physical speakers.
const server = await createServer({ server: { port: 0, host: '127.0.0.1', hmr: false } })
await server.listen()
const browser = await puppeteer.launch({ executablePath, headless: true, args: ['--mute-audio'] })
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  await page.goto(server.resolvedUrls.local[0] + 'tour.html')
  const chunks = []
  await page.exposeFunction('record', text => chunks.push(Buffer.from(text, 'base64')))
  const result = await page.evaluate(async () => {
    const { acoustics } = await import('/src/sound.ts')
    const camera = document.createElement('canvas')
    document.body.append(camera)
    const button = document.createElement('button')
    document.body.append(button)
    const pose = { position: { x: 60, y: 1.6, z: -65 }, quaternion: { x: 0, y: 0, z: 0, w: 1 }, rotation: { y: 0 } }
    let context
    const connect = DynamicsCompressorNode.prototype.connect
    DynamicsCompressorNode.prototype.connect = function (target) {
      context = this.context
      const sink = context.createScriptProcessor(4096, 2, 2)
      sink.onaudioprocess = ({ inputBuffer }) => {
        const pcm = new Int16Array(inputBuffer.length * 2)
        for (let c = 0; c < 2; c++) {
          const data = inputBuffer.getChannelData(c)
          for (let i = 0; i < data.length; i++) pcm[i * 2 + c] = Math.round(data[i] * 32767)
        }
        window.record(btoa(String.fromCharCode(...new Uint8Array(pcm.buffer))))
      }
      connect.call(this, sink)
      sink.connect(target)
      return target
    }
    const mix = acoustics(button, pose)
    mix.time(7.1)
    mix.era('complete')
    const start = performance.now()
    button.click()
    const preparation = Math.round(performance.now() - start)
    const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
    await sleep(720)
    for (let i = 0; i < 6; i++) {
      mix.step(i % 2 ? 1 : -1)
      await sleep(527)
    }
    await sleep(2350)
    mix.rain(true)
    Object.assign(pose.position, { x: 69, z: -52 })
    mix.follow()
    for (let i = 0; i < 5; i++) {
      mix.step(i % 2 ? 1 : -1)
      await sleep(580)
    }
    mix.rain(false)
    Object.assign(pose.position, { x: 1, z: -51 })
    mix.follow()
    for (let i = 0; i < 6; i++) {
      mix.step(i % 2 ? 1 : -1)
      await sleep(560)
    }
    await sleep(2300)
    mix.time(22.5)
    Object.assign(pose.position, { x: 64, z: -79 })
    mix.follow()
    await sleep(2750)
    button.click()
    await sleep(420)
    return { preparation, rate: context.sampleRate, state: context.state, pressed: button.getAttribute('aria-pressed') }
  })
  assert.deepEqual(errors, [])
  assert.equal(result.state, 'suspended')
  assert.equal(result.pressed, 'false')
  const pcm = Buffer.concat(chunks)
  const stride = result.rate * 4
  const levels = []
  for (let start = 0; start + stride <= pcm.length; start += stride) {
    let sum = 0
    for (let i = start; i < start + stride; i += 2) sum += (pcm.readInt16LE(i) / 32768) ** 2
    levels.push(Math.round(10 * Math.log10(sum * 2 / stride)))
  }
  console.log(result, 'dBFS per second', levels)
  assert.ok(levels.length >= 16 && levels.every(db => db > -75 && db < -8))
  if (process.env.PCM) writeFileSync(process.env.PCM, pcm)
} finally {
  await browser.close()
  await server.close()
}
