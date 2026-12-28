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
  presentStill(): void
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
  const lens = dialog.querySelector<HTMLButtonElement>('#compare-lens')!
  const size = dialog.querySelector<HTMLButtonElement>('#lens-size')!
  const area = dialog.querySelector<HTMLElement>('#lens-area')!
  const hour = dialog.querySelector<HTMLInputElement>('#compare-hour')!
  const left = dialog.querySelector<HTMLElement>('#reference-time')!
  const right = dialog.querySelector<HTMLElement>('#alternate-time')!
  const accept = dialog.querySelector<HTMLButtonElement>('#compare-apply')!
  const save = dialog.querySelector<HTMLButtonElement>('#compare-save')!
  const status = dialog.querySelector<HTMLElement>('#compare-status')!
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
  let encoding = false
  let feedback = 0

  // Coordinates are fractions of the viewport. Radius is relative to its short side.
  let cx = .5, cy = .5, radius = 22
  function position(x: number, y: number) {
    cx = Math.max(0, Math.min(1, x))
    cy = Math.max(0, Math.min(1, y))
    dialog.style.setProperty('--lens-x', cx * 100 + '%')
    dialog.style.setProperty('--lens-y', cy * 100 + '%')
  }
  function resizeLens(value: number) {
    radius = Math.max(10, Math.min(40, value))
    dialog.style.setProperty('--radius', radius + 'dvmin')
    size.textContent = radius + '%'
    size.setAttribute('aria-label', uiText().lensSize + ' · ' + size.textContent)
  }
  function circle(on: boolean) {
    split.hidden = on
    area.hidden = size.hidden = !on
    lens.ariaPressed = String(on)
    dialog.classList.toggle('circular', on)
  }
  lens.onclick = () => {
    circle(area.hidden)
    if (area.hidden) split.focus()
    else area.focus()
  }
  size.onclick = () => resizeLens(radius >= 40 ? 10 : radius + 6)
  function move(e: PointerEvent) {
    const rect = area.getBoundingClientRect()
    position((e.clientX - rect.left) / rect.width, (e.clientY - rect.top) / rect.height)
  }
  area.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0) return
    area.focus()
    area.setPointerCapture(e.pointerId)
    move(e)
  }
  area.onpointermove = e => {
    if (area.hasPointerCapture(e.pointerId)) move(e)
  }
  area.onwheel = e => {
    if (e.ctrlKey || !e.deltaY) return
    e.preventDefault()
    resizeLens(radius - Math.sign(e.deltaY) * 2)
  }
  area.onkeydown = e => {
    if (e.ctrlKey || e.altKey || e.metaKey) return
    const step = e.shiftKey ? .1 : .02
    switch (e.key) {
      case 'ArrowLeft': position(cx - step, cy); break
      case 'ArrowRight': position(cx + step, cy); break
      case 'ArrowUp': position(cx, cy - step); break
      case 'ArrowDown': position(cx, cy + step); break
      case '+': case '=': resizeLens(radius + 2); break
      case '-': resizeLens(radius - 2); break
      case 'Home': position(.5, .5); break
      default: return
    }
    e.preventDefault()
  }

  function label() {
    const u = uiText()
    button.querySelector('span')!.textContent = u.compareLight
    dialog.setAttribute('aria-label', u.compareLight)
    lens.title = u.lensMode
    lens.setAttribute('aria-label', u.lensMode)
    area.setAttribute('aria-label', u.lensHelp)
    size.title = u.lensSize
    resizeLens(radius)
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
    save.title = u.saveComparison
    save.setAttribute('aria-label', u.saveComparison)
    accept.textContent = u.applyLight
    cancel.setAttribute('aria-label', u.close)
    cancel.title = u.close
  }
  label()

  function release() {
    clearTimeout(feedback)
    status.textContent = ''
    save.disabled = true
    encoding = false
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
    circle(false)
    position(.5, .5)
    resizeLens(22)
    split.value = '50'
    divide()
    update()
    showAlternate()
    sample = 0
    dialog.showModal()
    split.focus()
  }

  save.onclick = async () => {
    if (accept.disabled || !reference || encoding) return
    const source = reference
    const { width, height } = source
    const percent = split.valueAsNumber
    const boundary = Math.round(width * percent / 100)
    const circular = !area.hidden
    const layout = circular ? 'circle-' + [cx * 100, cy * 100, radius].map(Math.round).join('-') : percent
    const filename = ['sagrada', clock(original.hour), clock(alternate.hour), layout].join('-').replaceAll(':', '-') + '.jpg'
    const image = document.createElement('canvas')
    encoding = save.disabled = true
    clearTimeout(feedback)
    status.textContent = uiText().photoCapturing
    try {
      image.width = width
      image.height = height
      const ctx = image.getContext('2d', { alpha: false })
      if (!ctx) throw Error('Comparison canvas unavailable')
      if (circular || boundary < width) {
        opts.presentStill()
        ctx.drawImage(opts.canvas, 0, 0, width, height)
      }
      if (circular) {
        // The capped canvas can have slightly different X/Y scale after rounding.
        const bounds = source.getBoundingClientRect()
        const r = area.firstElementChild!.getBoundingClientRect().width / 2
        ctx.beginPath()
        ctx.ellipse(cx * width, cy * height, r * width / bounds.width, r * height / bounds.height, 0, 0, Math.PI * 2)
        ctx.clip()
        ctx.drawImage(source, 0, 0)
      } else if (boundary > 0) ctx.drawImage(source, 0, 0, boundary, height, 0, 0, boundary, height)
      const blob = await new Promise<Blob | null>(resolve => image.toBlob(resolve, 'image/jpeg', .95))
      if (reference !== source) return
      if (!blob) throw Error('JPEG unavailable')
      const link = document.createElement('a')
      link.download = filename
      link.href = URL.createObjectURL(blob)
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 30000)
      status.textContent = uiText().photoSaved
    } catch {
      if (reference === source) status.textContent = uiText().photoFailed
    } finally {
      image.width = image.height = 0
      if (reference === source) {
        encoding = false
        save.disabled = accept.disabled
        feedback = window.setTimeout(() => (status.textContent = ''), 2600)
      }
    }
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
      if (labelsPending) {
        save.disabled = true
        showAlternate()
      }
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
        save.disabled = encoding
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
