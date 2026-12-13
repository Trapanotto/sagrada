import { route, studies } from './route'
import { destinations, cityDestinations, type Destination } from './directions'

// A location belongs to one area. Detail cameras inherit their host station.
export const areas = [
  { title: 'Innenraum', cover: 'innen', places: [0, 1, 2, 3, 4, 12, 14], tags: 'Kirche Basilika Chor' },
  { title: 'Fassaden', cover: 'portal', places: [5, 6, 7], tags: 'Skulpturen Figuren Portale' },
  { title: 'Türme', cover: 'turm', places: [9, 10, 13], tags: 'Aufzug Brücke Turm' },
  { title: 'Garten', cover: 'garten', places: [8], tags: 'Park Teich Pflanzen Platz' },
  { title: 'Barcelona', cover: 'stadt', places: [11], tags: 'Stadt Häuser Panorama' },
]
function normalize(text: string) {
  return text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('ß', 'ss')
}

export function directory(
  visit: (index: number) => void,
  study: (hash: string) => void,
  walk: (destination: Destination) => void,
) {
  const find = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
  const search = find<HTMLInputElement>('find-place')
  const gallery = find('areas')
  const results = find('results')
  const overview = find('overview')
  const back = find('areas-back')
  const more = find<HTMLDetailsElement>('more')
  const list = find('links')
  const button = (parent: HTMLElement, title: string, select: () => void) => {
    const el = document.createElement('button')
    el.textContent = title
    el.onclick = select
    parent.append(el)
    return el
  }
  const stations = route.map(([name], i) => {
    const row = document.createElement('div')
    const open = button(row, name, () => visit(i))
    open.dataset.index = String(i)
    const number = document.createElement('small')
    number.textContent = String(i + 1).padStart(2, '0')
    open.prepend(number)
    open.title = name + ' direkt ansehen'
    const goal = destinations.find((d) => d.index === i && d.name === name)
    const foot = goal ? button(row, 'Zu Fuß', () => walk(goal)) : undefined
    foot?.setAttribute('aria-label', 'Zu Fuß · ' + name)
    list.append(row)
    return { row, open, foot, text: normalize(name) }
  })
  const starts = cityDestinations.map((goal) => {
    const hash = goal.street!,
      name = goal.name
    const row = document.createElement('div')
    const open = button(row, name, () => study(hash))
    open.dataset.street = hash
    open.insertAdjacentHTML('afterbegin', '<small>↗</small>')
    open.title = 'Hier losgehen'
    const foot = button(row, 'Zu Fuß', () => walk(goal))
    foot.setAttribute('aria-label', 'Zu Fuß · ' + name)
    list.append(row)
    return { row, open, foot, text: normalize(name + ' zu Fuß spazieren') }
  })
  const details = Object.entries(studies)
    .filter(([hash]) => hash !== '#eixample')
    .map(([hash, [i, [name]]]) => {
      const el = button(find('studies'), name, () => study(hash))
      return { el, i, text: normalize(name) }
    })
  let canWalk = true
  function show(area?: (typeof areas)[number], map = false) {
    const query = normalize(search.value.trim())
    const home = !area && !map && !query
    gallery.hidden = !home
    results.hidden = home
    overview.hidden = !map
    find('show-map').hidden = map
    const matches = (i: number, text: string) => {
      if (map) return true
      if (area) return area.places.includes(i)
      if (!query) return false
      const group = areas.find((a) => a.places.includes(i))!
      const haystack = text + ' ' + normalize(group.title + ' ' + group.tags)
      return query.split(/\s+/).every((word) => haystack.includes(word))
    }
    let count = 0,
      closeups = 0
    stations.forEach(({ row, text, foot }, i) => {
      row.hidden = !matches(i, text)
      if (!row.hidden) count++
      if (foot) foot.hidden = map || !canWalk
    })
    for (const { row, text, foot } of starts) {
      row.hidden = map || !matches(11, text)
      foot.hidden = !canWalk
      if (!row.hidden) count++
    }
    for (const { el, i, text } of details) {
      el.hidden = map || !matches(i, text)
      if (!el.hidden) closeups++
    }
    list.hidden = !count
    more.hidden = !closeups
    more.open = Boolean(query && closeups)
    find('detail-count').textContent = String(closeups)
    find('area-name').textContent = area?.title ?? (map ? 'Karte' : count + closeups + ' Treffer')
    find('no-match').hidden = count + closeups > 0
  }
  for (const area of areas) {
    const tile = button(gallery, '', () => {
      show(area)
      back.focus()
    })
    const cover = new Image()
    cover.alt = ''
    cover.loading = 'lazy'
    cover.src = import.meta.env.BASE_URL + 'bereiche/' + area.cover + '.webp'
    const label = document.createElement('span')
    label.textContent = area.title
    tile.append(cover, label)
  }
  function reset() {
    search.value = ''
    show()
  }
  back.onclick = () => {
    reset()
    gallery.querySelector('button')?.focus()
  }
  find('show-map').onclick = () => {
    search.value = ''
    show(undefined, true)
    back.focus()
  }
  search.oninput = () => show()
  search.onkeydown = (event) => {
    if (event.key === 'Escape' && search.value) {
      event.preventDefault()
      reset()
    }
    if (event.key === 'Enter' && search.value.trim()) {
      const first =
        stations.find(({ row }) => !row.hidden)?.open ??
        starts.find(({ row }) => !row.hidden)?.open ??
        details.find(({ el }) => !el.hidden)?.el
      first?.click()
    }
  }
  return (index: number, walking: boolean, street: string) => {
    canWalk = walking
    stations.forEach(({ open }, i) => open.setAttribute('aria-current', String(i === index && !street)))
    for (const { open } of starts) open.setAttribute('aria-current', String(open.dataset.street === street))
    reset()
  }
}
