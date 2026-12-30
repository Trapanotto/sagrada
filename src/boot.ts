import type { QuickVisit } from './quickWalk'
import { compactModel, quickStart } from './startMode'
import { choices, curtain, files, interrupt, lifetime, ui } from './landing'

async function start(walk?: QuickVisit) {
  await choices.firstFrame
  const renderer = import('./entry')
  files.prime()
  const { open } = await renderer
  if (!lifetime.signal.aborted) await open(walk)
}

function launch() {
  start().catch((error) => {
    console.error(error)
    if (!lifetime.signal.aborted) interrupt('loadFailed')
  })
}

function compact() {
  const button = ui<HTMLButtonElement>('#load-visit')
  curtain.classList.add('compact')
  const link = ui('#quick-link')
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
    launch()
  }
}
if (compactModel) compact()
else if (quickStart) {
  import('./quickWalk')
    .then(async ({ quickWalk }) => {
      const walk = await quickWalk(choices.firstFrame, choices.saving)
      if (!walk) return launch()
      choices.stop()
      // Preserve the normal input gate until the detailed camera is ready.
      curtain.inert = true
      curtain.style.display = 'none'
      walk.prepare(() => {
        const failed = () => walk.failed()
        lifetime.signal.addEventListener('abort', failed, { once: true })
        void start(walk)
          .catch((error) => {
            console.warn(error)
            lifetime.abort()
          })
          .finally(() => lifetime.signal.removeEventListener('abort', failed))
      })
    })
    .catch((error) => {
      console.warn(error)
      compact()
    })
} else launch()
