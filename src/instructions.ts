import { getLang, uiText, type Lang } from './i18n'

/** Only build the controls for this input device when the visitor opens Help. */
export function instructions(section: HTMLElement, touch: boolean) {
  const lang = getLang()
  if (section.dataset.lang === lang) return
  const u = uiText()
  const text = (de: string, en: string, es: string, ca: string) => ({ de, en, es, ca } satisfies Record<Lang, string>)[lang]
  const zoom = text('Details vergrößern', 'Zoom in', 'Ampliar detalles', 'Amplia els detalls')
  const faster = text('Schneller', 'Move faster', 'Ir más rápido', 'Ves més de pressa')
  const rows = touch ? [
    [text('Umsehen', 'Look around', 'Mirar alrededor', 'Mira al voltant'),
      text('Mit einem Finger ziehen', 'Drag with one finger', 'Arrastra con un dedo', 'Arrossega amb un dit')],
    [zoom, text('Zwei Finger spreizen', 'Spread two fingers', 'Separa dos dedos', 'Separa dos dits')],
    [u.walkMode, text('Kreis unten links schieben', 'Drag the lower left circle', 'Arrastra el círculo inferior izquierdo', 'Arrossega el cercle inferior esquerre')],
    [faster, text('Kreis bis zum Rand schieben', 'Drag to the edge', 'Arrastra hasta el borde', 'Arrossega fins a la vora')],
    [u.sights, text('Fernglas neben der Karte', 'Binoculars beside the map', 'Prismáticos junto al mapa', 'Prismàtics al costat del mapa')],
    [u.binoculars, text('Seitlich wischen für das nächste Motiv. Mit zwei Fingern zoomen.', 'Swipe sideways to change subjects. Pinch to zoom.', 'Desliza para cambiar de motivo. Usa dos dedos para ajustar el zoom.', 'Llisca per canviar de motiu. Fes servir dos dits per ajustar el zoom.')],
    [u.narrate, text('Kopfhörer neben den Stationen', 'Headphones beside the stops', 'Auriculares junto a las paradas', 'Auriculars al costat de les parades')],
    [u.jump, text('Knopf unten rechts', 'Tap the lower right button', 'Toca el botón inferior derecho', 'Toca el botó inferior dret')],
    [u.rise + ' / ' + u.descend, text('Im Flug mit den Pfeilen rechts', 'Use the arrows on the right in flight', 'Usa las flechas de la derecha al volar', 'Fes servir les fletxes de la dreta quan volis')],
    [text('Aufzug und Treppe', 'Lift and stairs', 'Ascensor y escaleras', 'Ascensor i escales'),
      text('Oben auf den Hinweis tippen', 'Tap the prompt at the top', 'Toca el aviso de arriba', 'Toca l’avís de dalt')],
  ] : [
    [text('Kleine Karte ein und aus', 'Toggle minimap', 'Mostrar u ocultar minimapa', 'Mostra o amaga el minimapa'), 'V'],
    ['Zoom', text('Mausrad oder + / −', 'Mouse wheel or + / −', 'Rueda del ratón o + / −', 'Roda del ratolí o + / −')],
    [text('Frei umsehen', 'Look around', 'Mirar alrededor', 'Mira al voltant'),
      text('Ins Bild klicken, Maus bewegen', 'Click the scene and move the mouse', 'Haz clic y mueve el ratón', 'Fes clic i mou el ratolí')],
    [text('Maus freigeben', 'Release mouse', 'Soltar el ratón', 'Allibera el ratolí'), 'Esc'],
    [text('Blick per Tastatur', 'Look with the keyboard', 'Mirar con el teclado', 'Mira amb el teclat'), 'I J K L'],
    [text('Bewegen', 'Move', 'Moverse', 'Mou-te'), text('W A S D oder Pfeiltasten', 'W A S D or arrow keys', 'W A S D o flechas', 'W A S D o fletxes')],
    [faster, text('Umschalttaste halten', 'Hold Shift', 'Mantén Mayús', 'Mantén premuda Maj')],
    [u.jump, text('Leertaste', 'Space', 'Espacio', 'Espai')],
    [text('Fußweg auswählen', 'Choose a walking route', 'Elegir ruta a pie', 'Tria una ruta a peu'), 'B'],
    [text('Aufzug oder Treppe', 'Lift or stairs', 'Ascensor o escaleras', 'Ascensor o escales'),
      text('E vor dem Zugang', 'E at the entrance', 'E en la entrada', 'E a l’entrada')],
    [text('Fußweg anhalten', 'Stop walking', 'Detener la ruta', 'Atura la ruta'), 'Esc'],
    [u.walkMode + ' / ' + u.flyMode, 'F'],
    [u.rise, text('Leertaste oder E', 'Space or E', 'Espacio o E', 'Espai o E')],
    [u.descend, text('Strg oder Q', 'Ctrl or Q', 'Ctrl o Q', 'Ctrl o Q')],
    [u.walks, 'G'],
    [u.narrate, 'U'],
    [u.backAria + ' / ' + u.nextAria, 'P / N'],
    [u.searchPlaceholder, 'M'],
    [u.map, 'C'],
    [u.sights + ' / ' + u.binoculars, 'Y / ⇧Y'],
    [text('Ansicht zurücksetzen', 'Reset view', 'Restablecer vista', 'Restableix la vista'), 'R'],
    [u.ambientSound, 'T'],
    [u.lapse, 'Z'],
    [text('Foto speichern', 'Save photo', 'Guardar foto', 'Desa la foto'), 'O'],
    [text('Bedienung ein- und ausblenden', 'Toggle controls', 'Mostrar u ocultar controles', 'Mostra o amaga els controls'), 'H'],
  ]
  section.querySelector('dl')!.replaceChildren(...rows.flatMap(([action, input]) => {
    const term = document.createElement('dt')
    const description = document.createElement('dd')
    term.textContent = action
    description.textContent = input
    return [term, description]
  }))
  section.querySelector('#picture')!.setAttribute('aria-label', text('Bild auf langsamen Geräten', 'Picture on slower devices', 'Imagen en dispositivos lentos', 'Imatge en dispositius lents'))
  section.querySelector('#flight-help')!.textContent = text(
    'Im Flug kannst du Wände durchqueren. Zum Landen eine freie Fläche wählen.',
    'You can fly through walls. Choose an open area to land.',
    'Puedes atravesar paredes al volar. Elige una zona libre para aterrizar.',
    'Pots travessar parets quan volis. Tria una zona lliure per aterrar.',
  )
  section.querySelector('#map-help')!.textContent = text(
    'Wähle auf der Karte die Oberfläche, die Krypta oder die Metro und dann dein Ziel. An der Apsis führen zwei Wendeltreppen nach unten.',
    'On the map, choose the surface, crypt or metro, then your destination. Two spiral staircases lead down from the apse.',
    'En el mapa, elige la superficie, la cripta o el metro y después tu destino. Dos escaleras de caracol bajan desde el ábside.',
    'Al mapa, tria la superfície, la cripta o el metro i després la destinació. Dues escales de cargol baixen des de l’absis.',
  )
  section.dataset.lang = lang
}
