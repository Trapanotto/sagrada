import { facadeLight, solarAltitude, solarWindow, type Season } from './daylight'
import { stationTitle, uiText } from './i18n'

const x = (hour: number) => 16 + (hour - 7) * 38
const y = (altitude: number | null) => 108 - (altitude ?? 0) * 1.2

/** Reuse the curve between season changes. Only the time marker moves. */
export function solarChart(slider: HTMLInputElement) {
  const facades = facadeChart(slider)
  const canvas = document.querySelector<HTMLCanvasElement>('#solar-arc')!
  const height = document.querySelector<HTMLElement>('#solar-info span')!
  const setting = document.querySelector<HTMLElement>('#solar-info span:last-child')!
  const ctx = canvas.getContext('2d')
  let cached: Season | undefined
  const base = document.createElement('canvas')
  base.width = canvas.width
  base.height = canvas.height
  const graph = base.getContext('2d')

  function drawCurve(season: Season) {
    if (!graph) return
    const { sunrise, sunset } = solarWindow(season)
    graph.fillStyle = '#171d2a'
    graph.fillRect(0, 0, base.width, base.height)
    const start = Math.max(7, sunrise ?? 7)
    const sky = graph.createLinearGradient(0, 0, 0, 110)
    sky.addColorStop(0, '#594a3c')
    sky.addColorStop(1, '#352720')
    graph.fillStyle = sky
    graph.fillRect(x(start), 0, x(sunset) - x(start), base.height)
    graph.strokeStyle = '#ffffff35'
    graph.lineWidth = 2
    graph.beginPath()
    graph.moveTo(x(7), y(0))
    graph.lineTo(x(23), y(0))
    for (let h = 7; h <= 23; h++) {
      graph.moveTo(x(h), y(0))
      graph.lineTo(x(h), h % 3 ? 116 : 124)
    }
    graph.stroke()
    graph.beginPath()
    graph.moveTo(x(start), y(solarAltitude(start, season)))
    for (let i = Math.ceil(start * 12); i < sunset * 12; i++) {
      graph.lineTo(x(i / 12), y(solarAltitude(i / 12, season)))
    }
    graph.lineTo(x(sunset), y(0))
    graph.strokeStyle = '#ffda91'
    graph.lineWidth = 4
    graph.stroke()
    graph.lineTo(x(start), y(0))
    graph.fillStyle = '#ffaa3340'
    graph.fill()
    cached = season
  }

  function scrub(event: PointerEvent) {
    const rect = canvas.getBoundingClientRect()
    const pixel = (event.clientX - rect.left) * canvas.width / rect.width
    const value = Math.max(7, Math.min(23, 7 + Math.round((pixel - x(7)) / 9.5) / 4))
    if (event.type !== 'pointerdown' && value === slider.valueAsNumber) return
    slider.valueAsNumber = value
    slider.dispatchEvent(new Event('input', { bubbles: true }))
  }
  canvas.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0) return
    canvas.setPointerCapture(event.pointerId)
    slider.focus({ preventScroll: true })
    scrub(event)
  }
  canvas.onpointermove = event => {
    if (canvas.hasPointerCapture(event.pointerId)) scrub(event)
  }

  return (hour: number, season: Season) => {
    const u = uiText()
    facades(hour, season)
    const altitude = solarAltitude(hour, season)
    const description = altitude === null ? u.solarBelow : u.solarHeight + ' ' + Math.round(altitude) + '°'
    if (height.textContent !== description) height.textContent = description
    const minute = Math.round(solarWindow(season).sunset * 60)
    const sunset = season === 'rundgang' ? '' : u.sunset + ' ' + Math.floor(minute / 60) + ':' + String(minute % 60).padStart(2, '0')
    if (setting.textContent !== sunset) setting.textContent = sunset
    if (!ctx || !graph) return
    if (season !== cached) drawCurve(season)
    ctx.drawImage(base, 0, 0)
    ctx.fillStyle = '#ffffff66'
    ctx.fillRect(x(hour) - 1, 0, 2, canvas.height)
    ctx.beginPath()
    ctx.arc(x(hour), y(altitude), 10, 0, 2 * Math.PI)
    ctx.fillStyle = altitude === null ? '#b5c9f4' : '#ffdf87'
    ctx.fill()
    ctx.lineWidth = 3
    ctx.strokeStyle = '#211d1a'
    ctx.stroke()
  }
}

// Keep the four light bands off the time-lapse update path until requested.
function facadeChart(slider: HTMLInputElement) {
  const panel = document.querySelector<HTMLDetailsElement>('#facade-light')!
  const rows = panel.querySelector('div')!
  let current: Season = 'rundgang', time = 7
  let drawn: Season | undefined, language: ReturnType<typeof uiText> | undefined
  let charts: { ctx: CanvasRenderingContext2D, base: HTMLCanvasElement }[] = []
  function render() {
    const u = uiText()
    if (language !== u) {
      panel.querySelector('summary')!.textContent = u.facadeLight
      panel.querySelector('p')!.textContent = u.facadeHint
      language = u
      drawn = undefined
    }
    if (!panel.open) return
    if (drawn !== current) {
      drawn = current
      charts = []
      rows.replaceChildren(...facadeLight(current).map(({ station, peak, samples }) => {
        const button = document.createElement('button')
        const label = document.createElement('span')
        label.textContent = stationTitle(station)
        const clock = document.createElement('b')
        const minutes = 420 + peak * 15
        clock.textContent = peak < 0 ? u.indirect :
          String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0')
        button.disabled = peak < 0
        button.onclick = () => {
          slider.valueAsNumber = 7 + peak / 4
          slider.dispatchEvent(new Event('input', { bubbles: true }))
        }
        const strip = document.createElement('canvas')
        strip.width = 650
        strip.height = 22
        strip.setAttribute('aria-hidden', 'true')
        const base = strip.cloneNode() as HTMLCanvasElement
        const ctx = strip.getContext('2d'), graph = base.getContext('2d')
        if (ctx && graph) {
          graph.fillStyle = '#141a26'
          graph.fillRect(0, 0, base.width, base.height)
          graph.fillStyle = '#ffd073'
          samples.forEach((light, index) => {
            graph.globalAlpha = Math.sqrt(light)
            graph.fillRect(index * 10, 0, 10, base.height)
          })
          graph.globalAlpha = 0.65
          graph.fillStyle = '#fff'
          for (let tick = 5; tick <= 645; tick += 160) graph.fillRect(tick - 1, 15, 2, 7)
          charts.push({ ctx, base })
        }
        button.append(label, clock, strip)
        return button
      }))
    }
    const marker = Math.round(5 + (time - 7) * 40)
    for (const { ctx, base } of charts) {
      ctx.drawImage(base, 0, 0)
      ctx.fillStyle = '#251b12'
      ctx.fillRect(marker - 4, 0, 9, base.height)
      ctx.fillStyle = '#fff'
      ctx.fillRect(marker - 2, 0, 5, base.height)
    }
  }
  panel.ontoggle = () => {
    render()
    if (panel.open) panel.scrollIntoView({ block: 'nearest' })
  }
  return (hour: number, season: Season) => {
    current = season
    time = hour
    render()
  }
}
