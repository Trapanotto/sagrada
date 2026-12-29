import { miniature } from './mini'
import { stationTitle, uiText } from './i18n'

/** Selecting a destination changes the link even before the camera exists. */
export function startup() {
  const picker = document.querySelector<HTMLSelectElement>('#first-place')!
  const saver = document.querySelector<HTMLInputElement>('#save-data')!
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
  let saved: string | null = null
  try {
    saved = localStorage.getItem('save-data')
  } catch {}
  saver.checked = saved === null ? !!connection?.saveData : saved === '1'
  saver.onchange = () => {
    try {
      localStorage.setItem('save-data', saver.checked ? '1' : '0')
    } catch {}
  }
  const photo = document.querySelector<HTMLImageElement>('#quick-photo')!
  const previous = document.querySelector<HTMLButtonElement>('#quick-prev')!
  const next = document.querySelector<HTMLButtonElement>('#quick-next')!
  const original = location.hash
  const places = [7, 0, 2, 3, 5, 9]
  picker.add(new Option('', original))
  for (const index of places) picker.add(new Option('', '#ort/' + (index + 1)))
  const previews = ['stadt-2', 'licht-1', 'licht-3', 'licht-4', 'stadt-3', 'aufstieg-4']
  function preview() {
    const hash = picker.value
    const trip = /^#rundgang\/(stadt|licht|krypta|aufstieg|gewoelbe|skulptur)\/([1-5])(?:\/|$)/.exec(hash)
    const index = hash ? places.indexOf(Number(hash.replace(/^#ort\//, '')) - 1) : 0
    const name = trip ? trip[1] + '-' + trip[2] : previews[index]
    photo.hidden = !name
    if (name && !photo.src.endsWith('/' + name + '.webp')) photo.src = './walks/stops/' + name + '.webp'
    photo.alt = index >= 0 ? stationTitle(places[index]) : ''
  }
  picker.onchange = () => {
    location.hash = picker.value
    preview()
  }
  function step(offset: number) {
    const visible = Array.from(picker.options).filter(option => !option.hidden)
    const index = visible.indexOf(picker.selectedOptions[0])
    picker.selectedIndex = visible[(index + offset + visible.length) % visible.length].index
    picker.dispatchEvent(new Event('change', { bubbles: true }))
  }
  previous.onclick = () => step(-1)
  next.onclick = () => step(1)
  function label() {
    const u = uiText()
    document.querySelector('#mini')!.ariaLabel = u.miniTitle
    document.querySelector('#mini-hint')!.textContent = u.miniHint
    const [less, more] = document.querySelectorAll<HTMLButtonElement>('[data-magnify]')
    less.ariaLabel = u.miniLess
    more.ariaLabel = u.miniMore
    previous.ariaLabel = u.backAria
    next.ariaLabel = u.nextAria
    preview()
    picker.options[0].text = original ? u.linkedPlace : stationTitle(7)
    places.forEach((index, i) => {
      picker.options[i + 1].text = stationTitle(index)
    })
    picker.options[1].hidden = !original
    picker.setAttribute('aria-label', u.firstPlace)
    document.querySelector('#first-place-label')!.textContent = u.firstPlace
    document.querySelector('#save-label')!.textContent = u.saveData
  }
  label()
  function gallery() {
    if (photo.hidden || !picker.value.startsWith('#ort/')) return ''
    const stop = previews[places.indexOf(Number(picker.value.slice(5)) - 1)]
    return stop ? '#rundgang/' + stop.replace('-', '/') : ''
  }
  return { ...miniature(picker, saver), label, saving: () => saver.checked, gallery }
}
