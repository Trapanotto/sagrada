import { floorDrawing } from './atlas'
import { sites } from './below'
import { uiText } from './i18n'
import { route, studies, type Station } from './route'
import type { Walk } from './walks'

function camera(place: Walk['stops'][number]['place']): Station {
  if (typeof place === 'number') return route[place]
  if (studies[place]) return studies[place][1]
  const [name, floor, [x, z], target] = sites[place]
  return [name, [x, floor + 1.67, z], target]
}

// The stops are separate camera jumps, not a path through the walls.
export function walkMap(trip: Walk, initial: number) {
  const toggle = document.getElementById('walk-map-toggle')!
  const panel = document.getElementById('walk-map')!
  const cards = [...document.querySelectorAll<HTMLButtonElement>('#itinerary-list button')]
  const u = uiText()
  let index = initial
  toggle.textContent = u.walkMap
  function mode(open: boolean) {
    toggle.setAttribute('aria-expanded', String(open))
    panel.hidden = !open
    if (!open) {
      cards.forEach(card => card.hidden = false)
      panel.replaceChildren()
      return
    }
    const cameras = trip.stops.map(s => camera(s.place))
    const heights = cameras.map(([, eye]) => eye[1])
    const ceiling = Math.max(10, ...heights.map(Math.abs))
    const decks = trip.stops.map(({ place }) => typeof place === 'string' ? sites[place]?.[1] ?? 0 : 0)
    const xs = cameras.map(([, eye]) => eye[0])
    const zs = cameras.map(([, eye]) => eye[2])
    const left = Math.min(-22, ...xs), right = Math.max(22, ...xs)
    const top = Math.min(-90, ...zs), bottom = Math.max(decks.includes(0) ? -5 : -36, ...zs)
    const width = Math.max(100, right - left + 38, (bottom - top + 36) * 1.55)
    const depth = width / 1.55
    const box = [(left + right - width) / 2, (top + bottom - depth) / 2, width, depth]
    const scale = width / 210
    panel.innerHTML = `<svg class="plan" viewBox="${box.join(' ')}" aria-hidden="true">
      <g opacity=".85"></g><g class="walk-dots"></g>
      <g class="walk-eye"><path d="M-9-19L0 0L9-19Q0-24-9-19Z"/><circle r="3.8"/></g>
      </svg><div class="walk-heights" role="group"></div><output></output>`
    const floor = panel.querySelector('g')!
    const dots = panel.querySelector('.walk-dots')!
    const eye = panel.querySelector('.walk-eye')!
    const group = panel.querySelector('.walk-heights')!
    group.setAttribute('aria-label', u.cameraHeight)
    const output = panel.querySelector('output')!
    let deck: number | undefined
    const title = (j: number) => cards[j].querySelector('strong')!.textContent
    const height = (j: number) => heights[j].toLocaleString(document.documentElement.lang, { maximumFractionDigits: 1 }) + ' m'
    function select(j: number) {
      index = j
      const level = decks[j]
      if (deck !== level) {
        deck = level
        floor.innerHTML = floorDrawing(level)
        dots.innerHTML = cameras.map(([, [x, , z]], k) => {
          if (decks[k] !== level) return ''
          return `<circle cx="${x}" cy="${z}" r="${scale * 2.6}"/>`
        }).join('')
      }
      const [, [x, , z], [tx, , tz]] = cameras[j]
      const angle = Math.atan2(tx - x, z - tz) * 180 / Math.PI
      eye.setAttribute('transform', `translate(${x} ${z}) rotate(${angle}) scale(${scale})`)
      eye.querySelector('path')!.style.display = tx === x && tz === z ? 'none' : ''
      output.textContent = title(j) + ' · ' + u.cameraHeight + ' ' + height(j)
      cards.forEach((card, k) => {
        card.hidden = j !== k
        group.children[k].setAttribute('aria-pressed', String(j === k))
      })
    }
    cameras.forEach((_, j) => {
      const button = document.createElement('button')
      button.textContent = String(j + 1)
      button.style.setProperty('--bar', Math.max(3, 98 * Math.abs(heights[j]) / ceiling) + '%')
      button.classList.toggle('below', heights[j] < 0)
      button.title = title(j) + ' · ' + height(j)
      button.setAttribute('aria-label', (j + 1) + ' · ' + button.title)
      button.onclick = () => select(j)
      button.onkeydown = e => {
        if (e.altKey || e.metaKey || e.ctrlKey) return
        const last = cards.length - 1
        const target = e.key === 'ArrowRight' ? Math.min(last, j + 1) : e.key === 'ArrowLeft' ? Math.max(0, j - 1)
          : e.key === 'Home' ? 0 : e.key === 'End' ? last : undefined
        if (target === undefined) return
        e.preventDefault()
        e.stopPropagation()
        select(target)
        group.querySelectorAll('button')[target].focus()
      }
      group.append(button)
    })
    select(index)
  }
  mode(false)
  toggle.onclick = () => mode(panel.hidden)
}
