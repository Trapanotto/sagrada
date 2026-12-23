import { readBusts } from './busts'
import { fronts } from './fronts'
import { readField } from './engine/indirect'
import { Scene } from 'three'
import { Fabric } from './fabric'
import { atelier } from './atelier'
import { church } from './church'
import { raise } from './skyline'
import { stoneworks } from './stoneworks'
import { quarter } from './quarter'
import { depot } from './depot'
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

export async function site(meter: Meter) {
  const scene = new Scene()
  const files = depot(meter)
  const { palette, ready, refine } = atelier(scene, files)
  const size = light ? '-light.sgz' : '.sgz'
  const orders = {
    busts: files.file('../atelier/portraits.sgz', false),
    portal: files.file('portal.sgz'),
    family: files.file('familia' + size),
    field: files.file('../atelier/indirect.sgz', false),
    fronts: files.file('fronts' + size),
  }
  // Report a failed download where it is awaited, not as an unhandled one before.
  for (const order of [ready, ...Object.values(orders)]) order.catch(() => {})
  // Shares of the work before the first picture, measured on a desktop computer.
  let done = 0
  const step = async (share: number) => {
    meter.built((done += share))
    await breathe()
  }
  let carved = 0
  const sculptures = workshop(orders.busts, (fraction) => {
    meter.built((done += 0.3 * (fraction - carved)))
    carved = fraction
  })
  await breathe()
  const fabric = new Fabric()
  church(fabric, palette)
  await step(0.02)
  const porches = await fronts(await orders.fronts)
  await step(0.07)
  const entrance = await stoneworks(await orders.portal, await orders.family)
  await step(0.05)
  const busts = await readBusts(await orders.busts)
  await sculptures
  const parts = raise(fabric, palette, entrance, busts)
  while (!parts.next().done) await breathe()
  await step(0.12)
  porches(fabric, palette)
  quarter(fabric, palette)
  await step(0.1)
  fabric.mount(scene)
  const field = await readField(await orders.field)
  await ready
  return { scene, fabric, palette, field, refine, close: files.close }
}
