export interface Walk {
  title: string
  cover: string
  description: string
  stops: { place: number; hour: number; note: string }[]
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
]
