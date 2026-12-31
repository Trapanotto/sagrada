import { buildInSlices } from './build'
import { constructionPlan } from './constructionPlan'
import { checkBusts, readBusts } from './busts'
import { westfront } from './westfront'
import { readField } from './engine/indirect'
import { Scene } from 'three'
import { Fabric } from './fabric'
import { atelier } from './atelier'
import { buildChurch, crucifix } from './church'
import { raise } from './skyline'
import { stoneworks } from './stoneworks'
import { buildQuarter } from './quarter'
import { depot, type Depot } from './depot'
import { light } from './quality'
import { workshop } from './workshop'
import type { Meter } from './meter'

/** Let the page paint. Keeps going in a hidden tab, where no frames come. */
export const breathe = () =>
  new Promise<void>((next) => {
    const timer = setTimeout(next, 60)
    requestAnimationFrame(() => {
      clearTimeout(timer)
      setTimeout(next)
    })
  })

export async function site(meter: Meter, signal?: AbortSignal, files = depot(meter)) {
  signal?.throwIfAborted()
  signal?.addEventListener('abort', () => files.close(), { once: true, signal: files.signal })
  try {
    return await buildSite(meter, files)
  } catch (error) {
    files.close()
    throw error
  }
}

async function buildSite(meter: Meter, files: Depot) {
  const scene = new Scene()
  const { palette, ready, refine, fullSky } = atelier(scene, files)
  const size = light ? '-light.sgz' : '.sgz'
  const orders = {
    busts: files.file('portraits.sgz').then(checkBusts),
    portal: files.file('portal-preview.sgz'),
    family: files.file('familia-preview.sgz'),
    field: files.file('indirect.sgz', false),
  }
  // Shares of the work before the first picture, measured on a desktop computer.
  let done = 0
  const step = async (share: number) => {
    meter.built((done += share))
    await breathe()
    files.signal.throwIfAborted()
  }
  let carved = 0
  const sculptures = workshop(orders.busts, files.signal, (fraction) => {
    meter.built((done += 0.3 * (fraction - carved)))
    carved = fraction
  })
  // The workshop can reject alongside its portrait download before either is awaited.
  // Observe both immediately, keeping their original rejections for the awaits below.
  for (const order of [ready, sculptures, ...Object.values(orders)]) order.catch(() => {})
  await breathe()
  files.signal.throwIfAborted()
  const fabric = new Fabric()
  fabric.stage = 2010
  try {
    await buildInSlices(buildChurch(fabric, palette), files.signal)
  } finally {
    fabric.stage = undefined
  }
  await step(0.02)
  // The neighbourhood needs no file and none of the sculptures. It fills the wait for them.
  await buildInSlices(buildQuarter(fabric, palette), files.signal)
  constructionPlan(fabric, palette)
  await step(0.05)
  const entrance = await stoneworks(await orders.portal, await orders.family)
  await step(0.12)
  const busts = await readBusts(await orders.busts)
  await sculptures
  fabric.atStage(2010, () => crucifix(fabric, palette))
  await buildInSlices(raise(fabric, palette, entrance, busts), files.signal)
  await step(0.12)
  fabric.atStage(1976, () => westfront(fabric, palette))
  await step(0.05)
  fabric.mount(scene)
  const field = await readField(await orders.field)
  await ready
  async function fullEntrance() {
    const [portal, family] = await Promise.all([files.file('portal.sgz'), files.file('familia' + size)])
    const detailed = await stoneworks(portal, family)
    files.signal.throwIfAborted()
    fabric.upgradeEntrance(scene, detailed.shapes)
    palette.familia.userData.atlas = detailed.atlas
  }
  return { scene, fabric, palette, field, refine, fullSky, fullEntrance, close: files.close }
}
