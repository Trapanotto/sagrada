# Sagrada Família – ein freier Rundgang

Ein frei begehbarer Architekturraum für leistungsfähige Desktoprechner mit 15 Standpunkten. Die [eigene WebGL2-Engine](src/engine/render.ts) zeichnet die Szene, einschließlich aller Licht-, Schatten- und Reflexionsdurchgänge. Three.js liefert CPU-Geometrie, Datenstrukturen, Texturimport und Kameramathematik. Das [Geburtsportal](blender/Portal.blend) und die [zentrale Figurengruppe](blender/Familia.blend) sind in Blender bearbeitbar. Die Auslegung der vollendeten Basilika ist eine künstlerische Annäherung.

![Vorplatz der Geburtsfassade](docs/vorplatz.jpg)

## Vom Platz in die Basilika

Nach dem Laden erscheint **Starten**, darunter liegt die Karte. Der Knopf beginnt vor der Geburtsfassade um 08:00 Uhr, ein Klick auf die Karte oder einen Ortsnamen direkt an dieser Stelle. Danach ist die Maus sofort gefangen und du siehst dich frei um. Nach **Esc** fängt ein **Klick ins Bild** sie wieder ein. Halte **W** oder **↑** gedrückt, um geradeaus durch das offene Mittelportal zu gehen. **Esc** gibt die Maus wieder frei. **Hineingehen** führt automatisch zur Vierung und wendet den Blick ins Langhaus. Mit **Esc**, einer Bewegungstaste oder einem Klick ins Bild übernimmst du die Steuerung. Über **Orte → Fassaden → Geburtsfassade** kommst du wieder zum Ausgangspunkt.

[Durch die Tür](docs/eingang.jpg) · [Querschiff](docs/querschiff.jpg) · [Ins Langhaus](docs/ankunft.jpg) · [Beurteilung und Vergleich](docs/BILDQUALITAET.md)

Mit **T** oder der Lautsprechertaste den Raumklang einschalten. Die Schritte reagieren auf den tatsächlichen Weg. Der Hall wird im Durchgang stärker, die Straße tritt akustisch zurück. Ein erneuter Druck auf T schaltet den Ton aus. Wer in den Systemeinstellungen reduzierte Bewegung wählt, läuft ohne Kopfschwingung und automatische Kamerafahrt im Blickfeld.

Die Abschnitte `#platz`, `#portal`, `#schwelle`, `#querschiff` und `#vierung` starten den Besuch direkt aus den fünf Kamerapositionen des [Bildvergleichs](docs/vergleich/index.html).

## Von den Glockenbrücken bis unter die Apsis

Auf beiden Glockenbrücken schließt das Steinpodest an die letzte Stufe der Wendeltreppe an. [Westlicher Austritt](https://trapanotto.github.io/sagrada/#weststufen) · [Östlicher Austritt](https://trapanotto.github.io/sagrada/#stufen) · [Bild des Übergangs zum Aufzug](docs/treppenaustritt.jpg)

**B** öffnet die Fußziele. Wähle **Krypta**, um von deinem Standort zu einer der beiden Wendeltreppen an der Apsis zu gehen. **Umschalt** beschleunigt den Weg. Mit **Esc** oder den Bewegungstasten übernimmst du wieder selbst. An den drei Aufzügen startet **E** die Fahrt und pausiert sie auf Wunsch. Im Untergeschoss ist der Flugmodus gesperrt.

Mit **C** wechselst du zwischen der Stadt und den beiden Grundrissen. Ein Klick auf ein Ziel oder eine freie Stelle versetzt dich dorthin. [Untergeschosskarte öffnen](https://trapanotto.github.io/sagrada/#untergrund) · [Grundriss ansehen](docs/untergeschoss.jpg)

| Ebene | Ziele mit Direktlink |
| --- | --- |
| −10 m | [Krypta](https://trapanotto.github.io/sagrada/#krypta), [Gaudís Grab](https://trapanotto.github.io/sagrada/#gaudi), [Josefskapelle](https://trapanotto.github.io/sagrada/#josep), [Sakristei](https://trapanotto.github.io/sagrada/#sakristei), [Museum](https://trapanotto.github.io/sagrada/#museum), [Hängemodell](https://trapanotto.github.io/sagrada/#modell), [Modellwerkstatt](https://trapanotto.github.io/sagrada/#werkstatt), [Technikraum](https://trapanotto.github.io/sagrada/#technik), [Tiefgarage](https://trapanotto.github.io/sagrada/#garage) |
| −18 m | [Bahnsteig Sagrada Família](https://trapanotto.github.io/sagrada/#metro), [Verbindungstunnel](https://trapanotto.github.io/sagrada/#tunnel), [Bahnsteig Eixample](https://trapanotto.github.io/sagrada/#eixamplemetro), [Kanal](https://trapanotto.github.io/sagrada/#kanal) |

![Blick durch die Krypta zum Altar](docs/krypta.jpg)

Für die Gestaltung der Krypta dienten die [Publikation der Basilika zur Krypta und Apsis](https://sagradafamilia.org/documents/20142/1693659/SF_Booklet_05_20260227_digital_AF.pdf/c340aa2a-6e6f-9a66-cee1-a85808d77c80#page=3) und das [Heft zu Gaudís Arbeitsweise](https://sagradafamilia.org/documents/20142/1693659/SF_Booklet_03_20260227_digital_AF.pdf/69bd64ad-a6e1-aaeb-63e7-2b71dcec12b5#page=4) als Orientierung. Die Räume sind künstlerisch interpretiert. Aufzüge, Verbindungswege und die unterirdische Stadtstrecke sind frei angelegt. Sie zeigen einen Ausschnitt rund um die Basilika mit zwei statischen Bahnsteigen ohne Zugbetrieb. Die Karte eignet sich ausschließlich für den virtuellen Besuch.

## Barcelona zu Fuß erkunden

[Stadtkarte im Browser](docs/stadtkarte.jpg) · [Schaufenster und Gehweg](docs/schaufenster.jpg) · [Promenade am Hafen](docs/hafen.jpg)

Du kannst die Plätze an der Basilika in alle vier Richtungen verlassen. Folge den Straßen zu Fuß oder fliege mit **F** über die Dächer und lande mit **F** auf einer freien Fläche. Der Boden folgt dem Gelände bis in die Hügel und ans Meer. Häuser, Fahrzeuge und Wasser begrenzen die begehbaren Wege.

Mit **C** oder über das Kartensymbol öffnest du die [Barcelona-Karte](https://trapanotto.github.io/sagrada/#stadtkarte). Ein Klick auf die Karte bringt dich direkt ans Ziel. Bei einem Klick auf ein Gebäude sucht die Karte einen freien Platz in der Nähe. Im Meer kannst du nicht landen. Dein Standort erscheint blau, das Blickfeld zeigt deine Richtung.

- Mit dem Mausrad zoomst du zum Mauszeiger. Ziehen verschiebt die Karte.
- Die Standorttaste vergrößert deine Umgebung. Die Rahmentaste zeigt wieder die ganze Stadt.
- Mit den Pfeiltasten verschiebst du den Kartenausschnitt, mit **+** und **−** zoomst du. **Eingabe** setzt dich in der Kartenmitte ab. **Esc** schließt die Karte.
- Nach einem freien Klick enthält die Adresse die gewählte Position, etwa [eine Kreuzung im Eixample](https://trapanotto.github.io/sagrada/#karte/517/-112). Mit **R** kehrst du zum letzten gewählten Ausgangspunkt zurück.

Unter **M → Barcelona** wählst du zwischen fünf weiteren Ausgangspunkten. Ein Klick auf den Namen öffnet den Ort sofort. **Zu Fuß** führt dich vom aktuellen Standort dorthin. **Umschalt** beschleunigt, **Esc** beendet die Wegführung. Für den Rückweg wählst du mit **B** ein Ziel an der Basilika. **M → Ortsplan** zeigt dir unterwegs die umliegenden Häuser, deine Blickrichtung und die Luftlinie zur Kirche.

[Boulevard im Eixample](https://trapanotto.github.io/sagrada/#avenida) · [Plaça de les Glòries](https://trapanotto.github.io/sagrada/#placa) · [Strand](https://trapanotto.github.io/sagrada/#strand) · [Hafen](https://trapanotto.github.io/sagrada/#hafen) · [Hügel](https://trapanotto.github.io/sagrada/#huegel)

[Zum Schaufenster](https://trapanotto.github.io/sagrada/#karte/235.95/-79.31)

Die Karte zeigt die frei gestaltete Stadt des Rundgangs. Die Straßen und Häuser weichen vom realen Barcelona ab. In deiner Umgebung erscheinen einzelne Balkone, Schaufenster mit Waren, Caféplätze, Fahrräder, parkende Autos und Straßenbäume. Die 16 Ladenmarken sind erfunden. Die Stadtgebäude und Geschäfte lassen sich von außen betrachten.

## Dem Licht folgen

Über **Rundgänge** oder **G** lassen sich drei Wege mit je fünf Stationen öffnen. „Licht im Stein“ führt durch das Innere, „Der Aufstieg“ bis zur Turmspitze und „Stadt und Fassade“ vom Teich über die Portale bis zum Eixample. Das [Entwicklungskonzept](docs/KONZEPT.md) beschreibt die gestalterischen Entscheidungen und nächsten Schritte.

Mit **N** geht es weiter, mit **P** zurück. Über die fünf Striche lässt sich eine Station direkt wählen. Jede Station setzt eine eigene Uhrzeit. Über die Uhr kannst du Morgen, Mittag und Abend vergleichen oder die Zeit in Viertelstunden einstellen. Das Kreuz neben „Rundgänge“ beendet die Führung an Ort und Stelle. Die Karte erreichst du über **M → Ortsplan**. Die Wahl eines Orts auf der Karte führt in die freie Erkundung.

### Nacht, Regen und Zeitraffer

![Der Platz bei Nacht](docs/nacht.jpg)

Der Zeitregler reicht von 7 bis 23 Uhr. Nach Sonnenuntergang leuchten Laternen, Fassadenscheinwerfer, Schaufenster und einzelne Wohnungen, der Mond steht über den Dächern. **Zeitraffer** oder die Taste **Z** lässt den Tag in rund 90 Sekunden vorüberziehen. Ein erneuter Druck oder die Wahl einer Uhrzeit hält ihn an.

**Nach dem Regen** legt Pfützen auf Platz und Straßen. Sie spiegeln Fassaden, Bäume und Lichter, auf nassem Stein klingen die Schritte anders. Unter den Vorhallen bleibt der Boden trocken. In der leichten Stufe zeigen die Pfützen nur ein vereinfachtes Spiegelbild von Himmel und Umgebung.

[Kreuzung nach dem Regen](docs/regen.jpg)

## Zu Fuß durch die Basilika

**Zu Fuß** oder **B** öffnet die [Wegwahl](docs/weg.jpg) mit 14 Zielen. Wähle einen Turm, den Chor, die Empore, einen Vorplatz oder eines der beiden Teichufer. Die Führung beginnt am aktuellen Standort. **Umschalt** beschleunigt sie. **Esc** oder eine Bewegungstaste gibt dir auf einem Fußweg die Kontrolle zurück. Im Flugmodus zuerst mit **F** auf einer freien Fläche landen. **Orte** und **Rundgänge** behalten den direkten Kamerasprung.

* Zum selbstständigen Erkunden im Querschiff neben dem Ost- oder Westportal an den [Aufzug](docs/lift.jpg) treten und **E** drücken. Alternativ direkt vor den Türen bei `/#turm` oder `/#westturm` starten.
* Die [Kabine](docs/kabine.jpg) fährt im Modell 65 m nach oben. Die Fahrt dauert einschließlich Ein- und Ausstieg 23 Sekunden. **Esc** pausiert sie, **E** setzt sie fort.
* Über den [östlichen](docs/steg.jpg) oder [westlichen Steg](docs/weststeg.jpg) zur [Treppe](docs/abstieg.jpg) gehen. **E** führt von der Brücke über 396 Stufen bis in die Kirche. Der kürzere Aufstieg auf die Chorempore verläuft über eine eigene Wendeltreppe.

Die [Basilika beschreibt den Besuch der Türme](https://sagradafamilia.org/en/faqs) mit dem Aufzug nach oben und dem Abstieg zu Fuß. Besucher können zwischen [Geburts- und Passionsfassade](https://sagradafamilia.org/en/sagrada-familia-and-tower) wählen. Schachtpositionen, Höhen, Stufenzahl und Stege sind für dieses Modell entworfen. Die Turmspitzen und der zentrale Christusturm bleiben Außenansichten. Die Darstellung ist kein realer Orientierungsplan.

## Die Orgel spielen

![Spieltisch der Orgel](docs/orgel.jpg)

Im Altarraum steht links vom Hochaltar der Spieltisch. Tritt heran und drücke **E**, oder starte direkt mit [`/#orgel`](https://trapanotto.github.io/sagrada/#orgel). Du sitzt dann vor zwei Manualen und Pedal mit 26 Registern und drei Koppeln.

* **Tasten:** auf die Tasten am Spieltisch klicken und mit gedrückter Maus gleiten, die Tastenleiste am unteren Rand benutzen oder mit **A W S E D F T G Z H U J K O L** spielen. Die Pfeiltasten wechseln die Oktave, **1**, **2** und **3** wählen Hauptwerk, Schwellwerk und Pedal.
* **Register:** die beschrifteten Züge am Spieltisch anklicken oder mit **R** die Registertafel öffnen. Dort liegen auch der Schweller, der Tremulant und vier eigene Speicherplätze. Sechs fertige Mischungen reichen von den Grundstimmen bis zum vollen Werk.
* **Stücke:** **P** spielt Bachs Toccata und Fuge BWV 565, den ersten Satz aus Francks Prélude FWV 30 oder Buxtehudes Choralvorspiel. Abschnitt und Zeitleiste springen im Stück. Die Tasten und Registerzüge bewegen sich mit.
* **Aufstehen:** **Esc**. Ein laufendes Stück spielt weiter. Beim Weggehen wird es leiser und dumpfer. **E** am Spieltisch bringt dich zurück.

Klang und Partituren stammen aus dem Schwesterprojekt [grandorgan](https://github.com/Trapanotto/grandorgan). Die Pfeifen werden beim Spielen berechnet, es gibt keine Aufnahmen. Die Noten folgen den gemeinfreien Mutopia-Ausgaben von [BWV 565](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1780), [Franck](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=936) und [Buxtehude](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1745). Disposition und Spieltisch sind frei gestaltet und geben nicht die Orgel der Basilika wieder.

## Drei Motive der Geburtsfassade

Unter **Orte → Fassaden** die Geburtsfassade wählen oder den Rundgang „Stadt und Fassade“ öffnen. In der freien Erkundung zunächst **Skulpturen** öffnen. Am oberen Bildrand ein Motiv wählen. **Gruppe** zeigt den gesamten Bogen, **Detail** rückt an die Gesichter und Hände heran. Die Kamera fliegt dabei auf 10 m oder 2 m Abstand zum jeweiligen Blickziel. Der Wechsel zwischen Motiven behält den Abstand und das eingestellte Licht bei. **Platz** führt zurück auf den Boden.

Für den Direkteinstieg im Morgenlicht den passenden Pfad auf dem lokalen Server öffnen.

| Motiv | Pfad | Aufnahmen |
| --- | --- | --- |
| Flucht nach Ägypten | `/#hoffnungsportal` | [Gruppe](docs/flucht.jpg) · [Detail](docs/fluchtdetail.jpg) |
| Geburt Jesu | `/#geburtsportal` | [Gruppe](docs/geburtsgruppe.jpg) · [Detail](docs/geburtsdetail.jpg) |
| Maria und Elisabeth | `/#glaubensportal` | [Gruppe](docs/begegnung.jpg) · [Detail](docs/begegnungsdetail.jpg) |

## Orte finden

**M** öffnet die [Ortsauswahl](docs/orte.jpg). Wähle Innenraum, Fassaden, Türme, Garten oder Barcelona. Ein Klick auf den Namen bringt dich direkt zum Standort. An passenden Zielen kannst du im Gehmodus auch **Zu Fuß** wählen. Über **Ortsplan** siehst du deinen Standort und deine Blickrichtung.

Das Suchfeld durchsucht alle Bereiche, auch die eingeklappten Details. „Glories“ findet „Glòries“. **Enter** öffnet den ersten Treffer. **Esc** löscht zuerst die Eingabe und schließt bei leerer Suche das Menü.

## Aus der Nähe

Unter **Orte → Bereich → Detailansichten** stehen 39 zusätzliche Kamerapositionen zur Wahl. Mit der Maus und den Bewegungstasten lässt sich jede Position frei verlassen. Der [aktuelle Vergleich](docs/vergleich/index.html?nah#profil) zeigt sieben Bildpaare zu Gesichtern, Fassaden und Blättern. Die [vorige Serie](docs/vergleich/index.html?kunst#meer) zeigt den Stand nach dem Ausbau von Stadt, Gewändern und Baumkronen. Der [vorige Vergleich](docs/vergleich/index.html?studien#kreuz) zeigt die Überarbeitung der Figuren, des Stadtraums und der Pflanzen. Zwei weitere Vergleiche zeigen Änderungen an [Fassaden und Garten](docs/vergleich/index.html?ausbau#west) sowie an [Figuren und Stadt](docs/vergleich/index.html?details#geburt).

| Motiv | Pfad | Browseraufnahme |
| --- | --- | --- |
| Maria mit Kind | `/#madonna` | [Wickeltuch und Gesichter](docs/madonna.jpg) |
| Schlafendes Kind | `/#kind` | [Nahaufnahme aus rund 50 cm](docs/kind.jpg) |
| Josef | `/#josef` | [Lilienstab und Bart](docs/josef.jpg) |
| Harfe und Lilie | `/#harfe` und `/#lilie` | [Harfe](docs/harfe.jpg) · [Lilie](docs/lilie.jpg) |
| Palmsäule | `/#palme` | [Schuppen und Verwitterung](docs/palme.jpg) |
| Passionsfassade | `/#passion` und `/#kreuzweg` | [Giebel am Abend](docs/passion.jpg) · [Veronika mit dem Tuch](docs/kreuzweg.jpg) |
| Glorienfassade | `/#gloria` und `/#vorhalle` | [Baustelle, Stand 2026](docs/gloria.jpg) · [Gerüst am Portal](docs/vorhalle.jpg) |
| Außenwand der Apsis | `/#apsis` und `/#wasserspeier` | [Strebewerk](docs/apsis.jpg) · [Schnecken](docs/wasserspeier.jpg) |
| Seitenschiff | `/#fruechte` | [Fruchtkörbe](docs/fruechte.jpg) |
| Lebensbaum | `/#lebensbaum` | [Keramik und Tauben](docs/lebensbaum.jpg) |
| Glockentürme | `/#mosaik` | [Glasmosaik](docs/mosaik.jpg) |
| Ufer | `/#ufer` | [Seerosen](docs/ufer.jpg) |
| Maßwerk | `/#fenster` | [Seitenschiff auf Höhe der Empore](docs/fenster.jpg) |
| Platane | `/#platane` | [Krone und Astgabeln](docs/platane.jpg) |
| Am Teich | `/#garten` | [Palmen und Agaven](docs/garten.jpg) |
| Straßenecke | `/#stadt` | [Häuserzeile](docs/stadt.jpg) |
| Dachterrassen | `/#dach` | [Innenhöfe](docs/dach.jpg) · [Stadtansicht](docs/eixample.jpg) |
| Langhaus | `/#giebel` und `/#trommeln` | [Giebel und Früchte](docs/giebel.jpg) · [Säulentrommeln](docs/trommeln.jpg) |
| Geburtsfassade | `/#musiker` | [Harfenist](docs/musiker.jpg) |
| Am Teich | `/#dorn` | [Agave](docs/dorn.jpg) |
| Fernblick | `/#costa` und `/#serra` | [Küste](docs/costa.jpg) · [Berge](docs/serra.jpg) |
| Fernstadt | `/#glories` und `/#dachmeer` | [Torre Glòries](docs/glories.jpg) · [Dächer im Abendlicht](docs/dachmeer.jpg) |
| Gewänder | `/#saum` und `/#mantel` | [Ärmel der Harfenfigur](docs/saum.jpg) · [Mantel des Petrus](docs/mantel.jpg) |
| Unter Platanen | `/#krone`, `/#blatt` und `/#aeste` | [Morgenlicht](docs/krone.jpg) · [Am Zweig](docs/blatt.jpg) · [Licht im Laub](docs/aeste.jpg) |
| Gesichter | `/#augen` und `/#schmerz` | [Harfenist](docs/augen.jpg) · [Kreuzträger](docs/schmerz.jpg) |
| Gegenlicht | `/#lichtblatt` | [Blattadern und Stiele](docs/lichtblatt.jpg) |
| Teleansichten | `/#fenstermeer` und `/#patios` | [Fassaden im Morgenlicht](docs/fenstermeer.jpg) · [Torre Glòries](docs/patios.jpg) |

## Start

Node ab 22.12, aktueller Desktopbrowser mit WebGL 2 und leistungsfähige Grafikkarte empfohlen.

```sh
npm ci
npm run dev
```

Ein Linksklick in die Szene fängt den Mauszeiger ein. Beweg die Maus zum Umsehen und nutze das Rad zum Zoomen. **WASD** oder die Pfeiltasten bewegen dich relativ zur Blickrichtung. **Umschalt** beschleunigt, die **Leertaste** lässt dich hüpfen. **Esc** gibt den Mauszeiger frei und zeigt die Bedienung. Auch die Menüs **C** (Stadtkarte), **M** (Orte), **G** (Rundgänge) und **B** (Fußwege) geben die Maus frei. Ein weiterer Klick ins Bild aktiviert die Ego-Ansicht erneut. Auf einem Touchscreen oder bei gesperrter Maussteuerung kannst du zum Umsehen ziehen. Mit der Tastatur geht es über **IJKL**.

**O** speichert ein Foto in hoher Auflösung ohne Bedienung.

**F** schaltet den freien Flug ein. Halte die **Leertaste** zum Steigen oder **Strg (Ctrl)** zum Sinken. Alternativ funktionieren E und Q. **R** setzt die Ansicht zurück. **H** blendet die Bedienung aus. Der Zeitregler verändert das Licht. Die Sonne ist künstlerisch eingestellt.

### Handy und Tablet

Der Kreis unten links bewegt dich, ein zweiter Finger dreht den Blick. Mit zwei Fingern auf dem Bild zoomst du. Im Flug erscheinen rechts Tasten zum Steigen und Sinken.

Beim Start misst ein kurzer Test die Grafikkarte und wählt eine von vier Stufen: Leicht, Mittel, Hoch oder Ultra. Ist ein Gerät zu langsam, geben zuerst Spiegelungen, ferne Formen und feine Schatten nach, dann läuft das Bild gleichmäßig mit 30 Bildern pro Sekunde. War eine Stufe längere Zeit zu viel, beginnt der nächste Besuch eine tiefer. Unter „?“ lässt sich die Stufe selbst festlegen und statt „Scharf“ auch „Flüssig“ wählen. `?qualitaet=leicht`, `mittel`, `hoch` oder `ultra` vor dem `#` der Adresse gilt nur für diesen Aufruf.

## Prüfen

```sh
npm test
npm run build
npm run smoke
npm run windows
npm run towers
npm run comparison
npm run organ
npm run preview
```

Der Browsertest benötigt Edge oder Chrome. Bei Bedarf BROWSER_PATH auf die ausführbare Datei setzen. HD=1 aktiviert Full HD und zusätzliche Aufnahmen ohne Bedienung. Die Bilder liegen danach als view*.jpg im Projektordner. WALKS=1 speichert zusätzlich alle Stationen mit ihren Hinweisen. COVERS=1 erneuert die drei Menüfotos direkt aus dem Browser in public/walks. Anschließend den Build wiederholen, damit die neuen Fotos in dist liegen. Für die Veröffentlichung den Inhalt von dist über HTTP ausliefern.

**npm run organ** setzt sich an die Orgel und prüft Tasten, Register, eigene Speicher, Wiedergabe und das Weitergehen bei laufendem Stück.

Mit **npm run bench** nach dem Build lässt sich ein fester Kameraschwenk in neun Ansichten messen. Das Verfahren und die Ergebnisse sind im [Entwicklungskonzept](docs/KONZEPT.md) dokumentiert.

## Ladedateien

Der Browser lädt die verkleinerten Dateien aus `public/pack`. Nach einer Änderung an den Originalen in `public/atelier` erzeugt `npm run pack` sie neu. Bei neuen Materialien zusätzlich `npm run pack textures` verwenden, dafür wird Edge oder Chrome benötigt. Die Dateigrößen für den Ladebalken stehen danach in `src/sizes.json`.

## Blender und Licht

Die Dateien in `public/atelier` sind fertig aufbereitet. Für den normalen Besuch genügen Node und ein Browser. [Produktionsablauf und Grenzen](docs/BILDQUALITAET.md) beschreiben, wie `npm run atelier` die Portale aus Blender exportiert, das indirekte Licht berechnet und beide Bildserien erneuert. `npm run reference` vergleicht die aktuelle Laufzeitszene mit Cycles. Die Vergleichsdateien liegen außerhalb des ausgelieferten Besuchs.

## Vorlagen und Materialien

Die [Basilika zum Innenraum](https://sagradafamilia.org/documents/20142/1205286/SF_Booklet_09_20240405_digital_AF.pdf/2265c03c-0024-32c0-23aa-46accbf1c483#page=2) und die [Übersicht des Bauwerks](https://sagradafamilia.org/documents/20142/1820634/booklet%2B1.pdf/04c820e3-ac10-01c8-0514-63b70d145283#page=5) dienten zur Orientierung. Lichtstimmung nach [Afterlight](https://afterlight-piscine-des-ormes.openai.chatgpt.site/).

Die Gesichter der zentralen Gruppe sind freie Bearbeitungen dreier Skulpturen aus der Usher Gallery und The Collection in Lincoln. [Lincoln 3D Scans von The Collection und Oliver Laric](https://www.lincoln3dscans.co.uk/info) erlaubt die Nutzung der dort veröffentlichten Modelle ohne urheberrechtliche Einschränkungen.

| Figur | Ausgangswerk | Bearbeitung |
| --- | --- | --- |
| Maria | [Queen Margaret](https://www.lincoln3dscans.co.uk/lincoln-3d-scans/2018/7/3/queen-margaret) | Kopf, Haarsaum und Hals unter dem neu modellierten Mantel |
| Josef | [Tennyson Bust Marble](https://www.lincoln3dscans.co.uk/lincoln-3d-scans/2018/7/3/tennyson-bust-marble) | Geneigter Kopf mit überarbeiteter Stirn und Kieferlinie |
| Kind | [Head of a Sleeping Child](https://www.lincoln3dscans.co.uk/lincoln-3d-scans/2018/7/3/head-of-a-sleeping-child) | Gedrehtes Profil und eingepasste Kissenkante |

Die Gruppe ist eine künstlerische Neuschöpfung. Die Vorlagen zeigen andere Werke als die Figuren an der Sagrada Família. Die Anwendung enthält keine Netzdateien aus der früheren Projektversion.

Für die [Pfeiler und Seitenportale](src/busts.ts) sind Queen Margaret, die Tennyson-Büste und [Woman’s Head von Artur Loewental](https://threedscans.com/lincoln/womans-head/) neu abgetastet. [portraits.py](blender/portraits.py) prüft die Quelldaten vor der Verarbeitung anhand der SHA-256-Werte. Die fertigen Radien liegen in `portraits.sgz`. Für einen erneuten Export dient der Befehl im Kopf der Python-Datei. Die Silhouette der [Torre Glòries](https://bid.barcelonaturisme.com/wv3/en/page/448/torre-glories.html) orientiert sich am Original. Straßenverlauf, Hafen und Berge sind frei modelliert.

16 Materialsätze und ein HDR-Himmel von [Poly Haven unter CC0](https://polyhaven.com/license) liegen in public/materials. [assets.ps1](assets.ps1) enthält die IDs und prüft die MD5-Werte anhand der API. Zum optionalen Nachladen fehlender Dateien PowerShell 7 verwenden.

[Analyse des Ausgangsprojekts](AUDIT.md) · [Sechs Kritikrunden](REVIEW.md)
