import { files } from './preload'
import controlsMarkup from './controls.html?raw'
import { buildingHistory, historyLabel } from './buildingHistory'
import { Escort, fastFactor } from './escort'
import { bookmarkLink, bookmarks, viewInfo, type Bookmark, type View } from './bookmarks'
import { sights } from './sights'
import { directory } from './directory'
import { mouseLook } from './look'
import { pathPreview } from './pathPreview'
import { journey, type Leg, tower, destinations, type Destination } from './directions'
import { porch } from './crust'
import { liftX, liftZ, stairTrack } from './ascent'
import { filmCaption } from './filmCaptions'
import { tourFilm } from './tourFilm'
import { tourPlayback } from './tourPlayback'
import { narration } from './narration'
import { acoustics } from './sound'
import { Gait } from './footfall'
import { approach, firstLens, viewpoints } from './approach'
import { walkProgress } from './walkProgress'
import { parseWalk, walks, type Walk } from './walks'
import * as T from 'three'
import { site, breathe } from './site'
import { buildInSlices } from './build'
import { instructions } from './instructions'
import { frameTimer } from './pace'
import { mapLink, lens } from './visitSpace'
import { light, overstrained, selectedTier, tier, tiers, touch } from './quality'
import { walkingPad } from './touch'
import { buildEnvironment, engine, preparePrograms } from './engine/render'
import { bridge, floorBelow, gallery, landing, offRailing, upperStep } from './levels'
import { elevation, onLand } from './land'
import { walkMap } from './walkMap'
import { atlas, minimap } from './atlas'
import { lowerGoals, sites, lowerLanding, belowName, portalZ } from './below'
import { landingPoint, streetHeading } from './teleport'
import { desk, seat } from './organ/layout'
import { natural, widest } from './approach'
import { route, beyond, free, leap, slide, studies, cityStarts, minFov } from './route'
import { createLowerLift } from './lowerLift'
import { createOrganSeat } from './organSeat'
import { lightCompare } from './lightCompare'
import { createPhotographer } from './photograph'
import { solarChart } from './solarChart'
import type { Season } from './daylight'
import type { Era } from './ground'
import { dict, getLang, onLangChange, setLang, stationTitle, tr, uiText, type Lang } from './i18n'
import { canvas, choices, curtain, lifetime, lighting, linkGallery, loading, ui } from './landing'

document.documentElement.classList.toggle('touch', touch)
export async function open(quick?: import('./quickWalk').QuickVisit) {
  curtain.insertAdjacentHTML('beforebegin', controlsMarkup)
  const progressive = !!quick
  const camera = new T.PerspectiveCamera(72, 1, 0.09, 1100)
  camera.rotation.order = 'YXZ'
  // The graphics driver compiles while the scans load and the building goes up.
  const programs = preparePrograms(canvas)
  const { scene, palette, fabric, field, refine, fullSky, fullEntrance, close } = await site(loading, lifetime.signal, files)
  if (lifetime.signal.aborted) {
    close()
    return
  }
  lighting()
  loading.built(0.7)
  await breathe()
  const environment = await buildInSlices(buildEnvironment(fabric.bounds, palette), lifetime.signal)
  const pipeline = engine(canvas, scene, camera, palette, field, fabric.bounds, programs, environment)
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
  type Tour = Walk | { recent: true; stops: { place: number | string }[] } | { stops: Bookmark[]; name?: string }
  let walk: Tour | undefined
  let stop = 0
  const back = ui<HTMLButtonElement>('#back')
  const next = ui<HTMLButtonElement>('#next')
  const locationLabel = ui('#number')
  function showLevel() {
    if (walk) return
    const u = uiText()
    const label = level < 0 ? u.underground + ' · ' + Math.round(level) + ' m' : u.freeExplore
    // This is a live region. Announce each metre once, even while walking.
    if (locationLabel.textContent !== label) locationLabel.textContent = label
  }
  const reader = narration(lifetime.signal, () => showHint(uiText().noVoice, 4000))
  const playback = tourPlayback(lifetime.signal, () => reader.speaking, restart => {
    goToStop(restart ? 0 : stop + 1)
    wake()
  })
  const steps = ui('#steps')
  const progress = walkProgress()
  let displayedWalk: Tour | undefined
  let displayedLanguage: Lang | undefined
  let restoringStop = false
  function stopTitle(place: number | string) {
    return typeof place === 'number' ? stationTitle(place) : tr(sites[place]?.[0] ?? studies[place][1][0])
  }
  function showStop() {
    if (restoringStop) return
    const u = uiText()
    const end = !!walk && stop === walk.stops.length - 1
    const walkIdx = walk && 'cover' in walk ? walks.indexOf(walk) : -1
    const walkData = walkIdx >= 0 ? dict().walks[walkIdx] : undefined
    const tourName = walk && 'name' in walk ? walk.name : undefined
    const replay = walk && 'recent' in walk ? walk : undefined
    const title = replay ? u.recentPlaces : walkData?.title ?? u.myTour
    locationLabel.textContent = walk
      ? title + '  /  ' + (stop + 1) + ' ' + u.of + ' ' + walk.stops.length
      : u.freeExplore
    playback.update(!!walkData, end)
    if (walk && 'cover' in walk && walkData) {
      reader.update(stopTitle(walk.stops[stop].place) + '. ' + walkData.notes[stop])
    } else reader.update()
    ui('#leave').hidden = !walk
    ui('#observation').hidden = !walk
    controls.classList.toggle('walking', !!walk)
    controls.classList.toggle('personal', !!walk && !walkData)
    if (walk) {
      const view = walk.stops[stop]
      ui('#observation p').textContent = 'link' in view
        ? [tourName, view.label, viewInfo(view).details].filter(Boolean).join(' · ')
        : replay
          ? end ? u.finish : u.nextAria + ' · ' + stopTitle(replay.stops[stop + 1].place)
          : walkData!.notes[stop]
      if (displayedWalk !== walk || displayedLanguage !== getLang()) {
        displayedWalk = walk
        displayedLanguage = getLang()
        steps.setAttribute('aria-label', tourName || title)
        steps.replaceChildren(...walk.stops.map((station, i) => {
          const b = document.createElement('button')
          if ('place' in station) {
            b.title = stopTitle(station.place)
          } else b.title = viewInfo(station).label
          b.setAttribute('aria-label', b.title)
          b.onclick = () => goToStop(i)
          return b
        }))
      }
      for (const [i, button] of steps.querySelectorAll('button').entries()) {
        if (button.getAttribute('aria-current') === String(i === stop)) continue
        button.setAttribute('aria-current', String(i === stop))
        button.tabIndex = i === stop ? 0 : -1
      }
    }
    back.disabled = !!walk && stop === 0
    next.classList.toggle('finish', !!end)
    next.textContent = end ? u.finish : '→'
    next.setAttribute('aria-label', end ? u.finishAria : u.nextAria)
  }
  // Pointer events can arrive much faster than frames. Only move the deadline
  // until the controls actually need to change visibility.
  let quietAt = Infinity
  function wake() {
    if (!curtain.hidden || document.pointerLockElement === canvas) return
    if (quietAt === Infinity) controls.classList.remove('quiet')
    quietAt = performance.now() + (walk ? 12500 : 5200)
  }
  const idleAfter = light ? (touch ? 4 : 8) : 45
  function activity() {
    if (seen.rest > idleAfter) {
      seen.rest = 0
      dirty = true
    }
    wake()
  }
  for (const event of ['pointerdown', 'pointermove', 'wheel', 'keydown', 'focusin', 'click'])
    addEventListener(event, activity, { passive: true })
  const p = camera.position
  let streetStart = ''
  const landingHint = ui('#landing-hint')
  const sightMessage = ui('#sight-message')
  let hintTimer = 0
  function hideHint() {
    clearTimeout(hintTimer)
    landingHint.hidden = sightMessage.hidden = true
  }
  function showHint(text: string, duration: number) {
    hideHint()
    const hint = ui('#sight-optics').hidden ? landingHint : sightMessage
    hint.textContent = text
    hint.hidden = false
    hintTimer = window.setTimeout(hideHint, duration)
  }
  lifetime.signal.addEventListener('abort', hideHint, { once: true })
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
      showLevel()
    },
  })
  function labelFlight() {
    const u = uiText()
    ui('#mode span').textContent = fly ? u.flyMode : u.walkMode
    ui('#mode').title = fly ? u.flightHint : u.walkHint
    ui('#mode').setAttribute('aria-label', u.flightMode)
    ui('#mode').setAttribute('aria-pressed', String(fly))
  }
  const setFlight = (flight: boolean, falling = false) => {
    hideHint()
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
    labelFlight()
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
  const motion = ui<HTMLSelectElement>('#motion')
  const motionKey = 'sagrada.motion.v1'
  let steadyCamera = false, reducedScene = false
  try {
    const saved = localStorage.getItem(motionKey)
    if (saved === 'steady' || saved === 'reduced') motion.value = saved
  } catch { /* Storage is optional. */ }
  function labelMotion() {
    const u = uiText()
    ui('#motions span').textContent = u.motionLabel
    motion.options[0].textContent = u.motionSystem
    motion.options[1].textContent = u.motionSteady
    motion.options[2].textContent = u.motionReduced
    ui('#motion-help').textContent = reducedScene ? u.motionReducedHelp : steadyCamera ? u.motionSteadyHelp : u.motionFullHelp
  }
  const film = tourFilm(camera, lifetime.signal, {
    steady: () => steadyCamera,
    visit(trip, i) {
      walk = trip
      goToStop(i)
      controls.hidden = true
      canvas.inert = true
      frameApproach = false
      pipeline.cut()
      dirty = true
      return {
        name: dict().walks[walks.indexOf(trip)].title,
        title: stopTitle(trip.stops[i].place),
        note: filmCaption(trip.stops[i].place) ?? '',
      }
    },
    redraw() { dirty = true },
    restore() {
      controls.hidden = false
      canvas.inert = false
      pipeline.cut()
      dirty = true
      wake()
      steps.querySelector<HTMLButtonElement>('[aria-current=true]')?.focus({ preventScroll: true })
    },
  })
  function updateMotion() {
    reducedScene = reducedMotion.matches || motion.value === 'reduced'
    steadyCamera = reducedScene || motion.value === 'steady'
    if (steadyCamera) frameApproach = false
    document.documentElement.classList.toggle('steady-camera', steadyCamera)
    labelMotion()
    film.motionChanged()
    pipeline.cut()
    dirty = true
  }
  motion.onchange = () => {
    updateMotion()
    try { localStorage.setItem(motionKey, motion.value) } catch { /* Keep the in-memory choice. */ }
  }
  reducedMotion.addEventListener('change', updateMotion, { signal: lifetime.signal })
  updateMotion()

  function takeControl() {
    if (guided) {
      arrival.classList.remove('travelling')
      enter.title = uiText().enterTitle
      enter.innerHTML = uiText().enter + ' <span aria-hidden="true">↑</span>'
    }
    guided = false
    frameApproach = false
    if (!arrival.hidden) arrival.hidden = true
  }
  // Keep the standard station framing responsive to device rotation. A manual
  // zoom, a camera path or a detail view owns its own vertical field of view.
  function stationFov(station: number) {
    if (innerWidth >= innerHeight) return natural(firstLens.fov, innerWidth / innerHeight)
    if (station === 7) return 84
    if (station === 8) return 86
    return station === 0 ? 61 : 72
  }
  let automaticStation: number | undefined
  let initialPitch = firstLens.pitch,
    initialYaw = firstLens.yaw,
    initialLens = stationFov(7)
  function followApproach(x: number) {
    automaticStation = undefined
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
    // A detail first places the camera at its host station. Count only the
    // final location, and never credit an escorted walk before arrival.
    if (curtain.hidden && !escort) queueMicrotask(() => {
      if (currentRawTitle === title) places.discover(title, !walk || !('recent' in walk))
    })
    currentRawTitle = title
    currentStation = station
    ui('h1').textContent = station >= 0 ? stationTitle(station) : tr(title)
    showStop()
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
  const passageLabel = ui('#passage-label')
  const remaining = ui('#remaining')
  let lastPercent = -1, lastMetres = -1, lastSeconds = -1, lastLang = ''
  function showProgress(route: Escort) {
    const { metres, seconds } = route.remaining
    const distance = Math.max(0, Math.ceil(metres))
    const time = Math.max(0, Math.ceil(seconds / (pressed('ShiftLeft', 'ShiftRight') ? fastFactor : 1)))
    const percent = route.totalSeconds ? Math.round(100 * (1 - seconds / route.totalSeconds)) : 100
    if (percent !== lastPercent) {
      passage.style.setProperty('--travelled', percent + '%')
      lastPercent = percent
    }
    if (distance !== lastMetres || time !== lastSeconds || lastLang !== getLang()) {
      const clock = Math.floor(time / 60) + ':' + String(time % 60).padStart(2, '0')
      remaining.textContent = uiText().remaining + ' ' + distance + ' m · ≈ ' + clock
      lastMetres = distance
      lastSeconds = time
      lastLang = getLang()
    }
    if (remaining.hidden) remaining.hidden = false
  }
  function clearRoute() {
    escort = undefined
    goal = undefined
    remaining.hidden = true
    remaining.textContent = ''
    lastMetres = -1
    nearbyPlan.setRoute([])
  }
  function labelPassage(text: string) {
    const label = hint(text)
    if (passage.hidden !== !label) passage.hidden = !label
    if (label && passageLabel.textContent !== label) passageLabel.textContent = label
  }
  function showPassage() {
    const organ = organSeat.organ
    if (organ?.seated) {
      // A jump by menu or link leaves the bench behind.
      if (Math.hypot(p.x - seat.x, p.y - seat.y, p.z - seat.z) > 0.01) organSeat.rise(false)
      else return
    }
    const u = uiText()
    if (!lowerLift.active && !escort && (organSeat.byOrgan() || (organ?.playing && !nearby()))) {
      labelPassage(
        organSeat.byOrgan() ? u.playOrgan + '  ·  E' : '♪ ' + organ!.title + '  ·  ' + u.stop,
      )
      return
    }
    const lift = lowerLift.shaftHere(level)
    if (lowerLift.active || (!escort && !fly && lift >= 0)) {
      const text = lowerLift.active
        ? lowerLift.paused
          ? u.continueRide + ' · E'
          : u.liftUp60.split('↑')[0].trim() + '   ' + Math.round(level) + ' m   ·   ' + u.pause
        : level < 0
          ? u.liftUpSurface + ' · E'
          : lift === 2
            ? u.liftDownMetro + ' · E'
            : u.liftDownCrypt + ' · E'
      labelPassage(text)
      return
    }
    if (escort) showProgress(escort)
    const offer = escort ? undefined : nearby()
    labelPassage(escort?.riding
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
  }
  function halt() {
    lowerLift.halt()
    if (escort && goal) {
      markLocation(level > 0 ? (Math.abs(p.x) > 23 ? 'Glockenturm' : 'Wendeltreppe') : 'Freie Erkundung')
    }
    if (escort) {
      escort.stop()
      clearRoute()
    }
    gait.reset()
    dirty = true
    passage.hidden = true
  }
  const preview = pathPreview()
  function guideTo(dest: Destination, button?: HTMLButtonElement) {
    if (fly || escort?.riding || lowerLift.active) return
    const legs = journey([p.x, p.z], level, dest, fabric.bounds)
    if (!legs) {
      panel('foot')
      ui('#explain').textContent = uiText().footNoRoom
      return
    }
    if (button && preview.enabled) {
      preview.show(dest, [p.x, p.z], level, legs, button, () => startJourney(dest, legs))
      return
    }
    startJourney(dest, legs)
  }
  function startJourney(dest: Destination, legs: Leg[]) {
    takeControl()
    if (walk && location.hash.startsWith('#rundgang/')) rememberPlace(streetStart || '#ort/' + (index + 1))
    walk = undefined
    ui('#sculpture').hidden = true
    dialog.close()
    keys.clear()
    canvas.focus()
    tip.hidden = true
    goal = dest
    const origin = { x: p.x, z: p.z, h: level }
    escort = new Escort(legs, pipeline.setLift, origin)
    nearbyPlan.setRoute([origin, ...legs])
    markLocation(dest.name)
    locationLabel.textContent = uiText().onFootSub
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
  const targetButtons = [...destinations, ...lowerGoals].map((d) => {
    const b = document.createElement('button')
    b.textContent = tr(d.name)
    b.onclick = () => guideTo(d, b)
    ui('#targets').append(b)
    return { b, d }
  })

  const distances = [ui('#street'), ui('#group'), ui('#closeup')]
  const groups = [ui('#hope'), ui('#birth'), ui('#faith')]
  const portalSubjects = ['Flucht nach Ägypten', 'Geburt Jesu', 'Maria und Elisabeth']
  const portalLinks = ['#hoffnungsportal', '#geburtsportal', '#glaubensportal']
  let subject = 1,
    range = 0
  const visit = (next: number, detail = 0, group = 1, street = '') => {
    look.release()
    halt()
    takeControl()
    index = (next + route.length) % route.length
    streetStart = street
    // A camera jump leaves the previous floor behind, even when the new
    // position is airborne and setFlight does not calculate a landing.
    level = 0
    const [title, eye, target] = route[index]
    const outside = index === 7 && detail === 0
    arrival.hidden = !outside || !!walk
    frameApproach = outside && !steadyCamera
    initialPitch = firstLens.pitch
    initialLens = stationFov(7)
    ui('#sculpture').hidden = index !== 7 || !arrival.hidden
    subject = group
    range = detail
    groups.forEach((button, i) => button.setAttribute('aria-pressed', String(detail > 0 && group === i)))
    distances.forEach((button, i) => button.setAttribute('aria-pressed', String(i === detail)))
    p.set(...eye)
    automaticStation = detail ? undefined : index
    camera.fov = stationFov(index)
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
    // Map and underground jumps supply their own pose and title. Do not
    // announce the city overview or momentarily enable flight on the way.
    if (!street) {
      setFlight(p.y > 2 && !landing(p.x, p.z, p.y))
      if (detail) markLocation(portalSubjects[group])
      else markLocation(title, index)
    }
    keys.clear()
    showTime(false)
    dialog.close()
    canvas.focus()
    if (ui('aside').hidden) tip.hidden = true
  }
  function choosePortal(detail: number, group: number, keyboard = false) {
    const focused = document.activeElement
    visit(7, detail, group)
    rememberView()
    if (!keyboard) return
    if (!detail && !walk) ui('#reliefs').focus()
    else if (focused instanceof HTMLElement && ui('#sculpture').contains(focused)) focused.focus()
    else groups[group].focus()
  }
  ui('#reliefs').onclick = (e) => choosePortal(1, 1, e.detail === 0)
  enter.onclick = () => {
    if (guided) takeControl()
    else {
      initialPitch = camera.rotation.x
      initialLens = camera.fov
      initialYaw =
        Math.PI / 2 +
        Math.atan2(Math.sin(camera.rotation.y - Math.PI / 2), Math.cos(camera.rotation.y - Math.PI / 2))
      frameApproach = !steadyCamera
      if (steadyCamera) camera.rotation.y = Math.PI / 2
      keys.clear()
      elapsed = 0
      guided = true
      arrival.classList.add('travelling')
      enter.title = enter.textContent = uiText().stopEsc
      tip.hidden = true
      showTime(false)
    }
    canvas.focus()
  }
  distances.forEach((button, i) => (button.onclick = (e) => choosePortal(i, subject, e.detail === 0)))
  groups.forEach((button, i) => (button.onclick = (e) => choosePortal(range || 1, i, e.detail === 0)))
  // Share the current stop without adding a history entry for every step.
  function rememberPlace(hash: string) {
    if (location.hash !== hash) history.replaceState(history.state, '', hash)
  }
  function rememberView() {
    const portal = index === 7 && range ? portalLinks[subject] + (range === 2 ? '/detail' : '') : ''
    const trip = walk && 'cover' in walk && '#rundgang/' + walk.cover + '/' + (stop + 1)
    rememberPlace(trip ? trip + portal.replace('#', '/') : streetStart || portal || '#ort/' + (index + 1))
  }
  function leave() {
    showTime(false)
    const personal = walk && !('cover' in walk)
    walk = undefined
    if (!personal || location.hash.startsWith('#rundgang/')) rememberView()
    showStop()
    if (level < 0 || streetStart) showLevel()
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
    rememberView()
  }
  function goToStop(i: number, detail = 0, group = 1) {
    if (!walk) return
    const fromWelcome = !curtain.hidden && dialog.open && (!ui('#selection').hidden || !ui('#itinerary').hidden)
    const navigating = steps.contains(document.activeElement)
    if ('cover' in walk || 'recent' in walk) {
      stop = i
      const station = walk.stops[i]
      if ('cover' in walk && curtain.hidden && !restoringStop) progress.record(walk, i)
      if ('hour' in station) setHour(station.hour)
      if (typeof station.place === 'number') visit(station.place, detail, group)
      else if (studies[station.place]) fromStudy(station.place, 'recent' in walk)
      else fromBelow(station.place)
      rememberView()
    } else {
      // A saved location can itself be a stop from a public tour. Use its
      // scene setup, then keep navigation within the visitor's own sequence.
      const personal = walk
      if (navigating) canvas.focus()
      restoringStop = true
      try {
        restoreView(personal.stops[i])
      } finally {
        restoringStop = false
      }
      walk = personal
      stop = i
      ui('#sculpture').hidden = true
      showStop()
    }
    if (fromWelcome) arrive()
    if (navigating) steps.querySelectorAll('button')[i].focus()
  }
  steps.onkeydown = (event) => {
    if (!walk || event.altKey || event.ctrlKey || event.metaKey) return
    const last = walk.stops.length - 1
    let destination: number
    switch (event.key) {
      case 'ArrowLeft': destination = Math.max(0, stop - 1); break
      case 'ArrowRight': destination = Math.min(last, stop + 1); break
      case 'Home': destination = 0; break
      case 'End': destination = last; break
      default: return
    }
    // Do not also send the arrow to the walking controls.
    event.preventDefault()
    event.stopPropagation()
    if (destination !== stop) goToStop(destination)
  }
  function step(by: number) {
    if (!walk) freeVisit(index + by === beyond ? index + 2 * by : index + by)
    else if (stop + by === walk.stops.length) leave()
    else if (stop + by >= 0) goToStop(stop + by)
  }
  const walkCards = walks.map((trip, i) => {
    const b = document.createElement('button')
    const w = dict().walks[i]
    b.className = 'tour-card'
    b.innerHTML = `<img alt="" loading="lazy" src="${import.meta.env.BASE_URL}walks/${trip.cover}.jpg">
      <span><small></small><strong>${w.title}</strong>${w.description}</span>
      <span class="start">${uiText().startWalk} <span>→</span></span>`
    b.onclick = () => {
      walk = trip
      goToStop(0)
    }
    const card = document.createElement('article')
    const pick = document.createElement('button')
    pick.className = 'pick-stop'
    pick.textContent = uiText().pickStop
    pick.setAttribute('aria-label', uiText().pickStop + ' · ' + w.title)
    pick.onclick = () => itinerary(i)
    const resume = document.createElement('button')
    resume.className = 'resume-walk'
    resume.hidden = true
    card.append(b, pick, resume)
    ui('#choices').append(card)
    return { b, pick, resume }
  })
  function showWalkProgress() {
    const u = uiText()
    for (const [i, { b, resume }] of walkCards.entries()) {
      const trip = walks[i]
      const { count, next } = progress.summary(trip)
      const total = trip.stops.length
      const badge = b.querySelector('small')!
      badge.textContent = (count === total ? '✓ ' : '') + u.stopsSeen + ' · ' + count + ' / ' + total
      resume.hidden = next < 0
      if (next < 0) continue
      const title = stopTitle(trip.stops[next].place)
      resume.textContent = u.resumeWalk + ' · ' + (next + 1) + ' →'
      resume.title = title
      resume.setAttribute('aria-label', resume.textContent + ' ' + title + ' · ' + dict().walks[i].title)
      resume.onclick = () => {
        walk = trip
        goToStop(next)
      }
    }
  }
  const printWalk = ui<HTMLButtonElement>('#print-walk')
  printWalk.onclick = () => window.print()
  const sheet = ui('#walk-sheet')
  addEventListener('afterprint', () => sheet.replaceChildren(), { signal: lifetime.signal })
  let sheetIndex = 0
  addEventListener('beforeprint', () => {
    if (!dialog.open || ui('#itinerary').hidden) return
    const trip = walks[sheetIndex]
    const text = dict().walks[sheetIndex]
    sheet.innerHTML = '<header>Sagrada Família</header><h2></h2><p></p>'
    sheet.querySelector('h2')!.textContent = text.title
    sheet.querySelector('p')!.textContent = text.description
    // Copy all five cards even when the map filters the screen to one stop.
    const link = new URL(location.pathname, location.origin)
    link.searchParams.set('lang', getLang())
    ui('#itinerary-list').querySelectorAll('button').forEach((card, j) => {
      link.hash = 'rundgang/' + trip.cover + '/' + (j + 1)
      const row = document.createElement('a')
      row.href = link.href
      row.append(card.querySelector('img')!.cloneNode(), card.querySelector('span')!.cloneNode(true))
      sheet.append(row)
    })
    const hint = document.createElement('div')
    hint.textContent = uiText().sheetHint
    sheet.append(hint)
  }, { signal: lifetime.signal })
  function itinerary(i: number) {
    const trip = walks[i]
    const text = dict().walks[i]
    const { visited } = progress.summary(trip)
    const backToWalks = ui('#back-to-walks')
    backToWalks.textContent = '← ' + uiText().walks
    backToWalks.onclick = () => {
      panel('selection')
      walkCards[i].pick.focus()
    }
    ui('#itinerary-title').textContent = text.title
    ui('#show-film span:last-child').textContent = uiText().watchFilm
    ui('#show-film').onclick = () => film.start(trip)
    printWalk.textContent = uiText().printWalk
    sheetIndex = i
    // Only the requested tour loads its five small previews.
    ui('#itinerary-list').replaceChildren(...trip.stops.map(({ place, hour }, j) => {
      const button = document.createElement('button')
      button.className = 'tour-card'
      const minutes = Math.round(hour * 60)
      const time = String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0')
      button.innerHTML = `<img alt="" src="${import.meta.env.BASE_URL}walks/stops/${trip.cover}-${j + 1}.webp">
        <span><small>0${j + 1} &nbsp; / &nbsp; ${time}</small><strong></strong><span></span></span>`
      button.querySelector('strong')!.textContent = stopTitle(place)
      button.querySelector('span span')!.textContent = text.notes[j]
      if (visited[j]) {
        const badge = document.createElement('b')
        badge.className = 'stop-seen'
        badge.textContent = '✓'
        badge.setAttribute('aria-hidden', 'true')
        button.append(badge)
        button.setAttribute('aria-description', uiText().stopsSeen)
      }
      if (walk === trip && stop === j) button.setAttribute('aria-current', 'step')
      button.onclick = () => {
        walk = trip
        goToStop(j)
      }
      return button
    }))
    walkMap(trip, walk === trip ? stop : 0)
    panel('itinerary')
    backToWalks.focus()
  }
  const showTime = (visible: boolean) => {
    ui('#sun').hidden = !visible
    if (visible) drawSun(pipeline.requestedHour, season)
    ui('#clock').setAttribute('aria-expanded', String(visible))
  }
  const jumpTo = ([x, z]: [number, number], hash?: string) => {
    const link = hash ?? '#karte/' + x.toFixed(2) + '/' + z.toFixed(2)
    history.replaceState(null, '', link)
    openLink()
    arrive()
  }
  let entered!: () => void
  const firstVisit = new Promise<void>(resolve => { entered = resolve })
  let updateArea: (() => void) | undefined
  const start = ui('#start')
  const mapSection = ui('#atlas')
  /** The visitor has chosen a place. From here on the mouse turns the head. */
  function arrive() {
    if (curtain.classList.contains('ready')) {
      curtain.classList.remove('ready')
      curtain.hidden = start.hidden = ui('#welcome').hidden = ui('#start-lang').hidden = mapSection.hidden = true
      controls.inert = canvas.inert = ui('#minimap').inert = false
      entered()
      if (!progressive && new URLSearchParams(location.search).get('messung') === '1')
        void import('./walkReport').then(m => m.offerWalk())
      places.discover(currentRawTitle)
      if (walk && 'cover' in walk) progress.record(walk, stop)
      wake()
      tipTimer = window.setTimeout(() => (tip.hidden = true), 7300)
    }
    canvas.focus()
    if (!curtain.inert && !touch && !film.active && !organSeat.organ?.seated) look.grab()
  }
  start.onclick = arrive
  let lensAspect = 0, verticalFov = 0, horizontalFov = 0
  function horizontalLens() {
    if (camera.aspect !== lensAspect || camera.fov !== verticalFov) {
      lensAspect = camera.aspect
      verticalFov = camera.fov
      horizontalFov = 2 * Math.atan(lensAspect * Math.tan(verticalFov * Math.PI / 360))
    }
    return horizontalFov
  }
  function faceSubject(x: number, z: number, y = p.y) {
    if (Math.hypot(x - p.x, y - p.y, z - p.z) < 0.01) return
    frameApproach = false
    camera.lookAt(x, y, z)
    tip.hidden = true
    dialog.close()
    canvas.focus()
    dirty = true
  }
  const showCity = atlas(fabric.bounds, jumpTo, faceSubject, (view) => showBookmarks.restore(view), () => camera.aspect)
  const nearbyPlan = minimap(() => panel('atlas'))
  const sightButton = ui<HTMLButtonElement>('#open-sights')
  const more = ui<HTMLButtonElement>('#toolbox-toggle')
  const extras = ui('#extras')
  function labelVisit() {
    const u = uiText()
    ui('#intro').textContent = u.introduction
    ui('#start span').textContent = walk ? u.startWalk : u.start
    ui('#start-tour span').textContent = u.guidedTours
    ui('#choose span').textContent = u.choose
    more.title = u.moreTools
    more.setAttribute('aria-label', u.moreTools)
    ui('#history-open').setAttribute('aria-label', historyLabel())
    ui('#history-open').title = historyLabel() + ' (Shift+H)'
    ui('#cinema').setAttribute('aria-label', u.cinema)
    ui('#cinema').title = u.cinema + ' (H)'
    ui('#guide').title = u.controls
    ui('#menu').title = u.menu + ' (M)'
    ui('#menu').setAttribute('aria-label', u.menu)
    ui('#walks').setAttribute('aria-label', u.walks)
  }
  const visitAction = ui<HTMLButtonElement>('#visit-action')
  function showExtras(visible: boolean) {
    if (!visible && extras.contains(document.activeElement)) more.focus()
    extras.hidden = !visible
    more.setAttribute('aria-expanded', String(visible))
    if (visible) {
      linkGallery(ui<HTMLAnchorElement>('#visit-gallery'))
      const tour = walk && 'cover' in walk ? walks.indexOf(walk) : -1
      ui<HTMLButtonElement>('#history-open').disabled = !canInspect() || guided
      visitAction.hidden = tour < 0 && (fly || !!escort || lowerLift.active || !!organSeat.organ?.seated)
      visitAction.setAttribute('aria-label', tour >= 0 ? uiText().pickStop : uiText().directions)
      visitAction.onclick = () => tour >= 0 ? itinerary(tour) : panel('foot')
      tip.hidden = true
      showTime(false)
      ui('#open-atlas').focus()
    }
  }
  more.onclick = () => showExtras(extras.hidden)
  extras.addEventListener('click', e => {
    if (!(e.target instanceof Element) || !e.target.closest('button')) return
    showExtras(false)
  })
  const dismiss = (event: Event) => {
    if (!extras.hidden && event.target instanceof Node && !extras.contains(event.target) && !more.contains(event.target))
      showExtras(false)
  }
  document.addEventListener('pointerdown', dismiss, { capture: true, signal: lifetime.signal })
  document.addEventListener('focusin', dismiss, { signal: lifetime.signal })
  function cinema() {
    showExtras(false)
    showTime(false)
    tip.hidden = true
    controls.hidden = !controls.hidden
    if (!controls.hidden) hideHint()
    canvas.focus()
  }
  ui('#cinema').onclick = () => {
    cinema()
    showHint(uiText().cinemaHint, 3000)
  }
  // Touch look suppresses synthetic clicks. Only a stationary single tap
  // restores the toolbar, so dragging and pinching still work in cinema.
  let tap: PointerEvent | undefined
  canvas.addEventListener('pointerdown', e => {
    tap = controls.hidden && e.isPrimary && e.pointerType !== 'mouse' ? e : undefined
  })
  canvas.addEventListener('pointerup', e => {
    if (tap?.pointerId === e.pointerId && controls.hidden &&
        Math.hypot(e.clientX - tap.clientX, e.clientY - tap.clientY) < 8) {
      controls.hidden = false
      hideHint()
      wake()
    }
    tap = undefined
  })
  const canInspect = () => !escort && !lowerLift.active && !organSeat.organ?.seated && !gait.airborne
  const panel = (section: 'places' | 'instructions' | 'selection' | 'itinerary' | 'foot' | 'atlas' | 'sights' = 'places', magnified = false) => {
    if (section === 'sights' && !canInspect()) return
    showExtras(false)
    look.release()
    if (guided) takeControl()
    keys.clear()
    pad?.release()
    controls.hidden = false
    showTime(false)
    finder.restore()
    playback.stop()
    reader.stop()
    if (section === 'selection') {
      ui('#all-places').hidden = !curtain.hidden
      showWalkProgress()
    }
    if (section === 'instructions') instructions(ui('#instructions'), touch)
    if (section === 'places') {
      const canAim = canInspect()
      places.open(escort ? '' : currentRawTitle, !fly && !escort?.riding && !lowerLift.active,
        canAim ? { x: p.x, y: p.y, z: p.z, level } : undefined)
      showBookmarks()
    }
    if (section === 'foot') {
      ui('#explain').textContent = fly
        ? uiText().footExplainFly
        : escort?.riding || lowerLift.active
          ? uiText().footExplainLift
          : uiText().footExplain
      preview.reset(fly || !!escort?.riding || !!lowerLift.active)
    }
    for (const part of dialog.querySelectorAll('section')) part.hidden = part.id !== section
    dialog.setAttribute('aria-labelledby', section === 'sights' ? 'sight-title' : section + '-title')
    dialog.scrollTop = 0
    if (!dialog.open) dialog.showModal()
    if (section === 'sights') return finder.open(true, magnified)
    if (section === 'atlas') {
      const route = escort && goal ? {
        ...escort.mapRoute(p.x, p.z, level),
        name: goal.name,
        metres: Math.ceil(escort.remaining.metres),
        seconds: Math.ceil(escort.remaining.seconds),
      } : undefined
      const canAim = curtain.hidden && !escort && !lowerLift.active && !organSeat.organ?.seated
      showCity(p.x, p.z, camera.rotation.y, level, horizontalLens(), canAim, route, canAim ? showBookmarks.snapshot() : [])
    }
    ui('#close').focus()
  }
  const toggle = () => {
    if (escort?.riding || lowerLift.active) return
    if (!fly && level < 0) {
      showHint(uiText().undergroundFlyHint, 3700)
      return
    }
    halt()
    takeControl()
    if (fly && !onLand(p.x, p.z)) {
      showHint(uiText().seaFlyHint, 3200)
    } else {
      setFlight(!fly, true)
    }
    canvas.focus()
  }
  ui('#mode').onclick = toggle
  ui('#menu').onclick = () => panel()
  sightButton.onclick = e => panel('sights', e.shiftKey)
  ui('#open-atlas').onclick = ui('#show-map').onclick = () => panel('atlas')
  ui('#guide').onclick = () => panel('instructions')
  // Sharp first unless the visitor has chosen otherwise. The browser may refuse to remember.
  const picture = [...document.querySelectorAll<HTMLButtonElement>('#picture button')]
  const choosePicture = (sharp: boolean) => {
    pipeline.prefer(sharp)
    timer.reset()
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
  function labelTiers() {
    const { ui, tiers: labels } = dict()
    tierChoice.options[0].text = selectedTier ? ui.tierAuto : ui.tierAuto + ' (' + labels[tier] + ')'
    for (const key of tiers) tierChoice.querySelector<HTMLOptionElement>(`[value="${key}"]`)!.text = labels[key]
  }
  labelTiers()
  tierChoice.value = selectedTier ?? ''
  tierChoice.onchange = () => {
    // Textures, shapes and shaders all depend on it. Come back to the same place.
    const page = new URL(location.href)
    page.searchParams.delete('qualitaet')
    try {
      if (tierChoice.value) localStorage.setItem('stufe', tierChoice.value)
      else localStorage.removeItem('stufe')
    } catch {
      // With storage blocked, keep the choice in this tab across the reload.
      if (tierChoice.value) page.searchParams.set('qualitaet', tierChoice.value)
      page.searchParams.set('lang', getLang())
    }
    history.replaceState(history.state, '', page)
    location.reload()
  }
  ui('#start-tour').onclick = ui('#walks').onclick = () => panel('selection')
  ui('#choose').onclick = () => panel('atlas')
  ui('#all-places').onclick = () => panel()
  ui('#leave').onclick = leave
  dialog.addEventListener('close', () => {
    if (!dialog.open) finder.restore()
    seen.rest = 0
    dirty = true
  })
  dialog.oncancel = event => {
    if (finder.back()) return event.preventDefault()
    if (ui('#itinerary').hidden) return
    event.preventDefault()
    ui('#back-to-walks').click()
  }
  ui('#close').onclick = () => {
    finder.restore()
    dialog.close()
  }
  next.onclick = () => step(1)
  back.onclick = () => step(-1)
  const clock = ui<HTMLButtonElement>('#clock')
  const clockText = ui('time')
  clock.onclick = (event) => {
    const opening = ui('#sun').hidden
    showTime(opening)
    if (opening && event.detail === 0) slider.focus()
  }
  ui('#full').hidden = !document.fullscreenEnabled
  const syncFullscreen = () => ui('#full').setAttribute('aria-pressed', String(!!document.fullscreenElement))
  document.addEventListener('fullscreenchange', syncFullscreen)
  syncFullscreen()
  ui('#full').onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      syncFullscreen()
      if (!lifetime.signal.aborted) showHint(uiText().fullscreenFailed, 3200)
    }
  }
  const slider = ui<HTMLInputElement>('#hour')
  let chart: ReturnType<typeof solarChart> | undefined
  function drawSun(hour: number, currentSeason: Season) {
    chart ??= solarChart(slider)
    chart(hour, currentSeason)
  }
  const presets = document.querySelectorAll<HTMLButtonElement>('#sun [data-hour]')
  const seasonButtons = document.querySelectorAll<HTMLButtonElement>('#sun [data-season]')
  const eraButtons = document.querySelectorAll<HTMLButtonElement>('#sun [data-era]')
  let season: Season = 'rundgang'
  let era: Era = '2026'
  function applySeason(next: Season) {
    season = next
    for (const b of seasonButtons) b.setAttribute('aria-pressed', String(b.dataset.season === next))
    pipeline.setSeason(next)
    if (!ui('#sun').hidden) drawSun(pipeline.requestedHour, season)
    dirty = true
  }
  for (const b of seasonButtons) b.onclick = () => applySeason(b.dataset.season as Season)
  function applyEra(next: Era) {
    era = next
    for (const other of eraButtons) other.setAttribute('aria-pressed', String(other.dataset.era === next))
    pipeline.setEra(next)
    showCity.setEra(next)
    nearbyPlan.refresh()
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
  let displayedMinute = -1
  function runDay(on: boolean) {
    if (on === (lapse !== undefined)) return
    ui('#lapse').setAttribute('aria-pressed', String(on))
    if (on) {
      manualHour = true
      lapse = pipeline.requestedHour > 22.5 ? 7 : pipeline.requestedHour
      displayedMinute = -1
    } else setHour(lapse!)
  }
  ui('#lapse').onclick = () => runDay(lapse === undefined)
  function setHour(t: number) {
    const wasRunning = lapse !== undefined
    if (wasRunning) {
      lapse = undefined
      ui('#lapse').setAttribute('aria-pressed', 'false')
    }
    showHour(t)
    if (wasRunning || pipeline.requestedHour !== t) pipeline.setTime(t)
    dirty = true
  }
  function showHour(t: number) {
    // The sun moves continuously. Only update the clock and audio envelope
    // once per simulated minute, and never churn the preset buttons per frame.
    const minute = Math.floor(t * 60 + 0.001)
    if (lapse !== undefined && minute === displayedMinute) return
    if (minute !== displayedMinute) {
      displayedMinute = minute
      const time = String(Math.floor(minute / 60)).padStart(2, '0') + ':' + String(minute % 60).padStart(2, '0')
      clockText.textContent = time
      if (!ui('#sun').hidden) drawSun(t, season)
      slider.setAttribute('aria-valuetext', time)
    }
    const quarter = Math.round(t * 4) / 4
    if (slider.valueAsNumber !== quarter) slider.valueAsNumber = quarter
    for (const b of presets) {
      const selected = String(lapse === undefined && Number(b.dataset.hour) === t)
      if (b.getAttribute('aria-pressed') !== selected) b.setAttribute('aria-pressed', selected)
    }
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
  const zoom = (fov: number) => {
    if (guided) takeControl()
    frameApproach = false
    automaticStation = undefined
    // A saved binocular lens may be narrower than the normal zoom range.
    camera.fov = T.MathUtils.clamp(fov, Math.min(minFov, camera.fov), widest(innerWidth / innerHeight))
    camera.updateProjectionMatrix()
    tip.hidden = true
    photographer.showLens(camera.fov, ui('main').hidden)
    dirty = true
  }
  canvas.onwheel = (e) => {
    e.preventDefault()
    // A three-line wheel notch should feel like a roughly 100-pixel scroll.
    const unit = e.deltaMode === WheelEvent.DOM_DELTA_LINE ? 32 : e.deltaMode === WheelEvent.DOM_DELTA_PAGE ? 300 : 1
    if (e.deltaY) zoom(camera.fov * Math.exp(0.001 * unit * e.deltaY))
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
        showExtras(false)
        quietAt = Infinity
        controls.classList.remove('quiet')
        if (guided) takeControl()
        if (escort && !escort.riding) halt()
        frameApproach = false
      } else {
        keys.clear()
        controls.hidden = film.active || timeline.active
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
    fov: () => camera.fov,
    zoom,
    fallback() {
      ui('#tip .for-mouse').textContent = uiText().dragHint
      tip.hidden = false
      clearTimeout(tipTimer)
      tipTimer = window.setTimeout(() => (tip.hidden = true), 4200)
    },
  })
  function loseFocus() {
    playback.stop()
    look.release()
    keys.clear()
    pad?.release()
    if (guided) takeControl()
  }
  addEventListener('blur', loseFocus)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      reader.stop()
      loseFocus()
    }
  })
  function photoShortcut(e: KeyboardEvent) {
    if (e.code === 'KeyX') photographer.cycleFormat()
    if (e.code === 'KeyO') {
      if (e.shiftKey) photographer.toggleGrid()
      else void photographer.photograph()
    }
  }
  addEventListener('keydown', (e) => {
    if (comparison.active || photographer.posing || e.altKey || e.metaKey || e.isComposing) return
    if (timeline.active) return timeline.key(e)
    if (film.active) return film.key(e)
    if (!extras.hidden && e.code === 'Escape') {
      e.preventDefault()
      showExtras(false)
      more.focus()
      return
    }
    if (dialog.open) {
      if (e.code === 'Escape' && !ui('#sights').hidden) {
        e.preventDefault()
        if (!e.repeat) finder.back()
        return
      }
      if (e.code === 'Escape' && !ui('#itinerary').hidden) {
        e.preventDefault()
        ui('#back-to-walks').click()
        return
      }
      // Preserve native typing and option lookup, including C for Català.
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return
      if (!ui('#sight-optics').hidden) {
        finder.key(e)
        if (!e.repeat && !e.ctrlKey) photoShortcut(e)
      }
      if (!e.repeat && !e.ctrlKey && e.code === 'KeyC') {
        if (ui('#atlas').hidden) panel('atlas')
        else dialog.close()
      }
      return
    }
    if (!curtain.hidden) return
    if (controls.hidden && e.code === 'Escape') {
      controls.hidden = false
      hideHint()
      wake()
      return
    }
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
    // Match the typed character across keyboard layouts. Leave browser zoom alone.
    if (!e.ctrlKey && e.target !== slider && (e.key === '+' || e.key === '-')) {
      e.preventDefault()
      zoom(camera.fov * (e.key === '+' ? 1 / 1.2 : 1.2))
      return
    }
    if (e.repeat || e.ctrlKey) return
    if (e.code === 'KeyH' && e.shiftKey && !controls.hidden) return timeline.open()
    if (e.code === 'KeyB') panel('foot')
    if (e.code === 'KeyE' && !fly && !passage.hidden) {
      action()
      return
    }
    if (e.code === 'Escape') {
      if (!ui('#sun').hidden && (e.target === clock || ui('#sun').contains(document.activeElement))) {
        showTime(false)
        clock.focus()
        return
      }
      if (lowerLift.active) {
        lowerLift.togglePause()
        showPassage()
      } else if (escort?.riding) escort.paused = !escort.paused
      else if (escort) halt()
      if (guided) takeControl()
      showTime(false)
      ui('main').hidden = false
      canvas.focus()
      return
    }
    if (e.target === slider) return
    tip.hidden = true
    if (e.code === 'KeyU' && !ui('#narrate').hidden) ui('#narrate').click()
    if (e.code === 'KeyT') sound.click()
    if (e.code === 'KeyF') toggle()
    photoShortcut(e)
    if (e.key.toLowerCase() === 'y') return panel('sights', e.shiftKey)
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
      if (walk && !('cover' in walk)) goToStop(stop)
      else if (studies[streetStart]) fromStudy(streetStart)
      else if (streetStart.startsWith('#ug/') || sites[streetStart]) fromBelow(streetStart)
      else if (streetStart.startsWith('#karte/')) fromMap(streetStart)
      else if (streetStart) startInCity(streetStart)
      else if (index === 7 && range) choosePortal(0, subject)
      else visit(index)
    }
    if (e.code === 'KeyH') cinema()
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
  function nudgeHeight(metres: number) {
    if (!fly || escort?.riding || lowerLift.active || photographer.posing) return
    p.y = T.MathUtils.clamp(p.y + metres, elevation(p.x, p.z) + 1, 900)
    dirty = true
  }
  const pad = touch ? walkingPad(controls, engage, hop, nudgeHeight) : undefined
  pad?.label(uiText())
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
    const turn = pressed('KeyJ') - pressed('KeyL')
    const tilt = pressed('KeyI') - pressed('KeyK')
    if (turn || tilt) rotate(dt * turn, dt * tilt)
    const thumb = pad?.read() ?? { side: 0, forward: 0, climb: 0 }
    const side = pressed('KeyD', 'ArrowRight') - pressed('KeyA', 'ArrowLeft') + thumb.side
    const fwd = guided ? 1 : pressed('KeyW', 'ArrowUp') - pressed('KeyS', 'ArrowDown') + thumb.forward
    const vertical = fly ? pressed('Space', 'KeyE') - pressed('ControlLeft', 'ControlRight', 'KeyQ') + thumb.climb : 0
    // Modifiers and opposing keys alone should leave a settled view asleep.
    if (!side && !fwd && !vertical) return
    dirty = true
    const yaw = camera.rotation.y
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
        showLevel()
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
  let stillSince = 0
  let lastPaint = -Infinity
  let nightPending = false
  const seen = { position: new T.Vector3(), turn: new T.Quaternion(), rest: 0 }
  const timer = frameTimer()
  let last = performance.now()
  let strain = 0
  function pace(dt: number) {
    const sample = timer.add(dt)
    if (!sample) return
    if (pipeline.adapt(sample.ms, sample.seconds)) dirty = true
    // Two minutes of making do say more than any test.
    if (pipeline.strained && strain < 120) {
      strain += sample.seconds
      if (strain >= 120) overstrained()
    }
  }
  // A photograph: twice as fine as the screen, saved as a file, plus focal length and thirds grid.
  let pendingLink = false
  let priorHour = 0
  const timeline = buildingHistory(camera, lifetime.signal, {
    enter() {
      if (!canInspect() || guided || film.active) return false
      playback.stop()
      reader.stop()
      keys.clear()
      pad?.release()
      look.release()
      showExtras(false)
      showTime(false)
      hideHint()
      controls.hidden = canvas.inert = true
      priorHour = pipeline.requestedHour
      pipeline.setTime(10.5)
      return true
    },
    select(year) {
      pipeline.setStudyYear(year === 'complete' ? 2026 : year)
      pipeline.setEra(year === 'complete' ? 'complete' : '2026')
      dirty = true
    },
    state: () => pipeline.comparisonState,
    redraw() {
      pipeline.cut()
      dirty = true
    },
    restore() {
      pipeline.setStudyYear()
      pipeline.setEra(era)
      pipeline.setTime(priorHour)
      controls.hidden = canvas.inert = false
      resizeView()
      pipeline.cut()
      dirty = true
      wake()
      more.focus({ preventScroll: true })
    },
  })
  ui('#history-open').onclick = timeline.open
  function resizeView() {
    if (timeline.active) {
      timeline.resize()
      pipeline.resize()
      return
    }
    if (automaticStation !== undefined && !organSeat.organ?.seated) {
      camera.fov = stationFov(automaticStation)
      if (automaticStation === 7) initialLens = camera.fov
      camera.updateProjectionMatrix()
    }
    if (film.active) film.resize(automaticStation === undefined ? undefined : camera.fov)
    pipeline.resize()
    finder.resized(automaticStation === undefined ? undefined : camera.fov)
  }
  let resizePending = false
  let nextResize = 0
  const photographer = createPhotographer({
    dialog: ui<HTMLDialogElement>('#capture'),
    format: ui<HTMLSelectElement>('#photo-format'),
    shutter: ui<HTMLButtonElement>('#photo'),
    showHint,
    gridButton: ui<HTMLButtonElement>('#grid-toggle'),
    placeName: () => finder.photoName ?? ui('h1').textContent!,
    clockTime: () => ui('#clock time').textContent!,
    onStart() {
      hideHint()
      look.release()
      keys.clear()
      pad?.release()
    },
    isBusy: () => lowerLift.active,
    capture: pipeline.photograph,
    restore() {
      // The viewport may have changed while the photograph was being rendered.
      resizePending = false
      if (!lifetime.signal.aborted) resizeView()
    },
    onDone() {
      if (lifetime.signal.aborted) return
      if (pendingLink) {
        pendingLink = false
        openLink()
      }
      timer.reset()
      dirty = true
    },
    toast: (key) => ({ saved: uiText().photoSaved, failed: uiText().photoFailed })[key],
  })
  ui('#sight-photo').onclick = () => void photographer.photograph()
  ui('#sight-format').onclick = () => photographer.cycleFormat()
  ui('#sight-grid').onclick = ui('#grid-toggle').onclick = () => photographer.toggleGrid()
  ui('#photo').onclick = () => {
    canvas.focus()
    void photographer.photograph()
  }
  const comparison = lightCompare({
    canvas,
    begin() {
      loseFocus()
      hideHint()
      showTime(false)
      const hour = pipeline.requestedHour
      if (lapse !== undefined) setHour(hour)
      pipeline.rest(true)
      pipeline.cut()
      return { hour, season, era, rain: rain.getAttribute('aria-pressed') === 'true' }
    },
    change(view) {
      pipeline.setSeason(view.season)
      pipeline.setEra(view.era)
      pipeline.setRain(view.rain)
      if (pipeline.requestedHour !== view.hour) pipeline.setTime(view.hour)
    },
    state: () => pipeline.comparisonState,
    draw: pipeline.render,
    presentStill: pipeline.presentStill,
    finish(view, keep) {
      if (lifetime.signal.aborted) return
      if (keep) manualHour = true
      // Preview affects only the renderer. Synchronize the map, audio and controls on exit.
      if (season !== view.season) applySeason(view.season)
      else pipeline.setSeason(view.season)
      if (era !== view.era) applyEra(view.era)
      else pipeline.setEra(view.era)
      if ((rain.getAttribute('aria-pressed') === 'true') !== view.rain) rain.click()
      else pipeline.setRain(view.rain)
      setHour(view.hour)
      pipeline.cut()
      timer.reset()
      clock.focus()
    },
    failed: () => showHint(uiText().compareFailed, 3200),
  })
  lifetime.signal.addEventListener('abort', () => comparison.close(), { once: true })
  function drawFrame(now: number) {
    if (lifetime.signal.aborted) return
    if (now >= quietAt && extras.hidden && !playback.playing) {
      controls.classList.add('quiet')
      quietAt = Infinity
    }
    if (photographer.posing) {
      last = now
      return
    }
    // Two of three pictures would come late. Every second one, evenly, looks calmer.
    if (pipeline.even && now - last < 26) {
      return
    }
    // Dragging a window can otherwise rebuild every render target on every
    // frame. CSS fills the viewport while the next allocation is pending.
    if (resizePending && now >= nextResize) {
      resizeView()
      if (dialog.open && !mapSection.hidden) showCity.resize()
      comparison.resize()
      resizePending = false
      nextResize = now + 100
      dirty = true
    }
    if (comparison.active) {
      last = now
      comparison.frame()
      return
    }
    const dt = Math.min((now - last) / 1000, 0.07)
    // Timed views advance independently of the shorter walking-physics timestep.
    if (timeline.active) timeline.frame(Math.min((now - last) / 1000, 0.5))
    if (film.active) film.frame(Math.min((now - last) / 1000, 0.5))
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
          steadyCamera,
          look.locked,
        )
        dirty = true
        if (escort.done) {
          const d = goal!
          clearRoute()
          index = d.index
          streetStart = d.street ?? ''
          markLocation(d.name)
          if (streetStart) showLevel()
          wake()
        }
      }
    } else if (keys.size || guided || pad?.active) move(dt)
    if (dirty || escort) showPassage()
    if (lapse !== undefined && !timeline.active && !dialog.open) {
      lapse = Math.min(23, lapse + dt * (16 / 90))
      if (lapse >= 23) runDay(false)
      else {
        pipeline.glide(lapse)
        showHour(lapse)
        dirty = true
      }
    }
    const hopping = gait.airborne
    if (!timeline.active && !film.active && !fly && gait.advance(Math.hypot(p.x - x, p.z - z), dt, audio.step) && (hopping || !steadyCamera))
      dirty = true
    if (hopping && !gait.airborne) touchDown()
    if (!timeline.active) organSeat.welcome()
    // The last landing frame can also be the last frame with camera changes.
    const blocked = !canInspect()
    if (sightButton.disabled !== blocked) sightButton.disabled = blocked
    last = now
    if (pipeline.organ.advance(dt)) dirty = true
    if (dirty && !timeline.active) {
      organSeat.organ?.follow()
      nearbyPlan.follow(p.x, p.z, camera.rotation.y, level, horizontalLens())
    }
    const still = reducedScene
    if (dirty) {
      settling = light ? (touch ? 12 : 20) : 40
      seen.rest = 0
    }
    const covered = dialog.open || curtain.classList.contains('ready')
    const undergroundStill = !fly && level < 0 && p.y < -2
    const longIdle = seen.rest > idleAfter && lapse === undefined && !organSeat.organ?.playing
    // Only wind, dust and water need fresh pictures in an unchanged view.
    // Keep processing input and physics every tick. Never feed deliberately
    // skipped frames into the adaptive quality controller.
    const passive = light && !dirty && settling <= 0 && seen.rest >= 1.5 &&
      lapse === undefined && !organSeat.organ?.playing && !film.active && !timeline.active
    const animate = !still && !covered && !undergroundStill && !longIdle &&
      (!passive || now - lastPaint >= 1000 / 30 - 0.5)
    // A texture upload or a moving organ key may invalidate the image
    // without moving the camera. Keep the resolution timer independent.
    const stopped = !gait.airborne && lapse === undefined && seen.position.distanceTo(p) < 0.002 &&
      seen.turn.angleTo(camera.quaternion) < 0.0005
    if (!stopped) stillSince = now
    const wasStill = stopped && now - stillSince > 500
    const restore = wasStill && pipeline.belowPeak
    if (dirty || animate || (!dialog.open && (settling > 0 || pipeline.resizing || restore))) {
      if (dirty) {
        if (!timeline.active) updateArea?.()
        fabric.updateDetails(p, camera.fov, pipeline.detail)
        audio.follow()
      }
      // Do not blend two places after a jump on the map or in the menus.
      if (seen.position.distanceTo(p) > 4) pipeline.cut()
      // Half a second without a step or a turn: time for every pixel.
      seen.rest = stopped ? seen.rest + dt : 0
      const resting = pipeline.rest(wasStill)
      seen.position.copy(p)
      seen.turn.copy(camera.quaternion)
      const draw = () => pipeline.live(still ? 0 : now / 1000, steadyCamera)
      if (timeline.active || fly || (steadyCamera && !gait.airborne)) draw()
      else gait.draw(camera, draw, steadyCamera)
      window.sagradaSample?.(p.x)
      dirty = false
      settling--
      lastPaint = now
      if (resting || passive) timer.reset()
      else pace(dt)
    } else if ((nightPending || (passive && !longIdle)) && !gait.airborne && lapse === undefined) {
      // In reduced motion and underground, the last sample can finish before
      // the idle threshold. Count the quiet time without drawing extra frames.
      seen.rest += dt
    }
    if (nightPending && (covered || seen.rest >= 1.5)) {
      nightPending = false
      void pipeline.prepareNight()
    }
  }
  function frame(now: number) {
    drawFrame(now)
    if (!lifetime.signal.aborted) requestAnimationFrame(frame)
  }
  addEventListener('resize', () => {
    resizePending = true
  })
  if (!quick) pipeline.resize()
  try {
    if (localStorage.getItem('bild') === 'fluid') choosePicture(false)
  } catch {}
  function startInCity(hash: string) {
    const [name, x, z, target, hour] = cityStarts[hash]
    setHour(hour)
    visit(beyond, 0, 1, hash)
    p.set(x, 1.67 + elevation(x, z), z)
    camera.lookAt(...target)
    setFlight(false)
    markLocation(name)
    locationLabel.textContent = uiText().freeExplore
    tip.hidden = true
  }
  function fromMap(hash: string) {
    const point = /^#karte\/(-?\d{1,5}(?:\.\d+)?)\/(-?\d{1,5}(?:\.\d+)?)$/.exec(hash)
    if (!point) return false
    const safe = landingPoint(fabric.bounds, Number(point[1]), Number(point[2]))
    if (!safe) return false
    const [x, z] = safe
    const yaw = streetHeading(fabric.bounds, x, z, camera.rotation.y)
    visit(beyond, 0, 1, hash)
    p.set(x, 1.67 + elevation(x, z), z)
    camera.rotation.set(-0.055, yaw, 0, 'YXZ')
    setFlight(false)
    markLocation(outdoors())
    locationLabel.textContent = uiText().freeExplore
    tip.hidden = true
    return true
  }
  function fromStudy(hash: string, preset = false) {
    if (preset) {
      if (hash === '#paternoster' || hash === '#credo') applyEra('complete')
      setHour(studies[hash][3])
    }
    const [station, [name, eye, target], lens] = studies[hash]
    visit(station, 0, 1, hash)
    takeControl()
    ui('#sculpture').hidden = true
    p.set(...eye)
    camera.lookAt(...target)
    automaticStation = undefined
    camera.fov = lens
    camera.updateProjectionMatrix()
    setFlight(Math.abs(p.y - 1.67) > 0.001)
    markLocation(name)
    tip.hidden = true
  }
  function fromBelow(hash: string) {
    const site = sites[hash]
    const custom = /^#ug\/(10|18)\/(-?[\d.]+)\/(-?[\d.]+)$/.exec(hash)
    if (!site && !custom) return false
    const depth = site ? site[1] : -Number(custom![1])
    const safe = site ? site[2] : lowerLanding(Number(custom![2]), Number(custom![3]), depth)
    if (!safe) return false
    const [x, z] = safe
    visit(beyond, 0, 1, hash)
    setFlight(false)
    level = depth
    p.set(x, depth + 1.67, z)
    if (site) camera.lookAt(...site[3])
    else camera.rotation.set(-0.09, 0, 0, 'YXZ')
    markLocation(site ? site[0] : belowName(x, z, level))
    showLevel()
    tip.hidden = true
    return true
  }
  function openLink() {
    timeline.close()
    film.close()
    finder.restore()
    playback.stop()
    if (location.hash === '#orgel') {
      walk = undefined
      setHour(11)
      visit(3)
      takeControl()
      p.set(desk.x + 2.1, 1.67, desk.z + 1.7)
      camera.lookAt(-4.3, 2.9, -82)
      tip.hidden = true
      markLocation('Orgel')
      organSeat.sit()
      return
    }
    if (location.hash === '#stadtkarte') {
      if (!curtain.hidden) visit(7)
      if (curtain.hidden || curtain.classList.contains('ready')) panel('atlas')
      return
    }
    manualHour = false
    walk = undefined
    const trip = parseWalk(location.hash)
    const view = trip ? '#' + trip.detail : location.hash
    const group = portalLinks.indexOf(view.replace(/\/detail$/, ''))
    const detail = view.endsWith('/detail') ? 2 : 1
    if (trip) {
      walk = walks[trip.index]
      if (group >= 0 && walk.stops[trip.stop].place === 7) return goToStop(trip.stop, detail, group)
      return goToStop(trip.stop)
    }
    const place = /^#ort\/(\d+)$/.exec(location.hash)
    if (place && route[Number(place[1]) - 1]) return freeVisit(Number(place[1]) - 1)
    const study = studies[location.hash]
    if (location.hash === '#untergrund') {
      fromBelow('#krypta')
      if (curtain.hidden || curtain.classList.contains('ready')) panel('atlas')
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
      fromStudy(location.hash, true)
    } else if (!trip && group !== -1) {
      setHour(7.5)
      visit(7, detail, group)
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
        automaticStation = undefined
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
  function restoreView(view: View) {
    rememberPlace(view.link)
    openLink()
    if (season !== view.season) applySeason(view.season)
    if (era !== view.era) applyEra(view.era)
    if ((rain.getAttribute('aria-pressed') === 'true') !== view.rain) rain.click()
    manualHour = true
    setHour(view.hour)
    takeControl()
    automaticStation = undefined
    setFlight(view.fly)
    level = view.level
    p.set(view.x, view.y, view.z)
    camera.rotation.set(view.pitch, view.yaw, 0, 'YXZ')
    photographer.restoreFrame(view.format, view.grid)
    camera.fov = view.fov
    camera.updateProjectionMatrix()
    markLocation(view.name, view.station)
    if (level < 0 || streetStart) showLevel()
    pipeline.cut()
  }
  const showBookmarks = bookmarks(
    () => {
      if (lowerLift.active || escort || gait.airborne || organSeat.organ?.seated) return
      const link = location.hash
      return {
        link: bookmarkLink(link) ? link : streetStart || '#ort/' + (index + 1),
        name: currentRawTitle,
        station: currentStation,
        x: p.x, y: p.y, z: p.z, level, fly,
        yaw: camera.rotation.y, pitch: camera.rotation.x, fov: camera.fov,
        hour: pipeline.requestedHour,
        season, era,
        format: photographer.format, grid: photographer.grid,
        rain: rain.getAttribute('aria-pressed') === 'true',
      }
    },
    (view) => {
      restoreView(view)
      arrive()
    },
    (stops, name) => {
      walk = { stops, name }
      goToStop(0)
      arrive()
    },
  )
  const places = directory(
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
    faceSubject,
    (places) => {
      walk = { recent: true, stops: places.map(place => ({ place })) }
      goToStop(0)
      arrive()
    },
  )
  const finder = sights(camera, direct => places.subjects(level, direct), () => {
    pipeline.cut()
    dirty = true
  })
  ui('#sight-save').onclick = () => {
    const label = finder.bookmarkName
    if (label) showHint(showBookmarks.saveDetail(label), 3200)
  }
  finder.label()
  onLangChange(finder.label)
  addEventListener('hashchange', () => {
    if (quick) return
    comparison.close()
    if (photographer.posing) pendingLink = true
    else openLink()
  })
  if (!quick) openLink()
  pipeline.onChange(() => (dirty = true))
  if (!(await programs.ready()) || lifetime.signal.aborted) {
    close()
    return
  }
  loading.built(0.85)
  await breathe()
  let lit = 0
  let slice = performance.now()
  for (const _ of pipeline.relight()) {
    loading.built(0.85 + 0.03 * ++lit)
    if (performance.now() - slice >= 8) {
      await breathe()
      if (lifetime.signal.aborted) return close()
      slice = performance.now()
    }
  }
  // A phone should not have to draw every distant ornament in full, even for a moment.
  if (light) await pipeline.simplified
  // Use the most recent pose, not the one at the start of the download.
  // The camera can move again while the GPU is rendering its first frame.
  let destination = ''
  if (quick) {
    for (;;) {
      const pose = await quick.prepareFrame(lifetime.signal)
      const { room, x, y, z, yaw, pitch } = pose
      pipeline.beginRefinement(pose.reduced)
      pipeline.resize()
      resizePending = false
      const forecourt = pose.point === 7 || (pose.point === undefined && room === 'plaza' &&
        x === 66 && z === -60 && !pose.flying)
      if (forecourt) {
        visit(7)
        destination = location.hash === '#ort/8' ? '#ort/8' : ''
      } else if (pose.point !== undefined) {
        visit(pose.point)
        destination = '#ort/' + (pose.point + 1)
      } else if (room === 'tower') {
        visit(13)
        destination = '#ort/14'
      } else {
        destination =
          room === 'crypt'
            ? '#ug/' + (pose.level <= -14 ? 18 : 10) + '/' + x.toFixed(2) + '/' + z.toFixed(2)
            : mapLink(x, z)
        visit(beyond, 0, 1, destination)
      }
      setFlight(pose.flying)
      level = pose.level
      p.set(x, y, z)
      if (!forecourt && pose.point === undefined) {
        markLocation(
          room === 'crypt'
            ? belowName(x, z, level)
            : room === 'tower'
              ? route[13][0]
              : room === 'nave'
                ? 'Querschiff'
                : outdoors(),
        )
        showLevel()
      }
      if (!forecourt) takeControl()
      automaticStation = undefined
      setHour(pose.hour)
      camera.rotation.set(pitch, yaw, 0, 'YXZ')
      camera.fov = Math.min(89, 360 / Math.PI * Math.atan(1 / lens(camera.aspect)))
      if (forecourt) {
        initialPitch = pitch
        initialLens = camera.fov
        initialYaw = yaw
      }
      camera.updateProjectionMatrix()
      pipeline.cut()
      dirty = true
      last = performance.now() - 40
      drawFrame(performance.now())
      await pipeline.settled(lifetime.signal)
      if (lifetime.signal.aborted || quick.unchanged(pose.revision)) break
    }
  } else {
    drawFrame(performance.now())
    await pipeline.settled()
  }
  if (lifetime.signal.aborted) {
    close()
    return
  }
  last = performance.now()
  timer.reset()
  requestAnimationFrame(frame)
  loading.finish()
  choices.stop()
  curtain.classList.add('ready')
  const langSelect = ui<HTMLSelectElement>('#lang')
  function applyLang(lang: Lang) {
    const d = dict(lang)
    const u = d.ui
    langSelect.value = lang
    labelVisit()
    enter.innerHTML = (guided ? u.stopEsc : u.enter + ' <span aria-hidden="true">↑</span>')
    enter.title = guided ? u.stopEsc : u.enterTitle
    ui('#onfoot').title = u.onfoot + ' (B)'
    ui('#sculpture').setAttribute('aria-label', stationTitle(7))
    ui('#sculpture > div:first-child').setAttribute('aria-label', u.subjectLabel)
    ui('#sculpture > div:last-child').setAttribute('aria-label', u.distanceLabel)
    const portals = [u.hopePortal, u.birthPortal, u.faithPortal]
    groups.forEach((button, i) => {
      button.title = portals[i] + ' · ' + tr(portalSubjects[i])
    })
    ui('#reliefs').textContent = u.reliefs
    ui('#onfoot').textContent = u.onfoot
    ui('#hope').textContent = u.hope
    ui('#birth').textContent = u.birth
    ui('#faith').textContent = u.faith
    ui('#street').textContent = u.street
    ui('#group').textContent = u.group
    ui('#closeup').textContent = u.closeup
    ui('label[for="hour"]').textContent = u.timeLabel
    clock.title = u.timeLabel
    if (!ui('#sun').hidden) drawSun(pipeline.requestedHour, season)
    comparison.label()
    ui('#sun .seasons').setAttribute('aria-label', u.sunPath)
    ui('#sun .era').setAttribute('aria-label', stationTitle(6))
    ui('#lapse').title = u.lapse + ' · 90 s (Z)'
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
    labelFlight()
    pad?.label(u)
    canvas.setAttribute('aria-label', touch ? u.tipTouch : u.tipMouse + ' · ' + u.lookTip)
    ui('#walks').title = u.walks + ' (G)'
    ui('#leave').title = u.leaveAria
    ui('#guide').setAttribute('aria-label', u.controls)
    ui('#close').setAttribute('aria-label', u.close)
    ui('#full').setAttribute('aria-label', u.fullscreen)
    sound.setAttribute('aria-label', u.ambientSound)
    back.setAttribute('aria-label', u.backAria)
    ui('#open-atlas').setAttribute('aria-label', u.map)
    ui('#open-atlas').title = u.map + ' · C'
    ui('#links').setAttribute('aria-label', u.placesTitle)
    ui('#studies').setAttribute('aria-label', u.details)
    ui('#show-map').lastChild!.textContent = u.map
    ui('#directions').lastChild!.textContent = u.directions
    ui('#find-place').setAttribute('placeholder', u.searchPlaceholder)
    ui('#find-place').setAttribute('aria-label', u.searchPlaceholder)
    if (dialog.open && !ui('#places').hidden) showBookmarks()
    ui('#areas').setAttribute('aria-label', u.areasLabel)
    ui('#picture').setAttribute('aria-label', u.pictureLabel)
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
    if (dialog.open && !ui('#instructions').hidden) instructions(ui('#instructions'), touch)
    ui('#picture button[value="sharp"]').innerHTML = `<b>${u.sharpTitle}</b>${u.sharpDesc}`
    ui('#picture button[value="fluid"]').innerHTML = `<b>${u.fluidTitle}</b>${u.fluidDesc}`
    ui('#langs span').textContent = u.langLabel
    labelMotion()
    ui('#tiers span').textContent = u.tierLabel
    labelTiers()
    ui('#grid-toggle').textContent = u.gridToggle
    ui('#tip .for-mouse').textContent = u.tipMouse
    ui('#tip .for-touch').textContent = u.tipTouch
    ui('#look-tip').textContent = u.lookTip
    sound.title = sound.getAttribute('aria-pressed') === 'true' ? u.soundOffTitle : u.soundTitle
    ui('#formats span').textContent = u.photoFormat + ' (X)'
    ui('#photo-format option').textContent = u.screenFormat
    photographer.preview()
    ui('#capture-label').textContent = u.photoCapturing
    ui('#capture button').textContent = u.photoCancel
    for (const [i, { b: card, pick }] of walkCards.entries()) {
      const w = d.walks[i]
      pick.textContent = u.pickStop
      pick.setAttribute('aria-label', u.pickStop + ' · ' + w.title)
      card.querySelector('strong')!.textContent = w.title
      card.querySelector('span')!.childNodes[2].textContent = w.description
      card.querySelector('.start')!.firstChild!.textContent = u.startWalk + ' '
    }
    for (const { b, d: dest } of targetButtons) b.textContent = tr(dest.name)
    showStop()
    if (level < 0 || (streetStart && !walk)) showLevel()
    showPassage()
    ui('h1').textContent = currentStation >= 0 ? stationTitle(currentStation) : tr(currentRawTitle)
  }
  langSelect.onchange = () => setLang(langSelect.value as Lang)
  onLangChange(applyLang)
  applyLang(getLang())
  start.hidden = ui('#welcome').hidden = ui('#intro').hidden = ui('#start-lang').hidden = false
  if (quick) {
    const url = new URL(location.href)
    url.searchParams.delete('schnell')
    if (selectedTier) url.searchParams.set('qualitaet', tier)
    url.hash = destination
    try { history.replaceState(history.state, '', url) } catch {}
    arrive()
    curtain.inert = false
    curtain.style.removeProperty('display')
    pipeline.continueRefinement()
    quick.finish()
    quick = undefined
    performance.mark('detail-ready', { detail: { position: p.toArray(), yaw: camera.rotation.y, pitch: camera.rotation.x } })
  } else if (document.activeElement === document.body) start.focus()
  if (location.hash === '#stadtkarte' || location.hash === '#untergrund') panel('atlas')
  // Behind the start screen there is time to fetch what stands behind the visitor.
  const surroundings = (async () => {
    if (!curtain.hidden && !lifetime.signal.aborted) {
      for (const _ of pipeline.lookAround()) {
        await pipeline.settled(lifetime.signal)
        await breathe()
        if (curtain.hidden || lifetime.signal.aborted) break
      }
    }
    // The initial uploads are complete. Reclaim their CPU copies even if
    // the visitor stays on the welcome screen or detail downloads stall.
    if (light && !lifetime.signal.aborted) void pipeline.release().catch(console.warn)
  })()
  const { dataset } = document.documentElement
  Promise.all([pipeline.simplified, surroundings, firstVisit])
    .then(async () => {
      if (choices.saving()) {
        close()
        return
      }
      const inside = () => level < 0 || (p.y < 48 && p.z < 0 && p.z > -95 &&
        Math.abs(p.x) < (p.z < -42 && p.z > -73 ? 30 : 23))
      const stopped = () => lifetime.signal.aborted
      let previous: boolean | undefined
      let carving: Promise<void> | undefined
      // Limit simultaneous decodes on a small device. A strong GPU can
      // receive the HDR sky while the entrance mesh is still in flight.
      const serial = light && progressive
      let scans = serial ? new Promise<void>(resolve => setTimeout(resolve, 400)) : Promise.resolve()
      const schedule = (job: () => Promise<void>) => {
        const task = (serial ? scans.then(job) : job()).catch(console.warn)
        if (serial) scans = task
        return task
      }
      updateArea = () => {
        if (stopped()) return
        if (!carving && !inside() && Math.hypot(p.x - 34, p.y - 12, p.z + 60) < 46) {
          carving = schedule(async () => { await fullEntrance(); await pipeline.upgrade(true) })
        }
        if (previous === inside()) return
        previous = inside()
        scans = scans.then(() => refine(async (texture, image) => {
          lifetime.signal.throwIfAborted()
          await pipeline.refresh(texture, image, () => new Promise(requestAnimationFrame))
          dirty = true
        }, inside, stopped)).catch(console.warn)
      }
      updateArea()
      await Promise.all([scans, carving, schedule(async () => { await fullSky(); await pipeline.upgrade(false) })])
    })
    .catch(console.warn)
    .finally(() => {
      if (lifetime.signal.aborted) return
      dataset.complete = ''
      // Phones translate the night only if somebody asks for it.
      // Translating holds up the picture, so wait until nobody is moving.
      if (!light) {
        nightPending = true
        setTimeout(() => pipeline.warmUnderground(), 800)
      }
      if (light) for (const wait of [1500, 20000, 60000]) setTimeout(() => void pipeline.release(), wait)
    })
}
