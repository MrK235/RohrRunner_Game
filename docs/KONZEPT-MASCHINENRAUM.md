# RohrRunner – Ausbaustufe „Maschinenraum“: vom Verbund zur CO₂-Booster-Anlage

> Ideensammlung, Stand 02.12.2026 (ergänzt um die F-Gase-Verordnung, Abschnitt 8). Noch nichts davon ist umgesetzt. Ziel: das Spiel kältetechnisch konsequent weiterdenken, von der Saugleitung (heute) über die Verbundanlage bis zur transkritischen CO₂-Booster-Anlage. Am Ende stehen Inbetriebnahme und Service. Alles bleibt ein **Spiel**: Spaß und Aha-Momente vor Vollständigkeit.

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

### 2.1 Systemstufen (abgestimmt auf die F-Gase-Verordnung, siehe Abschnitt 8)

Die Systemwahl folgt der Leitlinie: **R513A für Pluskühlung und R448A für Tiefkühlung bis unter 40 kW je Verbund, ab 40 kW CO₂-Booster.**

| Stufe | System | Wann | Neue Kältetechnik, die man lernt |
| --- | --- | --- | --- |
| 1 | **R513A-Verbund NK** (GWP 631) | NK-Verbund < 40 kW | Verdichterstufung, Saugdruckregelung, Verflüssiger, Sammler, Ölmanagement |
| 2 | **R448A-Verbund TK** (GWP 1387) | TK-Verbund < 40 kW | zweites Saugdruckniveau, Unterkühlung, Druckgastemperatur bei TK |
| 3 | **CO₂-Booster transkritisch** (GWP 1) | ab 40 kW, NK und TK in einer Anlage | LT-Verdichter fördern in die MT-Saugseite, Gaskühler, Hochdruckregelventil (HPV), Mitteldrucksammler, Flashgas-Bypassventil (FGBV) |
| 3b | **Kaskade R513A / CO₂** (Alternative) | ab 40 kW, rechtlich zulässig (siehe 8.1) | Kaskaden-Plattenwärmeübertrager, Tripelpunkt, Stillstandsdruck, Abwägung gegen den Booster |
| 4 | **Booster + Parallelverdichter** | Ausbau | Flashgas wirtschaftlich auf Mitteldruck absaugen statt drosseln |
| 5 | **Booster + Ejektor + Wärmerückgewinnung** | Endausbau | Ejektor nutzt die Entspannungsenergie, WRG über Plattenwärmeübertrager für Heizung und Brauchwasser |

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
| F0 | **Endlos-Modus an die F-Gase-Verordnung anpassen:** NK auf R513A umstellen (heute R448A), 40-kW-Anzeige je Verbund, Füllmenge und CO₂-Äquivalent, CO₂-Retrofit als Pflicht-Bauabschnitt (Abschnitt 8.3) | Systemwechsel mitten im Endlos-Spiel |
| M1 | Stoffdaten R744 und Kreisprozess-Tabellen, log p,h-Diagramm als Komponente | Diagramm zeigt den Kreisprozess des eigenen Marktes |
| M2 | R513A-/R448A-Verbund: Verdichterstufung gegen Lastprofil, Jahressimulation, Note | erstes „Maschinenraum“-Level |
| M3 | Schaltschema-Editor mit Prüfung (Puzzle) und Assistent | freies Bauen mit Fehlerhinweisen |
| M4 | CO₂-Booster transkritisch (Gaskühler, HPV, Mitteldruck, FGBV), Kaskade als Alternative | Booster-Kapitel inkl. Hitzetag |
| M5 | Inbetriebnahme: Druckprobe, Evakuieren, Befüllen (Tripelpunkt), Einregeln live | Inbetriebnahme-Modus |
| M6 | Störungseinsätze als Tagesaufgabe, Parallelverdichter, Ejektor, WRG | Service-Modus und Endausbau |

## 7. Offene Fragen

1. **Abstraktionsgrad:** echte Einheiten überall (bar, K, kW) oder für Einsteiger eine vereinfachte Ansicht mit „Experten-Schalter“?
2. **Reihenfolge:** Vorschlag F0 → M1 → M2 (R513A/R448A) → M4 (CO₂). Der Systemwechsel im Endlos-Modus liefert die Motivation für den Booster gleich mit.
3. **Kopplung:** soll Akt II zwingend auf dem eigenen Endlos-Markt aufbauen oder auch eigenständig spielbar sein?
4. **Zielgruppe:** reiner Spielspaß, oder auch bewusst Lernmittel für Azubis und Berufsschulen (dann Lehrer-Modus mit festen Aufgaben)?
5. **Daten:** fiktive Komponenten (empfohlen) oder echte Herstellerdaten mit Genehmigung?
6. **40-kW-Grenze:** Zählt im Spiel die Leistung je Verbund (so steht es in der Verordnung) oder die Summe des Marktes? Vorschlag: je Verbund, aber das künstliche Aufteilen in mehrere kleine Verbunde wird nicht belohnt (siehe 8.4).
7. **Kaskade:** als vollwertige Alternative zum Booster oder nur als Lernkapitel?

## 8. F-Gase-Verordnung (EU) 2024/573 als Spielmechanik

### 8.1 Geprüfte Rechtslage (Stand der Recherche Dezember 2026, vor der Umsetzung am Verordnungstext gegenprüfen)

| Regel | Inhalt | Folge im Spiel |
| --- | --- | --- |
| **Verkaufsverbot Mehrverdichter-Zentralanlagen** (Anhang IV Nr. 6, seit 1.1.2022) | Gewerbliche Verbundanlagen (mind. zwei parallele Verdichter, gemeinsamer Verflüssiger, mehrere Kühlstellen) mit **≥ 40 kW** dürfen keine F-Gase mit **GWP ≥ 150** enthalten. **Ausnahme:** Im Primärkreis einer **Kaskade** sind GWP < 1500 erlaubt. Wenn Sicherheitsvorschriften am Standort GWP < 150 nicht zulassen, gilt GWP 750 als Grenze. | R513A (631) und R448A (1387) nur in Verbunden < 40 kW. Darüber CO₂-Booster oder Kaskade mit R513A im Primärkreis. |
| **Wartungsverbot GWP ≥ 2500** (seit 1.1.2025) | Frisches Kältemittel mit GWP ≥ 2500 darf nicht mehr zur Wartung von Kälteanlagen verwendet werden, aufbereitetes bzw. recyceltes bis 2030. | Hintergrund für die Wissenskarte, warum R404A (3922) verschwunden ist. |
| **Wartungsverbot GWP ≥ 750** (ab 1.1.2032, ortsfeste Kälteanlagen außer Kaltwassersätzen) | Frisches Kältemittel mit GWP ≥ 750 ist für die Wartung verboten, aufbereitetes bzw. recyceltes bleibt zulässig. | **R448A (1387) ist betroffen, R513A (631) nicht.** TK-Anlagen mit R448A werden ab 2032 im Spiel teuer im Unterhalt (nur noch Recyclingware). |
| **HFKW-Phase-down** | Die Mengen an HFKW werden schrittweise bis auf null reduziert. | Kältemittelpreise steigen im Spielverlauf. |
| **Dichtheitskontrollen** | Pflichtintervalle nach CO₂-Äquivalent der Füllmenge (GWP × kg). Schwellen und Intervalle am Verordnungstext prüfen. | Füllmenge wird zu einer Spielgröße (8.3). |

Quellen der Recherche: [EUR-Lex, Verordnung (EU) 2024/573](https://eur-lex.europa.eu/eli/reg/2024/573/oj/eng), [Anhang IV (betterregulation)](https://service.betterregulation.com/document/714979), [EU-Kommission: Alternativen in der Kälte](https://climate.ec.europa.eu/areas-action/fluorinated-greenhouse-gases/climate-friendly-alternatives-f-gases/refrigeration_en), [Forum Verlag: Änderungen ab 2025](https://www.forum-verlag.com/fachwissen/bau-und-gebaeudemanagement/f-gase-verordnung/), [fgasprep: Verordnung 2024/573](https://www.fgasprep.co.uk/de/topics/eu2-fgas-law/). Die Sekundärquellen weichen in Details voneinander ab. Maßgeblich ist der Verordnungstext.

**GWP-Werte (Anhang I, AR4-Basis):** R513A 631 · R448A 1387 · R134a 1430 · R404A 3922 · R744 1. Vor der Umsetzung gegen Anhang I prüfen.

### 8.2 Prüfung der Leitlinie

Die Leitlinie **„R513A Pluskühlung, R448A TK bis 40 kW, darüber CO₂-Booster“** ist mit der Verordnung vereinbar. Für die Umsetzung sind fünf Punkte wichtig:

1. **Die 40 kW gelten je Verbundanlage**, nicht je Markt. Ein R513A-NK-Verbund mit 35 kW und ein R448A-TK-Verbund mit 15 kW sind zwei Anlagen unter der Grenze.
2. **Ein Umbau über 40 kW** ist im Spiel eine neue Anlage und damit CO₂-Pflicht. Das ist eine Vereinfachung, im Detail ist es eine Rechtsfrage.
3. **R448A hat ein Verfallsdatum:** Ab 2032 ist frisches R448A für die Wartung verboten. Ein TK-Verbund mit R448A ist also auch unter 40 kW nur eine Brückenlösung. R513A ist davon nicht betroffen.
4. **Kaskade als legaler Sonderweg:** Über 40 kW ist auch eine Kaskade mit R513A im Primärkreis und CO₂ unten zulässig. Im Spiel eignet sie sich als Alternative mit eigenen Vor- und Nachteilen.
5. **Steckerfertige Kühlmöbel** (in sich geschlossen, z. B. mit Propan R290) sind ein realer Ausweg, um Last aus dem Verbund zu holen. Für sie gelten eigene Regeln, die vor der Umsetzung zu prüfen sind. Spielidee: Last bleibt unter 40 kW, kostet aber Wärme im Verkaufsraum und mehr Strom.

### 8.3 Systemwechsel im Endlos-Modus

| Element | Umsetzung |
| --- | --- |
| **Kältemittel je Kreis** | NK-Verbund mit **R513A** (heute im Spiel noch R448A, wird umgestellt), TK-Verbund mit R448A. Physiktabellen für R513A aus RohrRunner erzeugen, das Kältemittel wird dort bereits voll unterstützt. |
| **40-kW-Anzeige** | Im HUD je Verbund ein Balken „NK 31 / 40 kW“. Ab etwa 85 % gibt es eine Vorwarnung im Briefing: „Der nächste Ausbau bringt den Verbund über 40 kW.“ |
| **Pflicht-Bauabschnitt „Umstieg auf CO₂“** | Würde ein Verbund 40 kW überschreiten, wird der nächste Bauabschnitt zum Retrofit: Ein CO₂-Booster ersetzt beide Verbunde, NK wird MT, TK wird LT. |
| **Neue Rohrphysik nach dem Wechsel** | CO₂ hat sehr hohe Dichte im Sauggas, deshalb sind die Rohre **deutlich kleiner** bei gleicher Leistung. Hochdruck-Kupfer (K65, Zollreihe) ist teurer pro Meter. Der Druckverlust in Kelvin ist bei CO₂ klein. RohrRunner liefert R744 mit K65-Reihe bereits (unterkritisch), daraus werden die Tabellen erzeugt. Zu prüfen: eigene Mindestgeschwindigkeit für Steigleitungen bei CO₂. |
| **Retrofit-Puzzle** | Das alte Netz ist für CO₂-Drücke nicht zugelassen und muss komplett raus. Altkupfer gibt es zum Schrottwert. Der ganze Markt wird neu geplant: ein „zweites Leben“ für den Spielstand mit neuen Regeln. Der Bauherr zahlt einen Retrofit-Auftrag. |
| **Freiwillig früher umsteigen** | Wer schon unter 40 kW auf CO₂ umsteigt, zahlt mehr Investition, spart aber den Pflicht-Retrofit. Dazu Erfolg „Zukunftssicher“. |
| **Spielkalender** | Jedes Quartal ist ein echtes Kalenderquartal ab 2026. Ab 2032 verteuert sich der Unterhalt von R448A (Recyclingware, Preissprung), ab dann lohnt sich der Wechsel spürbar. Events: „Kältemittelpreis steigt (Phase-down)“. |
| **Füllmenge und CO₂-Äquivalent** | Die Füllmenge wird aus Flüssigkeitsleitungslänge und Sammler geschätzt. CO₂-Äquivalent = GWP × kg / 1000. Daraus folgen Dichtheitskontrollen als Kosten in der Quartalsabrechnung und eine Klimabilanz im Bericht. Kurze Leitungen sparen damit auch Kältemittel. |
| **Wissenskarten** | „F-Gase-Verordnung und 40-kW-Grenze“, „Warum R404A verschwand“, „R513A“, „Wartungsverbot 2032“, „Kaskade als Ausnahme“, „CO₂ als natürliches Kältemittel“ |
| **Erfolge** | „Zukunftssicher“ (CO₂ vor der Pflicht), „F-Gas-frei“, „Retrofit ohne Reklamation“, „Unter der Dichtheitsprüfpflicht“ |

### 8.4 Spielregeln gegen Schlupflöcher

- Mehrere kleine Verbunde nur so viele, wie der Maschinenraum Platz hat (z. B. je ein NK- und ein TK-Verbund).
- Das künstliche Aufteilen einer Kühlaufgabe in mehrere F-Gas-Verbunde unter 40 kW wird nicht als Strategie angeboten. Im Spiel gibt es Hinweise auf die Rechtslage statt Punkte dafür.
- Steckerfertige Möbel sind erlaubt, kosten aber Energie und Raumwärme, also Klimatisierung.

> Wie im ganzen Spiel gilt: Das ist ein Spielmodell zum Lernen und Knobeln, keine Auslegung und keine Anleitung für echte Arbeiten an Kälteanlagen. Arbeiten an CO₂-Anlagen gehören in sachkundige Hände.
