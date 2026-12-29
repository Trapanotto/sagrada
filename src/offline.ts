import { getLang, languages, uiText } from './i18n'

type Mode = 'basic' | 'full'
type Report = { busy?: boolean; mode: Mode | null; bytes: Record<Mode, number> }
type InstallEvent = Event & { prompt: () => Promise<void> }
const t = (de: string, en: string, es: string, ca: string) => [de, en, es, ca][languages.indexOf(getLang())]

export function offlinePanel() {
  const panel = document.querySelector('dialog')!
  const button = (id: string) => panel.querySelector<HTMLButtonElement>('#' + id)!
  const basic = button('basic'),
    full = button('full'),
    remove = button('remove'),
    install = button('install')
  const status = panel.querySelector<HTMLElement>('#status')!
  const bar = panel.querySelector('progress')!
  let prompt: InstallEvent | undefined
  let working = false
  let report: Report | undefined
  let unavailable = false
  const size = (mode: Mode) => (report ? ' · ' + (report.bytes[mode] / 1e6).toFixed(1) + ' MB' : '')
  const failed = () =>
    t(
      'Speichern fehlgeschlagen. Prüfe Verbindung und Speicherplatz.',
      'Could not save. Check your connection and storage.',
      'No se pudo guardar. Comprueba la conexión y el espacio.',
      'No s’ha pogut desar. Comprova la connexió i l’espai.',
    )
  function label() {
    button('close').ariaLabel = uiText().close
    panel.querySelector('#explain')!.textContent = t(
      'Wähle, was dieser Browser für Besuche ohne Internet speichert.',
      'Choose what this browser saves for offline visits.',
      'Elige qué guardar en este navegador para visitas sin conexión.',
      'Tria què vols desar en aquest navegador per a visites sense connexió.',
    )
    basic.textContent = t('Nur 2D', '2D only', 'Solo 2D', 'Només 2D') + size('basic')
    full.textContent = '2D + 3D' + size('full')
    remove.textContent = t(
      'Offline-Dateien löschen',
      'Remove offline files',
      'Borrar archivos sin conexión',
      'Suprimeix els fitxers fora de línia',
    )
    install.textContent = t('App installieren', 'Install app', 'Instalar aplicación', 'Instal·la l’aplicació')
    panel.querySelector('#instructions')!.textContent = t(
      'Zur Installation im Browsermenü „App installieren“ oder „Zum Home-Bildschirm“ wählen.',
      'To install, choose Install app or Add to Home Screen in the browser menu.',
      'En el menú del navegador, elige Instalar aplicación o Añadir a pantalla de inicio.',
      'Al menú del navegador, tria Instal·la l’aplicació o Afegeix a la pantalla d’inici.',
    )
    basic.disabled = working || !report || report.mode === 'basic'
    full.disabled = working || !report || report.mode === 'full'
    remove.disabled = working
    remove.hidden = !report?.mode
    const loading = t('Wird gespeichert …', 'Saving …', 'Guardando …', 'Desant …')
    bar.ariaLabel = loading
    status.textContent = unavailable
      ? t(
          'Offline-Speicher nicht verfügbar.',
          'Offline storage unavailable.',
          'Almacenamiento sin conexión no disponible.',
          'Emmagatzematge fora de línia no disponible.',
        )
      : working
        ? loading
        : report?.mode
          ? t(
              'Offline verfügbar',
              'Available offline',
              'Disponible sin conexión',
              'Disponible fora de línia',
            ) +
            ' · ' +
            (report.mode === 'basic' ? '2D' : '2D + 3D')
          : ''
  }
  let worker: ServiceWorker
  type Request = Mode | 'status' | null
  // The watchdog measures time without progress, not total download time.
  async function exchange(mode: Request) {
    const channel = new MessageChannel()
    let timer = 0
    try {
      return await new Promise<Report>((resolve, reject) => {
        function watch() {
          clearTimeout(timer)
          timer = window.setTimeout(() => reject(new Error('timeout')), mode === 'status' ? 15000 : 300000)
        }
        watch()
        channel.port1.onmessage = ({ data }) => {
          if (data.total) {
            bar.max = data.total
            bar.value = data.done
            watch()
          } else if (data.error) reject(new Error('offline'))
          else resolve(data)
        }
        channel.port1.onmessageerror = () => reject(new Error('channel'))
        worker.postMessage(mode, [channel.port2])
      })
    } finally {
      clearTimeout(timer)
      channel.port1.close()
    }
  }
  async function request(mode: Request) {
    if (working || !worker) return
    working = true
    label()
    bar.hidden = mode === 'status' || mode === null
    bar.removeAttribute('value')
    let failure = false
    try {
      try {
        report = await exchange(mode)
      } catch (error) {
        if (mode === 'status' || (error instanceof Error && error.message === 'offline')) throw error
        // Losing the reply does not cancel the worker's download.
        report = await exchange('status')
      }
      while (report.busy) {
        await new Promise(resolve => setTimeout(resolve, 3000))
        report = await exchange('status')
      }
      failure = mode !== 'status' && mode !== report.mode
    } catch {
      failure = true
    } finally {
      working = false
      bar.hidden = true
      label()
      if (failure) status.textContent = failed()
    }
  }
  document.querySelector<HTMLButtonElement>('#offline')!.onclick = () => {
    panel.showModal()
    void request('status')
  }
  basic.onclick = () => request('basic')
  full.onclick = () => request('full')
  remove.onclick = () => request(null)
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    prompt = e as InstallEvent
    install.hidden = false
  })
  install.onclick = async () => {
    install.hidden = true
    await prompt?.prompt()
    prompt = undefined
  }
  async function register() {
    if (!import.meta.env.PROD || !navigator.serviceWorker) throw Error()
    const sw = navigator.serviceWorker
    const prior = await sw.getRegistration()
    if (!prior?.active || prior.scope !== new URL('./', location.href).href) await sw.register('./sw.js')
    worker = (await sw.ready).active!
    await request('status')
  }
  register().catch(() => {
    unavailable = true
    label()
  })
  return { label }
}
