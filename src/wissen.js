// Wissenskarten: Kältetechnik-Hintergrund, der im Spiel freigeschaltet und gesammelt wird.
(function (root) {
  const G = root.RRGame = root.RRGame || {};

  const KARTEN = [
    { id: 'saugleitung', icon: '🌀', titel: 'Die Saugleitung',
      text: 'Im Verdampfer der Kühlstelle verdampft das Kältemittel und nimmt dabei Wärme auf. Das kalte Gas strömt über die Saugleitung (SL) zurück zum Verdichter. Parallel liegt die dünnere Flüssigkeitsleitung (FL). Sie ist im Spiel nicht gezeichnet, folgt aber derselben Trasse.' },
    { id: 'druckverlust', icon: '🌡️', titel: 'Druckverlust in Kelvin',
      text: 'Reibung kostet Druck. Kältetechniker rechnen ihn in Kelvin um: Um wie viel muss die Verdampfungstemperatur am Verbund tiefer liegen, damit die Kühlstelle noch ihre −10 °C schafft? Üblich ist höchstens 1–2 K für die ganze Saugleitung.' },
    { id: 'energie', icon: '⚡', titel: 'Jedes Kelvin kostet Strom',
      text: 'Faustregel: 1 K tiefere Verdampfungstemperatur bedeutet etwa 3 % mehr Verdichterenergie. Ein knapp dimensioniertes Netz ist billig im Einkauf und teuer im Betrieb. Deshalb zahlt dir der Betreiber eine Effizienzprämie.' },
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
    { id: 'r448a', icon: '🧪', titel: 'Kältemittel R448A',
      text: 'R448A ist ein HFO/HFKW-Gemisch, das R404A in Supermärkten ersetzt hat (GWP ≈ 1390 statt 3922). Als zeotropes Gemisch hat es einen Temperaturgleit von einigen Kelvin. Moderne Märkte setzen oft auf CO₂ (R744), das kommt später.' },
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
