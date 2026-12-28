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
  const original = location.hash
  const places = [7, 0, 2, 3, 5, 9]
  picker.add(new Option('', original))
  for (const index of places) picker.add(new Option('', '#ort/' + (index + 1)))
  picker.onchange = () => {
    location.hash = picker.value
  }
  function label() {
    const u = uiText()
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
  return { label, saving: () => saver.checked }
}
