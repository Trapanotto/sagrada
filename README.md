# Sagrada Família – ein freier Rundgang

Ein virtueller Besuch für Smartphone und Desktop. Alle Geräte nutzen denselben Bauplan mit 15 Standpunkten, begehbaren Wegen, einer Glockenbrücke und der Krypta. Die [eigene WebGL2-Engine](src/engine/render.ts) zeichnet die Szene, einschließlich aller Licht-, Schatten- und Reflexionsdurchgänge. Three.js liefert CPU-Geometrie, Datenstrukturen, Texturimport und Kameramathematik. Das [Geburtsportal](blender/Portal.blend) und die [zentrale Figurengruppe](blender/Familia.blend) sind in Blender bearbeitbar. Die Auslegung der vollendeten Basilika ist eine künstlerische Annäherung.

![Vorplatz der Geburtsfassade](docs/vorplatz.jpg)

## Schneller 3D-Einstieg

[Aktuelle Messwerte und Aufbau der Grafik-Engine](docs/LEISTUNG.md) · [Frühere Messreihe](docs/V3.md)

[Vorplatz](docs/v3-platz.jpg) · [Kirchenschiff im kompakten Rundgang](docs/v3-mobil.jpg) · [Säulenwald auf Ultra](docs/v3-ultra.jpg)

Der [Rundgang](./index.html?schnell=1) beginnt auf dem Vorplatz. Auch Ortslinks von `#ort/1` bis `#ort/15` und `#krypta` starten mit der vereinfachten Geometrie. Wenn der Start länger als 1,2 Sekunden dauert, lädt die Seite ein verfügbares Ortsfoto. Die drehbare Miniatur erreichst du über **Menü**. Mit [Vollansicht](./index.html?schnell=0) oder einer Grafikstufe in der Adresse startest du direkt mit der aufwendigeren Beleuchtung.

Gehe mit WASD, den Pfeiltasten oder den vier Bildschirmtasten durch das mittlere Portal. Ziehe zum Umsehen oder nutze J/L und I/K. Die Ortsliste enthält die 15 Standpunkte und vier Abkürzungen. Der Sonnenregler verschiebt das Licht zwischen 7 und 19 Uhr.

### Wie das Bild feiner wird

1. Der Browser fordert die 54.514 Byte Geometrie des Vorplatzes schon [im Seitenkopf](src/preflight.ts) an. Die [Ladesteuerung](src/worldStream.ts) ergänzt Fassade, Umgebung und Verzierungen. Bei langsamer Verbindung entfallen optionale Verzierungen und Gärten. Das Kirchenschiff wird beim Annähern angefordert. Ortswechsel haben Vorrang vor weiteren Details. **Daten sparen** unterbindet optionale Downloads.
2. Der [Ladeplan](src/visitPlan.ts) begrenzt das Startbild je nach Gerät auf rund 0,32, 0,55, 0,92 oder 2,07 Millionen Pixel. Beim Gehen und Drehen reagieren Auflösung und Sichtweite kleiner Details auf die gemessene Bilddauer. Steht die Kamera still, kehrt die Schärfe zurück. Anschließend pausiert die Ausgabe bis zur nächsten Änderung.
3. Auf leistungsfähigen Geräten beginnt der Ausbau zur **Vollansicht** nach 100 ms, auf geeigneten Touchgeräten und Rechnern mit höchstens acht logischen Kernen nach 1,4 Sekunden. Bei wenig Speicher, wenigen Kernen, langsamer Verbindung oder Datensparen bleibt die manuelle Schaltfläche verfügbar. Das gilt auch bei anhaltend langsamen Bildern zum Start.
4. Die [detaillierte Beleuchtung](src/engine/render.ts) übernimmt Position, Blickwinkel und Uhrzeit auf demselben WebGL2-Canvas, sobald du innehältst. Der Übergang dauert 460 ms und entfällt bei reduzierter Bewegung. Geometriedetail und Reichweite der Kontaktschatten gleiten zwischen den Leistungsstufen. Die [Pufferregelung](src/engine/budget.ts) passt die aktive Fläche von Szene, Spiegelung, Lichtstrahlen und Überstrahlung mit jedem Bild an. Der Speicher bleibt beim Skalieren reserviert. So bleibt die Bildhistorie für die Kantenglättung erhalten.

### Änderungen am Bauwerk

Führe nach Änderungen an Geometrie, Hindernissen oder Standpunkten `npm run bake-walk` mit einem Chromium-Browser aus. [Der Export](scripts/bake-world.mjs) erstellt die Startnetze aus derselben Szene wie die Vollansicht und schreibt Hindernisse, Standpunkte und das Dateiverzeichnis nach `src`. Die komprimierten Netze in `public/pack` enthalten zentimetergenaue Koordinaten der ausgewählten Eckpunkte. [Die Wegberechnung](src/walking.ts) teilt Schritte, Treppen und Ebenen zwischen beiden Zeichenpässen.

Nach dem Build prüft `npm run visit-v3` zwei simulierte Smartphones mit vier Kernen und 2 GB RAM sowie zwei Kernen und 1 GB RAM. `npm run cold-walk` misst fünf Kaltstarts. `npm run quick-walk` testet Touch, Tastatur, Cache, Übergabe und die Grenze von 95 KB bis zum ersten an WebGL übergebenen Bild bei 4 Mbit/s und 100 ms Latenz. Die Messung umfasst keine nachfolgenden Detaildateien. Für den vollständigen Starttest verwende `npm run startup`.

## Drehbares Außenmodell

Im Menü und beim direkten Laden der Vollansicht vor der Geburtsfassade erscheint ein drehbares Außenmodell. Ziehe mit dem Finger oder der Maus, um das Modell zu drehen und zu neigen. Mit **−** und **+** änderst du die Größe. Mit Tastaturfokus auf dem Modell funktionieren die Pfeiltasten und **Pos1** setzt den Blick zurück.

Die erste Stufe lädt rund 55 KB, die feinere Stufe weitere 228 KB. Beim direkten Laden der Vollansicht auf Touchgeräten oder Geräten mit höchstens acht logischen Kernen oder 4 GB gemeldetem Arbeitsspeicher lädt die zweite Stufe erst bei der Bedienung des Modells. Im separaten Modellmodus lädt sie automatisch. Beide verwenden vorberechnete Oberflächenpunkte der Basilika im Bauzustand 2026 ohne Baukräne. Die Blickrichtung bleibt beim Verfeinern erhalten. **Daten sparen** überspringt die zweite Stufe. Bei fehlender Browserunterstützung bleibt das Ortsfoto sichtbar.

Für den [separaten Modellmodus](./index.html?modell=1) ergänze die Adresse vor dem Ortsnamen um `?modell=1`. Erst **Begehbare 3D-Ansicht laden** startet dann die große Szene. Mit `?schnell=0` lädt die große Szene automatisch und ersetzt das Außenmodell, sobald der Startbildschirm bereit ist. Die große Szene enthält die vollständige Architektur, Führungen und interaktiven Funktionen.

## 2D-Rundgang und Offline-App

**2D · Offline** öffnet die [Galerie](tour.html) auch auf Geräten ohne WebGL. Die sechs Rundgänge umfassen 30 Ansichten mit Bildbeschreibungen auf Deutsch, Englisch, Spanisch und Katalanisch. Wähle einen Rundgang und blättere mit den Pfeiltasten ← und → oder den Schaltflächen. **In 3D erkunden** öffnet dieselbe Station im begehbaren Modell. Bei einem Link auf ein Portaldetail zeigt die Galerie das Bild der zugehörigen Station. Der Wechsel zurück zu 3D stellt die Detailansicht wieder her. Wenn du mit den Pfeiltasten durch die Vorschaubilder blätterst, folgt der Tastaturfokus auch über Rundgangsgrenzen hinweg.

Unter **Offline** kannst du **Nur 2D** (rund 4,4 MB) oder **2D + 3D** (rund 46 MB) speichern. Bleib bis zur Bestätigung online. Bei einer neuen Version kann der Browser das gewählte Paket automatisch aktualisieren. Hast du vor dem Schließen der letzten Registerkarte das Paket gewechselt oder gelöscht, gilt deine letzte bestätigte Auswahl auch nach dem Update. Solange weitere Dateien eintreffen, darf der Download länger als fünf Minuten dauern. Nach fünf Minuten ohne eine weitere vollständige Datei bricht der Download ab. Das bisherige Paket bleibt bei einem fehlgeschlagenen Wechsel nutzbar. **Offline-Dateien löschen** entfernt das Paket. Auch der Browser kann bei Platzmangel gespeicherte Daten freigeben.

Je nach Gerät kannst du die Galerie als App installieren oder über das Browsermenü zum Startbildschirm hinzufügen. Die App startet in der Galerie. Wähle für die Nutzung ohne Netz zusätzlich ein Offline-Paket. Der Service Worker benötigt den Produktionsbuild und HTTPS oder eine lokale Vorschau auf localhost.

[Desktopansicht](docs/galerie-desktop.jpg) · [Mobilansicht](docs/galerie-mobil.jpg)

## Vom Platz in die Basilika

Mit den Pfeilen am Vorschaubild kannst du schon während des Ladens sechs **Startorte** durchblättern. Die 3D-Ansicht startet am ausgewählten Ort. Über **2D · Offline** kannst du direkt zur passenden Station in der Galerie wechseln. Für die übrigen Startorte zeigt die Vorschau ein vorhandenes Bild des Orts. Perspektive und Tageszeit in 3D können abweichen. Ohne Auswahl beginnt der Besuch vor der Geburtsfassade um 08:00 Uhr oder am Ziel des aufgerufenen Links. Nach dem Laden kannst du **Frei erkunden**, einen der sechs **geführten Rundgänge** starten oder **Auf der Karte auswählen**. Auf der Karte führt ein Klick auf einen Ortsnamen oder eine freie Stelle direkt dorthin. Über einen geteilten Rundgang öffnet die goldene Taste die verlinkte Station. Danach ist die Maus sofort gefangen und du siehst dich frei um. Nach **Esc** fängt ein **Klick ins Bild** sie wieder ein. Halte **W** oder **↑** gedrückt, um geradeaus durch das offene Mittelportal zu gehen. **Esc** gibt die Maus wieder frei. **Hineingehen** führt automatisch zur Vierung und wendet den Blick ins Langhaus. Mit **Esc**, einer Bewegungstaste oder einem Klick ins Bild übernimmst du die Steuerung. Über **Orte → Fassaden → Geburtsfassade** kommst du wieder zum Ausgangspunkt.

[Durch die Tür](docs/eingang.jpg) · [Querschiff](docs/querschiff.jpg) · [Ins Langhaus](docs/ankunft.jpg) · [Beurteilung und Vergleich](docs/BILDQUALITAET.md)

Mit **T** oder der Lautsprechertaste den Raumklang einschalten. [Stereo-Hörprobe anhören](docs/klangprobe.m4a). Schritte klingen auf dem Pflaster, dem Marmor und in der Krypta unterschiedlich. Auf nassem Pflaster hörst du zusätzlich Spritzer. Beim Betreten der Basilika treten Verkehr und Blätterrauschen zurück, die Schritte hallen im Gewölbe nach. Am Teich hörst du kleine Wellen, morgens Vogelrufe und nachts Grillen. In der vollendeten Ansicht antwortet eine tiefere Glocke. Der Browser erzeugt die Klänge lokal, auch im vollständigen Offline-Paket. Ein erneuter Druck auf T schaltet den Ton aus. Unter **? → Bewegung** schaltet **Ruhige Kamera** Kopfschwingung, Bewegungsunschärfe und die automatische Blickführung am Eingang ab. **Reduziert** hält zusätzlich die Umgebung an. Geführte Wege und Sprünge bewegen die Kamera weiterhin. **System** folgt den Geräteeinstellungen. Eine systemweite Bewegungsreduktion hat immer Vorrang. Der Browser merkt sich die Wahl, wenn lokaler Speicher verfügbar ist.

Auf Touchscreens bleibt **Orte** (vier Quadrate) direkt erreichbar, wenn die übrigen Tasten ausgeblendet werden. Ein Tipp öffnet die Ortsauswahl. Im Kinomodus holt ein Tipp ins Bild die Leiste zurück. Über **Weitere Werkzeuge → 2D · Offline** wechselst du in die Galerie. Bei einem geführten Rundgang öffnet sich dort die aktuelle Station.

Du kannst schon beim Laden, bei einem Grafikfehler und später unter **?** Deutsch, Englisch, Spanisch oder Katalanisch wählen. Für einen Link in einer bestimmten Sprache ergänze vor dem Ortsnamen `?lang=de`, `?lang=en`, `?lang=es` oder `?lang=ca`. So öffnet `?lang=ca#museum` das Museum auf Katalanisch. Wenn der Browser keine Einstellungen speichern kann, bleibt die Sprachwahl beim Neuladen über die Adresse erhalten.

Die Abschnitte `#platz`, `#portal`, `#schwelle`, `#querschiff` und `#vierung` starten den Besuch direkt aus den fünf Kamerapositionen des [Bildvergleichs](docs/vergleich/index.html).

## Von den Glockenbrücken bis unter die Apsis

Auf beiden Glockenbrücken schließt das Steinpodest an die letzte Stufe der Wendeltreppe an. [Westlicher Austritt](https://trapanotto.github.io/sagrada/#weststufen) · [Östlicher Austritt](https://trapanotto.github.io/sagrada/#stufen) · [Bild des Übergangs zum Aufzug](docs/treppenaustritt.jpg)

**B** öffnet die Fußziele. Wähle **Krypta**, um von deinem Standort zu einer der beiden Wendeltreppen an der Apsis zu gehen. **Umschalt** beschleunigt den Weg. Mit **Esc** oder den Bewegungstasten übernimmst du wieder selbst. An den drei Aufzügen startet **E** die Fahrt und pausiert sie auf Wunsch. Im Untergeschoss ist der Flugmodus gesperrt.

Mit **C** wechselst du zwischen der Basilika und den beiden Grundrissen. Ein Klick auf ein Ziel oder eine freie Stelle versetzt dich dorthin. [Untergeschosskarte öffnen](https://trapanotto.github.io/sagrada/#untergrund) · [Grundriss ansehen](docs/untergeschoss.jpg)

| Ebene | Ziele mit Direktlink |
| --- | --- |
| −10 m | [Krypta](https://trapanotto.github.io/sagrada/#krypta), [Gaudís Grab](https://trapanotto.github.io/sagrada/#gaudi), [Josefskapelle](https://trapanotto.github.io/sagrada/#josep), [Sakristei](https://trapanotto.github.io/sagrada/#sakristei), [Museum](https://trapanotto.github.io/sagrada/#museum), [Hängemodell](https://trapanotto.github.io/sagrada/#modell), [Modellwerkstatt](https://trapanotto.github.io/sagrada/#werkstatt), [Technikraum](https://trapanotto.github.io/sagrada/#technik), [Tiefgarage](https://trapanotto.github.io/sagrada/#garage) |
| −18 m | [Bahnsteig Sagrada Família](https://trapanotto.github.io/sagrada/#metro), [Verbindungstunnel](https://trapanotto.github.io/sagrada/#tunnel), [Bahnsteig Eixample](https://trapanotto.github.io/sagrada/#eixamplemetro), [Kanal](https://trapanotto.github.io/sagrada/#kanal) |

![Blick durch die Krypta zum Altar](docs/krypta.jpg)

Für die Gestaltung der Krypta dienten die [Publikation der Basilika zur Krypta und Apsis](https://sagradafamilia.org/documents/20142/1693659/SF_Booklet_05_20260227_digital_AF.pdf/c340aa2a-6e6f-9a66-cee1-a85808d77c80#page=3) und das [Heft zu Gaudís Arbeitsweise](https://sagradafamilia.org/documents/20142/1693659/SF_Booklet_03_20260227_digital_AF.pdf/69bd64ad-a6e1-aaeb-63e7-2b71dcec12b5#page=4) als Orientierung. Die Räume sind künstlerisch interpretiert. Aufzüge, Verbindungswege und die unterirdische Stadtstrecke sind frei angelegt. Sie zeigen einen Ausschnitt rund um die Basilika mit zwei statischen Bahnsteigen ohne Zugbetrieb. Die Karte eignet sich ausschließlich für den virtuellen Besuch.

## Bedienleiste

[Start am Desktop](docs/einstieg-desktop.jpg) · [Start am Smartphone](docs/einstieg-mobil.jpg) · [Navigation im Hochformat](docs/navigation-mobil.jpg) · [Rundgang im Querformat](docs/navigation-quer.jpg)

Über das goldene **…** öffnest du Karte, Raumklang, Foto, Vollbild (sofern verfügbar) und Kinomodus. Mit **Zu Fuß ab hier** planst du einen Weg vom aktuellen Standort aus. Im geführten Rundgang öffnet **Station wählen** direkt die Übersicht der fünf Stationen. **Esc** schließt das Menü. Auf dem Smartphone sitzen die Pfeile zum Ortswechsel neben dem aktuellen Ortsnamen. Das Raster öffnet die Ortsauswahl, die geschwungene Linie die Rundgänge. Das Symbol mit der gehenden Person wechselt zwischen Gehen und Fliegen.

Der **Kinomodus** blendet die Bedienung samt Minikarte aus. **H** schaltet ihn um, **Esc** zeigt die Bedienung wieder an. Auf dem Touchscreen kannst du im Kinomodus die Kamera drehen und zoomen. Zum Einblenden genügt ein kurzes Antippen der Szene.

## Karte

**C** oder das Kartensymbol öffnet die Karte. Sie zeigt schlicht gezeichnet die Basilika, die beiden Plätze und die vier Straßen ringsum. Ein Klick auf einen Namen oder eine freie Stelle bringt dich direkt dorthin. Dein Standort erscheint blau, das Blickfeld zeigt deine Richtung. Über der Karte wechselst du zu Krypta und Metro. Auf schmalen Bildschirmen erscheinen die Ziele von Basilika und [Krypta](docs/karte-krypta-mobil.jpg) als Nummern. Tippe auf eine Nummer oder den zugehörigen Namen unter dem Plan.

**Blick ausrichten** ist auf der Karte deiner aktuellen Ebene verfügbar, wenn du frei steuerst. Wähle einen Namen, um vom Standort aus zum Motiv zu schauen, oder tippe für einen waagerechten Blick auf einen Kartenpunkt. Die gestrichelte Linie zeigt die Richtung, auch durch Wände. Der blaue Blickwinkel auf beiden Karten passt sich dem Zoom und dem Bildschirmformat an. Beim nächsten Öffnen ist wieder der Ortswechsel aktiv.

Die Umgebung ist begehbar. Du kannst auch mit **F** abheben und auf einer freien Fläche wieder landen. Straßen und Häuser sind frei gestaltet. Mit **B** wählst du ein Ziel an der Basilika und wirst dorthin zurückgeführt.

## Zeitreise durch die Baugeschichte

Öffne im Rundgang **… → Zeitreise** oder drücke **Umschalt+H**. Mit den Jahreszahlen oder **←** und **→** wechselst du die Bauphase. **Pos1** zeigt den Grundriss, **Ende** den Entwurf für die Vollendung. Die Wiedergabe springt alle sechs Sekunden weiter. Ein Tabwechsel pausiert sie. **Ansicht drehen** wechselt zwischen acht Blickrichtungen. Mit **Esc** oder **×** kehrst du an den vorherigen Ort mit der ursprünglichen Beleuchtung zurück.

[Grundstein bis Barnabasturm](docs/zeitreise-1925.jpg) · [Modellstand 2026](docs/zeitreise-2026.jpg) · [Entwurf am Smartphone](docs/zeitreise-mobil.jpg)

Die Jahresauswahl folgt der [Bauchronik der Basilika](https://sagradafamilia.org/en/history-of-the-temple). Die Zeitreise vergleicht wichtige Bauteile aus der Luft bei gleichem Licht. Barcelona bleibt in der heutigen Modellfassung. Die frühen Ansichten sind schematisch. Die Linien von 1882 zeigen zur Orientierung den späteren Grundriss. Provisorische Sockel tragen die Türme bis zum Einblenden des Kirchenschiffs. Spätere Verzierungen, Gerüste und Zwischenstände einzelner Türme sind nur vereinfacht berücksichtigt.

| Jahr | Schwerpunkt |
| --- | --- |
| 1882 | Grundsteinlegung |
| 1925 | Erster fertiger Glockenturm an der Geburtsfassade |
| 1952 | Erste Beleuchtung der Geburtsfassade mit vier Türmen |
| 1976 | Vier Glockentürme der Passionsfassade |
| 2010 | Weihe der Basilika mit überdachtem Kirchenschiff |
| 2021 | Marienturm mit Stern |
| 2023 | Gemeinsame Einweihung der vier Evangelistentürme |
| 2026 | Kreuz auf dem Turm Jesu Christi |
| Entwurf | Künstlerische Darstellung der Glorienfassade mit vier weiteren Türmen, ohne festgelegtes Jahr |

## Dem Licht folgen

Über **Rundgänge** oder **G** lassen sich sechs Wege mit je fünf Stationen öffnen. „Licht im Stein“ führt durch das Innere, „Der Aufstieg“ bis zur Turmspitze und „Vier Seiten“ vom Teich über die Portale bis zum Blick von oben. „Unter der Basilika“ führt von der Krypta über Gaudís Grab und das Museum zum Hängemodell und in die Modellwerkstatt. „Gesichter im Stein“ zeigt fünf Nahansichten der Geburts- und Passionsfassade. „Unter dem Gewölbe“ führt vom Kapitell zum Obergaden, unter die Gewölbefächer, über die Vierung und an die Lampen des Baldachins. Das [Entwicklungskonzept](docs/KONZEPT.md) beschreibt die gestalterischen Entscheidungen und nächsten Schritte.

**Als Film ansehen** findest du unter **Rundgänge → Station wählen**. Jeder Film zeigt fünf Stationen für jeweils rund 15 Sekunden. Das Licht folgt den Uhrzeiten des Rundgangs. Kurze Untertitel beschreiben das Motiv auf Deutsch, Englisch, Spanisch oder Katalanisch. Die Kamera schwenkt und zoomt, an offenen Außenansichten fährt sie seitlich. Bei **Ruhige Kamera**, **Reduziert** oder reduzierter Bewegung im Betriebssystem bleiben die Ansichten fest und wechseln ohne Blende.

Mit **Leertaste** pausierst du und setzt den Film fort. **←** und **→** wechseln die Station. Beim Tabwechsel pausiert der Film. **Esc** oder **×** beendet ihn an der aktuellen Station. Nach der letzten Aufnahme kannst du dort selbst weitergehen. Der Film läuft direkt im 3D-Modell.

[Film am Desktop](docs/film-desktop.jpg) · [Film im Hochformat](docs/film-mobil.jpg)

**Automatischer Stationswechsel** startet mit dem Dreieck neben der Stationsleiste. Der Ring zählt 15 Sekunden pro Station. Eine laufende Ansage wird zu Ende gesprochen. Die Pause-Taste, manuelle Navigation oder ein Tabwechsel stoppen die Automatik. An der letzten Station bleibt die Kamera stehen. Ein erneuter Start dort beginnt die Führung von vorn.

**Rundgang vorlesen** (Kopfhörer oder **U**) liest den Namen und Hinweis der aktuellen und jeder weiteren Station vor. Erneutes Drücken, das Öffnen des Erkundungsmenüs, ein Tabwechsel oder das Verlassen der Führung beendet die Ansage. Die sechs Führungen verwenden die Sprachausgabe des Browsers, bevorzugt eine lokale Stimme in der gewählten Sprache. Je nach Gerät kann ein Onlinedienst zum Einsatz kommen oder eine Stimme fehlen. Eigene Ansichten und der Verlauf bleiben ausgenommen.

**Station wählen** öffnet unter jedem Rundgang fünf Bilder mit Uhrzeit und Beobachtungshinweis. Über **Lageplan und Höhen** siehst du Kamerastandorte und Blickrichtung. Die fünf nummerierten Balken zeigen die Kamerahöhen relativ zum Bodenniveau der Basilika. Wähle eine Nummer oder blättere mit **←** und **→** durch die Vorschau. Die Ortswechsel sind Kamerasprünge. Wähle ein Bild, um dort einzusteigen. **Esc** führt zur Rundgangsauswahl zurück. **Rundgang starten** beginnt weiterhin bei der ersten Station.

**Drucken / PDF** in der Stationsauswahl öffnet den Druckdialog. Im Hochformat passen alle fünf Stationen mit Vorschaubildern, Uhrzeiten und Hinweisen auf ein A4-Blatt. Bei PDF-Ausgabe mit Linkunterstützung öffnet jede Zeile die Station in der gewählten Sprache auf derselben Website. Die Druckansicht enthält keinen persönlichen Fortschritt.

**Weiter** springt zur nächsten noch offenen Station nach deinem letzten Besuch. Hast du am Ende der Route noch Stationen ausgelassen, geht es bei der ersten Lücke weiter. Ein Häkchen markiert besuchte Stationen und vollständig erkundete Rundgänge. Der Fortschritt zählt nur Besuche im jeweiligen Rundgang und bleibt beim Neuladen im selben Tab erhalten. Bei gesperrtem Sitzungsspeicher gilt er bis zum Neuladen.

Jede Station hat eine eigene Adresse. Kopiere sie, um den Rundgang an dieser Stelle zu teilen oder später fortzusetzen. `#rundgang/licht/3` öffnet zum Beispiel die Vierung mit dem Hinweis zur dritten Station und dem Licht um 12 Uhr. Die weiteren Rundgänge beginnen bei `#rundgang/aufstieg/1`, `#rundgang/stadt/1`, `#rundgang/krypta/1`, `#rundgang/skulptur/1` und `#rundgang/gewoelbe/1`. Beim Verlassen der unterirdischen Route bleibt der aktuelle Ort als Direktlink erhalten.

Mit **N** geht es weiter, mit **P** zurück. Über die fünf Striche lässt sich eine Station direkt wählen. Sobald du mit **Tab** die Stationsleiste erreichst, wechseln **←** und **→** die Station. **Pos1** und **Ende** springen zur ersten und letzten Station. Jede Station setzt eine eigene Uhrzeit. Über die Uhr kannst du Morgen, Mittag und Abend vergleichen oder die Zeit in Viertelstunden einstellen. Das Kreuz neben „Rundgänge“ beendet die Führung an Ort und Stelle. Die Karte erreichst du über **C**. Die Wahl eines Orts auf der Karte führt in die freie Erkundung.

### Sonnenbahn am Zeitregler

Über der Zeitleiste zeigt die goldene Kurve die Sonnenhöhe im Modell von 7 bis 23 Uhr. Tippe auf die Kurve oder ziehe den Lichtpunkt, um die Zeit in Viertelstunden zu wählen. Im Winter, Frühling und Sommer zeigt die Uhr auch den modellierten Sonnenuntergang. Die Einstellung **Rundgang** nutzt einen frei gestalteten Lichtverlauf. Die Anzeige berücksichtigt keine Abschattung durch Gebäude.

**Uhr → Fassadenlicht** zeigt den direkten Sonneneinfall auf Geburts-, Glorien- und Passionsfassade sowie Apsis. Die Streifen reichen von 07:00 bis 23:00 Uhr. Helleres Gold bedeutet mehr direktes Licht, der weiße Strich markiert die aktuelle Zeit. Wähle eine Zeile, um zur stärksten Viertelstunde der jeweiligen Seite zu springen. Der Standort bleibt gleich. Grundlage sind die Ausrichtung senkrechter Flächen und die Sonnenstärke im Modell. Schatten, Reflexionen und die Krümmung der Apsis bleiben unberücksichtigt.

### Nacht, Regen und Zeitraffer

![Der Platz bei Nacht](docs/nacht.jpg)

Mit **Enter** auf der Uhr gelangst du direkt zum Zeitregler. Die Pfeiltasten verstellen die Zeit um 15 Minuten. **Esc** schließt die Lichtsteuerung und bringt den Fokus zurück zur Uhr. Der Zeitregler reicht von 7 bis 23 Uhr. Nach Sonnenuntergang leuchten Laternen, Fassadenscheinwerfer, Schaufenster und einzelne Wohnungen, der Mond steht über den Dächern. **Zeitraffer** oder die Taste **Z** lässt den Tag in rund 90 Sekunden vorüberziehen. Ein erneuter Druck oder die Wahl einer Uhrzeit hält ihn an.

Mit **Uhr → Vergleichen** siehst du denselben Blick unter zwei Bedingungen. Links bleibt die aktuelle Ansicht (A) stehen. Rechts wählst du mit dem unteren Regler eine zweite Zeit (B) in Viertelstunden von 7 bis 23 Uhr. Ziehe die Trennlinie mit Maus oder Finger oder verschiebe sie mit den Pfeiltasten. **Pos1** und **Ende** zeigen jeweils eine Ansicht bildfüllend. **Übernehmen** wechselt zu B, **Esc** kehrt zu A zurück. Der Vergleich hält einen laufenden Zeitraffer an.

Das Kreissymbol unter der Kamera aktiviert den **Kreisvergleich**. Im Kreis siehst du A, außen B. Ziehe den Kreis mit Finger oder Maus oder verschiebe ihn mit den Pfeiltasten. **Pos1** zentriert ihn. Mit Mausrad, **+**, **−** oder der Prozenttaste änderst du den Radius von 10 bis 40 Prozent der kürzeren Bildschirmseite. Erneutes Drücken des Kreissymbols stellt die Trennlinie wieder her. Der JPEG-Export übernimmt den Kreis ohne Rand und Beschriftung.

Mit dem Kamerasymbol links oben speicherst du die aktuelle Aufteilung als JPEG ohne Bedienelemente und Trennstrich. Schiebe die Trennlinie ganz nach links oder rechts, um nur B oder A zu speichern. Die Bildgröße entspricht der Vergleichsansicht mit höchstens 2.073.600 Pixeln. Im Dateinamen stehen die Uhrzeiten A und B und der prozentuale Anteil von A. Beim Kreisvergleich stehen dort stattdessen die prozentualen Koordinaten des Mittelpunkts und der Radius.

Für B kannst du auch die Sonnenbahn, den Bauzustand der Glorienfassade und **Nach dem Regen** ändern. Mit **Gleiche Uhrzeit** (auf kleinen Bildschirmen **A=B**) setzt du den Zeitregler auf die Uhrzeit von A. So lässt sich zum Beispiel an der [Glorienfassade](https://trapanotto.github.io/sagrada/#ort/7) die Baustelle von 2026 mit der modellierten Vollendung bei gleichem Licht vergleichen. Lass die Jahreszeit dafür unverändert. Mit dem Tropfen schaltest du die nassen Oberflächen ein oder aus.

**Nach dem Regen** legt Pfützen auf Platz und Straßen. Sie spiegeln Fassaden, Bäume und Lichter, auf nassem Stein klingen die Schritte anders. Unter den Vorhallen bleibt der Boden trocken. In der leichten Stufe zeigen die Pfützen nur ein vereinfachtes Spiegelbild von Himmel und Umgebung.

[Kreuzung nach dem Regen](docs/regen.jpg)

## Zu Fuß durch die Basilika

Aktiviere im Menü **B** die Option **Weg vor dem Start anzeigen** und wähle ein Ziel. Die Karte zeigt die Route vom blauen Startpunkt zum goldenen Zielring. Weiße Rauten markieren den Ebenenwechsel. Bei mehreren Ebenen kannst du die Pläne wechseln. Die Streckenlänge schließt Höhenunterschiede ein, die Zeit gilt für normales Tempo einschließlich Aufzug. **Ziele** führt zurück zur Auswahl, **Losgehen** startet den angezeigten Weg.

**Zu Fuß** oder **B** öffnet die [Wegwahl](docs/weg.jpg) mit 27 Zielen. Wähle einen Turm, den Chor, die Empore, einen Vorplatz oder eines der beiden Teichufer. Die Führung beginnt am aktuellen Standort. Die Minikarte zeichnet den Weg auf der aktuellen Ebene ein. Öffne unterwegs mit **C** die große Karte, um die Führung anzuhalten. Grau gestrichelt ist die zurückgelegte Strecke, goldfarben der restliche Weg. Punkte markieren die beteiligten Ebenen. **Orte einblenden** aktiviert wieder die Ortswahl auf der Karte. Schließe die Karte, um den Weg fortzusetzen. Oben siehst du Fortschritt, Reststrecke und geschätzte Restzeit in Minuten und Sekunden. **Umschalt** verdreifacht das Tempo und passt die Restzeit an. **Esc** oder eine Bewegungstaste gibt dir auf einem Fußweg die Kontrolle zurück. Im Flugmodus zuerst mit **F** auf einer freien Fläche landen. **Orte** und **Rundgänge** behalten den direkten Kamerasprung.

* Zum selbstständigen Erkunden im Querschiff neben dem Ost- oder Westportal an den [Aufzug](docs/lift.jpg) treten und **E** drücken. Alternativ direkt vor den Türen bei `/#turm` oder `/#westturm` starten.
* Die [Kabine](docs/kabine.jpg) fährt im Modell 60 m nach oben. Die Fahrt dauert einschließlich Ein- und Ausstieg 23 Sekunden. **Esc** pausiert sie, **E** setzt sie fort.
* Über den [östlichen](docs/steg.jpg) oder [westlichen Steg](docs/weststeg.jpg) zur [Treppe](docs/abstieg.jpg) gehen. **E** führt von der Brücke über 372 Stufen bis in die Kirche. Der kürzere Aufstieg auf die Chorempore verläuft über eine eigene Wendeltreppe.

Die [Basilika beschreibt den Besuch der Türme](https://sagradafamilia.org/en/faqs) mit dem Aufzug nach oben und dem Abstieg zu Fuß. Besucher können zwischen [Geburts- und Passionsfassade](https://sagradafamilia.org/en/sagrada-familia-and-tower) wählen. Schachtpositionen, Höhen, Stufenzahl und Stege sind für dieses Modell entworfen. Die Turmspitzen und der zentrale Christusturm bleiben Außenansichten. Die Darstellung ist kein realer Orientierungsplan.

## Die Orgel spielen

![Spieltisch der Orgel](docs/orgel.jpg)

Beim Betreten der Basilika erklingt die Toccata. **E** oder ein Klick auf den Hinweis stoppt sie, danach bleibt sie still. Im Altarraum steht links vom Hochaltar der Spieltisch. Tritt heran und drücke **E**, oder starte direkt mit [`/#orgel`](https://trapanotto.github.io/sagrada/#orgel). Du sitzt dann vor zwei Manualen und Pedal mit 26 Registern und drei Koppeln. Die Pfeifen stehen wie im Original in zwei spitz zulaufenden Gruppen beidseits der Sitze hinter dem Altar, ihre Maße sind nach Fotos geschätzt. Der Platz des Spieltischs ist frei gewählt.

* **Tasten:** auf die Tasten am Spieltisch klicken und mit gedrückter Maus gleiten, die Tastenleiste am unteren Rand benutzen oder mit **A W S E D F T G Z H U J K O L** spielen. Die Pfeiltasten wechseln die Oktave, **1**, **2** und **3** wählen Hauptwerk, Schwellwerk und Pedal.
* **Register:** die beschrifteten Züge am Spieltisch anklicken oder mit **R** die Registertafel öffnen. Dort liegen auch der Schweller, der Tremulant und vier eigene Speicherplätze. Sechs fertige Mischungen reichen von den Grundstimmen bis zum vollen Werk.
* **Stücke:** **P** spielt Bachs Toccata und Fuge BWV 565, den ersten Satz aus Francks Prélude FWV 30 oder Buxtehudes Choralvorspiel. Abschnitt und Zeitleiste springen im Stück. Die Tasten und Registerzüge bewegen sich mit.
* **Aufstehen:** **Esc**. Ein laufendes Stück spielt weiter. Beim Weggehen wird es leiser und dumpfer. **E** am Spieltisch bringt dich zurück.

Klang und Partituren stammen aus dem Schwesterprojekt [grandorgan](https://github.com/Trapanotto/grandorgan). Die Pfeifen werden beim Spielen berechnet, es gibt keine Aufnahmen. Die Noten folgen den gemeinfreien Mutopia-Ausgaben von [BWV 565](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1780), [Franck](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=936) und [Buxtehude](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1745). Disposition und Spieltisch sind frei gestaltet und geben nicht die Orgel der Basilika wieder.

## Drei Motive der Geburtsfassade

Unter **Orte → Fassaden** die Geburtsfassade wählen oder den Rundgang „Vier Seiten“ öffnen. In der freien Erkundung zunächst **Skulpturen** öffnen. Am oberen Bildrand ein Motiv wählen. **Gruppe** zeigt den gesamten Bogen, **Detail** rückt an die Gesichter und Hände heran. Die Kamera fliegt dabei auf 10 m oder 2 m Abstand zum jeweiligen Blickziel. Der Wechsel zwischen Motiven behält den Abstand und das eingestellte Licht bei. **Platz** führt zurück auf den Boden.

Für den Direkteinstieg im Morgenlicht den passenden Pfad auf dem lokalen Server öffnen. Mit `/detail` am Ende öffnet sich die Nahansicht, etwa `#hoffnungsportal/detail`. Auch im Rundgang bleibt das gewählte Motiv im Link erhalten, etwa `#rundgang/stadt/2/hoffnungsportal/detail`.

| Motiv | Pfad | Aufnahmen |
| --- | --- | --- |
| Flucht nach Ägypten | `/#hoffnungsportal` | [Gruppe](docs/flucht.jpg) · [Detail](docs/fluchtdetail.jpg) |
| Geburt Jesu | `/#geburtsportal` | [Gruppe](docs/geburtsgruppe.jpg) · [Detail](docs/geburtsdetail.jpg) |
| Maria und Elisabeth | `/#glaubensportal` | [Gruppe](docs/begegnung.jpg) · [Detail](docs/begegnungsdetail.jpg) |

## Neue Orte entdecken

Mit **M** öffnest du **Orte**. Unter **In der Nähe** stehen bis zu acht Kamerastandorte derselben Kartenebene, sortiert nach räumlicher Luftlinie. Die Pfeile zeigen den Höhenunterschied. Über den Namen springst du zur Ansicht. Das Fadenkreuz dreht die Kamera zum Motiv, auch wenn eine Wand dazwischenliegt. **Nur unentdeckte Orte** filtert bereits besuchte Ansichten aus. **Neues entdecken** wählt dabei aus der angezeigten Liste. Während einer geführten Fußstrecke oder Aufzugfahrt ist die Liste ausgeblendet.

Das Fernglassymbol neben der Karte oder **Y** zeigt sofort die Motive im Blickfeld. **Umschalt+Y** öffnet das Fernglas direkt beim mittigsten markierten Motiv. **Esc** führt über die Markierungen zurück zur Erkundung. Dieser Schnellzugriff zeigt auch bereits besuchte Motive. Für eine gefilterte Auswahl nutze das Ortsmenü.

**Orte → In der Nähe → Motive im Bild** markiert bis zu acht Motive in Blickrichtung auf der aktuellen Ebene. Wähle eine Nummer oder nutze die Pfeiltasten. Unten stehen der Name und die räumliche Entfernung zum Motiv. **Ansicht öffnen** springt zur zugehörigen Kamera. **Esc** führt zur Liste zurück. Der Filter **Nur unentdeckte Orte** gilt auch hier. Die Markierungen zeigen Richtungen bis 130 Meter und lassen eng benachbarte Ziele aus. Das Modell trennt Innen- und Außenbereiche näherungsweise. Bauteile und Pflanzen können Motive verdecken.

Das **Fernglas** neben dem gewählten Motiv zentriert die Kamera und zeigt das Detail mit **2×**, **4×** oder **8×** Vergrößerung. Standort und Tageszeit bleiben gleich. **Esc** oder der Pfeil oben links stellt den ursprünglichen Blick wieder her. Beim Wechsel zur Karte wird das Fernglas ebenfalls geschlossen.

Im Fernglas wechselst du mit einem seitlichen Wisch oder durch Ziehen mit der Maus das Motiv. Spreize zwei Finger zum Vergrößern und ziehe sie zum Verkleinern zusammen. Mit **+** und **−** erreichst du dieselben Zoomstufen.

Die Pfeile links und rechts vom Motivnamen oder **←** und **→** blättern bei unveränderter Vergrößerung durch die Motive des ursprünglichen Bildausschnitts. Dazu gehören auch dicht beieinanderliegende Details ohne eigenen Punkt. **Pos1** und **Ende** springen zum ersten und letzten Motiv. Beim Zurückkehren erhält das zuletzt betrachtete Motiv bevorzugt eine Markierung, sofern es noch im Bild liegt.

Das Lesezeichen neben den Pfeilen speichert den aktuellen Fernglasblick unter **Orte → Meine Ansichten**. Der vorgeschlagene Name enthält Motiv und Vergrößerung. Du kannst ihn umbenennen und die Ansicht in eigene Rundgänge aufnehmen. Beim Öffnen kehrst du mit diesem Bildausschnitt in die Erkundung zurück. Beim erneuten Vergrößern sind nur Stufen verfügbar, die mindestens einen Grad vertikalen Bildwinkel lassen.

Mit dem Kameraknopf oder **O** speicherst du den Fernglasblick als JPEG. Der Dateiname enthält Motiv, Vergrößerung und Uhrzeit. **X** wechselt das Format, **Umschalt+O** blendet das Drittelraster ein oder aus. Diese beiden Einstellungen gelten auch nach dem Schließen für normale Fotos. Raster, Randabdunklung und Bedienelemente erscheinen nur in der Vorschau.

**Orte → Zuletzt besucht** zeigt bis zu zwölf verschiedene Ziele aus dem Ortsverzeichnis in diesem Tab. Erneut besuchte Orte rücken nach vorn. Das Bild öffnet die reguläre Ansicht des Ziels in der freien Erkundung. Für einen eigenen Kamerawinkel nutze **Blick merken**. **Liste leeren** lässt Entdeckungsstand und gespeicherte Ansichten unverändert. Bis zum nächsten Ortsbesuch ist **Rückgängig** möglich. Bei gesperrtem Sitzungsspeicher bleibt die Liste bis zum Neuladen verfügbar.

Ab zwei Zielen startet **Als Rundgang starten** eine Momentaufnahme der Liste vom ältesten bis zum neuesten Besuch. Mit **N** und **P** oder den Punkten springst du durch die Stationen, ohne den Verlauf umzusortieren. An der Orgel bleibt die Kamera im Rundgang, ohne den Spielmodus zu öffnen.

Die Bildvorschauen zeigen feste Kamerapositionen und Lichtstimmungen aus dem Modell. Sie laden erst beim Öffnen der jeweiligen Liste. Die Anzeige zählt 67 Ansichten in sechs Bereichen, vom Säulenwald bis zum Verbindungstunnel. Ein Häkchen kennzeichnet besuchte Ziele. **Neues entdecken** öffnet eine zufällige, noch unbekannte Ansicht. Wähle zuerst einen Bereich oder suche etwa nach „Harfenist“, um nur unter diesen Treffern zu stöbern. Der Zähler passt sich der Auswahl an und schließt Detailansichten ein.

Der Fortschritt bleibt beim Neuladen im selben Tab erhalten. Wenn der Browser den Sitzungsspeicher sperrt, zählt die aktuelle Seite bis zum Neuladen weiter.

## Eigene Ansichten speichern

Öffne **Orte** mit **M** und wähle **Blick merken**. Unter **Meine Ansichten** kannst du bis zu zwölf Blickwinkel sammeln. Ein Klick auf einen Eintrag stellt Kameraposition, Blickrichtung, Zoom, Flugmodus, Uhrzeit, Jahreszeit, Regen, Bauzustand, Fotoformat und Drittelraster wieder her. Auch die Station eines laufenden Rundgangs bleibt erhalten. So kannst du zum Beispiel dasselbe Fenster im Winter und Sommer vergleichen.

Unter **C → Meine Ansichten** kannst du die gespeicherten Perspektiven durchblättern. Die Karte wechselt zur passenden Ebene. Der goldene Fächer zeigt die gespeicherte Blickrichtung und das Sichtfeld bei der aktuellen Bildschirmbreite. Blau markiert deinen Standort, sofern er auf der Karte liegt. Bei Ansichten außerhalb des Plans erscheint ein Hinweis. Erst **Ansicht öffnen** versetzt dich an den gespeicherten Ort.

Über den Stift gibst du einer Ansicht einen Namen. **Enter** bestätigt ihn, **Esc** verwirft die Eingabe. Mit **×** entfernst du einen Eintrag. Die letzte Entfernung lässt sich direkt rückgängig machen. Die Ansichten bleiben im Browser auf diesem Gerät. Ist der Speicher gesperrt, weist die App darauf hin und behält sie bis zum Neuladen. Die Adresse verweist weiter auf den Ausgangsort der Ansicht.

## Eigener Rundgang

Sobald du mindestens zwei Ansichten gespeichert hast, erscheint unter **Orte** die Schaltfläche **Route planen**. Tippe die Ansichten in der gewünschten Reihenfolge an. Die Zahlen zeigen die Reihenfolge, ein erneuter Klick nimmt die Station heraus. Wähle dann **Rundgang starten**.

Mit **P** und **N** oder den Pfeilen neben **Orte** wechselst du die Station. Die Striche über dem Hinweis springen direkt zu einer Ansicht. **R** stellt den gespeicherten Blick wieder her. Mit **×** erkundest du den letzten Standort frei weiter. Die Adresse zeigt jeweils auf den Ausgangsort der einzelnen Ansicht.

**Route bearbeiten** — Öffne unter **Orte → Meine Routen** den Stift neben einer Route. Ändere den Namen, verschiebe Stationen mit ↑ und ↓ oder kehre die Reihenfolge um. Mit **Ansicht hinzufügen** hängst du eine gespeicherte Ansicht an. Mit **×** entfernst du eine Station. Eine Route hat zwei bis zwölf Stationen. **Route speichern** aktualisiert das Original, **Als Kopie speichern** legt eine zweite Variante an. **Esc** verwirft den Entwurf.

**Routen zwischen Geräten übertragen** — Klicke unter **Orte → Meine Routen** auf den Download-Pfeil neben einer Route. Die JSON-Datei enthält den Routennamen und alle Stationen mit ihren Bezeichnungen, Kamerawerten, Licht- und Fotoeinstellungen. Unter **Orte → Route importieren** kannst du die Datei auch in einem leeren Browser öffnen. Die Route wird lokal hinzugefügt. Bestehende Routen bleiben erhalten, identische Importe öffnen den vorhandenen Eintrag. Der Import startet keine Wiedergabe.

Mit **Route speichern** kannst du bis zu zwölf Rundgänge im Browser behalten. Vergib einen Namen oder lass das Feld leer, damit Start und Ziel als Titel erscheinen. Unter **Orte → Meine Routen** startest du die Route erneut. Jede Route enthält eigene Kopien ihrer Stationen, auch wenn du später die ursprünglichen Ansichten löschst. Mit **×** entfernst du eine Route, mit **Rückgängig** holst du sie direkt zurück. Bei gesperrtem Browserspeicher bleiben die Routen bis zum Neuladen verfügbar.

## Orte finden

**M** öffnet die [Ortsauswahl](docs/orte.jpg). Neben Innenraum, Fassaden, Türmen und Garten gibt es zwei Ebenen mit 13 unterirdischen Zielen. **Krypta & Museum** liegt auf −10 m, **Metro & Kanal** auf −18 m. Beide Metrostationen sind auch auf der [Karte](docs/karte-metro-mobil.jpg) markiert. Ein Klick auf den Namen bringt dich direkt zum Standort. An passenden Zielen kannst du im Gehmodus auch **Zu Fuß** wählen. Über **Ortsplan** siehst du deinen Standort und deine Blickrichtung.

Bei der freien Erkundung aktualisiert sich die Adresse, wenn du einen Standpunkt aus der Ortsauswahl öffnest oder mit **P** und **N** wechselst. So kannst du den gewählten Standpunkt als Lesezeichen speichern. Blickrichtung und Uhrzeit werden dabei nicht gespeichert.

Das Suchfeld durchsucht alle Bereiche und Details in allen vier Sprachen gleichzeitig. So findet „Sacristy“ auch bei deutscher Oberfläche die Sakristei. „Gaudi Grab“ findet „Gaudís Grab“. Mit „-18“ siehst du alle vier Ziele auf der unteren Ebene. Im Suchfeld öffnet **Enter** den ersten Treffer. Mit **↓** und **↑** wählst du einen anderen Treffer aus und öffnest ihn mit **Enter**. **Tab** führt auch zu den Fußwegen. **Esc** löscht zuerst die Eingabe und schließt bei leerer Suche das Menü.

## Grafik und Licht

In der Vollansicht setzt „Scharf“ beim Gehen normalerweise eine Untergrenze von 85 % der für das Gerät vorgesehenen Kantenlänge. „Flüssig“ erlaubt bei Bedarf 56 % auf Leicht und Mittel sowie 64 % auf Hoch und Ultra. Bei zwei aufeinanderfolgenden Messfenstern über 38 ms darf auch „Scharf“ diese niedrigeren Grenzen nutzen. Im Stand steigt die Auflösung wieder. Auf Ultra nutzt die Engine im Stand und bei genügend Leistungsreserve auch in Bewegung bis zu 125 % je Achse für feinere Kanten. Die interne Szene bleibt auf rund 8,3 Millionen Pixel und die Texturgröße des Geräts begrenzt. Fotoexporte verwenden weiterhin das gewählte Format.

Am [Geburtsportal](docs/phase3-portal.jpg) zeigen die [Figuren](docs/phase3-harfe.jpg) feinere Lidkanten, Handstellungen und Gewandfalten. Auf dem Platz geben zwei bis vier stehende Besucher einen Größenvergleich. Im [Säulenwald](docs/phase3-nave.jpg) verändert die Politur entlang der Laufwege die Spiegelung der Glasfenster.

| Grafikstufe | Zusätzliche Details gegenüber der vorherigen Stufe |
| --- | --- |
| Leicht | Zwei Besucher, überarbeitete Baumkronen, Glaslicht und Dunst über der Stadt |
| Mittel | Dritter Besucher, Seitenwind, mineralische Adern und Schatten in Steinvertiefungen |
| Hoch | Vierter Besucher, Verwitterung, Kristallkorn und blickwinkelabhängige Unschärfe im Boden |
| Ultra | Feinere Figuren, Supersampling und bis zur vollen Ausgabeauflösung berechnete Spiegelungen und Lichtstrahlen. Fotos kombinieren 128 Einzelbilder mit Spiegelungen und Lichtstrahlen in voller Auflösung |

Die Schatten für Basilika, Buntglas und Eingangsbereich behalten ihre Auflösung. Die Karten für Stadt, Horizont, Dächer und die Nahansicht von Skulpturen oder Straßen werden in den beiden kleineren Stufen verkleinert. Dadurch können feinste Schatten dort weicher ausfallen. Auf „Leicht“ wird außerdem die Umgebung für Reflexionen mit 256 × 128 Pixeln berechnet. Die Bildschirmauflösung bleibt gleich.

| Stufe | Kantenlänge der vier Nebenkarten | Speicher der sieben Schattenkarten vorher | Speicher jetzt |
| --- | --- | --- | --- |
| Leicht | 1024 px | 84 MiB | 48 MiB |
| Mittel | 1536 px | 162,2 MiB | 108 MiB |
| Hoch und Ultra | unverändert | 225,2 MiB | 225,2 MiB |

Die Rechnung verwendet 24 Bit pro Tiefenwert bei voller Unterstützung der jeweiligen Texturgröße. Die tatsächliche Belegung hängt vom Treiber ab und kann durch Ausrichtung oder Kompression abweichen.

Nach dem Build prüft `npm run graphics` sechs Standorte in allen vier Grafikstufen und legt JPEGs im temporären Verzeichnis ab. Mit `TIERS=hoch npm run graphics` lässt sich ein einzelnes Profil prüfen. Die ausgegebene Zeit misst den Abstand der Browser-Callbacks und kann durch die Bildwiederholrate begrenzt sein.

## Aus der Nähe

Unter **Orte → Bereich → Detailansichten** stehen 40 zusätzliche Kamerapositionen zur Wahl. Mit der Maus und den Bewegungstasten lässt sich jede Position frei verlassen. Der [aktuelle Vergleich](docs/vergleich/index.html?nah#profil) zeigt sieben Bildpaare zu Gesichtern, Fassaden und Blättern. Die [vorige Serie](docs/vergleich/index.html?kunst#meer) zeigt den Stand nach dem Ausbau von Stadt, Gewändern und Baumkronen. Der [vorige Vergleich](docs/vergleich/index.html?studien#kreuz) zeigt die Überarbeitung der Figuren, des Stadtraums und der Pflanzen. Zwei weitere Vergleiche zeigen Änderungen an [Fassaden und Garten](docs/vergleich/index.html?ausbau#west) sowie an [Figuren und Stadt](docs/vergleich/index.html?details#geburt).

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
| Langhaus | `/#giebel` und `/#trommeln` | [Giebel und Früchte](docs/giebel.jpg) · [Säulentrommeln](docs/trommeln.jpg) |
| Geburtsfassade | `/#musiker` | [Harfenist](docs/musiker.jpg) |
| Am Teich | `/#dorn` | [Agave](docs/dorn.jpg) |
| Fernblick | `/#costa` und `/#serra` | [Küste](docs/costa.jpg) · [Berge](docs/serra.jpg) |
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

Ein Linksklick in die Szene fängt den Mauszeiger ein. Beweg die Maus zum Umsehen und zoome mit dem Mausrad oder den Tasten **+** und **−**. **WASD** oder die Pfeiltasten bewegen dich relativ zur Blickrichtung. **Umschalt** beschleunigt, die **Leertaste** lässt dich springen, hoch genug für das Geländer der Chorempore. **Esc** gibt den Mauszeiger frei und zeigt die Bedienung. Auch die Menüs **C** (Stadtkarte), **M** (Orte), **G** (Rundgänge) und **B** (Fußwege) geben die Maus frei. Ein weiterer Klick ins Bild aktiviert die Ego-Ansicht erneut. Auf einem Touchscreen oder bei gesperrter Maussteuerung kannst du zum Umsehen ziehen. Mit der Tastatur geht es über **IJKL**.

Oben rechts zeigt eine kleine runde Karte deinen Standort und deine Blickrichtung. Außerhalb des Kartenbereichs zeigt ein goldener Pfeil die Richtung zur Basilika relativ zu deinem Blick. Zeigt er nach oben zur blauen Markierung, schaust du in ihre Richtung. Die Entfernung ist die horizontale Luftlinie zum zentralen Turm. Mit **C → Zur Basilika blicken** richtest du den Blick direkt auf ihn, auch wenn Häuser die Sicht verdecken. **V** blendet Karte und Richtungshilfe aus und wieder ein.

Über **? → Fotoformat** oder mit **X** wählst du zwischen Bildschirmformat, 16:9, 3:2, 1:1, 4:5, 9:16 und dem Panorama 21:9. Der helle Rahmen zeigt den späteren Ausschnitt. **Umschalt+O** blendet ein Drittelraster ein. Rahmen und Raster passen sich beim Drehen des Geräts an.

**O** speichert ein Foto in hoher Auflösung ohne Bedienelemente. Während der Aufnahme bleibt die Ansicht fixiert. Mit **Esc** oder „Abbrechen“ kehrst du ohne Download zurück.

**F** schaltet den freien Flug ein. Beim Ausschalten fällst du an Ort und Stelle auf den nächsten Boden. Halte die **Leertaste** zum Steigen oder **Strg (Ctrl)** zum Sinken. Alternativ funktionieren E und Q. **R** setzt die Ansicht zurück. **H** blendet die Bedienung aus. Der Zeitregler verändert das Licht. Die Sonne ist künstlerisch eingestellt.

### Handy und Tablet

Der Kreis unten links bewegt dich, ein zweiter Finger dreht den Blick. Mit zwei Fingern auf dem Bild zoomst du. Im Flug erscheinen rechts Tasten zum Steigen und Sinken.

Beim direkten Start der Vollansicht wählt ein kurzer Grafiktest Leicht, Mittel, Hoch oder Ultra. Meldet der Browser weniger als 4 GB Arbeitsspeicher, startet die Automatik direkt mit Leicht. Das gilt auch bei höchstens 4 GB und bis zu vier logischen Prozessoren auf Touchgeräten oder bei einfacher Grafik. Für dieselbe Grafikkarte verwendet der Browser die Messung eine Stunde lang erneut, sofern er sie lokal speichern kann. Bei hoher Last sinken die interne Auflösung, die Reichweite feiner Schatten und der Detailgrad entfernter Objekte. „Scharf“ kann dann auf einen gleichmäßigen Takt von 30 Bildern pro Sekunde wechseln. War eine Stufe längere Zeit zu viel, beginnt der nächste Besuch eine tiefer. Unter „?“ lässt sich die Stufe selbst festlegen und statt „Scharf“ auch „Flüssig“ wählen. `?qualitaet=leicht`, `mittel`, `hoch` oder `ultra` vor dem `#` der Adresse gilt nur für diesen Aufruf.

Auf Handys und schwachen Laptops empfiehlt sich **? → Grafikstufe → Leicht**. Bei hoher Pixeldichte zeichnet Leicht die Szene intern mit höchstens rund 1,25 Megapixeln auf Touchgeräten und 1,6 Megapixeln am Computer. Mittel verwendet rund 1,9 bzw. 2,5 Megapixel. Sehr feine Details können dadurch auf dem Bildschirm weicher wirken. In Bewegung berechnet Leicht die Umgebungsverdeckung und Kontaktschatten mit halber Breite und Höhe. An Kanten berücksichtigt die Rekonstruktion die Entfernung zur Kamera. Im Stand und beim Fotoexport steht die volle interne Auflösung bereit. Die Auflösung exportierter Fotos bleibt unabhängig davon wählbar.

Auf Ultra fließt zusätzlich die Farbe benachbarter Flächen in die indirekte Beleuchtung ein. Bei ruhender Kamera nutzt die Kantenglättung eine längere Folge von Abtastpositionen. Auflösung und Lichtberechnung passen sich der verfügbaren Leistung an.

Bei Leicht und Mittel teilen sich die Rechenaufgaben für Skulpturen und vereinfachte Formen bis zu sechs Hintergrundthreads. Bei ruhender Kamera laufen Umgebungsanimationen nach einer kurzen Beruhigungsphase mit höchstens rund 30 Bildern pro Sekunde. Auf Touchgeräten pausieren sie nach etwa vier Sekunden Ruhe, sonst nach acht Sekunden. Bewegungen, laufende Zeitraffer und das Orgelspiel bleiben aktiv.

## Prüfen

**npm run bake-model** erzeugt nach Änderungen am Bauwerk beide Modelldateien in `public/pack` neu. Der Vorgang benötigt einen Chromium-Browser und läuft getrennt vom normalen Build. **npm run mini** prüft nach dem Build den kompakten Modus, die Detailstufen, Touch- und Tastatureingaben, den Datensparmodus und das Nachladen des Rundgangs.

**npm run device-budget** prüft nach dem Build die von WebGL angelegten Bildgrößen bei 390 × 844 mit dreifacher Pixeldichte und bei 1920 × 1080. Das erfasst den Pixelbedarf der Szene und der Bildausgabe. Bildrate und Stromverbrauch hängen vom Gerät ab.

Nach `npm run build` prüft `npm run release-check` den Start, die Bedienoberfläche, die Galerie mit Tastatur und axe-core, beide Offline-Pakete und vier 3D-Ansichten im Vergleich zu den Galeriebildern. Die automatisierten Prüfungen ergänzen manuelle Tests mit assistiven Technologien. Der 3D-Start muss mobil unter 2 MB, am Desktop unter 2,5 MB und jeweils unter 40 Anfragen bleiben. Der Build begrenzt die Pakete auf 6 MB und 52 MB.

GitHub Pages führt die Tests vor dem Hochladen aus. Nach der Veröffentlichung prüft `npm run published` die Galerie, den Service Worker und den 3D-Start an der vom Deployment gemeldeten Adresse (`PAGE_URL`).

Wenn sich die Szenen absichtlich ändern, erzeuge nach dem Build mit `npm run gallery` die 30 Referenzbilder neu. Prüfe die Änderungen in `public/gallery` und baue das Projekt anschließend erneut.

```sh
npm test
npm run build
npm run startup
npm run graphics
npm run film
npm run history
npm run visit-ui
npm run smoke
npm run photo-formats
npm run discoveries
npm run tour-shelf
npm run itinerary
npm run motion
npm run map-aim
npm run personal-tour
npm run path-preview
npm run bookmarks
npm run recovery
npm run quality
npm run refinement
npm run light-compare
npm run lighting
npm run touch
npm run windows
npm run towers
npm run comparison
npm run sound
npm run organ
npm run preview
```

Die Browsertests erkennen Edge oder Chrome auch unter macOS automatisch. Bei Bedarf BROWSER_PATH auf die ausführbare Datei setzen. HD=1 aktiviert Full HD und zusätzliche Aufnahmen ohne Bedienung. Die Bilder liegen danach als view*.jpg im Projektordner. WALKS=1 speichert zusätzlich alle Stationen mit ihren Hinweisen. COVERS=1 erneuert die sechs Menüfotos direkt aus dem Browser in public/walks. **npm run walk-thumbnails** erzeugt die 30 Stationsbilder im WebP-Format aus dem letzten Build. Mit `TOUR=gewoelbe npm run walk-thumbnails` wird nur dieser Rundgang aktualisiert. Für alle übrigen Ortsbilder gibt es **npm run view-thumbnails** und für Einzelbilder zum Beispiel **VIEW=palme npm run view-thumbnails**. Anschließend den Build wiederholen, damit die neuen Fotos in dist liegen. Für die Veröffentlichung den Inhalt von dist über HTTP ausliefern.

**npm run photo-formats** prüft die JPEG-Abmessungen und den Blickwinkel im Hoch- und Querformat sowie den Abbruch einer Panoramaaufnahme auf einem schmalen Bildschirm.

**npm run discoveries** prüft Zähler und Vorschläge in Suchtreffern und Untergeschossen sowie den Fortschritt nach einem Neuladen und bei gesperrtem Sitzungsspeicher.

**npm run tour-shelf** prüft den Dateidownload, Import, Duplikate, ungültige Dateien, volle Sammlungen, gespeicherte Rundgänge nach dem Löschen der Einzelansichten, den Wechsel der Sprache, konkurrierende Änderungen in einem anderen Tab und gesperrten Browserspeicher.

**npm run personal-tour** prüft die Reihenfolge eigener Rundgänge, Kamera und Wetter, Untergeschosse, gespeicherte Stationen aus anderen Rundgängen sowie die Touchbedienung mit zwölf Ansichten.

**npm run bookmarks** vergleicht die Kamerawerte vor dem Speichern und nach dem erneuten Öffnen. Der Test prüft außerdem Beleuchtung, Untergrund, Rundgänge, Umbenennen, Rückgängigmachen und den Betrieb ohne Browserspeicher.

**npm run touch** prüft die Flughöhe bei Touch- und Tastatureingaben sowie die Beschriftung der Steuerelemente in allen vier Sprachen.

**npm run light-compare** prüft Bildunterschiede, Touch- und Tastaturbedienung, Fenstergrößen und die Rückkehr zur ursprünglichen Ansicht. Der Test vergleicht die Glorienfassade bei gleicher Uhrzeit in beiden Bauzuständen und bei unterschiedlichem Sonnenstand. Er prüft auch den Ausfall des nachgeladenen Modells und zählt die WebGL-Zeichenaufrufe beim Verschieben der Trennlinie.

**npm run lighting** prüft die Erreichbarkeit der Lichtsteuerung in allen vier Sprachen auf vier Bildschirmgrößen. Der Test öffnet die Uhr per Tastatur, ändert die Tageszeit und prüft den Fokus nach **Esc**.

**npm run refinement** simuliert eine beschädigte Textur und einen abgebrochenen Grafikupload. Bei einzelnen Fehlern bleiben die kleineren Texturen sichtbar, während die übrigen Details weiterladen. Nach drei aufeinanderfolgenden Fehlern endet das Nachladen.

**npm run recovery** prüft die Fehleranzeige in allen vier Sprachen, fehlende und beschädigte Modelldaten, die Ersatzberechnung bei begrenzter Worker-Anzahl, den Neustart per Tastatur und die Wiederherstellung bei verlorenem WebGL-Kontext. Der Browser simuliert diese Fehler nur innerhalb des Tests.

**npm run sound** prüft den Stereoausgang beim Wechsel vom Vorplatz über den Teich ins Kirchenschiff und zurück in den nächtlichen Park. Der Test misst die Lautstärke und kontrolliert, ob der Audiokontext nach dem Ausschalten pausiert.

**npm run organ** setzt sich an die Orgel und prüft Tasten, Register, eigene Speicher, Wiedergabe und das Weitergehen bei laufendem Stück.

Mit **npm run bench** nach dem Build lässt sich ein fester Kameraschwenk in neun Ansichten messen. Das Verfahren und die Ergebnisse sind im [Entwicklungskonzept](docs/KONZEPT.md) dokumentiert.

## Ladedateien

**Daten sparen** steht vor dem Start zur Wahl. Bei aktivierter Option bleiben die kompakten Modelle, der kleinere Himmel und die Vorschautexturen während des Besuchs erhalten. Nahaufnahmen zeigen dadurch weniger Details. Bilder für Rundgänge und andere ausdrücklich geöffnete Inhalte laden weiterhin bei Bedarf. Der Browser merkt sich die Einstellung, soweit lokaler Speicher verfügbar ist. Ohne gespeicherte Wahl wird das Datensparsignal des Browsers berücksichtigt.

Bei normaler Nutzung lädt die Anwendung nach dem Start die zur Umgebung passenden Materialien nach. Holz und Innenraummarmor kommen beim Betreten hinzu, Baumrinde und Straßenbelag draußen. Das detaillierte Geburtsportal mit der Heiligen Familie lädt erst im Umkreis der Fassade. Die kompakte Fassung bleibt bei Übertragungsfehlern sichtbar.

**npm run visit-ui** testet den Einstieg über Karte und Rundgänge, die ortsabhängigen Aktionen, den Kinomodus per Tastatur und Geste sowie die Erreichbarkeit der Tasten in Hoch- und Querformat. Mit `SHOTS=/tmp/besuch- npm run visit-ui` speicherst du zusätzlich Bildschirmaufnahmen der Testschritte.

**npm run startup** misst die Zeit bis zur dekodierten Ortsvorschau und zur fertigen 3D-Ansicht getrennt. Der Test blockiert zusätzlich das 3D-Modul und das Texturpaket, während er die Ortsauswahl bedient. Er prüft nach dem Build die Startseite bei 390 und 1280 Pixeln Breite sowie mit 4 Mbit/s und 100 ms Latenz. Der lokale HTTP-Server zählt auch die Downloads der Worker. Die Grenzen liegen bei weniger als 2 MB mobil bzw. 2,5 MB am Desktop und 40 Anfragen je Start. Für Zeitvergleiche kann man mit `RUNS=3 npm run startup` den Median bestimmen. Zeitwerte hängen vom Rechner ab. Der Test prüft außerdem die frühe Ortswahl, den Datensparmodus in vier Sprachen und das Nachladen beim Ortswechsel.

Die [Messreihe zu Phase 8](docs/PHASE-8.md) enthält die Einzelwerte und Mediane. Für einen direkten Vergleich bewahre den bisherigen Ordner `dist` separat auf. Nach dem neuen Build startet `npm run startup-compare -- /Pfad/zum/alten-dist` beide Versionen abwechselnd auf „Leicht“. Jeder Lauf beginnt in einem neuen Browserkontext ohne HTTP-Cache. Ab Navigationsbeginn misst der Test die erste Bildausgabe nach dem Dekodieren des Vorschaufotos, die erste und zweite Modellstufe sowie die Freigabe der Starttaste. Fehlt eine Stufe vor der Freigabe in einem Versuch, bleibt ihr Median für diese Version leer. Pro Version und Breite laufen fünf Versuche. Der Test vergleicht die Mediane und warnt ab einer Verlangsamung über 20 %. Für reproduzierbare Werte denselben Browser und Rechner ohne parallele Last verwenden. Die beiden Breiten simulieren Ansichtsgrößen, keine Mobilhardware. Die automatische Wahl der Grafikstufe und das gedrosselte Netz prüft weiterhin `npm run startup`.

`npm run pack -- preview` erstellt nur die Startdateien neu. Für die vereinfachten Modelle verwendet das Skript Meshoptimizer. Der Browser erhält die fertigen Dateien. Die 48 kleinen WebP-Texturen teilen sich eine Datei mit einzelnen Bildblöcken. Der für einen universellen KTX2-Pfad verfügbare Basis-Transcoder von Three.js würde bereits rund 260 kB komprimiert benötigen, gegenüber rund 120 kB für das gesamte Vorschaupaket. KTX2 für spätere Detailstufen bleibt eine separate Optimierung.

Der Build trennt die Szene, die Shader und Three.js von der Bedienoberfläche. Wenn sich nur die Oberfläche ändert, kann der Browser die unveränderten Dateien aus seinem Cache verwenden.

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


### Bildzeiten auf dem eigenen Gerät messen

[Messgang im schnellen Einstieg](https://trapanotto.github.io/sagrada/?messung=1&lang=de) oder [Messgang mit Ultra](https://trapanotto.github.io/sagrada/?messung=1&lang=de&qualitaet=ultra#ort/8) öffnen, bei Ultra zuerst starten und gegebenenfalls mit Esc die Maus freigeben. Dann „Messgang starten“ wählen und die Ansicht im Vordergrund lassen. Die Messung bleibt lokal. Im schnellen Einstieg pausiert das automatische Nachladen der Vollansicht für diesen Test.

Die FPS ergeben sich aus der Zahl der Zeitabstände zwischen gezeichneten Bildern geteilt durch die Laufzeit. P95 bedeutet, dass 95 % dieser Abstände höchstens so lang waren. Die Messung erfasst die Übergabe der Bilder durch die Anwendung. Die tatsächliche Ausgabe am Display kann davon abweichen.

Für wiederholbare Browserläufe nach `npm run build` den Befehl `npm run walk-performance` verwenden. Die Dateien `.local/walk-*.json` enthalten Einzelbilder, Auswertungen für außen und innen sowie bei verfügbarer WebGL-Erweiterung GPU-Zeitstichproben für jedes zehnte Bild. `TIERS` wählt aus `base leicht ultra`. Die ersten beiden Profile simulieren einen Touchscreen mit 390 × 844 CSS-Pixeln, DPR 2 und vierfacher CPU-Drosselung. Die GPU bleibt die des Testrechners. Die Einstiegsstrecke wird schneller durchlaufen als die geführte Strecke in Leicht und Ultra.
