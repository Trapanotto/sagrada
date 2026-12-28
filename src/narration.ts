import { getLang, uiText } from './i18n'

/** Only public tour notes reach the browser's speech service. */
export function narration(signal: AbortSignal, unavailable: () => void) {
  const button = document.querySelector<HTMLButtonElement>('#narrate')!
  const supported = typeof window.speechSynthesis?.speak === 'function' &&
    typeof window.SpeechSynthesisUtterance === 'function'
  let current: SpeechSynthesisUtterance | undefined
  let startTimer = 0
  let enabled = false
  let text = ''
  let language = getLang()

  function cancel() {
    if (!current) return
    // Some engines report cancellation synchronously, others after the next stop.
    current = undefined
    clearTimeout(startTimer)
    try { speechSynthesis.cancel() } catch { /* The speech service may have disconnected. */ }
  }
  function stop() {
    if (!enabled) return
    cancel()
    enabled = false
    button.ariaPressed = 'false'
  }
  function failed() {
    stop()
    unavailable()
  }
  function read() {
    cancel()
    try {
      const utterance = new SpeechSynthesisUtterance(text)
      utterance.lang = language
      const voices = speechSynthesis.getVoices().filter(v => v.lang.toLowerCase().split(/[-_]/)[0] === language)
      utterance.voice = voices.find(v => v.localService) ?? voices[0] ?? null
      utterance.onstart = () => {
        if (current === utterance) clearTimeout(startTimer)
      }
      utterance.onend = () => {
        if (current !== utterance) return
        clearTimeout(startTimer)
        current = undefined
      }
      utterance.onerror = () => {
        if (current === utterance) failed()
      }
      current = utterance
      // A browser may expose the API without an available speech engine.
      startTimer = window.setTimeout(failed, 10000)
      speechSynthesis.speak(utterance)
    } catch { failed() }
  }
  button.onclick = () => {
    if (enabled) return stop()
    if (!supported || !text || document.hidden) return
    enabled = true
    button.ariaPressed = 'true'
    read()
  }
  signal.addEventListener('abort', stop, { once: true })
  addEventListener('pagehide', stop, { signal })
  return {
    stop,
    get speaking() { return !!current },
    update(next = '') {
      if (!supported || (text === next && language === getLang())) return
      button.hidden = !next
      button.title = uiText().narrate + ' (U)'
      button.setAttribute('aria-label', uiText().narrate)
      if (!next) stop()
      text = next
      language = getLang()
      if (enabled) read()
    },
  }
}
