import { source } from './world-source.mjs'
import { extract, pack } from './extract-world.mjs'
import { writeFileSync } from 'node:fs'
import { publish } from './world-pack.mjs'
import { gzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'
const manifest = {}
await source(async (page) => {
  const { obstacles, stats, route, periphery } = await page.evaluate(extract)
  console.log(stats)
  const roads = gzipSync(JSON.stringify(periphery), { level: 9 })
  const roadFile = 'streets-' + createHash('sha256').update(roads).digest('hex').slice(0, 12) + '.gzbin'
  writeFileSync('public/pack/' + roadFile, roads)
  writeFileSync('src/obstacles.json', JSON.stringify(obstacles) + '\n')
  writeFileSync(
    'src/startPositions.json',
    JSON.stringify({ route: route.map(([, eye, look]) => [eye, look]), roadFile }) + '\n',
  )
  for (const [part, step] of Object.entries({
    plaza: 2.2,
    facade: 0.42,
    nave: 0.82,
    tower: 0.22,
    crypt: 0.25,
    below: 0.36,
    interior: 0.42,
    ornament: 0.3,
    gardens: 1.2,
  })) {
    const report = await page.evaluate(pack, [part, step])
    console.log(part, JSON.stringify(report))
    const blocks = []
    for (let i = 0; i < report[2]; i += 512 * 1024)
      blocks.push(
        Buffer.from(
          await page.evaluate((i) => {
            let s = ''
            for (let j = i; j < Math.min(window.bytes.length, i + 512 * 1024); j += 16384)
              s += String.fromCharCode(...window.bytes.subarray(j, Math.min(j + 16384, i + 512 * 1024)))
            return btoa(s)
          }, i),
          'base64',
        ),
      )
    const raw = Buffer.concat(blocks)
    publish(raw, part, manifest)
  }
  writeFileSync('src/walkFiles.json', JSON.stringify(manifest, null, 2) + '\n')
})
