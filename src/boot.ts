import './quickWalk.css'
import type { QuickVisit } from './quickWalk'
import { compactModel, measuring, plan, quickStart, saveData } from './startMode'

type Landing = typeof import('./landing')
const curtain = document.querySelector('aside')!

async function start({ choices, lifetime, interrupt, onProgress }: Landing, walk?: QuickVisit) {
  const failed = () => walk?.failed()
  onProgress(walk?.progress)
  lifetime.signal.addEventListener('abort', failed, { once: true })
  try {
    await choices.firstFrame
    const [, { open }] = await Promise.all([import('./preload'), import('./entry')])
    if (!lifetime.signal.aborted) await open(walk)
  } catch (error) {
    console.warn(error)
    if (!lifetime.signal.aborted) interrupt('loadFailed')
  } finally {
    onProgress()
    lifetime.signal.removeEventListener('abort', failed)
  }
}

function compact(page: Landing) {
  const button = page.ui<HTMLButtonElement>('#load-visit')
  curtain.classList.add('compact')
  const link = page.ui('#quick-link')
  link.hidden = !compactModel
  button.hidden = false
  button.onclick = () => {
    link.hidden = button.hidden = true
    curtain.classList.remove('compact')
    const url = new URL(location.href)
    url.searchParams.delete('modell')
    url.searchParams.set('schnell', '0')
    try {
      history.replaceState(history.state, '', url)
    } catch {}
    void start(page)
  }
}

async function boot() {
  if (!quickStart) {
    const page = await import('./landing')
    return compactModel ? compact(page) : start(page)
  }
  // A slow first draw still offers the destination picker and 2D tour.
  let page: Landing | undefined
  async function menu() {
    return (page ??= await import('./landing'))
  }
  const saving = saveData()
  const timer = setTimeout(() => void menu().catch(console.warn), 1200)
  let walk: QuickVisit | false
  try {
    const { quickWalk } = await import('./quickWalk')
    walk = await quickWalk(() => page?.choices.saving() ?? saving)
  } catch (error) {
    console.warn(error)
    return compact(await menu())
  } finally {
    clearTimeout(timer)
  }
  if (!walk) return start(await menu())
  curtain.inert = true
  curtain.style.display = 'none'
  // Isolate the opt-in first-frame benchmark from background downloads.
  if (measuring) {
    document.querySelector<HTMLElement>('#quick-walk .detail')!.hidden = true
    void import('./walkReport').then(m => m.offerWalk())
    return
  }
  // Start the same renderer on every device. Give the first frame time
  // to reach the compositor, and don't build in a background tab.
  requestAnimationFrame(() => setTimeout(async () => {
    if (document.hidden) await new Promise(resolve =>
      document.addEventListener('visibilitychange', resolve, { once: true }))
    try {
      await start(await menu(), walk)
    } catch (error) {
      console.warn(error)
      walk.failed()
    }
  }, plan.delay))
}

// Browsers can fetch install icons as soon as they see a manifest.
function installable() {
  const manifest = document.createElement('link')
  manifest.rel = 'manifest'
  manifest.href = './app.webmanifest'
  document.head.append(manifest)
}
if (!quickStart) installable()
void boot().finally(() => {
  if (quickStart) requestAnimationFrame(installable)
}).catch((error) => {
  console.warn(error)
  // Keep the static 2D link usable even if a split module is unavailable.
  curtain.inert = false
  curtain.style.removeProperty('display')
})
