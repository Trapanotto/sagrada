import { route, studies, beyond } from './route'
import { destinations, type Destination } from './directions'
import { dict, onLangChange, stationTitle, tr, uiText } from './i18n'

// A location belongs to one area. Detail cameras inherit their host station.
export const areas = [
  { title: 'Innenraum', cover: 'innen', places: [0, 1, 2, 3, 4, 12, 14], tags: 'Kirche Basilika Chor' },
  { title: 'Fassaden', cover: 'portal', places: [5, 6, 7], tags: 'Skulpturen Figuren Portale' },
  { title: 'Türme', cover: 'turm', places: [9, 10, 13], tags: 'Aufzug Brücke Turm' },
  { title: 'Garten', cover: 'garten', places: [8], tags: 'Park Teich Pflanzen Platz' },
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
  const stations = route.flatMap(([name], i) => (i === beyond ? [] : [station(name, i)]))
  function station(name: string, i: number) {
    const row = document.createElement('div')
    const open = button(row, name, () => visit(i))
    open.dataset.index = String(i)
    const number = document.createElement('small')
    number.textContent = String(i + 1 - Number(i > beyond)).padStart(2, '0')
    open.prepend(number)
    open.title = name + ' direkt ansehen'
    const goal = destinations.find((d) => d.index === i && d.name === name)
    const foot = goal ? button(row, uiText().onFootShort, () => walk(goal)) : undefined
    foot?.setAttribute('aria-label', uiText().onFootShort + ' · ' + name)
    list.append(row)
    return { row, open, number, foot, i, text: normalize(name) }
  }
  const details = Object.entries(studies)
    .filter(([, [i]]) => i !== beyond)
    .map(([hash, [i, [name]]]) => {
      const el = button(find('studies'), name, () => study(hash))
      return { el, i, raw: name, text: normalize(name) }
    })
  const tiles = areas.map((area, areaIdx) => {
    const tile = button(gallery, '', () => {
      show(areaIdx)
      back.focus()
    })
    const cover = new Image()
    cover.alt = ''
    cover.loading = 'lazy'
    cover.src = import.meta.env.BASE_URL + 'bereiche/' + area.cover + '.webp'
    const label = document.createElement('span')
    label.textContent = dict().areas[areaIdx].title
    tile.append(cover, label)
    return label
  })
  let canWalk = true
  let activeArea: number | undefined
  function refreshLabels() {
    const d = dict()
    const u = d.ui
    tiles.forEach((label, idx) => (label.textContent = d.areas[idx].title))
    stations.forEach((s) => {
      const label = stationTitle(s.i)
      s.open.replaceChildren(s.number, label)
      s.open.title = label
      if (s.foot) {
        s.foot.textContent = u.onFootShort
        s.foot.setAttribute('aria-label', u.onFootShort + ' · ' + label)
      }
    })
    details.forEach((entry) => (entry.el.textContent = tr(entry.raw)))
    show(activeArea)
  }
  function show(areaIdx?: number) {
    activeArea = areaIdx
    const area = areaIdx !== undefined ? areas[areaIdx] : undefined
    const query = normalize(search.value.trim())
    const home = !area && !query
    gallery.hidden = !home
    results.hidden = home
    const d = dict()
    const matches = (i: number, deText: string, localText: string) => {
      if (area) return area.places.includes(i)
      if (!query) return false
      const gIdx = areas.findIndex((a) => a.places.includes(i))
      const group = areas[gIdx]
      const localGroup = d.areas[gIdx]
      const haystack = normalize(deText + ' ' + localText + ' ' + group.title + ' ' + group.tags + ' ' + localGroup.title + ' ' + localGroup.tags)
      return query.split(/\s+/).every((word) => haystack.includes(word))
    }
    let count = 0,
      closeups = 0
    stations.forEach(({ row, text, foot, i }) => {
      row.hidden = !matches(i, text, stationTitle(i))
      if (!row.hidden) count++
      if (foot) foot.hidden = !canWalk
    })
    for (const { el, i, raw, text } of details) {
      el.hidden = !matches(i, text, tr(raw))
      if (!el.hidden) closeups++
    }
    list.hidden = !count
    more.hidden = !closeups
    more.open = Boolean(query && closeups)
    find('detail-count').textContent = String(closeups)
    find('area-name').textContent = areaIdx !== undefined ? d.areas[areaIdx].title : String(count + closeups)
    find('no-match').hidden = count + closeups > 0
  }
  function reset() {
    search.value = ''
    show()
  }
  back.onclick = () => {
    reset()
    gallery.querySelector('button')?.focus()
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
        details.find(({ el }) => !el.hidden)?.el
      first?.click()
    }
  }
  onLangChange(refreshLabels)
  refreshLabels()
  return (index: number, walking: boolean, street: string) => {
    canWalk = walking
    stations.forEach(({ open, i }) => open.setAttribute('aria-current', String(i === index && !street)))
    reset()
  }
}
