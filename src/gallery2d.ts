import { parseWalk, walks } from './walks'
import { dict, getLang, setLang, stationTitle, tr, uiText, type Lang } from './i18n'
import { filmCaption } from './filmCaptions'
import { studies } from './stations'
import { sites } from './below'
import { offlinePanel } from './offline'

const el = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!
const route = el<HTMLSelectElement>('#route')
const language = el<HTMLSelectElement>('#lang')
const image = el<HTMLImageElement>('#photo')
const previous = el<HTMLButtonElement>('#previous')
const next = el<HTMLButtonElement>('#next')
const offline = offlinePanel()
const name = (place: string | number) =>
  typeof place === 'number' ? stationTitle(place) : tr(sites[place]?.[0] ?? studies[place][1][0])
const pad = (n: number) => String(n).padStart(2, '0')
const link = (i: number, j: number) => '#rundgang/' + walks[i].cover + '/' + (j + 1)
let current = 0,
  stop = 0

function render() {
  const selected = parseWalk(location.hash)
  current = selected?.index ?? 0
  stop = selected?.stop ?? 0
  const trip = walks[current]
  const focused = document.activeElement
  const nav = el('nav')
  const onThumbnail = nav.contains(focused)
  route.selectedIndex = current
  const { place, hour } = trip.stops[stop]
  const title = name(place)
  const u = uiText()
  const caption = filmCaption(place)
  document.title = title + ' · Sagrada Família · 2D'
  el('small').textContent =
    pad(stop + 1) +
    ' / ' +
    pad(trip.stops.length) +
    '　·　' +
    pad(Math.floor(hour)) +
    ':' +
    pad(Math.round((hour % 1) * 60))
  el('h1').textContent = title
  el('#description').textContent = caption
  image.alt = title + ' — ' + caption
  image.src = './gallery/' + trip.cover + '-' + (stop + 1) + '.webp'
  const open = el<HTMLAnchorElement>('#explore')
  open.href = './?lang=' + getLang() + (selected ? location.hash : link(current, stop))
  open.textContent =
    { de: 'In 3D erkunden', en: 'Explore in 3D', es: 'Explorar en 3D', ca: 'Explora en 3D' }[getLang()] +
    ' ↗'
  previous.disabled = current === 0 && stop === 0
  next.disabled = current === walks.length - 1 && stop === trip.stops.length - 1
  nav.ariaLabel = dict().walks[current].title
  if (nav.dataset.route !== trip.cover || nav.lang !== getLang()) {
    nav.dataset.route = trip.cover
    nav.lang = getLang()
    nav.replaceChildren(
      ...trip.stops.map((station, j) => {
        const a = document.createElement('a')
        a.href = link(current, j)
        const preview = new Image()
        preview.alt = ''
        preview.src = './walks/stops/' + trip.cover + '-' + (j + 1) + '.webp'
        const label = document.createElement('span')
        label.textContent = name(station.place)
        a.append(preview, label)
        return a
      }),
    )
  }
  for (const [j, a] of nav.querySelectorAll('a').entries()) a.ariaCurrent = j === stop ? 'step' : 'false'
  if (onThumbnail) nav.querySelector<HTMLAnchorElement>('a[aria-current="step"]')?.focus()
  else if (focused === previous && previous.disabled) next.focus()
  else if (focused === next && next.disabled) previous.focus()
  previous.ariaLabel = previous.title = u.backAria
  next.ariaLabel = next.title = u.nextAria
}
function label() {
  language.value = getLang()
  language.ariaLabel = uiText().langLabel
  el('label').textContent = uiText().walks + ' · 2D'
  route.replaceChildren(...dict().walks.map((w, i) => new Option(pad(i + 1) + '　' + w.title, String(i))))
  offline.label()
  render()
}
function step(delta: number) {
  let i = current,
    j = stop + delta
  if (j < 0 && i > 0) j = walks[--i].stops.length - 1
  if (j >= walks[i].stops.length && i < walks.length - 1) {
    i++
    j = 0
  }
  if (walks[i].stops[j]) location.hash = link(i, j)
}
previous.onclick = () => step(-1)
next.onclick = () => step(1)
language.onchange = () => {
  setLang(language.value as Lang)
  label()
}
route.onchange = () => {
  location.hash = link(route.selectedIndex, 0)
}
addEventListener('hashchange', render)
addEventListener('keydown', (e) => {
  if (
    e.altKey ||
    e.ctrlKey ||
    e.metaKey ||
    e.target instanceof HTMLSelectElement ||
    el<HTMLDialogElement>('dialog').open
  )
    return
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    e.preventDefault()
    step(e.key === 'ArrowRight' ? 1 : -1)
  }
})
label()
