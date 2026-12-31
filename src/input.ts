import { clamp } from './math'

/** Touch, mouse, keyboard and gamepad, reduced to a walk vector and a view. */
export class Input {
  yaw = 0
  pitch = 0
  x = 0 // sideways
  y = 0 // forwards
  fast = false
  used = false
  looked = false // the visitor has turned the view since the last tap
  onTap: (x: number, y: number) => void = () => {}
  onMove: () => void = () => {}
  private keys = new Set<string>()
  private fingers = new Map<number, { x: number; y: number; ox: number; oy: number; walk: boolean; moved: number; at: number; t: number }>()
  private spinX = 0
  private spinY = 0
  private stickX = 0
  private stickY = 0

  constructor(canvas: HTMLCanvasElement, private stick: HTMLElement) {
    const knob = stick.firstElementChild as HTMLElement
    canvas.addEventListener('pointerdown', (e) => {
      if (e.button > 0) return
      canvas.focus({ preventScroll: true })
      try { canvas.setPointerCapture(e.pointerId) } catch { /* The pointer may already be gone. */ }
      const walking = [...this.fingers.values()].some((f) => f.walk)
      const walk = e.pointerType !== 'mouse' && e.clientX < innerWidth * 0.45 && e.clientY > innerHeight * 0.3 && !walking
      this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, ox: e.clientX, oy: e.clientY, walk, moved: 0, at: performance.now(), t: e.timeStamp })
      this.spinX = this.spinY = 0
      this.used = true
    })
    canvas.addEventListener('pointermove', (e) => {
      const f = this.fingers.get(e.pointerId)
      if (!f) return
      const dx = e.clientX - f.x, dy = e.clientY - f.y, s = Math.max(0.004, (e.timeStamp - f.t) / 1000)
      f.t = e.timeStamp
      f.x = e.clientX
      f.y = e.clientY
      f.moved = Math.max(f.moved, Math.hypot(f.x - f.ox, f.y - f.oy))
      if (f.moved < 7) return
      if (f.walk) {
        const r = 52, l = Math.hypot(f.x - f.ox, f.y - f.oy)
        // The stick follows a thumb that leaves its circle.
        if (l > r) { f.ox += (f.x - f.ox) * (1 - r / l); f.oy += (f.y - f.oy) * (1 - r / l) }
        this.stickX = (f.x - f.ox) / r
        this.stickY = -(f.y - f.oy) / r
        stick.hidden = false
        stick.style.left = f.ox + 'px'
        stick.style.top = f.oy + 'px'
        knob.style.transform = `translate(${f.x - f.ox}px,${f.y - f.oy}px)`
        this.onMove()
      } else {
        const k = (e.pointerType === 'mouse' ? 1.7 : 2.6) / Math.max(420, Math.min(innerWidth, innerHeight * 1.4))
        this.yaw += dx * k
        this.pitch = clamp(this.pitch + dy * k, -1.45, 1.45)
        this.spinX = (dx * k) / s
        this.spinY = (dy * k) / s
        this.looked = true
      }
      this.used = true
    })
    const end = (e: PointerEvent) => {
      const f = this.fingers.get(e.pointerId)
      if (!f) return
      this.fingers.delete(e.pointerId)
      if (f.walk) { this.stickX = this.stickY = 0; stick.hidden = true }
      if (e.type === 'pointerup' && f.moved < 7 && performance.now() - f.at < 400) this.onTap(e.clientX, e.clientY)
      if (e.pointerType === 'mouse' || f.walk || e.timeStamp - f.t > 60) this.spinX = this.spinY = 0
    }
    canvas.addEventListener('pointerup', end)
    canvas.addEventListener('pointercancel', end)
    canvas.addEventListener('contextmenu', (e) => e.preventDefault())
    addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      // Sliders and lists keep their own arrow keys.
      const t = e.target as HTMLElement
      if (e.code.startsWith('Arrow') && t.closest?.('.panel')) return
      if (!/^(Key[WASDQE]|Arrow|Shift)/.test(e.code)) return
      if (e.code.startsWith('Arrow')) e.preventDefault()
      this.keys.add(e.code)
      this.used = true
      if (!e.code.startsWith('Shift')) this.onMove()
    })
    addEventListener('keyup', (e) => { this.keys.delete(e.code); if (e.key === 'Meta') this.keys.clear() })
    addEventListener('blur', () => this.release())
    document.addEventListener('visibilitychange', () => this.release())
  }
  release() {
    this.keys.clear()
    this.fingers.clear()
    this.stickX = this.stickY = this.spinX = this.spinY = 0
    this.stick.hidden = true
  }
  get active() {
    return this.keys.size > 0 || this.fingers.size > 0 || Math.abs(this.spinX) + Math.abs(this.spinY) > 0.02 || this.x !== 0 || this.y !== 0
  }
  step(dt: number) {
    const k = (...c: string[]) => (c.some((x) => this.keys.has(x)) ? 1 : 0)
    let x = k('KeyD') - k('KeyA') + this.stickX, y = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown') + this.stickY
    const turn = k('ArrowRight', 'KeyE') - k('ArrowLeft', 'KeyQ')
    this.yaw -= turn * dt * 1.7
    this.fast = !!k('ShiftLeft', 'ShiftRight') || Math.hypot(this.stickX, this.stickY) > 0.96
    const pad = navigator.getGamepads?.().find((p) => p?.connected && p.mapping === 'standard')
    if (pad) {
      const dead = (v: number) => (Math.abs(v) < 0.16 ? 0 : v)
      x += dead(pad.axes[0])
      y -= dead(pad.axes[1])
      this.yaw -= dead(pad.axes[2]) * dt * 2.4
      this.pitch = clamp(this.pitch - dead(pad.axes[3]) * dt * 1.8, -1.45, 1.45)
      if (pad.buttons[0]?.pressed || pad.buttons[10]?.pressed) this.fast = true
      if (dead(pad.axes[0]) || dead(pad.axes[1])) this.onMove()
    }
    const l = Math.hypot(x, y)
    this.x = l > 1 ? x / l : x
    this.y = l > 1 ? y / l : y
    // A flick of the finger lets the view glide on for a moment.
    if (!this.fingers.size && (this.spinX || this.spinY)) {
      this.yaw += this.spinX * dt
      this.pitch = clamp(this.pitch + this.spinY * dt, -1.45, 1.45)
      const f = Math.exp(-dt * 7)
      this.spinX *= f
      this.spinY *= f
      if (Math.abs(this.spinX) + Math.abs(this.spinY) < 0.02) this.spinX = this.spinY = 0
    }
  }
}
