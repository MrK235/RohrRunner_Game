# RohrRunner – Die Baustelle wächst

Knobelspiel für Android (zunächst als PWA) auf Basis von [RohrRunner](https://github.com/MrK235/RohrRunner).
Du bist Kälteanlagenbauer. Ein Supermarkt wächst Bauabschnitt für Bauabschnitt, und du verlegst die Saugleitungen vom Verbund zu jeder Kühlstelle. Zu dünn heißt, die Ware wird warm. Zu dick heißt teuer, und in der Steigleitung bleibt das Öl liegen. Ziel: das perfekte Netz, besser als das Planungsbüro.

Das Gesamtkonzept steht in [KONZEPT.md](KONZEPT.md). Dieser Stand ist der **Phase-0/1-Prototyp des Endlos-Modus**.

## Spielen

```bash
npm run serve        # http://127.0.0.1:4180
```

Ohne Server geht es auch: `index.html` direkt im Browser öffnen. Alle Skripte sind klassische Dateien ohne Build-Schritt.
Auf dem Android-Handy: den Server mit `HOST=0.0.0.0 npm run serve` im WLAN freigeben, die Seite in Chrome öffnen und **„Zum Startbildschirm hinzufügen“** wählen. Das Spiel läuft dann im Vollbild und offline. Der native Tauri-Android-Build folgt in Phase 2.

## Spielprinzip

| Element | Kältetechnik dahinter |
| --- | --- |
| **Verlegen** im 2-m-Raster, rechtwinklig, T-Stücke, keine Kreuze, keine Ringe | Saugleitungsnetze werden als Baum verlegt, Abzweige als T-Stück |
| **Dimension** 12–76 mm Kupfer, Preise inkl. Isolierung | cupromed/cuprofrio-Reihe aus dem RohrRunner-Katalog |
| **Saugverlust ≤ 2 K** je Kühlstelle | Druckverlust als Sättigungstemperaturabfall |
| **Steigleitung ≥ 7 m/s bei Nachtlast** | Ölrückführung, Nachtabdeckung senkt die Last |
| **≤ 20 m/s** | Strömungsgeräusch im Verkaufsraum |
| **Brandschutzwand der Technikzentrale**, Wände, Stützen | Abschottungen und Kernbohrungen kosten |
| **Effizienzprämie** | ca. 3 % Verdichterenergie je Kelvin Saugverlust |
| **TK-Kreis ab Bauabschnitt 6** | −35 °C: dünneres Gas, größere Rohre |
| **Ereignisse**: Sortimentserweiterung, Umbau mit Totleitung, Hitzewelle | typischer Marktalltag |

**Ablauf:** Bauphase (in Ruhe planen, mit Rückgängig) → **Quartal in Betrieb nehmen** (Tag/Nacht-Simulation) → Quartalsbericht mit Abrechnung und **Planungsnote 1+ bis 6**. Die Note vergleicht die Materialkosten deines Netzes mit dem Planungsbüro. Drei Reklamationen oder ein Minus auf dem Konto beenden das Spiel. Unterwegs sammelst du **18 Wissenskarten** zur Kältetechnik.

## Physik

`data/physik.js` wird mit `npm run physik` (bzw. `node tools/generate-physik.mjs [Pfad-zu-RohrRunner]`) aus der echten RohrRunner-Engine erzeugt:
R448A, NK −10 °C / TK −35 °C Verdampfung, 40 °C Verflüssigung, 10 K Überhitzung, gerade Kupferrohre ohne Einbautenzuschlag. Daraus entstehen Tabellen für Sättigungstemperaturverlust je 100 m und Gasgeschwindigkeit, abhängig von Rohrgröße und Last. Im Spiel wird doppelt-logarithmisch interpoliert. Bögen, T-Stücke und Ölsäcke gehen als äquivalente Längen (Vielfache von dᵢ) ein. Die Flüssigkeitsleitung ist nicht modelliert.

Das ist ein Spielmodell und keine Auslegung. Für echte Anlagen gilt RohrRunner selbst, und auch dort nur als Vorbemessung.

## Code

| Datei | Inhalt |
| --- | --- |
| `src/physik.js` | Interpolation der Tabellen, Grenzwerte |
| `src/netz.js` | Rasternetz, Regeln, Analyse (Lasten, Verluste, Öl, Geräusch), Kosten |
| `src/referenz.js` | Planungsbüro: Steinerbaum-Heuristik + Dimensionierung |
| `src/welt.js` | Markt, Ausbaustufen, Kühlstellentypen, Ereignisse |
| `src/wissen.js` | Wissenskarten |
| `src/spiel.js` | Spielablauf, Transaktionen, Quartalsabrechnung, Noten |
| `src/render.js` / `src/main.js` | Canvas-Darstellung, Touch-Eingabe, Oberfläche |

```bash
npm test             # Logik-Tests (node:test)
```
