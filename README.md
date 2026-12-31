# Sagrada Família

Ein freier Spaziergang durch die Basilika, direkt im Browser. Auf dem Telefon wie am großen Bildschirm.

**[Rundgang starten](https://trapanotto.github.io/sagrada/)**

![Langhaus im Nachmittagslicht](public/preview.jpg)

## Bedienung

| | Touch | Maus und Tastatur |
| --- | --- | --- |
| Umsehen | rechts ziehen | ziehen, Q / E |
| Gehen | links ziehen | WASD oder Pfeiltasten, Umschalt zum Laufen |
| Dorthin gehen | auf den Boden tippen | klicken |

Zwei Tasten reichen: die **Sonne** stellt die Tageszeit ein, die **Nadel** öffnet neun Orte und die Grafikstufe. „Glorienfassade“ und „Über den Dächern“ beginnen in der Luft, dort fliegst du in Blickrichtung. Gamepads funktionieren ebenfalls.

Direktlinks: `#geburt` `#langhaus` `#vierung` `#altar` `#glas` `#passion` `#glorie` `#teich` `#dach`. Mit `?h=18` wählst du die Uhrzeit, mit `?q=light|medium|high|ultra` die Grafik, mit `?lang=de|en|es|ca` die Sprache.

## Wie es funktioniert

Das Modell wird nicht mehr im Browser gebaut. Ein Bake erledigt vorab alles Teure:

1. [`bake/export.mjs`](bake/export.mjs) führt den prozeduralen Bauplan in [`model/`](model) einmal aus.
2. [`bake/lods.mjs`](bake/lods.mjs) vereinfacht jedes Teil in fünf Stufen von 1,2 cm bis 2 m Abweichung.
3. [`bake/light.cpp`](bake/light.cpp) ordnet alles in einen Baum aus Zellen und verfolgt Lichtstrahlen. Jeder Eckpunkt speichert vier Werte: offener Himmel, Licht durch die östlichen Fenster, Licht durch die westlichen Fenster, Lampen, jeweils mit indirektem Anteil. So lässt sich die Tageszeit frei ändern, ohne neu zu rechnen. Außerdem hält der Bake fest, welche Zellen von wo aus sichtbar sind.
4. [`bake/encode.mjs`](bake/encode.mjs) packt 16 Byte je Eckpunkt in kleine Dateien.

Im Browser läuft eine eigene kleine WebGL2-Engine ohne Framework:

- [`src/world.ts`](src/world.ts) lädt nur Zellen, die vom Standort aus zu sehen sind, grob zuerst.
- [`src/gfx/renderer.ts`](src/gfx/renderer.ts) zeichnet. Schatten werden zwischengespeichert, weil sich im Gebäude nichts bewegt. Die Schattenkarte merkt sich auch die Farbe der Fenster.
- [`src/quality.ts`](src/quality.ts) hält die Bildrate: erst sinkt die Auflösung, dann die Stufe.
- [`src/nav.ts`](src/nav.ts) nutzt ein Abstandsfeld für Wände und Wege.

| Stufe | Für | Zusätzlich |
| --- | --- | --- |
| Leicht | schwache Telefone, Rechner ohne Grafikkarte | vorberechnetes Licht, Sonne mit Schatten und Glasfarben. Ein ruhendes Bild wird nicht neu gezeichnet. |
| Mittel | aktuelle Telefone, Laptops | Kantenglättung, Steinrelief, Glanz, scharfe Nahschatten, Wolken |
| Hoch | Rechner mit guter Grafik | HDR, Lichtstrahlen, Spiegelung im Boden, Umgebungsverdeckung, Überstrahlung |
| Ultra | starke Grafikkarten | feinste Geometrie, mehr Strahlen, weiche Schatten, bis 8 Megapixel |

## Entwickeln

```bash
npm ci
npm run dev
```

`npm test` prüft Wege, Licht, Regler und Datenpaket. `npm run build && npm run check` bedient den fertigen Rundgang in Chromium, auch als Telefon und offline. `npm run bake` erzeugt `public/world` und `public/surface` neu (Clang und Chromium nötig, `BROWSER_PATH` setzt den Browser). Ein Push auf `main` veröffentlicht die Seite.

Das Modell ist eine künstlerische Annäherung mit vollendeter Glorienfassade. Die Oberflächen stammen von [Poly Haven](https://polyhaven.com) (CC0), die Skulpturen aus [`blender/`](blender).
