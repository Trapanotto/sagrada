import { getLang, languages } from './i18n'

// One sentence per shot, in the order of the supported languages.
const captions: Record<string, [string, string, string, string]> = {
  0: [
    'Am Nachmittag zieht das Licht der Westfenster über den Mittelgang.',
    'Afternoon light from the western windows crosses the nave.',
    'Por la tarde, la luz de los ventanales de poniente cruza la nave.',
    'A la tarda, la llum dels finestrals de ponent travessa la nau.',
  ],
  1: [
    'Aus der Ferne verschmelzen die blauen Glasstücke zu einer Farbfläche.',
    'From a distance the blue panes merge into a single field of colour.',
    'Desde lejos, las piezas de vidrio azul se funden en un solo color.',
    'De lluny, les peces de vidre blau es fonen en un sol color.',
  ],
  2: [
    'Über den roten Säulen breiten sich die Äste des Gewölbes aus.',
    'The vault branches out above the red columns.',
    'La bóveda se ramifica sobre las columnas rojas.',
    'La volta es ramifica damunt les columnes vermelles.',
  ],
  3: [
    'An dünnen Seilen schweben die Leuchten über dem Altar.',
    'Fine cables suspend the lights above the altar.',
    'Unos cables finos sostienen las lámparas sobre el altar.',
    'Uns cables fins sostenen els llums damunt l’altar.',
  ],
  4: [
    'Im Halbrund der Apsis treffen warme und kühle Glasfarben aufeinander.',
    'Warm and cool colours meet along the curve of the apse.',
    'Los colores cálidos y fríos se encuentran en la curva del ábside.',
    'Els colors càlids i freds es troben a la corba de l’absis.',
  ],
  14: [
    'Nach außen fächern sich die schmalen Stufen der Spirale auf.',
    'The narrow steps fan out towards the outside of the spiral.',
    'Los escalones se ensanchan hacia el exterior de la espiral.',
    'Els graons s’eixamplen cap a l’exterior de l’espiral.',
  ],
  12: [
    'Von der Empore liegen die leuchtenden Medaillons fast auf Augenhöhe.',
    'From the gallery, the glowing medallions are almost at eye level.',
    'Desde la tribuna, los medallones luminosos quedan casi a la altura de los ojos.',
    'Des de la tribuna, els medallons lluminosos queden gairebé a l’altura dels ulls.',
  ],
  13: [
    'Das hölzerne Joch trägt den schweren Metallkörper der Glocke.',
    'A wooden yoke supports the heavy metal bell.',
    'El yugo de madera sostiene el cuerpo metálico de la campana.',
    'El jou de fusta sosté el cos metàl·lic de la campana.',
  ],
  9: [
    'Zur Turmspitze hin werden die Öffnungen immer schmaler.',
    'The openings narrow towards the top of the tower.',
    'Las aberturas se estrechan hacia la cima de la torre.',
    'Les obertures s’estrenyen cap al cim de la torre.',
  ],
  10: [
    'Das Kreuz überragt alle anderen Türme des Modells.',
    'The cross rises above every other tower in the model.',
    'La cruz se alza sobre las demás torres del modelo.',
    'La creu s’alça per damunt de les altres torres del model.',
  ],
  8: [
    'Im Teich der Plaça de Gaudí spiegelt sich die Geburtsfassade.',
    'The pond in Plaça de Gaudí reflects the Nativity façade.',
    'La fachada del Nacimiento se refleja en el estanque de la Plaça de Gaudí.',
    'La façana del Naixement es reflecteix a l’estany de la plaça de Gaudí.',
  ],
  7: [
    'Tief in den Nischen des Portals erzählen die Figuren von der Geburt Jesu.',
    'Figures deep in the portal niches tell the story of the Nativity.',
    'Las figuras de las hornacinas del portal narran el nacimiento de Jesús.',
    'Les figures de les fornícules del portal narren el naixement de Jesús.',
  ],
  5: [
    'Schräge Stützen werfen lange Schatten unter den Dreiecksgiebel.',
    'Sloping supports cast long shadows beneath the triangular pediment.',
    'Los soportes inclinados proyectan largas sombras bajo el frontón triangular.',
    'Els suports inclinats projecten ombres llargues sota el frontó triangular.',
  ],
  6: [
    'Über dem Hauptportal laufen die Speichen des Fensters im steinernen Rahmen aus.',
    'Above the main portal, the spokes of the window meet its stone rim.',
    'Sobre el portal principal, los radios del ventanal llegan al marco de piedra.',
    'Sobre el portal principal, els radis del finestral arriben al marc de pedra.',
  ],
  '#krypta': [
    'Vom blauen Kreis an der Decke ziehen sich Rippen zu den Säulen.',
    'Ribs radiate from the blue circle towards the columns.',
    'Los nervios parten del círculo azul hacia las columnas.',
    'Els nervis surten del cercle blau cap a les columnes.',
  ],
  '#gaudi': [
    'Vor den weißen Blumen am Grab verläuft ein rot-grünes Band im Boden.',
    'A red and green band runs past the white flowers at the tomb.',
    'Una franja roja y verde pasa ante las flores blancas de la tumba.',
    'Una franja vermella i verda passa davant les flors blanques de la tomba.',
  ],
  '#museum': [
    'Neben den Farbmustern der Fenster stehen helle Formen der Fassade.',
    'Pale façade studies stand beside the window colour samples.',
    'Junto a las muestras de color de las vidrieras se ven las formas claras de la fachada.',
    'Al costat de les mostres de color dels vitralls es veuen les formes clares de la façana.',
  ],
  '#modell': [
    'Die Gewichte ziehen die Schnüre in die Form umgekehrter Bögen.',
    'Weights pull the cords into the shape of inverted arches.',
    'Los pesos tensan los cordeles formando arcos invertidos.',
    'Els pesos tensen els cordills formant arcs invertits.',
  ],
  '#werkstatt': [
    'Auf den Arbeitstischen nehmen die gezeichneten Türme Gestalt an.',
    'On the workbenches, the towers in the drawings take shape.',
    'Sobre las mesas de trabajo toman forma las torres de los dibujos.',
    'Damunt les taules de treball prenen forma les torres dels dibuixos.',
  ],
  '#madonna': [
    'Marias Hände tragen das Kind zwischen den Falten des Tuchs.',
    'Mary holds the child in the folds of the cloth.',
    'María sostiene al niño entre los pliegues de la tela.',
    'Maria sosté l’infant entre els plecs de la tela.',
  ],
  '#kind': [
    'Feine Schatten zeichnen die geschlossenen Lider des Kindes nach.',
    'Fine shadows trace the child’s closed eyelids.',
    'Unas sombras finas dibujan los párpados cerrados del niño.',
    'Unes ombres fines dibuixen les parpelles closes de l’infant.',
  ],
  '#harfe': [
    'Hinter den geraden Saiten fällt das Gewand in einer langen schrägen Falte.',
    'Behind the straight strings, a long diagonal fold crosses the robe.',
    'Tras las cuerdas rectas, un largo pliegue diagonal cruza la túnica.',
    'Darrere les cordes rectes, un plec llarg en diagonal travessa la túnica.',
  ],
  '#mantel': [
    'Unter dem gesenkten Kopf des Petrus fällt der Mantel in Bögen.',
    'Below Peter’s bowed head, the cloak falls in sweeping curves.',
    'Bajo la cabeza inclinada de Pedro, el manto cae formando arcos.',
    'Sota el cap cot de Pere, el mantell cau formant arcs.',
  ],
  '#kreuzweg': [
    'Strahlen umgeben das Gesicht auf Veronikas Tuch.',
    'Rays surround the face on Veronica’s veil.',
    'Unos rayos rodean el rostro en el paño de Verónica.',
    'Uns raigs envolten el rostre al vel de la Verònica.',
  ],
  '#kapitell': [
    'Über den leuchtenden Medaillons teilt sich die Säule in Äste.',
    'The column branches above the glowing medallions.',
    'La columna se ramifica sobre los medallones luminosos.',
    'La columna es ramifica sobre els medallons lluminosos.',
  ],
  '#obergaden': [
    'Im runden Fenster kreuzen sich die Bögen zu Schleifen.',
    'Intersecting arcs form loops in the round window.',
    'Los arcos se cruzan formando lazos en la ventana circular.',
    'Els arcs s’entrecreuen formant llaços a la finestra circular.',
  ],
  '#faecher': [
    'Vier Lichtpunkte markieren ein Quadrat zwischen den Rippen.',
    'Four points of light mark a square between the ribs.',
    'Cuatro puntos de luz forman un cuadrado entre los nervios.',
    'Quatre punts de llum formen un quadrat entre els nervis.',
  ],
  '#vierungsblick': [
    'Aus 41 Metern Höhe ist der Kreis im Boden der Vierung zu sehen.',
    'From 41 metres up, the circle on the crossing floor comes into view.',
    'Desde 41 metros de altura se ve el círculo en el suelo del crucero.',
    'Des de 41 metres d’altura es veu el cercle al terra del creuer.',
  ],
  '#baldachin': [
    'Zwischen den Lampen hängen Trauben vom Baldachin herab.',
    'Bunches of grapes hang between the lamps of the canopy.',
    'Del baldaquino cuelgan racimos de uvas entre las lámparas.',
    'Del baldaquí pengen raïms entre els llums.',
  ],
}

export function filmCaption(place: string | number, lang = getLang()) {
  return captions[place]?.[languages.indexOf(lang)]
}
