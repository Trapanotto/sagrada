import { readBusts } from './busts'
import { fronts } from './fronts'
import { readField } from './engine/indirect'
import { Scene } from 'three'
import { Fabric } from './fabric'
import { atelier } from './atelier'
import { church } from './church'
import { skyline } from './skyline'
import { stoneworks } from './stoneworks'
import { quarter } from './quarter'

export async function site(progress: (fraction: number) => void) {
  const scene = new Scene()
  const [palette, busts, entrance, field, porches] = await Promise.all([
    atelier(scene, progress),
    fetch(import.meta.env.BASE_URL + 'atelier/portraits.sgz').then(readBusts),
    Promise.all([
      fetch(import.meta.env.BASE_URL + 'atelier/portal.sgz'),
      fetch(import.meta.env.BASE_URL + 'atelier/familia.sgz'),
    ]).then(([portal, family]) => stoneworks(portal, family)),
    fetch(import.meta.env.BASE_URL + 'atelier/indirect.sgz').then(readField),
    fetch(import.meta.env.BASE_URL + 'atelier/fronts.sgz').then(fronts),
  ])
  const fabric = new Fabric()
  church(fabric, palette)
  skyline(fabric, palette, entrance, busts)
  porches(fabric, palette)
  quarter(fabric, palette)
  fabric.mount(scene)
  return { scene, fabric, palette, field }
}
