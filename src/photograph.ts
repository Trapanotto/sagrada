import { light } from './quality'

interface PhotoOptions {
  controls: HTMLElement
  shutter: HTMLButtonElement
  hint: HTMLElement
  gridButton?: HTMLButtonElement
  placeName: () => string
  clockTime: () => string
  clearKeys: () => void
  isBusy: () => boolean
  capture: (width: number, samples: number) => Promise<Blob | null>
  restore: () => void
  onDone: () => void
  toast: (key: 'capturing' | 'saved' | 'failed') => string
}

/** High-resolution photograph capture, 35mm focal-length readout and rule-of-thirds overlay. */
export function createPhotographer(opts: PhotoOptions) {
  let posing = false
  let lensTimer = 0
  let gridOn = false

  const grid = document.createElement('div')
  grid.id = 'thirds'
  grid.hidden = true
  grid.setAttribute('aria-hidden', 'true')
  opts.controls.append(grid)

  function showLens(fov: number, mainHidden: boolean) {
    if (posing || mainHidden) return
    const mm = Math.round(12 / Math.tan((fov * Math.PI) / 360))
    const text = mm + ' mm'
    opts.hint.textContent = text
    opts.hint.hidden = false
    clearTimeout(lensTimer)
    lensTimer = window.setTimeout(() => {
      if (opts.hint.textContent === text) opts.hint.hidden = true
    }, 1400)
  }

  function toggleGrid() {
    gridOn = !gridOn
    grid.hidden = !gridOn || posing
    opts.gridButton?.setAttribute('aria-pressed', String(gridOn))
  }

  async function photograph() {
    if (posing || opts.isBusy()) return
    posing = true
    grid.hidden = true
    clearTimeout(lensTimer)
    opts.clearKeys()
    opts.shutter.disabled = true
    opts.hint.textContent = opts.toast('capturing')
    opts.hint.hidden = false
    let note = opts.toast('saved')
    try {
      // Let the notice appear before the graphics card is busy.
      await new Promise((next) => setTimeout(next, 60))
      const blob = await opts.capture(light ? 2560 : 3840, light ? 24 : 64)
      if (!blob) throw Error('Kein Bild')
      const link = document.createElement('a')
      const place = opts
        .placeName()
        .toLowerCase()
        .replace(/[^a-zäöüßàèéíòóúç0-9]+/g, '-')
        .replace(/^-|-$/g, '')
      link.download = `sagrada-${place}-${opts.clockTime().replace(':', '-')}.jpg`
      link.href = URL.createObjectURL(blob)
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 30000)
    } catch (error) {
      console.warn(error)
      note = opts.toast('failed')
    }
    opts.restore()
    opts.shutter.disabled = false
    posing = false
    grid.hidden = !gridOn
    opts.onDone()
    opts.hint.textContent = note
    setTimeout(() => {
      if (opts.hint.textContent === note) opts.hint.hidden = true
    }, 2600)
  }

  return {
    get posing() {
      return posing
    },
    get grid() {
      return gridOn
    },
    showLens,
    toggleGrid,
    photograph,
  }
}
