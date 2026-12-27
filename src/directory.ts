import { lowerGoals } from './below'
import { route, studies, beyond } from './route'
import { destinations, type Destination } from './directions'
import { dict, languages, onLangChange, stationTitle, tr, uiText } from './i18n'

// A location belongs to one area. Detail cameras inherit their host station.
export const areas = [
  { title: 'Innenraum', cover: 'innen', places: [0, 1, 2, 3, 4, 12, 14], tags: 'Kirche Basilika Chor' },
  { title: 'Fassaden', cover: 'portal', places: [5, 6, 7], tags: 'Skulpturen Figuren Portale' },
  { title: 'Türme', cover: 'turm', places: [9, 10, 13], tags: 'Aufzug Brücke Turm' },
  { title: 'Garten', cover: 'garten', places: [8], tags: 'Park Teich Pflanzen Platz' },
]
function normalize(text: string) {
  return text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('ß', 'ss')
    .replace(/[−–]/g, '-').replace(/['’]/g, '')
}

// The index is independent of the interface language, so changing it keeps the same results.
function searchText(name: string, station?: number, detail = false) {
  const area = station === undefined ? -1 : areas.findIndex((a) => a.places.includes(station))
  const terms = languages.map((lang) => {
    const label = station === undefined || detail ? tr(name, lang) : stationTitle(station, lang)
    if (station === undefined) return label + ' ' + dict(lang).ui.underground
    const group = dict(lang).areas[area]
    return [label, group.title, group.tags].join(' ')
  })
  return normalize([name, ...terms].join(' '))
}

function hide(el: HTMLElement, hidden: boolean) {
  if (el.hidden !== hidden) el.hidden = hidden
}

function updateText(el: HTMLElement, value: string) {
  if (el.textContent !== value) el.textContent = value
}

export function directory(
  visit: (index: number) => void,
  openLink: (hash: string) => void,
  walk: (destination: Destination) => void,
) {
  const find = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
  const search = find<HTMLInputElement>('find-place')
  const gallery = find('areas')
  const floors = find('lower-areas')
  const results = find('results')
  const status = find('search-status')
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
  function place(name: string, numberText: string, select: () => void, goal?: Destination) {
    const row = document.createElement('div')
    const open = button(row, name, select)
    const number = document.createElement('small')
    number.textContent = numberText
    const foot = goal ? button(row, uiText().onFootShort, () => walk(goal)) : undefined
    list.append(row)
    return { row, open, number, foot, name }
  }
  const stations = route.flatMap(([name], i) => {
    if (i === beyond) return []
    const goal = destinations.find((d) => d.index === i && d.name === name)
    const entry = place(name, String(i + 1 - Number(i > beyond)).padStart(2, '0'), () => visit(i), goal)
    entry.open.dataset.index = String(i)
    return [{ ...entry, i, text: searchText(name, i) }]
  })
  const underground = lowerGoals.map((goal) => {
    const hash = goal.street!
    const entry = place(goal.name, goal.height + ' m', () => openLink(hash), goal)
    entry.open.dataset.street = hash
    return { ...entry, hash, height: goal.height, text: searchText(goal.name) + ' ' + goal.height + ' m' }
  })
  const levels = [...new Set(underground.map((entry) => entry.height))].map((height) => {
    const el = button(floors, '', () => {
      show(height)
      back.focus()
    })
    el.dataset.height = String(height)
    return { el, height }
  })
  const details = Object.entries(studies)
    .filter(([, [i]]) => i !== beyond)
    .map(([hash, [i, [name]]]) => {
      const el = button(find('studies'), name, () => openLink(hash))
      return { el, hash, i, raw: name, text: searchText(name, i, true) }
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
  const areaOf = (index: number) => areas.findIndex((area) => area.places.includes(index))
  const entries = [
    ...stations.map((s) => ({ el: s.open, row: s.row, hash: '#ort/' + (s.i + 1), name: s.name, area: areaOf(s.i) })),
    ...underground.map((s) => ({ el: s.open, row: s.row, hash: s.hash, name: s.name, area: s.height })),
    ...details.map((s) => ({ el: s.el, row: s.el, hash: s.hash, name: s.raw, area: areaOf(s.i) })),
  ]
  const destinationsByName = new Map(entries.map(({ name, hash }) => [name, hash]))
  destinationsByName.set('Orgel', '#orgel')
  const badges = [
    ...tiles.map((label, area) => ({ parent: label.parentElement!, area })),
    ...levels.map(({ el, height }) => ({ parent: el, area: height })),
  ].map(({ parent, area }) => {
    const badge = document.createElement('b')
    parent.append(badge)
    return { badge, group: entries.filter((s) => s.area === area) }
  })
  const storageKey = 'sagrada.discoveries.v1'
  const visited = new Set<string>()
  try {
    const stored = JSON.parse(sessionStorage.getItem(storageKey) ?? '[]')
    if (Array.isArray(stored)) for (const { hash } of entries) if (stored.includes(hash)) visited.add(hash)
  } catch { /* Storage may be unavailable. Keep tracking in this document. */ }
  function discover(name: string) {
    const hash = destinationsByName.get(name)
    if (!hash || visited.has(hash)) return
    visited.add(hash)
    try {
      sessionStorage.setItem(storageKey, JSON.stringify([...visited]))
    } catch { /* Session storage is optional. */ }
  }
  const surprise = find<HTMLButtonElement>('surprise')
  const meter = find<HTMLProgressElement>('explored')
  const counter = find('discovered')
  const panel = find('discoveries')
  let unseen: HTMLButtonElement[] = []
  surprise.onclick = () => unseen[Math.floor(Math.random() * unseen.length)]?.click()
  function progress(home: boolean) {
    const u = uiText()
    unseen = []
    let total = 0
    for (const { el, row, hash } of entries) {
      if (!home && row.hidden) continue
      total++
      if (!visited.has(hash)) unseen.push(el)
    }
    hide(panel, !total)
    if (!total) return
    const count = total - unseen.length
    updateText(counter, u.discovered + ' · ' + count + ' / ' + total)
    if (meter.max !== total) meter.max = total
    if (meter.value !== count) meter.value = count
    const complete = unseen.length === 0
    if (surprise.disabled !== complete) surprise.disabled = complete
    updateText(surprise.querySelector('span')!, unseen.length ? u.surprise : u.allSeen)
  }
  let lastCount = -1
  let lastLabel = ''
  function labelVisits() {
    const u = uiText()
    if (lastCount === visited.size && lastLabel === u.discovered) return
    lastCount = visited.size
    lastLabel = u.discovered
    for (const { badge, group } of badges) {
      const count = group.filter((entry) => visited.has(entry.hash)).length
      updateText(badge, count + ' / ' + group.length)
      badge.setAttribute('aria-label', u.discovered + ' ' + badge.textContent)
    }
    for (const { el, hash } of entries) {
      if (!visited.has(hash)) continue
      if (!el.classList.contains('visited')) el.classList.add('visited')
      if (el.ariaDescription !== u.discovered) el.ariaDescription = u.discovered
    }
  }
  let canWalk = true
  let activeArea: number | undefined
  function refreshLabels() {
    const d = dict()
    const u = d.ui
    tiles.forEach((label, idx) => (label.textContent = d.areas[idx].title))
    for (const { el, height } of levels) {
      const depth = document.createElement('span')
      depth.textContent = height + ' m'
      el.replaceChildren(d.decks[height], depth, el.querySelector('b')!)
    }
    for (const s of [...stations, ...underground]) {
      const label = 'i' in s ? stationTitle(s.i) : tr(s.name)
      s.open.replaceChildren(s.number, label)
      s.open.title = label
      if (s.foot) {
        s.foot.textContent = u.onFootShort
        s.foot.setAttribute('aria-label', u.onFootShort + ' · ' + label)
      }
    }
    details.forEach((entry) => (entry.el.textContent = tr(entry.raw)))
    labelVisits()
    show(activeArea)
  }
  function show(areaIdx?: number) {
    activeArea = areaIdx
    const area = areaIdx !== undefined ? areas[areaIdx] : undefined
    const query = normalize(search.value).trim()
    const home = areaIdx === undefined && !query
    hide(find('bookmarks'), !home)
    hide(floors, !home)
    hide(gallery, !home)
    hide(results, home)
    if (home) {
      progress(true)
      return updateText(status, '')
    }
    const d = dict()
    const words = query.split(/\s+/)
    const contains = (text: string) => words.every((word) => text.includes(word))
    const matches = (i: number, text: string) =>
      areaIdx === undefined ? contains(text) : !!area?.places.includes(i)
    let count = 0,
      closeups = 0
    for (const { row, foot, i, text } of stations) {
      hide(row, !matches(i, text))
      if (!row.hidden) count++
      if (foot) hide(foot, !canWalk)
    }
    for (const { row, height, foot, text } of underground) {
      hide(row, areaIdx !== undefined ? areaIdx !== height : !contains(text))
      if (!row.hidden) count++
      if (foot) hide(foot, !canWalk)
    }
    for (const { el, i, text } of details) {
      hide(el, !matches(i, text))
      if (!el.hidden) closeups++
    }
    progress(false)
    hide(list, !count)
    hide(more, !closeups)
    const expanded = Boolean(query && closeups)
    if (more.open !== expanded) more.open = expanded
    updateText(find('detail-count'), String(closeups))
    const total = count + closeups
    const heading = areaIdx !== undefined
      ? d.areas[areaIdx]?.title ?? d.decks[areaIdx]
      : total + ' ' + (total === 1 ? d.ui.resultSingular : d.ui.resultPlural)
    updateText(find('area-name'), heading)
    updateText(status, total ? heading : d.ui.noMatch)
    hide(find('no-match'), total > 0)
  }
  function reset() {
    search.value = ''
    show()
  }
  back.onclick = () => {
    const origin = activeArea
    reset()
    if (origin === undefined) search.focus()
    else if (origin < 0) levels.find((l) => l.height === origin)?.el.focus()
    else gallery.querySelectorAll('button')[origin].focus()
  }
  search.oninput = () => show()
  // Only offer visible destinations. Hidden rows retain their last filter
  // when the field is cleared, including queries made solely of apostrophes.
  function matchesInOrder() {
    const buttons = [...stations, ...underground].filter(({ row }) => !row.hidden).map(({ open }) => open)
    if (more.open) for (const { el } of details) if (!el.hidden) buttons.push(el)
    return buttons
  }
  search.onkeydown = results.onkeydown = (event) => {
    if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return
    const typing = event.target === search
    if (typing && event.key === 'Escape' && search.value) {
      event.preventDefault()
      reset()
      return
    }
    if (results.hidden || activeArea !== undefined) return
    if (typing && event.key === 'Enter') {
      matchesInOrder()[0]?.click()
      return
    }
    if (event.shiftKey || (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')) return
    // Up and down visit destinations. Tab still reaches the walking actions.
    const buttons = matchesInOrder()
    const index = buttons.indexOf(event.target as HTMLButtonElement)
    if (!buttons.length || (!typing && index < 0)) return
    event.preventDefault()
    const step = event.key === 'ArrowDown' ? 1 : -1
    const next = typing && step < 0 ? buttons.at(-1) : buttons[index + step]
    ;(next ?? search).focus()
  }
  onLangChange(refreshLabels)
  refreshLabels()
  let active: HTMLButtonElement | undefined
  function open(title: string, walking: boolean) {
    labelVisits()
    canWalk = walking
    const hash = destinationsByName.get(title)
    const current = entries.find((entry) => entry.hash === hash)?.el
    if (current !== active) {
      active?.removeAttribute('aria-current')
      current?.setAttribute('aria-current', 'true')
      active = current
    }
    reset()
  }
  return { open, discover }
}
