# RohrRunner – Gesamtkonzept

> Einziges Konzeptdokument des Spiels (zusammengeführt am 02.12.2026 aus dem ursprünglichen Spielkonzept und der Ausbaustufe „Maschinenraum“). Stand des Spiels: **Version 1.0.0**.
>
> RohrRunner ist ein Knobelspiel für Android (APK über GitHub und PWA), abgeleitet vom Fachprogramm RohrRunner. Es ist ein Spielmodell zum Lernen und Knobeln, keine Auslegung und keine Anleitung für echte Arbeiten an Kälteanlagen.

---

## 1. Leitbild

- **Perfektionismus statt Hektik:** Man plant in Ruhe, sieht das Ergebnis im Betrieb und will es beim nächsten Mal besser machen. Die Note wird am Planungsbüro gemessen.
- **Echte Kältetechnik als Spielregel:** Druckverlust in Kelvin, Ölrückführung, F-Gase-Verordnung und CO₂ sind keine Dekoration. Sie erzeugen die Zielkonflikte, aus denen die Knobelei entsteht. Die Physik stammt aus der RohrRunner-Engine (CoolProp).
- **Ein Markt, eine Karriere:** Derselbe Supermarkt wächst vom ersten Kühlregal bis zum CO₂-Booster mit Wärmerückgewinnung. Fehler von früher wirken später nach.
- **Spielspaß zuerst, aber immer technisch korrekt:** Es soll sich nie nach Arbeit anfühlen. Was das Spiel zeigt und rechnet, muss trotzdem stimmen: echte Stoffwerte, echte Zusammenhänge, keine erfundene Physik. Wo vereinfacht wird, ist es eine benannte Spielannahme (Abschnitt 3.5).
- **Lernen nebenbei:** Wissenskarten, Messwerte und Erklärungen machen das Spiel auch für Azubis brauchbar, ohne dass es nach Unterricht schmeckt.
- **Kostenlos und offline:** kein Geld, keine Werbung, kein Server. Ranglisten und Fortschritt liegen auf dem Gerät.

---

## 2. Die Kälte-Karriere in drei Akten

| Akt | Modus | Was der Spieler tut | Status |
| --- | --- | --- | --- |
| I | **Rohrnetz** | Saugleitungen verlegen und dimensionieren, F-Gas-Verbund bis zum CO₂-Umstieg | ✅ spielbar (Endlos-Modus, Tagesaufgabe) |
| II | **Maschinenraum** | Verbund bzw. Booster auslegen: Verdichter, Gaskühler, Ventile, Wärmeübertrager, später Schaltschema. **Im Endlos-Markt und eigenständig spielbar.** | ✅ spielbar: F-Gas-Verbund (0.6) und CO₂-Booster (0.7) |
| III | **Inbetriebnahme & Service** | Druckprobe, evakuieren, befüllen, einregeln; Störungen finden | ✅ Inbetriebnahme (0.8) und Service (0.9) spielbar |

Die Akte greifen ineinander:
- Der Endlos-Markt liefert das **Lastprofil** für den Maschinenraum (NK/TK, Tag/Nacht, Abtauung).
- Der **Saugleitungsverlust** aus dem Rohrnetz senkt den Saugdruck am Verbund, und das kostet Energie.
- Wie gut der Verbund ausgelegt ist, entscheidet, wie dankbar oder zickig die Anlage bei der Inbetriebnahme ist.

---

## 3. Akt I – Rohrnetz (umgesetzt)

### 3.1 Das Spannungsfeld

| Großes Rohr | Kleines Rohr |
| --- | --- |
| wenig Druckverlust ✅ | viel Druckverlust ❌ |
| teuer ❌ | billig ✅ |
| in der Steigleitung zu langsam, **das Öl kommt nicht zurück** ❌ | Öl wird mitgerissen ✅ |

Dazu kommt die Geometrie: das kürzeste rechtwinklige Netz mit klug gesetzten T-Stücken (ein rechtwinkliger Steinerbaum, NP-schwer zu perfektionieren).

### 3.2 Spielablauf

1. **Bauphase:** Leitungen im 2-m-Raster ziehen, Rohrgrößen wählen, Steigleitungen festlegen. Rückgängig und Neustart sind möglich, ebenso Messwerte zu jeder Kühlstelle, Strecke und Steigleitung.
2. **Quartal in Betrieb nehmen:** Tag/Nacht-Simulation mit Gasströmung, Frost, Öltropfen und warmen Kühlstellen.
3. **Quartalsbericht:**
   - Abrechnung: Wartungsvertrag, Effizienzprämie, Fixkosten, Kältemittel, Dichtheitskontrolle, Strafen
   - **Planungsnote 1+ bis 6** gegen das Planungsbüro
   - Rangpunkte, Erfolge, Wissenskarten

### 3.3 Regeln

| Regel | Wert im Spiel | Kältetechnik dahinter |
| --- | --- | --- |
| Saugverlust je Kühlstelle | ≤ 2 K | Sättigungstemperaturabfall in der Saugleitung |
| Steigleitung bei Nachtlast | ≥ 7 m/s (HFKW/HFO), CO₂ ≈ 3 m/s MT / 4,5 m/s LT | Ölrückführung; Nachtabdeckung senkt die Last. CO₂-Wert ist eine Spielannahme (Dichtekriterium). |
| Strömungsgeräusch | ≤ 20 m/s | Beschwerden im Verkaufsraum |
| Steigleitung | eigenes 3–4-m-Bauteil, einfach oder als **Doppelsteigleitung** | waagerecht dick, senkrecht dünn |
| Kosten | Differenz der Materialwerte (neu − alt) | Tausch kostet nur den Unterschied |
| Brandschutz, Wände, Stützen | Durchbrüche kosten, Stützen sperren | Abschottungen, Kernbohrungen |
| Baum, T-Stücke, keine Kreuze, keine Totleitungen | Spielregeln | Ölführung, Totleitungen sammeln Öl |

### 3.4 F-Gase-Verordnung im Endlos-Modus (umgesetzt in 0.4.0)

| Element | Umsetzung |
| --- | --- |
| Kältemittel | NK-Verbund **R513A** (GWP 631), TK-Verbund **R448A** (GWP 1387), Kupfer metrisch |
| 40-kW-Grenze **je Verbund** | Anzeige je Verbund, ab 80 % Vorwarnung im Briefing |
| Pflicht-Umstieg | Erreicht ein Verbund 40 kW, ersetzt ein **CO₂-Booster** beide Verbunde (NK → MT, TK → LT). Das alte Netz kommt raus (Altkupfer zum Schrottwert), der Bauherr zahlt die Neuanlage. Neues Netz in **K65-Hochdruckkupfer** (Zoll), die alte Trasse dient als Vorlage. In Simulationen kam der Umstieg je nach Spiel in Bauabschnitt 9–13, also 2029. |
| Freiwilliger Umstieg | im Verbund-Fenster, Erfolg „Zukunftssicher“ |
| Spielkalender | Bauabschnitt 1 = Q1/2027, HFKW-Preise steigen jährlich, ab 2032 Wartungsverbot GWP ≥ 750 (R448A nur als Recyclingware) |
| Füllmenge | geschätzt aus kW und Trassenlänge → t CO₂e → Leckage-Nachfüllung und Dichtheitskontrollen je Quartal |
| Tagesaufgabe | jeder dritte Tag ein CO₂-Markt |
| Kaskade | **nur Lernthema** (Wissenskarte), nicht baubar |

### 3.4b Kreisprozess und Jahreszeiten (umgesetzt in 0.5.0)

| Element | Umsetzung |
| --- | --- |
| log p,h-Diagramm | im Verbund-Fenster (kW-Anzeige antippen): Nassdampfglocke, kritischer Punkt, Kreisprozess mit nummerierten Punkten, Saugleitung gelb hervorgehoben |
| Stoffwerte | vorberechnet aus CoolProp (`tools/generate-kreisprozess.mjs`): Glocke, Sauggaszustände, Verdichtung mit isentropem Gütegrad 0,65, CO₂-Gaskühler bis 130 bar, Mitteldrucksammler 35 bar |
| F-Gas-Verbund | gleitende Verflüssigung (Außenluft + 10 K, mindestens 25 °C), 3 K Unterkühlung, 10 K Überhitzung am Verdichter, 5 K am Verdampfer |
| CO₂-Booster | LT-Verdichter auf MT-Druck, Mischung mit Flashgas, MT-Verdichter mit tatsächlicher Eintrittsüberhitzung; unterkritisch bis 26 °C Gaskühleraustritt, darüber transkritisch mit **numerisch optimiertem Hochdruck** |
| Jahreszeiten | Quartal = Jahreszeit (Winter 3 °C, Frühling 13 °C, Sommer 19 °C, Herbst 9 °C), Hitzewelle 34 °C |
| Effizienzprämie | physikalisch: Stromkosten mit tatsächlichem Saugdruck minus Stromkosten bei Saugdruckanhebung um die eingesparten Kelvin (statt 3-%-Faustregel) |
| Offline-Bestenliste | Top 10 der Endlos-Spiele (Bauabschnitt, Kontostand, Notenschnitt), Verlauf der Tagesaufgaben |

### 3.5 Bekannte Schwächen von Akt I

- Das Wartungsverbot 2032 wird im Endlos-Modus selten erlebt, weil der Umstieg meist schon 2029 kommt.
- Maschinenraum: Katalogdaten und Preise sind fiktiv; Schadraum 4 %, Polytropenexponent 1,1, Taktungsmodell, Umrichterverlust 3 %, Taktzuschlag 2 %, Wartung 150 €/Verdichter und Jahr, Mangelstrafe 2 €/kWh, N+1-Anteil 75 % sind Spielannahmen.
- Die Füllmenge, die Leckrate von 2,5 %/Quartal, die Prüfintervalle, die Kältemittelpreise, die CO₂-Mindestgeschwindigkeit in Steigleitungen, die Jahreszeiten-Temperaturen, der Gütegrad 0,65 und die festen Überhitzungen/Unterkühlungen sind Spielannahmen. Vor einem Einsatz als Lernmittel müssen sie fachlich und gegen den Verordnungstext geprüft werden (Abschnitt 10).
- Die Flüssigkeitsleitung ist nicht modelliert.
- Die Fläche wächst nur bis zur letzten Ausbaustufe (Bauabschnitt 12). Ist sie voll, kommen nur noch Lasterhöhungen und Umbauten. Ab wann das Spiel dadurch unlösbar oder eintönig wird, ist noch nicht gemessen.

---

## 4. Spielmodi

| Modus | Inhalt | Status |
| --- | --- | --- |
| **Endlos „Die Baustelle wächst“** | Markt wächst Quartal für Quartal: neue Kühlstellen, Ausbaustufen, Lasterhöhung, Umzug, Hitzewelle, Tiefkühlung, CO₂-Umstieg. Ende bei 3 Reklamationen oder Insolvenz. | ✅ |
| **Tagesaufgabe** | täglich ein Markt für alle (Seed aus dem Datum), unbegrenzte Versuche, bestes Ergebnis zählt, Serie, Emoji-Ergebnis zum Teilen | ✅ |
| **Kampagne „Vom Azubi zum Obermeister“** | handgemachte Lernlevel, je Kapitel **eine** neue Mechanik, führt auch in Akt II und III ein | ✅ 1.0 |
| **Service-Einsätze** | Störungssuche als Tagesaufgabe (Akt III) | ✅ 0.9 |
| **Monteur-Run** (Roguelite) | mehrere Baustellen am Stück mit Perks und Zufallsereignissen | 💭 optional, nach 1.0 |

Kapitel der Kampagne (aktualisiert):
1. Kühlraum: Länge und T-Stücke
2. Supermarkt: Dimensionen und Druckverlust
3. Hinterhof: Hindernisse und Brandschutz
4. Hochregallager: Steigleitung und Öl, Doppelsteigleitung
5. Schlachthof: Teillast und Gleichzeitigkeit
6. F-Gase: R513A/R448A und die 40-kW-Grenze
7. CO₂-Booster
8. Maschinenraum: Verdichterstufung
9. Inbetriebnahme: Tripelpunkt
10. Meisterprüfung: Störungssuche (Service)

Umsetzung in 1.0 (`src/kampagne.js`): Kapitel 1–7 sind feste Märkte mit platzierten Kühlstellen, Hindernissen und Kellerzellen. Sie werden wie die Tagesaufgabe gegen das Planungsbüro benotet, mit Budget = 1,6 × Referenz. Kapitel 8–10 öffnen einen festen Maschinenraum-Auftrag, eine Inbetriebnahme bzw. einen Service-Einsatz. Jedes Kapitel hat ein Briefing mit Ziel und Wissenskarten. Bestanden ist es ab Note 3: Note 1/1+ gibt ★★★, Note 2 ★★, Note 3 ★. Danach wird das nächste Kapitel frei. Rangpunkte gibt es nur für Verbesserungen, dazu die Erfolge Gesellenbrief (Akt I), Meisterbrief (alle Kapitel) und Mit Auszeichnung (30 Sterne). Ein Glykol-Kapitel (Rechenzentrum) bleibt optional.

---

## 5. Akt II – Maschinenraum

### 5.0 Umgesetzt in 0.6.0 (Maschinenraum I, F-Gas-Verbund)

| Element | Umsetzung |
| --- | --- |
| Rack | 2–4 Verdichter (Verbund = mindestens zwei parallele Verdichter), Katalog KV 5 bis KV 52 (5,5–52 m³/h), höchstens ein Frequenzumrichter (30–70 Hz) |
| Verdichterleistung | Hubvolumen × Liefergrad λ = 1 − c·(π^(1/n) − 1) × Sauggasdichte × Kälte je kg (Kreisprozess aus CoolProp) |
| Verflüssiger | 5 Größen; Verflüssigung aus Wärmebilanz (Kälte + Verdichterarbeit) und Nennleistung bei 10 K, mindestens 25 °C |
| Jahreslastprofil | 4 Jahreszeiten × Tag/Nacht + 240 Hitzestunden, als **Jahresdauerlinie** dargestellt |
| Regelung | Festverdichter in Stufen, FU füllt die Lücken; Taktung N = 4·N0·x·(1−x)·(Stufe/(0,25·Q)), Grenze 8 Starts/h |
| Bewertung | Lebenszykluskosten 10 Jahre (Investition, Strom, Wartung, Risiken: Mangel, Verschleiß, N+1); Note nach Mehrkosten gegenüber dem **exakten Optimum** (das Planungsbüro probiert alle Kombinationen) im Verhältnis zur Investition |
| Endlos-Markt | ab Bauabschnitt 3 (Verbund-Fenster), sonst baut das Planungsbüro; Umbau kostet die Investitionsdifferenz; im Quartal 50 % der Energieersparnis gegenüber dem Planungsbüro, Leistungsmangel = Warenverlust (max. 2.500 €) + Reklamation; Warnung bei zu kleinem Verbund nach Lasterhöhung |
| Eigenständig | „Maschinenraum-Auftrag“ im Hauptmenü: zufälliger Markt (NK R513A oder TK R448A, < 40 kW), Standort, ggf. N+1-Forderung; Ergebnis mit Auflösung des Optimums, Rangpunkte ab Note 2 je Auftrag einmal |
| Inhalte | 7 Wissenskarten (Verdichter/Liefergrad, Frequenzumrichter, Schaltspiele, Verflüssigergröße, N+1, Lebenszykluskosten, Jahresdauerlinie), 4 Erfolge (Sachkunde Kälte, Meisterbrief Maschinenraum, Klassisch gestuft, Ausfallsicher) |

### 5.0b Umgesetzt in 0.7.0 (Maschinenraum II, CO₂-Booster)

| Element | Umsetzung |
| --- | --- |
| Rack | MT-Gruppe (2–4 Verdichter CT, 1,6–15 m³/h) und LT-Gruppe (1–3 Verdichter CL, 1,2–7 m³/h), je höchstens ein FU; optional ein **Parallelverdichter** CP (2,4–8,6 m³/h) auf Mitteldruck |
| Kreisprozess | LT fördert in die MT-Saugseite, Mitteldrucksammler 35 bar, Flashgas über FGBV gedrosselt oder vom Parallelverdichter abgesaugt; Hochdruck je Betriebspunkt numerisch auf maximalen COP optimiert; Sauggasdichten aus CoolProp |
| Gaskühler | 6 Größen (40–220 kW Nennleistung bei 3 K Grädigkeit); Austrittstemperatur t_GK = t_außen + 3 K · Q_ab / Q_nenn, unter 31 °C unterkritisch mit Verflüssigung |
| Hochdruckventil | 5 Größen (0,15–1,2 kg/s Nennmassenstrom bei 90 bar / 35 °C → 35 bar); Kapazität skaliert mit √(ρ·Δp), deshalb wird das Ventil im **Winter** knapp (geringe Druckdifferenz), nicht am Hitzetag |
| Parallelverdichter | läuft mit eigenem FU 30–70 Hz; außerhalb des Bereichs übernimmt das FGBV. Spart je nach Jahreszeit ca. 4 % (Winter) bis 10 % (Hitzetag) Strom |
| Bewertung | wie 0.6: Lebenszykluskosten 10 Jahre gegen das Optimum des Planungsbüros (je Gaskühler und Parallelverdichter-Variante werden MT- und LT-Gruppe getrennt optimiert, dazu das kleinste gültige HPV); zusätzlich Hochdruck- und Druckgastemperaturgrenzen, HPV-Auslastung |
| Start | Kollegenvorschlag (je Verdichter eine Größe kleiner, Gaskühler eine Nummer kleiner, ohne Parallelverdichter), den man kritisch prüfen muss |
| Endlos-Markt | nach dem CO₂-Umstieg im Verbund-Fenster („Booster auslegen“), Quartalsabrechnung wie beim F-Gas-Verbund |
| Eigenständig | Maschinenraum-Auftrag würfelt zu 40 % einen Booster-Markt (MT + LT) |
| Inhalte | 3 Wissenskarten (Gaskühler, Hochdruckventil, Parallelverdichter), 3 Erfolge (CO₂-Hochdruck-Schein, Meisterbrief Booster, Parallel-Profi) |
| Annahmen | Katalog, Preise (Grundausstattung 6.000 €, Wartung 220 € je Verdichter und Jahr) und Ventilkennwerte sind fiktiv und plausibel, keine Herstellerdaten |



### 5.1 Systemstufen

| Stufe | System | Wann | Neue Kältetechnik |
| --- | --- | --- | --- |
| 1 | **R513A-Verbund NK** | NK < 40 kW | Verdichterstufung, Saugdruckregelung, Verflüssiger, Sammler, Ölmanagement |
| 2 | **R448A-Verbund TK** | TK < 40 kW | zweites Saugdruckniveau, Unterkühlung, Druckgastemperatur |
| 3 | **CO₂-Booster transkritisch** | ab 40 kW (Pflicht) oder freiwillig | LT fördert in MT-Saugseite, Gaskühler, Hochdruckregelventil (HPV), Mitteldrucksammler, Flashgas-Bypassventil (FGBV) |
| 4 | **Booster + Parallelverdichter** | Ausbau | Flashgas auf Mitteldruck absaugen statt drosseln |
| 5 | **Booster + Ejektor + Wärmerückgewinnung** | Endausbau | Entspannungsenergie nutzen, WRG über Plattenwärmeübertrager |

Die Kaskade bleibt Lernthema (Wissenskarte), keine baubare Stufe.

### 5.2 Spielablauf eines Maschinenraum-Auftrags

1. **Auftrag:**
   - Lastprofil aus dem eigenen Markt
   - Standort/Klimazone: Der Sommer entscheidet über den transkritischen Betrieb.
   - Budget
   - Wünsche des Betreibers: N+1-Redundanz, Wärmerückgewinnung, Geräuschgrenze, Platz
2. **Auslegen:**
   - Verdichteranzahl und -größe, Stufung gegen die Lastkurve (Treppenkurve sichtbar), Frequenzumrichter für die Grundlast
   - Verflüssiger bzw. Gaskühler, Sammler, Ventile
3. **Optional, später: Schaltschema-Puzzle** auf einem R&I-Raster mit typisierten Anschlüssen. Die Prüfung lehrt, z. B.: „Hinter Verdichter 2 fehlt ein Rückschlagventil.“ Für Einsteiger gibt es einen Assistenten mit Vorlagen.
4. **Jahressimulation im Zeitraffer** (≈ 20 s für ein Jahr) mit wanderndem **log p,h-Diagramm**. Im Sommer klettert der CO₂-Prozess über den kritischen Punkt (31 °C / 73,8 bar).
5. **Bewertung:**
   - Investition, Jahresstrom bzw. Jahresarbeitszahl
   - WRG-Erlös
   - Ausfall und Warenverlust
   - Schaltspiele
   - Ölbilanz
   - Klimawirkung (t CO₂e)
   - Sicherheit (Abblasen = harter Fehlschlag)
   - Planungsnote gegen eine Referenzauslegung

### 5.3 Komponenten (fiktive Hersteller, plausible Daten)

| Gruppe | Zielkonflikt |
| --- | --- |
| Verdichter (Hubkolben, Leistungsklassen, mit/ohne Frequenzumrichter) | Wenige große Verdichter sind billig, aber grob gestuft und schalten oft. Ein FU-Verdichter regelt ruhig, ist aber teuer. CO₂ hat eine Grenze für die Druckgastemperatur. |
| Gaskühler/Verflüssiger, EC-Lüfter, Adiabatik | Größer heißt niedrigerer Hochdruck und besserer COP, aber teurer. Adiabatik ist ein Sommer-Joker mit Wasserverbrauch. |
| HPV, FGBV bzw. Parallelverdichter | zu klein: Leistungsmangel; zu groß: unruhige Regelung. Das Ventil ist billig, der Parallelverdichter spart Energie. |
| Mitteldrucksammler (Volumen, PS) | Puffer für die Füllmenge gegen den Stillstandsdruck (≈ 72 bar bei 30 °C) |
| Expansionsventil thermostatisch / elektronisch | Ein EEV erlaubt bessere Saugdrücke, braucht aber gute Parameter (Akt III). |
| Ölmanagement | Fehlt es, kommt der Ölmangel. Das ist die Brücke zu Akt I. |
| Plattenwärmeübertrager (WRG Heizung/Brauchwasser, Unterkühler) | WRG bringt Erlös, verlangt aber höheren Hochdruck. |
| Armaturen & Sicherheit | Pflichtteile bringen keine Punkte, aber ihr Fehlen kostet viele. |

Verdichterdaten über das 10-Koeffizienten-Polynom mit **erfundenen, plausiblen Koeffizienten**, ohne echte Herstellernamen.

---

## 6. Akt III – Inbetriebnahme & Service (umgesetzt in 0.8.0 und 0.9.0)

### 6.0 Umgesetzt in 0.8.0 (Inbetriebnahme)

Vier Stationen, jede in ein bis zwei Minuten spielbar. Spielzeit läuft als Uhr mit, bewertet wird gegen den besten Weg.

| Station | Was der Spieler tut | Kältetechnik dahinter |
| --- | --- | --- |
| 🧪 Dichtheitsprüfung | Prüfgas wählen (Stickstoff, Formiergas 95/5; Druckluft und Sauerstoff sind Fallen), Prüfdruck nach den Typenschildern (≤ kleinstes PS), 24 h halten, Entscheidung „dicht oder Leck“; Lecksuche mit Kugelhähnen (1-h-Halteprüfungen, Halbierungsverfahren) und Lecksuchspray bzw. H₂-Schnüffler | Gasgesetz p/T = konstant mit **Absolutdruck**, Temperaturkorrektur über Nacht |
| 🌀 Evakuieren | Ausrüstung wählen (Pumpe, Schlauch ¼″/⅜″, Ventileinsätze, ein-/beidseitig), Pumpe laufen lassen (log. Vakuumkurve), Anlage beheizen, Haltetest deuten: trocken, Feuchte, Schlauchanschluss oder Leck | Leitwert laminar + molekular, Ventileinsatz als Engstelle, Wasserdampfdruck (Magnus) als Plateau, Desorption gebundener Feuchte, Leck = linearer Anstieg |
| 🧴 Befüllen | Flasche gasförmig/flüssig, Anschluss Sammler/Saugseite, in Schritten füllen, Verbund starten, auf die nachlaufende Sammleranzeige warten, Ziel 30–50 % | CO₂-Tripelpunkt 5,2 bar (Trockeneis), R448A zeotrop (nur flüssig), Flüssigkeitsschlag, F-Gas-Pflichten aus der Füllmenge |
| 🎛️ Einregeln | 24-h-Probelauf des Verbundreglers (Sollwert, neutrale Zone, Stufenverzögerung, PI des FU), 2-h-Probelauf der Überhitzungsregelung (Sollwert, Kp, Tn), beim Booster die Hochdruck-Kennlinie in drei Stützpunkten mit log p,h-Diagramm | Saugseite als Speicher mit Totzeit, Thermostat-Kühlstellen mit Abtauung, Stufen mit Mindeststillstand, Niederdruck-Sicherheitskette; EEV mit Totzeit und minimaler stabiler Überhitzung; COP-optimaler Hochdruck aus dem Kreisprozess |

| Element | Umsetzung |
| --- | --- |
| Bewertung | Punkte je Station (Druckprobe, Evakuieren, Befüllen je 20 %, Einregeln 40 %), Gesamtnote 1+ bis 6. Einregeln gegen das Planungsbüro (Koordinatensuche bzw. Rastersuche), bewertet über Betriebskosten je Tag (Strom, Starts, Ware, Niederdruckstörungen) |
| Zugang | Hauptmenü „Inbetriebnahme-Einsatz“ (Planungsbüro-Auslegung), nach jedem gültigen Maschinenraum-Auftrag („Diese Anlage in Betrieb nehmen“), im Endlos-Markt im Verbund-Fenster nach jedem Umbau (Prämie bis 1.200 €) |
| Ergebnis | Inbetriebnahmeprotokoll mit Prüfdruck, Füllmenge, t CO₂e, Intervall der Dichtheitskontrolle, Sollwert; teilbar als Emoji-Zeile |
| Inhalte | 11 Wissenskarten (Dichtheitsprüfung, Lecksuche, Evakuieren, Feuchte, Tripelpunkt, zeotrope Gemische, Sammlerstand, neutrale Zone, PI-Regler, MSS, Hochdruck-Kennlinie), 6 Erfolge (Inbetriebnehmer, Leckjäger, Über dem Tripelpunkt, Knochentrocken, Regelkünstler, Abnahme ohne Mängel) |
| Annahmen | Typenschilder, Leckgrößen, Volumen, Füllmengen, Zeiten und Reglermodelle sind plausible Spielannahmen. Prüfdrücke und -verfahren regelt in der Praxis die EN 378-2 bzw. die Herstellervorgabe. Das Spiel ersetzt keine Unterweisung |
| Nebenbei behoben | Planungsbüro fand für sehr große Booster-Märkte keine Auslegung (Absturz bei etwa 5 % der Booster-Aufträge): neues Hochdruckventil HPV 120 und Gaskühler GK 220, dazu ein Rückfall auf die Auslegung mit dem geringsten Mangel |

Bewusst weggelassen: eine eigene Station „Verflüssigungsdruck-Untergrenze“ beim F-Gas-Verbund. Mit elektronischen Expansionsventilen gewinnt dort fast immer der kleinste Wert, das wäre kein Knobeln.

### 6.1 Umgesetzt in 0.9.0 (Service)

Ein Störungseinsatz ist ein Diagnose-Knobel in zwei bis drei Minuten: Der Kunde ruft an, du misst, stellst die Diagnose und wählst die Maßnahme.

| Element | Umsetzung |
| --- | --- |
| Anruf | Fünf Anrufgruppen (mehrere Kühlstellen warm, eine Kühlstelle warm, Hochdruckstörung, Geräusche, Mitteldruck-Alarm). Mehrere Störungen teilen sich einen Anruf, also erst messen, dann tauschen. |
| Messkoffer | 14 Messungen mit Zeitkosten: Störmeldespeicher, Manometer (Druck mit Sättigungstemperatur), Kühlstellentemperaturen, Schauglas mit Feuchteindikator, Sammlerstand, Anlegefühler vor/nach Filtertrockner (Unterkühlung), Sauggasüberhitzung, Druckgastemperaturen, Stromzange, Hoch-/Mitteldruckregler (Booster), Dach, sowie je Kühlstelle Regler, Anlegefühler und Verdampfer. Zu jedem Wert steht klein, was normal wäre. |
| 15 Störungen | Expansionsventil hängt zu, Expansionsventil schließt nicht, Überhitzungsregler pendelt, Kältemittelmangel, Filtertrockner zugesetzt, Feuchte, Verflüssiger/Gaskühler verschmutzt, Lüfter ausgefallen, Überfüllung (F-Gas-Verbund), Fühler lose, Abtauheizung defekt, Verbundregler zu nervös, Ventilplatte undicht, Hochdruckventil klemmt und Flashgas-Bypassventil klemmt (Booster). Hochdruckstörungen nur an warmen Tagen, weil sie im Winter physikalisch kaum auffallen. |
| Physik | Drücke, Verflüssigung, Druckgastemperatur, Hochdruck-Kennlinie und COP aus dem Kreisprozessmodell. Die Störung verändert die Eingangsgrößen (Verflüssigungstemperatur, Gaskühleraustritt, Hochdruck über der Kennlinie, Saugtemperatur), nicht die Anzeige. |
| Maßnahmen | 13 Maßnahmen mit Zeit und Teilekosten, darunter Fallen: „nur nachfüllen“ (die F-Gas-Verordnung verlangt die Leckreparatur), „Expansionsventil tauschen“ (das Ventil reagiert nur auf seinen Fühler) |
| Bewertung | Messzeit gegen den kürzesten aussagekräftigen Messweg, je Fehltausch −25 Punkte, Note 1+ bis 6, Erklärung „Woran man es erkennt“ |
| Zugang | Hauptmenü „Service-Einsatz“ (zufällig), **Tages-Störung** (für alle gleich, Rangpunkte doppelt, eigene Serie), im Endlos-Markt ab Bauabschnitt 4 als Notruf (35 % je Bauabschnitt, Prämie bis 840 €, sonst Fremdfirma −600 € zum Quartalsende) |
| Inhalte | 9 Wissenskarten (Diagnose, Filtertrockner, Feuchteindikator, Hochdruck-Ursachen, Fühler, Abtauung, Ventilplatte, Ejektor, Wärmerückgewinnung), 5 Erfolge (Notdienst, Spürnase, CO₂-Kundendienst, Alles schon gesehen, Bereitschaftswoche) |

Seit 0.9.4 sind Ejektor und Wärmerückgewinnung auch auslegbare Booster-Optionen im Maschinenraum. Der Kreisprozess bilanziert die Ejektor-Saugleistung (Wirkungsgrad 0,25, Treibstrom ∝ √(ρ·Δp) wie beim Hochdruckventil) und die Wärme zwischen Druckgas und 30 °C Heizungsrücklauf; der Markt hat einen Heizwärmebedarf nach Außentemperatur. Vereinfachung: Der Ejektor wirkt nur bei mindestens 20 bar Druckgefälle und überflutet dann die MT-Verdampfer (+2 K).

### 6.2 Weitere Ideen (nicht umgesetzt)

**Inbetriebnahme Schritt für Schritt:**
1. Druckprobe mit Stickstoff, Lecksuche
2. Evakuieren mit Haltezeit
3. **Befüllen mit CO₂:** zuerst gasförmig bis über den Tripelpunkt (5,2 bar), sonst entsteht Trockeneis
4. Sicherheitskette prüfen
5. Einregeln
6. **Inbetriebnahmeprotokoll** als teilbares Ergebnis

**Einregeln am Verbundregler** (Live-Simulation):

| Regelkreis | Parameter | Fehlbild bei falscher Einstellung |
| --- | --- | --- |
| Saugdruck MT/LT | Sollwert, neutrale Zone, Stufenverzögerung, FU-PI | Takten, Pendeln, Energie |
| Hochdruck | Kennlinie über Gaskühleraustritt, Unterkühlung subkritisch | COP bricht ein, Sommer-Leistungsmangel |
| Mitteldruck | FGBV bzw. Parallelverdichter | Flashgas staut sich |
| Überhitzung (EEV) | Sollwert, PI, MSS | Hunting, Flüssigkeitsschläge |
| Gaskühler | Lüfter, Adiabatik | Hochdruck zu hoch |
| Abtauung | Intervall, Ende-Temperatur, Staffelung | Saugdruckspitze beim „Abtausturm“ |

**Werkzeuge:** Monteurhilfe an Messpunkten, Anlegethermometer, Trendschreiber, Störmeldespeicher, live mitlaufendes log p,h-Diagramm.

**Einsätze** (auch als Tagesaufgabe):
- Hitzetag 38 °C
- Ladenöffnung
- Abtausturm
- Stromausfall mit Stillstandsdruck
- Störungssuche: verstopfter Filtertrockner, Kältemittelmangel, falscher Fühler, verschmutzter Gaskühler, falscher Parameter

Bewertet werden Regelgüte, Energie, Ware, Schaltspiele und Sicherheit.

---

## 7. Gamification

| Element | Status |
| --- | --- |
| Planungsnote 1+ bis 6 gegen das Planungsbüro (1+ = billiger als das Büro) | ✅ |
| Ränge Azubi → Geselle → Kälteanlagenbauer → Meister → Obermeister (Rangpunkte, Tagesaufgabe doppelt) | ✅ |
| 37 Erfolge, z. B. Ölretter, Meisterstück, Zukunftssicher, F-Gas-frei | ✅ |
| 63 Wissenskarten | ✅ |
| Notenstatistik im Profil | ✅ |
| Haptik, Sound, Frost, Öltropfen, pulsierende Warnungen | ✅ |
| Tagesserie und Emoji-Ergebnis zum Teilen | ✅ |
| Erfolg „Sachkunde Kälte“ für den ersten gültigen Verbund | ✅ |
| Zertifikat „CO₂-Hochdruck-Schein“ (Erfolg für den ersten gültigen Booster, fiktiv) | ✅ 0.7 |
| Werkstatt/Lager: Komponenten über Rang freischalten | 💡 mit Akt II |
| Juice für Akt II/III: zitternde Manometer, Abblase-Nebel, Ölschauglas, Lüftergeräusch, transkritisches „Hochklettern“ | 💡 |
| Ghost/Replay der Planungsbüro-Lösung nach dem Quartal | 💡 klein, jederzeit |
| Kosmetik (Rohr-Skins, Isolierfarben) als Belohnung, nie gegen Geld | 💭 optional |
| Offline-Bestenliste (Top 10) und Tagesaufgaben-Verlauf | ✅ |
| Globale Ranglisten | ❌ bewusst nicht (offline, kein Server) |

---

## 8. Gemeinsamer Fahrplan

### 8.1 Erledigt

| Version | Inhalt |
| --- | --- |
| 0.1 | Prototyp Endlos-Modus, Physik aus RohrRunner, Planungsbüro, Wissenskarten |
| 0.2 | Tagesaufgabe, Profil (Ränge, Erfolge), Zoom, Android-APK |
| 0.3 | Kosten als Differenz, Steigleitung als Bauteil, Doppelsteigleitung, Neustart, Notenkalibrierung |
| 0.4 | F-Gase-Verordnung: R513A/R448A bis 40 kW je Verbund, Pflicht- und freiwilliger CO₂-Umstieg, Kalender, Füllmenge, CO₂-Tage |
| 0.5 | Sichtbare Thermodynamik: Kreisprozess aus CoolProp, log p,h-Diagramm, transkritischer Booster mit Hochdruckoptimum, Jahreszeiten, physikalische Effizienzprämie, Offline-Bestenliste |
| 0.6 | Maschinenraum I: F-Gas-Verbund auslegen (Verdichter, FU, Verflüssiger), Jahresdauerlinie, Lebenszykluskosten gegen das exakte Optimum, im Endlos-Markt und als eigener Auftrag |
| 0.7 | Maschinenraum II: CO₂-Booster auslegen (MT/LT-Gruppen, Gaskühler, Hochdruckventil, Parallelverdichter), im Endlos-Markt nach dem Umstieg und als eigener Auftrag |
| 0.8 | Inbetriebnahme: Dichtheitsprüfung mit Lecksuche, Evakuieren, Befüllen, Einregeln (Saugdruck, Überhitzung, Hochdruck), Protokoll; eigenständig, nach dem Maschinenraum und im Endlos-Markt |
| 0.9 | Service: Störungseinsätze mit Messkoffer und 12 Störungen, Tages-Störung, Notrufe im Endlos-Markt; Ejektor und Wärmerückgewinnung als Wissenskarten |
| 0.9.1 | Leitstand: animiertes R&I-Fließbild im GLT-Stil (Hubkolbenverdichter mit Kurbeltrieb, Lüfter, Strömung ∝ Massenstrom, Ventilöffnungen, Sammlerstand, Messwert-Schilder), Live-Simulation beim Einregeln mit Zeitraffer und laufendem Trend, Regler im laufenden Betrieb verstellbar; Anlage live im Verbund-Fenster; Vollbild für Fließbild, log p,h, Trends und Dauerlinie (im Hochformat automatisch quer) |
| 0.9.2 | Bereitschaft und Polish: Die Anlage läuft im Hintergrund weiter, Notdienst, Wartung und Energie-Check als lokale Android-Benachrichtigung (Reaktionszeit, Frist, Nachtruhe, Serie, Bonus-Rangpunkte); animierte Startszene mit Zahnrädern und Kurbeltrieb, Feier-Effekt mit Klang, Übergänge, Fließbild im Einsatzbericht und im Maschinenraum-Ergebnis |
| 0.9.3 | Expansionsventil als Herzstück: Ventilgröße bei der Inbetriebnahme wählen (Probelauf mit Abtauende und Ladenschluss, Bewertung von Zeit am Sitz und am Anschlag), drei Ventil-Störungen im Service mit eigener Prüfung (Spule, Handbetrieb), Wissenskarten Expansionsventil und Ventilgröße, Erfolg „Ventilflüsterer“; Startszene mit halbhermetischem Hubkolbenverdichter (E-Motor, Kurbelwelle, Pleuel, Ventilplatte), Verdampfer mit Ventilatoren, EEV mit Stellantrieb und Fühler, isolierte Saugleitung; Fließbild mit Motor, EEV-Antrieb, Überhitzung je Kühlstelle, gerundeten Rohren |
| 1.0 | Kampagne & Release: Kampagne „Vom Azubi zum Obermeister“ mit 10 Kapiteln durch alle drei Akte (Briefing, Sterne, Freischaltung, 3 Erfolge), eigener Release-Schlüssel, APK als GitHub-Release, Fachprüfung der F-Gase-Annahmen (Abschnitt 10) |
| 0.9.4 | Endausbau: Multi-Ejektor (Treibstrom aus dem Hochdruck, Sauggas auf Mitteldruck, überflutete MT-Verdampfer, nur mit Parallelverdichter) und Wärmerückgewinnung (Enthitzung, WRG bis 80/90 bar mit angehobenem Hochdruck) als Booster-Optionen; Heizwärmebedarf des Marktes (Heizgrenze 16 °C, Auslegung −12 °C, Warmwasser), Wärmeerlös 11 ct/kWh in den Lebenszykluskosten und im Endlos-Quartal; Einregeln mit Abtauplan (elektrische Abtauung, Lastspitze im 15-min-Mittel, Leistungspreis) und neuem Tab Lüfterregelung bzw. Gaskühler & Mitteldruck (Lüfterleistung ∝ Drehzahl³, Mindest-Verflüssigung für das EEV-Druckgefälle, Mitteldruck zwischen EEV, Sicherheitsventil und HD-Ventil im Winter); Befüllen mit Fließbild (Stillstandsdruck, Sammlerstand, Schauglas mit Blasen, Füllflasche am Anschluss); 3 Wissenskarten, 2 Erfolge |

### 8.2 Nächste Phasen

Reihenfolge nach Abhängigkeit: Jede Phase baut technisch auf der vorherigen auf und bringt für sich spürbar neue Spielinhalte.

| Phase / Version | Inhalt | Spielbares Ergebnis | Baut auf |
| --- | --- | --- | --- |
| optional | Schaltschema-Puzzle (Expertenmodus), Ghost/Replay, Glykol-Kapitel, Monteur-Run, Kosmetik | nach Bedarf | – |

Das Schaltschema-Puzzle ist bewusst optional und nach hinten gerückt. Es ist sehr aufwendig in der Bedienung auf dem Handy, und die Kältetechnik lässt sich zuerst über die Auslegung (Phasen 2–3) spielbar machen.

---

## 9. Technik

| Baustein | Umsetzung |
| --- | --- |
| App | statische Web-App (klassische Skripte, kein Build), als **Android-APK** über eine schlanke WebView-Hülle (`android/`, `tools/build-apk.sh`, ohne Gradle) und als PWA |
| Physik | vorberechnete Tabellen aus der RohrRunner-Engine (`tools/generate-physik.mjs`, parallel + `merge-physik.mjs`): R513A-NK, R448A-TK (Kupfer), R744-NK/TK (K65) |
| Referenz | Planungsbüro: Steinerbaum-Heuristik + Dimensionierung je Bauabschnitt |
| Tests | `npm test` (node:test), Logik vollständig ohne Browser testbar |
| Kreisprozess | eigene CoolProp-Tabellen inkl. transkritischem CO₂ (`data/kreisprozess.js`, parallel erzeugbar), Modell in `src/kreisprozess.js`, Diagramm in `src/diagramm.js` |
| Ab Phase 2 | Verdichterpolynome, Wärmeübertrager als Approach-/ε-NTU-Modell, Jahressimulation |
| Ab Phase 4 | dynamische Simulation mit 10–20 Hz, deterministisch über Seed |
| Release | APK als GitHub-Release, signiert mit eigenem Schlüssel (`RR_KEYSTORE`/`RR_KS_PASS`, nicht im Repository; der Debug-Schlüssel ist öffentlich und nur zum Testen). Kein Store. |

---

## 10. Rechtslage F-Gase (Recherche und Fachprüfung Dezember 2026)

| Regel | Inhalt | Folge im Spiel |
| --- | --- | --- |
| Verbundanlagen ≥ 40 kW (Anhang IV Nr. 6, seit 2022) | keine F-Gase mit GWP ≥ 150; Ausnahme Primärkreis einer Kaskade GWP < 1500; bei Sicherheitsvorgaben am Standort GWP 750 | R513A/R448A nur < 40 kW je Verbund, darüber CO₂ |
| Wartungsverbot GWP ≥ 2500 (seit 2025) | frisch verboten, Recycling bis 2030 | Wissenskarte (R404A verschwand) |
| Wartungsverbot GWP ≥ 750 (ab 2032, ortsfeste Kälteanlagen außer Kaltwassersätzen) | frisch verboten, Recycling erlaubt | trifft R448A, nicht R513A |
| HFKW-Phase-down | Quote sinkt bis auf null | steigende Preise |
| Dichtheitskontrollen (Art. 5) | ab 5 t CO₂e alle 12 Monate, ab 50 t alle 6, ab 500 t alle 3 Monate; mit Leckage-Erkennungssystem doppelt so lange | Spiel nutzt 12/6/3 Monate ohne Erkennungssystem (Vereinfachung) |

GWP (Anhang I, AR4): R513A 631 · R448A 1387 · R134a 1430 · R404A 3922 · R744 1.

Quellen: [EUR-Lex 2024/573](https://eur-lex.europa.eu/eli/reg/2024/573/oj/eng), [Anhang IV](https://service.betterregulation.com/document/714979), [EU-Kommission](https://climate.ec.europa.eu/areas-action/fluorinated-greenhouse-gases/climate-friendly-alternatives-f-gases/refrigeration_en), [Forum Verlag](https://www.forum-verlag.com/fachwissen/bau-und-gebaeudemanagement/f-gase-verordnung/), [fgasprep](https://www.fgasprep.co.uk/de/topics/eu2-fgas-law/). Maßgeblich ist der Verordnungstext.

**Fachprüfung zu 1.0 (04.12.2026):** Die Annahmen des Spiels wurden gegen die Verordnung (EU) 2024/573 abgeglichen: 40-kW-Grenze für gewerbliche Verbundanlagen mit GWP < 150 und die Kaskaden-Ausnahme GWP < 1500 (Anhang IV Nr. 6), Wartungsverbote GWP ≥ 2500 seit 2025 und GWP ≥ 750 ab 2032 für ortsfeste Kälteanlagen außer Kaltwassersätzen, recyceltes oder aufbereitetes Kältemittel weiter erlaubt (Art. 13), Dichtheitskontrollen nach CO₂-Äquivalent (Art. 5) und die GWP-Werte. Ergebnis: Die Spielregeln stimmen überein. Vereinfacht sind die Intervalle ohne Leckage-Erkennungssystem und die Übergangsfristen für recyceltes Kältemittel, die das Spiel nicht nennt. Einschränkung: Der Amtsblatt-Text auf EUR-Lex war aus der Build-Umgebung nicht abrufbar. Der Abgleich stützt sich auf Fachquellen ([VDI/DKV-Vortrag](https://www.vdi.de/fileadmin/pages/vdi_de/redakteure/vor_ort/bv/karlsruher-bv/2024F-GasVO_DKVKarlsruhe_230424anAlle.pdf), [Infraserv](https://www.infraserv.com/de/leistungen/facility-management/expertenwissen/f-gase/kaeltemittel/), [Westfalen](https://westfalen.com/de/de/gase-gasgemische-kaeltemittel/kaeltemittel/f-gas-verordnung), [Castel](https://castel.it/wp-content/uploads/2024/03/2024_NEW_F_GAS_Regulation_Castel.pdf), [Umweltbundesamt](https://www.umweltbundesamt.de/en/node/18612)). Das Spiel ist keine Rechtsberatung.

**Spielregeln gegen Schlupflöcher:** Je Kreis gibt es genau einen Verbund. Das künstliche Aufteilen auf mehrere kleine F-Gas-Verbunde wird nicht angeboten. Steckerfertige Kühlmöbel (z. B. R290) wären eine spätere Spielidee, die eigene Regeln hat und vorher geprüft werden muss.

---

## 11. Entscheidungen

### 11.1 Getroffen

| Frage | Entscheidung |
| --- | --- |
| Modus-Fokus | Endlos zuerst, dazu die Tagesaufgabe |
| Einheiten | echte Einheiten (K, m/s, mm/Zoll, kW, bar) |
| Technik | Web-App + WebView-APK (statt Tauri/Godot) |
| Kältemittel | R513A NK, R448A TK, ab 40 kW CO₂-Booster |
| 40-kW-Grenze | je Verbund |
| Kaskade | nur Lernthema |
| Daten | fiktive Komponenten, Physik aus RohrRunner/CoolProp |
| Maschinenraum | im Endlos-Markt **und** eigenständig spielbar |
| Zielgruppe | Spielspaß, aber immer technisch korrekt, darf sich nie nach Arbeit anfühlen |
| Ranglisten | offline auf dem Gerät |
| Geld | keins: kostenlos, ohne Werbung, ohne Käufe |
| Vertrieb | kein Store: APK über GitHub-Release, Web-App (PWA) über GitHub Pages für iPhone und alle anderen Geräte |

### 11.2 Offen

1. **Name:** „RohrRunner“ oder ein eigener Spielname?
2. ~~Sichtbarkeit~~ entschieden: Das Repository wird öffentlich, die Web-App läuft über GitHub Pages (auch fürs iPhone), die APK als GitHub-Release.
