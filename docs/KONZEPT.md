# Dem Licht folgen

[Rundgänge ansehen](rundgaenge.jpg) · [Zur Bedienung](../README.md#dem-licht-folgen)

## Was der Besuch leisten soll

Vom [Vorplatz](vorplatz.jpg) führt ein durchgehend begehbarer Weg über die [Schwelle](eingang.jpg) ins [Querschiff](querschiff.jpg) und bis zur [Vierung](ankunft.jpg). Die Gestaltung dieser Strecke wird in der [Bildkritik](BILDQUALITAET.md) beurteilt. Wer der Farbe auf dem Boden folgt, entdeckt ihre Quelle im Fenster. Wer vom Fenster nach oben blickt, entdeckt die Verzweigungen der Säulen. Wer anschließend zur Empore wechselt, erkennt denselben Raum aus einer neuen Höhe.

Die erste Ansicht ist sofort begehbar. Die Kamera setzt sich erst nach einer Eingabe in Bewegung. Bei W oder ↑ senkt sich der Blick vom Turm auf das Portal. Alternativ nimmt „Hineingehen“ den Weg bis zur Vierung und schwenkt am Ende ins Langhaus. Wer selbst die Kamera ausrichtet, übernimmt die Bildführung. Bei reduzierter Bewegung im Betriebssystem entfallen die automatische Neigung, der Schwenk am Ende und die Änderung des Bildwinkels. Ein optionaler Rundgang gibt jeweils einen kurzen Hinweis auf ein sichtbares Detail. Man entscheidet selbst, wie lange man bleibt. Die Reihenfolge ist eine Folge von Standpunkten mit frei wählbaren Pausen. Die Sprünge simulieren keinen durchgehend zugänglichen Fußweg.

## Drei Perspektiven auf dieselbe Basilika

| Rundgang | Abfolge | Was man selbst ausprobieren kann |
| --- | --- | --- |
| Licht im Stein | Säulenwald → Licht der Geburt → Vierung → Hochaltar → Apsis | Den Regler von morgens bis nachmittags verschieben, die Lichtkante auf den Bänken und den Farbwechsel im Stein verfolgen. |
| Der Aufstieg | Wendeltreppe → Chorempore → Glockenbrücke → Glockentürme → Turm Jesu Christi | Vom einzelnen Stufenprofil über den Blick ins Schiff bis zur Silhouette zoomen. Über „Zu Fuß“ lässt sich die Brücke auch im Aufzug erreichen. |
| Stadt und Fassade | Plaça de Gaudí → Geburtsfassade → Passionsfassade → Glorienfassade → Eixample | Einmal durch die Spiegelung schauen, dann die Tiefen der Portale und schließlich ihren Platz im Straßenraster vergleichen. |

Jede Reihe verbindet fünf der 15 Orte. Jede Station erhält eine Lichtzeit und einen konkreten Blickauftrag. Die Reihenfolge dient dem Vergleich und stellt keinen chronologischen Tag dar. Ein Wechsel führt direkt zur neuen Ansicht. Zeit und Kamera bleiben verstellbar. Beim Verlassen des Rundgangs bleibt der zuletzt betrachtete Ort erhalten.

## Gestaltung und Umsetzung

1. **Licht im Langhaus.** Fenster, Bodeneinfall, Staub, Schatten und Sonnenstern beziehen ihre Richtung aus derselben Zeitfunktion. Die Farbfelder des Glases sollen in den Schattenkanten am Boden wiedererkennbar sein. Die Sonne wechselt mittags kontinuierlich die Seite. Den Stern nur bei sichtbarer Lichtquelle zeigen. Die Atmosphäre der [Bildreferenz](https://afterlight-piscine-des-ormes.openai.chatgpt.site/) entsteht durch Gegenlicht, gestaffelte Helligkeiten und lokale Reflexe. Der Stein bleibt gepflegt.
2. **Nähe und Maßstab.** Am Fenster machen Bleiruten, Lichtstreuung im Glas und räumliche Profile die Dicke der Wand sichtbar. Auf der Empore darf der Handlauf den Blick ins Schiff nicht versperren. An der Vierung sollen keine schwarzen Turminnenflächen durch das Gewölbe brechen.
3. **Vorplatz.** Die Uferkante bekommt gebrochene Steine, niedrige Pflanzen und unregelmäßige Vegetationsgruppen. Unterschiedlich starke Äste, Rindenstruktur und lichtdurchlässige Kronen lösen die gleichförmigen Baumsilhouetten auf. Die Basilika bleibt das Hauptmotiv.
4. **Orientierung.** Die [Ortsauswahl](orte.jpg) zeigt fünf bebilderte Bereiche. Die [Suche](../src/directory.ts) findet auch ausgeblendete Details. Die Karte und die Wegwahl sind direkt verlinkt. Für die fünf Rundgänge gibt es eine separate Auswahl. Hinweise verschwinden mit der Bedienung, im Rundgang kann man jederzeit vor und zurück. Keine Bildschirmmarkierungen auf dem Bauwerk.
5. **Technik.** Neue Geometrie entsteht weiterhin lokal und reproduzierbar. Wiederholte Objekte teilen Geometrie und Material. Ein stehendes Bild löst keine fortlaufende Szenenberechnung aus. Die Vorschauen sind ausschließlich für die Auswahl bestimmt.

## Lichtvergleich

Drei Aufnahmen aus der gleichen Kamera am Standpunkt Säulenwald. Über die Uhr lassen sie sich im Rundgang auch von anderen Standpunkten aus vergleichen.

| Morgen · 07:30 | Mittag · 12:00 | Abend · 16:30 |
| --- | --- | --- |
| [![Morgenlicht von rechts](morgen.jpg)](morgen.jpg) | [![Streulicht um zwölf Uhr](mittag.jpg)](mittag.jpg) | [![Gegenlicht im Langhaus](langhaus.jpg)](langhaus.jpg) |

Die direkte Farbprojektion berücksichtigt die beiden langen Fensterwände des Langhauses und die zwei äußeren Fenster des Querschiffs bei z = −75 m. Die weiteren Fenster verwenden stilisierte Beleuchtung. Der sichtbare Himmel folgt der Sonnenrichtung und enthält das HDR-Panorama. Für jede Uhrzeit wird er einmal als [Lichtkarte](../src/engine/skylight.ts) gemalt. Daraus stammen das Streulicht und die nach Rauheit gefilterten Spiegelungen aller Oberflächen.

### Vom Licht zum Bild

| Schritt | Umsetzung |
| --- | --- |
| [Material](../src/engine/stone.frag) | GGX mit Mehrfachstreuung bei rauem Metall. Relief unter Pixelgröße verbreitert den Glanz, statt zu flimmern. |
| [Kleine Schatten](../src/engine/shade.frag) | Umgebungsverdeckung dämpft nur das Himmelslicht, der Kontaktschatten nur die direkte Sonne. |
| [Luft](../src/engine/exterior.glsl) | Dunst nimmt mit der Höhe ab, streut Blau stärker als Rot und trägt die Himmelsfarbe der jeweiligen Richtung. |
| Spiegelungen | Boden und Teich zeigen das gespiegelte Modell. Der Boden liest je nach Rauheit eine unschärfere Stufe. Andere Flächen spiegeln die Lichtkarte, innen das gespeicherte Raumlicht. |
| [Kantenglättung](../src/engine/resolve.frag) | Zeitlich, mit eigener Bewegung von Laub und Aufzügen. |
| [Entwicklung](../src/engine/develop.frag) | Überstrahlung in sechs Stufen ohne Schwellwert, AgX-Filmkurve, leichte Vignette. |
| [Bewegungsunschärfe](../src/engine/smear.frag) | Belichtung von 1/120 s. Entfällt bei stehender Kamera und bei reduzierter Bewegung im System. |

## Abnahme am Desktop

- Vom Vorplatz mit W ins Querschiff gehen. Im Gehmodus bleiben und die Position auf der Karte prüfen. „Hineingehen“ einmal abbrechen und nach dem Zurücksetzen den kompletten Weg prüfen.
- Vom Standpunkt Säulenwald bei 16:30 Uhr ein Bild ohne Bedienung aufnehmen. Dasselbe Motiv bei 07:30 Uhr und mittags vergleichen. Bei Sonnenwechsel dürfen keine durchgehenden Farbstreifen jenseits der Fensterwand erscheinen.
- Den Blick von der Empore, das Gewölbe und das Ufer in Full HD prüfen. Auf schwebende Teile, Durchdringungen und wiederkehrende Silhouetten achten.
- Alle 25 Stationen der fünf Rundgänge öffnen und die entsprechenden Orte frei besuchen. Am Anfang und Ende prüfen, ob die Navigation eindeutig bleibt. Mittendrin Licht verstellen, Karte öffnen, Rundgang verlassen und weitergehen.
- Den Produktionsbuild auf Ladefehler, fehlende Bilder, Shaderfehler, Wegbegrenzungen und unerwünschte Modelldateien testen. Ein grüner Test belegt Funktion, die Bildwirkung wird anhand der Aufnahmen beurteilt.

Der Test in [tests/visit.mjs](../tests/visit.mjs) nimmt die drei Bilder ohne Bedienung auf. Er vergleicht ihre Helligkeiten auf einem Raster von 24 × 16 Feldern. Das erkennt ein gleichbleibendes oder fast leeres Bild. Ob Licht, Stein und Vegetation glaubwürdig wirken, entscheidet die Sichtprüfung.

## Drei Szenen über den Eingängen

Die Zuordnung der Motive folgt dem [Fassadenplan der Basilika, Seite 4](https://sagradafamilia.org/documents/20142/1693659/SF_Booklet_06_20260227_digital_AF.pdf/df0f7f01-0ebc-3bae-02a2-2e591e41a2ed#page=4). Der Plan kennzeichnet die Flucht nach Ägypten mit 25 und Marias Besuch bei Elisabeth mit 36. Beide Szenen stehen hier stellvertretend für die vielen Motive des jeweiligen Portals. Ihre Positionen, Maßstäbe und der florale Rahmen sind frei gestaltet. Die [Fotovorlage der Krippenszene](https://fenomenal.fr/wp-content/uploads/2023/02/sagrada-familia-fachadanacimiento.jpeg) diente zum Vergleich von Silhouette, Gesten und Stoffverlauf. Das Foto ist kein Bestandteil der Anwendung.

| Hoffnungsportal | Portal der Liebe | Glaubensportal |
| --- | --- | --- |
| [![Flucht nach Ägypten](flucht.jpg)](flucht.jpg) | [![Geburt Jesu](geburtsgruppe.jpg)](geburtsgruppe.jpg) | [![Maria und Elisabeth](begegnung.jpg)](begegnung.jpg) |
| [Josefs Griff um den Stab, Zügel und Zaumzeug](fluchtdetail.jpg) | [Schleiersaum, Hände und Wickeltuch](geburtsdetail.jpg) | [Blickachsen und geflochtene Ärmelbündchen](begegnungsdetail.jpg) |

Die Aufnahmen stammen aus der laufenden 3D-Szene bei 07:30 Uhr. **Gruppe** richtet die Kamera aus zehn Metern auf die Nische. **Detail** nutzt pro Motiv einen eigenen Blickpunkt mit zwei Metern Abstand und passendem Bildwinkel. Der Abstand zur nächsten Steinoberfläche hängt von der Tiefe des Reliefs ab.

Die [zentrale Gruppe](../blender/Familia.blend) wird in Blender modelliert. Unter [Produktion](BILDQUALITAET.md#produktion) sind die beiden Detailstufen und die drei Detailkarten erklärt. Die [Herkunft der Gesichter](../README.md#vorlagen-und-materialien) ist je Figur verzeichnet. [nativity.ts](../src/nativity.ts) liefert die Nische und den Stern. Die Figuren der [beiden Seitenportale](../src/portals.ts) verwenden weiterhin die Verfahren in [sculpture.ts](../src/sculpture.ts) und [carving.ts](../src/carving.ts).

Die Nahaufnahmen zeigen auch Grenzen. Einzelne Finger gehen in den Stoff über. Bei schrägem Blick werden an den Schultern Übergänge zwischen Teilflächen sichtbar. Gesichter, Tiere und Gewandfalten tragen deutlich die Handschrift einer stilisierten Modellierung.

## Wege ohne Kamerasprung

Über **B** lässt sich der nächste Weg ab der eigenen Position wählen. Die [Wegsuche](../src/path.ts) verbindet freie Zellen und kürzt den Weg mit Sichtlinien, die keinen gesperrten Bereich schneiden. Der Rand an der Teichanlage folgt der Wasserfläche. Die [Wegführung](../src/directions.ts) wechselt an den Zugängen auf die Wendeltreppe zur Chorempore oder in eine von zwei Kabinen. Die [beweglichen Teile](../src/cabin.ts) haben eigene Instanzmatrizen. Kabine, Schachttür und Gitter teilen einen zeitlichen Ablauf. Oben geht es über den Steg zum zweiten Turm. Die [Treppen](../src/ascent.ts) haben je 16½ Windungen. Eingang, Aufzug, Steg und Abstieg sind eine Interpretation des [Besuchsablaufs der Basilika](https://sagradafamilia.org/en/faqs).

Der [Modelltest](../tests/plan.test.mjs) prüft für 14 Fußziele 182 gerichtete Verbindungen mit der Kollision der manuellen Steuerung. Er prüft außerdem die Schachtsperren und alle Windungen der beiden Türme. Der [Browsertest](../tests/towers.mjs) fährt mit einem Zwischenhalt hinauf, steigt ab und besucht über das Querschiff die andere Seite. Das deckt die vorgesehenen Ziele ab. Für jede denkbare Position an einer Kante oder nach freiem Flug ist keine Garantie ableitbar.

## Figuren, Pflanzen, Stein und Stadt

Der [aktuelle Vergleich](vergleich/index.html?nah#profil) zeigt Gesichter, Fassaden und Blätter aus sieben Perspektiven. Die [vorhergehende Serie](vergleich/index.html?kunst#meer) dokumentiert die Veränderungen an Stadt, Gewändern und Baumkronen. Die [vorige Bildreihe](vergleich/index.html?studien#kreuz) dokumentiert die Überarbeitung der Figuren, Pflanzen und Straßen. Die früheren Bildvergleiche zeigen je fünf Ansichten zu [Figuren und Stadt](vergleich/index.html?details#geburt) und zu [Fassaden und Garten](vergleich/index.html?ausbau#west). Unter **Orte → Bereich → Detailansichten** stehen 39 zusätzliche Kamerapositionen im Modell zur Wahl.

* Auf der [Westseite](passion.jpg) verläuft das Licht am späten Nachmittag quer über die eingeschnittenen Figuren. Die [Glorienfassade](gloria.jpg) zeigt den Bauzustand von 2026: rohe Wand mit [Gerüst](vorhalle.jpg), erste Säulentrommeln und zwei Turmdrehkrane. Ihre vier Glockentürme fehlen, weil sie noch nicht gebaut sind. Geometrie und Quellen beschreibt die [Bildkritik](BILDQUALITAET.md#der-weg-um-die-basilika).
* In der Höhe führt der Weg zu den [Fruchtkörben](fruechte.jpg), den [Schnecken an der Apsis](wasserspeier.jpg) und zur [Zypresse](lebensbaum.jpg). Die Laibungen der Schallöffnungen folgen den Kanten des Turmschafts. An den zwölf [Turmspitzen](mosaik.jpg) sind Mitra, Bischofsstab, Ring und Kreuz zu erkennen.

* An den beiden seitlichen Portalen nutzen die erwachsenen Figuren drei räumliche [Kopfstudien](../src/busts.ts) aus je 224 × 156 Radien. Das Kind hat ein eigenes [Gesichtsprofil](../src/portrait.ts). Die [Pfeilerfiguren](../src/attendants.ts) tragen Schriftrolle, Lilie, Harfe, Panflöte oder Schale. Eine Figur faltet die Hände. Die Figuren sind frei gestaltet.
* Die [Bepflanzung](../src/botany.ts) verbindet acht einzeln aufgebaute Platanen mit instanzierten Blattzweigen, sieben Dattelpalmen und 57 Agaven. Die Blattzweige behalten aus der Entfernung die großen Lappen. Kleinere Zähne und Mittelrippen sind beim Herangehen sichtbar.
* Der [Portalexport](../blender/export.py) speichert eine Abschätzung der Abschirmung pro Netzpunkt sowie lokale Mineralfarben. Im [Material](../src/engine/finishes.glsl) folgen die Verlaufsspuren der Schwerkraft. Verwitterung beruht auf Form und künstlerischen Regeln. Für eine originalgetreue Verteilung wären registrierte Fotos der einzelnen Steine nötig.
* Die nächsten [Häuser](../src/eixample.ts) stehen in acht Blöcken mit abgeschrägten Ecken. Dreißig Meter über der Straße treten die Terrassen, Treppenhäuser und Dachfenster in den Vordergrund. Die nächsten Geschosse zeigen Laibungen, Markisen, Gitter und Pflanzkästen. Fenster in der Ferne stammen aus dem Material. Die Dachsilhouette und die Tiefe der Balkone bleiben beim Wechsel der Detailstufe bestehen.

Bei den [Gewändern](../src/drapery.ts) am Ostportal folgen die Falten dem Zug an Schultern, Ellenbogen und Handgelenken. Im [Westen und Süden](../blender/witnesses.py) lenken Knie, Gürtel und Armschlingen die schweren Stoffbahnen um. Das Material bleibt behauener Stein. Die feine Schattenkarte folgt der besuchten Figurengruppe oder der nahen Platanenkrone. Ihre Projektion bleibt beim Umschauen am Modell verankert. Am Zweig liegen die Ränder der fünf Blattlappen auch in der Fernstufe an denselben Eckpunkten. Detail- und Fernstufe verwenden dieselben Blattkoordinaten. Der [Shader](../src/engine/foliage.glsl) berechnet die Adern, altersabhängige Flecken und durchscheinendes Licht aus diesen Koordinaten.

Die [äußeren Straßenzüge](../src/city.ts) bilden 246 weitere Blöcke. Dahinter folgen [Küstenviertel und Hanglagen](../src/districts.ts). Die flachen Viertel kombinieren Höfe, Märkte, Terrassendächer und Gewerbebauten. Am Hang folgen gestaffelte Gebäude dem Gelände. Eine Sonnenprojektion deckt 5,34 km Breite ab. Eine zweite, senkrechte Ansicht erfasst die Abschirmung in den Höfen unabhängig vom Sonnenstand. Für die [Teleansichten](fenstermeer.jpg) lässt sich der vertikale Bildwinkel mit dem Mausrad auf 14 Grad verkleinern. Das [Fassadenmaterial](../src/engine/exterior.glsl) filtert die horizontalen und vertikalen Fensterdetails getrennt nach ihrer Größe im Bild. Auf den nahen Straßen stehen 465 Fahrzeuge, darunter 66 Taxis. [Küstenlinie und Bergrücken](../src/horizon.ts) sind räumliche Netze. Für die Kamera gilt eine Fernbegrenzung von 9.700 m. Der Ferndunst nimmt über den Dächern mit der Entfernung zu.

Die [Fensterprüfung](../tests/window-camera.ts) fährt auf jeder Seite 13 Positionen an. Sie verfolgt jeweils acht feste Punkte knapp über und unter der waagerechten Glasleiste. Auf der Testmaschine lag die größte Helligkeitsschwankung bei 26,25 von 255 Stufen. Der Geometrietest prüft zusätzlich die freie Tiefe hinter den Fenstern und die Anzahl der Riegel. Bei hohen Luftansichten außerhalb des Turmbereichs verschiebt der Renderer die kameranahe Schnittebene, damit die Straßenfläche die darüberliegenden Wege und den Teich nicht verdeckt.

## Leistungsvergleich

Der Test **npm run bench** in [benchmark.mjs](../tests/benchmark.mjs) lädt den Produktionsbuild im Browser und schwenkt die Kamera um die Hochachse. Nach zwölf Aufwärmbildern werden pro Ort 48 Bilder erfasst. Die Zeiten umfassen den Bildwechsel und das synchrone Auslesen eines Pixels. Die Dreiecke zählen alle erfassten Zeichenaufrufe einschließlich der Reflexionen. Der JS-Heap schwankt mit der Speicherbereinigung und gibt keine Auskunft über den Grafikspeicher.

Für den Gang zur Vierung zählt der Test nur Animationsaufrufe mit Zeichenbefehlen auf dem WebGL-Canvas. Ausgelassene Aufrufe stehen unter `skipped`, ihre Dauer geht in das Intervall bis zum nächsten gezeichneten Bild ein. Die Bildrate misst die vom Renderer eingereichten Bilder. Wie viele davon der Bildschirm tatsächlich darstellt, lässt sich daraus nicht ablesen. `readyMs` misst die Zeit vom Navigationsbeginn bis zur Freigabe des Startbildschirms. Die Ausgabe enthält auch die gewählte Grafikstufe.

Diese beiden Läufe zeigen den Stand vor der Erweiterung der Stadt, Gewänder und Baumkronen. Gemessen am 13. Dezember 2026 in Chrome for Testing ohne sichtbares Fenster mit ANGLE und Direct3D 11, NVIDIA GeForce RTX 3080, 1.920 × 1.080 Pixel. Der Renderer verwirft außerhalb des Blickfelds liegende Instanzen für jede der damals fünf Schattenkarten, die Bodenreflexion und den direkten Blick getrennt.

| Schwenk | Median 1 | 95. Perzentil 1 | Median 2 | 95. Perzentil 2 | Aufrufe 1 | Dreiecke 1 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Langhaus | 23,4 ms | 26,9 ms | 25,8 ms | 43,8 ms | 776 | 15,31 Mio. |
| Portal | 25,9 ms | 28,9 ms | 25,7 ms | 27,3 ms | 1128 | 16,14 Mio. |
| Geburtsgruppe | 13,7 ms | 15,3 ms | 9,8 ms | 10,7 ms | 200 | 5,30 Mio. |
| Gesichter | 15,4 ms | 17,8 ms | 11,3 ms | 12,9 ms | 221 | 5,94 Mio. |
| Flucht | 17,2 ms | 18,7 ms | 12,4 ms | 13,6 ms | 330 | 6,79 Mio. |
| Begegnung | 13,3 ms | 15,0 ms | 9,2 ms | 10,0 ms | 231 | 3,81 Mio. |
| Passionsportal | 34,3 ms | 39,9 ms | 24,9 ms | 26,1 ms | 1530 | 22,83 Mio. |
| Glorienfassade | 39,8 ms | 45,6 ms | 26,6 ms | 28,8 ms | 1680 | 26,03 Mio. |
| Garten | 32,5 ms | 41,2 ms | 23,2 ms | 25,0 ms | 1500 | 24,25 Mio. |

Der zusätzliche Durchgang von **Hineingehen** bis zur Vierung misst den zeitlichen Abstand aufeinanderfolgender Browser-Zeichenzyklen bei ausgeschaltetem Ton, ohne synchrones Auslesen und ohne Screenshots. Beide Messungen verwenden denselben Produktionsbuild.

| Lauf | Dauer | Intervalle | Aktualisierungen pro Sekunde | 95. Perzentil | Über 50 ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1 | 28,55 s | 1960 | 68,6 | 20,9 ms | 0 |
| 2 | 28,55 s | 2747 | 96,2 | 14,0 ms | 0 |

An der Glorienfassade liegt der Median der beiden Schwenks bei 39,8 und 26,6 ms pro Bild. Die Bildzeit schwankt deutlich mit der Auslastung der Grafikkarte. Die Taktung von **requestAnimationFrame** im Testbrowser kann von den tatsächlich dargestellten Bildern abweichen. Die gemessenen Schwankungen lassen keine Zusage durchgängiger 60 Bilder pro Sekunde zu. Für die drei zusätzlichen Schwenks werden die Perspektiven und das Tageslicht der neuen Detailansichten verwendet.

[Arbeitsablauf, Bildpaare und Grenzen des Verfahrens](BILDQUALITAET.md)

Die Tabellen stammen aus einer früheren Fassung und sind für den heutigen Stand nicht neu gemessen.

## Laden und Qualitätsstufen

Bis zum ersten Bild lädt der Desktop rund 16 MB und das Handy rund 12 MB, vorher waren es 93 MB. Die Geometrie ist als Differenzen gespeichert und wird in einem eigenen Thread entpackt. Der Besuch beginnt mit halb so großen Texturen. Auf dem Desktop folgen die vollen Texturen mit weiteren 18 MB im Hintergrund. Die Skulpturen entstehen in bis zu sechs Threads gleichzeitig, die vereinfachten Fernformen erst nach dem Start.

Der Ladebalken gewichtet die Downloads mit 55 und den Aufbau der Szene mit 45 Prozent. Er läuft nie zurück und erreicht 100 erst, wenn das Bild bereitsteht.

| | Hoch | Leicht |
| --- | --- | --- |
| Bildpunkte höchstens | 8,3 Mio. | 1,5 Mio. |
| Schattenkarte | 4096 | 2048 |
| Bewegungsunschärfe | ja | nein |
| Texturen | voll | halbe Kantenlänge |

In der leichten Stufe gibt der Browser die eigenen Kopien der Formen frei, sobald die Grafikkarte sie übernommen hat. Nasser Boden spiegelt dort keine einzelnen Gebäude.

Beide Stufen verkleinern das Szenenbild, wenn die Bildzeit zu lang wird. Die leichte Stufe ist bisher nur im Browser mit nachgestelltem Handyformat geprüft, nicht auf einem echten Gerät.

## Weitere Ausbaustufen

Für weitere Arbeiten sollten die Kontaktstellen von Händen, Gewändern und Instrumenten mit Seitenfotos abgeglichen werden. Die Kronen der weiter entfernten Bäume und die Fruchtkörbe könnten mehr Variation vertragen. In den äußeren Häuserzeilen fallen wiederkehrende Fenster und Dachaufbauten auf. Ein Vergleich der Kamerafahrt unter kontrollierter GPU-Auslastung würde zeigen, wie viel Zeit für zusätzliche Details zur Verfügung steht.
