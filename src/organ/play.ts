import { Raycaster, Vector2, Vector3, type PerspectiveCamera } from 'three'
import './organ.css'
import { Audio } from './sound/audio.ts'
import type { Run } from './sound/player.ts'
import { chapterAt, works } from './instrument/concert.ts'
import { registration, type Key, type Registration } from './instrument/action.ts'
import type { Manual } from './instrument/spec.ts'
import type { ConsoleAction } from './console'
import { desk, knobs, leverId, levers, sections } from './layout'
import { setupMidi } from './midi'
import { enclosure } from '../footfall'
import { touch } from '../quality'
import { getLang, onLangChange, type Lang } from '../i18n'

const organText: Record<Lang, {
  label: string; register: string; quit: string; quitTitle: string; manual: string; registration: string;
  ownMix: string; autoMix: string; piece: string; chapter: string; place: string; volume: string;
  swell: string; swellTitle: string; tremulant: string; memory: string; keep: string; keepTitle: string;
  play: string; pause: string; lower: string; higher: string; empty: string; recall: string;
  noAudio: string; midiIdle: string; midiReady: string; midiOff: string;
  manuals: Record<Manual, string>; presets: string[];
}> = {
  de: {
    label: 'Orgel spielen', register: 'Register', quit: 'Aufstehen', quitTitle: 'Aufstehen (Esc)',
    manual: 'Klaviatur', registration: 'Registrierung', ownMix: 'Eigene Mischung', autoMix: 'Register zum Stück',
    piece: 'Stück', chapter: 'Abschnitt', place: 'Stelle im Stück', volume: 'Lautstärke',
    swell: 'Schwellwerk', swellTitle: 'Schweller', tremulant: 'Tremulant', memory: 'Eigene Speicher',
    keep: 'Merken', keepTitle: 'Danach einen Platz wählen', play: 'Vorspielen', pause: 'Anhalten',
    lower: 'Eine Oktave tiefer (←)', higher: 'Eine Oktave höher (→)', empty: 'Leer', recall: 'Speicher ',
    noAudio: 'Ton nicht verfügbar', midiIdle: 'MIDI-Tastatur verbinden', midiReady: 'MIDI bereit', midiOff: 'MIDI nicht verfügbar',
    manuals: { Great: 'Hauptwerk', Swell: 'Schwellwerk', Pedal: 'Pedal', Choir: 'Positiv', Solo: 'Solo' },
    presets: ['Grundstimmen', 'Flöten', 'Schwebung', 'Prinzipalchor', 'Trompete solo', 'Volles Werk'],
  },
  en: {
    label: 'Play the organ', register: 'Stops', quit: 'Stand up', quitTitle: 'Stand up (Esc)',
    manual: 'Manual', registration: 'Registration', ownMix: 'Custom stops', autoMix: 'Score registration',
    piece: 'Piece', chapter: 'Section', place: 'Position', volume: 'Volume',
    swell: 'Swell box', swellTitle: 'Swell pedal', tremulant: 'Tremulant', memory: 'Presets',
    keep: 'Store', keepTitle: 'Select a slot next', play: 'Play piece', pause: 'Pause',
    lower: 'One octave lower (←)', higher: 'One octave higher (→)', empty: 'Empty', recall: 'Slot ',
    noAudio: 'Audio unavailable', midiIdle: 'Connect MIDI keyboard', midiReady: 'MIDI ready', midiOff: 'MIDI unavailable',
    manuals: { Great: 'Great', Swell: 'Swell', Pedal: 'Pedal', Choir: 'Choir', Solo: 'Solo' },
    presets: ['Foundations', 'Flutes', 'Celeste', 'Principal Chorus', 'Solo Trumpet', 'Full Organ'],
  },
  es: {
    label: 'Tocar el órgano', register: 'Registros', quit: 'Levantarse', quitTitle: 'Levantarse (Esc)',
    manual: 'Teclado', registration: 'Registración', ownMix: 'Mezcla propia', autoMix: 'Registros de la obra',
    piece: 'Obra', chapter: 'Sección', place: 'Posición', volume: 'Volumen',
    swell: 'Expresivo', swellTitle: 'Pedal expresivo', tremulant: 'Trémolo', memory: 'Memorias',
    keep: 'Guardar', keepTitle: 'Elige luego una ranura', play: 'Reproducir', pause: 'Pausar',
    lower: 'Una octava más grave (←)', higher: 'Una octava más aguda (→)', empty: 'Vacío', recall: 'Memoria ',
    noAudio: 'Audio no disponible', midiIdle: 'Conectar teclado MIDI', midiReady: 'MIDI listo', midiOff: 'MIDI no disponible',
    manuals: { Great: 'Órgano mayor', Swell: 'Expresivo', Pedal: 'Pedal', Choir: 'Positivo', Solo: 'Solo' },
    presets: ['Fundamentales', 'Flautas', 'Celeste', 'Coro de principales', 'Trompeta solista', 'Pleno'],
  },
  ca: {
    label: 'Tocar l’orgue', register: 'Registres', quit: 'Aixecar-se', quitTitle: 'Aixecar-se (Esc)',
    manual: 'Teclat', registration: 'Registració', ownMix: 'Barreja pròpia', autoMix: 'Registres de l’obra',
    piece: 'Obra', chapter: 'Secció', place: 'Posició', volume: 'Volum',
    swell: 'Expressiu', swellTitle: 'Pedal expressiu', tremulant: 'Trèmolo', memory: 'Memòries',
    keep: 'Desar', keepTitle: 'Tria després un espai', play: 'Reproduir', pause: 'Pausar',
    lower: 'Una octava més greu (←)', higher: 'Una octava més aguda (→)', empty: 'Buit', recall: 'Memòria ',
    noAudio: 'Àudio no disponible', midiIdle: 'Connectar teclat MIDI', midiReady: 'MIDI a punt', midiOff: 'MIDI no disponible',
    manuals: { Great: 'Orgue major', Swell: 'Expressiu', Pedal: 'Pedal', Choir: 'Positiu', Solo: 'Solo' },
    presets: ['Fonamentals', 'Flautes', 'Celeste', 'Cor de principals', 'Trompeta solista', 'Ple'],
  },
}
const ot = () => organText[getLang()]

type Hall = [name: string, stops: number[], links: string[]]
const presets: Hall[] = [
  ['Grundstimmen', [11, 18, 72, 75, 77, 98, 102], ['Swell-Great', 'Great-Pedal']],
  ['Flöten', [11, 18, 77, 82, 102, 106], []],
  ['Schwebung', [11, 75, 100, 101], ['Swell-Pedal']],
  ['Prinzipalchor', [9, 11, 16, 20, 72, 80, 83, 85, 88, 98, 104, 108], ['Swell-Great', 'Great-Pedal']],
  ['Trompete solo', [11, 16, 94, 72, 80, 98, 102, 104], []],
  ['Volles Werk', [9, 11, 16, 18, 20, 26, 68, 72, 75, 80, 83, 85, 88, 94, 97, 98, 102, 104, 108, 110, 113], ['Swell-Great', 'Great-Pedal', 'Swell-Pedal']],
]
const manualNames: [Manual, string, string][] = [
  ['Great', 'I', 'Hauptwerk'],
  ['Swell', 'II', 'Schwellwerk'],
  ['Pedal', 'Ped', 'Pedal'],
]
const letters = 'AWSEDFTGYHUJKOL'
const names = ['C', 'Cis', 'D', 'Es', 'E', 'F', 'Fis', 'G', 'As', 'A', 'B', 'H']
const german: Record<string, string> = { toccata: 'Toccata', fugue: 'Fuge', recitative: 'Rezitativ', recitativo: 'Rezitativ', presto: 'Presto', adagio: 'Adagio', finale: 'Finale' }
const clock = (s: number) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0')

/** The player's hands: computer keys, mouse, fingers and three written pieces. */
export function organist(canvas: HTMLCanvasElement, camera: PerspectiveCamera, action: ConsoleAction, awake: () => void, turn: (dx: number, dy: number) => void) {
  const audio = new Audio()
  const held = new Map<string, Key>()
  let reg: Registration = registration(presets[0][1], presets[0][2])
  let own = reg
  let preset = 0
  let manual: Manual = 'Great'
  let octave = 3
  let volume = 0.72
  let piece = 0
  let run: Run | undefined
  let automatic = false
  let greeting = false
  let ids = 0
  let seconds = 0
  let seated = false
  let room = 0.5
  const element = <K extends keyof HTMLElementTagNameMap>(tag: K, parent?: Element, text = '', name = '') => {
    const e = document.createElement(tag)
    e.textContent = text
    e.className = name
    parent?.append(e)
    return e
  }
  const panel = element('section', document.querySelector('main')!)
  panel.id = 'organ'
  panel.hidden = true
  panel.setAttribute('aria-label', 'Orgel spielen')

  function send() {
    // The written registration belongs to the piece until a stop is moved by hand.
    audio.send({ held, reg, mix: { concert: 440, volume, room, decay: 7.6 }, run, automatic })
  }
  const lit = new Set<string>()
  function show() {
    const now = new Set<string>()
    const written = run ? works[piece].score[index]?.keys ?? [] : []
    for (const { manual, midi } of [...held.values(), ...written]) {
      // Two manuals play what the pieces spread over three.
      now.add(leverId(manual === 'Solo' || manual === 'Choir' ? 'Swell' : manual, midi))
    }
    for (const id of lit) if (!now.has(id)) mark(id, false)
    for (const id of now) if (!lit.has(id)) mark(id, true)
    lit.clear()
    for (const id of now) lit.add(id)
    awake()
  }
  const buttons = new Map<string, HTMLButtonElement>()
  function mark(id: string, down: boolean) {
    action.set(id, down)
    buttons.get(id)?.classList.toggle('down', down)
  }
  function play(owner: string, key?: Key) {
    const before = held.get(owner)
    if (before?.manual === key?.manual && before?.midi === key?.midi) return
    if (key) {
      audio.unlock()
      held.set(owner, key)
    } else held.delete(owner)
    send()
    show()
  }
  const chips = new Map<number | string, HTMLButtonElement>()
  const sounding = () => (run && automatic ? works[piece].score[Math.max(0, index)].reg : reg)
  /** From now on the player's own registration counts, not the one of the piece. */
  function takeOver() {
    reg = sounding()
    automatic = false
  }
  function showStops() {
    const current = sounding()
    for (const { id } of knobs) {
      const on = typeof id === 'number' ? current.stops.includes(id) : current.links.includes(id)
      action.set('zug' + id, on)
      chips.get(id)?.setAttribute('aria-pressed', String(on))
    }
    swell.valueAsNumber = current.shutters.Swell
    tremulant.setAttribute('aria-pressed', String(current.trem.includes('Swell')))
    cells.forEach((b, i) => {
      b.disabled = !memory[i + 1] && keep.getAttribute('aria-pressed') !== 'true'
      b.title = memory[i + 1]
        ? getLang() === 'de'
          ? 'Speicher ' + (i + 1) + ' abrufen'
          : ot().recall + (i + 1)
        : ot().empty
    })
    choice.value = run && automatic ? 'auto' : preset < 0 ? 'own' : String(preset)
    awake()
  }
  function draw(id: number | string) {
    takeOver()
    const list = (typeof id === 'number' ? reg.stops : reg.links) as (number | string)[]
    const next = list.includes(id) ? list.filter((x) => x !== id) : [...list, id]
    reg = { ...reg, [typeof id === 'number' ? 'stops' : 'links']: next }
    preset = -1
    if (!run) own = reg
    audio.unlock()
    send()
    showStops()
  }

  // The bar: manual, registration, piece, loudness.
  const bar = element('div', panel, '', 'bar')
  const keysBox = element('div', bar, '', 'manuals')
  keysBox.setAttribute('role', 'group')
  keysBox.setAttribute('aria-label', 'Klaviatur')
  const manualButtons = manualNames.map(([id, short, long], i) => {
    const b = element('button', keysBox, short)
    b.title = long + ' (' + (i + 1) + ')'
    b.onclick = () => choose(id)
    return b
  })
  function choose(next: Manual) {
    manual = next
    if (manual === 'Pedal') octave = Math.min(octave, 3)
    manualNames.forEach(([id], i) => manualButtons[i].setAttribute('aria-pressed', String(id === manual)))
    layKeys()
  }
  const choice = element('select', bar)
  choice.setAttribute('aria-label', 'Registrierung')
  presets.forEach(([name], i) => (element('option', choice, name).value = String(i)))
  for (const [value, name] of [['own', 'Eigene Mischung'], ['auto', 'Register zum Stück']]) {
    const o = element('option', choice, name)
    o.value = value
    o.hidden = true
  }
  choice.onchange = () => {
    preset = Number(choice.value)
    reg = own = registration(presets[preset][1], presets[preset][2])
    automatic = false
    audio.unlock()
    send()
    showStops()
    canvas.focus()
  }
  const more = element('button', bar, 'Register')
  more.setAttribute('aria-expanded', 'false')
  more.onclick = () => {
    stops.hidden = !stops.hidden
    more.setAttribute('aria-expanded', String(!stops.hidden))
  }
  const works_ = element('div', bar, '', 'piece')
  const start = element('button', works_, '▶')
  const list = element('select', works_)
  list.setAttribute('aria-label', 'Stück')
  works.forEach((w, i) => (element('option', list, w.composer + ' · ' + w.title[1]).value = String(i)))
  const chapter = element('select', works_)
  chapter.setAttribute('aria-label', 'Abschnitt')
  chapter.onchange = () => {
    seconds = works[piece].chapters[chapter.value]
    begin()
    canvas.focus()
  }
  const place = element('input', works_)
  place.type = 'range'
  place.min = '0'
  place.step = '1'
  place.setAttribute('aria-label', 'Stelle im Stück')
  const time = element('small', works_)
  list.onchange = () => {
    piece = Number(list.value)
    stop()
    seconds = 0
    showTime()
    toggle()
  }
  start.onclick = toggle
  place.oninput = () => {
    seconds = place.valueAsNumber
    if (run) begin()
    showTime()
  }
  function begin() {
    greeting = false
    audio.unlock()
    index = -1
    automatic = true
    run = { id: ++ids, from: seconds, piece }
    send()
    showStops()
    showTime()
  }
  function stop() {
    if (!run) return
    run = undefined
    automatic = false
    reg = own
    send()
    show()
    showStops()
    showTime()
  }
  function toggle() {
    if (run) stop()
    else begin()
    canvas.focus()
  }
  function showTime() {
    const score = works[piece].score
    const end = score.at(-1)!.at
    place.max = String(Math.ceil(end))
    place.value = String(seconds)
    time.textContent = clock(seconds) + ' / ' + clock(end)
    const { chapters } = works[piece]
    if (chapter.dataset.piece !== String(piece)) {
      chapter.dataset.piece = String(piece)
      chapter.replaceChildren(...Object.keys(chapters).map((name) => new Option(german[name] ?? name, name)))
    }
    if (document.activeElement !== chapter) chapter.value = chapterAt(works[piece], seconds)
    start.textContent = run ? '❚❚' : '▶'
    start.title = (run ? 'Anhalten' : 'Vorspielen') + ' (P)'
    start.setAttribute('aria-label', run ? 'Anhalten' : 'Vorspielen')
  }
  const loud = element('input', bar)
  loud.type = 'range'
  loud.min = '0'
  loud.max = '1'
  loud.step = '.01'
  loud.valueAsNumber = volume
  loud.title = 'Lautstärke'
  loud.setAttribute('aria-label', 'Lautstärke')
  loud.oninput = () => {
    volume = loud.valueAsNumber
    send()
  }
  const sustained = new Set<number>()
  const pendingOff = new Map<string, number>()
  const midiButton = element('button', bar, 'MIDI', 'midi')
  const quit = element('button', bar, ot().quit)
  quit.title = ot().quitTitle
  const midi = setupMidi(midiButton, {
    getManual: () => manual,
    title(state, names) {
      const t = ot()
      if (state === 'ready') return names.length ? 'MIDI: ' + names.join(', ') : t.midiReady
      if (state === 'unavailable') return t.midiOff
      return t.midiIdle
    },
    onAction(action) {
      if (action.kind === 'noteOn') {
        pendingOff.delete(action.owner)
        play(action.owner, action.key)
      } else if (action.kind === 'noteOff') {
        const ch = Number(action.owner.split(':')[1])
        if (sustained.has(ch)) pendingOff.set(action.owner, ch)
        else play(action.owner)
      } else if (action.kind === 'sustain') {
        if (action.on) sustained.add(action.channel)
        else {
          sustained.delete(action.channel)
          for (const [owner, ch] of [...pendingOff]) {
            if (ch === action.channel) {
              pendingOff.delete(owner)
              play(owner)
            }
          }
        }
      } else if (action.kind === 'swell') {
        takeOver()
        reg = { ...reg, shutters: { ...reg.shutters, Swell: action.value } }
        if (!run) own = reg
        swell.valueAsNumber = action.value
        send()
      } else if (action.kind === 'tremulant') {
        takeOver()
        reg = { ...reg, trem: action.on ? ['Swell'] : [] }
        if (!run) own = reg
        audio.unlock()
        send()
        showStops()
      } else if (action.kind === 'allNotesOff') {
        for (const [owner] of [...pendingOff]) if (owner.startsWith(action.prefix)) pendingOff.delete(owner)
        for (const owner of [...held.keys()]) if (owner.startsWith(action.prefix)) play(owner)
      } else if (action.kind === 'preset') {
        preset = action.index
        reg = own = registration(presets[preset][1], presets[preset][2])
        automatic = false
        audio.unlock()
        send()
        showStops()
      }
    },
  })

  const stops = element('div', panel, '', 'stops')
  stops.hidden = true
  for (const [title, row] of sections) {
    const group = element('div', stops)
    element('small', group, title)
    for (const [id, name, pitch] of row) {
      const b = element('button', group, name)
      if (pitch) element('i', b, ' ' + pitch)
      b.onclick = () => draw(id)
      chips.set(id, b)
    }
  }
  // Swell box, tremulant and four places for registrations of one's own.
  const extras = element('div', stops)
  const swellLabel = element('small', extras, ot().swell)
  const swell = element('input', extras)
  swell.type = 'range'
  swell.min = '0'
  swell.max = '1'
  swell.step = '.01'
  swell.title = ot().swellTitle
  swell.setAttribute('aria-label', ot().swellTitle)
  swell.oninput = () => {
    takeOver()
    reg = { ...reg, shutters: { ...reg.shutters, Swell: swell.valueAsNumber } }
    if (!run) own = reg
    send()
  }
  const tremulant = element('button', extras, ot().tremulant)
  tremulant.onclick = () => {
    takeOver()
    reg = { ...reg, trem: reg.trem.includes('Swell') ? [] : ['Swell'] }
    if (!run) own = reg
    send()
    showStops()
  }
  const memLabel = element('small', extras, ot().memory)
  let memory: Record<string, Registration> = {}
  try {
    memory = JSON.parse(localStorage.getItem('orgel-speicher') ?? '{}') ?? {}
  } catch {
    // A damaged or forbidden store leaves the places empty.
  }
  const keep = element('button', extras, 'Merken')
  keep.setAttribute('aria-pressed', 'false')
  keep.title = 'Danach einen Platz wählen'
  keep.onclick = () => {
    keep.setAttribute('aria-pressed', String(keep.getAttribute('aria-pressed') !== 'true'))
    showStops()
  }
  const slots = element('div', extras, '', 'slots')
  const cells = [1, 2, 3, 4].map((n) => {
    const b = element('button', slots, String(n))
    b.onclick = () => {
      if (keep.getAttribute('aria-pressed') === 'true') {
        memory[n] = sounding()
        keep.setAttribute('aria-pressed', 'false')
        try {
          localStorage.setItem('orgel-speicher', JSON.stringify(memory))
        } catch {
          // Without a store the place lasts until the page is closed.
        }
      } else if (memory[n]) {
        takeOver()
        reg = memory[n]
        preset = -1
        if (!run) own = reg
        audio.unlock()
        send()
      }
      showStops()
    }
    return b
  })
  // Two octaves with the letters of the computer keyboard. On a phone these are the keys to play.
  const board = element('div', panel, '', 'board')
  const lower = element('button', board, '‹', 'shift')
  const ivories = element('div', board, '', 'ivories')
  const higher = element('button', board, '›', 'shift')
  lower.title = 'Eine Oktave tiefer (←)'
  higher.title = 'Eine Oktave höher (→)'
  lower.onclick = () => shift(-1)
  higher.onclick = () => shift(1)
  function shift(by: number) {
    octave = Math.max(2, Math.min(manual === 'Pedal' ? 3 : 5, octave + by))
    layKeys()
  }
  const qwertz = /^de|^cs|^hu|^pl/.test(navigator.language)
  function layKeys() {
    for (const owner of [...held.keys()]) if (owner.startsWith('Key')) play(owner)
    ivories.replaceChildren()
    buttons.clear()
    const base = 12 * (octave + 1)
    const last = manual === 'Pedal' ? 67 : 96
    const list: number[] = []
    const span = innerWidth < 620 ? 16 : 24
    for (let k = base; k <= Math.min(base + span, last); k++) list.push(k)
    const whites = list.filter((k) => ![1, 3, 6, 8, 10].includes(k % 12)).length
    let i = 0
    for (const k of list) {
      const sharp = [1, 3, 6, 8, 10].includes(k % 12)
      const b = element('button', ivories, '', sharp ? 'sharp' : '')
      b.style.width = (sharp ? 62 : 100) / whites + '%'
      b.style.left = ((i - (sharp ? 0.31 : 0)) * 100) / whites + '%'
      b.dataset.note = String(k)
      b.tabIndex = -1
      b.setAttribute('aria-label', names[k % 12] + ' ' + (Math.floor(k / 12) - 1))
      const letter = letters[k - base]
      if (letter && !touch) element('kbd', b, letter === 'Y' && qwertz ? 'Z' : letter)
      const id = leverId(manual, k)
      buttons.set(id, b)
      b.classList.toggle('down', lit.has(id))
      if (!sharp) i++
    }
  }
  const under = (e: PointerEvent) => {
    const b = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('#organ [data-note]')
    return b ? { manual, midi: Number(b.dataset.note) } : undefined
  }
  ivories.onpointerdown = (e) => {
    e.preventDefault()
    ivories.setPointerCapture(e.pointerId)
    fingers.add(e.pointerId)
    play('board' + e.pointerId, under(e))
  }
  ivories.onpointermove = (e) => fingers.has(e.pointerId) && play('board' + e.pointerId, under(e))
  ivories.onlostpointercapture = (e) => {
    fingers.delete(e.pointerId)
    play('board' + e.pointerId)
  }

  // The console itself. Capture runs before the pointer turns the head.
  const fingers = new Set<number>()
  const gaze = new Map<number, [number, number]>()
  const ray = new Raycaster()
  const point = new Vector3()
  const aim = (e: PointerEvent) => {
    const box = canvas.getBoundingClientRect()
    ray.setFromCamera(new Vector2(((e.clientX - box.x) / box.width) * 2 - 1, 1 - ((e.clientY - box.y) / box.height) * 2), camera)
    return ray.ray
  }
  function keyAt(e: PointerEvent): Key | undefined {
    const { origin, direction } = aim(e)
    let best = Infinity,
      hit: Key | undefined
    for (const l of levers) {
      const t = (l.y - origin.y) / direction.y
      if (t <= 0) continue
      point.copy(origin).addScaledVector(direction, t)
      const reach = l.z - point.z
      // Sharps lie higher and come first. The upper manual hides the lower one.
      if (Math.abs(point.x - l.x) > l.half + 0.0008 || reach < 0 || reach > l.length || t >= best) continue
      best = t
      hit = { manual: l.manual, midi: l.midi }
    }
    return hit
  }
  function knobAt(e: PointerEvent) {
    const { origin, direction } = aim(e)
    let best = 0.032,
      hit: (typeof knobs)[number] | undefined
    for (const k of knobs) {
      const d = point.set(k.x, k.y, k.z + 0.03).sub(origin).cross(direction).length()
      if (d < best) {
        best = d
        hit = k
      }
    }
    return hit
  }
  const label = element('div', panel, '', 'name')
  label.hidden = true
  const own_ = (e: PointerEvent) => {
    e.preventDefault()
    e.stopImmediatePropagation()
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (!seated || e.button) return
    const key = keyAt(e)
    const knob = key ? undefined : knobAt(e)
    own_(e)
    canvas.focus()
    if (!key && !knob) {
      // Beside the keys the pointer turns the head and stays free.
      canvas.setPointerCapture(e.pointerId)
      gaze.set(e.pointerId, [e.clientX, e.clientY])
      return
    }
    if (knob) return draw(knob.id)
    canvas.setPointerCapture(e.pointerId)
    fingers.add(e.pointerId)
    play('hand' + e.pointerId, key)
  }, true)
  canvas.addEventListener('pointermove', (e) => {
    if (!seated) return
    if (fingers.has(e.pointerId)) {
      own_(e)
      play('hand' + e.pointerId, keyAt(e))
      return
    }
    const from = gaze.get(e.pointerId)
    if (from) {
      own_(e)
      turn(e.clientX - from[0], e.clientY - from[1])
      gaze.set(e.pointerId, [e.clientX, e.clientY])
      return
    }
    if (document.pointerLockElement || e.pointerType === 'touch') return
    const knob = knobAt(e)
    canvas.style.cursor = knob || keyAt(e) ? 'pointer' : ''
    label.hidden = !knob
    if (knob) {
      label.textContent = (knob.name + ' ' + knob.pitch).trim()
      label.style.left = e.clientX + 'px'
      label.style.top = e.clientY + 'px'
    }
  }, true)
  for (const kind of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
    canvas.addEventListener(kind, (e) => {
      gaze.delete(e.pointerId)
      if (fingers.delete(e.pointerId)) play('hand' + e.pointerId)
    }, true)
  const letGo = () => {
    for (const owner of [...held.keys()]) play(owner)
  }
  addEventListener('blur', letGo)
  document.addEventListener('visibilitychange', () => {
    letGo()
    if (document.hidden) void audio.context?.suspend()
    else if (run || seated) void audio.context?.resume()
  })
  addEventListener('keyup', (e) => held.has(e.code) && play(e.code))

  let index = -1
  audio.onProgress = (head) => {
    if (!run || head.id !== run.id) return
    seconds = head.seconds
    if (head.index !== index) {
      const before = works[piece].score[index]?.reg
      index = head.index
      show()
      if (automatic && works[piece].score[index]?.reg !== before) showStops()
    }
    if (Math.floor(seconds) !== place.valueAsNumber) showTime()
    // Two seconds of echo, then the player puts the hands down.
    if (seconds > works[piece].score.at(-1)!.at + 2) {
      stop()
      seconds = 0
      showTime()
    }
  }
  audio.onError = () => {
    time.textContent = ot().noAudio
  }
  function localizeOrgan() {
    const t = ot()
    panel.setAttribute('aria-label', t.label)
    keysBox.setAttribute('aria-label', t.manual)
    manualNames.forEach(([id], i) => (manualButtons[i].title = t.manuals[id] + ' (' + (i + 1) + ')'))
    choice.setAttribute('aria-label', t.registration)
    t.presets.forEach((name, i) => (choice.options[i].text = name))
    choice.options[t.presets.length].text = t.ownMix
    choice.options[t.presets.length + 1].text = t.autoMix
    more.textContent = t.register
    list.setAttribute('aria-label', t.piece)
    chapter.setAttribute('aria-label', t.chapter)
    place.setAttribute('aria-label', t.place)
    loud.title = t.volume
    loud.setAttribute('aria-label', t.volume)
    quit.textContent = t.quit
    quit.title = t.quitTitle
    swellLabel.textContent = t.swell
    swell.title = t.swellTitle
    swell.setAttribute('aria-label', t.swellTitle)
    tremulant.textContent = t.tremulant
    memLabel.textContent = t.memory
    keep.textContent = t.keep
    keep.title = t.keepTitle
    lower.title = t.lower
    higher.title = t.higher
    midi.refresh()
    showTime()
  }
  onLangChange(localizeOrgan)
  choose('Great')
  if (getLang() !== 'de') localizeOrgan()
  showTime()
  showStops()

  let lastRoom = room
  return {
    quit,
    get seated() {
      return seated
    },
    get playing() {
      return !!run
    },
    get title() {
      return works[piece].title[1]
    },
    /** The toccata plays by itself since somebody came in. */
    get greeting() {
      return !!run && greeting
    },
    greet() {
      if (run) return
      piece = 0
      list.value = '0'
      seconds = 0
      begin()
      greeting = true
      this.follow()
    },
    stop,
    sit() {
      seated = true
      panel.hidden = false
      midi.autoConnect()
      this.follow()
      showStops()
    },
    rise() {
      seated = false
      panel.hidden = true
      label.hidden = true
      canvas.style.cursor = ''
      letGo()
    },
    /** Returns true when the key belongs to the organ. */
    key(e: KeyboardEvent) {
      if (!seated || e.ctrlKey || e.altKey || e.metaKey) return false
      const target = e.target as HTMLElement
      if (target instanceof HTMLSelectElement || target instanceof HTMLInputElement) return false
      const i = e.code.startsWith('Key') ? letters.indexOf(e.code.slice(3)) : -1
      if (i >= 0) {
        const midi = 12 * (octave + 1) + i
        if (!e.repeat && midi <= (manual === 'Pedal' ? 67 : 96)) play(e.code, { manual, midi })
        return true
      }
      if (e.repeat) return e.code.startsWith('Arrow')
      if (e.shiftKey && /^Digit[1-4]$/.test(e.code)) {
        const slot = Number(e.code[5])
        if (memory[slot]) {
          takeOver()
          reg = memory[slot]
          preset = -1
          if (!run) own = reg
          audio.unlock()
          send()
          showStops()
        }
        e.preventDefault()
        return true
      }
      if (/^Digit[123]$/.test(e.code)) choose(manualNames[Number(e.code[5]) - 1][0])
      else if (e.code === 'ArrowLeft') shift(-1)
      else if (e.code === 'ArrowRight') shift(1)
      else if (e.code === 'KeyP') toggle()
      else if (e.code === 'KeyR') more.click()
      else return false
      e.preventDefault()
      return true
    },
    /** The sound at the visitor's place: distance, side and the walls between. */
    follow() {
      if (!run && !seated) return
      const { x, y, z } = camera.position
      const inside = enclosure(x, y, z)
      // The pipes stand in two groups on either side of the axis.
      const d = Math.hypot(Math.max(0, Math.abs(x) - 4.3), (y - 5) * 0.6, z + 82)
      const angle = Math.atan2(-x, 82 + z) + camera.rotation.y
      const near = 1 / (1 + Math.max(0, d - 5) / 26)
      audio.setPlace(near * (0.045 + 0.955 * inside), 480 + 17500 * inside ** 2 * (0.35 + 0.65 * near), seated ? 0 : 0.55 * Math.sin(angle) * Math.min(1, d / 14))
      room = seated ? 0.42 : Math.min(0.78, 0.42 + d * 0.0062)
      if (Math.abs(room - lastRoom) > 0.03) {
        lastRoom = room
        send()
      }
    },
  }
}
export type Organist = ReturnType<typeof organist>
