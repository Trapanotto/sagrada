export interface Walk {
  title: string
  cover: string
  description: string
  stops: { place: number | `#${string}`; hour: number; note: string }[]
}

export const walks: Walk[] = [
  {
    title: 'Licht im Stein',
    cover: 'licht',
    description: 'Vom ersten Lichtstreifen auf dem Boden bis zu den hohen Fenstern der Apsis.',
    stops: [
      {
        place: 0,
        hour: 16.5,
        note: 'Folge dem hellen Streifen über den Mittelgang bis zum Fenster links. Stell die Uhr auf morgens und vergleiche die Farben.',
      },
      {
        place: 1,
        hour: 7.5,
        note: 'Sieh durch die feinen Linien im blauen Glas. Was wirkt aus der Nähe wie ein Mosaik und aus der Ferne wie eine einzige Farbe?',
      },
      {
        place: 2,
        hour: 12,
        note: 'Such die vier roten Säulen. Folge einer Verzweigung nach oben, bis sie in die Fächer des Gewölbes übergeht.',
      },
      {
        place: 3,
        hour: 15.25,
        note: 'Unter dem goldenen Baldachin hängen kleine Leuchten. Zoome heran und folge den dünnen Seilen nach oben.',
      },
      {
        place: 4,
        hour: 17,
        note: 'Dreh dich langsam von den warmen zu den blauen Scheiben. Wo treffen sich die beiden Farben im Halbrund?',
      },
    ],
  },
  {
    title: 'Der Aufstieg',
    cover: 'aufstieg',
    description: 'Über die Wendeltreppe zur Empore und mit einem Sprung hinauf zur Glockenbrücke.',
    stops: [
      {
        place: 14,
        hour: 8.75,
        note: 'Schau in die Spirale. Innen sind die Stufen schmal, außen fächern sie sich auf. Du kannst selbst hinaufgehen oder zur Empore springen.',
      },
      {
        place: 12,
        hour: 16.5,
        note: 'Die leuchtenden Medaillons an den Säulen liegen jetzt fast auf Augenhöhe. Schau zwischen den Ästen hindurch auf die gegenüberliegende Fensterwand.',
      },
      {
        place: 13,
        hour: 9.5,
        note: 'An der Glocke siehst du den Übergang vom Holzjoch zum Metall. Dreh dich um und suche die zweite Glocke.',
      },
      {
        place: 9,
        hour: 8.25,
        note: 'Zoome an einen Turmschaft heran. Verfolge, wie sich die Reihen der Öffnungen zur Spitze hin verengen.',
      },
      {
        place: 10,
        hour: 16.25,
        note: 'Das Kreuz markiert die höchste Stelle im Modell. Verkleinere die Ansicht, bis du auch die umliegenden Turmgruppen erkennst.',
      },
    ],
  },
  {
    title: 'Vier Seiten',
    cover: 'stadt',
    description: 'Vom Teich über die drei Portale bis zum Blick von oben auf die ganze Basilika.',
    stops: [
      {
        place: 8,
        hour: 8.5,
        note: 'Suche die Spiegelung der Fassade im Teich. Hebe dann den Blick und suche darin die Turmspitzen.',
      },
      {
        place: 7,
        hour: 9,
        note: 'Wähle oben ein Motiv und dann „Detail“. Verfolge Marias Hände von der Geburt über die Flucht bis zur Begegnung mit Elisabeth.',
      },
      {
        place: 5,
        hour: 16,
        note: 'Hier bilden schräge Stützen und ein großer Dreiecksgiebel die Silhouette. Vergleiche ihre Schatten mit den Nischen der Geburtsfassade.',
      },
      {
        place: 6,
        hour: 12.5,
        note: 'Schau über das Hauptportal. Folge den Speichen des runden Fensters von der Mitte bis zum steinernen Rahmen.',
      },
      {
        place: 10,
        hour: 17.25,
        note: 'Von hier siehst du zwei Seiten zugleich. Suche die Passionsfassade und die Glorienfassade und vergleiche die Höhe ihrer Türme mit den Türmen über der Vierung.',
      },
    ],
  },
  {
    title: 'Unter der Basilika',
    cover: 'krypta',
    description: 'Vom Gewölbe der Krypta über Gaudís Grab zum Hängemodell und in die Werkstatt.',
    stops: [
      {
        place: '#krypta',
        hour: 10.0,
        note: 'Folge einer Rippe vom blauen Kreis an der Decke bis zu den Säulen. Wo findest du die Kreisform am Boden wieder?',
      },
      {
        place: '#gaudi',
        hour: 10.25,
        note: 'Sieh auf die weißen Blumen am Grab. Folge dem rot-grünen Band im Boden und suche es auf der anderen Seite wieder.',
      },
      {
        place: '#museum',
        hour: 10.5,
        note: 'Links stehen die Farbmuster der Fenster, rechts die hellen Formen der Fassade. Welche Farben erkennst du aus dem Kirchenschiff wieder?',
      },
      {
        place: '#modell',
        hour: 10.75,
        note: 'Gehe ein Stück zur Seite und folge den Schnüren bis zu den Gewichten. Stell dir die hängenden Bögen auf den Kopf gedreht vor.',
      },
      {
        place: '#werkstatt',
        hour: 11.0,
        note: 'Suche die kleinen Türme auf den Arbeitstischen. Vergleiche ihre Spitzen mit den Linien auf der blauen Zeichnung rechts.',
      },
    ],
  },
  {
    title: 'Gesichter im Stein',
    cover: 'skulptur',
    description: 'Von der Geburt zur Passion. Fünf Nahansichten von Händen, Gesichtern und Gewändern.',
    stops: [
      {
        place: '#madonna',
        hour: 7.5,
        note: 'Folge Marias Blick zum Kind. Wo tragen ihre Hände den Körper, und wo verschwindet eine Hand unter dem Stoff?',
      },
      {
        place: '#kind',
        hour: 9.25,
        note: 'Schau auf die geschlossenen Augenlider und die leicht geöffneten Lippen. Vergleiche den Schatten unter der Nase mit den tiefen Falten im Tuch.',
      },
      {
        place: '#harfe',
        hour: 8,
        note: 'Folge den Saiten der Harfe bis zu den Fingerspitzen. Hinter dem Instrument läuft eine lange Falte schräg über das Gewand.',
      },
      {
        place: '#mantel',
        hour: 16.5,
        note: 'Wechsle den Blick von den Gesichtern links zu Petrus. Wie viele Bögen bildet sein Mantel unter dem gesenkten Kopf?',
      },
      {
        place: '#kreuzweg',
        hour: 16.75,
        note: 'Suche das Gesicht auf Veronikas Tuch. Vergleiche die Strahlen um das Gesicht mit den geraden Balken des Kreuzes rechts.',
      },
    ],
  },
  {
    title: 'Unter dem Gewölbe',
    cover: 'gewoelbe',
    description: 'Vom verzweigten Kapitell zu den hohen Fenstern und über die Vierung zum Baldachin.',
    stops: [
      {
        place: '#kapitell',
        hour: 8.5,
        note: 'Suche die leuchtenden Medaillons am Kapitell. Wie teilen sich die Äste darüber auf?',
      },
      {
        place: '#obergaden',
        hour: 9.25,
        note: 'Folge einer Schleife im runden Fenster. Wo kreuzt sie den nächsten Bogen?',
      },
      {
        place: '#faecher',
        hour: 14.5,
        note: 'Vier Lichtpunkte bilden ein Quadrat. Folge den Rippen zu den farbigen Fenstern an den Seiten.',
      },
      {
        place: '#vierungsblick',
        hour: 16.5,
        note: 'Schau aus 41 Metern Höhe auf den Kreis im Boden. Von welcher Seite fällt das farbige Licht ein?',
      },
      {
        place: '#baldachin',
        hour: 11.25,
        note: 'Zwischen den Lampen hängen Trauben. Welche Formen ragen oben über den Rand des Baldachins?',
      },
    ],
  },
]

/** A station may include a closer portal view that only the 3D renderer can show. */
export function parseWalk(hash: string) {
  const match = /^#rundgang\/([a-z]+)\/([1-9]\d*)(?:\/(.+))?$/.exec(hash)
  if (!match) return
  const index = walks.findIndex(w => w.cover === match[1])
  const stop = Number(match[2]) - 1
  if (!walks[index]?.stops[stop]) return
  return { index, stop, detail: match[3] ?? '' }
}
