import MiniWorker from './mini.worker?worker&inline'

/** Model the exterior only. Other stops retain their own interior photographs. */
export function miniature(picker: HTMLSelectElement, saver: HTMLInputElement) {
  const canvas = document.querySelector<HTMLCanvasElement>('#mini')!
  const view = canvas.parentElement!
  const life = new AbortController()
  const opts = { signal: life.signal }
  // Give the model a chance to paint before WebGL initialization blocks
  // the main thread. A failed or slow preview must never gate the visit.
  let ready!: () => void
  const firstFrame = new Promise<void>(resolve => {
    const deadline = setTimeout(resolve, 220)
    ready = () => {
      clearTimeout(deadline)
      resolve()
    }
  })
  // During a full visit, reserve bandwidth for the walk until the visitor
  // uses the miniature. Standalone models still refine automatically.
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory
  const constrained = matchMedia('(pointer: coarse)').matches ||
    (memory ?? Infinity) <= 4 || (navigator.hardwareConcurrency || Infinity) <= 4
  let interested = !constrained || new URLSearchParams(location.search).get('modell') === '1'
  const wantsDetail = () => interested && !saver.checked
  let worker: Worker | undefined
  let observer: ResizeObserver | undefined
  let pending = 0
  let drawing = false, queued = false
  let yaw = 0.88, tilt = 0.36, zoom = 1
  let pointer: number | undefined
  let x = 0, y = 0
  function stop() {
    ready()
    life.abort()
    cancelAnimationFrame(pending)
    observer?.disconnect()
    worker?.terminate()
    worker = undefined
    view.classList.remove('model')
  }
  // Keep at most one camera request in flight. A slow rasterizer can skip
  // superseded positions without losing any drag deltas or key presses.
  function sendView() {
    pending = 0
    if (drawing) {
      queued = true
      return
    }
    queued = false
    drawing = true
    worker?.postMessage({ yaw, tilt, zoom })
  }
  function redraw() {
    if (!interested) {
      interested = true
      update()
    }
    tilt = Math.max(0, Math.min(1.35, tilt))
    zoom = Math.max(0.8, Math.min(2.4, zoom))
    if (!pending) pending = requestAnimationFrame(sendView)
  }
  canvas.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) return
    canvas.setPointerCapture(e.pointerId)
    pointer = e.pointerId
    x = e.clientX
    y = e.clientY
  }, opts)
  canvas.addEventListener('pointermove', e => {
    if (pointer !== e.pointerId) return
    yaw -= (e.clientX-x) * 0.018
    tilt += (e.clientY-y) * 0.009
    x = e.clientX
    y = e.clientY
    redraw()
  }, opts)
  canvas.addEventListener('lostpointercapture', () => { pointer = undefined }, opts)
  canvas.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') yaw += 0.18
    else if (e.key === 'ArrowRight') yaw -= 0.18
    else if (e.key === 'ArrowUp') tilt += 0.12
    else if (e.key === 'ArrowDown') tilt -= 0.12
    else if (e.key === 'Home') { yaw = 0.88; tilt = 0.36; zoom = 1 }
    else return
    e.preventDefault()
    e.stopPropagation()
    redraw()
  }, opts)
  for (const button of view.querySelectorAll<HTMLButtonElement>('[data-magnify]')) {
    button.addEventListener('click', () => {
      zoom *= Number(button.dataset.magnify)
      redraw()
    }, opts)
  }
  function size() {
    const scale = Math.min(2, devicePixelRatio, 880 / view.clientWidth)
    return { width: Math.round(view.clientWidth*scale), height: Math.round(view.clientHeight*scale) }
  }
  function update() {
    if (life.signal.aborted) return
    const exterior = !picker.value || picker.value === '#ort/8'
    view.classList.toggle('model', exterior && !!canvas.dataset.level)
    if (worker) {
      worker.postMessage({ fine: exterior && wantsDetail() })
      return
    }
    if (!exterior) return ready()
    try {
      if (!canvas.transferControlToOffscreen || !window.DecompressionStream) return stop()
      worker = new MiniWorker({ name: 'miniature' })
      worker.onerror = e => { e.preventDefault(); stop() }
      worker.onmessage = ({ data }) => {
        if (data.failed) return stop()
        if (data.drawn) {
          drawing = false
          if (queued && !pending) sendView()
          return
        }
        canvas.dataset.level = String(data.level + 1)
        if (!data.level) requestAnimationFrame(() => setTimeout(ready))
        update()
      }
      const target = canvas.transferControlToOffscreen()
      const base = new URL('./pack/', location.href).href
      const page = window as Window & { sagradaPreview?: Promise<ArrayBuffer | null> }
      const preview = page.sagradaPreview
      delete page.sagradaPreview
      worker.postMessage({ canvas: target, base, ...size(), fine: wantsDetail(), preloaded: !!preview }, [target])
      // Transfer the compressed bytes only. Decoding stays off the main thread.
      preview?.then(bytes => {
        if (!bytes) return stop()
        worker?.postMessage({ preview: bytes }, [bytes])
      }).catch(stop)
      observer = new ResizeObserver(() => worker?.postMessage(size()))
      observer.observe(view)
    } catch { stop() }
  }
  picker.addEventListener('change', update, opts)
  saver.addEventListener('change', () => {
    if (!saver.checked) interested = true
    update()
  }, opts)
  update()
  return { stop, firstFrame }
}
