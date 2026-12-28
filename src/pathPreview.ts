import { deckAt, routeDrawing, floorDrawing } from './atlas'
import { journeyStats, type Destination, type Leg } from './directions'
import type { Point } from './ground'
import { dict, onLangChange, tr, uiText } from './i18n'

export function pathPreview() {
  const el = (id: string) => document.getElementById(id)!
  const toggle = el('preview-toggle') as HTMLInputElement
  const map = el('path-map')
  const decks = el('path-decks')
  const start = el('path-start')
  const back = el('path-back')
  function label() {
    const u = uiText()
    el('preview-option').querySelector('span')!.textContent = u.previewPath
    back.textContent = '← ' + u.pathBack
    start.textContent = u.pathStart + ' →'
    decks.setAttribute('aria-label', u.mapLevel)
  }
  label()
  onLangChange(label)
  function list(blocked = false) {
    el('path-preview').hidden = true
    el('targets').hidden = el('preview-option').hidden = blocked
    el('all').hidden = el('explain').hidden = false
    start.onclick = back.onclick = null
    decks.replaceChildren()
    map.replaceChildren()
  }
  return {
    get enabled() { return toggle.checked },
    reset(blocked: boolean) {
      toggle.checked = false
      list(blocked)
    },
    show(dest: Destination, origin: Point, h: number, legs: Leg[], button: HTMLButtonElement, go: () => void) {
      for (const id of ['targets', 'preview-option', 'all', 'explain']) el(id).hidden = true
      el('path-preview').hidden = false
      el('path-goal').textContent = tr(dest.name)
      const { metres, seconds } = journeyStats(origin, h, legs)
      const time = Math.ceil(seconds)
      const stats = [Math.round(metres) + ' m', '≈ ' + (time >= 60 ? Math.floor(time / 60) + ' min ' : '') + time % 60 + ' s']
      if (legs.some(l => l.kind === 'steps')) stats.push(uiText().stairs)
      if (legs.some(l => l.kind === 'lift')) stats.push(uiText().liftUp60)
      el('path-stats').textContent = stats.join(' · ')
      const points = [{ x: origin[0], z: origin[1], h }, ...legs]
      const floors = [...new Set(points.map(p => deckAt(p.h)))]
      const buttons = floors.map(level => {
        const b = document.createElement('button')
        b.textContent = dict().decks[level]
        b.onclick = () => draw(level)
        return b
      })
      decks.replaceChildren(...buttons)
      decks.hidden = floors.length < 2
      function draw(level: number) {
        buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(floors[i] === level)))
        const { box, art } = routeDrawing(points, level)
        map.setAttribute('viewBox', box)
        map.innerHTML = `<g opacity=".72">${floorDrawing(level)}</g>` + art
      }
      draw(floors[0])
      start.onclick = go
      back.onclick = () => {
        list()
        button.focus()
      }
      start.focus()
    },
  }
}
