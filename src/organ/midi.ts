import type { Key } from './instrument/action.ts'
import type { Manual } from './instrument/spec.ts'

export type MidiAction =
  | { kind: 'noteOn'; owner: string; key: Key }
  | { kind: 'noteOff'; owner: string }
  | { kind: 'swell'; value: number }
  | { kind: 'tremulant'; on: boolean }
  | { kind: 'sustain'; channel: number; on: boolean }
  | { kind: 'allNotesOff'; prefix: string }
  | { kind: 'preset'; index: number }

export function manualForChannel(channel: number, activeManual: Manual): Manual {
  return channel === 1 ? 'Swell' : channel === 2 ? 'Pedal' : activeManual
}

/** Pure decoder for standard MIDI channel messages (Note On/Off, CC, Program Change). */
export function parseMidiMessage(data: ArrayLike<number>, activeManual: Manual): MidiAction | null {
  if (!data || data.length < 2) return null
  const status = data[0]
  if (status >= 0xf0) return null
  const cmd = status & 0xf0
  const ch = status & 0x0f
  const d1 = data[1]
  const d2 = data.length > 2 ? data[2] : 0
  if (cmd === 0x90 || cmd === 0x80) {
    const manual = manualForChannel(ch, activeManual)
    const maxNote = manual === 'Pedal' ? 67 : 96
    if (d1 < 36 || d1 > maxNote) return null
    const owner = 'midi:' + ch + ':' + d1
    if (cmd === 0x90 && d2 > 0) return { kind: 'noteOn', owner, key: { manual, midi: d1 } }
    return { kind: 'noteOff', owner }
  }
  if (cmd === 0xb0) {
    if (d1 === 11 || d1 === 7) return { kind: 'swell', value: Math.max(0, Math.min(1, d2 / 127)) }
    if (d1 === 1) return { kind: 'tremulant', on: d2 >= 64 }
    if (d1 === 64) return { kind: 'sustain', channel: ch, on: d2 >= 64 }
    if (d1 === 120 || d1 === 123) return { kind: 'allNotesOff', prefix: 'midi:' + ch + ':' }
    return null
  }
  if (cmd === 0xc0) {
    if (d1 >= 0 && d1 < 6) return { kind: 'preset', index: d1 }
    return null
  }
  return null
}

interface MidiHandlers {
  getManual: () => Manual
  onAction: (action: MidiAction) => void
  title?: (state: 'idle' | 'ready' | 'unavailable', names: string[]) => string
}

type MidiAccess = {
  inputs: { values(): IterableIterator<{ name?: string | null; onmidimessage: ((e: { data: Uint8Array | null }) => void) | null }> }
  onstatechange: (() => void) | null
}

/** Optional WebMIDI input wiring for playing the pipe organ from a hardware controller. */
export function setupMidi(button: HTMLButtonElement, handlers: MidiHandlers) {
  const nav = typeof navigator !== 'undefined' ? navigator : undefined
  const request = nav && 'requestMIDIAccess' in nav ? (nav as unknown as { requestMIDIAccess(o: { sysex: boolean }): Promise<MidiAccess> }).requestMIDIAccess.bind(nav) : undefined
  if (!request) {
    button.hidden = true
    return { autoConnect: () => {}, refresh: () => {} }
  }
  let access: MidiAccess | undefined
  let connecting: Promise<void> | undefined

  let lastState: 'idle' | 'ready' | 'unavailable' = 'idle'
  let lastNames: string[] = []
  const label = () => {
    if (handlers.title) return handlers.title(lastState, lastNames)
    if (lastState === 'ready') return lastNames.length ? 'MIDI: ' + lastNames.join(', ') : 'MIDI bereit'
    if (lastState === 'unavailable') return 'MIDI nicht verfügbar'
    return 'MIDI-Tastatur verbinden'
  }

  function bindInputs() {
    if (!access) return
    const names: string[] = []
    for (const input of access.inputs.values()) {
      if (input.name) names.push(input.name)
      input.onmidimessage = (e) => {
        if (!e.data) return
        const action = parseMidiMessage(e.data, handlers.getManual())
        if (action) handlers.onAction(action)
      }
    }
    lastState = 'ready'
    lastNames = names
    button.setAttribute('aria-pressed', 'true')
    button.title = label()
  }

  function connect() {
    if (access) {
      bindInputs()
      return Promise.resolve()
    }
    return (connecting ??= request!({ sysex: false })
      .then((res) => {
        access = res
        access.onstatechange = bindInputs
        bindInputs()
      })
      .catch(() => {
        connecting = undefined
        lastState = 'unavailable'
        button.setAttribute('aria-pressed', 'false')
        button.title = label()
      }))
  }

  button.setAttribute('aria-pressed', 'false')
  button.title = label()
  button.onclick = () => {
    void connect()
  }

  function autoConnect() {
    if (access || !nav?.permissions?.query) return
    void nav.permissions
      .query({ name: 'midi' as PermissionName })
      .then((status) => {
        if (status.state === 'granted') void connect()
      })
      .catch(() => {})
  }

  return { autoConnect, refresh: () => (button.title = label()) }
}
