# RohrRunner – Ausbaustufe „Maschinenraum“: vom Verbund zur CO₂-Booster-Anlage

> Ideensammlung, Stand 02.12.2026. Noch nichts davon ist umgesetzt. Ziel: das Spiel kältetechnisch konsequent weiterdenken, von der Saugleitung (heute) über die Verbundanlage bis zur transkritischen CO₂-Booster-Anlage. Am Ende stehen Inbetriebnahme und Service. Alles bleibt ein **Spiel**: Spaß und Aha-Momente vor Vollständigkeit.

---

## 1. Die große Idee: eine Kälte-Karriere in drei Akten

| Akt | Modus | Was der Spieler tut | Status |
| --- | --- | --- | --- |
| I | **Rohrnetz** („Die Baustelle wächst“) | Saugleitungen verlegen und dimensionieren | ✅ spielbar |
| II | **Maschinenraum** | Verbund bzw. Booster projektieren: Schaltschema bauen, Komponenten wählen, auslegen | 💡 Idee |
| III | **Inbetriebnahme & Service** | Anlage befüllen, einregeln und Störungen finden, live mit Manometer und log p,h-Diagramm | 💡 Idee |

Die Akte greifen ineinander. Der Markt aus dem Endlos-Modus liefert das **Lastprofil** (NK/TK, Tag/Nacht, Abtauung) für den Verbund. Dein Saugleitungsverlust aus Akt I senkt den Saugdruck am Verbund in Akt II. Wie gut der Verbund ausgelegt ist, entscheidet, wie dankbar oder zickig die Anlage in Akt III ist. Ein schlampiges Netz rächt sich also zwei Akte später, und genau das macht den Perfektionismus-Reiz aus.

---

## 2. Akt II – „Maschinenraum“: Anlagen projektieren

### 2.1 Systemstufen (werden nacheinander freigeschaltet)

| Stufe | System | Neue Kältetechnik, die man lernt |
| --- | --- | --- |
| 1 | **R448A-Verbund NK** (subkritisch) | Verdichterstufung, Saugdruckregelung, Verflüssiger, Sammler, Ölmanagement |
| 2 | **R448A NK + TK** (zwei Saugdruckniveaus) | getrennte Verbunde oder gemeinsamer Verflüssiger, Unterkühlung |
| 3 | **CO₂ subkritisch / Kaskade** | Kaskaden-Plattenwärmeübertrager, Tripelpunkt, Stillstandsdruck |
| 4 | **CO₂-Booster transkritisch** | LT-Verdichter fördern in die MT-Saugseite, Gaskühler, Hochdruckregelventil (HPV), Mitteldrucksammler, Flashgas-Bypassventil (FGBV) |
| 5 | **Booster + Parallelverdichter** | Flashgas wirtschaftlich auf Mitteldruck absaugen statt drosseln |
| 6 | **Booster + Ejektor + Wärmerückgewinnung** | Ejektor nutzt die Entspannungsenergie, WRG über Plattenwärmeübertrager für Heizung und Brauchwasser |

### 2.2 Spielablauf eines Projekts

1. **Auftrag lesen:**
   - Lastprofil (aus dem eigenen Markt oder vorgegeben)
   - Standort/Klimazone, z. B. Hamburg, Freiburg oder ein Hitzestandort. Der Sommer entscheidet über transkritischen Betrieb.
   - Budget
   - Wünsche des Betreibers: N+1-Redundanz, Wärmerückgewinnung, Geräuschgrenze, Platz im Maschinenraum
2. **Schaltschema bauen (das Puzzle):** Komponenten auf einem R&I-Raster platzieren und verbinden. Anschlüsse haben Typen (Saug-, Druck-, Flüssigkeits-, Mitteldruck-, Ölleitung). Das Spiel prüft das Schema wie ein Logikrätsel und lehrt dabei:
   - „Hinter Verdichter 2 fehlt ein Rückschlagventil – beim Stillstand strömt Druckgas zurück.“
   - „Der Mitteldrucksammler braucht ein Sicherheitsventil (am besten als Doppelventil mit Wechselventil).“
   - „Ohne Kugelhähne kannst du den Filtertrockner nie wechseln, ohne die Anlage zu entleeren.“

   Für Einsteiger gibt es einen **Assistenten** mit Vorlagen, Profis bauen frei.
3. **Komponenten auswählen und auslegen** (Details in 2.3).
4. **Jahressimulation im Zeitraffer:** Ein Jahr läuft in etwa 20 Sekunden durch (Wetterkurve, Tag/Nacht, Abtauzyklen). Dabei sieht man den Kreisprozess im **log p,h-Diagramm wandern**: Im Sommer klettert er über den kritischen Punkt (31 °C / 73,8 bar), und die Anlage wird transkritisch. Das ist der visuelle Höhepunkt.
5. **Bewertung** wie im Rohrnetz: Note gegen das Planungsbüro, dazu Kennzahlen (2.4).

### 2.3 Komponentenkatalog (fiktive Hersteller, plausible Daten)

| Gruppe | Auswahl | Spielerische Zielkonflikte |
| --- | --- | --- |
| **Verdichter** | Hubkolben halbhermetisch, Leistungsklassen, mit/ohne Frequenzumrichter (z. B. 30–70 Hz) | Wenige große = billig, aber grobe Stufung und viele Schaltspiele. Ein FU-Grundlastverdichter glättet die Regelung, kostet aber. Die Druckgastemperatur bei CO₂ hat eine Obergrenze. |
| **Gaskühler / Verflüssiger** | Fläche, EC-Lüfter, optional adiabate Vorkühlung | Größer heißt niedrigerer Hochdruck und besserer COP, aber teurer und mehr Platz. Adiabatik ist ein Sommer-Joker mit Wasserverbrauch. |
| **Hochdruckregelventil (HPV)** | Kapazität | Zu klein: Leistung fehlt im Sommer. Zu groß: unruhige Regelung in Akt III. |
| **Flashgas-Bypassventil / Parallelverdichter** | Ventil oder Verdichter | Das Ventil ist billig, der Parallelverdichter spart im Sommer viel Energie. |
| **Mitteldrucksammler** | Volumen, Auslegungsdruck (PS) | Puffer für die Füllmenge. PS gegen Stillstandsdruck: Bei 30 °C Maschinenraum stehen rund 72 bar an. |
| **Expansionsventile an Kühlstellen** | thermostatisch / elektronisch (EEV) | EEV erlaubt kleine Überhitzung und besseren Saugdruck, braucht aber gute Parameter (Akt III). |
| **Ölmanagement** | Ölabscheider, Ölsammler, Ölniveauregler | Fehlt etwas, kommt nach ein paar Simulationstagen der Ölmangel. Die Brücke zu „Ölrückführung“ aus Akt I. |
| **Plattenwärmeübertrager** | WRG Heizung, WRG Brauchwasser, Unterkühler, Kaskadenverdampfer | WRG bringt Erlös, verlangt aber höheren Hochdruck. Optimierungsrätsel. |
| **Armaturen & Sicherheit** | Rückschlagventile, Magnetventile, Kugelhähne, Sicherheitsventile, Hoch- und Niederdruckwächter, CO₂-Gaswarnanlage, Stillstandskühlung | Pflichtteile bringen keine Punkte, aber ihr Fehlen kostet sehr viele. |

Daten: Verdichter über das übliche 10-Koeffizienten-Polynom (Kälteleistung, Leistungsaufnahme, Massenstrom in Abhängigkeit von Verdampfungs- und Verflüssigungs- bzw. Gaskühlertemperatur), mit **erfundenen, aber plausiblen Koeffizienten**. Es gibt keine echten Herstellernamen und keine kopierten Datenblätter.

### 2.4 Bewertung und Kennzahlen

- **Investition** gegen Budget
- **Jahresstromkosten** und Jahresarbeitszahl
- **Wärmerückgewinnung** als Erlös
- **Ausfallminuten und Warenverlust**, z. B. am Hitzetag
- **Schaltspiele pro Stunde** (Verdichterverschleiß)
- **Ölbilanz**
- **Klimawirkung:** Füllmenge × GWP × angenommene Leckrate. R448A gegen R744 wird so direkt sichtbar.
- **Sicherheit:** Abblasen eines Sicherheitsventils ist ein harter Fehlschlag mit Verlust der Füllung.
- **Planungsnote** wie gehabt gegen eine Referenzauslegung, dazu Spezialerfolge wie „Null Abblasen“, „WRG deckt 100 % Heizbedarf“, „Jahresarbeitszahl > X“.

---

## 3. Akt III – Inbetriebnahme & Service

### 3.1 Inbetriebnahme Schritt für Schritt (wie auf der Baustelle)

1. **Druckprobe** mit Stickstoff: Druck aufbauen, halten, Leck suchen (Mini-Spiel: Lecksuchspray an verdächtigen Verbindungen).
2. **Evakuieren:** Vakuum ziehen und Haltezeit abwarten. Restfeuchte als Zahl, ungeduldige Spieler bekommen später Probleme mit dem Filtertrockner.
3. **Befüllen mit CO₂, der Aha-Moment:** zuerst **gasförmig bis über den Tripelpunkt (5,2 bar)** füllen. Wer flüssig ins Vakuum füllt, erzeugt Trockeneis und verstopft die Anlage. Erst danach kommt flüssiges Nachfüllen auf Füllmenge.
4. **Sicherheitskette prüfen:** Einstellwerte der Druckwächter unter PS, Gaswarnanlage testen.
5. **Anfahren und Einregeln** (3.2).
6. **Inbetriebnahmeprotokoll** als Belohnung: ein schön gestaltetes, teilbares Protokoll mit allen Messwerten, das zugleich die Note ist.

### 3.2 Einregeln: der Verbundregler als Bedienpanel

Live-Simulation mit einfachem dynamischem Modell. Der Spieler stellt Parameter ein und sieht sofort die Wirkung:

| Regelkreis | Parameter | Typisches Fehlverhalten bei falscher Einstellung |
| --- | --- | --- |
| Saugdruck (MT/LT) | Sollwert, neutrale Zone, Stufenverzögerung, FU-PI | Verdichter takten, Saugdruck pendelt, Energie steigt |
| Hochdruck | Kennlinie Hochdruck über Gaskühleraustrittstemperatur (Optimum etwa nach Faustformel, im Spiel zu validieren), Unterkühlung im subkritischen Betrieb | COP bricht ein, im Sommer Leistungsmangel |
| Mitteldruck | Sollwert FGBV bzw. Parallelverdichter | Flashgas staut sich, EEVs bekommen zu wenig Druckdifferenz |
| Überhitzung (EEV) | Sollwert, PI-Parameter, MSS-Regelung | Ventil „jagt“ (Hunting), Flüssigkeitsschläge oder unterversorgter Verdampfer |
| Gaskühler | Lüfterregelung, Adiabatik-Freigabe | Hochdruck zu hoch oder Lüfter laufen unnötig |
| Abtauung | Intervall, Ende-Temperatur, Staffelung | Alle TK tauen gleichzeitig ab und die Saugdruckspitze reißt die Regelung |

**Werkzeuge im Spiel:**
- digitale Monteurhilfe an Messpunkten (Druck, Temperatur, automatisch Überhitzung und Unterkühlung)
- Anlegethermometer
- Trendschreiber
- Störmeldespeicher
- das **live mitlaufende log p,h-Diagramm**

### 3.3 Einsätze (Missionen) – perfekt als Tagesaufgabe

- ☀️ **Hitzetag 38 °C:** Hält deine Hochdruckregelung, ohne dass das Sicherheitsventil abbläst?
- 🛒 **Ladenöffnung:** Die Last springt. Wie schnell und ruhig fängt der Saugdruck das ab?
- ❄️ **Abtausturm:** Alle TK tauen ab. Staffeln oder leiden?
- ⚡ **Stromausfall:** Der Stillstandsdruck steigt. Reicht die Stillstandskühlung, oder bläst die Anlage ab?
- 🔧 **Störungseinsatz (Fehlersuche):**
  - Ein versteckter Fehler steckt in der Anlage: verstopfter Filtertrockner, Kältemittelmangel, falsch sitzender Fühler, verschmutzter Gaskühler, falscher Parameter oder klemmendes Ventil.
  - Der Spieler findet ihn nur über Messwerte, gegen die Uhr, und spart dabei Anfahrtskosten.
  - Sehr gut für Azubis und Berufsschule.

Bewertet werden Regelgüte (Abweichung über die Zeit), Energie, Warenqualität, Komponentenschonung (Schaltspiele) und Sicherheit.

---

## 4. Gamification über alle Akte

- **Zertifikate als Fortschrittstore** (fiktiv, angelehnt an die reale Sachkunde): „Sachkunde Kälte“ schaltet die Verbundplanung frei, der „CO₂-Hochdruck-Schein“ schaltet den Booster frei.
- **Werkstatt / Lager:** Komponenten werden über Rang und Erfolge freigeschaltet. Ein gut gefülltes Lager ist ein Statussymbol.
- **Ein Markt, eine Karriere:** Derselbe Endlos-Markt wächst und bekommt im Laufe der Zeit einen Verbund, später den Umbau auf CO₂ (Retrofit als Kapitel) und Wärmerückgewinnung für den Neubau nebenan.
- **Juice:**
  - Manometerzeiger, die zittern
  - weißer Abblase-Nebel
  - Frost an der Saugleitung
  - Ölstand im Schauglas
  - Lüftergeräusch, das mit der Drehzahl steigt
  - das transkritische „Hochklettern“ im log p,h-Diagramm
- **Lernmodus:** Neue Wissenskarten, z. B. Tripelpunkt, Flashgas, optimaler Hochdruck, Ejektor, Stillstandsdruck, Sicherheitsventil, Kaskade, Gaswarnung.

---

## 5. Technische Umsetzung (Skizze)

| Baustein | Ansatz |
| --- | --- |
| Stoffdaten | R744 inklusive transkritischem Bereich und R448A als **vorberechnete Tabellen** aus CoolProp, wie heute `data/physik.js`. Den Generator erweitern; CoolProp liegt in RohrRunner bereits lokal vor. RohrRunner selbst rechnet R744 nur unterkritisch, das Spiel braucht eigene Kreisprozess-Tabellen. |
| Verdichter | 10-Koeffizienten-Polynome mit erfundenen Koeffizienten, Drehzahl-Skalierung, Grenzen (Druckgastemperatur, Einsatzgrenzen) |
| Wärmeübertrager | Approach-Temperatur- bzw. ε-NTU-Modell, Lüfterdrehzahl als Stellgröße |
| Ventile | kv- bzw. Kapazitätsmodell, Totzeit beim EEV |
| Dynamik | wenige Bilanzvolumina (LT- und MT-Saugseite, Mitteldrucksammler, Hochdruckseite), explizite Integration mit 10–20 Hz in JavaScript, PI-Regler. Deterministisch über Seed, damit Tagesaufgaben fair sind. |
| Oberflächen | neuer Bildschirm „Maschinenraum“ (Canvas-R&I-Editor mit Einrasten), Reglerpanel, log p,h-Diagramm als eigenes Canvas, Trendschreiber |
| Tests | geschlossene Energie- und Massenbilanz, stationäre Punkte gegen CoolProp-Kreisprozess, Regler-Sprungantworten |
| Plattform | dieselbe App (neue Menüpunkte), weiterhin offline, APK-Build unverändert |

---

## 6. Fahrplan (Vorschlag)

| Phase | Inhalt | Spielbares Ergebnis |
| --- | --- | --- |
| M1 | Stoffdaten R744 und Kreisprozess-Tabellen, log p,h-Diagramm als Komponente | Diagramm zeigt den Kreisprozess des eigenen Marktes |
| M2 | R448A-Verbund: Verdichterstufung gegen Lastprofil, Jahressimulation, Note | erstes „Maschinenraum“-Level |
| M3 | Schaltschema-Editor mit Prüfung (Puzzle) und Assistent | freies Bauen mit Fehlerhinweisen |
| M4 | CO₂-Booster transkritisch (Gaskühler, HPV, Mitteldruck, FGBV) | Booster-Kapitel inkl. Hitzetag |
| M5 | Inbetriebnahme: Druckprobe, Evakuieren, Befüllen (Tripelpunkt), Einregeln live | Inbetriebnahme-Modus |
| M6 | Störungseinsätze als Tagesaufgabe, Parallelverdichter, Ejektor, WRG | Service-Modus und Endausbau |

---

## 7. Offene Fragen

1. **Abstraktionsgrad:** echte Einheiten überall (bar, K, kW) oder für Einsteiger eine vereinfachte Ansicht mit „Experten-Schalter“?
2. **Reihenfolge:** zuerst R448A-Verbund (einfacher) oder direkt CO₂-Booster (spannender, aktueller)?
3. **Kopplung:** soll Akt II zwingend auf dem eigenen Endlos-Markt aufbauen oder auch eigenständig spielbar sein?
4. **Zielgruppe:** reiner Spielspaß, oder auch bewusst Lernmittel für Azubis und Berufsschulen (dann Lehrer-Modus mit festen Aufgaben)?
5. **Daten:** fiktive Komponenten (empfohlen) oder echte Herstellerdaten mit Genehmigung?

> Wie im ganzen Spiel gilt: Das ist ein Spielmodell zum Lernen und Knobeln, keine Auslegung und keine Anleitung für echte Arbeiten an Kälteanlagen. Arbeiten an CO₂-Anlagen gehören in sachkundige Hände.
