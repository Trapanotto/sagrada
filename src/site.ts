import { checkBusts, readBusts } from './busts'
import { westfront } from './westfront'
import { readField } from './engine/indirect'
import { Scene } from 'three'
import { Fabric } from './fabric'
import { atelier } from './atelier'
import { church, crucifix } from './church'
import { raise } from './skyline'
import { stoneworks } from './stoneworks'
import { quarter } from './quarter'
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

export async function site(meter: Meter, signal?: AbortSignal) {
  signal?.throwIfAborted()
  const files = depot(meter)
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
  const { palette, ready, refine } = atelier(scene, files)
  const size = light ? '-light.sgz' : '.sgz'
  const orders = {
    busts: files.file('../atelier/portraits.sgz', false).then(checkBusts),
    portal: files.file('portal.sgz'),
    family: files.file('familia' + size),
    field: files.file('../atelier/indirect.sgz', false),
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
  church(fabric, palette)
  await step(0.02)
  // The neighbourhood needs no file and none of the sculptures. It fills the wait for them.
  quarter(fabric, palette)
  await step(0.05)
  const entrance = await stoneworks(await orders.portal, await orders.family)
  await step(0.12)
  const busts = await readBusts(await orders.busts)
  await sculptures
  crucifix(fabric, palette)
  const parts = raise(fabric, palette, entrance, busts)
  while (!parts.next().done) {
    await breathe()
    files.signal.throwIfAborted()
  }
  await step(0.12)
  westfront(fabric, palette)
  await step(0.05)
  fabric.mount(scene)
  const field = await readField(await orders.field)
  await ready
  return { scene, fabric, palette, field, refine, close: files.close }
}
