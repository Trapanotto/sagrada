# Vom ersten Bild zur Vollansicht

Der Rundgang startet standardmäßig mit einem begehbaren Modell. Auf dem Vorplatz sank die Zeit bis zum ersten steuerbaren Bild im lokalen Mobiltest von **677 auf 518 ms**. Bis dahin übertrug der Browser **85.079 Byte**. Die vollständige Beleuchtung und die aufwendigen Modelle laden anschließend auf geeigneten Geräten nach.

[Vorplatz im Mobilprofil](mobil-vorplatz.jpg) · [Kirchenschiff auf Ultra](ultra-kirchenschiff.jpg)

## Messung mit leerem Cache

Der Test lief in Edge unter macOS mit dem lokalen Produktionsbuild. Jeder Aufruf verwendete einen frischen Browserkontext mit deaktiviertem HTTP-Cache. Das simulierte Touchgerät meldete vier logische Kerne und 2 GB Speicher. Der Bildschirm hatte 390 × 844 CSS-Pixel bei zweifacher Pixeldichte. Die Verbindung war auf 4 Mbit/s und 100 ms Latenz begrenzt.

| Stand | Fünf Aufrufe in ms | Median | Daten bis zum ersten Bild |
| --- | --- | ---: | ---: |
| Vor dem Umbau | 710, 674, 653, 698, 677 | 677 ms | 126.769 B |
| Nach dem Umbau | 521, 546, 513, 518, 516 | 518 ms | 85.079 B |
| Einsparung | | 23,5 % | 32,9 % |

Die Marke `walk-ready` erfasst die Übergabe des ersten Bildes an WebGL bei aktiver Steuerung. Für die Datenmenge zählen die HTML-Navigation und bis dahin abgeschlossene Ressourcen ohne HTTP-Header. Die physische Anzeige, spätere Downloads und die Zeit bis zur Vollansicht liegen außerhalb dieser Messung. Bei Direkteinstiegen ins Kirchenschiff oder in die Krypta kommen die dort benötigten Netze vor der Freigabe hinzu.

## Ladeweg

1. [Vite](../vite.config.ts) ermittelt die Dateinamen aus dem Bauplan und dem aktuellen Build. Der [Seitenkopf](../src/preflight.ts) startet die passenden Module und die Anfrage für die Vorplatzgeometrie parallel. Eine vorhandene Cache-Antwort wird direkt weitergereicht. Bei beschädigten Cache-Daten versucht der [Lader](../src/sector.ts) es einmal über das Netz.
2. Der [Startcode](../src/boot.ts) lädt für den ersten Besuch nur die kompakte Oberfläche. Das Menü mit Miniatur und Ortsauswahl ist ein eigenes Modul. Es steht auch bei verzögertem Start zur Verfügung. Die große [Bedienoberfläche](../src/controls.html) wird erst beim Öffnen der Vollansicht eingefügt.
3. Die [Ladesteuerung](../src/worldStream.ts) erlaubt gleichzeitig einen optionalen Download und priorisiert Geometrie für Wege und Ortswechsel. Auf kleinen Geräten pausiert das Nachladen weiterer Verzierungen beim Gehen und Drehen. Im Stand zeichnet der kompakte Modus neue Ebenen direkt und ruht danach. Bei einer langsamen Verbindung beschränken sich optionale Downloads auf Fassade und Stadtumriss. **Daten sparen** unterbindet sie ganz.

## Geräteleistung und Grafik

| Profil | Verhalten |
| --- | --- |
| Bis zwei logische Kerne oder höchstens 1 GB gemeldeter Speicher | Rund 320.000 Pixel im kompakten Modell |
| Weitere kleine Geräte | Rund 550.000 Pixel und manuelle Vollansicht |
| Geeignete Touchgeräte oder bis acht logische Kerne | Rund 920.000 Pixel und automatische Erweiterung nach 1,4 Sekunden bei ausreichender Verbindung |
| Größere Desktopgeräte | Rund 2,07 Millionen Pixel und automatische Erweiterung nach 100 ms bei ausreichender Verbindung |

Die Grenzen gelten vor der Anpassung an die gemessene Bilddauer. Bei geringerer Bildschirmauflösung genügen entsprechend weniger Pixel. Die Vollansicht wählt ihre eigene Grafikstufe. Eine explizite Wahl über die Grafikoptionen oder die URL hat Vorrang.

Die [Sichtbarkeitsprüfung](../src/engine/clusters.ts) zerteilt große Dreiecksgruppen an räumlichen Sprüngen und prüft deren Begrenzungsboxen gegen fünf Ebenen der Kamera. Über 15 Standpunkte sowie Vorplatz, Kirchenschiff und Krypta sank die Summe der eingereichten Dreiecke im Hochformat von 8.145.965 auf 6.956.123 und bei 16:9 von 9.661.870 auf 8.695.955. Diese Modellrechnung verwendet alle Ebenen auf der jeweiligen Seite des Bodens und die volle Reichweite. Die Messung zählt Geometrie und erlaubt keine direkte Umrechnung in Bilder pro Sekunde. Für Kollisionsabfragen sortiert ein [Raster](../src/worldFloor.ts) die Hindernisse in acht Meter breite Felder.

**Leicht** berechnet bei Bewegung die bildbasierten Kontaktschatten und die Umgebungsverdeckung mit halber Breite und Höhe. Das entspricht rund einem Viertel der bisherigen Abtastpunkte für diesen Durchgang. Der [Bildfilter](../src/engine/develop.frag) vermeidet anhand der Tiefe, dass Schatten über Objektkanten laufen. Im Stand und bei Fotoexporten rechnet die Engine mit der vollen internen Auflösung.

**Ultra** nutzt die [Schattenberechnung](../src/engine/shade.frag) zusätzlich für eine Näherung des farbigen Lichtes, das benachbarte Oberflächen zurückwerfen. Nur sichtbare Flächen tragen dazu bei. Bei knapper Leistung nimmt der Effekt ab. Das Zwischenbild braucht zwei zusätzliche Byte pro internem Pixel. Im Stand verteilt sich die Kantenglättung auf 64 wechselnde Abtastpositionen. Unter künstlicher Last und bei der Erholung legte der Test in keiner der drei geprüften Stufen neue Framebuffer an.

## Nachmessen

Nach `npm ci` und `npm run build` lassen sich die Messungen einzeln wiederholen. Für Zeitvergleiche sollte jeweils nur ein Grafiktest laufen.

- `npm run cold-walk` misst fünf Kaltstarts und prüft das Limit von 95.000 Byte.
- `npm test` prüft unter anderem das Kollisionsraster, die Dreiecksgruppen, den Ladeplan und die Vollständigkeit sichtbarer Eckpunkte.
- `npm run startup` testet Touch, Tastatur, die Standpunkte, den Cache, den Wechsel zur Vollansicht und den direkten Start.
- `npm run render-budget` prüft bewegte und ruhende Bilder einschließlich der Auflösung der Schatten und des Ultra-Lichteffekts.
- `TIERS=base npm run walk-performance` misst den Gang durch das Hauptportal. Im Test mit vierfacher CPU-Drosselung erreichte der Apple M4 in 14,59 Sekunden rund 60 Bilder pro Sekunde. 95 % der Bildabstände lagen bei höchstens 17,7 ms. Die Simulation verwendet die GPU des Rechners. Für Aussagen über Erwärmung, Akkuverbrauch und dauerhafte Bildrate auf einem Telefon sind Messungen auf echter Hardware erforderlich.
