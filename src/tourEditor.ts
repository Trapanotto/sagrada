import type { Bookmark } from './bookmarks'
import { uiText } from './i18n'

export type Route = { name: string; stops: Bookmark[] }

/** A draft owns its ordering. Closing the modal without submitting discards it. */
export function editTour(
  tour: Route,
  views: Bookmark[],
  label: (view: Bookmark) => string,
  details: (view: Bookmark) => string,
  canCopy: boolean,
  commit: (draft: Route, copy: boolean) => void,
) {
  const u = uiText()
  const dialog = document.querySelector<HTMLDialogElement>('#tour-editor')!
  const form = dialog.querySelector('form')!
  const name = form.querySelector('input')!
  const picker = form.querySelector('select')!
  const list = form.querySelector('ol')!
  const status = form.querySelector('[role=status]')!
  const reverse = form.querySelector<HTMLButtonElement>('#reverse-tour')!
  const copy = form.querySelector<HTMLButtonElement>('#copy-tour')!
  const stops = tour.stops.slice()
  form.querySelector('h2')!.textContent = u.editTour
  name.value = tour.name
  name.placeholder = u.tourName
  name.setAttribute('aria-label', u.tourName)
  picker.setAttribute('aria-label', u.addStop)
  picker.hidden = !views.length
  picker.replaceChildren(new Option(u.addStop, ''), ...views.map((v, i) => new Option(label(v) + ' · ' + details(v), String(i))))
  picker.options[0].disabled = true
  picker.selectedIndex = 0
  reverse.textContent = u.reverseTour
  copy.textContent = u.copyTour
  copy.disabled = !canCopy
  copy.title = canCopy ? '' : u.fullTours
  form.querySelector('#apply-tour')!.textContent = u.saveTour
  const cancel = form.querySelector<HTMLButtonElement>('#cancel-tour')!
  cancel.textContent = u.photoCancel
  cancel.onclick = () => dialog.close()
  dialog.onkeydown = event => event.stopPropagation()

  function render() {
    picker.disabled = stops.length >= 12
    status.textContent = stops.length + ' / 12'
    list.replaceChildren(...stops.map((stop, i) => {
      const row = document.createElement('li')
      const text = document.createElement('span')
      text.textContent = (i + 1) + '. ' + label(stop)
      const summary = document.createElement('div')
      const info = document.createElement('div')
      info.textContent = details(stop)
      summary.append(text, info)
      row.append(summary)
      function action(symbol: string, title: string, disabled: boolean, delta: number) {
        const button = document.createElement('button')
        button.type = 'button'
        button.textContent = symbol
        button.title = title
        button.setAttribute('aria-label', title + ' · ' + text.textContent)
        button.disabled = disabled
        button.onclick = () => {
          stops.splice(i, 1)
          if (delta) stops.splice(i + delta, 0, stop)
          render()
          const index = Math.min(i + delta, stops.length - 1)
          const buttons = list.children[index].querySelectorAll('button')
          const same = buttons[delta < 0 ? 0 : delta > 0 ? 1 : 2]
          const next = same.disabled ? list.children[index].querySelector<HTMLButtonElement>('button:enabled')! : same
          next.focus()
        }
        row.append(button)
      }
      action('↑', u.earlierStop, i === 0, -1)
      action('↓', u.laterStop, i === stops.length - 1, 1)
      action('×', u.removeStop, stops.length <= 2, 0)
      return row
    }))
  }
  picker.onchange = () => {
    if (!picker.value || stops.length >= 12) return
    stops.push({ ...views[Number(picker.value)] })
    picker.selectedIndex = 0
    render()
    list.lastElementChild!.querySelector('button')!.focus()
  }
  reverse.onclick = () => {
    stops.reverse()
    render()
    status.textContent += ' · ' + label(stops[0]) + ' → ' + label(stops.at(-1)!)
  }
  form.onsubmit = event => {
    event.preventDefault()
    const draft = { name: name.value.trim(), stops }
    dialog.close()
    commit(draft, event.submitter === copy)
  }
  render()
  dialog.showModal()
  dialog.scrollTop = 0
}
