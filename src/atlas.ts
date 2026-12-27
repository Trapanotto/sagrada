import type { Era, Ground, Point } from './ground'
import { landingPoint } from './teleport'
import { sites, upperRooms, lowerRooms, apse, ribs, lowerLanding } from './below'
import { dict, onLangChange, stationTitle, tr, uiText } from './i18n'
import './atlas.css'

/** A drawn plan of the basilica and its two squares, not a survey. Units are metres. */
type Label = [hash: string, name: string, x: number, z: number]
type Plan = { h: number; title: string; box: [x: number, z: number, w: number, d: number]; art: string; labels: Label[] }

const mirror = (draw: (side: number) => string) => draw(-1) + draw(1)
const rect = (l: number, t: number, w: number, d: number, r: number, kind: string) =>
  `<rect x="${l}" y="${t}" width="${w}" height="${d}" rx="${r}" class="${kind}"/>`
const dot = (x: number, z: number, r: number, kind: string) => `<circle cx="${x}" cy="${z}" r="${r}" class="${kind}"/>`

const surface = (era: Era = '2026') => {
  const blocks = [-155, 45].map((z) => [-150, -44, 62].map((x) => rect(x, z === 45 ? 30 : z, 88, 37, 8, 'block')).join(''))
  const columns = []
  for (let z = -8; z > -45; z -= 7.5) for (const x of [-15, -7.5, 7.5, 15]) columns.push(dot(x, z, 0.9, 'column'))
  for (let i = 0; i < 7; i++) columns.push(dot(15 * Math.cos((i * Math.PI) / 6), -75 - 15 * Math.sin((i * Math.PI) / 6), 0.9, 'column'))
  const gloryCols = era === 'complete' ? [-20, -13.6, -6.6, 6.6, 13.6, 20].map((x) => dot(x, 8.4, 0.9, 'column')).join('') : ''
  const gloryTowers = era === 'complete' ? [-15, -7.5, 7.5, 15].map((x) => dot(x, -2, 3.1, 'tower')).join('') : ''
  return (
    blocks.join('') +
    mirror((s) => rect(s < 0 ? -155 : 110, -103, 45, 106, 8, 'block')) +
    mirror((s) => rect(s < 0 ? -91 : 56, -100, 35, 80, 7, 'park')) +
    '<ellipse cx="82" cy="-60" rx="9.5" ry="17" class="water"/>' +
    '<path class="church" d="M-22 0V-45H-31V-75H-22A22 22 0 0 1 22-75H31V-45H22V0Z"/>' +
    '<path class="aisle" d="M0-2V-88M-29-60H29"/>' +
    columns.join('') +
    gloryCols +
    // Four bell towers at each finished front, six more over the crossing and the apse.
    mirror((s) => [-15, -7.5, 7.5, 15].map((z) => dot(s * 28, z - 60, 3.1, 'tower')).join('')) +
    gloryTowers +
    mirror((s) => dot(s * 9, -69, 3, 'tower') + dot(s * 9, -51, 3, 'tower')) +
    dot(0, -60, 4.6, 'tower') +
    dot(0, -79, 3.6, 'tower') +
    `<g class="streets"><text x="0" y="-107">Carrer de Provença</text><text x="0" y="20">Carrer de Mallorca</text>
     <text transform="translate(-45 -60) rotate(-90)">Carrer de Sardenya</text><text transform="translate(47 -60) rotate(90)">Carrer de la Marina</text></g>`
  )
}
const rooms = (list: readonly (readonly number[])[]) => list.map(([l, r, t, b]) => rect(l, t, r - l, b - t, 1.5, 'room')).join('')
const crypt = () =>
  rooms(upperRooms) + `<path class="church" d="M-20-65L${ribs.map((a) => apse(a, 20).map((v) => v.toFixed(1)).join(' ')).join('L')}L20-65Z"/>`

const name = (hash: string) => sites[hash][0]
const plans: Plan[] = [
  {
    h: 0,
    title: 'Rund um die Basilika',
    box: [-125, -132, 250, 178],
    art: surface(),
    labels: [
      ['#platz', 'Geburtsfassade', 66, -60],
      ['#ort/6', 'Passionsfassade', -78, -60],
      ['#ort/7', 'Glorienfassade', 0, 9],
      ['#ort/9', 'Teich', 84, -34],
      ['#ort/1', 'Säulenwald', 0, -18],
      ['#ort/3', 'Vierung', 0, -46],
      ['#ort/4', 'Hochaltar', 0, -64],
      ['#orgel', 'Orgel', 0, -82],
      ['#ort/10', 'Glockentürme', 52, -92],
    ],
  },
  {
    h: -10,
    title: 'Krypta und Museum',
    box: [-62, -112, 124, 92],
    art: crypt(),
    labels: [
      ['#josep', name('#josep'), 0, -98],
      ['#krypta', name('#krypta'), 0, -84],
      ['#gaudi', name('#gaudi'), -9, -71],
      ['#technik', name('#technik'), -36, -82],
      ['#sakristei', name('#sakristei'), 33, -82],
      ['#museum', name('#museum'), 0, -57],
      ['#modell', name('#modell'), 0, -40],
      ['#werkstatt', name('#werkstatt'), 34, -50],
      ['#garage', name('#garage'), -36, -47],
    ],
  },
  {
    h: -18,
    title: 'Metro und Kanal',
    box: [-80, -135, 180, 125],
    art: rooms(lowerRooms),
    labels: [
      ['#metro', 'Metro', -10, -110],
      ['#tunnel', name('#tunnel'), 66, -110],
      ['#kanal', name('#kanal'), -48, -60],
    ],
  },
]

const deckAt = (level: number) => (level >= 0 ? 0 : level < -14 ? -18 : -10)

/** A small round plan that keeps the visitor in the middle. North stays up, as on the large one. */
export function minimap(open: () => void) {
  const frame = document.getElementById('minimap') as HTMLButtonElement
  frame.innerHTML = `<svg class="plan" aria-hidden="true"></svg>
    <svg class="pointer" viewBox="-84 -84 168 168" aria-hidden="true"><path d="M0 0L-17-31Q0-42 17-31Z"/><circle r="6"/></svg>`
  const [drawing, pointer] = frame.querySelectorAll('svg')
  frame.onclick = open
  let shown: Plan | undefined,
    wanted = true,
    before = ''
  try {
    wanted = localStorage.getItem('karte') !== 'aus'
  } catch {}
  return {
    setEra(era: Era) {
      plans[0].art = surface(era)
      shown = undefined
      before = ''
    },
    toggle() {
      wanted = !wanted
      before = ''
      if (!wanted) frame.hidden = true
      try {
        localStorage.setItem('karte', wanted ? 'an' : 'aus')
      } catch {}
    },
    follow(x: number, z: number, yaw: number, level: number) {
      if (!wanted) return
      const now = [x.toFixed(1), z.toFixed(1), yaw.toFixed(2), deckAt(level)].join()
      if (now === before) return
      before = now
      const plan = plans.find((p) => p.h === deckAt(level))!
      const [left, top, w, d] = plan.box
      // Far from the basilica there is nothing to show.
      frame.hidden = x < left || x > left + w || z < top || z > top + d
      if (frame.hidden) return
      const scale = plan.h ? 2 : 1.5
      if (plan !== shown) {
        shown = plan
        drawing.setAttribute('viewBox', plan.box.join(' '))
        drawing.style.width = w * scale + 'px'
        drawing.style.height = d * scale + 'px'
        drawing.innerHTML = plan.art
      }
      drawing.style.transform = `translate(${((left - x) * scale).toFixed(1)}px, ${((top - z) * scale).toFixed(1)}px)`
      pointer.style.transform = `rotate(${-yaw}rad)`
    },
  }
}

export function atlas(ground: Ground, jump: (p: Point, hash?: string) => void) {
  const byId = (id: string) => document.getElementById(id)!
  const map = byId('plan') as unknown as SVGSVGElement
  const labels = byId('map-destinations')
  const note = byId('map-note')
  const decks = [...document.querySelectorAll<HTMLButtonElement>('#decks button')]
  let plan = plans[0],
    visitor = { x: 0, z: 0, yaw: 0, h: 0 }
  function labelOf(hash: string, fallback: string) {
    const m = /^#ort\/(\d+)$/.exec(hash)
    if (m) return stationTitle(Number(m[1]) - 1)
    if (hash === '#platz') return stationTitle(7)
    return tr(fallback)
  }
  function show(h: number) {
    plan = plans.find((p) => p.h === h)!
    const [left, top, w, d] = plan.box
    const { x, z, yaw } = visitor
    const here = visitor.h === h && x > left && x < left + w && z > top && z < top + d
    map.setAttribute('viewBox', plan.box.join(' '))
    byId('atlas').style.setProperty('--shape', String(w / d))
    map.innerHTML =
      plan.art +
      (here
        ? `<g class="visitor" transform="translate(${x} ${z}) rotate(${(-yaw * 180) / Math.PI}) scale(${w / 250})">
           <path class="gaze" d="M0 0L-10-17Q0-23 10-17Z"/><circle r="3.2"/></g>`
        : '')
    labels.replaceChildren(
      ...plan.labels.map(([hash, title, x, z]) => {
        const b = document.createElement('button')
        b.textContent = labelOf(hash, title)
        b.dataset.hash = hash
        b.style.left = (100 * (x - left)) / w + '%'
        b.style.top = (100 * (z - top)) / d + '%'
        b.onclick = () => jump([x, z], hash)
        return b
      }),
    )
    const dd = dict()
    for (const b of decks) {
      b.textContent = dd.decks[b.dataset.h!] ?? b.textContent
      b.setAttribute('aria-pressed', String(Number(b.dataset.h) === h))
    }
    byId('atlas').querySelector('h2')!.textContent = dd.deckTitles[String(h)] ?? plan.title
    note.hidden = true
  }
  for (const b of decks) b.onclick = () => show(Number(b.dataset.h))
  onLangChange(() => show(plan.h))
  // Any free spot on the plan works as well.
  map.onclick = (e) => {
    const matrix = map.getScreenCTM()
    if (!matrix) return
    const { x, y } = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse())
    const p = plan.h ? lowerLanding(x, y, plan.h) : landingPoint(ground, x, y)
    if (p) jump(p, plan.h ? `#ug/${-plan.h}/${p[0].toFixed(2)}/${p[1].toFixed(2)}` : undefined)
    else {
      note.textContent = uiText().mapNoRoom
      note.hidden = false
    }
  }
  const update = (x: number, z: number, yaw: number, level = 0) => {
    visitor = { x, z, yaw, h: deckAt(level) }
    show(visitor.h)
  }
  return Object.assign(update, {
    setEra(era: Era) {
      plans[0].art = surface(era)
      show(plan.h)
    },
  })
}
