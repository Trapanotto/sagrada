import { startup } from './startup'
import { meter } from './meter'
import './gallery.css'
import './visit.css'
import { getLang, onLangChange, setLang, startText, type Lang } from './startText'

const ui = <E extends HTMLElement = HTMLElement>(s: string) => document.querySelector<E>(s)!
const bar = ui('#progress')
const status = ui('aside p')
const curtain = ui('aside')
const retry = ui<HTMLButtonElement>('#retry')
// The worker needs non-zero layout dimensions even if its transfer wins
// the race with ResizeObserver on a cold navigation.
curtain.classList.remove('pending')
const choices = startup()
const lifetime = new AbortController()
retry.onclick = () => location.reload()

const startLangButtons = document.querySelectorAll<HTMLButtonElement>('#start-lang button')
for (const b of startLangButtons) b.onclick = () => setLang(b.dataset.lang as Lang)
type LoadMessage = 'curtainLoading' | 'curtainLight' | 'restoring' | 'loadFailed'
let loadMessage: LoadMessage = 'curtainLoading'

function linkGallery(gallery: HTMLAnchorElement) {
  const target = location.hash.startsWith('#rundgang/') ? location.hash :
    gallery.id === 'gallery-link' ? choices.gallery() : ''
  gallery.href = './tour.html?lang=' + getLang() + target
  gallery.ariaLabel = startText().walks + ' · 2D · Offline'
}

function labelCurtain() {
  for (const b of startLangButtons) b.setAttribute('aria-pressed', String(b.dataset.lang === getLang()))
  const u = startText()
  choices.label()
  ui('aside small').textContent = u.curtainSub
  ui('#start-lang').setAttribute('aria-label', u.langLabel)
  bar.setAttribute('aria-label', u.progress)
  linkGallery(ui<HTMLAnchorElement>('#gallery-link'))
  const quick = ui<HTMLAnchorElement>('#quick-link')
  quick.href = '?schnell=1&lang=' + getLang()
  quick.textContent = { de:'Vorplatz', en:'Square', es:'Plaza', ca:'Plaça' }[getLang()]
  ui('#load-visit').textContent = u.miniEnter
  retry.textContent = u.retry
  status.textContent = u[loadMessage]
}
labelCurtain()
onLangChange(labelCurtain)
ui('#first-place').addEventListener('change', () => linkGallery(ui<HTMLAnchorElement>('#gallery-link')))

function interrupt(message: LoadMessage) {
  if (curtain.inert) {
    lifetime.abort()
    return
  }
  loadMessage = message
  labelCurtain()
  choices.stop()
  lifetime.abort()
  ui<HTMLDialogElement>('#capture')?.close()
  ui<HTMLDialogElement>('dialog')?.close()
  if (document.pointerLockElement) document.exitPointerLock()
  canvas.inert = true
  for (const el of document.querySelectorAll<HTMLElement>('main,#minimap')) el.inert = true
  curtain.hidden = false
  curtain.classList.remove('ready')
  bar.hidden = ui('#percent').hidden = true
  ui('#start-lang').hidden = false
  retry.hidden = false
  retry.focus()
}

// Several workers can report progress between two paints. Only the latest
// value is visible. Commit completion synchronously even in a background tab.
let percent = 0
let report: ((value: number) => void) | undefined
export function onProgress(listener?: (value: number) => void) {
  report = listener
  report?.(percent)
}
let progressFrame: number | undefined
function paintProgress() {
  progressFrame = undefined
  if (lifetime.signal.aborted) return
  report?.(percent)
  bar.setAttribute('aria-valuenow', String(percent))
  ui('#progress i').style.transform = `scaleX(${percent / 100})`
  ui('#percent').textContent = percent + ' %'
}
const loading = meter((value) => {
  percent = value
  if (value === 100) {
    if (progressFrame !== undefined) cancelAnimationFrame(progressFrame)
    paintProgress()
  } else progressFrame ??= requestAnimationFrame(paintProgress)
})
const canvas = ui<HTMLCanvasElement>('canvas')
function lighting() {
  loadMessage = 'curtainLight'
  status.textContent = startText()[loadMessage]
}

canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault()
  interrupt('restoring')
})
canvas.addEventListener('webglcontextrestored', () => { if (!curtain.inert) location.reload() })

export { canvas, choices, curtain, interrupt, lifetime, lighting, linkGallery, loading, ui }
