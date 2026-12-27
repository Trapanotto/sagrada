import { uiText } from './i18n'
import type { Season } from './daylight'
import type { Era } from './ground'

type Scene = { hour: number; season: Season; era: Era; rain: boolean }

type Comparison = {
  canvas: HTMLCanvasElement
  begin(): Scene
  change(view: Scene): void
  finish(view: Scene, keep: boolean): void
  state(): 'pending' | 'ready' | 'failed'
  draw(sample: number): void
  failed(): void
}

function clock(hour: number) {
  const minutes = Math.floor(hour * 60 + 0.001)
  return [Math.floor(minutes / 60), minutes % 60].map((n) => String(n).padStart(2, '0')).join(':')
}

/** One still reference and the real scene behind it. Dragging the divider only
 * changes the clip, so there is no second renderer or continuous GPU workload. */
export function lightCompare(opts: Comparison) {
  const button = document.querySelector<HTMLButtonElement>('#compare-light')!
  const dialog = document.querySelector<HTMLDialogElement>('#comparison')!
  const split = dialog.querySelector<HTMLInputElement>('#split')!
  const hour = dialog.querySelector<HTMLInputElement>('#compare-hour')!
  const left = dialog.querySelector<HTMLElement>('#reference-time')!
  const right = dialog.querySelector<HTMLElement>('#alternate-time')!
  const accept = dialog.querySelector<HTMLButtonElement>('#compare-apply')!
  const cancel = dialog.querySelector<HTMLButtonElement>('#compare-close')!
  const season = dialog.querySelector<HTMLSelectElement>('#compare-season')!
  const era = dialog.querySelector<HTMLSelectElement>('#compare-era')!
  const rain = dialog.querySelector<HTMLButtonElement>('#compare-rain')!
  const sync = dialog.querySelector<HTMLButtonElement>('#compare-sync')!
  const skyA = dialog.querySelector<HTMLElement>('#reference-sky')!
  const skyB = dialog.querySelector<HTMLElement>('#alternate-sky')!
  let original: Scene
  let alternate: Scene
  let pending = false
  let labelsPending = false
  let reference: HTMLCanvasElement | undefined
  let sample = 0
  const samples = 8

  function label() {
    const u = uiText()
    button.querySelector('span')!.textContent = u.compareLight
    dialog.setAttribute('aria-label', u.compareLight)
    split.setAttribute('aria-label', u.splitView)
    hour.setAttribute('aria-label', u.compareHour)
    season.setAttribute('aria-label', u.sunPath + ' · B')
    era.setAttribute('aria-label', u.compareEra)
    const names = [u.seasonRundgang, u.seasonWinter, u.seasonEquinox, u.seasonSommer]
    for (const option of season.options) option.text = names[option.index]
    era.options[0].text = u.era2026
    era.options[1].text = u.eraComplete
    for (const [button, text] of [[rain, u.rain], [sync, u.sameTime]] as const) {
      button.querySelector('span')!.textContent = text
      button.title = text
      button.setAttribute('aria-label', text + ' · B')
    }
    accept.textContent = u.applyLight
    cancel.setAttribute('aria-label', u.close)
    cancel.title = u.close
  }
  label()

  function release() {
    if (reference) {
      reference.width = reference.height = 0
      reference.remove()
      reference = undefined
    }
  }
  function close(keep = false) {
    if (!dialog.open) return
    release()
    dialog.close()
    pending = false
    opts.finish(keep ? alternate : original, keep)
  }
  dialog.oncancel = (event) => {
    event.preventDefault()
    close()
  }
  cancel.onclick = () => close()
  accept.onclick = () => close(true)
  function divide() {
    const percent = split.valueAsNumber
    dialog.style.setProperty('--split', percent + '%')
    split.setAttribute('aria-valuetext', 'A ' + percent + '% · B ' + (100 - percent) + '%')
  }
  split.oninput = divide

  function describe(view: Scene) {
    const name = season.querySelector<HTMLOptionElement>(`[value="${view.season}"]`)!.text
    return [name, view.era === '2026' ? '2026' : uiText().eraComplete, view.rain && uiText().rain].filter(Boolean).join(' · ')
  }
  function showAlternate() {
    labelsPending = false
    const time = clock(alternate.hour)
    if (hour.ariaValueText !== time) {
      right.textContent = 'B · ' + time
      hour.ariaValueText = time
    }
    const sky = describe(alternate)
    if (skyB.textContent !== sky) skyB.textContent = sky
    if (rain.ariaPressed !== String(alternate.rain)) rain.ariaPressed = String(alternate.rain)
    const same = String(original.hour === alternate.hour)
    if (sync.ariaPressed !== same) sync.ariaPressed = same
  }
  function update() {
    // A slider can fire many times between frames. Update both the labels and
    // the shadow maps at most once per frame, using the most recent values.
    if (!accept.disabled) {
      dialog.setAttribute('aria-busy', 'true')
      accept.disabled = true
    }
    pending = labelsPending = true
  }
  hour.oninput = () => {
    alternate.hour = hour.valueAsNumber
    update()
  }
  sync.onclick = () => {
    if (alternate.hour === original.hour) return
    alternate.hour = original.hour
    hour.valueAsNumber = original.hour
    update()
  }
  season.onchange = () => {
    alternate.season = season.value as Season
    update()
  }
  era.onchange = () => {
    alternate.era = era.value as Era
    update()
  }
  rain.onclick = () => {
    alternate.rain = !alternate.rain
    update()
  }
  button.onclick = () => {
    original = opts.begin()
    alternate = { ...original, hour: original.hour < 18 ? 21 : 12 }
    left.textContent = 'A · ' + clock(original.hour)
    skyA.textContent = describe(original)
    hour.valueAsNumber = alternate.hour
    season.value = alternate.season
    era.value = alternate.era
    split.value = '50'
    divide()
    update()
    showAlternate()
    sample = 0
    dialog.showModal()
    split.focus()
  }

  function capture() {
    const { canvas } = opts
    const copy = document.createElement('canvas')
    // Cap the extra RGBA image at about 8 MiB, even on a high-DPI screen.
    const scale = Math.min(1, Math.sqrt(2073600 / (canvas.width * canvas.height)))
    copy.width = Math.max(1, Math.floor(canvas.width * scale))
    copy.height = Math.max(1, Math.floor(canvas.height * scale))
    copy.setAttribute('aria-hidden', 'true')
    const ctx = copy.getContext('2d', { alpha: false })
    if (!ctx) throw Error('Reference canvas unavailable')
    ctx.drawImage(canvas, 0, 0, copy.width, copy.height)
    dialog.prepend(copy)
    reference = copy
    pending = true
  }
  return {
    label,
    close,
    get active() { return dialog.open },
    resize() {
      if (!dialog.open) return
      release()
      dialog.setAttribute('aria-busy', 'true')
      accept.disabled = true
      opts.change(original)
      sample = 0
    },
    frame() {
      if (labelsPending) showAlternate()
      if (reference && pending) {
        pending = false
        sample = 0
        opts.change(alternate)
      }
      if (sample >= samples) return
      const state = opts.state()
      if (state === 'pending') return
      if (state === 'failed') {
        close()
        opts.failed()
        return
      }
      opts.draw(sample++)
      if (reference && sample === samples) {
        dialog.setAttribute('aria-busy', 'false')
        accept.disabled = false
      }
      if (!reference && sample === samples) {
        try {
          capture()
        } catch {
          close()
          opts.failed()
        }
      }
    },
  }
}
