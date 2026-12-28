import type { Bookmark } from './bookmarks'
import { uiText } from './i18n'
import { editTour, type Route } from './tourEditor'

const key = 'sagrada.tours.v1'
const limit = 12

// A portable tour includes only the selected views, never unrelated browser data.
// Normalize key order for duplicate detection across different JSON serializers.
const fields: (keyof Bookmark)[] = [
  'link', 'name', 'station', 'x', 'y', 'z', 'level', 'fly', 'yaw', 'pitch', 'fov',
  'hour', 'season', 'era', 'format', 'grid', 'rain', 'label',
]
function serialize(tour: Route) {
  return JSON.stringify({ format: key, name: tour.name, stops: tour.stops }, ['format', 'name', 'stops', ...fields])
}

function download(tour: Route, label: string) {
  const file = new Blob([serialize(tour)], { type: 'application/json' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  link.download = 'sagrada-' + (label.replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 60) || 'tour') + '.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}

/** Each route owns a snapshot so deleting or renaming a source view is safe. */
export function tourShelf(opts: {
  valid(view: Bookmark): boolean
  label(view: Bookmark): string
  details(view: Bookmark): string
  views(): Bookmark[]
  selection(): Bookmark[] | undefined
  startTour(stops: Bookmark[], name?: string): void
  saved(): void
}) {
  const form = document.querySelector<HTMLFormElement>('#save-tour')!
  const name = form.querySelector('input')!
  const save = form.querySelector('button')!
  const toggle = document.querySelector<HTMLButtonElement>('#tour-toggle')!
  const importButton = document.querySelector<HTMLButtonElement>('#import-tour')!
  const picker = document.querySelector<HTMLInputElement>('#tour-file')!
  const undo = document.querySelector<HTMLButtonElement>('#undo-tour')!
  const list = document.querySelector<HTMLElement>('#tour-list')!
  const status = document.querySelector<HTMLElement>('#tour-status')!
  let tours: Route[] = []
  let removed: { tour: Route; index: number } | undefined
  let temporary = false
  let stored: string | null | undefined
  let language: ReturnType<typeof uiText> | undefined

  function validRoute(t: Route) {
    return t && typeof t.name === 'string' && t.name.length <= 48 &&
      Array.isArray(t.stops) && t.stops.length >= 2 && t.stops.length <= 12 && t.stops.every(opts.valid)
  }

  function load() {
    if (temporary) return
    let raw: string | null
    try {
      raw = localStorage.getItem(key)
    } catch {
      // Preserve any in-memory collection when storage access is blocked.
      temporary = true
      return
    }
    if (raw === stored) return
    stored = raw
    try {
      const data = JSON.parse(raw ?? '[]')
      tours = Array.isArray(data) ? data.filter(validRoute).slice(0, limit) : []
    } catch {
      tours = []
    }
    language = undefined
  }
  function persist() {
    language = undefined
    try {
      stored = JSON.stringify(tours)
      localStorage.setItem(key, stored)
      temporary = localStorage.getItem(key) !== stored
    } catch {
      temporary = true
    }
  }
  function show(open: boolean) {
    list.hidden = !open
    toggle.setAttribute('aria-expanded', String(open))
  }
  function planning(active: boolean) {
    const u = uiText()
    if (active || !tours.length) show(false)
    importButton.hidden = active
    importButton.textContent = u.importTour
    toggle.hidden = active || !tours.length
    undo.hidden = active || !removed
    toggle.textContent = u.tourShelf + ' · ' + tours.length
    undo.textContent = u.undoView
    undo.setAttribute('aria-label', u.undoView + ' · ' + u.deleteTour)
    name.placeholder = u.tourName
    name.setAttribute('aria-label', u.tourName)
    save.textContent = u.saveTour
    status.textContent = [temporary && u.temporaryViews, active && tours.length >= limit && u.fullTours].filter(Boolean).join(' ')
    if (!active) name.value = ''
  }
  // Row indices can change when another tab edits the collection.
  function changedElsewhere() {
    const prior = tours
    load()
    if (tours === prior) return false
    removed = undefined
    rows()
    planning(false)
    show(tours.length > 0)
    status.textContent = uiText().toursChanged
    if (tours.length) toggle.focus()
    else document.querySelector<HTMLInputElement>('#find-place')!.focus()
    return true
  }
  function rows() {
    const u = uiText()
    if (language === u) return
    language = u
    list.replaceChildren(...tours.map((tour, index) => {
      const row = document.createElement('div')
      const play = document.createElement('button')
      const remove = document.createElement('button')
      const details = document.createElement('span')
      const stops = tour.stops.map(opts.label)
      const label = tour.name || stops[0] + ' → ' + stops.at(-1)
      details.textContent = stops.length + ' · ' + stops.join(' → ')
      play.append(label, details)
      play.onclick = () => opts.startTour(tour.stops, tour.name)
      remove.textContent = '×'
      remove.setAttribute('aria-label', u.deleteTour + ' · ' + label)
      remove.title = u.deleteTour
      remove.onclick = () => {
        if (changedElsewhere()) return
        removed = { tour, index }
        tours.splice(index, 1)
        persist()
        rows()
        planning(false)
        undo.focus()
      }
      const exportButton = document.createElement('button')
      exportButton.title = u.exportTour
      exportButton.setAttribute('aria-label', u.exportTour + ' · ' + label)
      exportButton.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/></svg>'
      exportButton.onclick = () => download(tour, label)
      const edit = document.createElement('button')
      edit.title = u.editTour
      edit.setAttribute('aria-label', u.editTour + ' · ' + label)
      edit.setAttribute('aria-haspopup', 'dialog')
      edit.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 16 16 4l4 4L8 20l-5 1zM13 7l4 4"/></svg>'
      edit.onclick = () => {
        if (changedElsewhere()) return
        editTour(tour, opts.views(), opts.label, opts.details, tours.length < limit, (draft, copy) => {
          if (changedElsewhere()) return
          if (copy) {
            if (tours.length >= limit) return
            tours.unshift(draft)
            removed = undefined
          } else tours[index] = draft
          persist()
          rows()
          planning(false)
          status.textContent = temporary ? u.temporaryViews : u.tourSaved
          list.children[copy ? 0 : index].querySelector('button')!.focus()
        })
      }
      row.append(play, exportButton, edit, remove)
      return row
    }))
  }
  importButton.onclick = () => picker.click()
  picker.onchange = async () => {
    const file = picker.files?.[0]
    picker.value = ''
    if (!file) return
    let tour: Route
    try {
      if (file.size > 65536) throw new Error()
      const data = JSON.parse(await file.text())
      if (data?.format !== key || !validRoute(data) || data.stops.some((v: Bookmark) =>
        v.fov < 1 || v.fov > 179 || Math.abs(v.yaw) > 1e6 ||
        Object.keys(v).some(k => !fields.includes(k as keyof Bookmark))
      )) {
        throw new Error()
      }
      tour = { name: data.name, stops: data.stops }
    } catch {
      status.textContent = uiText().badTour
      return
    }
    if (changedElsewhere()) return
    const json = serialize(tour)
    const duplicate = tours.findIndex(t => serialize(t) === json)
    if (duplicate < 0) {
      if (tours.length >= limit) {
        status.textContent = uiText().fullTours
        return
      }
      tours.unshift(tour)
      removed = undefined
      persist()
    }
    rows()
    planning(false)
    show(true)
    const u = uiText()
    status.textContent = [duplicate < 0 ? u.tourImported : u.duplicateTour, temporary && u.temporaryViews].filter(Boolean).join(' ')
    list.children[Math.max(0, duplicate)].querySelector('button')!.focus()
  }
  toggle.onclick = () => {
    rows()
    show(list.hidden)
  }
  undo.onclick = () => {
    if (!removed || changedElsewhere()) return
    const { tour, index } = removed
    tours.splice(index, 0, tour)
    removed = undefined
    persist()
    rows()
    planning(false)
    show(true)
    list.children[index].querySelector('button')!.focus()
  }
  form.onsubmit = (e) => {
    e.preventDefault()
    const stops = opts.selection()
    if (!stops || stops.length < 2) return
    load()
    if (tours.length >= limit) {
      planning(true)
      save.disabled = true
      return
    }
    tours.unshift({ name: name.value.trim(), stops: stops.map((view) => ({ ...view })) })
    removed = undefined
    persist()
    opts.saved()
    rows()
    show(true)
    status.textContent = temporary ? uiText().temporaryViews : uiText().tourSaved
    list.querySelector('button')!.focus()
  }
  return {
    planning,
    selectionChanged(count: number) {
      save.disabled = count < 2 || tours.length >= limit
    },
    open() {
      load()
      removed = undefined
      show(false)
    },
  }
}
