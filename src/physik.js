// Spielphysik: Saugleitungsverluste und Gasgeschwindigkeiten aus den mit der
// RohrRunner-Engine erzeugten Tabellen (data/physik.js). Zwischen den Stützstellen
// wird doppelt-logarithmisch interpoliert, außerhalb mit Potenzgesetzen extrapoliert.
//
// Alle Funktionen erwarten einen Tabellenschlüssel „Kältemittel-Kreis“, z. B. „R513A-NK“,
// „R448A-TK“, „R744-NK“ (Normalkühlung/MT) oder „R744-TK“ (Tiefkühlung/LT).
(function (root) {
  const G = root.RRGame = root.RRGame || {};

  const GRENZEN = {
    saugVerlustK: 2.0,      // max. Sättigungstemperaturverlust Saugleitung je Kühlstelle
    vMaxMS: 20,             // darüber Strömungsgeräusch („das Rohr pfeift“)
    vMinSteigMS: 7,         // Mindestgeschwindigkeit in Saug-Steigleitungen mit HFKW/HFO (Ölrückführung)
    zellenM: 2,             // Rasterweite in Metern
    steigVerbundM: 4,       // Verbund steht in der Technikzentrale im OG
    steigKellerM: 3,        // Kühlzellen im Untergeschoss
    aeqBogen: 30,           // äquivalente Länge Bogen in Vielfachen von d_i
    aeqTAbzweig: 60,
    aeqTDurchgang: 20,
    aeqOelsack: 60,         // U-Bogen am Fuß der Steigleitung + oberer Bogen
    fgasGrenzeKW: 40        // F-Gase-Verordnung: Verbundanlagen ab 40 kW nur mit GWP < 150
  };

  function erstelle(daten) {
    const lasten = daten.lasten;
    const lnQ = lasten.map(Math.log);

    const punkteCache = new WeakMap();
    function punkte(reihe) {
      let pts = punkteCache.get(reihe);
      if (!pts) {
        pts = [];
        for (let i = 0; i < lasten.length; i++) if (reihe[i] != null && reihe[i] > 0) pts.push([lnQ[i], Math.log(reihe[i])]);
        punkteCache.set(reihe, pts);
      }
      return pts;
    }

    function interpol(reihe, q, exponent) {
      const pts = punkte(reihe);
      if (!pts.length) return Infinity;
      if (q <= 0) return 0;
      const x = Math.log(q);
      if (x <= pts[0][0]) return Math.exp(pts[0][1] + exponent * (x - pts[0][0]));
      const last = pts[pts.length - 1];
      if (x >= last[0]) return Math.exp(last[1] + exponent * (x - last[0]));
      let lo = 0, hi = pts.length - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (pts[m][0] <= x) lo = m; else hi = m; }
      const [x0, y0] = pts[lo], [x1, y1] = pts[hi];
      return Math.exp(y0 + (y1 - y0) * (x - x0) / (x1 - x0));
    }

    function kreis(tk) {
      const c = daten.kreise[tk];
      if (!c) throw new Error(`Unbekannte Physiktabelle ${tk}`);
      return c;
    }

    // Mindestgeschwindigkeit in Steigleitungen: Für HFKW/HFO gilt die RohrRunner-Vorgabe 7 m/s.
    // Bei CO₂ ist das Sauggas viel dichter und reißt Öl schon langsamer mit. Spielannahme:
    // Skalierung mit der Wurzel des Dichteverhältnisses (Froude-Kriterium), begrenzt auf 3–7 m/s.
    const referenzDichte = daten.kreise['R513A-NK']?.dichteSauggas;
    const vMinCache = {};
    function vMinSteig(tk) {
      if (vMinCache[tk] != null) return vMinCache[tk];
      const c = kreis(tk);
      let v = GRENZEN.vMinSteigMS;
      if (c.fluid === 'R744' && referenzDichte && c.dichteSauggas) v = Math.round(Math.max(3, Math.min(7, GRENZEN.vMinSteigMS * Math.sqrt(referenzDichte / c.dichteSauggas))) * 2) / 2;
      return (vMinCache[tk] = v);
    }

    return {
      GRENZEN,
      quelle: daten.quelle,
      tabellen: Object.keys(daten.kreise),
      kreisInfo: tk => kreis(tk),
      serieVon: tk => kreis(tk).serie,
      serie: tk => daten.serien[kreis(tk).serie],
      groessen: tk => daten.serien[kreis(tk).serie].groessen,
      /** Sättigungstemperaturverlust in K für ein gerades Rohrstück */
      verlustK(tk, gi, kW, laengeM) {
        if (kW <= 0 || laengeM <= 0) return 0;
        return interpol(kreis(tk).kPro100m[gi], kW, 1.85) * laengeM / 100;
      },
      /** Gasgeschwindigkeit in m/s */
      geschwindigkeit(tk, gi, kW) {
        if (kW <= 0) return 0;
        return interpol(kreis(tk).v[gi], kW, 1);
      },
      /** Innendurchmesser in m */
      di: (tk, gi) => daten.serien[kreis(tk).serie].groessen[gi].di / 1000,
      vMinSteig
    };
  }

  /** Kurzbezeichnung einer Rohrgröße: „22“ (mm) bzw. „7/8"“ (Zoll) */
  G.kurzMass = g => g.zoll ? `${g.zoll.replace(' ', '-')}"` : String(Math.round(g.da));

  G.erstellePhysik = erstelle;
  G.GRENZEN = GRENZEN;
})(typeof globalThis !== 'undefined' ? globalThis : this);
