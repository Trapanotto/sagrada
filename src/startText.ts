export const languages = ['de', 'en', 'es', 'ca'] as const
export type Lang = (typeof languages)[number]

const STORAGE_KEY = 'sprache'
const isLang = (v: unknown): v is Lang => languages.includes(v as Lang)

function initialLang(): Lang {
  if (typeof location !== 'undefined') {
    const q = new URLSearchParams(location.search).get('lang')
    if (isLang(q)) return q
  }
  try {
    const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null
    if (isLang(saved)) return saved
  } catch {}
  // Always default to German when no explicit preference is given.
  return 'de'
}

let current: Lang = initialLang()
if (typeof document !== 'undefined') document.documentElement.lang = current
const listeners = new Set<(lang: Lang) => void>()

export const getLang = (): Lang => current

export function setLang(next: Lang, persist = true) {
  if (next === current && persist) return
  current = next
  if (typeof document !== 'undefined') document.documentElement.lang = next
  if (persist) {
    let saved = false
    try {
      localStorage.setItem(STORAGE_KEY, next)
      saved = localStorage.getItem(STORAGE_KEY) === next
    } catch {}
    // An explicit link takes precedence over storage. If preferences are
    // blocked, keep the choice in this tab across reloads and GPU recovery.
    if (typeof location !== 'undefined' && typeof history !== 'undefined') {
      const page = new URL(location.href)
      if ((!saved || page.searchParams.has('lang')) && page.searchParams.get('lang') !== next) {
        page.searchParams.set('lang', next)
        try {
          history.replaceState(history.state, '', page)
        } catch {
          // Sandboxed frames may also forbid history changes.
        }
      }
    }
  }
  for (const fn of listeners) fn(next)
}

export function onLangChange(fn: (lang: Lang) => void) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

// The initial screen supports every language before loading the visit.
export const startTexts = {
  de: {
    stations: [
      'Säulenwald',
      'Licht der Geburt',
      'Vierung',
      'Hochaltar',
      'Apsis',
      'Passionsfassade',
      'Glorienfassade',
      'Geburtsfassade',
      'Plaça de Gaudí',
      'Glockentürme',
      'Turm Jesu Christi',
      'Eixample',
      'Chorempore',
      'Glockenbrücke',
      'Wendeltreppe',
    ],
    ui: {
      curtainSub: 'Virtueller Rundgang',
      progress: 'Ladefortschritt',
      loadFailed: 'Laden fehlgeschlagen. WebGL 2 und Verbindung prüfen.',
      restoring: 'Grafik wird wiederhergestellt…',
      retry: 'Erneut versuchen',
      miniEnter: 'Begehbare 3D-Ansicht laden',
      miniTitle: '3D-Modell der Basilika',
      miniHint: 'Drehen · Ziehen oder Pfeiltasten',
      miniLess: 'Verkleinern',
      miniMore: 'Vergrößern',
      firstPlace: 'Startort',
      linkedPlace: 'Verlinkter Ort',
      saveData: 'Daten sparen · Zusatztexturen überspringen',
      curtainLoading: 'Die Basilika wird aufgebaut',
      curtainLight: 'Licht und Schatten werden berechnet',
      walks: 'Rundgänge',
      backAria: 'Vorheriger Ort',
      nextAria: 'Nächster Ort',
      langLabel: 'Sprache',
    },
  },
  en: {
    stations: [
      'Forest of Columns',
      'Light of Nativity',
      'Crossing',
      'High Altar',
      'Apse',
      'Passion Facade',
      'Glory Facade',
      'Nativity Facade',
      'Plaça de Gaudí',
      'Bell Towers',
      'Tower of Jesus Christ',
      'Eixample',
      'Choir Gallery',
      'Bell Bridge',
      'Spiral Staircase',
    ],
    ui: {
      curtainSub: 'Virtual Tour',
      progress: 'Loading progress',
      loadFailed: 'Loading failed. Check WebGL 2 support and your connection.',
      restoring: 'Restoring graphics…',
      retry: 'Try again',
      miniEnter: 'Load walkable 3D view',
      miniTitle: '3D model of the basilica',
      miniHint: 'Rotate · Drag or use arrow keys',
      miniLess: 'Zoom out',
      miniMore: 'Zoom in',
      firstPlace: 'Start at',
      linkedPlace: 'Linked destination',
      saveData: 'Save data · skip extra textures',
      curtainLoading: 'Building the basilica',
      curtainLight: 'Calculating light and shadows',
      walks: 'Tours',
      backAria: 'Previous place',
      nextAria: 'Next place',
      langLabel: 'Language',
    },
  },
  es: {
    stations: [
      'Bosque de columnas',
      'Luz de la Natividad',
      'Crucero',
      'Altar mayor',
      'Ábside',
      'Fachada de la Pasión',
      'Fachada de la Gloria',
      'Fachada del Nacimiento',
      'Plaça de Gaudí',
      'Campanarios',
      'Torre de Jesús',
      'Eixample',
      'Tribuna del coro',
      'Puente de campanas',
      'Escalera de caracol',
    ],
    ui: {
      curtainSub: 'Recorrido virtual',
      progress: 'Progreso de carga',
      loadFailed: 'Error de carga. Comprueba la compatibilidad con WebGL 2 y la conexión.',
      restoring: 'Restaurando los gráficos…',
      retry: 'Reintentar',
      miniEnter: 'Cargar visita en 3D',
      miniTitle: 'Modelo 3D de la basílica',
      miniHint: 'Gira · Arrastra o usa las flechas',
      miniLess: 'Alejar',
      miniMore: 'Acercar',
      firstPlace: 'Punto de partida',
      linkedPlace: 'Destino del enlace',
      saveData: 'Ahorrar datos · omitir texturas extra',
      curtainLoading: 'Construyendo la basílica',
      curtainLight: 'Calculando luz y sombras',
      walks: 'Rutas',
      backAria: 'Lugar anterior',
      nextAria: 'Siguiente lugar',
      langLabel: 'Idioma',
    },
  },
  ca: {
    stations: [
      'Bosc de columnes',
      'Llum de la Nativitat',
      'Creuer',
      'Altar major',
      'Absis',
      'Façana de la Passió',
      'Façana de la Glòria',
      'Façana del Naixement',
      'Plaça de Gaudí',
      'Campanars',
      'Torre de Jesús',
      'Eixample',
      'Tribuna del cor',
      'Pont de campanes',
      'Escala de cargol',
    ],
    ui: {
      curtainSub: 'Recorregut virtual',
      progress: 'Progrés de càrrega',
      loadFailed: 'Error de càrrega. Comprova la compatibilitat amb WebGL 2 i la connexió.',
      restoring: 'Restaurant els gràfics…',
      retry: 'Torna-ho a provar',
      miniEnter: 'Carrega la visita en 3D',
      miniTitle: 'Model 3D de la basílica',
      miniHint: 'Gira · Arrossega o usa les fletxes',
      miniLess: 'Allunya',
      miniMore: 'Apropa',
      firstPlace: 'Punt de partida',
      linkedPlace: 'Destinació de l’enllaç',
      saveData: 'Estalvia dades · omet textures extres',
      curtainLoading: 'Construint la basílica',
      curtainLight: 'Calculant llum i ombres',
      walks: 'Rutes',
      backAria: 'Lloc anterior',
      nextAria: 'Següent lloc',
      langLabel: 'Idioma',
    },
  },
}

export const startText = (lang: Lang = current) => startTexts[lang].ui
export const stationTitle = (index: number, lang: Lang = current) =>
  startTexts[lang].stations[index] ?? startTexts.de.stations[index]
