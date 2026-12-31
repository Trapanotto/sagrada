const table = {
  de: {
    places: ['Geburtsfassade', 'Langhaus', 'Vierung', 'Altar', 'Buntglas', 'Passionsfassade', 'Glorienfassade', 'Am Teich', 'Über den Dächern'],
    openPlaces: 'Orte', openLight: 'Tageszeit', hour: 'Tageszeit',
    quality: ['Auto', 'Leicht', 'Mittel', 'Hoch', 'Ultra'], qualityLabel: 'Grafik',
    view: 'Begehbare Basilika. Ziehen zum Umsehen, WASD oder Pfeiltasten zum Gehen.',
    touch: 'Links ziehen: gehen · Rechts ziehen: umsehen<br>Tippen: dorthin gehen', mouse: 'Ziehen: umsehen · WASD oder Klick: gehen', fly: 'Vorwärts fliegt in Blickrichtung',
    webgl: 'Dieser Browser unterstützt kein WebGL 2. Bitte aktualisiere ihn oder nutze ein anderes Gerät.', network: 'Die Verbindung ist unterbrochen.', retry: 'Erneut versuchen', loading: 'Laden',
  },
  en: {
    places: ['Nativity Façade', 'Nave', 'Crossing', 'Altar', 'Stained glass', 'Passion Façade', 'Glory Façade', 'By the pond', 'Above the roofs'],
    openPlaces: 'Places', openLight: 'Time of day', hour: 'Time of day',
    quality: ['Auto', 'Light', 'Medium', 'High', 'Ultra'], qualityLabel: 'Graphics',
    view: 'Walkable basilica. Drag to look around, WASD or arrow keys to walk.',
    touch: 'Drag left: walk · Drag right: look<br>Tap: go there', mouse: 'Drag: look · WASD or click: walk', fly: 'Forward flies where you look',
    webgl: 'This browser does not support WebGL 2. Please update it or use another device.', network: 'The connection was interrupted.', retry: 'Try again', loading: 'Loading',
  },
  es: {
    places: ['Fachada del Nacimiento', 'Nave', 'Crucero', 'Altar', 'Vidrieras', 'Fachada de la Pasión', 'Fachada de la Gloria', 'Junto al estanque', 'Sobre los tejados'],
    openPlaces: 'Lugares', openLight: 'Hora del día', hour: 'Hora del día',
    quality: ['Auto', 'Ligera', 'Media', 'Alta', 'Ultra'], qualityLabel: 'Gráficos',
    view: 'Basílica transitable. Arrastra para mirar, WASD o flechas para caminar.',
    touch: 'Arrastra a la izquierda: caminar · A la derecha: mirar<br>Toca: ir allí', mouse: 'Arrastrar: mirar · WASD o clic: caminar', fly: 'Avanzar vuela hacia donde miras',
    webgl: 'Este navegador no admite WebGL 2. Actualízalo o usa otro dispositivo.', network: 'Se ha interrumpido la conexión.', retry: 'Reintentar', loading: 'Cargando',
  },
  ca: {
    places: ['Façana del Naixement', 'Nau', 'Creuer', 'Altar', 'Vitralls', 'Façana de la Passió', 'Façana de la Glòria', "Vora l'estany", 'Sobre les teulades'],
    openPlaces: 'Llocs', openLight: 'Hora del dia', hour: 'Hora del dia',
    quality: ['Auto', 'Lleugera', 'Mitjana', 'Alta', 'Ultra'], qualityLabel: 'Gràfics',
    view: 'Basílica transitable. Arrossega per mirar, WASD o fletxes per caminar.',
    touch: "Arrossega a l'esquerra: caminar · A la dreta: mirar<br>Toca: anar-hi", mouse: 'Arrossega: mirar · WASD o clic: caminar', fly: 'Avançar vola cap on mires',
    webgl: "Aquest navegador no admet WebGL 2. Actualitza'l o fes servir un altre dispositiu.", network: "S'ha interromput la connexió.", retry: 'Torna-ho a provar', loading: 'Carregant',
  },
}
const asked = new URLSearchParams(location.search).get('lang')
export const lang = ([asked, ...navigator.languages].map((l) => l?.slice(0, 2)).find((l) => l && l in table) ?? 'en') as keyof typeof table
export const text = table[lang]
