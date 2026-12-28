import { viewImage } from './viewImage'
import { deckAt } from './atlas'
import { lowerGoals, sites } from './below'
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

function preview(button: HTMLElement, hash: string) {
  if (button.firstElementChild instanceof HTMLImageElement) return
  const image = new Image(360, 225)
  image.alt = ''
  image.className = 'view-image'
  image.loading = 'lazy'
  image.decoding = 'async'
  image.onerror = () => { image.hidden = true }
  image.src = import.meta.env.BASE_URL + viewImage(hash)
  button.prepend(image)
}

type Origin = { x: number; y: number; z: number; level: number }

export function directory(
  visit: (index: number) => void,
  openLink: (hash: string) => void,
  walk: (destination: Destination) => void,
  face: (x: number, z: number, y: number) => void,
  replay: (places: (number | string)[]) => void,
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
    const caption = document.createElement('span')
    const number = document.createElement('small')
    number.textContent = numberText
    const foot = goal ? button(row, uiText().onFootShort, () => walk(goal)) : undefined
    list.append(row)
    open.replaceChildren(number, caption)
    return { row, open, number, caption, foot, name }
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
      const el = button(find('studies'), '', () => openLink(hash))
      const caption = document.createElement('span')
      el.append(caption)
      return { el, caption, hash, i, raw: name, text: searchText(name, i, true) }
    })
  function previewDetails() {
    if (!more.open || results.hidden) return
    for (const { el, hash } of details) if (!el.hidden) preview(el, hash)
  }
  more.ontoggle = previewDetails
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
    ...stations.map((s) => ({ el: s.open, row: s.row, place: s.i, hash: '#ort/' + (s.i + 1), name: s.name, area: areaOf(s.i), deck: 0, eye: route[s.i][1], target: route[s.i][2] })),
    ...underground.map((s) => ({ el: s.open, row: s.row, place: s.hash, hash: s.hash, name: s.name, area: s.height,
      deck: s.height, eye: [sites[s.hash][2][0], s.height + 1.67, sites[s.hash][2][1]], target: sites[s.hash][3] })),
    ...details.map((s) => ({ el: s.el, row: s.el, place: s.hash, hash: s.hash, name: s.raw, area: areaOf(s.i),
      deck: 0, eye: studies[s.hash][1][1], target: studies[s.hash][1][2] })),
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
  const recentKey = 'sagrada.recent.v1'
  const byHash = new Map(entries.map(entry => [entry.hash, entry]))
  const limit = 12
  let recent: string[] = []
  let cleared: string[] | undefined
  try {
    const data: unknown = JSON.parse(sessionStorage.getItem(recentKey) ?? '[]')
    if (Array.isArray(data)) recent = [...new Set(data.filter(hash => byHash.has(hash)))].slice(0, limit)
  } catch { /* Only catalogue entries can be restored. */ }
  function saveRecent() {
    try {
      if (recent.length) sessionStorage.setItem(recentKey, JSON.stringify(recent))
      else sessionStorage.removeItem(recentKey)
    } catch { /* Keep the list available in memory. */ }
  }
  const storageKey = 'sagrada.discoveries.v1'
  const visited = new Set<string>()
  try {
    const stored = JSON.parse(sessionStorage.getItem(storageKey) ?? '[]')
    if (Array.isArray(stored)) for (const { hash } of entries) if (stored.includes(hash)) visited.add(hash)
  } catch { /* Storage may be unavailable. Keep tracking in this document. */ }
  function discover(name: string, recordRecent = true) {
    const hash = destinationsByName.get(name)
    if (!hash) return
    if (recordRecent && recent[0] !== hash) {
      cleared = undefined
      recent = [hash, ...recent.filter(item => item !== hash)].slice(0, limit)
      saveRecent()
    }
    if (visited.has(hash)) return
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
    unseen = []
    let total = 0
    for (const { el, row, hash } of entries) {
      if (!home && row.hidden) continue
      total++
      if (!visited.has(hash)) unseen.push(el)
    }
    hide(panel, !total)
    if (total) updateProgress(total)
  }
  function updateProgress(total: number) {
    const u = uiText()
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
  const recentToggle = find('recent-toggle')
  const recentPanel = find('recent-panel')
  const recentList = find('recent-list')
  const recentClear = find('recent-clear')
  const recentPlay = find('recent-play')
  recentPlay.onclick = () => {
    if (recent.length < 2) return
    replay(recent.map(hash => byHash.get(hash)!.place).reverse())
  }
  let recentOpen = false
  function renderRecent() {
    const u = uiText()
    hide(recentPlay, recent.length < 2)
    updateText(recentPlay, u.replayRecent)
    const info = recent.length ? u.recentInfo : u.recentEmpty
    updateText(find('recent-info'), info)
    updateText(recentClear, cleared ? u.undoView : u.recentClear)
    updateText(status, recent.length ? u.recentPlaces + ' · ' + recent.length : info)
    recentList.replaceChildren(...recent.map(hash => {
      const { el } = byHash.get(hash)!
      const jump = document.createElement('button')
      jump.onclick = () => el.click()
      jump.dataset.hash = hash
      preview(jump, hash)
      const label = document.createElement('span')
      label.textContent = el.title || el.textContent
      jump.append(label)
      if (el.ariaCurrent === 'true') jump.ariaCurrent = 'location'
      return jump
    }))
  }
  recentClear.onclick = () => {
    if (cleared) {
      recent = cleared
      cleared = undefined
    } else {
      cleared = recent
      recent = []
    }
    saveRecent()
    renderRecent()
  }
  recentToggle.onclick = () => {
    recentOpen = !recentOpen
    nearOpen = false
    show()
  }
  const nearToggle = find('near-toggle')
  const nearPanel = find('near-panel')
  const nearList = find('near-list')
  const onlyUnseen = find<HTMLInputElement>('near-unseen')
  let origin: Origin | undefined
  let nearOpen = false

  // Rank camera positions in 3D, but aim at the actual subject. Stairs
  // between the two underground floors follow the same split as the atlas.
  function renderNearby(from: Origin) {
    const u = uiText()
    const deck = deckAt(from.level)
    const ranked = entries.flatMap(({ hash, el, deck: floor, eye, target }) => {
      if (floor !== deck) return []
      const [x, y, z] = eye
      const delta = y - from.y
      const distance = Math.hypot(x - from.x, delta, z - from.z)
      if (distance < .05) return []
      const label = el.title || el.textContent!
      return [{ hash, el, distance, delta, target, label }]
    }).sort((a, b) => a.distance - b.distance)
    const candidates = (onlyUnseen.checked ? ranked.filter(c => !visited.has(c.hash)) : ranked).slice(0, 8)
    unseen = candidates.filter(c => !visited.has(c.hash)).map(c => c.el)
    updateProgress(candidates.length || ranked.length)
    const metres = new Intl.NumberFormat(document.documentElement.lang, { maximumFractionDigits: 1 })
    updateText(find('near-hint'), candidates.length ? u.nearHint : u.allSeen)
    nearList.replaceChildren(...candidates.map(({ hash, el, distance, delta, target, label }) => {
      const row = document.createElement('div')
      const jump = button(row, '', () => el.click())
      jump.dataset.hash = hash
      const title = document.createElement('strong')
      title.textContent = label
      const info = document.createElement('span')
      info.textContent = metres.format(distance) + ' m'
      if (Math.abs(delta) >= 1) info.textContent += (delta > 0 ? ' · ↑ ' : ' · ↓ ') + metres.format(Math.abs(delta)) + ' m'
      jump.append(title, info)
      preview(jump, hash)
      if (visited.has(hash)) {
        jump.classList.add('visited')
        jump.ariaDescription = u.discovered
      }
      const [x, y, z] = target
      const aim = button(row, '', () => face(x, z, y))
      aim.title = u.aimView + ' · ' + label
      aim.setAttribute('aria-label', aim.title)
      aim.disabled = Math.hypot(x - from.x, y - from.y, z - from.z) < .01
      aim.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7"/><path d="M12 1v7m0 8v7M1 12h7m8 0h7"/></svg>'
      return row
    }))
    updateText(status, u.nearby + ' · ' + candidates.length)
  }
  nearToggle.onclick = () => {
    recentOpen = false
    nearOpen = !nearOpen
    show()
  }
  onlyUnseen.onchange = () => { if (origin && nearOpen) renderNearby(origin) }
  nearList.onkeydown = e => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
    const buttons = [...nearList.querySelectorAll<HTMLButtonElement>('button[data-hash]')]
    const index = buttons.indexOf(e.target as HTMLButtonElement)
    if (index < 0) return
    e.preventDefault()
    buttons[index + (e.key === 'ArrowDown' ? 1 : -1)]?.focus()
  }
  let canWalk = true
  let activeArea: number | undefined
  function refreshLabels() {
    const d = dict()
    const u = d.ui
    updateText(recentToggle, u.recentPlaces)
    recentList.setAttribute('aria-label', u.recentPlaces)
    updateText(nearToggle, u.nearby)
    updateText(nearPanel.querySelector('label span')!, u.onlyUnseen)
    nearList.setAttribute('aria-label', u.nearby)
    tiles.forEach((label, idx) => (label.textContent = d.areas[idx].title))
    for (const { el, height } of levels) {
      const depth = document.createElement('span')
      depth.textContent = height + ' m'
      el.replaceChildren(d.decks[height], depth, el.querySelector('b')!)
    }
    for (const s of [...stations, ...underground]) {
      const label = 'i' in s ? stationTitle(s.i) : tr(s.name)
      s.caption.textContent = label
      s.open.title = label
      if (s.foot) {
        s.foot.textContent = u.onFootShort
        s.foot.setAttribute('aria-label', u.onFootShort + ' · ' + label)
      }
    }
    details.forEach((entry) => (entry.caption.textContent = tr(entry.raw)))
    labelVisits()
    show(activeArea)
  }
  function show(areaIdx?: number) {
    activeArea = areaIdx
    const area = areaIdx !== undefined ? areas[areaIdx] : undefined
    const query = normalize(search.value).trim()
    const home = areaIdx === undefined && !query
    if (!home) recentOpen = false
    if (!home || !origin) nearOpen = false
    hide(recentToggle, !home || (!recent.length && !cleared))
    hide(recentPanel, !recentOpen)
    hide(surprise, recentOpen)
    if (recentToggle.ariaExpanded !== String(recentOpen)) recentToggle.ariaExpanded = String(recentOpen)
    hide(nearToggle, !home || !origin)
    hide(nearPanel, !nearOpen)
    if (nearToggle.ariaExpanded !== String(nearOpen)) nearToggle.ariaExpanded = String(nearOpen)
    hide(find('bookmarks'), !home || nearOpen || recentOpen)
    hide(floors, !home || nearOpen || recentOpen)
    hide(gallery, !home || nearOpen || recentOpen)
    hide(results, home)
    if (home) {
      if (nearOpen && origin) return renderNearby(origin)
      progress(true)
      if (recentOpen) return renderRecent()
      return updateText(status, '')
    }
    const d = dict()
    const words = query.split(/\s+/)
    const contains = (text: string) => words.every((word) => text.includes(word))
    const matches = (i: number, text: string) =>
      areaIdx === undefined ? contains(text) : !!area?.places.includes(i)
    let count = 0,
      closeups = 0
    for (const { row, open, foot, i, text } of stations) {
      hide(row, !matches(i, text))
      if (!row.hidden) {
        count++
        preview(open, '#ort/' + (i + 1))
      }
      if (foot) hide(foot, !canWalk)
    }
    for (const { row, open, hash, height, foot, text } of underground) {
      hide(row, areaIdx !== undefined ? areaIdx !== height : !contains(text))
      if (!row.hidden) {
        count++
        preview(open, hash)
      }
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
    if (expanded) previewDetails()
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
  function open(title: string, walking: boolean, position?: Origin) {
    origin = position
    recentOpen = nearOpen = false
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
  function subjects(level: number, direct: boolean) {
    const deck = deckAt(level)
    return entries.filter(s => s.deck === deck && (direct || !onlyUnseen.checked || !visited.has(s.hash)))
  }
  return { open, discover, subjects }
}
