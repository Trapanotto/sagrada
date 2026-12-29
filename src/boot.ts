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

// Optional lightweight link. Leave normal visit links and deep links automatic.
if (new URLSearchParams(location.search).get('modell') === '1') {
  const button = ui<HTMLButtonElement>('#load-visit')
  curtain.classList.add('compact')
  button.hidden = false
  button.onclick = () => {
    button.hidden = true
    curtain.classList.remove('compact')
    const url = new URL(location.href)
    url.searchParams.delete('modell')
    try { history.replaceState(history.state, '', url) } catch {}
    launch()
  }
} else launch()
