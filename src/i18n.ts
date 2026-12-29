import type { Tier } from './quality'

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

type WalkText = { title: string; description: string; notes: [string, string, string, string, string] }

export type Dict = {
  tiers: Record<Tier, string>
  stations: string[]
  areas: { title: string; tags: string }[]
  walks: WalkText[]
  labels: Record<string, string>
  decks: Record<string, string>
  deckTitles: Record<string, string>
  ui: {
    curtainSub: string
    miniEnter: string
    miniTitle: string
    miniHint: string
    miniLess: string
    miniMore: string
    firstPlace: string
    linkedPlace: string
    saveData: string
    curtainLoading: string
    curtainLight: string
    progress: string
    loadFailed: string
    restoring: string
    retry: string
    start: string
    choose: string
    introduction: string
    guidedTours: string
    moreTools: string
    cinema: string
    cinemaHint: string
    enter: string
    stopEsc: string
    reliefs: string
    enterTitle: string
    subjectLabel: string
    distanceLabel: string
    hopePortal: string
    birthPortal: string
    faithPortal: string
    onfoot: string
    hope: string
    birth: string
    faith: string
    street: string
    group: string
    closeup: string
    saveComparison: string
    compareLight: string
    lensMode: string
    lensHelp: string
    lensSize: string
    splitView: string
    sameTime: string
    compareEra: string
    compareHour: string
    applyLight: string
    compareFailed: string
    timeLabel: string
    sunPath: string
    facadeLight: string
    facadeHint: string
    indirect: string
    solarHeight: string
    solarBelow: string
    sunset: string
    morning: string
    noon: string
    evening: string
    night: string
    lapse: string
    rain: string
    seasonRundgang: string
    seasonWinter: string
    seasonEquinox: string
    seasonSommer: string
    era2026: string
    eraComplete: string
    menu: string
    walks: string
    walkMode: string
    flyMode: string
    jump: string
    rise: string
    descend: string
    flightMode: string
    flightHint: string
    walkHint: string
    controls: string
    fullscreen: string
    fullscreenFailed: string
    close: string
    ambientSound: string
    dragHint: string
    backAria: string
    nextAria: string
    finishAria: string
    finish: string
    watchFilm: string
    autoTour: string
    restartTour: string
    narrate: string
    noVoice: string
    leaveAria: string
    map: string
    mapKeys: string
    directions: string
    replayRecent: string
    recentPlaces: string
    recentInfo: string
    recentClear: string
    recentEmpty: string
    nearby: string
    onlyUnseen: string
    previousSubject: string
    nextSubject: string
    binoculars: string
    sights: string
    noSights: string
    nearHint: string
    discovered: string
    surprise: string
    allSeen: string
    searchPlaceholder: string
    renameView: string
    confirmName: string
    saveView: string
    viewSaved: string
    myTour: string
    planTour: string
    chooseStops: string
    tourShelf: string
    editTour: string
    reverseTour: string
    copyTour: string
    addStop: string
    earlierStop: string
    laterStop: string
    removeStop: string
    importTour: string
    exportTour: string
    badTour: string
    duplicateTour: string
    tourImported: string
    tourName: string
    saveTour: string
    tourSaved: string
    deleteTour: string
    toursChanged: string
    fullTours: string
    openView: string
    offMap: string
    savedViews: string
    removeView: string
    undoView: string
    temporaryViews: string
    viewUnavailable: string
    viewsFull: string
    areasLabel: string
    pictureLabel: string
    areasBack: string
    details: string
    resultSingular: string
    resultPlural: string
    noMatch: string
    placesSub: string
    placesTitle: string
    atlasSub: string
    routePlaces: string
    mapLevel: string
    faceBasilica: string
    directDistance: string
    aimView: string
    aimHint: string
    selectionSub: string
    selectionTitle: string
    selectionIntro: string
    sheetHint: string
    printWalk: string
    walkMap: string
    cameraHeight: string
    pickStop: string
    stopsSeen: string
    resumeWalk: string
    startWalk: string
    allPlaces: string
    footSub: string
    footTitle: string
    previewPath: string
    pathBack: string
    remaining: string
    pathStart: string
    footExplain: string
    footExplainFly: string
    footExplainLift: string
    footNoRoom: string
    footLink: string
    instrSub: string
    instrTitle: string
    instrIntro: string
    sharpTitle: string
    sharpDesc: string
    fluidTitle: string
    fluidDesc: string
    langLabel: string
    motionLabel: string
    motionSystem: string
    motionSteady: string
    motionReduced: string
    motionFullHelp: string
    motionSteadyHelp: string
    motionReducedHelp: string
    tierLabel: string
    tierAuto: string
    photoFormat: string
    screenFormat: string
    gridToggle: string
    tipMouse: string
    tipTouch: string
    lookTip: string
    soundTitle: string
    soundOffTitle: string
    photoTitle: string
    photoCapturing: string
    photoCancel: string
    photoSaved: string
    photoFailed: string
    mapNoRoom: string
    undergroundFlyHint: string
    seaFlyHint: string
    freeExplore: string
    underground: string
    onFootSub: string
    of: string
    playOrgan: string
    stop: string
    continueRide: string
    pause: string
    liftUpSurface: string
    liftDownMetro: string
    liftDownCrypt: string
    liftUp60: string
    descentTransept: string
    stairs: string
    onFootShort: string
  }
}

const de: Dict = {
  tiers: { leicht: 'Leicht', mittel: 'Mittel', hoch: 'Hoch', ultra: 'Ultra' },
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
  areas: [
    { title: 'Innenraum', tags: 'Kirche Basilika Chor' },
    { title: 'Fassaden', tags: 'Skulpturen Figuren Portale' },
    { title: 'Türme', tags: 'Aufzug Brücke Turm' },
    { title: 'Garten', tags: 'Park Teich Pflanzen Platz' },
  ],
  walks: [
    {
      title: 'Licht im Stein',
      description: 'Vom ersten Lichtstreifen auf dem Boden bis zu den hohen Fenstern der Apsis.',
      notes: [
        'Folge dem hellen Streifen über den Mittelgang bis zum Fenster links. Stell die Uhr auf morgens und vergleiche die Farben.',
        'Sieh durch die feinen Linien im blauen Glas. Was wirkt aus der Nähe wie ein Mosaik und aus der Ferne wie eine einzige Farbe?',
        'Such die vier roten Säulen. Folge einer Verzweigung nach oben, bis sie in die Fächer des Gewölbes übergeht.',
        'Unter dem goldenen Baldachin hängen kleine Leuchten. Zoome heran und folge den dünnen Seilen nach oben.',
        'Dreh dich langsam von den warmen zu den blauen Scheiben. Wo treffen sich die beiden Farben im Halbrund?',
      ],
    },
    {
      title: 'Der Aufstieg',
      description: 'Über die Wendeltreppe zur Empore und mit einem Sprung hinauf zur Glockenbrücke.',
      notes: [
        'Schau in die Spirale. Innen sind die Stufen schmal, außen fächern sie sich auf. Du kannst selbst hinaufgehen oder zur Empore springen.',
        'Die leuchtenden Medaillons an den Säulen liegen jetzt fast auf Augenhöhe. Schau zwischen den Ästen hindurch auf die gegenüberliegende Fensterwand.',
        'An der Glocke siehst du den Übergang vom Holzjoch zum Metall. Dreh dich um und suche die zweite Glocke.',
        'Zoome an einen Turmschaft heran. Verfolge, wie sich die Reihen der Öffnungen zur Spitze hin verengen.',
        'Das Kreuz markiert die höchste Stelle im Modell. Verkleinere die Ansicht, bis du auch die umliegenden Turmgruppen erkennst.',
      ],
    },
    {
      title: 'Vier Seiten',
      description: 'Vom Teich über die drei Portale bis zum Blick von oben auf die ganze Basilika.',
      notes: [
        'Suche die Spiegelung der Fassade im Teich. Hebe dann den Blick und suche darin die Turmspitzen.',
        'Wähle oben ein Motiv und dann „Detail“. Verfolge Marias Hände von der Geburt über die Flucht bis zur Begegnung mit Elisabeth.',
        'Hier bilden schräge Stützen und ein großer Dreiecksgiebel die Silhouette. Vergleiche ihre Schatten mit den Nischen der Geburtsfassade.',
        'Schau über das Hauptportal. Folge den Speichen des runden Fensters von der Mitte bis zum steinernen Rahmen.',
        'Von hier siehst du zwei Seiten zugleich. Suche die Passionsfassade und die Glorienfassade und vergleiche die Höhe ihrer Türme mit den Türmen über der Vierung.',
      ],
    },
    {
      title: 'Unter der Basilika',
      description: 'Vom Gewölbe der Krypta über Gaudís Grab zum Hängemodell und in die Werkstatt.',
      notes: [
        'Folge einer Rippe vom blauen Kreis an der Decke bis zu den Säulen. Wo findest du die Kreisform am Boden wieder?',
        'Sieh auf die weißen Blumen am Grab. Folge dem rot-grünen Band im Boden und suche es auf der anderen Seite wieder.',
        'Links stehen die Farbmuster der Fenster, rechts die hellen Formen der Fassade. Welche Farben erkennst du aus dem Kirchenschiff wieder?',
        'Gehe ein Stück zur Seite und folge den Schnüren bis zu den Gewichten. Stell dir die hängenden Bögen auf den Kopf gedreht vor.',
        'Suche die kleinen Türme auf den Arbeitstischen. Vergleiche ihre Spitzen mit den Linien auf der blauen Zeichnung rechts.',
      ],
    },
    {
      title: 'Gesichter im Stein',
      description: 'Von der Geburt zur Passion. Fünf Nahansichten von Händen, Gesichtern und Gewändern.',
      notes: [
        'Folge Marias Blick zum Kind. Wo tragen ihre Hände den Körper, und wo verschwindet eine Hand unter dem Stoff?',
        'Schau auf die geschlossenen Augenlider und die leicht geöffneten Lippen. Vergleiche den Schatten unter der Nase mit den tiefen Falten im Tuch.',
        'Folge den Saiten der Harfe bis zu den Fingerspitzen. Hinter dem Instrument läuft eine lange Falte schräg über das Gewand.',
        'Wechsle den Blick von den Gesichtern links zu Petrus. Wie viele Bögen bildet sein Mantel unter dem gesenkten Kopf?',
        'Suche das Gesicht auf Veronikas Tuch. Vergleiche die Strahlen um das Gesicht mit den geraden Balken des Kreuzes rechts.',
      ],
    },
    {
      title: 'Unter dem Gewölbe',
      description: 'Vom verzweigten Kapitell zu den hohen Fenstern und über die Vierung zum Baldachin.',
      notes: [
        'Suche die leuchtenden Medaillons am Kapitell. Wie teilen sich die Äste darüber auf?',
        'Folge einer Schleife im runden Fenster. Wo kreuzt sie den nächsten Bogen?',
        'Vier Lichtpunkte bilden ein Quadrat. Folge den Rippen zu den farbigen Fenstern an den Seiten.',
        'Schau aus 41 Metern Höhe auf den Kreis im Boden. Von welcher Seite fällt das farbige Licht ein?',
        'Zwischen den Lampen hängen Trauben. Welche Formen ragen oben über den Rand des Baldachins?',
      ],
    },
  ],
  labels: {
    'Rund um die Basilika': 'Rund um die Basilika',
    Unterwegs: 'Unterwegs',
    Querschiff: 'Querschiff',
    Schwelle: 'Schwelle',
    Mittelportal: 'Mittelportal',
    Orgel: 'Orgel',
    Glockenturm: 'Glockenturm',
    Wendeltreppe: 'Wendeltreppe',
    'Freie Erkundung': 'Freie Erkundung',
    'Basilika · Kryptazugang': 'Basilika · Kryptazugang',
    'Flucht nach Ägypten': 'Flucht nach Ägypten',
    'Geburt Jesu': 'Geburt Jesu',
    'Maria und Elisabeth': 'Maria und Elisabeth',
    'Turm · Geburt': 'Turm · Geburt',
    'Turm · Passion': 'Turm · Passion',
    'Garten am Teich': 'Garten am Teich',
    'Plaça de Gaudí': 'Plaça de Gaudí',
    Krypta: 'Krypta',
    'Gaudís Grab': 'Gaudís Grab',
    Josefskapelle: 'Josefskapelle',
    Sakristei: 'Sakristei',
    Museum: 'Museum',
    'Museum · Hängemodell': 'Museum · Hängemodell',
    Hängemodell: 'Hängemodell',
    Modellwerkstatt: 'Modellwerkstatt',
    Technikraum: 'Technikraum',
    Tiefgarage: 'Tiefgarage',
    Metro: 'Metro',
    'Metro · Sagrada Família': 'Metro · Sagrada Família',
    'Metro · Eixample': 'Metro · Eixample',
    Verbindungstunnel: 'Verbindungstunnel',
    Kanalisation: 'Kanalisation',
    'Wendeltreppe · Krypta': 'Wendeltreppe · Krypta',
    'Treppe · Metro': 'Treppe · Metro',
    Teich: 'Teich',
  },
  decks: { '0': 'Basilika', '-10': 'Krypta & Museum', '-18': 'Metro & Kanal' },
  deckTitles: { '0': 'Rund um die Basilika', '-10': 'Krypta und Museum', '-18': 'Metro und Kanal' },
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
    saveData: 'Daten sparen · kompakte 3D-Ansicht',
    curtainLoading: 'Die Basilika wird aufgebaut',
    curtainLight: 'Licht und Schatten werden berechnet',
    start: 'Frei erkunden',
    choose: 'Auf der Karte auswählen',
    introduction: 'Entdecke Gaudís Meisterwerk',
    guidedTours: 'Geführte Rundgänge',
    moreTools: 'Weitere Werkzeuge',
    cinema: 'Kinomodus',
    cinemaHint: 'Zum Einblenden ins Bild tippen oder H drücken.',
    enter: 'Hineingehen',
    stopEsc: 'Anhalten · Esc',
    reliefs: 'Skulpturen',
    enterTitle: 'Durch das Mittelportal zur Vierung gehen',
    subjectLabel: 'Motiv',
    distanceLabel: 'Abstand',
    hopePortal: 'Hoffnungsportal',
    birthPortal: 'Portal der Liebe',
    faithPortal: 'Glaubensportal',
    onfoot: 'Zu Fuß',
    hope: 'Flucht',
    birth: 'Geburt',
    faith: 'Begegnung',
    street: 'Platz',
    group: 'Gruppe · 10 m',
    closeup: 'Detail · 3 m',
    saveComparison: 'Vergleich als JPEG speichern',
    compareLight: 'Vergleichen',
    lensMode: 'Kreisvergleich',
    lensHelp: 'A im Kreis, B außen. Ziehen oder Pfeiltasten zum Verschieben, Plus und Minus für die Größe.',
    lensSize: 'Kreisgröße ändern',
    splitView: 'Anteil der Ansicht A',
    sameTime: 'Gleiche Uhrzeit',
    compareEra: 'Glorienfassade in Ansicht B',
    compareHour: 'Uhrzeit für Ansicht B',
    applyLight: 'Übernehmen',
    compareFailed: 'Der Lichtvergleich ist nicht verfügbar.',
    timeLabel: 'Tageszeit',
    sunPath: 'Sonnenbahn',
    facadeLight: 'Fassadenlicht',
    facadeHint: 'Tippe auf eine Seite, um die Uhr auf den stärksten direkten Lichteinfall zwischen 7 und 23 Uhr zu stellen. Schatten bleiben unberücksichtigt.',
    indirect: 'Keine direkte Sonne',
    solarHeight: 'Sonnenhöhe',
    solarBelow: 'Sonne unter dem Horizont',
    sunset: 'Untergang',
    morning: 'Morgen',
    noon: 'Mittag',
    evening: 'Abend',
    night: 'Nacht',
    lapse: 'Zeitraffer',
    rain: 'Nach dem Regen',
    seasonRundgang: 'Rundgang',
    seasonWinter: 'Winter',
    seasonEquinox: 'Frühling',
    seasonSommer: 'Sommer',
    era2026: 'Baustelle 2026',
    eraComplete: 'Vollendet',
    menu: 'Orte',
    walks: 'Rundgänge',
    walkMode: 'Gehen',
    flyMode: 'Fliegen',
    jump: 'Hüpfen',
    rise: 'Steigen',
    descend: 'Sinken',
    flightMode: 'Flugmodus',
    flightHint: 'Leertaste steigt · Strg sinkt · F lässt dich fallen',
    walkHint: 'Fliegen (F) · Leertaste springt',
    controls: 'Steuerung',
    fullscreen: 'Vollbild',
    fullscreenFailed: 'Der Vollbildmodus konnte nicht gewechselt werden.',
    close: 'Schließen',
    ambientSound: 'Raumklang',
    dragHint: 'Zum Umsehen mit gedrückter Maustaste ziehen',
    backAria: 'Vorheriger Ort',
    nextAria: 'Nächster Ort',
    finishAria: 'Rundgang abschließen',
    finish: 'Fertig ✓',
    watchFilm: 'Als Film ansehen',
    autoTour: 'Automatischer Stationswechsel nach 15 Sekunden',
    restartTour: 'Rundgang automatisch von vorn abspielen',
    narrate: 'Rundgang vorlesen',
    noVoice: 'Sprachausgabe nicht verfügbar. Die Hinweise bleiben eingeblendet.',
    leaveAria: 'Rundgang verlassen',
    map: 'Karte',
    mapKeys: 'Karte öffnen (C) · Minikarte ausblenden (V)',
    directions: 'Zu Fuß ab hier',
    replayRecent: 'Als Rundgang starten',
    recentPlaces: 'Zuletzt besucht',
    recentInfo: 'Die letzten zwölf Orte in diesem Tab, neueste zuerst.',
    recentClear: 'Liste leeren',
    recentEmpty: 'Liste geleert. Der Entdeckungsstand bleibt erhalten.',
    previousSubject: 'Vorheriges Motiv',
    nextSubject: 'Nächstes Motiv',
    binoculars: 'Fernglas',
    sights: 'Motive im Bild',
    noSights: 'Keine passenden Motive in dieser Blickrichtung. Ändere den Blickwinkel.',
    nearby: 'In der Nähe',
    onlyUnseen: 'Nur unentdeckte Orte',
    nearHint: 'Luftlinie zum Kamerastandort. Das Fadenkreuz richtet den Blick auf das Motiv. Wände können die Sicht verdecken.',
    discovered: 'Entdeckt',
    surprise: 'Neues entdecken',
    allSeen: 'Alles entdeckt',
    searchPlaceholder: 'Ort oder Detail suchen',
    renameView: 'Ansicht umbenennen',
    confirmName: 'Namen speichern',
    saveView: 'Blick merken',
    viewSaved: 'Blick gemerkt',
    myTour: 'Eigener Rundgang',
    planTour: 'Route planen',
    chooseStops: 'Wähle mindestens zwei Ansichten in der gewünschten Reihenfolge. Erneutes Antippen entfernt eine Station.',
    tourShelf: 'Meine Routen',
    editTour: 'Route bearbeiten',
    reverseTour: 'Reihenfolge umkehren',
    copyTour: 'Als Kopie speichern',
    addStop: 'Ansicht hinzufügen',
    earlierStop: 'Nach oben',
    laterStop: 'Nach unten',
    removeStop: 'Station entfernen',
    importTour: 'Route importieren',
    exportTour: 'Route herunterladen',
    badTour: 'Diese Datei ist keine gültige Sagrada-Route.',
    duplicateTour: 'Diese Route ist bereits gespeichert.',
    tourImported: 'Route importiert',
    tourName: 'Routenname (optional)',
    saveTour: 'Route speichern',
    tourSaved: 'Route gespeichert',
    deleteTour: 'Route entfernen',
    toursChanged: 'Die Routen wurden in einem anderen Tab geändert. Bitte erneut auswählen.',
    fullTours: '12 Routen gespeichert. Entferne eine Route, um Platz zu schaffen.',
    openView: 'Ansicht öffnen',
    offMap: 'Außerhalb der Karte',
    savedViews: 'Meine Ansichten',
    removeView: 'Ansicht entfernen',
    undoView: 'Rückgängig',
    temporaryViews: 'Nur bis zum Neuladen gespeichert.',
    viewUnavailable: 'Beim nächsten Halt kannst du den Blick speichern.',
    viewsFull: '12 Ansichten gespeichert. Entferne eine für einen neuen Blick.',
    areasLabel: 'Bereiche',
    pictureLabel: 'Bild auf langsamen Geräten',
    areasBack: '← Alle Bereiche',
    details: 'Detailansichten',
    resultSingular: 'Treffer',
    resultPlural: 'Treffer',
    noMatch: 'Kein Treffer. Versuche zum Beispiel „Harfe“ oder „Garten“.',
    placesSub: 'Sagrada Família',
    placesTitle: 'Orte entdecken',
    atlasSub: 'Karte',
    routePlaces: 'Orte einblenden',
    mapLevel: 'Ebene',
    faceBasilica: 'Zur Basilika blicken',
    directDistance: 'Luftlinie',
    aimView: 'Blick ausrichten',
    aimHint: 'Wähle ein Ziel oder einen Punkt auf der Karte. Dein Standort bleibt gleich.',
    selectionSub: 'Rundgänge  /  Sagrada Família',
    selectionTitle: 'Dem Licht folgen',
    selectionIntro: 'Sechs Wege mit je fünf Stationen. Wähle dein Tempo und verändere das Licht an jedem Ort.',
    sheetHint: 'Im PDF führt jede Zeile direkt zur Station im virtuellen Rundgang.',
    printWalk: 'Drucken / PDF',
    walkMap: 'Lageplan und Höhen',
    cameraHeight: 'Kamerahöhe',
    pickStop: 'Station wählen',
    stopsSeen: 'Besucht',
    resumeWalk: 'Weiter',
    startWalk: 'Rundgang starten',
    allPlaces: 'Alle Orte',
    footSub: 'Vom aktuellen Standort',
    footTitle: 'Zu Fuß',
    previewPath: 'Weg vor dem Start anzeigen',
    pathBack: 'Ziele',
    remaining: 'Noch',
    pathStart: 'Losgehen',
    footExplain:
      'Wähle dein Ziel. Du gehst von hier aus los. Umschalt beschleunigt, Esc hält an. Zu den Türmen geht es mit dem Aufzug hinauf und über die Wendeltreppe hinunter.',
    footExplainFly:
      'Du bist im Flugmodus. Geh mit F an einer freien Stelle zu Boden oder wähle auf der Karte einen Ausgangspunkt.',
    footExplainLift: 'Beende zuerst die Aufzugfahrt.',
    footNoRoom:
      'Hier ist zu wenig Platz für die Wegführung. Geh ein paar Schritte vom Rand weg und wähle das Ziel erneut.',
    footLink: 'Alle Orte →',
    instrSub: 'Besucherhinweise',
    instrTitle: 'Freie Erkundung',
    instrIntro:
      'Eine künstlerische Interpretation der vollendeten Basilika. Die Lichtstimmungen, Skulpturen und Straßenzüge sind frei gestaltet.',
    sharpTitle: 'Scharf',
    sharpDesc: 'Volle Auflösung, bei Bedarf ruhige 30 Bilder pro Sekunde',
    fluidTitle: 'Flüssig',
    fluidDesc: 'Möglichst 60 Bilder pro Sekunde, bei Bedarf weicher',
    langLabel: 'Sprache',
    motionLabel: 'Bewegung',
    motionSystem: 'System',
    motionSteady: 'Ruhige Kamera',
    motionReduced: 'Reduziert',
    motionFullHelp: 'Kopfschwingung beim Gehen und automatische Kamerafahrt am Eingang.',
    motionSteadyHelp: 'Ohne Kopfschwingung, Bewegungsunschärfe und automatische Kameraführung am Eingang.',
    motionReducedHelp: 'Ruhige Kamera und ruhende Umgebung. Geführte Wege bewegen die Kamera weiterhin.',
    tierLabel: 'Grafikstufe',
    tierAuto: 'Automatisch',
    photoFormat: 'Fotoformat',
    screenFormat: 'Bildschirm',
    gridToggle: 'Bildraster (Umschalt+O)',
    tipMouse: 'Ins Bild klicken zum Umsehen \u00a0 · \u00a0 WASD zum Gehen',
    tipTouch: 'Ziehen zum Umsehen \u00a0 · \u00a0 Kreis zum Gehen',
    lookTip: 'WASD bewegen \u00a0 · \u00a0 C Karte \u00a0 · \u00a0 Esc Maus freigeben',
    soundTitle: 'Raumklang einschalten (T)',
    soundOffTitle: 'Ton ausschalten (T)',
    photoTitle: 'Foto speichern (O)',
    photoCapturing: 'Foto wird aufgenommen …',
    photoCancel: 'Abbrechen',
    photoSaved: 'Foto gespeichert',
    photoFailed: 'Das Foto ist nicht gelungen.',
    mapNoRoom: 'Hier ist kein Platz. Wähle eine freie Stelle.',
    undergroundFlyHint: 'Unterirdisch zu Fuß · B für den Rückweg oder C für die Karte',
    seaFlyHint: 'Über dem Meer · Fliege zum Ufer und drücke F.',
    freeExplore: 'Freie Erkundung',
    underground: 'Untergeschoss',
    onFootSub: 'Unterwegs zu Fuß',
    of: 'von',
    playOrgan: 'Orgel spielen',
    stop: 'Stopp',
    continueRide: 'Weiterfahren',
    pause: 'Pause',
    liftUpSurface: 'Aufzug ↑ Oberfläche',
    liftDownMetro: 'Aufzug ↓ Metro',
    liftDownCrypt: 'Aufzug ↓ Krypta und Museum',
    liftUp60: 'Aufzug ↑ 60 m',
    descentTransept: 'Abstieg ins Querschiff',
    stairs: 'Treppe',
    onFootShort: 'Zu Fuß',
  },
}

const en: Dict = {
  tiers: { leicht: 'Low', mittel: 'Medium', hoch: 'High', ultra: 'Ultra' },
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
  areas: [
    { title: 'Interior', tags: 'church basilica choir nave' },
    { title: 'Facades', tags: 'sculptures figures portals' },
    { title: 'Towers', tags: 'lift elevator bridge tower' },
    { title: 'Garden', tags: 'park pond plants square' },
  ],
  walks: [
    {
      title: 'Light in Stone',
      description: 'From the first coloured rays on the floor to the tall windows of the apse.',
      notes: [
        'Follow the bright band across the central aisle to the window on the left. Shift the clock to morning and compare the colours.',
        'Look through the fine lead lines in the blue glass. What reads as a mosaic up close and as one tone from afar?',
        'Find the four red columns. Trace a branch upward until it opens into the fans of the vault.',
        'Small lamps hang beneath the golden canopy. Zoom in and follow their slender suspension wires upward.',
        'Turn slowly from the warm panes to the blue. Where do the two hues meet in the curve of the apse?',
      ],
    },
    {
      title: 'The Ascent',
      description: 'Up the spiral stair to the gallery and onward to the bell bridge.',
      notes: [
        'Look into the spiral. Inside the treads are narrow, outside they fan wide. Walk up yourself or jump straight to the gallery.',
        'The glowing medallions on the columns sit almost at eye level now. Gaze between the branches to the opposite window wall.',
        'At the bell, notice the transition from timber yoke to bronze. Turn around and look for the second bell.',
        'Zoom in on a tower shaft. Follow how the rows of acoustic openings narrow towards the pinnacle.',
        'The cross marks the highest point of the model. Zoom out until you can see the surrounding clusters of towers.',
      ],
    },
    {
      title: 'Four Sides',
      description: 'From the pond across the three portals to the bird’s-eye view over the basilica.',
      notes: [
        'Look for the facade reflected in the pond. Raise your gaze and trace the spire tips in the water.',
        'Pick a motif above and choose “Detail”. Follow Mary’s hands from the Nativity through the Flight to the Visitation.',
        'Here leaning piers and a steep triangular gable define the silhouette. Compare their shadows with the Nativity niches.',
        'Look above the main portal. Follow the spokes of the rose window from the hub out to its carved frame.',
        'From here two fronts appear at once. Compare the heights of the Passion and Glory towers with the central towers.',
      ],
    },
    {
      title: 'Beneath the basilica',
      description: 'From the crypt vault past Gaudí’s tomb to the hanging model and the workshop.',
      notes: [
        'Follow a rib from the blue circle on the ceiling to the columns. Where does the circle appear again on the floor?',
        'Look at the white flowers by the tomb. Follow the red and green band in the floor and find it again on the other side.',
        'Window colour samples stand on the left and pale façade moulds on the right. Which colours do you remember from the nave?',
        'Step to one side and follow the cords down to the weights. Imagine turning the hanging curves upside down to form arches.',
        'Find the little towers on the worktables. Compare their tips with the lines on the blue drawing on the right.',
      ],
    },
    {
      title: 'Faces in stone',
      description: 'From the Nativity to the Passion. Five close views of hands, faces and drapery.',
      notes: [
        'Follow Mary’s gaze to the child. Where do her hands support his body, and where does a hand disappear under the fabric?',
        'Look at the closed eyelids and slightly parted lips. Compare the shadow under the nose with the deep folds in the cloth.',
        'Follow the harp strings to the fingertips. Behind the instrument a long fold runs diagonally across the robe.',
        'Shift your gaze from the faces on the left to Peter. How many arcs does his cloak form beneath his bowed head?',
        'Find the face on Veronica’s veil. Compare the rays around the face with the straight beams of the cross on the right.',
      ],
    },
    {
      title: 'Beneath the vault',
      description: 'From a branching capital to the high windows, then over the crossing to the canopy.',
      notes: [
        'Find the glowing medallions on the capital. How do the branches divide above them?',
        'Follow a loop in the round window. Where does it cross the next arch?',
        'Four points of light form a square. Follow the ribs towards the coloured windows on either side.',
        'Look down from 41 metres at the circle on the floor. Which side does the coloured light come from?',
        'Grapes hang between the lamps. What shapes rise above the rim of the canopy?',
      ],
    },
  ],
  labels: {
    'Rund um die Basilika': 'Around the Basilica',
    Unterwegs: 'On the Way',
    Querschiff: 'Transept',
    Schwelle: 'Threshold',
    Mittelportal: 'Central Portal',
    Orgel: 'Organ',
    Glockenturm: 'Bell Tower',
    Wendeltreppe: 'Spiral Staircase',
    'Freie Erkundung': 'Free Exploration',
    'Basilika · Kryptazugang': 'Basilica · Crypt Entrance',
    'Flucht nach Ägypten': 'Flight into Egypt',
    'Geburt Jesu': 'Nativity of Jesus',
    'Maria und Elisabeth': 'Mary and Elizabeth',
    'Turm · Geburt': 'Tower · Nativity',
    'Turm · Passion': 'Tower · Passion',
    'Garten am Teich': 'Pond Garden',
    'Plaça de Gaudí': 'Plaça de Gaudí',
    Krypta: 'Crypt',
    'Gaudís Grab': 'Gaudí’s Tomb',
    Josefskapelle: 'Chapel of St. Joseph',
    Sakristei: 'Sacristy',
    Museum: 'Museum',
    'Museum · Hängemodell': 'Museum · Funicular Model',
    Hängemodell: 'Funicular Model',
    Modellwerkstatt: 'Model Workshop',
    Technikraum: 'Plant Room',
    Tiefgarage: 'Garage',
    Metro: 'Metro',
    'Metro · Sagrada Família': 'Metro · Sagrada Família',
    'Metro · Eixample': 'Metro · Eixample',
    Verbindungstunnel: 'Connecting Tunnel',
    Kanalisation: 'Drainage Canal',
    'Wendeltreppe · Krypta': 'Spiral Stair · Crypt',
    'Treppe · Metro': 'Stair · Metro',
    Teich: 'Pond',
    'Maria mit Kind': 'Mary and Child',
    'Das schlafende Kind': 'The Sleeping Child',
    'Josef mit Lilienstab': 'Joseph with Lily Staff',
    Harfe: 'Harp',
    Lilie: 'Lily',
    'Palmsäule': 'Palm Column',
    'Orgel spielen': 'Play the Organ',
    'Giebel des Langhauses': 'Nave Gable',
    Passionsportal: 'Passion Portal',
    'Veronika mit dem Tuch': 'Veronica with the Veil',
    'Baustelle der Glorie': 'Glory Construction Site',
    'Gerüst am Südportal': 'South Portal Scaffolding',
    Chorumgang: 'Ambulatory',
    'Schnecke der Apsis': 'Apse Snail',
    'Früchte des Langhauses': 'Nave Fruit Pinnacles',
    Lebensbaum: 'Tree of Life',
    'Mosaik der Türme': 'Tower Mosaic',
    'Seerosen am Ufer': 'Water Lilies by the Shore',
    'Maßwerk': 'Tracery',
    Platane: 'Plane Tree',
    'Am Teich': 'By the Pond',
    'Straßenecke': 'Street Corner',
    Dachterrassen: 'Roof Terraces',
    'Blick zum Meer': 'View to the Sea',
    'Über den Dächern': 'Over the Rooftops',
    Harfenist: 'Harpist',
    'Am Agavenbeet': 'By the Agave Bed',
    'Morgens unter Platanen': 'Morning Beneath Plane Trees',
    'Am Zweig': 'On the Branch',
    'Licht im Laub': 'Light in the Leaves',
    'Faltenwurf der Harfe': 'Drapery of the Harpist',
    'Verleugnung des Petrus': 'Denial of Peter',
    'Stadt am Meer': 'City by the Sea',
    'Dächer im Abendlicht': 'Rooftops in Evening Light',
    'Blick des Harfenisten': 'Gaze of the Harpist',
    'Säulentrommeln': 'Column Drums',
    'Christus an der Säule': 'Christ at the Pillar',
    'Blätter im Gegenlicht': 'Backlit Leaves',
    'Stadt im Morgenlicht': 'City in Morning Light',
    'Blick zur Torre Glòries': 'View to Torre Glòries',
    Eixample: 'Eixample',
    'Geburtsfassade bei Nacht': 'Nativity Facade at Night',
    'Lichter der Stadt': 'City Lights',
    'Eixample · Boulevard': 'Eixample · Boulevard',
    'Plaça de les Glòries': 'Plaça de les Glòries',
    Strand: 'Beach',
    'Hafen · Mole': 'Harbour · Breakwater',
    'Hügel über Barcelona': 'Hills above Barcelona',
    'Aufzug · Geburt': 'Lift · Nativity',
    'Aufzug · Passion': 'Lift · Passion',
    'Glockenbrücke · Treppenaustritt': 'Bell Bridge · Stair Landing',
    'Pater-Noster-Portal': 'Pater Noster Portal',
    'Verzweigtes Kapitell': 'Branching Capital',
    'Fenster im Obergaden': 'Clerestory Window',
    'Fächergewölbe': 'Fan Vault',
    'Über der Vierung': 'Above the Crossing',
    'Lampen am Baldachin': 'Canopy Lamps',
    'Credo-Giebel der Glorie': 'Credo Gable of the Glory Facade',
  },
  decks: { '0': 'Basilica', '-10': 'Crypt & Museum', '-18': 'Metro & Canal' },
  deckTitles: { '0': 'Around the Basilica', '-10': 'Crypt and Museum', '-18': 'Metro and Canal' },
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
    saveData: 'Save data · compact 3D view',
    curtainLoading: 'Building the basilica',
    curtainLight: 'Calculating light and shadows',
    start: 'Explore freely',
    choose: 'Choose on the map',
    introduction: 'Discover Gaudí’s masterpiece',
    guidedTours: 'Guided tours',
    moreTools: 'More tools',
    cinema: 'Cinema mode',
    cinemaHint: 'Tap the scene or press H to show the controls.',
    enter: 'Go inside',
    stopEsc: 'Stop · Esc',
    reliefs: 'Sculptures',
    enterTitle: 'Walk through the central portal to the crossing',
    subjectLabel: 'Subject',
    distanceLabel: 'Distance',
    hopePortal: 'Portal of Hope',
    birthPortal: 'Portal of Charity',
    faithPortal: 'Portal of Faith',
    onfoot: 'On foot',
    hope: 'Flight',
    birth: 'Nativity',
    faith: 'Visitation',
    street: 'Square',
    group: 'Group · 10 m',
    closeup: 'Detail · 3 m',
    saveComparison: 'Save comparison as JPEG',
    compareLight: 'Compare',
    lensMode: 'Circular comparison',
    lensHelp: 'A inside, B outside. Drag or use arrow keys to move, plus and minus to resize.',
    lensSize: 'Change circle size',
    splitView: 'Share of view A',
    sameTime: 'Same time',
    compareEra: 'Glory façade in view B',
    compareHour: 'Time for view B',
    applyLight: 'Apply',
    compareFailed: 'Light comparison is unavailable.',
    timeLabel: 'Time of day',
    sunPath: 'Sun path',
    facadeLight: 'Façade light',
    facadeHint: 'Choose peak direct sunlight from 07:00 to 23:00. Shadows are excluded.',
    indirect: 'No direct sunlight',
    solarHeight: 'Sun elevation',
    solarBelow: 'Sun below the horizon',
    sunset: 'Sunset',
    morning: 'Morning',
    noon: 'Noon',
    evening: 'Evening',
    night: 'Night',
    lapse: 'Time-lapse',
    rain: 'After rain',
    seasonRundgang: 'Tour',
    seasonWinter: 'Winter',
    seasonEquinox: 'Equinox',
    seasonSommer: 'Summer',
    era2026: '2026 Site',
    eraComplete: 'Completed',
    menu: 'Places',
    walks: 'Tours',
    walkMode: 'Walk',
    flyMode: 'Fly',
    jump: 'Jump',
    rise: 'Ascend',
    descend: 'Descend',
    flightMode: 'Flight mode',
    flightHint: 'Space to ascend · Ctrl to descend · F to drop',
    walkHint: 'Fly (F) · Space to jump',
    controls: 'Controls',
    fullscreen: 'Full screen',
    fullscreenFailed: 'Could not switch full screen mode.',
    close: 'Close',
    ambientSound: 'Ambient sound',
    dragHint: 'Drag to look around',
    backAria: 'Previous place',
    nextAria: 'Next place',
    finishAria: 'Finish tour',
    finish: 'Done ✓',
    watchFilm: 'Watch as a film',
    autoTour: 'Advance automatically after 15 seconds',
    restartTour: 'Play tour from the start',
    narrate: 'Read tour aloud',
    noVoice: 'Speech unavailable. Tour notes remain visible.',
    leaveAria: 'Leave tour',
    map: 'Map',
    mapKeys: 'Open map (C) · Hide mini-map (V)',
    directions: 'Walk from here',
    replayRecent: 'Start as a tour',
    recentPlaces: 'Recent places',
    recentInfo: 'The last twelve places in this tab, newest first.',
    recentClear: 'Clear list',
    recentEmpty: 'List cleared. Your discovery progress is unchanged.',
    previousSubject: 'Previous subject',
    nextSubject: 'Next subject',
    binoculars: 'Binoculars',
    sights: 'Subjects in view',
    noSights: 'No matching subjects in this direction. Try another angle.',
    nearby: 'Nearby',
    onlyUnseen: 'Only undiscovered places',
    nearHint: 'Straight-line distance to each viewpoint. Use the crosshairs to face the subject. Walls may block the view.',
    discovered: 'Discovered',
    surprise: 'Explore somewhere new',
    allSeen: 'All discovered',
    searchPlaceholder: 'Search place or detail',
    renameView: 'Rename view',
    confirmName: 'Save name',
    saveView: 'Save view',
    viewSaved: 'View saved',
    myTour: 'My tour',
    planTour: 'Plan a tour',
    chooseStops: 'Choose at least two views in the order you want. Tap again to remove a stop.',
    tourShelf: 'My tours',
    editTour: 'Edit tour',
    reverseTour: 'Reverse order',
    copyTour: 'Save as copy',
    addStop: 'Add view',
    earlierStop: 'Move up',
    laterStop: 'Move down',
    removeStop: 'Remove stop',
    importTour: 'Import tour',
    exportTour: 'Download tour',
    badTour: 'This file is not a valid Sagrada tour.',
    duplicateTour: 'This tour is already saved.',
    tourImported: 'Tour imported',
    tourName: 'Tour name (optional)',
    saveTour: 'Save tour',
    tourSaved: 'Tour saved',
    deleteTour: 'Remove tour',
    toursChanged: 'Tours changed in another tab. Please select again.',
    fullTours: '12 tours saved. Remove one to make room.',
    openView: 'Open view',
    offMap: 'Outside the map',
    savedViews: 'My views',
    removeView: 'Remove view',
    undoView: 'Undo',
    temporaryViews: 'Saved only until you reload.',
    viewUnavailable: 'Save your view at the next stop.',
    viewsFull: '12 views saved. Remove one to save another.',
    areasLabel: 'Areas',
    pictureLabel: 'Graphics on slower devices',
    areasBack: '← All areas',
    details: 'Close-up views',
    resultSingular: 'result',
    resultPlural: 'results',
    noMatch: 'No match. Try “harp” or “garden”.',
    placesSub: 'Sagrada Família',
    placesTitle: 'Explore places',
    atlasSub: 'Map',
    routePlaces: 'Show places',
    mapLevel: 'Level',
    faceBasilica: 'Face the basilica',
    directDistance: 'Direct distance',
    aimView: 'Aim view',
    aimHint: 'Choose a destination or a point on the map. You stay in place.',
    selectionSub: 'Tours  /  Sagrada Família',
    selectionTitle: 'Follow the Light',
    selectionIntro: 'Six walks with five stops each. Move at your own pace and change the light anywhere.',
    sheetHint: 'In the PDF, each row links directly to a stop on the virtual tour.',
    printWalk: 'Print / PDF',
    walkMap: 'Map and heights',
    cameraHeight: 'Camera height',
    pickStop: 'Choose a stop',
    stopsSeen: 'Visited',
    resumeWalk: 'Resume',
    startWalk: 'Start tour',
    allPlaces: 'All places',
    footSub: 'From current position',
    footTitle: 'On foot',
    previewPath: 'Preview route before starting',
    pathBack: 'Destinations',
    remaining: 'Remaining',
    pathStart: 'Start walking',
    footExplain:
      'Choose a destination to walk there from here. Hold Shift to move faster, Esc to stop. Reach the towers by lift and descend via the spiral stair.',
    footExplainFly:
      'You are flying. Press F over open ground to land or choose a starting point on the map.',
    footExplainLift: 'Finish the lift ride first.',
    footNoRoom: 'Not enough room here for pathfinding. Step away from the edge and pick the destination again.',
    footLink: 'All places →',
    instrSub: 'Visitor guide',
    instrTitle: 'Free exploration',
    instrIntro:
      'An artistic interpretation of the completed basilica. Lighting, sculptures and surrounding streets are freely modelled.',
    sharpTitle: 'Sharp',
    sharpDesc: 'Full resolution, steady 30 fps when needed',
    fluidTitle: 'Fluid',
    fluidDesc: 'Aim for 60 fps, softer when needed',
    langLabel: 'Language',
    motionLabel: 'Motion',
    motionSystem: 'System',
    motionSteady: 'Steady camera',
    motionReduced: 'Reduced',
    motionFullHelp: 'Head bob while walking and automatic framing at the entrance.',
    motionSteadyHelp: 'No head bob, motion blur or automatic framing at the entrance.',
    motionReducedHelp: 'Steady camera and still surroundings. Guided walks still move the camera.',
    tierLabel: 'Graphics',
    tierAuto: 'Automatic',
    photoFormat: 'Photo format',
    screenFormat: 'Screen',
    gridToggle: 'Composition grid (Shift+O)',
    tipMouse: 'Click to look around \u00a0 · \u00a0 WASD to walk',
    tipTouch: 'Drag to look around \u00a0 · \u00a0 Circle to walk',
    lookTip: 'WASD move \u00a0 · \u00a0 C map \u00a0 · \u00a0 Esc release mouse',
    soundTitle: 'Enable spatial audio (T)',
    soundOffTitle: 'Mute audio (T)',
    photoTitle: 'Save photo (O)',
    photoCapturing: 'Capturing photo …',
    photoCancel: 'Cancel',
    photoSaved: 'Photo saved',
    photoFailed: 'Could not save the photo.',
    mapNoRoom: 'No space here. Click an open area.',
    undergroundFlyHint: 'Walking underground · B for directions or C for map',
    seaFlyHint: 'Over the sea · Fly back to shore and press F.',
    freeExplore: 'Free exploration',
    underground: 'Lower level',
    onFootSub: 'Walking',
    of: 'of',
    playOrgan: 'Play organ',
    stop: 'Stop',
    continueRide: 'Continue',
    pause: 'Pause',
    liftUpSurface: 'Lift ↑ Surface',
    liftDownMetro: 'Lift ↓ Metro',
    liftDownCrypt: 'Lift ↓ Crypt & Museum',
    liftUp60: 'Lift ↑ 60 m',
    descentTransept: 'Descend to transept',
    stairs: 'Stairs',
    onFootShort: 'Walk',
  },
}

const es: Dict = {
  tiers: { leicht: 'Baja', mittel: 'Media', hoch: 'Alta', ultra: 'Ultra' },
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
  areas: [
    { title: 'Interior', tags: 'iglesia basílica coro nave' },
    { title: 'Fachadas', tags: 'esculturas figuras portales' },
    { title: 'Torres', tags: 'ascensor puente torre' },
    { title: 'Jardín', tags: 'parque estanque plantas plaza' },
  ],
  walks: [
    {
      title: 'Luz en la piedra',
      description: 'Desde la primera franja de color en el suelo hasta los altos ventanales del ábside.',
      notes: [
        'Sigue la banda luminosa por la nave central hasta el ventanal de la izquierda. Cambia la hora a la mañana y compara los colores.',
        'Observa los finos emplomados del vidrio azul. ¿Qué parece un mosaico de cerca y un solo color de lejos?',
        'Busca las cuatro columnas rojas. Sigue una rama hacia arriba hasta que se abre en las bóvedas.',
        'Bajo el baldaquino dorado cuelgan pequeñas lámparas. Acerca la vista y sigue los cables hacia lo alto.',
        'Gira despacio de los cristales cálidos a los azules. ¿Dónde se encuentran ambos tonos en el ábside?',
      ],
    },
    {
      title: 'La ascensión',
      description: 'Por la escalera de caracol hasta la tribuna y hacia el puente de las campanas.',
      notes: [
        'Mira la espiral: estrecha por dentro y amplia por fuera. Puedes subir andando o saltar directamente a la tribuna.',
        'Los medallones luminosos quedan casi a la altura de los ojos. Mira entre las ramas hacia la pared opuesta.',
        'En la campana se aprecia la unión del yugo de madera con el bronce. Date la vuelta para ver la segunda.',
        'Acerca la vista a una torre y observa cómo las aberturas se estrechan hacia la cima.',
        'La cruz marca la altura máxima. Aleja el encuadre hasta distinguir los grupos de torres vecinos.',
      ],
    },
    {
      title: 'Cuatro lados',
      description: 'Desde el estanque por los tres portales hasta la vista aérea de la basílica.',
      notes: [
        'Busca el reflejo de la fachada en el estanque y levanta luego la mirada hacia las cimas.',
        'Elige un motivo arriba y pulsa «Detalle». Sigue las manos de María en las tres escenas.',
        'Aquí los pilares inclinados y el gran frontón definen la silueta. Compara sus sombras con el Nacimiento.',
        'Mira sobre el portal principal y sigue los radios del rosetón hasta el marco de piedra.',
        'Desde arriba ves dos fachadas a la vez. Compara las alturas de la Pasión y la Gloria con las torres centrales.',
      ],
    },
    {
      title: 'Bajo la basílica',
      description: 'De la bóveda de la cripta a la tumba de Gaudí, la maqueta funicular y el taller.',
      notes: [
        'Sigue un nervio desde el círculo azul del techo hasta las columnas. ¿Dónde se repite el círculo en el suelo?',
        'Fíjate en las flores blancas junto a la tumba. Sigue la franja roja y verde del suelo y búscala al otro lado.',
        'A la izquierda están las muestras de color de las vidrieras y a la derecha los moldes claros de la fachada. ¿Qué colores recuerdas de la nave?',
        'Da un paso hacia un lado y sigue las cuerdas hasta los pesos. Imagina las curvas colgantes al revés, formando arcos.',
        'Busca las pequeñas torres sobre las mesas de trabajo. Compara las puntas con las líneas del dibujo azul de la derecha.',
      ],
    },
    {
      title: 'Rostros en la piedra',
      description: 'Del Nacimiento a la Pasión. Cinco primeros planos de manos, rostros y ropajes.',
      notes: [
        'Sigue la mirada de María hacia el Niño. ¿Dónde sostienen sus manos el cuerpo y dónde se pierde una mano bajo la tela?',
        'Fíjate en los párpados cerrados y los labios entreabiertos. Compara la sombra bajo la nariz con los pliegues profundos de la tela.',
        'Sigue las cuerdas del arpa hasta las puntas de los dedos. Tras el instrumento, un largo pliegue cruza la túnica en diagonal.',
        'Pasa de los rostros de la izquierda a Pedro. ¿Cuántos arcos forma su manto bajo la cabeza inclinada?',
        'Busca el rostro en el paño de la Verónica. Compara los rayos que lo rodean con los maderos rectos de la cruz de la derecha.',
      ],
    },
    {
      title: 'Bajo la bóveda',
      description: 'Del capitel ramificado a los ventanales altos y del crucero al baldaquino.',
      notes: [
        'Busca los medallones luminosos del capitel. ¿Cómo se dividen las ramas por encima de ellos?',
        'Sigue un lazo de la ventana circular. ¿Dónde se cruza con el siguiente arco?',
        'Cuatro puntos de luz forman un cuadrado. Sigue los nervios hacia las vidrieras de ambos lados.',
        'Desde 41 metros de altura, mira el círculo del suelo. ¿De qué lado viene la luz de colores?',
        'Entre las lámparas cuelgan racimos de uvas. ¿Qué formas sobresalen del borde del baldaquino?',
      ],
    },
  ],
  labels: {
    'Rund um die Basilika': 'Alrededor de la basílica',
    Unterwegs: 'En camino',
    Querschiff: 'Transepto',
    Schwelle: 'Umbral',
    Mittelportal: 'Portal central',
    Orgel: 'Órgano',
    Glockenturm: 'Campanario',
    Wendeltreppe: 'Escalera de caracol',
    'Freie Erkundung': 'Exploración libre',
    'Basilika · Kryptazugang': 'Basílica · Acceso a la cripta',
    'Flucht nach Ägypten': 'Huida a Egipto',
    'Geburt Jesu': 'Nacimiento de Jesús',
    'Maria und Elisabeth': 'María e Isabel',
    'Turm · Geburt': 'Torre · Nacimiento',
    'Turm · Passion': 'Torre · Pasión',
    'Garten am Teich': 'Jardín del estanque',
    'Plaça de Gaudí': 'Plaça de Gaudí',
    Krypta: 'Cripta',
    'Gaudís Grab': 'Tumba de Gaudí',
    Josefskapelle: 'Capilla de San José',
    Sakristei: 'Sacristía',
    Museum: 'Museo',
    'Museum · Hängemodell': 'Museo · Maqueta funicular',
    Hängemodell: 'Maqueta funicular',
    Modellwerkstatt: 'Taller de maquetas',
    Technikraum: 'Sala técnica',
    Tiefgarage: 'Garaje',
    Metro: 'Metro',
    'Metro · Sagrada Família': 'Metro · Sagrada Família',
    'Metro · Eixample': 'Metro · Eixample',
    Verbindungstunnel: 'Túnel de conexión',
    Kanalisation: 'Canal de drenaje',
    'Wendeltreppe · Krypta': 'Escalera · Cripta',
    'Treppe · Metro': 'Escalera · Metro',
    Teich: 'Estanque',
    'Maria mit Kind': 'María con el Niño',
    'Das schlafende Kind': 'El Niño dormido',
    'Josef mit Lilienstab': 'José con vara de lirios',
    Harfe: 'Arpa',
    Lilie: 'Lirio',
    'Palmsäule': 'Columna de palma',
    'Orgel spielen': 'Tocar el órgano',
    'Giebel des Langhauses': 'Frontón de la nave',
    Passionsportal: 'Portal de la Pasión',
    'Veronika mit dem Tuch': 'Verónica con el paño',
    'Baustelle der Glorie': 'Obras de la Gloria',
    'Gerüst am Südportal': 'Andamio en el portal sur',
    Chorumgang: 'Deambulatorio',
    'Schnecke der Apsis': 'Caracol del ábside',
    'Früchte des Langhauses': 'Frutas de la nave',
    Lebensbaum: 'Árbol de la vida',
    'Mosaik der Türme': 'Mosaico de las torres',
    'Seerosen am Ufer': 'Nenúfares en la orilla',
    'Maßwerk': 'Tracería',
    Platane: 'Plátano de sombra',
    'Am Teich': 'Junto al estanque',
    'Straßenecke': 'Esquina urbana',
    Dachterrassen: 'Azoteas',
    'Blick zum Meer': 'Vista al mar',
    'Über den Dächern': 'Sobre los tejados',
    Harfenist: 'Arpista',
    'Am Agavenbeet': 'Junto a los agaves',
    'Morgens unter Platanen': 'Mañana bajo plátanos',
    'Am Zweig': 'En la rama',
    'Licht im Laub': 'Luz entre el follaje',
    'Faltenwurf der Harfe': 'Pliegues del arpista',
    'Verleugnung des Petrus': 'Negación de Pedro',
    'Stadt am Meer': 'Ciudad junto al mar',
    'Dächer im Abendlicht': 'Tejados al atardecer',
    'Blick des Harfenisten': 'Mirada del arpista',
    'Säulentrommeln': 'Tambores de columna',
    'Christus an der Säule': 'Cristo en la columna',
    'Blätter im Gegenlicht': 'Hojas a contraluz',
    'Stadt im Morgenlicht': 'Ciudad al amanecer',
    'Blick zur Torre Glòries': 'Vista a la Torre Glòries',
    Eixample: 'Eixample',
    'Geburtsfassade bei Nacht': 'Fachada del Nacimiento de noche',
    'Lichter der Stadt': 'Luces de la ciudad',
    'Eixample · Boulevard': 'Eixample · Bulevar',
    'Plaça de les Glòries': 'Plaça de les Glòries',
    Strand: 'Playa',
    'Hafen · Mole': 'Puerto · Espigón',
    'Hügel über Barcelona': 'Colinas sobre Barcelona',
    'Aufzug · Geburt': 'Ascensor · Nacimiento',
    'Aufzug · Passion': 'Ascensor · Pasión',
    'Glockenbrücke · Treppenaustritt': 'Puente de campanas · Salida',
    'Pater-Noster-Portal': 'Portal del Padre Nuestro',
    'Verzweigtes Kapitell': 'Capitel ramificado',
    'Fenster im Obergaden': 'Ventana del claristorio',
    'Fächergewölbe': 'Bóveda de abanico',
    'Über der Vierung': 'Sobre el crucero',
    'Lampen am Baldachin': 'Lámparas del baldaquino',
    'Credo-Giebel der Glorie': 'Frontón del Credo de la Gloria',
  },
  decks: { '0': 'Basílica', '-10': 'Cripta y Museo', '-18': 'Metro y Canal' },
  deckTitles: { '0': 'Alrededor de la basílica', '-10': 'Cripta y museo', '-18': 'Metro y canal' },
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
    saveData: 'Ahorrar datos · vista 3D compacta',
    curtainLoading: 'Construyendo la basílica',
    curtainLight: 'Calculando luz y sombras',
    start: 'Explorar libremente',
    choose: 'Elegir en el mapa',
    introduction: 'Descubre la obra maestra de Gaudí',
    guidedTours: 'Visitas guiadas',
    moreTools: 'Más herramientas',
    cinema: 'Modo cine',
    cinemaHint: 'Toca la escena o pulsa H para ver los controles.',
    enter: 'Entrar',
    stopEsc: 'Detener · Esc',
    reliefs: 'Esculturas',
    enterTitle: 'Ir al crucero por el portal central',
    subjectLabel: 'Motivo',
    distanceLabel: 'Distancia',
    hopePortal: 'Portal de la Esperanza',
    birthPortal: 'Portal de la Caridad',
    faithPortal: 'Portal de la Fe',
    onfoot: 'A pie',
    hope: 'Huida',
    birth: 'Nacimiento',
    faith: 'Visitación',
    street: 'Plaza',
    group: 'Grupo · 10 m',
    closeup: 'Detalle · 3 m',
    saveComparison: 'Guardar comparación como JPEG',
    compareLight: 'Comparar',
    lensMode: 'Comparación circular',
    lensHelp: 'A dentro, B fuera. Arrastra o usa las flechas para mover, más y menos para cambiar el tamaño.',
    lensSize: 'Cambiar tamaño del círculo',
    splitView: 'Porcentaje de la vista A',
    sameTime: 'Misma hora',
    compareEra: 'Fachada de la Gloria en la vista B',
    compareHour: 'Hora de la vista B',
    applyLight: 'Aplicar',
    compareFailed: 'No se puede comparar la luz.',
    timeLabel: 'Hora del día',
    sunPath: 'Trayectoria solar',
    facadeLight: 'Luz en las fachadas',
    facadeHint: 'Elige la hora de mayor luz solar directa entre las 7 y las 23 h. No se incluyen las sombras.',
    indirect: 'Sin sol directo',
    solarHeight: 'Altura solar',
    solarBelow: 'Sol bajo el horizonte',
    sunset: 'Puesta de sol',
    morning: 'Mañana',
    noon: 'Mediodía',
    evening: 'Tarde',
    night: 'Noche',
    lapse: 'Cámara rápida',
    rain: 'Tras la lluvia',
    seasonRundgang: 'Recorrido',
    seasonWinter: 'Invierno',
    seasonEquinox: 'Equinoccio',
    seasonSommer: 'Verano',
    era2026: 'Obras 2026',
    eraComplete: 'Terminada',
    menu: 'Lugares',
    walks: 'Rutas',
    walkMode: 'Caminar',
    flyMode: 'Volar',
    jump: 'Saltar',
    rise: 'Subir',
    descend: 'Bajar',
    flightMode: 'Modo de vuelo',
    flightHint: 'Espacio para subir · Ctrl para bajar · F para caer',
    walkHint: 'Volar (F) · Espacio para saltar',
    controls: 'Controles',
    fullscreen: 'Pantalla completa',
    fullscreenFailed: 'No se pudo cambiar el modo de pantalla completa.',
    close: 'Cerrar',
    ambientSound: 'Sonido ambiental',
    dragHint: 'Arrastra para mirar alrededor',
    backAria: 'Lugar anterior',
    nextAria: 'Siguiente lugar',
    finishAria: 'Terminar ruta',
    finish: 'Listo ✓',
    watchFilm: 'Ver como película',
    autoTour: 'Avanzar automáticamente tras 15 segundos',
    restartTour: 'Reproducir la ruta desde el inicio',
    narrate: 'Leer la ruta en voz alta',
    noVoice: 'Voz no disponible. Las notas siguen visibles.',
    leaveAria: 'Salir de la ruta',
    map: 'Mapa',
    mapKeys: 'Abrir mapa (C) · Ocultar minimapa (V)',
    directions: 'Ir a pie',
    replayRecent: 'Iniciar recorrido',
    recentPlaces: 'Visitas recientes',
    recentInfo: 'Los últimos doce lugares de esta pestaña, del más reciente al más antiguo.',
    recentClear: 'Vaciar lista',
    recentEmpty: 'Lista vaciada. Se conserva tu progreso.',
    previousSubject: 'Motivo anterior',
    nextSubject: 'Motivo siguiente',
    binoculars: 'Prismáticos',
    sights: 'Motivos en la imagen',
    noSights: 'No hay motivos en esta dirección. Cambia el ángulo de visión.',
    nearby: 'Cerca de aquí',
    onlyUnseen: 'Solo lugares sin descubrir',
    nearHint: 'Distancia en línea recta a cada punto de vista. La mira orienta la cámara hacia el motivo. Los muros pueden ocultarlo.',
    discovered: 'Descubiertos',
    surprise: 'Descubrir algo nuevo',
    allSeen: 'Todo descubierto',
    searchPlaceholder: 'Buscar lugar o detalle',
    renameView: 'Renombrar vista',
    confirmName: 'Guardar nombre',
    saveView: 'Guardar vista',
    viewSaved: 'Vista guardada',
    myTour: 'Mi ruta',
    planTour: 'Crear ruta',
    chooseStops: 'Elige al menos dos vistas en el orden que prefieras. Pulsa de nuevo para quitar una parada.',
    tourShelf: 'Mis rutas',
    editTour: 'Editar ruta',
    reverseTour: 'Invertir orden',
    copyTour: 'Guardar una copia',
    addStop: 'Añadir vista',
    earlierStop: 'Subir',
    laterStop: 'Bajar',
    removeStop: 'Eliminar parada',
    importTour: 'Importar ruta',
    exportTour: 'Descargar ruta',
    badTour: 'Este archivo no es una ruta válida de Sagrada.',
    duplicateTour: 'Esta ruta ya está guardada.',
    tourImported: 'Ruta importada',
    tourName: 'Nombre de la ruta (opcional)',
    saveTour: 'Guardar ruta',
    tourSaved: 'Ruta guardada',
    deleteTour: 'Eliminar ruta',
    toursChanged: 'Las rutas han cambiado en otra pestaña. Vuelve a seleccionar.',
    fullTours: 'Hay 12 rutas guardadas. Elimina una para hacer sitio.',
    openView: 'Abrir vista',
    offMap: 'Fuera del mapa',
    savedViews: 'Mis vistas',
    removeView: 'Quitar vista',
    undoView: 'Deshacer',
    temporaryViews: 'Solo se guarda hasta recargar la página.',
    viewUnavailable: 'Guarda la vista en la próxima parada.',
    viewsFull: 'Ya tienes 12 vistas. Quita una para guardar otra.',
    areasLabel: 'Áreas',
    pictureLabel: 'Gráficos en dispositivos lentos',
    areasBack: '← Todas las áreas',
    details: 'Vistas de detalle',
    resultSingular: 'resultado',
    resultPlural: 'resultados',
    noMatch: 'Sin resultados. Prueba «arpa» o «jardín».',
    placesSub: 'Sagrada Família',
    placesTitle: 'Descubrir lugares',
    atlasSub: 'Mapa',
    routePlaces: 'Mostrar lugares',
    mapLevel: 'Nivel',
    faceBasilica: 'Mirar hacia la basílica',
    directDistance: 'En línea recta',
    aimView: 'Orientar la vista',
    aimHint: 'Elige un destino o un punto del mapa sin cambiar de posición.',
    selectionSub: 'Rutas  /  Sagrada Família',
    selectionTitle: 'Seguir la luz',
    selectionIntro: 'Seis recorridos de cinco paradas. Elige tu ritmo y cambia la luz en cada lugar.',
    sheetHint: 'En el PDF, cada fila enlaza con una parada de la ruta virtual.',
    printWalk: 'Imprimir / PDF',
    walkMap: 'Plano y alturas',
    cameraHeight: 'Altura de la cámara',
    pickStop: 'Elegir parada',
    stopsSeen: 'Visitadas',
    resumeWalk: 'Continuar',
    startWalk: 'Iniciar ruta',
    allPlaces: 'Todos los lugares',
    footSub: 'Desde aquí',
    footTitle: 'A pie',
    previewPath: 'Ver la ruta antes de salir',
    pathBack: 'Destinos',
    remaining: 'Faltan',
    pathStart: 'Empezar a caminar',
    footExplain:
      'Elige tu destino para caminar hasta allí. Mayús acelera y Esc detiene. A las torres se sube en ascensor y se baja por la escalera.',
    footExplainFly: 'Estás volando. Pulsa F sobre suelo libre para aterrizar o elige un punto en el mapa.',
    footExplainLift: 'Termina primero el viaje en ascensor.',
    footNoRoom: 'No hay espacio suficiente aquí. Aléjate un poco del borde y vuelve a intentarlo.',
    footLink: 'Todos los lugares →',
    instrSub: 'Guía',
    instrTitle: 'Exploración libre',
    instrIntro:
      'Una interpretación artística de la basílica terminada. La luz, las esculturas y las calles son recreaciones libres.',
    sharpTitle: 'Nítido',
    sharpDesc: 'Resolución completa, 30 fps estables si hace falta',
    fluidTitle: 'Fluido',
    fluidDesc: 'Hasta 60 fps, más suave cuando hace falta',
    langLabel: 'Idioma',
    motionLabel: 'Movimiento',
    motionSystem: 'Sistema',
    motionSteady: 'Cámara estable',
    motionReduced: 'Reducido',
    motionFullHelp: 'Balanceo al caminar y encuadre automático en la entrada.',
    motionSteadyHelp: 'Sin balanceo, desenfoque de movimiento ni encuadre automático en la entrada.',
    motionReducedHelp: 'Cámara estable y entorno estático. Los paseos guiados siguen moviendo la cámara.',
    tierLabel: 'Gráficos',
    tierAuto: 'Automático',
    photoFormat: 'Formato de foto',
    screenFormat: 'Pantalla',
    gridToggle: 'Cuadrícula (Mayús+O)',
    tipMouse: 'Haz clic para mirar \u00a0 · \u00a0 WASD para caminar',
    tipTouch: 'Arrastra para mirar \u00a0 · \u00a0 Círculo para caminar',
    lookTip: 'WASD mover \u00a0 · \u00a0 C mapa \u00a0 · \u00a0 Esc liberar ratón',
    soundTitle: 'Activar sonido espacial (T)',
    soundOffTitle: 'Silenciar (T)',
    photoTitle: 'Guardar foto (O)',
    photoCapturing: 'Tomando foto …',
    photoCancel: 'Cancelar',
    photoSaved: 'Foto guardada',
    photoFailed: 'No se pudo guardar la foto.',
    mapNoRoom: 'No hay sitio aquí. Elige una zona libre.',
    undergroundFlyHint: 'A pie bajo tierra · B para volver o C para el mapa',
    seaFlyHint: 'Sobre el mar · Vuela hasta la costa y pulsa F.',
    freeExplore: 'Exploración libre',
    underground: 'Subsuelo',
    onFootSub: 'En camino a pie',
    of: 'de',
    playOrgan: 'Tocar el órgano',
    stop: 'Detener',
    continueRide: 'Continuar',
    pause: 'Pausa',
    liftUpSurface: 'Ascensor ↑ Superficie',
    liftDownMetro: 'Ascensor ↓ Metro',
    liftDownCrypt: 'Ascensor ↓ Cripta y museo',
    liftUp60: 'Ascensor ↑ 60 m',
    descentTransept: 'Bajar al transepto',
    stairs: 'Escalera',
    onFootShort: 'A pie',
  },
}

const ca: Dict = {
  tiers: { leicht: 'Baixa', mittel: 'Mitjana', hoch: 'Alta', ultra: 'Ultra' },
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
  areas: [
    { title: 'Interior', tags: 'església basílica cor nau' },
    { title: 'Façanes', tags: 'escultures figures portals' },
    { title: 'Torres', tags: 'ascensor pont torre' },
    { title: 'Jardí', tags: 'parc estany plantes plaça' },
  ],
  walks: [
    {
      title: 'Llum en la pedra',
      description: 'Des de la primera franja de color a terra fins als alts finestrals de l’absis.',
      notes: [
        'Segueix la franja lluminosa per la nau central fins al finestral de l’esquerra. Posa l’hora al matí i compara els colors.',
        'Mira a través dels fins ploms del vidre blau. Què sembla un mosaic de prop i un sol color de lluny?',
        'Cerca les quatre columnes vermelles. Segueix una branca amunt fins que s’obre en les voltes.',
        'Sota el baldaquí daurat pengen petites làmpades. Apropa la vista i segueix els cables fins a dalt.',
        'Gira lentament dels vidres càlids als blaus. On es troben tots dos tons a l’absis?',
      ],
    },
    {
      title: 'L’ascensió',
      description: 'Per l’escala de cargol fins a la tribuna i cap al pont de les campanes.',
      notes: [
        'Mira l’espiral: estreta per dins i ampla per fora. Pots pujar caminant o saltar directament a la tribuna.',
        'Els medallons lluminosos queden gairebé a l’alçada dels ulls. Mira entre les branques cap a la paret oposada.',
        'A la campana s’aprecia el pas del jou de fusta al bronze. Gira’t i busca la segona.',
        'Apropa la vista a un campanar i observa com les obertures s’estrenyen cap al cim.',
        'La creu marca el punt més alt. Allunya l’enquadrament fins a veure els grups de torres propers.',
      ],
    },
    {
      title: 'Quatre costats',
      description: 'Des de l’estany pels tres portals fins a la vista aèria de la basílica.',
      notes: [
        'Busca el reflex de la façana a l’estany i aixeca després la mirada cap als pinacles.',
        'Tria un motiu a dalt i prem «Detall». Segueix les mans de Maria en les tres escenes.',
        'Aquí els pilars inclinats i el gran frontó dibuixen la silueta. Compara les ombres amb el Naixement.',
        'Mira sobre el portal principal i segueix els radis del rosetó fins al marc de pedra.',
        'Des de dalt veus dues façanes alhora. Compara les altures de la Passió i la Glòria amb les torres centrals.',
      ],
    },
    {
      title: 'Sota la basílica',
      description: 'De la volta de la cripta a la tomba de Gaudí, la maqueta funicular i el taller.',
      notes: [
        'Segueix un nervi des del cercle blau del sostre fins a les columnes. On es repeteix el cercle a terra?',
        'Fixa’t en les flors blanques al costat de la tomba. Segueix la franja vermella i verda de terra i busca-la a l’altra banda.',
        'A l’esquerra hi ha les mostres de color dels vitralls i a la dreta els motlles clars de la façana. Quins colors recordes de la nau?',
        'Fes un pas de costat i segueix els cordills fins als pesos. Imagina les corbes penjants cap per avall, formant arcs.',
        'Busca les torres petites sobre les taules de treball. Compara les puntes amb les línies del dibuix blau de la dreta.',
      ],
    },
    {
      title: 'Rostres a la pedra',
      description: 'Del Naixement a la Passió. Cinc primers plans de mans, rostres i vestits.',
      notes: [
        'Segueix la mirada de Maria cap a l’Infant. On li sostenen el cos les mans i on s’amaga una mà sota la roba?',
        'Fixa’t en les parpelles tancades i els llavis entreoberts. Compara l’ombra sota el nas amb els plecs profunds de la roba.',
        'Segueix les cordes de l’arpa fins a les puntes dels dits. Darrere l’instrument, un plec llarg travessa la túnica en diagonal.',
        'Passa dels rostres de l’esquerra a Pere. Quants arcs forma el mantell sota el cap inclinat?',
        'Busca el rostre al drap de la Verònica. Compara els raigs que l’envolten amb les bigues rectes de la creu de la dreta.',
      ],
    },
    {
      title: 'Sota la volta',
      description: 'Del capitell ramificat als finestrals alts i del creuer al baldaquí.',
      notes: [
        'Busca els medallons lluminosos del capitell. Com es divideixen les branques per damunt seu?',
        'Segueix un llaç de la finestra circular. On es creua amb l’arc següent?',
        'Quatre punts de llum formen un quadrat. Segueix els nervis cap als vitralls dels dos costats.',
        'Des de 41 metres d’altura, mira el cercle de terra. De quin costat ve la llum de colors?',
        'Entre els llums pengen raïms. Quines formes sobresurten de la vora del baldaquí?',
      ],
    },
  ],
  labels: {
    'Rund um die Basilika': 'Al voltant de la basílica',
    Unterwegs: 'En camí',
    Querschiff: 'Transsepte',
    Schwelle: 'Llindar',
    Mittelportal: 'Portal central',
    Orgel: 'Orgue',
    Glockenturm: 'Campanar',
    Wendeltreppe: 'Escala de cargol',
    'Freie Erkundung': 'Exploració lliure',
    'Basilika · Kryptazugang': 'Basílica · Accés a la cripta',
    'Flucht nach Ägypten': 'Fugida a Egipte',
    'Geburt Jesu': 'Naixement de Jesús',
    'Maria und Elisabeth': 'Maria i Elisabet',
    'Turm · Geburt': 'Torre · Naixement',
    'Turm · Passion': 'Torre · Passió',
    'Garten am Teich': 'Jardí de l’estany',
    'Plaça de Gaudí': 'Plaça de Gaudí',
    Krypta: 'Cripta',
    'Gaudís Grab': 'Tomba de Gaudí',
    Josefskapelle: 'Capella de Sant Josep',
    Sakristei: 'Sagristia',
    Museum: 'Museu',
    'Museum · Hängemodell': 'Museu · Maqueta funicular',
    Hängemodell: 'Maqueta funicular',
    Modellwerkstatt: 'Taller de maquetes',
    Technikraum: 'Sala tècnica',
    Tiefgarage: 'Garatge',
    Metro: 'Metro',
    'Metro · Sagrada Família': 'Metro · Sagrada Família',
    'Metro · Eixample': 'Metro · Eixample',
    Verbindungstunnel: 'Túnel de connexió',
    Kanalisation: 'Canal de drenatge',
    'Wendeltreppe · Krypta': 'Escala · Cripta',
    'Treppe · Metro': 'Escala · Metro',
    Teich: 'Estany',
    'Maria mit Kind': 'Maria amb el Nen',
    'Das schlafende Kind': 'El Nen adormit',
    'Josef mit Lilienstab': 'Josep amb vara de lliris',
    Harfe: 'Arpa',
    Lilie: 'Lliri',
    'Palmsäule': 'Columna de palma',
    'Orgel spielen': 'Tocar l’orgue',
    'Giebel des Langhauses': 'Frontó de la nau',
    Passionsportal: 'Portal de la Passió',
    'Veronika mit dem Tuch': 'Verònica amb el vel',
    'Baustelle der Glorie': 'Obres de la Glòria',
    'Gerüst am Südportal': 'Bastida al portal sud',
    Chorumgang: 'Deambulatori',
    'Schnecke der Apsis': 'Cargol de l’absis',
    'Früchte des Langhauses': 'Fruits de la nau',
    Lebensbaum: 'Arbre de la vida',
    'Mosaik der Türme': 'Mosaic de les torres',
    'Seerosen am Ufer': 'Nenúfars a la riba',
    'Maßwerk': 'Traceria',
    Platane: 'Plàtan d’ombra',
    'Am Teich': 'Vora l’estany',
    'Straßenecke': 'Cantonada',
    Dachterrassen: 'Terrats',
    'Blick zum Meer': 'Vista al mar',
    'Über den Dächern': 'Sobre els terrats',
    Harfenist: 'Arpista',
    'Am Agavenbeet': 'Vora les atzavares',
    'Morgens unter Platanen': 'Matí sota plàtans',
    'Am Zweig': 'A la branca',
    'Licht im Laub': 'Llum entre el fullatge',
    'Faltenwurf der Harfe': 'Plegs de l’arpista',
    'Verleugnung des Petrus': 'Negació de Pere',
    'Stadt am Meer': 'Ciutat vora el mar',
    'Dächer im Abendlicht': 'Terrats al vespre',
    'Blick des Harfenisten': 'Mirada de l’arpista',
    'Säulentrommeln': 'Tambors de columna',
    'Christus an der Säule': 'Crist a la columna',
    'Blätter im Gegenlicht': 'Fulles a contrallum',
    'Stadt im Morgenlicht': 'Ciutat a trenc d’alba',
    'Blick zur Torre Glòries': 'Vista a la Torre Glòries',
    Eixample: 'Eixample',
    'Geburtsfassade bei Nacht': 'Façana del Naixement de nit',
    'Lichter der Stadt': 'Llums de la ciutat',
    'Eixample · Boulevard': 'Eixample · Bulevard',
    'Plaça de les Glòries': 'Plaça de les Glòries',
    Strand: 'Platja',
    'Hafen · Mole': 'Port · Dic',
    'Hügel über Barcelona': 'Turons sobre Barcelona',
    'Aufzug · Geburt': 'Ascensor · Naixement',
    'Aufzug · Passion': 'Ascensor · Passió',
    'Glockenbrücke · Treppenaustritt': 'Pont de campanes · Sortida',
    'Pater-Noster-Portal': 'Portal del Parenostre',
    'Verzweigtes Kapitell': 'Capitell ramificat',
    'Fenster im Obergaden': 'Finestra del claristori',
    'Fächergewölbe': 'Volta de ventall',
    'Über der Vierung': 'Sobre el creuer',
    'Lampen am Baldachin': 'Llums del baldaquí',
    'Credo-Giebel der Glorie': 'Frontó del Credo de la Glòria',
  },
  decks: { '0': 'Basílica', '-10': 'Cripta i Museu', '-18': 'Metro i Canal' },
  deckTitles: { '0': 'Al voltant de la basílica', '-10': 'Cripta i museu', '-18': 'Metro i canal' },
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
    saveData: 'Estalvia dades · vista 3D compacta',
    curtainLoading: 'Construint la basílica',
    curtainLight: 'Calculant llum i ombres',
    start: 'Explora lliurement',
    choose: 'Tria al mapa',
    introduction: 'Descobreix l’obra mestra de Gaudí',
    guidedTours: 'Visites guiades',
    moreTools: 'Més eines',
    cinema: 'Mode cinema',
    cinemaHint: 'Toca l’escena o prem H per veure els controls.',
    enter: 'Entrar',
    stopEsc: 'Aturar · Esc',
    reliefs: 'Escultures',
    enterTitle: 'Ves al creuer pel portal central',
    subjectLabel: 'Motiu',
    distanceLabel: 'Distància',
    hopePortal: 'Portal de l’Esperança',
    birthPortal: 'Portal de la Caritat',
    faithPortal: 'Portal de la Fe',
    onfoot: 'A peu',
    hope: 'Fugida',
    birth: 'Naixement',
    faith: 'Visitació',
    street: 'Plaça',
    group: 'Grup · 10 m',
    closeup: 'Detall · 3 m',
    saveComparison: 'Desa la comparació com a JPEG',
    compareLight: 'Compara',
    lensMode: 'Comparació circular',
    lensHelp: 'A dins, B fora. Arrossega o fes servir les fletxes per moure, més i menys per canviar la mida.',
    lensSize: 'Canvia la mida del cercle',
    splitView: 'Percentatge de la vista A',
    sameTime: 'Mateixa hora',
    compareEra: 'Façana de la Glòria a la vista B',
    compareHour: 'Hora de la vista B',
    applyLight: 'Aplica',
    compareFailed: 'No es pot comparar la llum.',
    timeLabel: 'Hora del dia',
    sunPath: 'Trajectòria solar',
    facadeLight: 'Llum a les façanes',
    facadeHint: 'Tria l’hora de màxima llum solar directa entre les 7 i les 23 h. No es tenen en compte les ombres.',
    indirect: 'Sense sol directe',
    solarHeight: 'Altura solar',
    solarBelow: 'Sol sota l’horitzó',
    sunset: 'Posta de sol',
    morning: 'Matí',
    noon: 'Migdia',
    evening: 'Tarda',
    night: 'Nit',
    lapse: 'Càmera ràpida',
    rain: 'Després de la pluja',
    seasonRundgang: 'Recorregut',
    seasonWinter: 'Hivern',
    seasonEquinox: 'Equinocci',
    seasonSommer: 'Estiu',
    era2026: 'Obres 2026',
    eraComplete: 'Acabada',
    menu: 'Llocs',
    walks: 'Rutes',
    walkMode: 'Caminar',
    flyMode: 'Volar',
    jump: 'Salta',
    rise: 'Puja',
    descend: 'Baixa',
    flightMode: 'Mode de vol',
    flightHint: 'Espai per pujar · Ctrl per baixar · F per caure',
    walkHint: 'Vola (F) · Espai per saltar',
    controls: 'Controls',
    fullscreen: 'Pantalla completa',
    fullscreenFailed: 'No s’ha pogut canviar el mode de pantalla completa.',
    close: 'Tanca',
    ambientSound: 'So ambiental',
    dragHint: 'Arrossega per mirar al voltant',
    backAria: 'Lloc anterior',
    nextAria: 'Següent lloc',
    finishAria: 'Acabar ruta',
    finish: 'Fet ✓',
    watchFilm: 'Veure com a pel·lícula',
    autoTour: 'Avança automàticament al cap de 15 segons',
    restartTour: 'Reprodueix la ruta des del principi',
    narrate: 'Llegeix la ruta en veu alta',
    noVoice: 'Veu no disponible. Les notes continuen visibles.',
    leaveAria: 'Sortir de la ruta',
    map: 'Mapa',
    mapKeys: 'Obre el mapa (C) · Amaga el minimapa (V)',
    directions: 'Anar a peu',
    replayRecent: 'Inicia el recorregut',
    recentPlaces: 'Visites recents',
    recentInfo: 'Els darrers dotze llocs d’aquesta pestanya, del més recent al més antic.',
    recentClear: 'Buida la llista',
    recentEmpty: 'Llista buidada. Es conserva el progrés.',
    previousSubject: 'Motiu anterior',
    nextSubject: 'Motiu següent',
    binoculars: 'Prismàtics',
    sights: 'Motius a la imatge',
    noSights: 'No hi ha motius en aquesta direcció. Canvia l’angle de visió.',
    nearby: 'A prop',
    onlyUnseen: 'Només llocs per descobrir',
    nearHint: 'Distància en línia recta a cada punt de vista. La mira orienta la càmera cap al motiu. Els murs el poden amagar.',
    discovered: 'Descoberts',
    surprise: 'Descobreix llocs nous',
    allSeen: 'Tot descobert',
    searchPlaceholder: 'Cercar lloc o detall',
    renameView: 'Canvia el nom de la vista',
    confirmName: 'Desa el nom',
    saveView: 'Desa la vista',
    viewSaved: 'Vista desada',
    myTour: 'La meva ruta',
    planTour: 'Crea una ruta',
    chooseStops: 'Tria almenys dues vistes en l’ordre que vulguis. Torna a tocar una parada per treure-la.',
    tourShelf: 'Les meves rutes',
    editTour: 'Edita la ruta',
    reverseTour: 'Inverteix l’ordre',
    copyTour: 'Desa una còpia',
    addStop: 'Afegeix una vista',
    earlierStop: 'Puja',
    laterStop: 'Baixa',
    removeStop: 'Elimina la parada',
    importTour: 'Importa una ruta',
    exportTour: 'Descarrega la ruta',
    badTour: 'Aquest fitxer no és una ruta vàlida de Sagrada.',
    duplicateTour: 'Aquesta ruta ja està desada.',
    tourImported: 'Ruta importada',
    tourName: 'Nom de la ruta (opcional)',
    saveTour: 'Desa la ruta',
    tourSaved: 'Ruta desada',
    deleteTour: 'Elimina la ruta',
    toursChanged: 'Les rutes han canviat en una altra pestanya. Torna a triar.',
    fullTours: 'Hi ha 12 rutes desades. Elimina’n una per fer espai.',
    openView: 'Obre la vista',
    offMap: 'Fora del mapa',
    savedViews: 'Les meves vistes',
    removeView: 'Elimina la vista',
    undoView: 'Desfés',
    temporaryViews: 'Només es desa fins que tornis a carregar la pàgina.',
    viewUnavailable: 'Desa la vista a la propera parada.',
    viewsFull: 'Tens 12 vistes. Elimina’n una per desar-ne una altra.',
    areasLabel: 'Àrees',
    pictureLabel: 'Gràfics en dispositius lents',
    areasBack: '← Totes les àrees',
    details: 'Vistes de detall',
    resultSingular: 'resultat',
    resultPlural: 'resultats',
    noMatch: 'Cap resultat. Prova «arpa» o «jardí».',
    placesSub: 'Sagrada Família',
    placesTitle: 'Descobrir llocs',
    atlasSub: 'Mapa',
    routePlaces: 'Mostra els llocs',
    mapLevel: 'Nivell',
    faceBasilica: 'Mira cap a la basílica',
    directDistance: 'En línia recta',
    aimView: 'Orienta la vista',
    aimHint: 'Tria una destinació o un punt del mapa sense canviar de posició.',
    selectionSub: 'Rutes  /  Sagrada Família',
    selectionTitle: 'Seguir la llum',
    selectionIntro: 'Sis recorreguts de cinc parades. Tria el teu ritme i canvia la llum a cada lloc.',
    sheetHint: 'Al PDF, cada fila enllaça amb una parada de la ruta virtual.',
    printWalk: 'Imprimeix / PDF',
    walkMap: 'Plànol i altures',
    cameraHeight: 'Altura de la càmera',
    pickStop: 'Tria una parada',
    stopsSeen: 'Visitades',
    resumeWalk: 'Continua',
    startWalk: 'Iniciar ruta',
    allPlaces: 'Tots els llocs',
    footSub: 'Des d’aquí',
    footTitle: 'A peu',
    previewPath: 'Veure el recorregut abans de sortir',
    pathBack: 'Destinacions',
    remaining: 'Queden',
    pathStart: 'Comença a caminar',
    footExplain:
      'Tria la destinació per caminar fins allà. Majús accelera i Esc atura. A les torres es puja amb ascensor i es baixa per l’escala.',
    footExplainFly: 'Estàs volant. Prem F sobre terra lliure per aterrar o tria un punt al mapa.',
    footExplainLift: 'Acaba primer el viatge amb ascensor.',
    footNoRoom: 'No hi ha prou espai aquí. Allunya’t una mica de la vora i torna-ho a provar.',
    footLink: 'Tots els llocs →',
    instrSub: 'Guia',
    instrTitle: 'Exploració lliure',
    instrIntro:
      'Una interpretació artística de la basílica acabada. La llum, les escultures i els carrers són recreacions lliures.',
    sharpTitle: 'Nítid',
    sharpDesc: 'Resolució completa, 30 fps estables si cal',
    fluidTitle: 'Fluid',
    fluidDesc: 'Fins a 60 fps, més suau quan cal',
    langLabel: 'Idioma',
    motionLabel: 'Moviment',
    motionSystem: 'Sistema',
    motionSteady: 'Càmera estable',
    motionReduced: 'Reduït',
    motionFullHelp: 'Balanceig en caminar i enquadrament automàtic a l’entrada.',
    motionSteadyHelp: 'Sense balanceig, desenfocament de moviment ni enquadrament automàtic a l’entrada.',
    motionReducedHelp: 'Càmera estable i entorn estàtic. Els passeigs guiats continuen movent la càmera.',
    tierLabel: 'Gràfics',
    tierAuto: 'Automàtic',
    photoFormat: 'Format de foto',
    screenFormat: 'Pantalla',
    gridToggle: 'Quadrícula (Majús+O)',
    tipMouse: 'Fes clic per mirar \u00a0 · \u00a0 WASD per caminar',
    tipTouch: 'Arrossega per mirar \u00a0 · \u00a0 Cercle per caminar',
    lookTip: 'WASD moure \u00a0 · \u00a0 C mapa \u00a0 · \u00a0 Esc alliberar ratolí',
    soundTitle: 'Activar so espacial (T)',
    soundOffTitle: 'Silenciar (T)',
    photoTitle: 'Desar foto (O)',
    photoCapturing: 'Fent foto …',
    photoCancel: 'Cancel·la',
    photoSaved: 'Foto desada',
    photoFailed: 'No s’ha pogut desar la foto.',
    mapNoRoom: 'No hi ha espai aquí. Tria una zona lliure.',
    undergroundFlyHint: 'A peu sota terra · B per tornar o C per al mapa',
    seaFlyHint: 'Sobre el mar · Vola fins a la costa i prem F.',
    freeExplore: 'Exploració lliure',
    underground: 'Subsol',
    onFootSub: 'En camí a peu',
    of: 'de',
    playOrgan: 'Tocar l’orgue',
    stop: 'Aturar',
    continueRide: 'Continuar',
    pause: 'Pausa',
    liftUpSurface: 'Ascensor ↑ Superfície',
    liftDownMetro: 'Ascensor ↓ Metro',
    liftDownCrypt: 'Ascensor ↓ Cripta i museu',
    liftUp60: 'Ascensor ↑ 60 m',
    descentTransept: 'Baixar al transsepte',
    stairs: 'Escala',
    onFootShort: 'A peu',
  },
}

const dicts: Record<Lang, Dict> = { de, en, es, ca }

export const dict = (lang: Lang = current): Dict => dicts[lang]
export const uiText = (lang: Lang = current) => dicts[lang].ui
export const stationTitle = (index: number, lang: Lang = current) => dicts[lang].stations[index] ?? dicts.de.stations[index]
export const tr = (german: string, lang: Lang = current) => dicts[lang].labels[german] ?? german
