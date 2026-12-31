import { uiText } from './i18n'
import type { PhotoRequest } from './photoFrame'
import { light, tier } from './quality'

interface PhotoOptions {
  format: HTMLSelectElement
  dialog: HTMLDialogElement
  shutter: HTMLButtonElement
  showHint: (text: string, duration: number) => void
  gridButton?: HTMLButtonElement
  placeName: () => string
  clockTime: () => string
  onStart: () => void
  isBusy: () => boolean
  capture: (request: PhotoRequest, samples: number, signal: AbortSignal, advance: (completed: number) => void) => Promise<Blob | null>
  restore: () => void
  onDone: () => void
  toast: (key: 'saved' | 'failed') => string
}

/** High-resolution photograph capture, 35mm focal-length readout and rule-of-thirds overlay. */
export function createPhotographer(opts: PhotoOptions) {
  let active: AbortController | undefined
  const progress = opts.dialog.querySelector('progress')!
  const cancel = opts.dialog.querySelector('button')!
  cancel.onclick = opts.dialog.oncancel = (event: Event) => {
    event.preventDefault()
    active?.abort()
    cancel.disabled = true
  }
  // Graphics recovery can close the dialog while a capture is pending.
  opts.dialog.onclose = () => {
    if (!opts.dialog.open) active?.abort()
  }
  let gridOn = false

  const frame = document.querySelector<HTMLElement>('#photo-frame')!
  const grid = frame.querySelector<HTMLElement>('#thirds')!
  const format = opts.format
  const sightPhoto = document.querySelector<HTMLButtonElement>('#sight-photo')!
  const sightFormat = document.querySelector<HTMLButtonElement>('#sight-format')!
  const sightGrid = document.querySelector<HTMLButtonElement>('#sight-grid')!
  function preview() {
    grid.hidden = !gridOn || !!active
    frame.hidden = !!active || (!gridOn && !format.value)
    frame.classList.toggle('cropped', !!format.value)
    const [x, y] = format.value.split(':').map(Number)
    frame.style.width = format.value ? 'min(100vw, ' + (100 * x / y) + 'dvh)' : ''
    frame.style.aspectRatio = format.value ? x + ' / ' + y : ''
    const title = uiText().photoTitle + (format.value ? ' · ' + format.value : '')
    for (const shutter of [opts.shutter, sightPhoto]) {
      shutter.title = title
      shutter.setAttribute('aria-label', title)
    }
    // Keep the binocular shutter focusable so the modal can restore focus.
    // The capture dialog makes the underlying controls inert.
    opts.shutter.disabled = !!active
    sightFormat.querySelector('span')!.textContent = format.value
    sightFormat.title = uiText().photoFormat + ' (X) · ' + format.selectedOptions[0].text
    sightFormat.setAttribute('aria-label', sightFormat.title)
    sightGrid.title = uiText().gridToggle
    sightGrid.setAttribute('aria-label', sightGrid.title)
    sightGrid.ariaPressed = String(gridOn)
  }
  format.onchange = changeFormat
  function changeFormat() {
    preview()
    opts.showHint(uiText().photoFormat + ' · ' + format.selectedOptions[0].text, 1500)
  }
  function cycleFormat() {
    format.selectedIndex = (format.selectedIndex + 1) % format.length
    changeFormat()
  }

  function showLens(fov: number, mainHidden: boolean) {
    if (active || mainHidden) return
    const mm = Math.round(12 / Math.tan((fov * Math.PI) / 360))
    opts.showHint(mm + ' mm', 1400)
  }

  function toggleGrid() {
    gridOn = !gridOn
    preview()
    opts.gridButton?.setAttribute('aria-pressed', String(gridOn))
  }

  async function photograph() {
    if (active || opts.isBusy()) return
    active = new AbortController()
    const { signal } = active
    const selected = format.value
    const request = { width: innerWidth, height: innerHeight, format: selected, limit: light ? 2560 : 3840 }
    preview()
    opts.onStart()
    cancel.disabled = false
    progress.max = light ? 24 : tier === 'ultra' ? 128 : 64
    progress.value = 0
    let note = opts.toast('saved')
    try {
      opts.dialog.showModal()
      // Let the notice appear before the graphics card is busy.
      await new Promise((next) => setTimeout(next, 60))
      if (signal.aborted || !opts.dialog.open) return
      const blob = await opts.capture(request, progress.max, signal, (completed) => {
        progress.value = completed
      })
      if (signal.aborted || !opts.dialog.open) return
      if (!blob) throw Error('Kein Bild')
      const link = document.createElement('a')
      const place = opts
        .placeName()
        .toLowerCase()
        .replace(/[^a-zäöüßàèéíòóúç0-9]+/g, '-')
        .replace(/^-|-$/g, '')
      const suffix = selected ? '-' + selected.replace(':', 'x') : ''
      link.download = `sagrada-${place}-${opts.clockTime().replace(':', '-')}${suffix}.jpg`
      link.href = URL.createObjectURL(blob)
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 30000)
    } catch (error) {
      if (signal.aborted || !opts.dialog.open) return
      console.warn(error)
      note = opts.toast('failed')
    } finally {
      try {
        opts.restore()
      } catch (error) {
        console.warn(error)
        note = opts.toast('failed')
      }
      active = undefined
      preview()
      opts.dialog.close()
      opts.onDone()
    }
    opts.showHint(note, 2600)
  }

  return {
    get posing() {
      return !!active
    },
    get format() {
      return format.value
    },
    restoreFrame(value: string, grid: boolean) {
      if (format.value === value && gridOn === grid) return
      format.value = value
      if (format.selectedIndex < 0) format.value = ''
      if (gridOn !== grid) toggleGrid()
      else preview()
    },
    get grid() {
      return gridOn
    },
    showLens,
    toggleGrid,
    cycleFormat,
    preview,
    photograph,
  }
}
