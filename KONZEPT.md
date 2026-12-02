# RohrRunner – Spielkonzept (Entwurf)

Android-Knobelspiel, abgeleitet von RohrRunner: Man verlegt orthogonale Kältemittel-Rohrnetze vom Verbund (Start) zu den Kühlstellen. Ziel ist nicht nur, dass es irgendwie läuft. Das Netz soll **perfekt** sein: kürzer, billiger, mit weniger Bögen und weniger Druckverlust als die anderen Lösungen.

---

## 1. Der Kern: Was RohrRunner zum Spiel macht

Das Fachprogramm bringt ein echtes Spannungsfeld mit, das kein anderes Rohr-Spiel hat:

| Großes Rohr | Kleines Rohr |
| --- | --- |
| wenig Druckverlust ✅ | viel Druckverlust ❌ |
| teuer ❌ | billig ✅ |
| in der Steigleitung zu langsam → **Öl kommt nicht zurück** ❌ | Öl wird mitgerissen ✅ |

**Die Knobelei:** Jede Kühlstelle braucht genug Kälte (Druckverlust-Budget), jede Steigleitung braucht genug Gasgeschwindigkeit und das Material kostet Geld. Dazu kommt das geometrische Problem, das kürzeste rechtwinklige Netz mit klug gesetzten T-Stücken zu finden. Mathematisch ist das ein *rechtwinkliger Steinerbaum*: einfach zu verstehen und extrem schwer zu perfektionieren. Für kleine Level lässt sich das Optimum trotzdem exakt berechnen, damit gibt es einen beweisbaren Status **„Perfekt“**.

### Spielablauf eines Levels

1. **Plan ansehen:** Raster-Grundriss mit Verbund ⚙️, Kühlstellen ❄️ (mit kW), Wänden, Trägern, Brandschutzwänden und Etagen.
2. **Verlegen:** Mit dem Finger rechtwinklige Leitungen ziehen. Wo man abzweigt, entsteht ein T-Stück, ein Tipp auf eine Leitung schaltet die Dimension um (z. B. 12 → 15 → 18 → 22 → 28 mm).
3. **„Kälte marsch!“:** Die Simulation läuft sichtbar ab. Kältemittel fließt animiert durch die Rohre, Kühlstellen vereisen nacheinander mit Frost-Effekt und Sound. Probleme werden direkt gezeigt: Ölpfützen in der Steigleitung, rot glühende Rohre bei zu hoher Geschwindigkeit, eine Kühlstelle, die warm bleibt.
4. **Bewertung** auf drei Achsen, jeweils mit **Histogramm aller Spieler**:
   - 💶 Materialkosten (Meter × Preis je Dimension + Bögen + T-Stücke + Durchbrüche)
   - ↪️ Anzahl Bögen/Formteile
   - 🌡️ schlechtester Druckverlust (K)

   Das Histogramm ist der Perfektionismus-Motor: „Du bist bei den Kosten in den besten 12 %, bei den Bögen aber nur im Mittelfeld.“ Man will sofort noch einmal ran.

### Sterne und Meisterbrief

- ⭐ Netz funktioniert (alle Grenzwerte eingehalten)
- ⭐⭐ unter dem Kostenziel
- ⭐⭐⭐ unter Kosten- **und** Bögenziel
- 🏅 **Meisterbrief:** Kosten = berechnetes Optimum. Nur wenige schaffen das, und es wird extra angezeigt.

---

## 2. Spielmodi (Vorschläge)

### A) Kampagne „Vom Azubi zum Obermeister“ (handgemachte Level)

Jedes Kapitel führt **eine** neue Mechanik ein, die direkt aus RohrRunner stammt:

| Kapitel | Neue Mechanik | Knobel-Effekt |
| --- | --- | --- |
| 1 Kühlraum | nur Länge und T-Stücke | Steinerpunkte finden |
| 2 Supermarkt | Rohrdimensionen und Druckverlust-Budget | Dicke Stämme, dünne Äste |
| 3 Hinterhof | Hindernisse, Brandschutz-Durchbrüche kosten extra | Umwege gegen Durchbruch abwägen |
| 4 Hochregallager | Etagen und Steigleitungen (Öl-Rückführung!) | Steigleitung bewusst **klein** wählen |
| 5 Schlachthof | Gleichzeitigkeit: Kühlstellen schalten zufällig an/aus | Netz muss in **allen** Lastzuständen halten |
| 6 CO₂-Anlage | R744: hoher Druck, winzige Rohre, andere Preise | Regeln verschieben sich |
| 7 Rechenzentrum | Glykolkreis mit Vor- und Rücklauf, Pumpenbudget | Zwei Netze gleichzeitig denken |
| Bonus | Doppelsteigleitung als freischaltbares Spezialteil | Profi-Trick für Teillast |

### B) Endlos-Modus „Die Baustelle wächst“ ⭐ *Suchtfaktor*

- Der Markt wird laufend erweitert: Neue Kühlstellen tauchen auf, der Grundriss wächst, Lasten steigen.
- Man erweitert das **bestehende** Netz. Alte Rohre werden irgendwann zu klein, Umbauen kostet Geld und Zeit.
- Zwischen den Wellen steht ein begrenztes Budget zur Verfügung, die Zeit läuft nicht hektisch. Man plant in Ruhe und sieht dann, ob das Netz die nächste Erweiterung übersteht.
- **Game Over**, wenn eine Kühlstelle zu lange warm bleibt (Ware verdirbt 🥩).
- Score = überlebte Erweiterungen × Effizienz. Die Spannung kommt aus der Frage, ob man den Stamm jetzt schon groß verlegt (teuer) oder später für mehr Geld umbaut.

### C) Tagesaufgabe „Daily Druckverlust“

- Jeden Tag ein Level aus festem Seed, gleich für alle Spieler.
- Rangliste, Serien-Zähler 🔥 und ein teilbares Ergebnis als Emoji-Raster (`❄️❄️❄️ 💶 Top 8 % ↪️ 6 Bögen`).
- Bindet Spieler täglich an die App, ohne nervige Pflicht.

### D) Optional später: „Monteur-Run“ (Roguelite)

- Mehrere Baustellen am Stück. Nach jeder wählt man aus drei Perks (z. B. „Bögen kosten 50 % weniger“, „+1 Durchbruch gratis“, „Edelstahl-Lieferung“).
- Zufallsereignisse wie „Bauherr verschiebt Kühlstelle!“ oder „Neue Brandschutzwand!“.
- Erst angehen, wenn A–C gut laufen.

---

## 3. Gamification und Spielgefühl

- **Ränge:** Azubi → Geselle → Kälteanlagenbauer → Meister → Obermeister, freigeschaltet über gesammelte Sterne und Meisterbriefe.
- **Erfolge:** „Null Umwege“, „Ölretter“ (Steigleitung exakt an der Grenze), „Unter 0,5 K“, „Ein T-Stück zu wenig ist eins zu viel“, „100 Tage Daily-Serie“.
- **Kosmetik ohne Pay-to-win:** Rohr-Skins (Kupfer, Edelstahl, gebürstet, Gold), Isolierfarben, Frost-Effekte, Pressbacken-Sound.
- **Juice:** Haptisches „Klack“ beim Verpressen, Vibration bei T-Stücken, Frost wächst an den Kühlstellen, das Netz „atmet“ beim Durchströmen.
- **Ghost/Replay:** Die Bestlösung von Freunden oder vom Spieler darüber im Histogramm lässt sich als halbtransparente Überlagerung anzeigen. Als Anreiz für Perfektionisten erst nach eigenem ⭐⭐⭐.
- **Lernnebenwirkung:** Auf Wunsch ein „Warum?“-Tipp mit dem echten Fachhintergrund (Ölrückführung, Druckverlust in K). Damit eignet sich das Spiel auch für Azubis und Berufsschulen und für Marketing rund um das Fachprogramm.

---

## 4. Technik-Vorschlag

| Option | Pro | Contra |
| --- | --- | --- |
| **JS/Canvas + Tauri 2 (Android)** ✅ *Empfehlung* | Gleicher Stack wie RohrRunner (Tauri, kein Build-Zwang), Rechenlogik aus `engine.js` als vereinfachte Spiel-Physik übernehmbar, auch als PWA spielbar | Tauri-Mobile ist jünger, Play-Store-Feinschliff nötig |
| JS/Canvas + Capacitor | Sehr ausgereift für Play Store | Neuer Stack neben Tauri |
| Godot 4 | Beste Effekte und Animation | Logik muss portiert werden, neuer Stack |

**Spiel-Physik:** Nicht CoolProp im Spiel, sondern eine **vorberechnete, vereinfachte Tabelle** je Kältemittel (Druckverlust pro Meter, abhängig von Dimension und Leistung, plus Mindestleistung für die Steigleitung). Die Tabellen werden einmalig mit der echten RohrRunner-Engine erzeugt. Das hält das Spiel schnell und deterministisch, die Physik bleibt trotzdem fachlich echt.

**Perfekt-Lösungen:** Level-Generator und Optimierer als Node-Skript, das für jedes Level offline das Optimum (Steinerbaum auf dem Raster plus Dimensionswahl) berechnet und als Ziel speichert. Für den Endlos-Modus gibt es kein Optimum, dort zählt der Score.

**Online-Funktionen** (Histogramme, Daily-Rangliste) erst ab Phase 3. Ein kleines Backend ist dafür nötig, z. B. ein Serverless-Dienst oder die Google Play Games Services.

---

## 5. Fahrplan

| Phase | Inhalt | Ergebnis |
| --- | --- | --- |
| 0 Prototyp | Raster, rechtwinklig zeichnen, T-Stücke, Kostenberechnung, 5 Level nur mit Länge | Ist das Grundgefühl knobelig? |
| 1 Kern | Dimensionen, Druckverlust-Tabelle, Steigleitung/Öl, Simulation mit Animation, Sterne | Spielbare Kampagne Kapitel 1–4 |
| 2 Android | Tauri-Android-Build, Touch-Bedienung, Haptik, Sound, Speicherstand | Internes Test-APK |
| 3 Sucht | Endlos-Modus, Daily, Histogramme, Ränge, Erfolge | Closed Beta im Play Store |
| 4 Ausbau | Kapitel 5–7, Kosmetik, Roguelite-Modus | Release |

---

## 6. Offene Entscheidungen

1. **Modus-Fokus:** Kampagne plus Daily (Knobel-Fokus) oder Endlos zuerst (Sucht-Fokus)?
2. **Realismus-Grad:** echte Einheiten (K, m/s, mm) oder abstrahiert (Kälte-Punkte, Rohrstufen 1–5)? Vorschlag: abstrakt anzeigen, echte Werte im Detail-Tipp.
3. **Technik:** Tauri 2 Android (gleicher Stack) oder Godot (mehr Effekte)?
4. **Monetarisierung:** kostenlos ohne Werbung, Premium-Einmalkauf oder kostenlos mit Kosmetik?
5. **Name:** „RohrRunner“, „RohrRunner: Frostline“ oder „Kältekreis“?

---

## 7. Umsetzungsstand und nächste Ausbaustufe

**Umgesetzt (Version 0.4.0):** F-Gase-Verordnung im Endlos-Modus (R513A/R448A bis 40 kW je Verbund, Pflicht- oder freiwilliger Umstieg auf CO₂-Booster, Kalender, Füllmenge und Dichtheitskontrollen, CO₂-Tage in der Tagesaufgabe). Außerdem: Endlos-Modus „Die Baustelle wächst“ mit NK/TK-Kreis, Steigleitungen inklusive Doppelsteigleitung, Tagesaufgabe, Profil mit Rängen und Erfolgen, Wissenskarten und Android-APK. Die Ideen „Kampagne“ (2A) und „Monteur-Run“ (2D) sind noch offen.

**Nächste Ausbaustufe: „Maschinenraum“.** Das Spiel eskaliert kältetechnisch weiter: Verbundanlagen bis zur transkritischen CO₂-Booster-Anlage projektieren (Schaltschema-Puzzle, Verdichter, Ventile, Plattenwärmeübertrager, Gaskühler), dazu ein Inbetriebnahme- und Service-Modus zum Einregeln und für die Fehlersuche, live mit log p,h-Diagramm.
Die Kältemittelwahl folgt der F-Gase-Verordnung (EU) 2024/573: **R513A für Pluskühlung und R448A für TK bei Verbunden unter 40 kW, darüber CO₂-Booster.** Der Endlos-Modus soll den Systemwechsel als Pflicht-Bauabschnitt („Retrofit auf CO₂“) bekommen.
→ Ausführlich in [docs/KONZEPT-MASCHINENRAUM.md](docs/KONZEPT-MASCHINENRAUM.md), Abschnitt 8.
