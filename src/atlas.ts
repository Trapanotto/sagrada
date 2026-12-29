import type { Era, Ground, Point } from './ground'
import { route, studies } from './route'
import type { XYZ } from './fabric'
import { landingPoint } from './teleport'
import { sites, upperRooms, lowerRooms, apse, ribs, lowerLanding } from './below'
import { dict, getLang, onLangChange, stationTitle, tr, uiText } from './i18n'
import { viewInfo, type Bookmark } from './bookmarks'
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
      ['#platz', 'Geburtsfassade', 66, -76],
      ['#ort/6', 'Passionsfassade', -78, -60],
      ['#ort/7', 'Glorienfassade', 0, 9],
      ['#ort/9', 'Teich', 84, -34],
      ['#ort/1', 'Säulenwald', 0, -18],
      ['#ort/3', 'Vierung', 0, -46],
      ['#ort/4', 'Hochaltar', 0, -64],
      ['#orgel', 'Orgel', 0, -82],
      ['#ort/10', 'Glockentürme', 52, -99],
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
    box: [-90, -172, 300, 170],
    art: rooms(lowerRooms),
    labels: [
      ['#metro', 'Metro', -33, -143],
      ['#tunnel', name('#tunnel'), 80, -75],
      ['#eixamplemetro', name('#eixamplemetro'), 130, -143],
      ['#kanal', name('#kanal'), -5, -37],
    ],
  },
]

export const floorDrawing = (h: number) => plans.find((p) => p.h === h)!.art
export const deckAt = (level: number) => (level >= 0 ? 0 : level < -14 ? -18 : -10)

type RoutePoint = { x: number; z: number; h: number }

type ActiveRoute = { past: RoutePoint[]; ahead: RoutePoint[]; name: string; metres: number; seconds: number }

export function routeDrawing(points: RoutePoint[], level: number, miniature = false, section: 'past' | 'ahead' | 'all' = 'all') {
  // Include the connecting stair segment in both drawings.
  const here = (i: number) => points[i] && deckAt(points[i].h) === level
  let path = '', left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity
  points.forEach(({ x, z }, i) => {
    if (!here(i) && !here(i - 1) && !here(i + 1)) return
    left = Math.min(left, x)
    right = Math.max(right, x)
    top = Math.min(top, z)
    bottom = Math.max(bottom, z)
    path += (i && (here(i - 1) || here(i)) ? 'L' : 'M') + x.toFixed(2) + ' ' + z.toFixed(2)
  })
  const span = Math.max(24, right - left, bottom - top)
  const pad = Math.max(9, span * 0.12)
  const box = [left - pad, top - pad, right - left + pad * 2, bottom - top + pad * 2].join(' ')
  const size = section !== 'all' ? plans.find(p => p.h === level)!.box[2] * .48 : miniature ? 92 : span
  const marker = (i: number, colour: string, radius: number) => here(i)
    ? `<circle cx="${points[i].x}" cy="${points[i].z}" r="${size * radius}" fill="${colour}" stroke="#151310" vector-effect="non-scaling-stroke" stroke-width="2"/>` : ''
  const transfers = points.map(({ x, z }, i) => {
    if (!here(i) || !(i && !here(i - 1) || i < points.length - 1 && !here(i + 1))) return ''
    const r = size * .024
    return `<rect x="${-r}" y="${-r}" width="${2*r}" height="${2*r}" transform="translate(${x} ${z}) rotate(45)" fill="#fff" stroke="#151310" stroke-width="1.5" vector-effect="non-scaling-stroke"/>`
  }).join('')
  const art =
    `<g class="route-line" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <path d="${path}" stroke="#161311" stroke-width="${miniature ? 3.5 : 6}" vector-effect="non-scaling-stroke"/>
    <path d="${path}" stroke="#ffcf78" stroke-width="${miniature ? 1.8 : 3}" vector-effect="non-scaling-stroke"/></g>` +
    transfers +
    (section === 'past' ? '' : marker(points.length - 1, '#ffcf78', .034) + marker(points.length - 1, '#151310', .012)) +
    (section === 'ahead' ? '' : marker(0, '#79e3ff', .021))
  return { box, art }
}

// Horizontal lens coverage projected onto the plan. The top of the map
// follows the nave, independently of the visitor's heading.
function gaze(fov: number, radius: number) {
  const angle = fov / 2
  const x = radius * Math.sin(angle), z = -radius * Math.cos(angle)
  return `M0 0L${-x} ${z}A${radius} ${radius} 0 0 1 ${x} ${z}Z`
}

// The city compass and the atlas point at the same point on the central tower.
const tower = route[10][2]
const distanceToTower = (x: number, z: number) => Math.round(Math.hypot(tower[0] - x, tower[2] - z))
function distanceLabel(metres: number) {
  if (metres < 1000) return metres + ' m'
  const km = (metres / 1000).toFixed(2)
  return (getLang() === 'en' ? km : km.replace('.', ',')) + ' km'
}

/** A small round plan that keeps the visitor in the middle. */
export function minimap(open: () => void) {
  const frame = document.getElementById('minimap') as HTMLButtonElement
  frame.innerHTML = `<svg class="plan" aria-hidden="true"></svg>
    <svg class="pointer" viewBox="-84 -84 168 168" aria-hidden="true"><path d="M0 0L-17-31Q0-42 17-31Z"/><circle r="6"/></svg>
    <span class="beacon" aria-hidden="true">
      <svg viewBox="-84 -84 168 168">
        <circle r="66" fill="none" stroke="#fff4" stroke-width="5" stroke-dasharray="1 9.37"/>
        <path fill="#78dfff" d="M-5-83H5L0-76Z"/>
        <path class="needle" fill="#ffda86" d="M0-75L13-50L0-55L-13-50Z"/>
      </svg>
      <span>Sagrada</span><strong></strong>
    </span>`
  const [drawing, pointer] = frame.querySelectorAll('svg')
  const cone = pointer.querySelector('path')!
  const needle = frame.querySelector<SVGPathElement>('.needle')!
  const distance = frame.querySelector('strong')!
  let bearing = NaN, metres = -1
  function describe() {
    const u = uiText()
    const label = metres < 0 ? u.map : `${u.map} · Sagrada Família · ${u.directDistance} ${distanceLabel(metres)}`
    frame.title = u.mapKeys
    frame.setAttribute('aria-label', label)
    if (metres >= 0) distance.textContent = distanceLabel(metres)
  }
  describe()
  onLangChange(describe)
  function compass(x: number, z: number, yaw: number) {
    // Positive yaw turns left. The needle turns right relative to the view.
    const degrees = Math.round((Math.atan2(tower[0] - x, z - tower[2]) + yaw) * 180 / Math.PI)
    if (bearing !== degrees) {
      bearing = degrees
      needle.setAttribute('transform', `rotate(${degrees})`)
    }
    const m = distanceToTower(x, z)
    const rounded = m < 1000 ? m : Math.round(m / 10) * 10
    if (metres === rounded) return
    if (metres < 0) frame.classList.add('distant')
    metres = rounded
    describe()
  }
  let lens = NaN
  frame.onclick = open
  let route: RoutePoint[] = []
  let shown: Plan | undefined,
    wanted = true,
    offsetX = NaN,
    offsetY = NaN,
    heading = NaN
  try {
    wanted = localStorage.getItem('karte') !== 'aus'
  } catch {}
  return {
    setRoute(points: RoutePoint[]) {
      route = points
      shown = undefined
    },
    refresh() {
      shown = undefined
    },
    toggle() {
      wanted = !wanted
      if (!wanted) frame.hidden = true
      try {
        localStorage.setItem('karte', wanted ? 'an' : 'aus')
      } catch {}
    },
    follow(x: number, z: number, yaw: number, level: number, fov: number) {
      if (!wanted) return
      const deck = deckAt(level)
      const plan = shown?.h === deck ? shown : plans.find((p) => p.h === deck)!
      const [left, top, w, d] = plan.box
      const outside = x < left || x > left + w || z < top || z > top + d
      const hide = outside && deck !== 0
      if (frame.hidden !== hide) frame.hidden = hide
      if (hide) return
      if (outside) return compass(x, z, yaw)
      if (metres >= 0) {
        metres = -1
        frame.classList.remove('distant')
        describe()
      }
      const scale = plan.h ? 2 : 1.5
      if (plan !== shown) {
        shown = plan
        drawing.setAttribute('viewBox', plan.box.join(' '))
        drawing.style.width = w * scale + 'px'
        drawing.style.height = d * scale + 'px'
        drawing.innerHTML = plan.art + (route.length ? routeDrawing(route, deck, true).art : '')
      }
      // Walking and turning are independent. Round before formatting so
      // unchanged transforms need neither new strings nor style writes.
      const dx = Math.round((left - x) * scale * 10)
      const dy = Math.round((top - z) * scale * 10)
      if (dx !== offsetX || dy !== offsetY) {
        offsetX = dx
        offsetY = dy
        drawing.style.transform = `translate(${dx / 10}px, ${dy / 10}px)`
      }
      if (fov !== lens) {
        lens = fov
        cone.setAttribute('d', gaze(fov, 40))
      }
      const angle = Math.round(yaw * 100)
      if (angle !== heading) {
        heading = angle
        pointer.style.transform = `rotate(${-yaw}rad)`
      }
    },
  }
}

// Map labels are displaced for readability. Aim at the subject itself.
function subject(hash: string): XYZ {
  if (sites[hash]) return sites[hash][3]
  if (hash === '#platz') return route[7][2]
  if (hash === '#orgel') return studies[hash][1][2]
  if (hash === '#ort/9') return [82, 0, -60]
  if (hash === '#ort/1') return [0, 7, -22]
  return route[Number(hash.slice(5)) - 1][2]
}

export function atlas(
  ground: Ground,
  jump: (p: Point, hash?: string) => void,
  face: (x: number, z: number, y?: number) => void,
  restore: (view: Bookmark) => void,
  aspect: () => number,
) {
  const byId = (id: string) => document.getElementById(id)!
  const map = byId('plan') as unknown as SVGSVGElement
  const labels = byId('map-destinations')
  const note = byId('map-note')
  const decks = [...document.querySelectorAll<HTMLButtonElement>('#decks button[data-h]')]
  let plan = plans[0],
    visitor = { x: 0, z: 0, yaw: 0, h: 0, canAim: false, fov: Math.PI / 3 }
  function labelOf(hash: string, fallback: string) {
    const m = /^#ort\/(\d+)$/.exec(hash)
    if (m) return stationTitle(Number(m[1]) - 1)
    if (hash === '#platz') return stationTitle(7)
    return tr(fallback)
  }
  const marker = document.createElementNS('http://www.w3.org/2000/svg', 'g')
  marker.classList.add('visitor')
  marker.innerHTML = '<path class="gaze" d="M0 0L-10-17Q0-23 10-17Z"/><circle r="3.2"/>'
  const cone = marker.querySelector('path')!
  const faceTower = byId('face-basilica')
  faceTower.onclick = () => face(tower[0], tower[2], tower[1])
  const aim = byId('aim-toggle')
  const hint = byId('aim-hint')
  const line = document.createElementNS(map.namespaceURI!, 'path')
  line.classList.add('aim-line')
  let aiming = false
  function aimMode(active: boolean) {
    aiming = active
    aim.setAttribute('aria-pressed', String(active))
    labels.setAttribute('aria-label', active ? uiText().aimView : uiText().placesTitle)
    hint.hidden = !active
    map.classList.toggle('aiming', active)
    line.remove()
  }
  aim.onclick = () => aimMode(!aiming)
  function preview(x: number, z: number) {
    if (!aiming) return
    line.setAttribute('d', `M${visitor.x} ${visitor.z}L${x} ${z}`)
    if (!line.parentNode) map.insertBefore(line, marker)
  }
  const summary = byId('route-summary')
  const places = byId('route-places')
  const overlay = document.createElementNS('http://www.w3.org/2000/svg', 'g')
  overlay.classList.add('active-route')
  let active: ActiveRoute | undefined
  let drawn: ActiveRoute | undefined
  function showPlaces(visible: boolean) {
    labels.hidden = !visible
    places.setAttribute('aria-pressed', String(visible))
    map.classList.toggle('route-only', !visible)
    note.hidden = true
  }
  places.onclick = () => showPlaces(labels.hidden)
  function showRoute(h: number) {
    if (!active) {
      overlay.remove()
      drawn = undefined
      return
    }
    const { past, ahead, metres, seconds, name } = active
    const u = uiText()
    summary.querySelector('strong')!.textContent = tr(name)
    const time = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
    summary.querySelector('span')!.textContent = u.remaining + ' ' + metres + ' m · ≈ ' + time
    places.textContent = u.routePlaces
    for (const deck of decks) {
      if (deck.classList.contains('route-floor')) deck.setAttribute('aria-description', u.onFootSub + ' · ' + tr(name))
    }
    if (drawn === active && overlay.parentNode === map) return
    drawn = active
    const part = (points: RoutePoint[], kind: 'past' | 'ahead') => {
      if (!points.some(p => deckAt(p.h) === h)) return ''
      return `<g class="${kind}">${routeDrawing(points, h, false, kind).art}</g>`
    }
    overlay.innerHTML = part(past, 'past') + part(ahead, 'ahead')
    map.insertBefore(overlay, marker.parentNode === map ? marker : null)
  }
  const layer = byId('view-layer')
  const browser = byId('view-browser')
  const previous = byId('view-prev'), next = byId('view-next')
  const openView = byId('view-open')
  const pin = document.createElementNS('http://www.w3.org/2000/svg', 'g')
  pin.classList.add('saved-camera')
  let saved: Bookmark[] = []
  let selected = -1, returnFloor = 0
  function select(index: number) {
    if (selected < 0) returnFloor = plan.h
    selected = index
    show(index < 0 ? returnFloor : deckAt(saved[index].level))
  }
  layer.onclick = () => select(selected < 0 ? 0 : -1)
  previous.onclick = () => select((selected + saved.length - 1) % saved.length)
  next.onclick = () => select((selected + 1) % saved.length)
  openView.onclick = () => restore(saved[selected])
  function showSaved(view?: Bookmark) {
    const u = uiText()
    layer.hidden = saved.length === 0 || !visitor.canAim
    layer.textContent = u.savedViews + ' · ' + saved.length
    layer.setAttribute('aria-expanded', String(!!view))
    browser.hidden = !view
    pin.remove()
    if (!view) return
    const [left, top, width, depth] = plan.box
    const { x, z, yaw, fov } = view
    const inside = x >= left && x <= left + width && z >= top && z <= top + depth
    const { label, details } = viewInfo(view)
    browser.querySelector('strong')!.textContent = (selected + 1) + ' / ' + saved.length + ' · ' + label
    browser.querySelector('span')!.textContent = (inside ? '' : u.offMap + ' · ') + details
    previous.hidden = next.hidden = saved.length === 1
    previous.setAttribute('aria-label', u.backAria)
    next.setAttribute('aria-label', u.nextAria)
    openView.textContent = u.openView
    if (!inside) return
    const lens = 2 * Math.atan(aspect() * Math.tan(fov * Math.PI / 360))
    pin.setAttribute('transform', `translate(${x} ${z}) rotate(${-yaw * 180 / Math.PI}) scale(${width / 250})`)
    pin.innerHTML = `<path d="${gaze(lens, 32)}"/><path d="M0 0V-39"/><circle r="4.5"/>`
    map.append(pin)
  }
  let rendered: Plan | undefined
  let language = getLang()
  let art = ''
  function show(h: number) {
    plan = plans.find((p) => p.h === h)!
    const [left, top, w, d] = plan.box
    const { x, z, yaw } = visitor
    const view = saved[selected]
    const here = visitor.h === h && x >= left && x <= left + w && z >= top && z <= top + d
    faceTower.hidden = !!view || here || h !== 0 || visitor.h !== 0 || !visitor.canAim
    if (!faceTower.hidden) {
      const u = uiText()
      faceTower.textContent = `${u.faceBasilica} · ${u.directDistance} ${distanceLabel(distanceToTower(x, z)).replace(' ', '\u00a0')}`
    }
    // Reopening the same floor only moves the visitor. Keep the drawing and
    // destination buttons in place until their content actually changes.
    if (art !== plan.art || rendered !== plan) {
      art = plan.art
      map.setAttribute('viewBox', plan.box.join(' '))
      byId('atlas').style.setProperty('--shape', String(w / d))
      byId('atlas').dataset.deck = String(h)
      map.innerHTML = art + (h === -18
        ? plan.labels.map(([hash, , x, z]) => {
            const [px, pz] = sites[hash][2]
            return `<path class="leader" d="M${x} ${z}L${px} ${pz}"/>` + dot(px, pz, 2, 'stop')
          }).join('')
        : '')
    }
    showRoute(h)
    byId('map-aim').hidden = !!view || !here || !visitor.canAim
    if (view || !here || !visitor.canAim) aimMode(false)
    if (!active) showPlaces(!view)
    if (here) {
      const arc = gaze(visitor.fov, 19)
      if (cone.getAttribute('d') !== arc) cone.setAttribute('d', arc)
      const transform = `translate(${x} ${z}) rotate(${(-yaw * 180) / Math.PI}) scale(${w / 250})`
      if (marker.getAttribute('transform') !== transform) marker.setAttribute('transform', transform)
      if (!marker.parentNode) map.append(marker)
    } else marker.remove()
    showSaved(view)
    note.hidden = true
    if (rendered === plan && language === getLang()) return
    rendered = plan
    language = getLang()
    labels.replaceChildren(
      ...plan.labels.map(([hash, title, x, z], index) => {
        const b = document.createElement('button')
        b.textContent = labelOf(hash, title)
        b.setAttribute('aria-label', b.textContent)
        b.dataset.hash = hash
        b.dataset.number = String(index + 1)
        b.style.setProperty('--x', (100 * (x - left)) / w + '%')
        b.style.setProperty('--y', (100 * (z - top)) / d + '%')
        // The compact list sits below the plan, so its markers use width-relative offsets.
        b.style.setProperty('--marker-y', (100 * (z - top)) / w + 'cqw')
        const [tx, ty, tz] = subject(hash)
        b.onfocus = b.onpointerenter = () => preview(tx, tz)
        b.onblur = b.onpointerleave = () => line.remove()
        b.onclick = () => aiming ? face(tx, tz, ty) : jump([x, z], hash)
        return b
      }),
    )
    const dd = dict()
    labels.setAttribute('aria-label', aiming ? dd.ui.aimView : dd.ui.placesTitle)
    aim.textContent = dd.ui.aimView
    hint.textContent = dd.ui.aimHint
    byId('decks').setAttribute('aria-label', dd.ui.mapLevel)
    for (const b of decks) {
      b.textContent = dd.decks[b.dataset.h!] ?? b.textContent
      b.setAttribute('aria-pressed', String(Number(b.dataset.h) === h))
    }
    byId('atlas').querySelector('h2')!.textContent = dd.deckTitles[String(h)] ?? plan.title
  }
  for (const b of decks) b.onclick = () => {
    selected = -1
    show(Number(b.dataset.h))
  }
  onLangChange(() => show(plan.h))
  // Any free spot on the plan works as well.
  function point(e: MouseEvent) {
    const matrix = map.getScreenCTM()
    if (matrix) return new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse())
  }
  map.onpointermove = e => {
    if (!aiming) return
    const p = point(e)
    if (p) preview(p.x, p.y)
  }
  map.onpointerleave = () => line.remove()
  map.onclick = (e) => {
    if (labels.hidden) return
    const target = point(e)
    if (!target) return
    const { x, y } = target
    if (aiming) return face(x, y)
    const p = plan.h ? lowerLanding(x, y, plan.h) : landingPoint(ground, x, y)
    if (p) jump(p, plan.h ? `#ug/${-plan.h}/${p[0].toFixed(2)}/${p[1].toFixed(2)}` : undefined)
    else {
      note.textContent = uiText().mapNoRoom
      note.hidden = false
    }
  }
  const update = (x: number, z: number, yaw: number, level: number, fov: number, canAim = false, route?: ActiveRoute, views: Bookmark[] = []) => {
    selected = -1
    saved = views
    if (active || route) {
      active = route
      summary.hidden = !route
      showPlaces(!route)
      const floors = new Set<number>()
      if (route) {
        for (const point of route.past) floors.add(deckAt(point.h))
        for (const point of route.ahead) floors.add(deckAt(point.h))
      }
      for (const button of decks) {
        button.classList.toggle('route-floor', floors.has(Number(button.dataset.h)))
        button.removeAttribute('aria-description')
      }
    }
    aimMode(false)
    visitor = { x, z, yaw, h: deckAt(level), fov, canAim }
    show(visitor.h)
  }
  return Object.assign(update, {
    resize() {
      if (selected >= 0) showSaved(saved[selected])
    },
    setEra(era: Era) {
      plans[0].art = surface(era)
      show(plan.h)
    },
  })
}
