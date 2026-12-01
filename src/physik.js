// Spielphysik: Saugleitungsverluste und Gasgeschwindigkeiten aus den mit der
// RohrRunner-Engine erzeugten Tabellen (data/physik.js). Zwischen den Stützstellen
// wird doppelt-logarithmisch interpoliert, außerhalb mit Potenzgesetzen extrapoliert.
(function (root) {
  const G = root.RRGame = root.RRGame || {};

  const GRENZEN = {
    saugVerlustK: 2.0,      // max. Sättigungstemperaturverlust Saugleitung je Kühlstelle
    vMaxMS: 20,             // darüber Strömungsgeräusch („das Rohr pfeift“)
    vMinSteigMS: 7,         // Mindestgeschwindigkeit in Saug-Steigleitungen (Ölrückführung)
    zellenM: 2,             // Rasterweite in Metern
    steigVerbundM: 4,       // Verbund steht in der Technikzentrale im OG
    steigKellerM: 3,        // Kühlzellen im Untergeschoss
    aeqBogen: 30,           // äquivalente Länge Bogen in Vielfachen von d_i
    aeqTAbzweig: 60,
    aeqTDurchgang: 20,
    aeqOelsack: 60          // U-Bogen am Fuß der Steigleitung + oberer Bogen
  };

  function erstelle(daten) {
    const groessen = daten.groessen;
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

    function kreis(k) {
      const c = daten.kreise[k];
      if (!c) throw new Error(`Unbekannter Kältekreis ${k}`);
      return c;
    }

    return {
      GRENZEN,
      groessen,
      quelle: daten.quelle,
      kreisInfo: k => kreis(k),
      /** Sättigungstemperaturverlust in K für ein gerades Rohrstück */
      verlustK(k, gi, kW, laengeM) {
        if (kW <= 0 || laengeM <= 0) return 0;
        return interpol(kreis(k).kPro100m[gi], kW, 1.85) * laengeM / 100;
      },
      /** Gasgeschwindigkeit in m/s */
      geschwindigkeit(k, gi, kW) {
        if (kW <= 0) return 0;
        return interpol(kreis(k).v[gi], kW, 1);
      },
      /** Innendurchmesser in m */
      di: gi => groessen[gi].di / 1000,
      /** kleinste Last, bei der die Steigleitung das Öl noch mitreißt */
      minLastSteig(k, gi) {
        const v1 = interpol(kreis(k).v[gi], 1, 1);
        return GRENZEN.vMinSteigMS / v1;
      }
    };
  }

  G.erstellePhysik = erstelle;
  G.GRENZEN = GRENZEN;
})(typeof globalThis !== 'undefined' ? globalThis : this);
