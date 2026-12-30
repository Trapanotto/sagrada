import { compactModel, quickStart } from './startMode'
import { choices, curtain, files, interrupt, lifetime, ui } from './landing'

async function start() {
  await choices.firstFrame
  const renderer = import('./entry')
  files.prime()
  const { open } = await renderer
  if (!lifetime.signal.aborted) await open()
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
      if (!(await quickWalk(choices.firstFrame, choices.saving))) return launch()
      choices.stop()
      curtain.hidden = true
    })
    .catch((error) => {
      console.warn(error)
      compact()
    })
} else launch()
