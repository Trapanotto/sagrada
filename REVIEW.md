# Sechs Kritikrunden

Ein separater Kritiker hat die Zwischenstände in sechs Durchgängen beurteilt. Die Bilder unten zeigen den aktualisierten Browserstand nach der Umsetzung von [Dem Licht folgen](docs/KONZEPT.md).

| Runde | Beobachtung | Umsetzung |
| --- | --- | --- |
| 1 · Innenraum | Dunkle Turmflächen ragten in die Vierung, die roten Stützen glänzten stark, die Leuchten überstrahlten den Altar. | Innenflächen und Öffnungen angepasst, Stützen aufgeraut, profilierten Fuß modelliert, Pendelleuchten gedimmt und mit bronzenen Fassungen versehen. |
| 2 · Außenraum | Die Geburtsfassade wirkte flach, der Teich war kaum zu sehen, Straßen und Dächer wirkten leer. | Tiefere Nischen, Figuren und Laub ergänzt. Die Zypresse hat einzelne Triebe. Neuer Blick über das Schilfufer, Dachrippen, Laternen, Gehwege und Baumreihen. |
| 3 · Orientierung | Der symmetrische Einstieg und die großen Bedienelemente erschwerten das Erleben des Raums. | Diagonaler Einstieg auf Augenhöhe, dezente ausblendbare Leiste, vergrößerter Innenplan mit Blickrichtung. |
| 4 · Licht und Tiefe | Wiederholungen in den Texturen und gleichmäßig helle Schatten nahmen dem Bild Tiefe. | Variierte Texturkoordinaten, kühlere Schatten, tiefenabhängige Lichtstreuung, an den Fenstern ausgerichteter Lichtstern, unterschiedlich raue Spiegelungen und zwei Wellengrößen im Teich. |
| 5 · Umfang | Zwischen Kirchenschiff und Turmspitzen fehlten begehbare Bereiche. | Wendeltreppe mit 96 Stufen, Chorempore und Glockenbrücke ergänzt. Ankunftspunkte und Geländer geprüft und die verdeckte Emporenansicht versetzt. |
| 6 · Nahaufnahme | Die einfachen Kanten, Metallteile und gleichförmigen Oberflächen fielen aus der Nähe auf. | Abgerundete Bänke, Geländerhalter, Glockenjoch und Klöppel, Schrauben, Patina, Kerzen, feinere Holz- und Steintexturen sowie Schatten im Licht der Glasfenster ergänzt. |

Die Schlussprüfung zeigte eine wiederkehrende Ader an den Stützen. Die einzelnen Steinschichten erhalten versetzte Maserungen und feine Lagerfugen.

![Chorempore](docs/empore.jpg)
![Glockenbrücke](docs/bruecke.jpg)
![Außenansicht](docs/platz.jpg)

Die Bildprüfung ist qualitativ. Besonders Figuren, Vegetation und die Stadt bleiben sichtbar vereinfacht. Die gerenderten Ansichten sind keine Fotografien. Der automatisierte Durchlauf prüft Navigation, Lade- und Shaderfehler, keine ästhetische Qualität oder Bildrate.

## Weitere Bildprüfung der Außenanlagen

| Runde | Befund aus dem Browser | Änderung und Kontrolle |
| --- | --- | --- |
| 1 · Formen und Oberflächen | An den Sockeln der Vorhalle durchdrangen sich mehrere Profile. Die Portaltüren wurden zweimal abgedunkelt. In den Platanen standen achteckige Blätter neben gelappten. | Durchgehende Sockel und anliegende Schriftbänder modelliert. Kupfer und Oxid separat abgetönt. Die acht Platanen tragen jetzt auch an den ergänzten Trieben gelappte Blätter. [Vorhalle](docs/vorhalle.jpg) · [Platane](docs/platane.jpg) |
| 2 · Bildausschnitt | In den ersten Aufnahmen verdeckte eine Laterne die Westfassade. Nach der ersten Korrektur fehlten die Spitze des Giebelkreuzes und Teile der Mitren. | Die Straßenkamera steht jetzt weiter in der Portalachse. Der Blick von oben umfasst beide Mitren mit ihren Kreuzen. [Westportal](docs/passion.jpg) · [Mosaik](docs/mosaik.jpg) |
| 3 · Bildfehler im Nahbereich | Auf dem Wasser war in der Full-HD-Aufnahme eine gerade, dunkle Linie sichtbar. An der Grenze zwischen zwei Tiefenwerten konnte die Umgebungsverschattung eine Bildzeile zweimal abtasten. | Die Abtastung beginnt jetzt in der Mitte eines Tiefentexels. Der Test vergleicht jede Bildzeile im unteren Wasserbereich mit den Nachbarzeilen. Die größte Abweichung des mittleren Grünwerts sank von 22,73 auf rund 0,20 von 255. Zusätzlich erhielten die Schwimmblätter verzweigte Adern, Flecken und einen dunkleren Rand. [Teichufer](docs/ufer.jpg) |

Der [Bildvergleich](docs/vergleich/index.html?ausbau#west) zeigt die Änderungen aus fünf festen Perspektiven. Für die freie Erkundung bieten die Nahansichten mehr Einblick in die Geometrie unter den Vorhallen. Die Gesten der Westfiguren, die Früchte und die Silhouette ferner Wohnblöcke bleiben sichtbar stilisiert.


## Weitere Bild- und Wegeprüfung

Im [Vergleich](docs/vergleich/index.html?studien#kreuz) sind die neuen Hände an der Kreuztragung, die Stirn des Harfenisten und die Sicht über die Dächer am besten erkennbar. Nach der ersten Bildprüfung wurden die Platte über dem Kopf angehoben, der südliche Vorbau durch reflektiertes Bodenlicht aufgehellt und die [Agaven](docs/dorn.jpg) näher aufgenommen. Räder und Karosserien im Vordergrund erhielten zusätzliche Profile. Künstlich wirken noch einige harte Gewandübergänge, wiederkehrende Fenster und vereinfachte Stadtkronen.

Die rechteckige Sperre um den Teich schloss begehbare Ecken aus. Die [Ufergrenze](src/quarter.ts) folgt jetzt der Ellipse. Die Glockenbrücken waren nur durch einen Kamerasprung zugänglich. Beide haben einen [Aufzug](docs/lift.jpg) und einen [Abstieg](docs/abstieg.jpg). Beim ersten Wegtest blieb die Rückkehr am Portal hängen. Die Wegsuche hält jetzt mehr Abstand von Türpfosten und Wandecken.

## Fernstadt, Gewänder und Baumkronen

Im [direkten Vergleich](docs/vergleich/index.html?kunst#meer) lassen sich die Änderungen an sieben festen Standpunkten beurteilen.

* **Stadt.** Die harte Grenze des Stadtschattens war im Blick zur Küste sichtbar. Die zusätzliche Sonnenprojektion und die von oben erfassten Dächer geben Straßen und Innenhöfen mehr Tiefe. Hinter den letzten detaillierten Blöcken wiederholen sich noch einzelne Dachformen.
* **Gewänder.** An der Harfe erinnerte der Ärmelabschluss an eine Kugel. Der Saum zieht sich nun nach innen zum Handgelenk. Die Westfiguren haben eigene Zugfalten an Gürtel und Knie. An engen Kontaktstellen gehen Finger und Gewand stellenweise ineinander über.
* **Baumkronen.** Gekreuzte Flächen an den Zweigen waren aus der Nähe zu erkennen. Die Triebe und Blattstiele verjüngen sich nun räumlich. In der Entfernung verlieren die Blätter kleine Zacken und feine Falten.
* **Erstes Bild.** Eine neue Textur konnte beim Hochladen die Bindung der Dachschattenkarte belegen. Dafür gibt es jetzt eine eigene Textureinheit. Die Fensterfahrt prüft zusätzlich auf WebGL-Fehler ab dem ersten Bild.

## Gesichtszüge, Fenster in der Ferne und Blattflächen

Die [sieben Vergleichspaare](docs/vergleich/index.html?nah#profil) verwenden die Browseraufnahmen aus dem Stand `c026a5c` als Ausgangspunkt.

* **Augen und Mund.** Aufgesetzte Formen erzeugten harte Kanten. Die neuen Gesichtsflächen im Westen und Süden verbinden die Lider mit der Wange. Am Ostportal folgt die Steintextur den Rundungen. Die Haarbögen an der Stirn bleiben erkennbar stilisiert.
* **Fernstadt.** Gleich große dunkle Fenster gaben ganzen Vierteln dasselbe Muster. Die neuen Fenster haben unterschiedliche Proportionen, Rollläden und Schatten. Die Erker und Dachgärten verändern die Silhouette. Die Fenster der Fernstadt sind weiterhin Teil des Materials.
* **Licht im Laub.** Die erste Fassung zeigte überstrahlte Reflexe und zahlreiche gleichförmige braune Flecken. Nach der Bildkontrolle wurden die Glanzlichter verbreitert und die Verfärbungen auf kleinere, unterschiedlich alte Bereiche verteilt.
* **Flug.** Der [Browsertest](tests/flight.mjs) liest die von WebGL verwendete Kameraposition aus und prüft Steigen, Sinken, diagonale Bewegung, Loslassen und den Tastaturfokus.

## Ortswahl und Ladezeiten

Die [Ortswahl](docs/orte.jpg) enthält jetzt die beiden Untergeschosse. Der [Browsertest](tests/visit.mjs) prüft den Sprachwechsel, die neun Ziele auf −10 m und die vier Ziele auf −18 m. Er sucht „Gaudi Grab“, springt zur Metro Eixample und wählt bei 320 Pixeln Breite die Nummer des Museums auf dem Plan. Für einen kurzen Durchlauf nach dem Build genügt unter macOS und Linux `VIEWS=0 DIRECTORY=1 npm run smoke`.

### Entpacken der Geometrie und des Himmels

Verglichen wurden [f589502](https://github.com/Trapanotto/sagrada/tree/f589502) und die neue Fassung von [unpack](src/unpack.ts) unter Node.js 22.22.0 auf macOS arm64. Pro Datei liefen beide Funktionen in wechselnder Reihenfolge mit demselben bereits dekomprimierten Puffer. Die Tabelle zeigt den Median aus elf Messungen nach drei Aufwärmrunden. Alle fünf Ausgaben waren bytegleich.

| Datei | Vorher | Nachher |
| --- | ---: | ---: |
| familia | 41,12 ms | 24,36 ms |
| familia-light | 33,45 ms | 19,10 ms |
| portal | 14,03 ms | 6,58 ms |
| sky | 20,68 ms | 11,84 ms |
| sky-light | 5,17 ms | 2,94 ms |

Die Messung erfasst nur die Rückwandlung der Byte-Ebenen und Differenzwerte. Download, Gzip, Szenenaufbau und erstes Bild kommen hinzu. Der Decoder schreibt die Werte direkt in den Zielpuffer. Bei der größten Sektion von `familia` entfällt so ein temporäres Array von 12 MiB.

Der Build verteilt das Hauptprogramm auf getrennte Dateien für Bedienung, Szene und Shader. Die größte JavaScript-Datei sank von 721 auf 289 kB. Die beim Start eingebundenen JavaScript-Dateien umfassen zusammen weiterhin rund 343 kB mit Gzip. Änderungen an der Oberfläche können die bereits geladenen Dateien für Szene und Shader im Browsercache belassen.

## Speicher für WebGL-Bilder

Der Renderer verwendet nach der zeitlichen Bildglättung den verbrauchten Verlaufspuffer für die Bewegungsunschärfe. Das aktuelle, unverwischte Bild bleibt für das nächste Bild erhalten. Damit entfällt eine bildschirmgroße Textur. Bei 1.920 × 1.080 Pixeln und RGBA16F sind das rechnerisch 15,8 MiB, bei RGBA8 7,9 MiB. Die Stufen Leicht und Mittel brauchen auch die kleine Textur für die Bewegungsrichtung der Kacheln nicht.

Bei einem identischen Größenereignis in Edge mit 960 × 540 Pixeln und Stufe Leicht sank die Anzahl der Aufrufe von `texStorage2D` von 16 im Stand `cd40e8d` auf 0. Anschließend funktionierten die Vergrößerung auf Full HD und die Bewegung ohne WebGL-Fehler. Der Browsertest prüft drei wiederholte Größenereignisse. Die Einsparung bei Texturen erlaubt keine unmittelbare Aussage zur Bildrate.

### Bildrate beim Gehen

Ein lokaler Lauf mit Edge, Apple M4, 1.920 × 1.080 Pixeln und automatisch gewählter Stufe Ultra erreichte den Startbildschirm nach 2,66 Sekunden. Auf dem 28,5 Sekunden langen Weg zur Vierung wurden 822 von 1.504 Animationsaufrufen zum Zeichnen verwendet. Der korrigierte Benchmark meldet daher 28,8 gezeichnete Bilder pro Sekunde. Die bisherige Zählweise hätte für denselben Lauf 52,8 Aufrufe pro Sekunde gemeldet. Die Werte beschreiben denselben Durchlauf und sind kein Vorher-Nachher-Vergleich der Geschwindigkeit.

### Reaktionszeit der automatischen Grafikstufe

Die erste Bewertung erfolgte bisher nach 60 gezeichneten Bildern. Bei 20 Bildern pro Sekunde dauerte das drei Sekunden, bei 120 Bildern pro Sekunde nur eine halbe. Der [Test der Zeitmessung](tests/pace.test.mjs) prüft für sechs simulierte Bildraten von 20 bis 144 Bildern pro Sekunde, dass die Bewertung jeweils nach einer Sekunde erfolgt. Bei fünf langen Verzögerungen innerhalb einer Messung reagiert die Steuerung früher.

Ein erneuter lokaler Full-HD-Lauf auf dem Apple M4 mit Ultra ergab 821 gezeichnete Bilder in 28,52 Sekunden. Die gemessene Bildrate blieb mit 28,8 Bildern pro Sekunde unverändert. Der Vorteil liegt in der gleichmäßigeren Reaktionszeit bei wechselnder Leistung.

## Lichtsteuerung auf kleinen Bildschirmen

Bei 640 × 320 Pixeln lag der obere Rand der Lichtsteuerung rund 48 Pixel außerhalb des Bildschirms. Die kleine Karte verdeckte zwei Schaltflächen. Im Hochformat bei 320 × 640 Pixeln lagen vier Bedienelemente unter der Fußleiste. Der [Browsertest](tests/lighting.mjs) prüft jetzt bei vier Fenstergrößen in allen vier Sprachen, ob die Mitte jedes Bedienelements anklickbar ist. Die Prüfung schließt auch den Weg von der Uhr zum Zeitregler und zurück per Tastatur ein.

Im lokalen Zeitraffer registrierte ein MutationObserver an der Uhr und den Attributen der Lichtsteuerung während 1,5 Sekunden vor der Änderung 403 Änderungen bei 17 angezeigten Minuten. Danach waren es 33 bei 16 Minuten. Die Anzeige wechselt nur bei einer neuen Minute, während der Renderer den Sonnenstand fortlaufend berechnet. Die Messung betrifft die Oberfläche und erlaubt keine Aussage zur Bildrate. Der Test startet auch direkt um 22:30 Uhr, solange die Nachtdarstellung noch vorbereitet wird, und prüft den automatischen Stopp um 23:00 Uhr.
