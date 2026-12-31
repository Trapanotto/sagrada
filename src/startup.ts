import { quickStart } from './startMode'
import { miniature } from './mini'
import { stationTitle, startText } from './startText'

declare global {
  interface Window {
    sagradaStops: Map<number, string>
    sagradaPhoto: (hash: string) => string | undefined
  }
}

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
  const places = [...window.sagradaStops.keys()]
  picker.add(new Option('', original))
  for (const index of places) picker.add(new Option('', '#ort/' + (index + 1)))
  let delayed = quickStart
  const timer = quickStart
    ? setTimeout(() => {
        delayed = false
        preview()
      }, 1200)
    : undefined
  function preview() {
    if (delayed && picker.value === original) {
      photo.hidden = true
      return
    }
    const hash = picker.value
    const index = hash ? places.indexOf(Number(hash.replace(/^#ort\//, '')) - 1) : 0
    const name = window.sagradaPhoto(hash)
    photo.hidden = !name
    if (name && !photo.src.endsWith('/' + name + '.webp')) photo.src = './walks/stops/' + name + '.webp'
    photo.alt = index >= 0 ? stationTitle(places[index]) : ''
  }
  picker.onchange = () => {
    location.hash = picker.value
    preview()
  }
  function step(offset: number) {
    const visible = Array.from(picker.options).filter((option) => !option.hidden)
    const index = visible.indexOf(picker.selectedOptions[0])
    picker.selectedIndex = visible[(index + offset + visible.length) % visible.length].index
    picker.dispatchEvent(new Event('change', { bubbles: true }))
  }
  previous.onclick = () => step(-1)
  next.onclick = () => step(1)
  function label() {
    const u = startText()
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
    const stop = window.sagradaPhoto(picker.value)
    return stop ? '#rundgang/' + stop.replace('-', '/') : ''
  }
  const model = quickStart
    ? {
        stop() {
          clearTimeout(timer)
        },
        firstFrame: Promise.resolve(),
      }
    : miniature(picker, saver)
  return { ...model, label, saving: () => saver.checked, gallery }
}
