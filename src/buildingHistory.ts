import { getLang, languages, uiText } from './i18n'
import type { PerspectiveCamera } from 'three'
import type { Stage } from './fabric'

type Translation = [string, string, string, string]
const text = (copy: Translation) => copy[languages.indexOf(getLang())]
export const historyLabel = () =>
  text(['Zeitreise', 'Time travel', 'Viaje en el tiempo', 'Viatge en el temps'])
type Milestone = Extract<Stage, number> | 1882 | 'complete'
// Source: https://sagradafamilia.org/en/history-of-the-temple
export const milestones: [Milestone, Translation][] = [
  [
    1882,
    [
      'Am 19. März wird der Grundstein gelegt. Die Linien zeigen den späteren Grundriss.',
      'The cornerstone is laid on 19 March. The lines show the later floor plan.',
      'El 19 de marzo se coloca la primera piedra. Las líneas muestran la planta posterior.',
      'El 19 de març es posa la primera pedra. Les línies mostren la planta posterior.',
    ],
  ],
  [
    1925,
    [
      'Der Barnabasturm ist der einzige Glockenturm, den Gaudí vollendet sieht.',
      'The Barnabas tower is the only bell tower Gaudí sees completed.',
      'El de Bernabé es el único campanario que Gaudí ve terminado.',
      'El de Bernabé és l’únic campanar que Gaudí veu acabat.',
    ],
  ],
  [
    1952,
    [
      'Die Geburtsfassade mit ihren vier Glockentürmen wird erstmals beleuchtet.',
      'The Nativity façade and its four bell towers are lit for the first time.',
      'Se ilumina por primera vez la fachada del Nacimiento con sus cuatro campanarios.',
      'S’il·lumina per primer cop la façana del Naixement amb els quatre campanars.',
    ],
  ],
  [
    1976,
    [
      'Die vier Glockentürme der Passionsfassade sind fertig. Zwischen den Fassaden fehlt noch das Kirchenschiff.',
      'The four Passion bell towers are complete. The nave has yet to connect the façades.',
      'Se terminan los cuatro campanarios de la Pasión. Aún falta la nave entre las fachadas.',
      'S’acaben els quatre campanars de la Passió. Encara falta la nau entre les façanes.',
    ],
  ],
  [
    2010,
    [
      'Das Kirchenschiff ist überdacht. Am 7. November weiht Papst Benedikt XVI. die Basilika.',
      'The nave is covered. Pope Benedict XVI consecrates the basilica on 7 November.',
      'La nave ya tiene cubierta. El 7 de noviembre Benedicto XVI consagra la basílica.',
      'La nau ja té coberta. El 7 de novembre Benet XVI consagra la basílica.',
    ],
  ],
  [
    2021,
    [
      'Der zwölfzackige Stern krönt den 138 Meter hohen Marienturm über der Apsis.',
      'A twelve-pointed star crowns the 138-metre tower of Mary above the apse.',
      'Una estrella de doce puntas corona la torre de María, de 138 metros, sobre el ábside.',
      'Un estel de dotze puntes corona la torre de Maria, de 138 metres, sobre l’absis.',
    ],
  ],
  [
    2023,
    [
      'Die vier Türme der Evangelisten werden gemeinsam eingeweiht. Sie umgeben die Vierung.',
      'The four towers of the Evangelists around the crossing are inaugurated together.',
      'Se inauguran las cuatro torres de los evangelistas que rodean el crucero.',
      'S’inauguren les quatre torres dels evangelistes que envolten el creuer.',
    ],
  ],
  [
    2026,
    [
      'Das Kreuz vollendet die Außenform des Turms Jesu Christi. An der Glorienfassade wird weitergebaut.',
      'The cross completes the exterior of the tower of Jesus Christ. Work continues on the Glory façade.',
      'La cruz completa el exterior de la torre de Jesucristo. Continúan las obras en la fachada de la Gloria.',
      'La creu completa l’exterior de la torre de Jesucrist. Continuen les obres a la façana de la Glòria.',
    ],
  ],
  [
    'complete',
    [
      'Entwurf für die Glorienfassade mit vier weiteren Türmen. Das Modell zeigt eine mögliche Vollendung.',
      'Four more towers rise above the Glory façade in this artistic interpretation of the finished basilica.',
      'Cuatro torres más se alzan sobre la fachada de la Gloria en esta interpretación artística del proyecto.',
      'Quatre torres més s’alcen sobre la façana de la Glòria en aquesta interpretació artística del projecte.',
    ],
  ],
]

export function buildingHistory(
  camera: PerspectiveCamera,
  signal: AbortSignal,
  host: {
    enter: () => boolean
    select: (year: Milestone) => void
    state: () => 'ready' | 'pending' | 'failed'
    redraw: () => void
    restore: () => void
  },
) {
  const root = document.querySelector<HTMLElement>('#history-view')!
  const el = (s: string) => root.querySelector<HTMLElement>(s)!
  const play = root.querySelector<HTMLButtonElement>('#history-play')!
  let index = 0,
    angle = 0,
    elapsed = 0,
    playing = false
  let saved: PerspectiveCamera | undefined
  let status = ''
  const buttons = milestones.map((_, i) => {
    const b = document.createElement('button')
    b.onclick = () => {
      pause()
      select(i)
    }
    el('.history-years').append(b)
    return b
  })
  function frameView() {
    if (!saved) return
    const a = ((angle + 1) * Math.PI) / 4
    // Fit both the footprint and the cross in the strip between the two panels.
    // Keep this projection independent of the year, including on a small phone.
    const distance = 204
    const top = Math.min(0.23, el('.history-heading').getBoundingClientRect().bottom / innerHeight)
    const bottom = Math.max(
      top + 0.31,
      el('.history-console').getBoundingClientRect().top / innerHeight - 0.012,
    )
    const high = Math.atan2(175 - 152, distance - 14)
    const low = Math.atan2(-152, distance - 55)
    camera.position.set(distance * Math.sin(a), 152, -48 + distance * Math.cos(a))
    camera.lookAt(0, 152 + distance * Math.tan((high + low) / 2), -48)
    const slope = Math.max(Math.tan((high - low) / 2) / (bottom - top), (0.29 * innerHeight) / innerWidth)
    camera.fov = (2 * Math.atan(slope) * 180) / Math.PI
    camera.setViewOffset(
      innerWidth,
      innerHeight,
      0,
      (innerHeight * (1 - top - bottom)) / 2,
      innerWidth,
      innerHeight,
    )
    host.redraw()
  }
  function updateStatus() {
    const next = milestones[index][0] === 'complete' ? host.state() : 'ready'
    if (status === next) return
    status = next
    el('p').textContent =
      next === 'pending'
        ? text(['Modell wird geladen …', 'Loading model …', 'Cargando modelo …', 'Carregant el model …'])
        : next === 'failed'
          ? text([
              'Modell fehlt. Zum erneuten Laden den Entwurf wählen.',
              'Model unavailable. Select the design again to retry.',
              'Modelo no disponible. Selecciona el proyecto para reintentar.',
              'Model no disponible. Tria el projecte per tornar-ho a provar.',
            ])
          : text(milestones[index][1])
  }
  function select(i: number) {
    index = Math.max(0, Math.min(i, buttons.length - 1))
    elapsed = 0
    for (const [j, b] of buttons.entries()) b.ariaPressed = String(j === index)
    const year = milestones[index][0]
    el('strong').textContent = buttons[index].textContent
    host.select(year)
    status = ''
    updateStatus()
    if (index === buttons.length - 1) pause()
  }
  function pause() {
    playing = false
    play.ariaPressed = 'false'
    play.textContent = '▶'
    play.title = play.ariaLabel = text([
      'Zeitreise abspielen',
      'Play timeline',
      'Reproducir cronología',
      'Reprodueix la cronologia',
    ])
  }
  play.onclick = () => {
    if (playing) return pause()
    if (index === buttons.length - 1) select(0)
    playing = true
    play.ariaPressed = 'true'
    play.title = play.ariaLabel = uiText().pause
    play.textContent = 'Ⅱ'
  }
  function close() {
    if (!saved) return
    pause()
    root.hidden = true
    camera.position.copy(saved.position)
    camera.quaternion.copy(saved.quaternion)
    camera.clearViewOffset()
    camera.fov = saved.fov
    camera.updateProjectionMatrix()
    saved = undefined
    host.restore()
  }
  el('#history-close').onclick = close
  el('#history-turn').onclick = () => {
    angle = (angle + 1) % 8
    frameView()
  }
  addEventListener('blur', pause, { signal })
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) pause()
    },
    { signal },
  )
  signal.addEventListener('abort', close, { once: true })
  return {
    get active() {
      return !!saved
    },
    open() {
      if (saved || !host.enter()) return
      saved = camera.clone()
      root.hidden = false
      angle = 0
      el('h2').textContent = historyLabel()
      el('small').textContent = text([
        'Bauphasen vereinfacht · heutiges Barcelona',
        'Simplified stages · present-day Barcelona',
        'Etapas simplificadas · Barcelona actual',
        'Etapes simplificades · Barcelona actual',
      ])
      el('#history-close').ariaLabel = el('#history-close').title = uiText().close
      el('#history-turn span').textContent = text([
        'Ansicht drehen',
        'Rotate view',
        'Girar vista',
        'Gira la vista',
      ])
      buttons.forEach((b, i) => {
        const year = milestones[i][0]
        b.textContent =
          year === 'complete' ? text(['Entwurf', 'Design', 'Proyecto', 'Projecte']) : String(year)
      })
      pause()
      select(0)
      frameView()
      buttons[0].focus({ preventScroll: true })
    },
    close,
    resize: frameView,
    frame(dt: number) {
      if (!saved) return
      if (status === 'pending') updateStatus()
      if (playing && !document.hidden && (elapsed += dt) >= 6) select(index + 1)
    },
    key(e: KeyboardEvent) {
      if (e.ctrlKey || !['Escape', 'ArrowRight', 'ArrowLeft', 'Home', 'End', 'Space'].includes(e.code)) return
      if (e.code === 'Space' && e.target instanceof HTMLButtonElement) return
      e.preventDefault()
      if (e.code === 'Escape') return close()
      if (e.code === 'Space') return play.click()
      pause()
      select(
        e.code === 'Home'
          ? 0
          : e.code === 'End'
            ? buttons.length - 1
            : index + (e.code === 'ArrowRight' ? 1 : -1),
      )
      buttons[index].focus({ preventScroll: true })
    },
  }
}
