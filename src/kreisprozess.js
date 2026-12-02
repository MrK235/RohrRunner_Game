// Kreisprozessmodell für das log p,h-Diagramm und die Leistungszahl (COP).
// Grundlage: mit CoolProp vorberechnete Tabellen (data/kreisprozess.js). Hier wird nur interpoliert
// und bilanziert – keine Faustformeln. Einheiten: bar, °C, kJ/kg, kW.
(function (root) {
  const G = root.RRGame = root.RRGame || {};

  // Jahreszeiten: mittlere Außentemperatur je Quartal (Spielannahme für Deutschland)
  const JAHRESZEITEN = [
    { q: 1, name: 'Winter', icon: '❄️', tAussen: 3 },
    { q: 2, name: 'Frühling', icon: '🌱', tAussen: 13 },
    { q: 3, name: 'Sommer', icon: '☀️', tAussen: 19 },
    { q: 4, name: 'Herbst', icon: '🍂', tAussen: 9 }
  ];
  const HITZE = { name: 'Hitzewelle', icon: '🔥', tAussen: 34 };
  const VERFLUESSIGUNG = { abstandK: 10, minC: 25 };   // gleitende Verflüssigung, Mindestwert für Expansionsventile
  const GASKUEHLER = { abstandK: 3, subkritischBisC: 26, minKondC: 12, unterkuehlungK: 2 };

  function erstelle(daten) {
    const M = daten.medien;

    // --- Interpolation ---
    function index(raster, x) {
      const n = raster.length;
      if (x <= raster[0]) return [0, 0];
      if (x >= raster[n - 1]) return [n - 1, 0];
      let i = 0; while (i < n - 2 && raster[i + 1] <= x) i++;
      return [i, (x - raster[i]) / (raster[i + 1] - raster[i])];
    }
    function lin(raster, werte, x) { const [i, f] = index(raster, x); return f === 0 ? werte[i] : werte[i] + (werte[i + 1] - werte[i]) * f; }
    function bilin(rx, ry, tab, x, y) {
      const [i, fx] = index(rx, x), [j, fy] = index(ry, y);
      const w = (a, b) => tab[a]?.[b];
      const v00 = w(i, j), v01 = w(i, j + 1) ?? v00, v10 = w(i + 1, j) ?? v00, v11 = w(i + 1, j + 1) ?? v10 ?? v01;
      if (v00 == null) return null;
      return (v00 * (1 - fx) + (v10 ?? v00) * fx) * (1 - fy) + (v01 * (1 - fx) + (v11 ?? v01) * fx) * fy;
    }
    // logarithmische Druckinterpolation für die Glocke (Sättigungsdruck einer Temperatur)
    const pSat = (m, t) => lin(m.te, m.pS, t);
    const tSatVonP = (m, p) => { // Umkehrung der Taulinie
      const ps = m.pS; if (p <= ps[0]) return m.te[0]; if (p >= ps[ps.length - 1]) return m.te[ps.length - 1];
      let i = 0; while (ps[i + 1] < p) i++;
      return m.te[i] + (p - ps[i]) / (ps[i + 1] - ps[i]) * (m.te[i + 1] - m.te[i]);
    };

    /** F-Gas-Verbund (subkritisch): Verdichter, Verflüssiger, Expansion, Verdampfer, Saugleitung */
    function verbund(medium, { teVerbund, teKuehlstelle, tAussen, tc: tcVorgabe = null }) {
      const m = M[medium];
      // Verflüssigung: vorgegeben (aus der Verflüssigergröße) oder gleitend mit Mindestwert
      const tc = Math.min(60, Math.max(VERFLUESSIGUNG.minC, tcVorgabe != null ? tcVorgabe : tAussen + VERFLUESSIGUNG.abstandK));
      const p1 = pSat(m, teVerbund), h1 = lin(m.te, m.h1, teVerbund);
      const h2 = bilin(m.tv, m.tk, m.h2, teVerbund, tc), t2 = bilin(m.tv, m.tk, m.t2, teVerbund, tc);
      const p2 = lin(m.tc, m.pC, tc), h3 = lin(m.tc, m.h3, tc);
      const p5 = pSat(m, teKuehlstelle), h5 = lin(m.te, m.h5, teKuehlstelle);
      const q0 = h5 - h3, w = h2 - h1;
      const punkte = [
        { nr: 1, name: 'Verdichtereintritt', p: p1, h: h1, t: teVerbund + m.ueberhitzungVerbundK },
        { nr: 2, name: 'Druckgas', p: p2, h: h2, t: t2 },
        { nr: 3, name: 'nach Verflüssiger', p: p2, h: h3, t: tc - 3 },
        { nr: 4, name: 'nach Expansionsventil', p: p5, h: h3 },
        { nr: 5, name: 'Verdampferaustritt (Kühlstelle)', p: p5, h: h5, t: teKuehlstelle + m.ueberhitzungVerdampferK }
      ];
      return { art: 'verbund', medium, tAussen, tc, pHD: p2, pSaug: p1, rho1: lin(m.te, m.rho1, teVerbund), t2, q0, w, cop: q0 / w, transkritisch: false,
        punkte, linien: [[4, 5, 'Verdampfer'], [5, 1, 'Saugleitung'], [1, 2, 'Verdichter'], [2, 3, 'Verflüssiger'], [3, 4, 'Expansion']] };
    }

    /**
     * CO₂-Booster: LT-Verdichter fördern auf MT-Saugdruck, MT-Verdichter auf Hochdruck.
     * Hochdruckventil entspannt in den Mitteldrucksammler (35 bar), Flashgas über das
     * Bypassventil zur MT-Saugseite. Transkritisch wird der Hochdruck auf maximale Leistungszahl optimiert.
     */
    function booster({ teMT, teMTk, teLT, teLTk, qMT, qLT, tAussen, pHD = null }) {
      const m = M.R744, R = m.sammler;
      const tGK = tAussen + GASKUEHLER.abstandK;
      const subkritisch = tGK <= GASKUEHLER.subkritischBisC;
      const auswerten = p => {
        let hGK, tKond = null;
        if (subkritisch) {
          tKond = Math.max(GASKUEHLER.minKondC, tGK);
          p = satDruck(tKond); // Verflüssigungsdruck aus der Siedelinie
          hGK = bilin(m.gk.p, m.gk.t, m.gk.h, p, tKond - GASKUEHLER.unterkuehlungK);
        } else hGK = bilin(m.gk.p, m.gk.t, m.gk.h, p, tGK);
        const x = Math.min(1, Math.max(0, (hGK - R.hl) / (R.hv - R.hl)));
        const pMT = pSat(m, teMT), pLT = pSat(m, teLT);
        const h1LT = lin(m.te, m.h1, teLT), h5LT = lin(m.te, m.h5, teLTk), h5MT = lin(m.te, m.h5, teMTk), h1MT = lin(m.te, m.h1, teMT);
        const h2LT = bilin(m.te, m.p2, m.h2, teLT, pMT), t2LT = bilin(m.te, m.p2, m.t2, teLT, pMT);
        const mLT = qLT > 0 ? qLT / (h5LT - R.hl) : 0, mMT = qMT / (h5MT - R.hl);
        const mGes = (mLT + mMT) / (1 - x), mFlash = mGes * x;
        const hMix = (mMT * h1MT + mLT * h2LT + mFlash * R.hv) / mGes;
        // MT-Verdichter: Eintrittsüberhitzung aus der Mischenthalpie bestimmen, dann Verdichtung
        const ueh = uebVonH(teMT, hMix);
        const h2MT = trilin(teMT, ueh, p), t2MT = trilin(teMT, ueh, p, 't2');
        const wLT = mLT * (h2LT - h1LT), wMT = mGes * (h2MT - hMix);
        return { p, hGK, x, pMT, pLT, h1LT, h5LT, h5MT, h1MT, h2LT, t2LT, hMix, h2MT, t2MT, mLT, mMT, mGes, mFlash, wLT, wMT, tKond, ueh,
          cop: (qMT + qLT) / (wLT + wMT) };
      };
      const satDruck = t => { // Siededruck aus der Glocke (Spalte 1 = Siedelinie)
        const g = m.glocke; let i = 0; while (i < g.length - 2 && g[i + 1][0] <= t) i++;
        const [t0, p0] = g[i], [t1, p1] = g[i + 1]; return p0 + (p1 - p0) * (t - t0) / (t1 - t0);
      };
      const uebVonH = (te, h) => {
        const [i, f] = index(m.mt.te, te);
        const reihe = m.mt.hEin[i].map((v, k) => f ? v + (m.mt.hEin[i + 1][k] - v) * f : v);
        if (h <= reihe[0]) return 0;
        let k = 0; while (k < reihe.length - 2 && reihe[k + 1] < h) k++;
        return Math.min(m.mt.ueh[m.mt.ueh.length - 1], m.mt.ueh[k] + (h - reihe[k]) / (reihe[k + 1] - reihe[k]) * (m.mt.ueh[k + 1] - m.mt.ueh[k]));
      };
      const trilin = (te, ueh, p2, feld = 'h2') => {
        const [i, fi] = index(m.mt.te, te), [j, fj] = index(m.mt.ueh, ueh);
        const ebene = ii => { const a = bilin(m.mt.ueh, m.mt.p2, m.mt[feld][ii], m.mt.ueh[j] + fj * ((m.mt.ueh[j + 1] ?? m.mt.ueh[j]) - m.mt.ueh[j]), p2); return a; };
        const a = ebene(i), b = fi ? ebene(i + 1) : a;
        return a == null ? null : a + ((b ?? a) - a) * fi;
      };
      let e, pOpt = null;
      if (subkritisch) e = auswerten(null);
      else if (pHD != null) e = auswerten(pHD);
      else {
        let best = null;
        for (let p = 74; p <= 120; p += 0.5) { const r = auswerten(p); if (r.h2MT != null && Number.isFinite(r.cop) && (!best || r.cop > best.cop)) best = r; }
        e = best; pOpt = best.p;
      }
      const punkte = [
        { nr: 1, name: 'LT-Verdichtereintritt', p: e.pLT, h: e.h1LT },
        { nr: 2, name: 'LT-Druckgas', p: e.pMT, h: e.h2LT, t: e.t2LT },
        { nr: 3, name: 'MT-Ansaugung (Mischung)', p: e.pMT, h: e.hMix },
        { nr: 4, name: 'MT-Druckgas', p: e.p, h: e.h2MT, t: e.t2MT },
        { nr: 5, name: subkritisch ? 'nach Verflüssiger' : 'nach Gaskühler', p: e.p, h: e.hGK, t: subkritisch ? e.tKond - GASKUEHLER.unterkuehlungK : tGK },
        { nr: 6, name: 'Mitteldrucksammler', p: R.p, h: e.hGK },
        { nr: 7, name: 'Flüssigkeit (Sammler)', p: R.p, h: R.hl },
        { nr: 8, name: 'Flashgas (Sammler)', p: R.p, h: R.hv },
        { nr: 9, name: 'MT-Verdampfereintritt', p: pSat(m, teMTk), h: R.hl },
        { nr: 10, name: 'MT-Verdampferaustritt', p: pSat(m, teMTk), h: e.h5MT },
        { nr: 11, name: 'MT-Saugleitung am Verbund', p: e.pMT, h: e.h1MT },
        { nr: 12, name: 'LT-Verdampfereintritt', p: pSat(m, teLTk), h: R.hl },
        { nr: 13, name: 'LT-Verdampferaustritt', p: pSat(m, teLTk), h: e.h5LT },
        { nr: 14, name: 'Flashgas nach Bypassventil', p: e.pMT, h: R.hv }
      ];
      const linien = [
        [12, 13, 'LT-Verdampfer'], [13, 1, 'LT-Saugleitung'], [1, 2, 'LT-Verdichter'], [2, 3, 'Mischung'],
        [9, 10, 'MT-Verdampfer'], [10, 11, 'MT-Saugleitung'], [11, 3, 'Mischung'], [14, 3, 'Mischung'],
        [3, 4, 'MT-Verdichter'], [4, 5, subkritisch ? 'Verflüssiger' : 'Gaskühler'], [5, 6, 'Hochdruckventil'],
        [6, 7, 'Sammler'], [6, 8, 'Sammler'], [7, 9, 'Expansion MT'], [7, 12, 'Expansion LT'], [8, 14, 'Flashgas-Bypass']
      ];
      if (!(qLT > 0)) { [1, 2, 12, 13].forEach(n => { punkte.find(x => x.nr === n).weg = true; }); }
      return { art: 'booster', medium: 'R744', tAussen, tGK, tKond: e.tKond, pHD: e.p, pOpt, t2: e.t2MT, t2LT: e.t2LT, flash: e.x, cop: e.cop,
        transkritisch: !subkritisch, punkte: punkte.filter(x => !x.weg), linien: linien.filter(l => !(qLT > 0) ? ![1, 2, 12, 13].some(n => l[0] === n || l[1] === n) : true), mFlash: e.mFlash };
    }

    return { verbund, booster, glocke: medium => M[medium].glocke, kritisch: medium => M[medium].tKrit != null ? { t: M[medium].tKrit, p: M[medium].pKrit } : null, pSat: (medium, t) => pSat(M[medium], t), tSatVonP: (medium, p) => tSatVonP(M[medium], p) };
  }

  /** Außentemperatur eines Quartals (Hitzewelle überschreibt) */
  function aussentemperatur(state) {
    if ((state.lastFaktor || 1) > 1) return HITZE;
    const i = Math.max(0, (state.welle || 1) - 1) % 4;
    return JAHRESZEITEN[i];
  }

  G.kreisprozess = { erstelle, JAHRESZEITEN, HITZE, aussentemperatur, VERFLUESSIGUNG, GASKUEHLER };
})(typeof globalThis !== 'undefined' ? globalThis : this);
