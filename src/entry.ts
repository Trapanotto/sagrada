import { Escort } from './escort'
import { directory } from './directory'
import { mouseLook } from './look'
import { journey, tower, destinations, type Destination } from './directions'
import { porch } from './crust'
import { liftX, liftZ, stairTrack } from './ascent'
import { acoustics } from './sound'
import { Gait } from './footfall'
import { approach, firstLens, viewpoints } from './approach'
import { walks, type Walk } from './walks'
import * as T from 'three'
import { site, breathe } from './site'
import { meter } from './meter'
import { chosen, light, overstrained, tier, touch } from './quality'
import { walkingPad } from './touch'
import { engine, preparePrograms } from './engine/render'
import { bridge, floorBelow, gallery, landing, offRailing, upperStep } from './levels'
import { elevation, onLand } from './land'
import { atlas, minimap } from './atlas'
import { lowerGoals, sites, lowerLanding, belowName, portalZ } from './below'
import { landingPoint, streetHeading } from './teleport'
import { desk, seat } from './organ/layout'
import { natural, widest } from './approach'
import { route, beyond, free, leap, slide, studies, cityStarts, minFov } from './route'
import { createLowerLift } from './lowerLift'
import { createOrganSeat } from './organSeat'
import { createPhotographer } from './photograph'
import type { Season } from './daylight'
import type { Era } from './ground'
import { dict, getLang, onLangChange, setLang, stationTitle, tr, uiText, type Lang } from './i18n'
const ui = <E extends HTMLElement = HTMLElement>(s: string) => document.querySelector<E>(s)!
const bar = ui('#progress')
const status = ui('aside p')
const loading = meter((percent) => {
  bar.setAttribute('aria-valuenow', String(percent))
  ui('#progress i').style.transform = `scaleX(${percent / 100})`
  ui('#percent').textContent = percent + ' %'
})
document.documentElement.classList.toggle('touch', touch)
const canvas = ui<HTMLCanvasElement>('canvas')
async function open() {
  const camera = new T.PerspectiveCamera(72, 1, 0.09, 1100)
  camera.rotation.order = 'YXZ'
  // The graphics driver compiles while the scans load and the building goes up.
  const programs = preparePrograms(canvas)
  const { scene, palette, fabric, field, refine, close } = await site(loading)
  status.textContent = uiText().curtainLight
  loading.built(0.7)
  await breathe()
  const pipeline = engine(canvas, scene, camera, palette, field, fabric.bounds, programs)
  loading.built(0.78)
  await breathe()
  let dirty = true,
    index = 0,
    fly = false
  const sound = ui<HTMLButtonElement>('#sound')
  const audio = acoustics(sound, camera, (on) => (on ? uiText().soundOffTitle : uiText().soundTitle))
  const gait = new Gait()
  const keys = new Set<string>()
  const dialog = ui<HTMLDialogElement>('dialog')
  const tip = ui('#tip')
  const controls = ui('main')
  let walk: Walk | undefined
  let stop = 0
  const back = ui<HTMLButtonElement>('#back')
  const next = ui<HTMLButtonElement>('#next')
  function showStop() {
    const u = uiText()
    const end = !!walk && stop === walk.stops.length - 1
    const walkIdx = walk ? walks.indexOf(walk) : -1
    const walkData = walkIdx >= 0 ? dict().walks[walkIdx] : undefined
    ui('#number').textContent = walk && walkData
      ? walkData.title + '  /  ' + (stop + 1) + ' ' + u.of + ' ' + walk.stops.length
      : index === beyond
        ? u.freeExplore
        : u.standpoint + ' ' + String(index + 1 - Number(index > beyond)).padStart(2, '0') + ' / ' + (route.length - 1)
    ui('#leave').hidden = !walk
    ui('#observation').hidden = !walk
    controls.classList.toggle('walking', !!walk)
    if (walk && walkData) {
      ui('#observation p').textContent = walkData.notes[stop]
      ui('#steps').replaceChildren(
        ...walk.stops.map((station, i) => {
          const b = document.createElement('button')
          b.setAttribute('aria-current', String(i === stop))
          const name = stationTitle(station.place)
          b.setAttribute('aria-label', name)
          b.title = name
          b.onclick = () => goToStop(i)
          return b
        }),
      )
    }
    back.disabled = !!walk && stop === 0
    next.classList.toggle('finish', !!end)
    next.textContent = end ? u.finish : '→'
    next.setAttribute('aria-label', end ? u.finishAria : u.nextAria)
  }
  let timeout = 0
  function wake() {
    if (document.pointerLockElement === canvas) return
    controls.classList.remove('quiet')
    clearTimeout(timeout)
    // The countdown begins with the visit, not behind the loading screen.
    if (!ui('aside').hidden) return
    timeout = window.setTimeout(() => controls.classList.add('quiet'), walk ? 12500 : 5200)
  }
  for (const event of ['pointermove', 'keydown', 'focusin', 'click'])
    addEventListener(event, () => {
      if (seen.rest > 45) {
        seen.rest = 0
        dirty = true
      }
      wake()
    })
  wake()
  const p = camera.position
  let streetStart = ''
  const landingHint = ui('#landing-hint')
  let landingTimer = 0
  let level = 0
  const lowerLift = createLowerLift({
    camera,
    dialog,
    setLowerLift: pipeline.setLowerLift,
    onDirty: () => (dirty = true),
    onArrive(x, z, next) {
      level = next
      keys.clear()
      markLocation(level < 0 ? belowName(x, z, level) : outdoors())
      ui('#number').textContent = level < 0 ? uiText().underground + ' · ' + level + ' m' : uiText().freeExplore
    },
  })
  const setFlight = (flight: boolean, falling = false) => {
    landingHint.hidden = true
    // Taking off in the middle of a fall starts from there.
    if (flight && !fly) p.y += gait.lift
    gait.reset()
    fly = flight
    if (!fly) {
      const height = p.y
      level = falling ? floorBelow(p.x, p.z, p.y) : landing(p.x, p.z, p.y)
      p.y = level + 1.67 + elevation(p.x, p.z)
      if (falling) gait.drop(height - p.y)
    }
    ui('#mode span').textContent = fly ? uiText().flyMode : uiText().walkMode
    ui('#mode').title = fly ? 'Leertaste steigt · Strg sinkt · F lässt dich fallen' : 'Fliegen (F) · Leertaste springt'
    ui('#mode').setAttribute('aria-label', 'Flugmodus')
    ui('#mode').setAttribute('aria-pressed', String(fly))
    pad?.flying(fly)
    dirty = true
  }
  // The initial approach uses the same horizontal axis and collision solver as walking.
  const arrival = ui('#arrival'),
    enter = ui<HTMLButtonElement>('#enter')
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  let guided = false,
    frameApproach = false,
    elapsed = 0
  function takeControl() {
    if (guided) {
      arrival.classList.remove('travelling')
      enter.innerHTML = uiText().enter + ' <span aria-hidden="true">↑</span>'
    }
    guided = false
    frameApproach = false
    arrival.hidden = true
  }
  const { pitch: startPitch, fov: approachFov } = {
    ...firstLens,
    // Held upright, a phone needs the height to show more than the doors.
    fov: innerWidth < innerHeight ? 84 : natural(firstLens.fov, innerWidth / innerHeight),
  }
  let initialPitch = startPitch,
    initialYaw = firstLens.yaw,
    initialLens = approachFov
  function followApproach(x: number) {
    const pose = approach(x, { pitch: initialPitch, yaw: initialYaw, fov: initialLens })
    camera.rotation.x = pose.pitch
    camera.fov = natural(pose.fov, innerWidth / innerHeight)
    if (guided) camera.rotation.y = pose.yaw
    camera.updateProjectionMatrix()
  }
  const outdoors = () => (Math.max(Math.abs(p.x), Math.abs(p.z + 45)) < 130 ? 'Rund um die Basilika' : 'Unterwegs')
  let currentRawTitle = route[0][0]
  let currentStation = 0
  function markLocation(title: string, station = -1) {
    currentRawTitle = title
    currentStation = station
    ui('h1').textContent = station >= 0 ? stationTitle(station) : tr(title)
    showStop()
    document
      .querySelectorAll('#links [data-index]')
      .forEach((node, n) => node.setAttribute('aria-current', String(n === index)))
  }
  const passage = ui<HTMLButtonElement>('#passage')
  let escort: Escort | undefined
  let goal: Destination | undefined
  const nearby = () => {
    if (fly || walk || guided || !arrival.hidden || !ui('#sculpture').hidden) return
    if (level < 0) {
      if (Math.abs(Math.abs(p.x) - 21) < 2.97 && Math.abs(p.z + 81.8) < 4.9)
        return destinations.find((d) => d.index === 7)
      if (Math.abs(Math.abs(p.x) - 37) < 2.1 && p.z < -68 && p.z > -90)
        return level === -18 ? lowerGoals[0] : lowerGoals[9]
      return
    }
    if (level === 0 && Math.abs(Math.abs(p.x) - 21) < 1.93 && Math.abs(p.z - portalZ) < 1.52)
      return lowerGoals[0]
    if (level >= 64.99 || (level > 0 && Math.abs(p.x) > 23)) return destinations.find((d) => d.index === 3)
    if (level <= 0.001 && Math.abs(Math.abs(p.x) - liftX) < 1.84 && p.z < liftZ - 1.33 && p.z > liftZ - 5.22)
      return tower(Math.sign(p.x))
    if (Math.abs(p.x - 19) < 2.87 && Math.abs(p.z + 6.77) < 2.8)
      return destinations.find((d) => d.index === (level < 7 ? 12 : 14))
  }
  // Fingers do not need the name of a key.
  const hint = (text: string) => (touch ? text.replace(/\s*·\s*E$/, '') : text)
  // The organ in the presbytery. Its sound is only fetched when somebody sits down.
  const organSeat = createOrganSeat({
    canvas,
    camera,
    consoleAction: pipeline.organ,
    curtain: ui('aside'),
    main: ui('main'),
    passage,
    onDirty: () => (dirty = true),
    rotate: (yaw, pitch) => rotate(yaw, pitch),
    onSitPrepare() {
      look.release()
      takeControl()
      keys.clear()
      showTime(false)
    },
    onMarkOrgan: () => markLocation('Orgel'),
    getState: () => ({ fly, walk: !!walk, guided, escorting: !!escort, level, lift: gait.lift }),
  })
  function showPassage() {
    const organ = organSeat.organ
    if (organ?.seated) {
      // A jump by menu or link leaves the bench behind.
      if (Math.hypot(p.x - seat.x, p.y - seat.y, p.z - seat.z) > 0.01) organSeat.rise(false)
      else return
    }
    const u = uiText()
    if (!lowerLift.active && !escort && (organSeat.byOrgan() || (organ?.playing && !nearby()))) {
      passage.hidden = false
      passage.textContent = hint(
        organSeat.byOrgan() ? u.playOrgan + '  ·  E' : '♪ ' + organ!.title + '  ·  ' + u.stop,
      )
      return
    }
    const lift = lowerLift.shaftHere(level)
    if (lowerLift.active || (!escort && !fly && lift >= 0)) {
      passage.hidden = false
      const text = lowerLift.active
        ? lowerLift.paused
          ? u.continueRide + ' · E'
          : u.liftUp60.split('↑')[0].trim() + '   ' + Math.round(level) + ' m   ·   ' + u.pause
        : level < 0
          ? u.liftUpSurface + ' · E'
          : lift === 2
            ? u.liftDownMetro + ' · E'
            : u.liftDownCrypt + ' · E'
      passage.textContent = hint(text)
      return
    }
    const offer = escort ? undefined : nearby()
    const label = hint(escort?.riding
      ? escort.paused
        ? u.continueRide + ' · E'
        : u.liftUp60.split('60')[0].trim() + '  ' + Math.round(level) + ' m  ·  ' + u.pause
      : escort
        ? (escort.stairs ? u.stairs : u.onFootShort) + ' · ' + tr(goal!.name) + '  ·  ' + u.stop
        : offer
          ? (Math.abs(p.x) > 23 && level > 0
              ? u.descentTransept
              : offer.height === bridge
                ? u.liftUp60
                : tr(offer.name)) + '  ·  E'
          : '')
    if (passage.hidden !== !label) passage.hidden = !label
    if (label && passage.textContent !== label) passage.textContent = label
  }
  function halt() {
    lowerLift.halt()
    if (escort && goal) {
      markLocation(level > 0 ? (Math.abs(p.x) > 23 ? 'Glockenturm' : 'Wendeltreppe') : 'Freie Erkundung')
    }
    escort?.stop()
    escort = undefined
    goal = undefined
    gait.reset()
    dirty = true
    passage.hidden = true
  }
  function guideTo(dest: Destination) {
    if (fly || escort?.riding || lowerLift.active) return
    const legs = journey([p.x, p.z], level, dest, fabric.bounds)
    if (!legs) {
      panel('foot')
      ui('#explain').textContent = uiText().footNoRoom
      return
    }
    takeControl()
    walk = undefined
    ui('#sculpture').hidden = true
    dialog.close()
    keys.clear()
    canvas.focus()
    tip.hidden = true
    goal = dest
    escort = new Escort(legs, pipeline.setLift)
    markLocation(dest.name)
    ui('#number').textContent = uiText().onFootSub
    showPassage()
    dirty = true
  }
  function action() {
    const id = lowerLift.shaftHere(level)
    if (!lowerLift.active && !escort && organSeat.byOrgan()) return organSeat.sit()
    if (!lowerLift.active && !escort && organSeat.organ?.playing && !nearby() && id < 0) {
      organSeat.decline()
    } else if (lowerLift.active) lowerLift.togglePause()
    else if (id >= 0 && !escort && !fly) {
      keys.clear()
      takeControl()
      lowerLift.start(id, level)
    } else if (escort?.riding) escort.paused = !escort.paused
    else if (escort) halt()
    else {
      const offer = nearby()
      if (offer) guideTo(offer)
    }
    showPassage()
    canvas.focus()
  }
  passage.onclick = action
  ui('#all').onclick = () => panel()
  ui('#onfoot').onclick = ui('#directions').onclick = () => panel('foot')
  const targetButtons = [...destinations, ...lowerGoals.filter((d) => d.street !== '#eixamplemetro')].map((d) => {
    const b = document.createElement('button')
    b.textContent = tr(d.name)
    b.onclick = () => guideTo(d)
    ui('#targets').append(b)
    return { b, d }
  })

  const distances = [ui('#street'), ui('#group'), ui('#closeup')]
  const groups = [ui('#hope'), ui('#birth'), ui('#faith')]
  const portalLinks = ['#hoffnungsportal', '#geburtsportal', '#glaubensportal']
  let subject = 1,
    range = 0
  const visit = (next: number, detail = 0, group = 1) => {
    look.release()
    halt()
    takeControl()
    index = (next + route.length) % route.length
    streetStart = ''
    const [title, eye, target] = route[index]
    const outside = index === 7 && detail === 0
    arrival.hidden = !outside || !!walk
    frameApproach = outside && !reducedMotion.matches
    initialPitch = startPitch
    initialLens = approachFov
    ui('#sculpture').hidden = index !== 7 || !arrival.hidden
    subject = group
    range = detail
    groups.forEach((button, i) => button.setAttribute('aria-pressed', String(detail > 0 && group === i)))
    distances.forEach((button, i) => button.setAttribute('aria-pressed', String(i === detail)))
    p.set(...eye)
    const upright = innerWidth < innerHeight
    camera.fov = outside
      ? approachFov
      : upright
        ? index === 8
          ? 86
          : index === 0
            ? 61
            : 72
        : natural(60, innerWidth / innerHeight)
    camera.lookAt(...target)
    if (index === 7 && detail) {
      const focus = new T.Vector3(
        34.1,
        detail === 1 ? 15.282 : [15.71, 15.216, 15.767][group],
        -60 - porch * (group - 1) + (detail === 2 && group === 0 ? 0.48 : 0),
      )
      const wanted = detail === 1 ? 36 : [73, 83, 64][group]
      const shown = Math.min(wanted, 58)
      // Step back rather than widen the lens, so that the faces keep their shape.
      const step = Math.tan((wanted * Math.PI) / 360) / Math.tan((shown * Math.PI) / 360)
      const distance = (detail === 1 ? 10 : 2) * step
      const offset = new T.Vector3(
        1,
        detail === 1 ? -0.16 : -0.045,
        detail === 1 ? 0.135 : [-0.081, -0.065, 0.145][group],
      )
      p.copy(focus).addScaledVector(offset.normalize(), distance)
      camera.lookAt(focus)
      camera.fov = shown
    }
    camera.updateProjectionMatrix()
    setFlight(p.y > 2 && !landing(p.x, p.z, p.y))
    if (detail) markLocation(['Flucht nach Ägypten', 'Geburt Jesu', 'Maria und Elisabeth'][group])
    else markLocation(route[index][0], index)
    keys.clear()
    showTime(false)
    dialog.close()
    canvas.focus()
    if (ui('aside').hidden) tip.hidden = true
  }
  ui('#reliefs').onclick = () => visit(7, 1)
  enter.onclick = () => {
    if (guided) takeControl()
    else {
      initialPitch = camera.rotation.x
      initialLens = camera.fov
      initialYaw =
        Math.PI / 2 +
        Math.atan2(Math.sin(camera.rotation.y - Math.PI / 2), Math.cos(camera.rotation.y - Math.PI / 2))
      frameApproach = !reducedMotion.matches
      if (reducedMotion.matches) camera.rotation.y = Math.PI / 2
      keys.clear()
      elapsed = 0
      guided = true
      arrival.classList.add('travelling')
      enter.textContent = uiText().stopEsc
      tip.hidden = true
      showTime(false)
    }
    canvas.focus()
  }
  distances.forEach((button, i) => (button.onclick = () => visit(7, i, subject)))
  groups.forEach((button, i) => (button.onclick = () => visit(7, range || 1, i)))
  function leave() {
    showTime(false)
    walk = undefined
    showStop()
    canvas.focus()
  }
  let manualHour = false
  function freeVisit(i: number) {
    const next = (i + route.length) % route.length
    if (!manualHour) {
      if (next === 5) setHour(17.25)
      else if (next === 6) setHour(11.75)
      else if (index === 5 || index === 6) setHour(8)
    }
    walk = undefined
    visit(i)
  }
  function goToStop(i: number) {
    if (!walk) return
    stop = i
    const station = walk.stops[i]
    setHour(station.hour)
    visit(station.place)
  }
  function step(by: number) {
    if (!walk) freeVisit(index + by === beyond ? index + 2 * by : index + by)
    else if (stop + by === walk.stops.length) leave()
    else if (stop + by >= 0) goToStop(stop + by)
  }
  const walkCards = walks.map((trip, i) => {
    const b = document.createElement('button')
    const w = dict().walks[i]
    b.innerHTML = `<img alt="" loading="lazy" src="${import.meta.env.BASE_URL}walks/${trip.cover}.jpg">
      <span><small>0${i + 1} &nbsp; / &nbsp; 5</small><strong>${w.title}</strong>${w.description}</span>
      <span class="start">${uiText().startWalk} <span>→</span></span>`
    b.onclick = () => {
      walk = trip
      goToStop(0)
    }
    ui('#choices').append(b)
    return b
  })
  const showTime = (visible: boolean) => {
    ui('#sun').hidden = !visible
    ui('#clock').setAttribute('aria-expanded', String(visible))
  }
  const jumpTo = ([x, z]: [number, number], hash?: string) => {
    const link = hash ?? '#karte/' + x.toFixed(2) + '/' + z.toFixed(2)
    history.replaceState(null, '', link)
    openLink()
    arrive()
  }
  const curtain = ui('aside')
  const start = ui('#start')
  const mapSection = ui('#atlas')
  /** The visitor has chosen a place. From here on the mouse turns the head. */
  function arrive() {
    if (curtain.classList.contains('ready')) {
      curtain.classList.remove('ready')
      curtain.hidden = start.hidden = ui('#choose').hidden = ui('#start-lang').hidden = mapSection.hidden = true
      dialog.append(mapSection)
      wake()
      tipTimer = window.setTimeout(() => (tip.hidden = true), 7300)
    }
    canvas.focus()
    if (!touch && !organSeat.organ?.seated) look.grab()
  }
  start.onclick = arrive
  const showCity = atlas(fabric.bounds, jumpTo)
  const nearbyPlan = minimap(() => panel('atlas'))
  const panel = (section: 'places' | 'instructions' | 'selection' | 'foot' | 'atlas' = 'places') => {
    look.release()
    if (guided) takeControl()
    keys.clear()
    controls.hidden = false
    showTime(false)
    if (section === 'places') openDirectory(index, !fly && !escort?.riding && !lowerLift.active, streetStart)
    if (section === 'foot') {
      ui('#explain').textContent = fly
        ? uiText().footExplainFly
        : escort?.riding || lowerLift.active
          ? uiText().footExplainLift
          : uiText().footExplain
      ui('#targets').hidden = fly || !!escort?.riding || !!lowerLift.active
    }
    for (const part of dialog.querySelectorAll('section')) part.hidden = part.id !== section
    dialog.setAttribute('aria-label', ui('#' + section + ' h2').textContent!)
    dialog.scrollTop = 0
    if (!dialog.open) dialog.showModal()
    if (section === 'atlas') showCity(p.x, p.z, camera.rotation.y, level)
    ui('#close').focus()
  }
  const toggle = () => {
    if (escort?.riding || lowerLift.active) return
    if (!fly && level < 0) {
      landingHint.hidden = false
      landingHint.textContent = uiText().undergroundFlyHint
      clearTimeout(landingTimer)
      landingTimer = window.setTimeout(() => (landingHint.hidden = true), 3700)
      return
    }
    halt()
    takeControl()
    if (fly && !onLand(p.x, p.z)) {
      landingHint.textContent = uiText().seaFlyHint
      landingHint.hidden = false
      clearTimeout(landingTimer)
      landingTimer = window.setTimeout(() => (landingHint.hidden = true), 3200)
    } else {
      setFlight(!fly, true)
    }
    canvas.focus()
  }
  ui('#mode').onclick = toggle
  ui('#menu').onclick = () => panel()
  ui('#open-atlas').onclick = ui('#show-map').onclick = () => panel('atlas')
  ui('#guide').onclick = () => panel('instructions')
  // Sharp first unless the visitor has chosen otherwise. The browser may refuse to remember.
  const picture = [...document.querySelectorAll<HTMLButtonElement>('#picture button')]
  const choosePicture = (sharp: boolean) => {
    pipeline.prefer(sharp)
    seen.time = seen.count = seen.pauses = 0
    dirty = true
    for (const b of picture) b.setAttribute('aria-pressed', String((b.value === 'sharp') === sharp))
  }
  for (const b of picture)
    b.onclick = () => {
      choosePicture(b.value === 'sharp')
      try {
        localStorage.setItem('bild', b.value)
      } catch {}
    }
  const tierChoice = ui<HTMLSelectElement>('#tier')
  tierChoice.options[0].text = chosen() ? 'Automatisch' : 'Automatisch (' + tier + ')'
  tierChoice.value = chosen() ?? ''
  tierChoice.onchange = () => {
    try {
      if (tierChoice.value) localStorage.setItem('stufe', tierChoice.value)
      else localStorage.removeItem('stufe')
    } catch {}
    // Textures, shapes and shaders all depend on it. Come back to the same place.
    const page = new URL(location.href)
    page.searchParams.delete('qualitaet')
    history.replaceState(null, '', page)
    location.reload()
  }
  ui('#walks').onclick = () => panel('selection')
  ui('#all-places').onclick = () => panel()
  ui('#leave').onclick = leave
  dialog.addEventListener('close', () => {
    seen.rest = 0
    dirty = true
  })
  ui('#close').onclick = () => dialog.close()
  next.onclick = () => step(1)
  back.onclick = () => step(-1)
  ui('#clock').onclick = () => showTime(ui('#sun').hidden)
  ui('#full').hidden = !document.fullscreenEnabled
  ui('#full').onclick = () =>
    document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
  const slider = ui<HTMLInputElement>('#hour')
  const presets = document.querySelectorAll<HTMLButtonElement>('#sun [data-hour]')
  const seasonButtons = document.querySelectorAll<HTMLButtonElement>('#sun [data-season]')
  const eraButtons = document.querySelectorAll<HTMLButtonElement>('#sun [data-era]')
  for (const b of seasonButtons)
    b.onclick = () => {
      const next = b.dataset.season as Season
      for (const other of seasonButtons) other.setAttribute('aria-pressed', String(other === b))
      pipeline.setSeason(next)
      dirty = true
    }
  function applyEra(next: Era) {
    for (const other of eraButtons) other.setAttribute('aria-pressed', String(other.dataset.era === next))
    pipeline.setEra(next)
    showCity.setEra(next)
    nearbyPlan.setEra(next)
    audio.era(next)
    dirty = true
  }
  for (const b of eraButtons) b.onclick = () => applyEra(b.dataset.era as Era)
  for (const b of presets)
    b.onclick = () => {
      manualHour = true
      setHour(Number(b.dataset.hour))
    }
  /** The hour of a day in fast motion, 7 to 23 o'clock in a minute and a half. */
  let lapse: number | undefined
  function runDay(on: boolean) {
    if (on === (lapse !== undefined)) return
    ui('#lapse').setAttribute('aria-pressed', String(on))
    if (on) {
      manualHour = true
      lapse = palette.time.value > 22.5 ? 7 : palette.time.value
    } else {
      const at = lapse!
      lapse = undefined
      setHour(at)
    }
  }
  ui('#lapse').onclick = () => runDay(lapse === undefined)
  function setHour(t: number) {
    if (lapse !== undefined) {
      lapse = undefined
      ui('#lapse').setAttribute('aria-pressed', 'false')
    }
    showHour(t)
    if (palette.time.value !== t) pipeline.setTime(t)
    dirty = true
  }
  function showHour(t: number) {
    slider.valueAsNumber = t
    for (const b of presets) b.setAttribute('aria-pressed', String(Number(b.dataset.hour) === t))
    ui('time').textContent =
      String(Math.floor(t)).padStart(2, '0') + ':' + String(Math.floor((t % 1) * 60 + 0.001)).padStart(2, '0')
    slider.setAttribute('aria-valuetext', ui('time').textContent! + ' Uhr')
    audio.time(t)
  }
  const rain = ui('#rain')
  rain.onclick = () => {
    const on = rain.getAttribute('aria-pressed') !== 'true'
    rain.setAttribute('aria-pressed', String(on))
    pipeline.setRain(on)
    audio.rain(on)
    dirty = true
  }
  slider.oninput = () => {
    manualHour = true
    setHour(slider.valueAsNumber)
  }
  setHour(slider.valueAsNumber)
  const rotate = (yaw: number, pitch: number) => {
    camera.rotation.y += yaw
    camera.rotation.x = T.MathUtils.clamp(camera.rotation.x + pitch, -1.564, 1.564)
    dirty = true
  }
  const zoom = (factor: number) => {
    if (guided) takeControl()
    frameApproach = false
    camera.fov = T.MathUtils.clamp(camera.fov * factor, minFov, widest(innerWidth / innerHeight))
    camera.updateProjectionMatrix()
    tip.hidden = true
    photographer.showLens(camera.fov, ui('main').hidden)
    dirty = true
  }
  canvas.onwheel = (e) => {
    e.preventDefault()
    zoom(Math.exp(0.001 * e.deltaY))
  }
  let tipTimer = 0
  const look = mouseLook(canvas, {
    focus() {
      showTime(false)
      tip.hidden = true
    },
    capture(active) {
      controls.classList.toggle('looking', active)
      if (active) {
        clearTimeout(timeout)
        controls.classList.remove('quiet')
        if (guided) takeControl()
        if (escort && !escort.riding) halt()
        frameApproach = false
      } else {
        keys.clear()
        controls.hidden = false
        wake()
      }
    },
    turn(dx, dy) {
      if (guided) takeControl()
      if (!look.locked && escort && !escort.riding) halt()
      frameApproach = false
      const sensitivity = 0.0027 * Math.min(1, Math.tan((camera.fov * Math.PI) / 360) / Math.tan(Math.PI / 6))
      rotate(-dx * sensitivity, -dy * sensitivity)
    },
    zoom: (factor) => zoom(1 / factor),
    fallback() {
      tip.textContent = 'Zum Umsehen mit gedrückter Maustaste ziehen'
      tip.hidden = false
      clearTimeout(tipTimer)
      tipTimer = window.setTimeout(() => (tip.hidden = true), 4200)
    },
  })
  function loseFocus() {
    look.release()
    keys.clear()
    pad?.release()
    if (guided) takeControl()
  }
  addEventListener('blur', loseFocus)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) loseFocus()
  })
  addEventListener('keydown', (e) => {
    if (e.altKey || e.metaKey) return
    if (dialog.open) {
      if (!e.repeat && !e.ctrlKey && e.code === 'KeyC' && !(e.target instanceof HTMLInputElement)) {
        if (ui('#atlas').hidden) panel('atlas')
        else dialog.close()
      }
      return
    }
    if (!curtain.hidden) return
    if (organSeat.organ?.key(e)) return
    if (organSeat.organ?.seated) {
      if (e.code === 'Escape') organSeat.rise()
      if (e.code !== 'KeyH') return
    }
    if (e.code === 'Tab' || e.code === 'Escape') {
      look.release()
      if (look.locked || e.code === 'Tab') return
    }
    // Keep native Space activation on focused buttons and form controls.
    const flying = fly && (e.target === canvas || e.target === document.body)
    const control = e.code === 'ControlLeft' || e.code === 'ControlRight'
    const vertical = flying && (e.code === 'Space' || control)
    if (
      vertical ||
      (flying && e.ctrlKey && /^(Arrow(Left|Right|Down|Up)|Key[WASD]|Shift(Left|Right))$/.test(e.code))
    ) {
      e.preventDefault()
      if (!e.repeat) {
        tip.hidden = true
        keys.add(e.code)
      }
      return
    }
    if (e.code === 'Space' && (e.target === canvas || e.target === document.body)) {
      e.preventDefault()
      if (!e.repeat) hop()
      return
    }
    if (e.repeat || e.ctrlKey) return
    if (e.code === 'KeyB') panel('foot')
    if (e.code === 'KeyE' && !fly && !passage.hidden) {
      action()
      return
    }
    if (e.code === 'Escape') {
      if (lowerLift.active) lowerLift.togglePause()
      else if (escort?.riding) escort.paused = !escort.paused
      else if (escort) halt()
      if (guided) takeControl()
      showTime(false)
      ui('main').hidden = false
      canvas.focus()
      return
    }
    if (e.target === slider) return
    tip.hidden = true
    if (e.code === 'KeyT') sound.click()
    if (e.code === 'KeyF') toggle()
    if (e.code === 'KeyO') {
      if (e.shiftKey) photographer.toggleGrid()
      else void photographer.photograph()
    }
    if (e.code === 'KeyM') panel()
    if (e.code === 'KeyC') return panel('atlas')
    if (e.code === 'KeyG') panel('selection')
    if (e.code === 'KeyV') {
      nearbyPlan.toggle()
      dirty = true
    }
    if (e.key.toLowerCase() === 'z') runDay(lapse === undefined)
    if (e.code === 'KeyP') step(-1)
    if (e.code === 'KeyN') step(1)
    if (e.code === 'KeyR') {
      if (streetStart.startsWith('#ug/') || sites[streetStart]) fromBelow(streetStart)
      else if (streetStart.startsWith('#karte/')) fromMap(streetStart)
      else if (streetStart) startInCity(streetStart)
      else visit(index)
    }
    if (e.code === 'KeyH') {
      ui('main').hidden = !ui('main').hidden
      canvas.focus()
    }
    if (/^(Arrow(Left|Right|Down|Up)|Key[WASDQEIJKL]|Shift(Left|Right))$/.test(e.code)) {
      if (!e.code.startsWith('Shift')) {
        if (escort?.riding) return
        if (escort) halt()
        if (guided || !['KeyW', 'ArrowUp', 'KeyS', 'ArrowDown'].includes(e.code)) takeControl()
        arrival.hidden = true
      }
      keys.add(e.code)
    }
  })
  addEventListener('keyup', (e) => keys.delete(e.code))
  const pad = touch ? walkingPad(controls, engage, hop) : undefined
  pad?.flying(fly)
  /** Hop where you stand or walk. Not in the lift, on a guided path or at the organ. */
  function hop() {
    if (fly || escort || lowerLift.active || organSeat.organ?.seated || !gait.hop()) return
    tip.hidden = true
    dirty = true
  }
  /** The thumb starts walking: same rules as for the arrow keys. */
  function engage() {
    if (escort?.riding || lowerLift.active) return
    if (escort) halt()
    takeControl()
    showTime(false)
    tip.hidden = true
    wake()
  }
  const pressed = (...list: string[]) => Number(list.some((code) => keys.has(code)))
  /** Feet back on the ground. Whoever comes down on a bench or a roof steps to the nearest free spot. */
  function touchDown() {
    if (level === gallery && upperStep(p.x, p.z, level) === null) [p.x, p.z] = offRailing(p.x, p.z)
    else if (!level && (!free(p.x, p.z, fabric.bounds) || upperStep(p.x, p.z, 0) !== 0)) {
      const spot = landingPoint(fabric.bounds, p.x, p.z)
      if (spot) [p.x, p.z] = spot
      p.y = 1.67 + elevation(p.x, p.z)
    }
  }
  function move(dt: number) {
    rotate(dt * (pressed('KeyJ') - pressed('KeyL')), dt * (pressed('KeyI') - pressed('KeyK')))
    const yaw = camera.rotation.y
    const { thumb } = pad ?? { thumb: { side: 0, forward: 0, climb: 0 } }
    const side = pressed('KeyD', 'ArrowRight') - pressed('KeyA', 'ArrowLeft') + thumb.side
    const fwd = guided ? 1 : pressed('KeyW', 'ArrowUp') - pressed('KeyS', 'ArrowDown') + thumb.forward
    const vertical = fly ? pressed('Space', 'KeyE') - pressed('ControlLeft', 'ControlRight', 'KeyQ') + thumb.climb : 0
    const walkingSpeed = guided ? Math.min(2.32, 0.36 + elapsed * 2, Math.sqrt(4 * Math.max(0, p.x))) : 4.5
    const speed =
      (dt * (fly ? 11 : walkingSpeed) * (pressed('ShiftLeft', 'ShiftRight') || Math.hypot(thumb.side, thumb.forward) > 0.98 ? (fly ? 3 : 2.5) : 1)) /
      Math.max(1, Math.hypot(side, fwd, vertical))
    const dx = guided ? -Math.min(p.x, speed) : (side * Math.cos(yaw) - fwd * Math.sin(yaw)) * speed,
      dz = guided ? 0 : (-fwd * Math.cos(yaw) - side * Math.sin(yaw)) * speed
    if (fly) {
      const x = p.x + dx,
        z = p.z + dz
      p.set(x, T.MathUtils.clamp(p.y + vertical * speed, elevation(x, z) + 1, 900), z)
    } else {
      const before = p.x
      // In the air railings can be cleared, and the open floor differs from walking.
      const railed = level === gallery || level > bridge
      const aloft = gait.airborne && (railed || (!level && gait.lift > 0.3))
      const [x, z, next] = aloft
        ? leap(p.x, p.z, dx, dz, fabric.bounds, level, gait.lift)
        : slide(p.x, p.z, dx, dz, fabric.bounds, level)
      if (railed && aloft && !next) gait.drop(level)
      p.set(x, next + 1.67 + elevation(x, z), z)
      const previous = level
      level = next
      if (level < 0 || previous < 0) {
        takeControl()
        const name = level < 0 ? belowName(x, z, level) : 'Basilika · Kryptazugang'
        if (currentRawTitle !== name) markLocation(name)
        ui('#number').textContent =
          level < 0 ? uiText().underground + ' · ' + Math.round(level) + ' m' : uiText().freeExplore
        dirty = true
        return
      }
      if (frameApproach) followApproach(x)
      if (guided) {
        elapsed += dt
        if (x <= 0.001 || (dx < 0 && Math.abs(x - before) < 1e-6)) takeControl()
      }
      if (!walk && Math.abs(z + 60) < 4) {
        if (index === 7 && before >= 28.9 && x < 28.9) {
          ui('#sculpture').hidden = true
          markLocation('Querschiff')
        }
        if (index === 7 && before >= 7.5 && x < 7.5) {
          index = 2
          markLocation(route[2][0], 2)
        }
        if ((index === 2 || index === 7) && before < 30.9 && x >= 30.9) {
          index = 7
          markLocation(route[7][0], 7)
        }
      }
      if (frameApproach && x <= 0) frameApproach = false
    }
  }
  // Frames left until a picture without wind and water has settled.
  let settling = 0
  const seen = { position: new T.Vector3(), turn: new T.Quaternion(), rest: 0, time: 0, count: 0, pauses: 0 }
  let last = performance.now()
  let strain = 0
  // Judge the speed over a second of undisturbed frames.
  function pace(dt: number) {
    if (dt > 0.069) {
      // A single pause means a hidden tab or a jump. Several in a row mean
      // that the picture is far too large for this device.
      if (++seen.pauses < 5) return
      if (pipeline.adapt(100)) dirty = true
      seen.time = seen.count = seen.pauses = 0
      return
    }
    seen.time += dt
    if (++seen.count < 60) return
    if (pipeline.adapt((1000 * seen.time) / seen.count)) dirty = true
    // Two minutes of making do say more than any test.
    if (pipeline.strained && ++strain === 60) overstrained()
    seen.time = seen.count = seen.pauses = 0
  }
  // A photograph: twice as fine as the screen, saved as a file, plus focal length and thirds grid.
  const photographer = createPhotographer({
    controls,
    shutter: ui<HTMLButtonElement>('#photo'),
    hint: landingHint,
    gridButton: ui<HTMLButtonElement>('#grid-toggle'),
    placeName: () => ui('h1').textContent!,
    clockTime: () => ui('#clock time').textContent!,
    clearKeys: () => keys.clear(),
    isBusy: () => lowerLift.active,
    capture: (width, samples) => pipeline.photograph(width, samples),
    restore: () => pipeline.resize(),
    onDone() {
      seen.time = seen.count = seen.pauses = 0
      dirty = true
    },
    toast: (key) => ({ capturing: uiText().photoCapturing, saved: uiText().photoSaved, failed: uiText().photoFailed })[key],
  })
  ui('#grid-toggle').onclick = () => photographer.toggleGrid()
  ui('#photo').onclick = () => {
    void photographer.photograph()
    canvas.focus()
  }
  function frame(now: number) {
    if (photographer.posing) {
      last = now
      requestAnimationFrame(frame)
      return
    }
    // Two of three pictures would come late. Every second one, evenly, looks calmer.
    if (pipeline.even && now - last < 26) {
      requestAnimationFrame(frame)
      return
    }
    const dt = Math.min((now - last) / 1000, 0.07)
    const x = p.x,
      z = p.z
    if (lowerLift.active) level = lowerLift.rideDown(dt, level, !!pressed('ShiftLeft', 'ShiftRight'), look.locked)
    else if (escort) {
      if (!dialog.open && !escort.paused) {
        level = escort.advance(
          camera,
          level,
          dt,
          !!pressed('ShiftLeft', 'ShiftRight'),
          reducedMotion.matches,
          look.locked,
        )
        dirty = true
        if (escort.done) {
          const d = goal!
          escort = undefined
          goal = undefined
          index = d.index
          streetStart = d.street ?? ''
          markLocation(d.name)
          if (streetStart)
            ui('#number').textContent =
              level < 0 ? uiText().underground + ' · ' + level + ' m' : uiText().freeExplore
          wake()
        }
      }
    } else if (keys.size || guided || pad?.active) move(dt)
    if (dirty || escort) showPassage()
    if (lapse !== undefined && !dialog.open) {
      lapse += dt * 0.178
      if (lapse >= 23) runDay(false)
      else {
        pipeline.glide(lapse)
        showHour(lapse)
        dirty = true
      }
    }
    const hopping = gait.airborne
    if (!fly && gait.advance(Math.hypot(p.x - x, p.z - z), dt, audio.step) && (hopping || !reducedMotion.matches))
      dirty = true
    if (hopping && !gait.airborne) touchDown()
    organSeat.welcome()
    last = now
    if (pipeline.organ.advance(dt)) dirty = true
    if (dirty) {
      organSeat.organ?.follow()
      nearbyPlan.follow(p.x, p.z, camera.rotation.y, level)
    }
    const still = reducedMotion.matches
    if (dirty) {
      settling = 40
      seen.rest = 0
    }
    const covered = dialog.open || curtain.classList.contains('ready')
    const undergroundStill = !fly && level < 0 && p.y < -2
    const longIdle = seen.rest > 45 && lapse === undefined && !organSeat.organ?.playing
    const animate = !still && !covered && !undergroundStill && !longIdle
    if (dirty || animate || (!dialog.open && settling > 0)) {
      if (dirty) {
        fabric.updateDetails(p, camera.fov, pipeline.detail)
        audio.follow()
      }
      // Do not blend two places after a jump on the map or in the menus.
      if (seen.position.distanceTo(p) > 4) pipeline.cut()
      // Half a second without a step or a turn: time for every pixel.
      const stopped = !gait.airborne && seen.position.distanceTo(p) < 0.002 && seen.turn.angleTo(camera.quaternion) < 0.0005
      seen.rest = stopped && lapse === undefined ? seen.rest + dt : 0
      const resting = pipeline.rest(seen.rest > 0.5)
      seen.position.copy(p)
      seen.turn.copy(camera.quaternion)
      const draw = () => pipeline.live(still ? 0 : now / 1000)
      if (fly || (still && !gait.airborne)) draw()
      else gait.draw(camera, draw)
      dirty = false
      settling--
      if (resting) seen.time = seen.count = seen.pauses = 0
      else pace(dt)
    }
    requestAnimationFrame(frame)
  }
  const resize = () => {
    if (photographer.posing) return
    pipeline.resize()
    dirty = true
  }
  addEventListener('resize', resize)
  resize()
  try {
    if (localStorage.getItem('bild') === 'fluid') choosePicture(false)
  } catch {}
  function startInCity(hash: string) {
    const [name, x, z, target, hour] = cityStarts[hash]
    setHour(hour)
    visit(11)
    streetStart = hash
    p.set(x, 1.67 + elevation(x, z), z)
    camera.lookAt(...target)
    setFlight(false)
    markLocation(name)
    ui('#number').textContent = uiText().freeExplore
    tip.hidden = true
  }
  function fromMap(hash: string) {
    const point = /^#karte\/(-?\d{1,5}(?:\.\d+)?)\/(-?\d{1,5}(?:\.\d+)?)$/.exec(hash)
    if (!point) return false
    const safe = landingPoint(fabric.bounds, Number(point[1]), Number(point[2]))
    if (!safe) return false
    const [x, z] = safe
    const yaw = streetHeading(fabric.bounds, x, z, camera.rotation.y)
    visit(11)
    streetStart = hash
    p.set(x, 1.67 + elevation(x, z), z)
    camera.rotation.set(-0.055, yaw, 0, 'YXZ')
    setFlight(false)
    markLocation(outdoors())
    ui('#number').textContent = uiText().freeExplore
    tip.hidden = true
    return true
  }
  function fromBelow(hash: string) {
    const site = sites[hash]
    const custom = /^#ug\/(10|18)\/(-?[\d.]+)\/(-?[\d.]+)$/.exec(hash)
    if (!site && !custom) return false
    const depth = site ? site[1] : -Number(custom![1])
    const safe = site ? site[2] : lowerLanding(Number(custom![2]), Number(custom![3]), depth)
    if (!safe) return false
    const [x, z] = safe
    visit(11)
    streetStart = hash
    setFlight(false)
    level = depth
    p.set(x, depth + 1.67, z)
    if (site) camera.lookAt(...site[3])
    else camera.rotation.set(-0.09, 0, 0, 'YXZ')
    markLocation(site ? site[0] : belowName(x, z, level))
    ui('#number').textContent = uiText().underground + ' · ' + depth + ' m'
    tip.hidden = true
    return true
  }
  function openLink() {
    if (location.hash === '#orgel') {
      setHour(11)
      visit(3)
      takeControl()
      p.set(desk.x + 2.1, 1.67, desk.z + 1.7)
      camera.lookAt(-4.3, 2.9, -82)
      tip.hidden = true
      organSeat.sit()
      return
    }
    if (location.hash === '#stadtkarte') {
      // The start screen already shows the map.
      if (!curtain.hidden) visit(7)
      else panel('atlas')
      return
    }
    manualHour = false
    walk = undefined
    const place = /^#ort\/(\d+)$/.exec(location.hash)
    if (place && route[Number(place[1]) - 1]) return freeVisit(Number(place[1]) - 1)
    const group = portalLinks.indexOf(location.hash)
    const study = studies[location.hash]
    if (location.hash === '#untergrund') {
      fromBelow('#krypta')
      if (curtain.hidden) panel('atlas')
      return
    }
    if (fromBelow(location.hash) || fromMap(location.hash)) return
    if (cityStarts[location.hash]) startInCity(location.hash)
    else if (location.hash === '#stufen' || location.hash === '#weststufen') {
      const side = location.hash === '#stufen' ? 1 : -1
      const [x, z] = stairTrack(bridge - 0.35, side)
      visit(13)
      p.set(x, bridge + 1.32, z)
      camera.lookAt(side * 26.41, bridge - 0.13, -60.31)
      setFlight(false)
      markLocation('Glockenbrücke · Treppenaustritt')
    } else if (location.hash === '#turm' || location.hash === '#westturm') {
      const east = location.hash === '#turm'
      setHour(east ? 8 : 16.5)
      visit(3)
      p.set(east ? liftX : -liftX, 1.67, liftZ - 4.05)
      camera.lookAt(p.x, 1.49, liftZ)
      markLocation(east ? 'Aufzug · Geburt' : 'Aufzug · Passion')
      tip.hidden = true
    } else if (study) {
      const [station, [name, eye, target], lens, hour] = study
      if (location.hash === '#paternoster' || location.hash === '#credo') applyEra('complete')
      setHour(hour)
      visit(station)
      takeControl()
      p.set(...eye)
      camera.lookAt(...target)
      camera.fov = lens
      camera.updateProjectionMatrix()
      setFlight(Math.abs(p.y - 1.67) > 0.001)
      markLocation(name)
      tip.hidden = true
    } else if (group !== -1) {
      setHour(7.5)
      visit(7, 1, group)
      tip.hidden = true
    } else {
      setHour(8)
      visit(7)
      const marker = viewpoints.find(([name]) => location.hash === '#' + name)
      if (marker && marker[1] !== 64) {
        const x = marker[1]
        const pose = approach(x)
        p.set(x, 1.67, -60)
        camera.rotation.set(pose.pitch, pose.yaw, 0, 'YXZ')
        camera.fov = natural(pose.fov, innerWidth / innerHeight)
        camera.updateProjectionMatrix()
        tip.hidden = true
        if (x === 0) {
          index = 2
          takeControl()
          markLocation(route[2][0], 2)
        } else if (x < 28.9) markLocation('Querschiff')
        else markLocation(x < 36 ? 'Schwelle' : 'Mittelportal')
      }
    }
  }
  const openDirectory = directory(
    (i) => {
      freeVisit(i)
      arrive()
    },
    (hash) => {
      history.replaceState(null, '', hash)
      openLink()
      arrive()
    },
    guideTo,
  )
  addEventListener('hashchange', openLink)
  openLink()
  pipeline.onChange(() => (dirty = true))
  await programs.ready()
  loading.built(0.85)
  await breathe()
  let lit = 0
  for (const _ of pipeline.relight()) {
    loading.built(0.85 + 0.03 * ++lit)
    await breathe()
  }
  // A phone should not have to draw every distant ornament in full, even for a moment.
  if (light) await pipeline.simplified
  frame(performance.now())
  // The first picture of a new visit takes longest. Keep the curtain down until it is there.
  await pipeline.settled()
  loading.finish()
  curtain.append(mapSection)
  curtain.classList.add('ready')
  const langSelect = ui<HTMLSelectElement>('#lang')
  const startLangButtons = document.querySelectorAll<HTMLButtonElement>('#start-lang button')
  function applyLang(lang: Lang) {
    const d = dict(lang)
    const u = d.ui
    langSelect.value = lang
    for (const b of startLangButtons) b.setAttribute('aria-pressed', String(b.dataset.lang === lang))
    ui('aside small').textContent = u.curtainSub
    if (!curtain.classList.contains('ready')) status.textContent = u.curtainLoading
    start.textContent = u.start
    ui('#choose').textContent = u.choose
    enter.innerHTML = (guided ? u.stopEsc : u.enter + ' <span aria-hidden="true">↑</span>')
    ui('#reliefs').textContent = u.reliefs
    ui('#onfoot').textContent = u.onfoot
    ui('#hope').textContent = u.hope
    ui('#birth').textContent = u.birth
    ui('#faith').textContent = u.faith
    ui('#street').textContent = u.street
    ui('#group').textContent = u.group
    ui('#closeup').textContent = u.closeup
    ui('label[for="hour"]').textContent = u.timeLabel
    ui('#sun [data-hour="7.5"]').textContent = u.morning
    ui('#sun [data-hour="12"]').textContent = u.noon
    ui('#sun [data-hour="16.5"]').textContent = u.evening
    ui('#sun [data-hour="21"]').textContent = u.night
    ui('#lapse').textContent = u.lapse
    ui('#rain').textContent = u.rain
    ui('#sun [data-season="rundgang"]').textContent = u.seasonRundgang
    ui('#sun [data-season="winter"]').textContent = u.seasonWinter
    ui('#sun [data-season="equinox"]').textContent = u.seasonEquinox
    ui('#sun [data-season="sommer"]').textContent = u.seasonSommer
    ui('#sun [data-era="2026"]').textContent = u.era2026
    ui('#sun [data-era="complete"]').textContent = u.eraComplete
    ui('#menu').lastChild!.textContent = u.menu
    ui('#walks').lastChild!.textContent = u.walks
    ui('#leave').setAttribute('aria-label', u.leaveAria)
    ui('#mode span').textContent = fly ? u.flyMode : u.walkMode
    back.setAttribute('aria-label', u.backAria)
    ui('#open-atlas').setAttribute('aria-label', u.map)
    ui('#show-map').lastChild!.textContent = u.map
    ui('#directions').lastChild!.textContent = u.directions
    ui('#find-place').setAttribute('placeholder', u.searchPlaceholder)
    ui('#find-place').setAttribute('aria-label', u.searchPlaceholder)
    ui('#areas-back').textContent = u.areasBack
    ui('#more summary').firstChild!.textContent = u.details + ' '
    ui('#no-match').textContent = u.noMatch
    ui('#places small').textContent = u.placesSub
    ui('#places h2').textContent = u.placesTitle
    ui('#atlas header small').textContent = u.atlasSub
    ui('#selection > small').textContent = u.selectionSub
    ui('#selection h2').textContent = u.selectionTitle
    ui('#selection > p').textContent = u.selectionIntro
    ui('#all-places').textContent = u.allPlaces + ' \u00a0 →'
    ui('#foot small').textContent = u.footSub
    ui('#foot h2').textContent = u.footTitle
    ui('#all').textContent = u.footLink
    ui('#instructions small').textContent = u.instrSub
    ui('#instructions h2').textContent = u.instrTitle
    ui('#instructions > p').textContent = u.instrIntro
    ui('#picture button[value="sharp"]').innerHTML = `<b>${u.sharpTitle}</b>${u.sharpDesc}`
    ui('#picture button[value="fluid"]').innerHTML = `<b>${u.fluidTitle}</b>${u.fluidDesc}`
    ui('#langs span').textContent = u.langLabel
    ui('#tiers span').textContent = u.tierLabel
    tierChoice.options[0].text = chosen() ? u.tierAuto : u.tierAuto + ' (' + tier + ')'
    ui('#grid-toggle').textContent = u.gridToggle
    ui('#tip .for-mouse').textContent = u.tipMouse
    ui('#tip .for-touch').textContent = u.tipTouch
    ui('#look-tip').textContent = u.lookTip
    sound.title = sound.getAttribute('aria-pressed') === 'true' ? u.soundOffTitle : u.soundTitle
    ui('#photo').title = u.photoTitle
    for (const [i, card] of walkCards.entries()) {
      const w = d.walks[i]
      card.querySelector('strong')!.textContent = w.title
      card.querySelector('span')!.childNodes[2].textContent = w.description
      card.querySelector('.start')!.firstChild!.textContent = u.startWalk + ' '
    }
    for (const { b, d: dest } of targetButtons) b.textContent = tr(dest.name)
    showStop()
    if (level < 0) ui('#number').textContent = u.underground + ' · ' + Math.round(level) + ' m'
    else if (streetStart && !walk) ui('#number').textContent = u.freeExplore
    showPassage()
    ui('h1').textContent = currentStation >= 0 ? stationTitle(currentStation) : tr(currentRawTitle)
  }
  for (const b of startLangButtons) b.onclick = () => setLang(b.dataset.lang as Lang)
  langSelect.onchange = () => setLang(langSelect.value as Lang)
  onLangChange(applyLang)
  if (getLang() !== 'de') applyLang(getLang())
  start.hidden = ui('#choose').hidden = ui('#start-lang').hidden = mapSection.hidden = false
  showCity(p.x, p.z, camera.rotation.y, level)
  start.focus()
  // Behind the start screen there is time to fetch what stands behind the visitor.
  const quiet = async () => {
    while (curtain.hidden && !dialog.open && seen.rest < 1.5) await new Promise((next) => setTimeout(next, 400))
  }
  const surroundings = (async () => {
    for (const _ of pipeline.lookAround()) {
      await pipeline.settled()
      await breathe()
      if (curtain.hidden) break
    }
  })()
  const { dataset } = document.documentElement
  Promise.all([pipeline.simplified, surroundings])
    .then(() =>
      refine(async (texture, image) => {
        await pipeline.refresh(texture, image, () => new Promise(requestAnimationFrame))
        dirty = true
      }),
    )
    // Without the full scans the visit goes on with the smaller ones.
    .catch(console.warn)
    .finally(() => {
      close()
      dataset.complete = ''
      // Phones translate the night only if somebody asks for it.
      // Translating holds up the picture, so wait until nobody is moving.
      if (!light) {
        void quiet().then(() => pipeline.prepareNight())
        setTimeout(() => pipeline.warmUnderground(), 800)
      }
      if (light) for (const wait of [1500, 20000, 60000]) setTimeout(() => void pipeline.release(), wait)
    })
}
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault()
  ui('aside').hidden = false
  ui('aside').classList.remove('ready')
  status.textContent = 'Grafik wird wiederhergestellt…'
})
canvas.addEventListener('webglcontextrestored', () => location.reload())
open().catch((err) => {
  console.error(err)
  status.textContent = 'Laden fehlgeschlagen. WebGL 2 und Verbindung prüfen.'
  const retry = document.createElement('button')
  retry.textContent = 'Erneut versuchen'
  retry.onclick = () => location.reload()
  ui('aside').append(retry)
})
