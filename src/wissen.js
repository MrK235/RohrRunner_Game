// Wissenskarten: Kältetechnik-Hintergrund, der im Spiel freigeschaltet und gesammelt wird.
(function (root) {
  const G = root.RRGame = root.RRGame || {};

  const KARTEN = [
    { id: 'saugleitung', icon: '🌀', titel: 'Die Saugleitung',
      text: 'Im Verdampfer der Kühlstelle verdampft das Kältemittel und nimmt dabei Wärme auf. Das kalte Gas strömt über die Saugleitung (SL) zurück zum Verdichter. Parallel liegt die dünnere Flüssigkeitsleitung (FL). Sie ist im Spiel nicht gezeichnet, folgt aber derselben Trasse.' },
    { id: 'druckverlust', icon: '🌡️', titel: 'Druckverlust in Kelvin',
      text: 'Reibung kostet Druck. Kältetechniker rechnen ihn in Kelvin um: Um wie viel muss die Verdampfungstemperatur am Verbund tiefer liegen, damit die Kühlstelle noch ihre −10 °C schafft? Üblich ist höchstens 1–2 K für die ganze Saugleitung.' },
    { id: 'energie', icon: '⚡', titel: 'Jedes Kelvin kostet Strom',
      text: 'Ein tieferer Saugdruck am Verbund heißt größerer Druckhub und damit mehr Verdichterarbeit. Als Faustregel gilt etwa 3–4 % Mehrenergie je Kelvin. Im Spiel wird die Effizienzprämie direkt aus dem Kreisprozess berechnet: Was der Betreiber spart, weil dein Netz weniger Saugverlust hat und der Verbund den Saugdruck anheben kann, bekommst du.' },
    { id: 't-stueck', icon: '⟂', titel: 'T-Stücke statt Kreuze',
      text: 'Abzweige in Saugleitungen setzt man von oben oder seitlich in den Hauptstrang ein, damit kein Öl in stillstehende Zweige läuft. Kreuzstücke vermeidet man: Zwei gegenläufige Ströme stören sich.' },
    { id: 'oel', icon: '🛢️', titel: 'Ölrückführung',
      text: 'Der Verdichter verliert ständig etwas Öl ins Netz. Es kommt nur zurück, wenn das Sauggas schnell genug strömt. Waagerecht reicht wenig, in Steigleitungen braucht man etwa 7 m/s, und zwar auch bei kleinster Last.' },
    { id: 'steigleitung', icon: '⬆️', titel: 'Steigleitung reduzieren',
      text: 'Der Klassiker: Die waagerechte Leitung dick verlegen (wenig Druckverlust), die Steigleitung eine Nummer kleiner (genug Geschwindigkeit fürs Öl). Am Fuß jeder Steigleitung sitzt ein U-Bogen als Ölsack, damit das Öl gesammelt hochgerissen wird.' },
    { id: 'doppelsteig', icon: '⏸️', titel: 'Doppelsteigleitung',
      text: 'Schwankt die Last stark, reicht ein Rohr nicht: Bei Volllast wäre es zu klein (Druckverlust), bei Teillast zu groß (Öl bleibt liegen). Die Lösung sind zwei parallele Steigleitungen. Bei Teillast füllt sich der Ölsack der großen mit Öl und sperrt sie, dann strömt alles Gas schnell durch die kleine. Bei Volllast reißt der Druck den Ölpfropfen mit, und beide Rohre arbeiten.' },
    { id: 'nacht', icon: '🌙', titel: 'Nachtabdeckung',
      text: 'Nachts fahren Rollos vor die Kühlregale und die Last sinkt um rund die Hälfte. Weniger Last heißt weniger Gas und damit weniger Geschwindigkeit. Eine Steigleitung, die tagsüber funktioniert, kann nachts das Öl liegen lassen.' },
    { id: 'geraeusch', icon: '📢', titel: 'Strömungsgeräusche',
      text: 'Über etwa 15–20 m/s fängt Sauggas an zu rauschen und zu pfeifen. In einem Verkaufsraum beschweren sich dann Kunden und Personal. Zu klein ist also auch keine Lösung.' },
    { id: 'brandschutz', icon: '🧯', titel: 'Brandschutz-Abschottung',
      text: 'Die Technikzentrale ist ein eigener Brandabschnitt (z. B. F90). Jedes Rohr durch die Wand braucht eine zugelassene Abschottung mit Brandschutzmanschette und Kennzeichnung, und das ist teuer. Wer clever bündelt, braucht weniger Durchbrüche.' },
    { id: 'wanddurchbruch', icon: '🧱', titel: 'Wanddurchbrüche',
      text: 'Kernbohrungen kosten Zeit und Geld und müssen mit der Statik abgestimmt sein. Türen und vorhandene Öffnungen sind günstiger, aber oft ein Umweg.' },
    { id: 'totleitung', icon: '🚫', titel: 'Totleitungen',
      text: 'Ein Rohrstück ohne Durchfluss ist eine Totleitung. Darin sammelt sich Öl, das dem Verdichter fehlt. Beim Umbau werden alte Abzweige deshalb immer zurückgebaut und verschlossen.' },
    { id: 'tiefkuehlung', icon: '❄️', titel: 'Tiefkühlung (−35 °C)',
      text: 'Bei −35 °C ist das Sauggas etwa dreimal dünner als bei −10 °C. Für dieselbe Leistung strömt viel mehr Volumen, also braucht man größere Rohre. Jedes Kelvin Verlust wiegt bei TK schwerer.' },
    { id: 'r448a', icon: '🧪', titel: 'R448A für die Tiefkühlung',
      text: 'R448A (GWP 1387) hat in Supermärkten R404A (GWP 3922) abgelöst und eignet sich gut für −35 °C. Als zeotropes Gemisch hat es einen Temperaturgleit von einigen Kelvin. Sein Haken: Ab 2032 darf frisches Kältemittel mit GWP ≥ 750 nicht mehr zur Wartung verwendet werden.' },
    { id: 'r513a', icon: '🧴', titel: 'R513A für die Pluskühlung',
      text: 'R513A ist ein azeotropes Gemisch aus R1234yf (HFO) und R134a mit GWP 631. Es ist nicht brennbar (A1), arbeitet bei niedrigem Druck und eignet sich gut für −10 °C. Weil der GWP unter 750 liegt, betrifft es das Wartungsverbot ab 2032 nicht. Niedriger Druck heißt aber: Druckverlust kostet mehr Kelvin, die Rohre müssen größer sein.' },
    { id: 'fgase', icon: '⚖️', titel: 'F-Gase-Verordnung: die 40-kW-Grenze',
      text: 'Nach der EU-Verordnung 2024/573 (Anhang IV) dürfen gewerbliche Verbundanlagen mit mindestens 40 kW seit 2022 keine F-Gase mit GWP ≥ 150 enthalten. Die Grenze gilt je Verbund. Darunter sind R513A und R448A erlaubt, darüber führt in der Praxis der Weg zu CO₂.' },
    { id: 'wartung2032', icon: '📅', titel: 'Wartungsverbot 2032',
      text: 'Ab dem 1. Januar 2032 darf frisches Kältemittel mit GWP ≥ 750 nicht mehr zur Wartung ortsfester Kälteanlagen verwendet werden. Aufbereitete oder recycelte Ware ist weiter erlaubt, aber knapp und teuer. Seit 2025 gilt das schon für GWP ≥ 2500, daher ist R404A verschwunden.' },
    { id: 'phasedown', icon: '📉', titel: 'HFKW-Phase-down',
      text: 'Die Menge an HFKW, die in der EU in Verkehr gebracht werden darf, sinkt per Quote Schritt für Schritt bis auf null. Weniger Angebot heißt steigende Preise, und jedes Kilogramm, das aus einer Anlage leckt, wird teurer.' },
    { id: 'dichtheit', icon: '🔍', titel: 'Dichtheitskontrolle und CO₂-Äquivalent',
      text: 'Wie oft eine F-Gas-Anlage auf Dichtheit geprüft werden muss, richtet sich nach dem CO₂-Äquivalent der Füllung: GWP × kg. 40 kg R448A sind rund 55 t CO₂e. Kurze Leitungen sparen also auch Kältemittel und Prüfaufwand. Für CO₂ (GWP 1) gilt diese Pflicht nicht.' },
    { id: 'co2', icon: '🫧', titel: 'CO₂ (R744): das natürliche Kältemittel',
      text: 'CO₂ hat GWP 1, ist nicht brennbar und billig. Dafür ist der Druck hoch: rund 27 bar Saugdruck bei −10 °C, im Stillstand über 60 bar, im Sommer bis 120 bar. Rohre sind deshalb aus K65-Hochdruckkupfer. Weil das Sauggas sehr dicht ist, reichen viel kleinere Rohre.' },
    { id: 'booster', icon: '🚀', titel: 'Der CO₂-Booster',
      text: 'Ein Booster versorgt Plus- und Tiefkühlung mit einer Anlage. Die LT-Verdichter saugen bei −35 °C ab und fördern auf das MT-Druckniveau, die MT-Verdichter fördern weiter zum Gaskühler. Über 31 °C (kritischer Punkt) gibt es keine Verflüssigung mehr, die Anlage läuft dann transkritisch, und ein Hochdruckventil regelt den optimalen Druck.' },
    { id: 'logph', icon: '📈', titel: 'Das log p,h-Diagramm',
      text: 'Kältetechniker lesen Kreisprozesse im log p,h-Diagramm: Druck (logarithmisch) über Enthalpie. Die „Glocke“ ist das Nassdampfgebiet, links die Siedelinie, rechts die Taulinie. Verdampfen und Verflüssigen sind waagerechte Linien, Entspannen eine senkrechte, Verdichten eine schräge nach rechts oben. Die Breite der Verdampferlinie ist die Kälte je kg Kältemittel.' },
    { id: 'cop', icon: '⚡', titel: 'Leistungszahl (COP)',
      text: 'COP = Kälteleistung ÷ elektrische Verdichterleistung. Er hängt vor allem vom Abstand zwischen Verdampfung und Verflüssigung ab. Jedes Kelvin, das die Saugleitung verliert, zwingt den Verdichter zu tieferem Saugdruck, und der COP sinkt. Im Winter ist der COP hoch, an heißen Tagen niedrig.' },
    { id: 'verfluessigung', icon: '🌡️', titel: 'Gleitende Verflüssigung',
      text: 'Ein moderner Verbund lässt den Verflüssigungsdruck mit der Außentemperatur sinken (etwa 10 K über Außenluft), aber nicht unter einen Mindestwert, damit die Expansionsventile genug Druckdifferenz haben. Im Spiel: mindestens 25 °C Verflüssigung.' },
    { id: 'druckgas', icon: '🔥', titel: 'Druckgastemperatur',
      text: 'Hinter dem Verdichter ist das Gas heiß: bei R513A oft 50–70 °C, beim CO₂-Booster im Sommer über 120 °C. Zu hohe Druckgastemperatur zerstört das Öl. Gleichzeitig ist sie eine Wärmequelle: Genau hier setzt die Wärmerückgewinnung an.' },
    { id: 'kritischer_punkt', icon: '🎯', titel: 'Kritischer Punkt und transkritischer Betrieb',
      text: 'Oberhalb des kritischen Punkts gibt es keine Verflüssigung mehr, Gas und Flüssigkeit sind nicht mehr zu unterscheiden. CO₂ erreicht ihn schon bei 31,0 °C und 73,8 bar. Ist die Außenluft zu warm, „kühlt“ der Gaskühler nur noch, und ein Hochdruckventil regelt den Druck auf das Optimum, im Sommer oft 85–100 bar.' },
    { id: 'flashgas', icon: '💨', titel: 'Flashgas und Mitteldrucksammler',
      text: 'Beim Entspannen vom Hochdruck auf etwa 35 bar verdampft ein Teil des CO₂ schon im Sammler: das Flashgas. Im Winter sind es rund 10 %, im Sommer fast die Hälfte. Es kühlt nichts und wird über das Flashgas-Bypassventil zur Saugseite geführt. Ein Parallelverdichter könnte es effizienter direkt ab 35 bar absaugen.' },
    { id: 'verdichter', icon: '⚙️', titel: 'Verdichter und Liefergrad',
      text: 'Ein Hubkolbenverdichter saugt je Stunde ein festes Volumen an (Hubvolumen in m³/h). Wie viel Kälte daraus wird, hängt von der Sauggasdichte (tiefer Saugdruck = dünnes Gas = weniger kg) und vom Liefergrad ab. Der sinkt mit dem Druckverhältnis, weil das Gas im schädlichen Raum zurückexpandiert. Im Sommer leistet derselbe Verdichter deshalb weniger.' },
    { id: 'fu', icon: '🎛️', titel: 'Frequenzumrichter',
      text: 'Mit einem Frequenzumrichter läuft ein Verdichter stufenlos zwischen etwa 30 und 70 Hz. Er übernimmt die Grundlast und füllt die Lücken zwischen den Festverdichtern. Das ergibt einen ruhigen Saugdruck und kaum Starts. Er kostet Geld und rund 3 % Umrichterverlust, und sein Regelbereich muss die Stufen der anderen überbrücken.' },
    { id: 'schaltspiele', icon: '🔁', titel: 'Schaltspiele',
      text: 'Liegt die Last zwischen zwei Leistungsstufen, schaltet ein Verdichter ständig ein und aus. Jeder Start belastet Motorwicklung und Ölversorgung, viele Hersteller erlauben nur etwa 6–12 Starts pro Stunde. Große Stufen takten heftiger als kleine. Abhilfe schaffen mehr kleine Verdichter oder ein Frequenzumrichter.' },
    { id: 'verfluessiger', icon: '🌬️', titel: 'Verflüssigergröße',
      text: 'Ein größerer Verflüssiger braucht weniger Temperaturabstand zur Außenluft, um die Wärme loszuwerden. Die Verflüssigung sinkt, damit auch das Druckverhältnis, und der Verdichter liefert mehr Kälte mit weniger Strom. Mehr Fläche kostet einmal, spart aber jedes Jahr.' },
    { id: 'redundanz', icon: '🛟', titel: 'N+1-Redundanz',
      text: 'Fällt ein Verdichter aus, soll der Markt weiterlaufen. Viele Betreiber fordern, dass die übrigen Verdichter auch ohne den größten noch einen Großteil der Sommerlast schaffen. Zwei riesige Verdichter sind billig, aber ohne einen davon ist die halbe Kälte weg.' },
    { id: 'lcc', icon: '🧮', titel: 'Lebenszykluskosten',
      text: 'Die billigste Anlage ist selten die günstigste. Über 10 Jahre kostet der Strom ein Vielfaches der Investition. Planer vergleichen deshalb Lebenszykluskosten: Investition + Strom + Wartung + Risiken. Im Maschinenraum zählt genau das.' },
    { id: 'dauerlinie', icon: '📊', titel: 'Jahresdauerlinie',
      text: 'Sortiert man die Last aller Stunden eines Jahres von hoch nach niedrig, entsteht die Jahresdauerlinie. Volllast herrscht nur an wenigen Stunden, die meiste Zeit läuft die Anlage in Teillast. Ein guter Verbund ist für die Spitze groß genug, aber für die vielen Teillaststunden fein genug gestuft.' },
    { id: 'kaskade', icon: '🪜', titel: 'Die Kaskade (Lernthema)',
      text: 'Eine Kaskade koppelt zwei Kältekreise über einen Wärmeübertrager: oben z. B. R513A, unten CO₂ für die Tiefkühlung. Nach der F-Gase-Verordnung darf der Primärkreis einer Kaskade auch über 40 kW ein F-Gas mit GWP < 1500 enthalten. In diesem Spiel wird sie nicht gebaut, gehört aber zum Handwerkszeug.' },
    { id: 'lasterhoehung', icon: '📈', titel: 'Reserven einplanen',
      text: 'Märkte werden ständig umgebaut. Ein Hauptstrang mit etwas Reserve spart später teure Umbauten. Zu viel Reserve gefährdet aber die Ölrückführung. Kältetechnik ist immer ein Kompromiss.' },
    { id: 'hitzewelle', icon: '☀️', titel: 'Hitzewelle',
      text: 'Im Sommer steigt die Verflüssigungstemperatur und die Kühlmöbel ziehen mehr Wärme aus dem Raum. Pro kW Kälte strömt dann mehr Kältemittel, und der Druckverlust wächst etwa mit dem Quadrat des Massenstroms.' },
    { id: 'kupfer', icon: '🔧', titel: 'Kupferrohr & Pressfittings',
      text: 'Kälteleitungen sind meist aus Kupfer (EN 12735-1), hart gelötet unter Stickstoff-Schutzgas gegen Zunder, oder zunehmend verpresst. Danach folgen Druckprobe, Dichtheitsprüfung und Evakuieren, bevor Kältemittel hineinkommt.' },
    { id: 'isolierung', icon: '🧣', titel: 'Isolierung',
      text: 'Kalte Saugleitungen werden diffusionsdicht mit synthetischem Kautschuk isoliert. Sonst kondensiert Luftfeuchte am Rohr, es tropft und vereist. Die Isolierung steckt im Spiel im Meterpreis.' },
    { id: 'planungsbuero', icon: '📐', titel: 'Steinerbaum',
      text: 'Das kürzeste Netz, das mehrere Punkte rechtwinklig verbindet, heißt rechtwinkliger Steinerbaum. Die zusätzlichen Knoten (bei dir T-Stücke) sind die Steinerpunkte. Das exakte Optimum zu finden ist NP-schwer, und genau deshalb macht es Spaß.' }
  ];

  const nachId = Object.fromEntries(KARTEN.map(k => [k.id, k]));

  /** Schaltet eine Karte frei; true, wenn sie neu ist */
  function freischalten(state, id) {
    if (!nachId[id] || state.wissen.includes(id)) return false;
    state.wissen.push(id);
    return true;
  }

  G.wissen = { KARTEN, nachId, freischalten };
})(typeof globalThis !== 'undefined' ? globalThis : this);
