import { seasons, type Season } from './daylight'
import type { Era } from './ground'
import { stationTitle, tr, uiText } from './i18n'
import { route } from './route'
import { tourShelf } from './tourShelf'

export type View = {
  link: string
  name: string
  station: number
  x: number
  y: number
  z: number
  yaw: number
  pitch: number
  fov: number
  level: number
  fly: boolean
  hour: number
  season: Season
  era: Era
  rain: boolean
  format: string
  grid: boolean
}

export type Bookmark = View & { label?: string }

const key = 'sagrada.views.v1'
const limit = 12

// Reject malformed local data before it can reach a camera matrix or the URL.
export function bookmarkLink(link: string) {
  return /^#[a-z0-9./-]{1,180}$/.test(link) && !['#orgel', '#stadtkarte', '#untergrund'].includes(link)
}

function valid(v: Bookmark) {
  return v && typeof v.link === 'string' && bookmarkLink(v.link)
    && (v.label === undefined || (typeof v.label === 'string' && v.label.length <= 48))
    && typeof v.name === 'string' && v.name.length <= 160
    && Number.isInteger(v.station) && v.station >= -1 && v.station < route.length
    && [v.x, v.y, v.z, v.yaw, v.pitch, v.fov, v.level, v.hour].every(Number.isFinite)
    && Math.max(Math.abs(v.x), Math.abs(v.z)) <= 100000 && v.y >= -100 && v.y <= 1000
    && v.level >= -18 && v.level <= 110 && Math.abs(v.pitch) <= Math.PI / 2
    && v.fov > 0 && v.fov < 180 && v.hour >= 7 && v.hour <= 23
    && seasons.includes(v.season) && (v.era === '2026' || v.era === 'complete')
    && ['', '16:9', '3:2', '1:1', '4:5', '9:16', '21:9'].includes(v.format)
    && typeof v.grid === 'boolean'
    && typeof v.fly === 'boolean' && typeof v.rain === 'boolean'
}

function read(): Bookmark[] {
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? '[]')
    // Views saved before framing was available used the full screen.
    if (Array.isArray(data)) return data.map((v) => ({ format: '', grid: false, ...v })).filter(valid).slice(0, limit)
  } catch {}
  return []
}

export function viewInfo(view: Bookmark) {
  const u = uiText()
  const place = view.station < 0 ? tr(view.name) : stationTitle(view.station)
  const minutes = Math.floor(view.hour * 60 + 0.001)
  const time = [Math.floor(minutes / 60), minutes % 60].map((n) => String(n).padStart(2, '0')).join(':')
  const season = { winter: u.seasonWinter, sommer: u.seasonSommer, equinox: u.seasonEquinox, rundgang: u.seasonRundgang }
  const details = [
    time, season[view.season], Math.round(view.fov) + '°', view.format, view.grid && u.gridToggle.split(' (')[0],
    view.rain && u.rain, view.era === 'complete' && u.eraComplete,
  ].filter(Boolean).join(' · ')
  return { place, label: view.label || place, time, details }
}

export function bookmarks(
  capture: () => View | undefined,
  restore: (view: View) => void,
  startTour: (views: Bookmark[], name?: string) => void,
) {
  const panel = document.querySelector<HTMLElement>('#bookmarks')!
  const add = panel.querySelector<HTMLButtonElement>('#save-view')!
  const toggle = panel.querySelector<HTMLButtonElement>('#saved-toggle')!
  const list = panel.querySelector<HTMLElement>('#saved-list')!
  const status = panel.querySelector<HTMLElement>('[role=status]')!
  const undo = panel.querySelector<HTMLButtonElement>('#undo-view')!
  const plan = panel.querySelector<HTMLButtonElement>('#plan-views')!
  const play = panel.querySelector<HTMLButtonElement>('#play-views')!
  const instructions = panel.querySelector<HTMLElement>('#view-plan')!
  let order: Bookmark[] | undefined
  let views: Bookmark[] = []
  let rendered = ''
  let renderedLanguage: ReturnType<typeof uiText> | undefined
  let removed: { view: Bookmark; index: number } | undefined
  let temporary = false

  function persist() {
    try {
      const json = JSON.stringify(views)
      localStorage.setItem(key, json)
      temporary = localStorage.getItem(key) !== json
    } catch {
      temporary = true
    }
  }

  const shelf = tourShelf({
    valid, startTour,
    views: () => views,
    label: (view) => viewInfo(view).label,
    details: (view) => viewInfo(view).details,
    selection: () => order,
    saved() {
      order = undefined
      list.hidden = true
      render()
    },
  })

  function numberStops() {
    if (!order) return
    const u = uiText()
    shelf.selectionChanged(order.length)
    play.disabled = order.length < 2
    play.textContent = u.startWalk + ' · ' + order.length
    for (const [index, row] of Array.from(list.children).entries()) {
      const button = row.querySelector('button')!
      const position = order.indexOf(views[index]) + 1
      const next = position ? String(position) : '+'
      if (button.dataset.order === next) continue
      button.dataset.order = next
      button.setAttribute('aria-pressed', String(!!position))
      button.setAttribute('aria-description', position ? u.myTour + ' · ' + position : u.planTour)
    }
  }
  plan.onclick = () => {
    order = order ? undefined : []
    list.hidden = false
    render()
    if (order) list.querySelector('button')?.focus()
    else plan.focus()
  }
  play.onclick = () => {
    if (order && order.length >= 2) startTour(order.map((view) => ({ ...view })))
  }
  function contains(current: View) {
    const fields = Object.keys(current) as (keyof View)[]
    return views.some(v => fields.every(field => current[field] === v[field]))
  }
  function render() {
    const u = uiText()
    const captured = capture()
    const current = captured && valid(captured) ? captured : undefined
    const exists = current && contains(current)
    add.disabled = !current || !!exists || views.length >= limit
    add.querySelector('span')!.textContent = exists ? u.viewSaved : u.saveView
    toggle.textContent = u.savedViews + ' · ' + views.length
    add.hidden = !!order
    toggle.hidden = !views.length || !!order
    plan.hidden = views.length < 2
    plan.textContent = order ? u.photoCancel : u.planTour
    plan.setAttribute('aria-pressed', String(!!order))
    instructions.hidden = !order
    shelf.planning(!!order)
    if (order) instructions.querySelector('p')!.textContent = u.chooseStops
    toggle.setAttribute('aria-expanded', String(!list.hidden))
    undo.hidden = !removed || !!order
    undo.textContent = u.undoView
    status.textContent = [temporary ? u.temporaryViews : '', !current ? u.viewUnavailable :
      views.length >= limit ? u.viewsFull : ''].filter(Boolean).join(' ')
    // Keep existing row handlers and their objects together on unchanged reopens.
    const signature = JSON.stringify(views)
    if (!order && rendered === signature && renderedLanguage === u) return
    rendered = order ? '' : signature
    renderedLanguage = u
    list.replaceChildren(...views.map((view, index) => {
      const row = document.createElement('div')
      const open = document.createElement('button')
      const { place, label, time, details } = viewInfo(view)
      const info = document.createElement('span')
      info.textContent = view.label ? place + ' · ' + details : details
      open.append(label, info)
      open.onclick = () => {
        if (!order) return restore(view)
        const position = order.indexOf(view)
        if (position < 0) order.push(view)
        else order.splice(position, 1)
        numberStops()
      }
      if (order) {
        row.append(open)
        return row
      }
      const edit = document.createElement('button')
      const remove = document.createElement('button')
      edit.title = u.renameView
      edit.setAttribute('aria-label', u.renameView + ' · ' + label)
      edit.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 16 16 4l4 4L8 20l-5 1zM13 7l4 4"/></svg>'
      edit.onclick = () => {
        rendered = ''
        const input = document.createElement('input')
        input.maxLength = 48
        input.value = view.label ?? ''
        input.placeholder = place
        input.setAttribute('aria-label', u.renameView)
        const finish = (save: boolean) => {
          if (save) {
            view.label = input.value.trim() || undefined
            persist()
          }
          render()
          list.children[index].querySelector('button')!.focus()
        }
        input.onkeydown = (e) => {
          if (e.isComposing || !['Escape', 'Enter'].includes(e.key)) return
          e.preventDefault()
          finish(e.key === 'Enter')
        }
        edit.textContent = '✓'
        edit.title = u.confirmName
        edit.setAttribute('aria-label', u.confirmName)
        edit.onclick = () => finish(true)
        remove.title = u.photoCancel
        remove.setAttribute('aria-label', u.photoCancel)
        remove.onclick = () => finish(false)
        open.replaceWith(input)
        input.focus()
        input.select()
      }
      remove.textContent = '×'
      remove.setAttribute('aria-label', u.removeView + ' · ' + label + ' · ' + time)
      remove.title = u.removeView
      remove.onclick = () => {
        removed = { view, index }
        views.splice(index, 1)
        persist()
        render()
        undo.focus()
      }
      row.append(open, edit, remove)
      return row
    }))
    numberStops()
  }
  toggle.onclick = () => {
    list.hidden = !list.hidden
    toggle.setAttribute('aria-expanded', String(!list.hidden))
  }
  function save(view: View, label?: string) {
    removed = undefined
    views.unshift(label ? { ...view, label: label.slice(0, 48) } : view)
    persist()
  }
  function saveDetail(label: string) {
    const u = uiText()
    const view = capture()
    if (!view || !valid(view)) return u.viewUnavailable
    // The direct finder can open without the directory ever reading storage.
    if (!temporary) {
      const latest = read()
      if (JSON.stringify(views) !== JSON.stringify(latest)) {
        views = latest
        rendered = ''
      }
    }
    if (!contains(view)) {
      if (views.length >= limit) return u.viewsFull
      save(view, label)
    }
    return temporary ? u.temporaryViews : u.viewSaved
  }
  add.onclick = () => {
    const view = capture()
    if (!view || !valid(view) || views.length >= limit) return
    save(view)
    list.hidden = false
    render()
    toggle.focus()
  }
  undo.onclick = () => {
    if (!removed) return
    views.splice(removed.index, 0, removed.view)
    removed = undefined
    persist()
    list.hidden = false
    render()
    toggle.focus()
  }
  function open() {
    // Pick up changes from other tabs on opening, but preserve unsaved views.
    order = undefined
    shelf.open()
    if (!temporary) {
      const saved = read()
      if (JSON.stringify(saved) !== rendered) views = saved
    }
    list.hidden = true
    removed = undefined
    render()
  }
  return Object.assign(open, {
    saveDetail,
    snapshot: () => temporary ? views.slice() : read(),
    restore,
  })
}
