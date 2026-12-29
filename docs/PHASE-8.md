# Phase 8 · Start und Grafik

Verglichen wurden der Produktionsstand von Phase 7 (`77da7f0`) und der neue Build mit der Paketkennung `9db2524d6fc833c0`. Beide wurden lokal in Microsoft Edge auf macOS mit der Grafikstufe „Leicht“ geöffnet. Der Test misst bis zur Freigabe der Starttaste. Die Grafikstufe war fest vorgegeben, der HTTP-Cache deaktiviert und jeder Durchlauf erhielt einen eigenen Browserkontext. Die Reihenfolge wechselte nach jedem Durchlauf.

## Startzeiten in Millisekunden

| Breite | Version | 1 | 2 | 3 | 4 | 5 | Median |
|---|---|---:|---:|---:|---:|---:|---:|
| 390 px | Phase 7 | 6376 | 5341 | 6087 | 5334 | 5391 | 5391 |
| 390 px | Phase 8 | 8812 | 6124 | 5021 | 4977 | 4985 | 5021 |
| 1280 px | Phase 7 | 5344 | 7386 | 5316 | 6248 | 7773 | 6248 |
| 1280 px | Phase 8 | 5113 | 5614 | 4909 | 6257 | 6331 | 5614 |

Im Median sank die Wartezeit um 370 ms (6,9 %) und 634 ms (10,1 %). Der langsamste Einzellauf bei 390 px trat mit Phase 8 auf. Die Streuung ist beträchtlich. Rechnerlast und Aufwärmeffekte können die Werte beeinflussen. Für Aussagen über mobile Hardware sind eigene Messungen auf realen Geräten erforderlich.

Zum Wiederholen den vorherigen Build in ein eigenes Verzeichnis kopieren, den aktuellen mit `npm run build` erzeugen und `npm run startup-compare -- /Pfad/zum/alten-dist` ausführen. Der separate Test `npm run startup` umfasst zusätzlich die automatische Qualitätseinstellung und eine gedrosselte Verbindung.

## Wo die Einsparung entsteht

Die Geometrieberechnung verwendet gemeinsame Arbeitsfelder für sieben Detailstufen. Die Zuordnung eines Dreiecks zu seiner Fläche, die ursprüngliche Fläche und die Ausrichtung seiner Eckpunkte stehen bereits vor dem ersten Vereinfachungsschritt fest. Nur übernommene Detailstufen erhalten einen eigenen Indexpuffer.

Bei der ersten Beleuchtung werden kurze Arbeitsschritte zusammengefasst. Der Browser kann die Reflexionen verarbeiten, während die CPU die Schatten vorbereitet. Die normale Bildschleife beginnt, sobald die Grafikkarte das erste Bild fertiggestellt hat.

Die sieben Schattenkarten belegen bei 24 Bit pro Tiefenwert nominal 48 statt 84 MiB auf „Leicht“ und 108 statt 162,2 MiB auf „Mittel“. „Hoch“ und „Ultra“ bleiben bei 225,2 MiB. Der Browser-Test erfasst die tatsächlich angeforderten Kantenlängen und berechnet daraus den Speicher für die Tiefenwerte. Treiberinterne Speicherbelegung und andere Texturen sind darin nicht enthalten. Detailschatten im Stadtbild und an kleinen Skulpturen können auf den unteren Stufen weicher ausfallen.

## Kontrollen

Der Starttest mit automatischer Stufenwahl übertrug je nach Fenstergröße 1,96 bis 1,98 MB in 18 bis 19 Anfragen. Die vier Bildvergleiche lagen mit mittleren RGB-Abweichungen von 4,62 bis 5,13 unter dem Grenzwert 23.

Nach der Messreihe wurde der Test so angepasst, dass er die einzelnen Seiten vor dem zugehörigen Browserkontext schließt. Ein zusätzlicher Probelauf dafür fand gleichzeitig mit der Grafikprüfung statt. Bei 1280 px löste er die Warnung aus (4283 ms gegenüber 6088 ms), bei 390 px waren es 4512 ms gegenüber 4279 ms. Dieser Einzelversuch ist wegen der konkurrierenden Last separat ausgewiesen. Die Ergebnisse belegen keine garantierte Beschleunigung bei jeder Ausführung.
