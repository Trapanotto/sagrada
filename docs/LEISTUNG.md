# Ein Rundgang für alle Geräte

[Öffentlich starten](https://trapanotto.github.io/sagrada/) · [Ultra im Kirchenschiff](https://trapanotto.github.io/sagrada/?qualitaet=ultra#ort/1)

Der Vorplatz lässt sich schon während des Aufbaus erkunden. Auf schwachen Geräten öffnet sich die vollständige Szene jetzt ebenfalls automatisch. Das gilt auch für eine langsame Verbindung und das Datensparsignal. Alle Standorte, Rundgänge und Werkzeuge stehen im selben Besuch bereit. Wer Daten spart, verzichtet auf zusätzliche Textur- und Modelldownloads nach dem Aufbau.

## Kaltstart

Fünf Aufrufe je Stand in Edge unter macOS mit dem lokalen Produktionsbuild. Jeder Aufruf verwendete einen frischen Browserkontext mit deaktiviertem HTTP-Cache. Das simulierte Touchgerät meldete vier logische Kerne und 2 GB Speicher. Der Bildschirm hatte 390 × 844 CSS-Pixel bei zweifacher Pixeldichte. Die Verbindung war auf 4 Mbit/s und 100 ms Latenz begrenzt.

| Stand | Fünf Aufrufe in ms | Median | Daten bis zum ersten Bild |
| --- | --- | ---: | ---: |
| Vor dem Umbau, 1bfca98 | 525, 513, 511, 507, 503 | 511 ms | 85.079 B |
| Gemeinsamer Start | 473, 461, 472, 469, 463 | 469 ms | 63.019 B |

Die Marke `walk-ready` erfasst das erste an WebGL übergebene Bild bei aktiver Steuerung. Die Bytezahl umfasst die HTML-Navigation und bis dahin abgeschlossene Ressourcen ohne HTTP-Header. Die spätere Marke `detail-ready` misst den Übergang zur vollständigen Szene. Bei gleichbleibender Position folgt die Überblendung in 460 ms. Reduzierte Bewegung überspringt die Überblendung. Zusätzliche Scans und Texturen treffen abhängig vom Standort noch später ein.

## Wo die Arbeit anfällt

- [Der Export](../scripts/first-view.mjs) ermittelt die Verdeckung vom Startpunkt aus. Ein Rasterfeld zählt nur als verdeckt, wenn eine Fläche es vollständig abdeckt. Die erste Lieferung sinkt von 54.514 auf 32.186 Byte. Die zweite enthält 32.963 Byte. Durch gemeinsame Eckpunkte wächst die Summe beider Lieferungen um 10.635 Byte. Ein Test vergleicht alle 15.776 Dreiecke samt Farbe und Orientierung mit dem früheren Netz.
- [Der Startcode](../src/boot.ts) beginnt den Aufbau nach dem ersten Bild mit bis zu 550 ms Vorlauf für Eingaben und erste Geometrie. [Die Übergabe](../src/arrival.ts) wartet auf eine Eingabepause und verwirft die vorbereitete Kameraposition, wenn sie während der GPU-Arbeit veraltet. Auch der WebGL-Kontext bleibt erhalten.
- [Die Sichtbarkeitsprüfung](../src/engine/occlusion.ts) verarbeitet die Antworten der Grafikkarte in Ausgabereihenfolge. Bei schwacher Grafik werden höchstens 96 Abfragen pro Bild angestoßen. Ein veraltetes Ergebnis lässt die Geometrie sichtbar. Eine ruhende Kamera kann die fertige Spiegelung für bis zu 83 ms wiederverwenden.
- [Die Beleuchtung](../src/engine/render.ts) nutzt auf Geräten mit passender WebGL-Erweiterung vier statt acht Byte pro Pixel für Lichtstrahlen und Überstrahlung. Bei Leicht verteilt die Engine die Schattenberechnung auf aufeinanderfolgende Bilder. Auf Ultra berücksichtigt die [Fensterprojektion](../src/engine/light.glsl) den Öffnungswinkel der Sonne und die schräg auf das Glas treffenden Strahlen. Die Schattenfilter drehen sich mit jedem Abtastschritt.
- [Das Grafikprofil](../src/quality.ts) begrenzt bei 1 bzw. 2 GB gemeldetem Speicher den Bildpuffer auf Leicht auf rund 0,48 bzw. 0,84 Megapixel. Geräte mit hoher gemessener Grafikleistung können auch bei Touchbedienung Hoch und Ultra erreichen. Die Renderfläche passt sich der Bilddauer an und erholt sich im Stand. Der Fotoexport hat eigene Grenzen.

## Reproduzieren

Nach `npm ci` und `npm run build` jeweils nur einen Leistungstest ausführen.

- `npm run cold-walk` misst fünf Kaltstarts. Das Limit für das erste steuerbare Bild beträgt 70.000 Byte.
- `npm run unified` prüft den kompletten automatischen Einstieg und das Ortsmenü auf einem simulierten Zweikern-Gerät mit 1 GB, 3G-Netzkennung und Datensparsignal. Das Netzprofil in diesem Test steuert die Ladeplanung. Die tatsächliche Bandbreite wird nur im Kaltstarttest und in Teilen von `npm run startup` gedrosselt.
- `npm test` prüft unter anderem die Geometrie, Wege, Sichtbarkeit und Grafikbudgets. `npm run startup` prüft die Steuerung, Ortswechsel, Cache, Fehlerfälle und direkten Start.
- `npm run render-budget` variiert die Bilddauer bei Bewegung und im Stand. `TIERS=leicht npm run walk-performance` misst die vollständige Szene bei vierfacher CPU-Drosselung.

Die Simulation verwendet die GPU des Testrechners. Sie liefert keine Aussage über dauerhafte Bildraten, Wärmeentwicklung oder Akkulaufzeit auf einem echten Telefon.
