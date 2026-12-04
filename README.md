# RohrRunner – Die Baustelle wächst

Knobelspiel für Android (APK und PWA) auf Basis von [RohrRunner](https://github.com/MrK235/RohrRunner).
Du bist Kälteanlagenbauer. Ein Supermarkt wächst Bauabschnitt für Bauabschnitt, und du verlegst die Saugleitungen vom Verbund zu jeder Kühlstelle. Zu dünn heißt, die Ware wird warm. Zu dick heißt teuer, und in der Steigleitung bleibt das Öl liegen. Ziel: das perfekte Netz, besser als das Planungsbüro.

Konzept, Rechtslage und gemeinsamer Fahrplan (Rohrnetz → Maschinenraum → Inbetriebnahme & Service) stehen in [KONZEPT.md](KONZEPT.md). Stand **1.0.0**: spielbares Spiel mit **Kampagne**, Endlos-Modus, Tagesaufgabe, Profil (Ränge, Erfolge, Notenstatistik), Zoom/Verschieben und fertiger Android-APK.

## Web-App (iPhone, iPad, Android, PC)

Das Spiel läuft ohne Installation im Browser: **https://mrk235.github.io/RohrRunner_Game/**
Auf dem iPhone in **Safari** öffnen → Teilen → **„Zum Home-Bildschirm“**. Dann startet es im Vollbild mit eigenem Symbol und läuft offline. Auf Android geht das genauso über Chrome („App installieren“), alternativ die APK unten.

- **Spielstand:** liegt nur auf dem jeweiligen Gerät (localStorage des Browsers). Es gibt keinen Server und kein Konto, jede Person hat automatisch ihren eigenen Stand, beliebig viele gleichzeitig. Geräte werden nicht abgeglichen. Wer die App vom Home-Bildschirm löscht oder die Website-Daten in Safari entfernt, verliert den Stand.
- **Unterschiede zur APK:** Auf dem iPhone gibt es keine Vibration und keine Benachrichtigungen der Bereitschaft (iOS erlaubt das Web-Apps nur über einen Push-Server). Einsätze erscheinen beim Öffnen im Posteingang.
- **Veröffentlichung:** `.github/workflows/pages.yml` testet und veröffentlicht bei jedem Push auf den Standard-Branch automatisch auf GitHub Pages. Die aktuelle APK liegt dort zusätzlich als [`RohrRunner.apk`](https://mrk235.github.io/RohrRunner_Game/RohrRunner.apk).

## Android-APK

Die fertige, signierte APK gibt es als **GitHub-Release** [v1.0.0](https://github.com/MrK235/RohrRunner_Game/releases/tag/v1.0.0) und unter [`dist/RohrRunner-1.0.0.apk`](dist/RohrRunner-1.0.0.apk) (Android 7.0+, ca. 470 KB). Auf dem Handy herunterladen und installieren (dabei „Installation aus unbekannten Quellen“ für den Browser bzw. Dateimanager erlauben).

Die APK ist eine schlanke Hülle (WebView) um dieselben Dateien wie die Web-Version, mit nativer Vibration, Teilen-Dialog, Zurück-Taste und lokalen Bereitschafts-Benachrichtigungen (AlarmManager, übersteht Neustart; ab Android 13 fragt die App einmal nach der Erlaubnis). Ab 1.0 ist sie mit einem **eigenen Release-Schlüssel** signiert (RSA 4096, Alias `rohrrunner`, SHA-256 `5A:DF:8B:18:D4:EB:CC:7B:BF:1B:D4:16:9A:B5:07:9A:15:62:2C:84:8E:9B:1D:C9:A8:02:68:E5:ED:90:31:D8`). Schlüssel und Passwort liegen **nicht** im Repository. Wer eine 0.9.x-APK installiert hat, muss sie einmal deinstallieren, weil diese noch mit dem öffentlichen Debug-Schlüssel signiert war (der Spielstand geht dabei verloren). Ohne Release-Schlüssel signiert das Build-Skript mit `android/debug.keystore` (nur zum Testen).

```bash
# Voraussetzungen (Ubuntu/Debian):
apt install aapt zipalign apksigner dalvik-exchange android-sdk-platform-23 openjdk-21-jdk-headless
tools/build-apk.sh        # → dist/RohrRunner-<Version>.apk (Debug-Schlüssel)
RR_KEYSTORE=/pfad/rohrrunner-release.jks RR_KS_PASS=… tools/build-apk.sh   # Release
```

Das Skript kommt ohne Gradle und ohne vollständiges Android-SDK aus (aapt, javac, dx, zipalign, apksigner).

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
| **Steigleitung ≥ 7 m/s bei Nachtlast**: eigenes, 3–4 m langes Bauteil am Verbund (Technik im OG) und an Kellerzellen, einfach oder als **Doppelsteigleitung** | Ölrückführung, Nachtabdeckung senkt die Last; waagerecht dick, senkrecht dünn |
| **F-Gase-Verordnung**: Pluskühlung mit R513A (GWP 631), Tiefkühlung mit R448A (GWP 1387), je Verbund nur bis 40 kW | Anhang IV der Verordnung (EU) 2024/573 |
| **Pflicht-Umstieg auf CO₂-Booster**, sobald ein Verbund 40 kW erreicht (oder freiwillig früher): komplett neues Netz in K65-Hochdruckkupfer (Zoll), MT- und LT-Stufe | natürliches Kältemittel, hohe Drücke, dichtes Sauggas, viel kleinere Rohre |
| **Spielkalender** ab Q1/2027, steigende HFKW-Preise, Wartungsverbot GWP ≥ 750 ab 2032 | HFKW-Phase-down |
| **Füllmenge, t CO₂e, Leckage und Dichtheitskontrollen** in der Quartalsabrechnung | Pflichten nach CO₂-Äquivalent |
| **log p,h-Diagramm** je Verbund (kW-Anzeige antippen), Jahreszeiten Winter bis Hitzetag, COP, Druckgastemperatur, CO₂-Booster transkritisch mit optimiertem Hochdruck | Kreisprozess aus CoolProp-Tabellen |
| **Effizienzprämie aus dem Kreisprozess**: Stromersparnis durch Saugdruckanhebung bei geringem Saugverlust | gleitende Verflüssigung, Saisoneinfluss |
| **Maschinenraum**: F-Gas-Verbund mit 2–4 Verdichtern, Frequenzumrichter und Verflüssiger auslegen, Jahresdauerlinie, Lebenszykluskosten gegen das exakte Optimum; im Endlos-Markt ab Bauabschnitt 3 und als eigener Auftrag | Liefergrad, Sauggasdichte, Wärmebilanz am Verflüssiger, Taktung, N+1 |
| **Maschinenraum CO₂-Booster**: MT- und LT-Verdichtergruppe, Gaskühler, Hochdruckventil, optionaler Parallelverdichter, **Multi-Ejektor** und **Wärmerückgewinnung** (Heizbedarf des Markts, Wärmeerlös); nach dem CO₂-Umstieg und als eigener Auftrag | Mitteldrucksammler, Flashgas, transkritischer Hochdruck, Ventilkapazität ∝ √(ρ·Δp), Ejektor-Bilanz, Hochdruck-Anhebung für Heizwärme |
| **Inbetriebnahme**: Dichtheitsprüfung mit Lecksuche, Evakuieren, Befüllen am Fließbild (Sammler, Schauglas, Füllflasche), Einregeln von Verbundregler mit Abtauplan, Expansionsventil (Ventilgröße wählen: zu klein am Anschlag, zu groß am Sitz) Hochdruck sowie Lüfterregelung bzw. Gaskühler & Mitteldruck im **Leitstand** (animiertes GLT-Fließbild, Live-Simulation im Zeitraffer, Regler im laufenden Betrieb); als eigener Einsatz, nach dem Maschinenraum und im Endlos-Markt | Gasgesetz, Leitwert und Wasserdampfdruck, Tripelpunkt, zeotrope Gemische, neutrale Zone und PI-Regler, MSS, Lastspitze und Leistungspreis, Lüfterleistung ∝ n³, Druckgefälle an EEV und HD-Ventil |
| **Service**: Kundenanruf, Messkoffer (jede Messung kostet Zeit), Diagnose und Maßnahme bei 15 Störungen, davon drei am Expansionsventil (hängt zu, schließt nicht, pendelt); als Einsatz, **Tages-Störung** und Notruf im Endlos-Markt | Unterkühlung und Überhitzung deuten, Schauglas und Sammler, Filtertrockner, Hochdruckursachen, Fühler, Abtauung, Ventilplatte, Hochdruck- und Bypassventil beim CO₂-Booster |
| **Bereitschaft**: Die betreute Anlage läuft im Hintergrund weiter. Notdienst (2 h Reaktionszeit), tägliche Wartung und Energie-Checks melden sich als **Benachrichtigung** (Android-APK, lokal geplant, kein Server; nachts 21–8 Uhr Ruhe). Bonus-Rangpunkte und Bereitschafts-Serie, verpasste Einsätze brechen die Serie | Reaktionszeiten im Kälte-Notdienst, vorbeugende Wartung, Einregeln für Effizienz |
| **Offline-Bestenliste** (Top 10) und Tagesaufgaben-Verlauf im Profil | kein Server, kein Konto |
| **Kosten = Differenz der Materialwerte** | Tauschen kostet nur den Unterschied, Rückbau schreibt den Wert gut |
| **≤ 20 m/s** | Strömungsgeräusch im Verkaufsraum |
| **Brandschutzwand der Technikzentrale**, Wände, Stützen | Abschottungen und Kernbohrungen kosten |
| **Effizienzprämie** | ca. 3 % Verdichterenergie je Kelvin Saugverlust |
| **TK-Kreis ab Bauabschnitt 6** | −35 °C: dünneres Gas, größere Rohre |
| **Ereignisse**: Sortimentserweiterung, Umbau mit Totleitung, Hitzewelle | typischer Marktalltag |

**Kampagne „Vom Azubi zum Obermeister“:** Zehn handgemachte Kapitel führen durch alle drei Akte, jedes mit genau einer neuen Mechanik und Briefing samt Wissenskarten: Kühlraum (Länge, T-Stücke), Supermarkt (Druckverlust), Hinterhof (Brandschutz), Hochregallager (Steigleitung, Öl), Schlachthof (Teillast), F-Gase (40 kW), CO₂-Booster, Maschinenraum (Verdichterstufung), Inbetriebnahme (Tripelpunkt) und die Meisterprüfung (Störungssuche). Bestanden ab Note 3, bis zu drei Sterne je Kapitel, das nächste Kapitel wird frei. Gesellenbrief, Meisterbrief und „Mit Auszeichnung“ als Erfolge.

**Tagesaufgabe:** Jeden Tag ein Markt, der für alle gleich ist (Seed aus dem Datum). Abgeben, Note kassieren, Ergebnis als Emoji-Raster teilen (`❄️❄️🥵🔌`). Unbegrenzt Versuche, das beste Ergebnis zählt, Tage in Folge geben eine Serie.

**Profil:** Rangpunkte (1+ = 5 … 4 = 1, Tagesaufgabe doppelt) führen vom 🔧 Azubi über Geselle, Kälteanlagenbauer und Meister zum 👑 Obermeister. Dazu 45 Erfolge und eine Notenstatistik. Alles liegt lokal auf dem Gerät.

**Bedienung:** Zwei Finger zoomen und verschieben das Feld, bei Zoom schiebt ein Zug auf leerer Fläche. Außerdem ＋ − ⤢ am linken Rand.

**Ablauf:** Bauphase (in Ruhe planen, mit Rückgängig) → **Quartal in Betrieb nehmen** (Tag/Nacht-Simulation) → Quartalsbericht mit Abrechnung und **Planungsnote 1+ bis 6**. Die Note vergleicht die Materialkosten deines Netzes mit dem Planungsbüro. Drei Reklamationen oder ein Minus auf dem Konto beenden das Spiel. Unterwegs sammelst du **68 Wissenskarten** zur Kältetechnik.

## Physik

`data/physik.js` wird mit `npm run physik` (bzw. `node tools/generate-physik.mjs [Pfad-zu-RohrRunner]`, parallel je Kreis mit `NUR=… AUSGABE=…` und `tools/merge-physik.mjs`) aus der echten RohrRunner-Engine erzeugt:
R513A (NK, −10 °C) und R448A (TK, −35 °C) in metrischem Kupfer, R744 (MT −10 °C, LT −35 °C) in K65-Zollrohr, 10 K Überhitzung, gerade Rohre ohne Einbautenzuschlag. Für CO₂-Steigleitungen wird die Mindestgeschwindigkeit mit der Wurzel des Sauggas-Dichteverhältnisses skaliert (Spielannahme: MT 3 m/s, LT 4,5 m/s statt 7 m/s). Daraus entstehen Tabellen für Sättigungstemperaturverlust je 100 m und Gasgeschwindigkeit, abhängig von Rohrgröße und Last. Im Spiel wird doppelt-logarithmisch interpoliert. Bögen, T-Stücke und Ölsäcke gehen als äquivalente Längen (Vielfache von dᵢ) ein. Die Flüssigkeitsleitung ist nicht modelliert.

Das ist ein Spielmodell und keine Auslegung. Für echte Anlagen gilt RohrRunner selbst, und auch dort nur als Vorbemessung.

## Kreisprozess

`data/kreisprozess.js` entsteht mit `node tools/generate-kreisprozess.mjs` (parallel je Kältemittel über `MEDIUM=…`, R448A zusätzlich über `TV_VON`/`TV_BIS`, danach `tools/merge-kreisprozess.mjs`): Nassdampfglocke, Sauggaszustände, Verdichtung mit isentropem Gütegrad 0,65 (Intervallsuche über Druck und Temperatur, auch für die zeotropen Gemische), CO₂-Gaskühlerzustände bis 130 bar und MT-Verdichtung mit variabler Eintrittsüberhitzung. `src/kreisprozess.js` bilanziert daraus den F-Gas-Verbund und den CO₂-Booster (Mitteldrucksammler 35 bar, Flashgas-Bypass, Hochdruck transkritisch auf maximalen COP optimiert).

## Code

| Datei | Inhalt |
| --- | --- |
| `src/physik.js` | Interpolation der Tabellen je Kältemittel und Kreis (R513A-NK, R448A-TK, R744-NK/TK), Grenzwerte |
| `src/netz.js` | Rasternetz, Regeln, Analyse (Lasten, Verluste, Öl, Geräusch), Kosten |
| `src/referenz.js` | Planungsbüro: Steinerbaum-Heuristik + Dimensionierung |
| `src/welt.js` | Markt, Ausbaustufen, Kühlstellentypen, Ereignisse |
| `src/kampagne.js` | Kampagne: zehn Kapitel, Aufbau der Lernlevel, Sterne, Freischaltung |
| `src/wissen.js` | Wissenskarten |
| `src/spiel.js` | Spielablauf, Transaktionen, Quartalsabrechnung, Noten, Tagesaufgabe |
| `src/profil.js` | Ränge, Punkte, Erfolge, Notenstatistik, Tagesserie, Offline-Bestenliste |
| `src/maschinenraum.js` | Verbund- und Booster-Auslegung: Katalog, Jahreslastprofil, Regelung, Lebenszykluskosten, Optimum |
| `src/inbetriebnahme.js` | Inbetriebnahme: Druckprobe, Vakuummodell, Befüllen, Regelstrecken (Saugdruck, Überhitzung), Hochdruck-Kennlinie, Bewertung |
| `src/fliessbild.js` | Animiertes R&I-Fließbild (GLT-Stil): Verdichter, Lüfter, Strömung, Ventile, Messwert-Schilder |
| `src/betrieb.js` | Bereitschaft: reproduzierbare Ereignisse aus Profil-Seed und Uhrzeit, Fristen, Serie |
| `src/szene.js` | Animierte Startszene (Zahnräder, Kurbeltrieb, Kältemittelfluss) und Feier-Effekt |
| `src/service.js` | Service: Störungsbilder aus dem Kreisprozess, Messungen, Maßnahmen, Bewertung |
| `src/kreisprozess.js` / `src/diagramm.js` | Kreisprozessmodell (F-Gas-Verbund, CO₂-Booster), log p,h-Diagramm |
| `android/` | Manifest, Ressourcen, `MainActivity` (WebView-Hülle) und `Bereitschaft` (Benachrichtigungen) |
| `src/render.js` / `src/main.js` | Canvas-Darstellung, Touch-Eingabe, Oberfläche |

```bash
npm test             # Logik-Tests (node:test)
```
