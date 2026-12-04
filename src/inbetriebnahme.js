// Akt III – Inbetriebnahme: Dichtheitsprüfung, Evakuieren, Befüllen, Einregeln.
// Reine Logik ohne Browserzugriff. Spielzeit in Minuten, Drücke in bar (Überdruck bei der Druckprobe,
// absolut beim Befüllen) bzw. mbar (Vakuum). Alle Zufälle über den Seed reproduzierbar.
(function (root) {
  const G = root.RRGame = root.RRGame || {};

  const ANNAHMEN = {
    // Dichtheitsprüfung
    haltezeitH: 24, halteMin: 60, sprayMin: 4, schnueffelMin: 1, formiergasMin: 20, reparaturMin: 45,
    pAtm: 1.013,
    // Evakuieren
    zielMbar: 1, haltetestMin: 30, anstiegGrenze: 1, tauBindungH: 0.75, heizenMin: 30, heizTemp: 35,
    pumpen: { klein: { name: 'Vakuumpumpe 2,5 m³/h', s: 2.5 / 3.6, min: 0 }, gross: { name: 'Vakuumpumpe 10 m³/h', s: 10 / 3.6, min: 5 } },
    schlaeuche: { normal: { name: 'Füllschlauch ¼″ (1,5 m)', d: 0.5, l: 150 }, vakuum: { name: 'Vakuumschlauch ⅜″ (1 m)', d: 0.95, l: 100 } },
    kerneMin: 10, zweiseitigMin: 5,
    // Befüllen
    tripelBar: 5.18, fuelleMin: { fluessig5: 2, fluessig1: 1, gas1: 4, absaugen2: 10, warten: 5 }, anzeigeTauMin: 4,
    sammlerZiel: [30, 50], trockeneisMin: 45, fraktionMin: 150, startMin: 5,
    // Einregeln: Expansionsventil-Größen (Kapazität in % der Verdampfer-Nennleistung), Schrittauflösung 1 %
    ventilKap: [80, 130, 200, 350],
    // Einregeln
    strompreis: 0.25, startKosten: 0.05, startsGrenze: 8, warenKosten: 15, warenGrenzeK: 4, lpAbschaltKosten: 20,
    // Leistungspreis des Netzbetreibers (Jahreshöchstlast, auf den Tag umgelegt) und Abtau-Staffelung
    spitzeJeKW: 0.35, abtauStaffel: [0, 1, 2, 3, 4], abtauDauerH: 0.5, abtauHeizung: 1.0
  };

  // Typenschilder: zulässiger Druck PS der Bauteile auf der Saugseite (Spielannahme, plausible Werte)
  const BAUTEILE = {
    fgas: [
      { name: 'Kupferrohr EN 12735-1', ps: [46] }, { name: 'Kugelhahn', ps: [45] }, { name: 'Elektronisches Expansionsventil', ps: [35, 45] },
      { name: 'Verdampfer Kühlmöbel', ps: [16, 19, 22, 25, 28] }, { name: 'Verdampfer Kühlzelle', ps: [19, 25, 28, 32] }, { name: 'Druckmessumformer', ps: [30, 34] }
    ],
    co2: [
      { name: 'K65-Kupferrohr', ps: [120] }, { name: 'Kugelhahn', ps: [90, 120] }, { name: 'Elektronisches Expansionsventil', ps: [60, 90] },
      { name: 'Verdampfer Kühlmöbel', ps: [45, 52, 60] }, { name: 'Verdampfer Kühlzelle', ps: [45, 60] }, { name: 'Druckmessumformer', ps: [60] }
    ]
  };
  const SICHERHEITSVENTIL = { R513A: 16, R448A: 22, R744: 45 };

  const NAMEN = {
    NK: ['Molkereiregal', 'Obst & Gemüse', 'Fleischtheke', 'Wurst SB', 'Käsetheke', 'Getränkekühlung', 'Kühlzelle Molkerei', 'Kühlzelle Fleisch', 'Fischtheke', 'Feinkost', 'Backwaren-Kühlung', 'Blumenkühlung'],
    TK: ['TK-Truhen', 'TK-Schrank Eis', 'TK-Zelle', 'TK-Inseln', 'TK-Schrank Pizza', 'TK-Zelle Fleisch', 'Eistruhen Kasse', 'TK-Schrank Gemüse']
  };
  const STELLEN = ['T-Stück Abzweig', 'Bogen', 'Kugelhahn', 'Muffe', 'Bogen', 'Reduzierung', 'Verdampferanschluss'];

  const mulberry = s => G.referenz.mulberry(s >>> 0);
  const runde = (x, n = 2) => Math.round(x * 10 ** n) / 10 ** n;
  const klemm = (x, a, b) => Math.max(a, Math.min(b, x));
  /** Sättigungsdampfdruck von Wasser in mbar (Magnus-Formel) */
  const pWasser = t => 6.112 * Math.exp(17.62 * t / (243.12 + t));

  function erstelle(KP) {
    const A = ANNAHMEN;

    // ==================== Einsatz ====================
    /**
     * Ein Inbetriebnahme-Einsatz aus einem Maschinenraum-Auftrag (Verbund oder Booster) und der eingebauten Auslegung.
     * stufen: Verdichter der geregelten Saugseite in kW Kälteleistung (bei Frühlingstag).
     */
    function einsatz(auftrag, design, seed) {
      const rng = mulberry((seed ^ 0x2c1b3c6d) + 17);
      const booster = auftrag.art === 'booster';
      const kreis = booster ? 'NK' : (auftrag.kreis || 'NK');
      const medium = auftrag.medium, q = auftrag.qTag;
      const teV = booster ? auftrag.teMT : auftrag.teV, dT = booster ? auftrag.dtMT : auftrag.dT;
      // Netz: Hauptleitung + ein Strang je Kühlstelle (bzw. Gruppe)
      const n = klemm(Math.round(q / (kreis === 'TK' ? 3.5 : 4.5)), 4, 9);
      const namen = NAMEN[kreis].slice().sort(() => rng() - 0.5).slice(0, n);
      const straenge = [{ name: 'Hauptleitung am Verbund', stellen: ['Verbundanschluss', 'Bogen', 'Steigleitung unten', 'Steigleitung oben', 'Bogen', 'Verteiler'] }];
      for (const nm of namen) {
        const k = 3 + Math.floor(rng() * 3), st = [STELLEN[0]];
        for (let i = 1; i < k; i++) st.push(STELLEN[1 + Math.floor(rng() * (STELLEN.length - 2))]);
        st.push(STELLEN[STELLEN.length - 1]);
        straenge.push({ name: nm, stellen: st });
      }
      // Typenschilder
      const art = medium === 'R744' ? 'co2' : 'fgas';
      const schilder = BAUTEILE[art].map(b => ({ name: b.name, ps: b.ps[Math.floor(rng() * b.ps.length)] }));
      schilder.push({ name: 'Sicherheitsventil Saugseite (Ansprechdruck)', ps: SICHERHEITSVENTIL[medium] });
      const psMin = Math.min(...schilder.map(s => s.ps));
      // Leck: in gut der Hälfte der Einsätze
      const leck = rng() < 0.6 ? { s: Math.floor(rng() * straenge.length), j: 0, anteil: 0.012 + rng() * 0.02 } : null;
      if (leck) leck.j = Math.floor(rng() * straenge[leck.s].stellen.length);
      const tStart = Math.round(12 + rng() * 10), tEnde = tStart + Math.round(-7 + rng() * 11);
      // Volumen (Liter) und Füllmenge
      const volumen = Math.round(60 + q * (booster ? 3.2 : 4.5) + (booster ? auftrag.qLT * 3 : 0));
      const fuellSoll = Math.round(booster ? 0.9 * q + 1.3 * auftrag.qLT + 25 : (kreis === 'TK' ? 2.6 : 1.9) * q + 8);
      const nass = rng() < 0.35;
      const e = {
        seed, art: booster ? 'booster' : 'verbund', medium, kreis, markt: auftrag.markt, ort: auftrag.ort, q, teV, dT, auftrag, design,
        straenge, schilder, psMin, leck, tStart, tEnde, volumen, nass,
        wasserFrei: nass ? Math.round(25 + rng() * 60) : 0, wasserGebunden: runde((nass ? 5 : 1) + rng() * (nass ? 4 : 1.5), 1),
        schlauchLeck: rng() < 0.3,
        fuellSoll, fuellPlan: Math.round(fuellSoll * (0.88 + rng() * 0.24)), sammlerKg: Math.round(fuellSoll * 0.6),
        tRaum: Math.round(14 + rng() * 8)
      };
      e.regel = regelstrecke(e, rng);
      // Eingebautes Expansionsventil (Kapazität in % der Verdampferleistung). Oft eine Nummer zu groß („war auf Lager“).
      e.ventilKap = ANNAHMEN.ventilKap[[1, 2, 2, 3, 3][(seed >>> 3) % 5]];
      return e;
    }

    /** Verdichterstufen und Kühlstellengruppen der geregelten Saugseite */
    function regelstrecke(e, rng) {
      const a = e.auftrag, d = e.design, B = G.maschinenraum.BOOSTER, K = G.maschinenraum.KATALOG, MA = G.maschinenraum.ANNAHMEN;
      const lambda = pi => Math.max(0.2, 1 - MA.schadraum * (Math.pow(pi, 1 / MA.polytrope) - 1));
      let stufen, cop;
      if (e.art === 'booster') {
        const p = KP.booster({ teMT: a.teMT, teMTk: a.teMT + a.dtMT, teLT: a.teLT, teLTk: a.teLT + a.dtLT, qMT: a.qTag, qLT: a.qLT, tAussen: 15 }), b = p.betrieb;
        const kgJeM3h = lambda(p.pHD / b.pMT) * b.rhoMT / 3600;
        stufen = d.mt.map(v => ({ kW: B.mt[v.k].v * kgJeM3h / b.mMTv * a.qTag, fu: !!v.fu, id: B.mt[v.k].id }));
        cop = p.cop;
      } else {
        const p = KP.verbund(a.medium, { teVerbund: a.teV, teKuehlstelle: a.teV + a.dT, tAussen: 15 });
        const kwJeM3h = lambda(p.pHD / p.pSaug) * p.rho1 * p.q0 / 3600;
        stufen = d.verdichter.map(v => ({ kW: K.verdichter[v.k].v * kwJeM3h, fu: !!v.fu, id: K.verdichter[v.k].id }));
        cop = p.cop;
      }
      // FU-Verdichter zuerst
      stufen.sort((x, y) => (y.fu - x.fu) || (y.kW - x.kW));
      const ng = Math.min(6, e.straenge.length - 1), tSet = e.kreis === 'TK' ? -22 : 2;
      const gruppen = [];
      for (let g = 0; g < ng; g++) gruppen.push({ name: e.straenge[g + 1].name, anteil: 0.7 + rng() * 0.6, abtau: (g * 4 + 1 + Math.floor(rng() * 2)) % 12 });
      const summe = gruppen.reduce((s, g) => s + g.anteil, 0);
      gruppen.forEach(g => { g.base = a.qTag * 0.85 * g.anteil / summe; });
      return { stufen, cop, tSet, gruppen, t0n: e.teV, dT: e.dT };
    }

    // ==================== 1 Dichtheitsprüfung ====================
    /** Ergebnis der 24-h-Haltezeit (Manometer in bar Überdruck, Temperaturen in °C) */
    function haltezeit(e, pTest) {
      const pa = A.pAtm, T0 = e.tStart + 273.15, T1 = e.tEnde + 273.15;
      const erwartet = (pTest + pa) * T1 / T0 - pa;
      const ende = (pTest + pa) * T1 / T0 * (1 - (e.leck ? e.leck.anteil : 0)) - pa;
      return { pStart: runde(pTest), pEnde: runde(ende), tStart: e.tStart, tEnde: e.tEnde, erwartet: runde(erwartet) };
    }
    /** Bewertung des Prüfdrucks: 1 = ideal (90–100 % des kleinsten PS) */
    function pruefdruckGuete(e, p) {
      const r = p / e.psMin;
      if (r > 1.0001) return { wert: 0, text: `Zu hoch: ${e.schilder.find(s => s.ps === e.psMin).name} ist nur für ${e.psMin} bar zugelassen.`, ueber: true };
      if (r >= 0.9) return { wert: 1, text: 'Prüfdruck passt: knapp unter dem kleinsten zulässigen Druck.' };
      if (r >= 0.6) return { wert: 0.75, text: 'Etwas niedrig: Kleine Lecks zeigen sich bei höherem Druck deutlicher.' };
      return { wert: 0.4, text: 'Zu niedrig: Kleine Lecks bleiben bei so wenig Druck oft unentdeckt.' };
    }
    /** Lecksuche: Kugelhähne absperren und eine Stunde halten. Fällt der Druck am Verbundmanometer? */
    function halteAbschnitt(e, geschlossen) {
      if (!e.leck) return false;
      return e.leck.s === 0 || !geschlossen.includes(e.leck.s);
    }
    const lecksuchZielMin = e => {
      const n = e.straenge.length - 1;
      return A.halteMin * Math.ceil(Math.log2(n + 1)) + A.sprayMin * Math.ceil((e.leck ? e.straenge[e.leck.s].stellen.length : 4) / 2) + A.reparaturMin + A.halteMin;
    };

    /** Gesamtbewertung Dichtheitsprüfung (0–100). z: { gas, pTest, entscheidung ('dicht'|'suchen'), minuten, gefunden } */
    function bewerteDruckprobe(e, z) {
      const fehler = [];
      let punkte = 100;
      if (z.sauerstoff) { punkte -= 50; fehler.push('Sauerstoff mit Öl unter Druck kann explodieren. Druckproben nur mit Stickstoff!'); }
      if (z.gas === 'luft') { punkte -= 30; fehler.push('Druckluft bringt Feuchte und Öl in die Anlage. Besser trockener Stickstoff.'); }
      const g = pruefdruckGuete(e, z.pTest);
      if (g.ueber) { punkte -= 50; fehler.push(g.text); } else punkte -= Math.round((1 - g.wert) * 30);
      const leckUebersehen = !!e.leck && !z.gefunden;
      if (leckUebersehen) { punkte -= 60; fehler.push('Das Leck wurde übersehen. Die Temperaturkorrektur hätte es gezeigt.'); }
      if (!e.leck && z.entscheidung === 'suchen') fehler.push('Kein Leck: Der Druck ist nur mit der Temperatur gefallen (p/T = konstant).');
      const ziel = e.leck ? lecksuchZielMin(e) : 0;
      const extra = Math.max(0, z.minuten - ziel);
      punkte -= Math.min(40, Math.round(extra / 15));
      return { punkte: klemm(punkte, 0, 100), fehler, leckUebersehen, zielMin: ziel };
    }

    // ==================== 2 Evakuieren ====================
    /** Leitwert eines Schlauchs in l/s bei mittlerem Druck p (mbar): laminar + molekular (Luft, 20 °C) */
    const leitwert = (d, l, p) => 136 * d ** 4 / l * p + 12.1 * d ** 3 / l;
    function saugvermoegen(setup, p) {
      const s = A.schlaeuche[setup.schlauch], pumpe = A.pumpen[setup.pumpe];
      let c = leitwert(s.d, s.l, p);
      if (!setup.kerneRaus) { const cv = leitwert(0.2, 1, p); c = 1 / (1 / c + 1 / cv); }  // Ventileinsatz als Engstelle
      c *= setup.zweiseitig ? 2 : 1;
      const sp = pumpe.s * Math.max(0, 1 - 0.01 / Math.max(p, 0.011));
      return 1 / (1 / sp + 1 / c);
    }
    function evakuierStart(e, setup) {
      const vorbereitung = A.pumpen[setup.pumpe].min + (setup.kerneRaus ? A.kerneMin : 0) + (setup.zweiseitig ? A.zweiseitigMin : 0);
      return { setup, t: vorbereitung, p: 1013, wFrei: e.wasserFrei + (e.luftFeuchte || 0), wGeb: e.wasserGebunden, heizAb: null, schlauchLeck: e.schlauchLeck,
        leckUebersehen: !!e.leckUebersehen, verlauf: [[vorbereitung, 1013]], fehler: [], haltetests: 0 };
    }
    const tWand = z => z.heizAb != null && z.t >= z.heizAb ? A.heizTemp : null;
    /** Gaslast in mbar·l/s: gebundene Feuchte (Desorption), Leck, Schlauchleck */
    function gaslast(e, z, T) {
      const tau = A.tauBindungH * 3600 / (T > 25 ? 3 : 1);
      const rate = z.wGeb / tau;                       // g/s
      const qW = rate * 1345 * (T + 273.15) / 291;     // 1 g Wasserdampf ≈ 1345 mbar·l bei 18 °C
      return { qW, rate, qL: (z.leckUebersehen ? 0.6 : 0) + (z.schlauchLeck ? 0.35 : 0) };
    }
    /** Pumpt `minuten` lang weiter. Gibt neue Verlaufspunkte zurück. */
    function evakuiere(e, z, minuten) {
      const V = e.volumen, dt = 5, schritte = Math.round(minuten * 60 / dt), neu = [];
      for (let i = 0; i < schritte; i++) {
        const T = tWand(z) ?? e.tRaum, pw = pWasser(T);
        const S = saugvermoegen(z.setup, z.p);
        const g = gaslast(e, z, T);
        z.wGeb = Math.max(0, z.wGeb - g.rate * dt);
        let dp = (-S * z.p + g.qW + g.qL) / V * dt;
        let p = Math.max(0.005, z.p + dp);
        if (z.wFrei > 0 && p < pw) {
          // freies Wasser verdampft: Druck bleibt beim Wasserdampfdruck, bis es weg ist
          const sw = saugvermoegen(z.setup, pw);
          z.wFrei = Math.max(0, z.wFrei - sw * pw * 216.5 / (T + 273.15) / 1000 * dt);
          p = pw;
        }
        z.p = p; z.t += dt / 60;
        if (i % 12 === 11) neu.push([runde(z.t, 1), runde(z.p, 3)]);
      }
      z.verlauf.push(...neu);
      return neu;
    }
    function heizen(z) { if (z.heizAb == null) { z.heizAb = z.t + A.heizenMin; return true; } return false; }
    /** Haltetest: Pumpe absperren, 30 min beobachten */
    function haltetest(e, z) {
      const V = e.volumen, T = tWand(z) ?? e.tRaum, pw = pWasser(T), dt = 5, p0 = z.p;
      let p = p0, pFeuchte = 0, pLeck = 0; const verlauf = [[0, runde(p0, 3)]];
      for (let s = dt; s <= A.haltetestMin * 60; s += dt) {
        const g = gaslast(e, z, T);
        let dW = (z.wFrei > 0 ? 50 : g.qW) * Math.max(0, 1 - p / pw) / V * dt;
        const dL = g.qL / V * dt;
        pFeuchte += dW; pLeck += dL; p += dW + dL;
        if (s % 60 === 0) verlauf.push([s / 60, runde(p, 3)]);
      }
      z.t += A.haltetestMin; z.haltetests++;
      const anstieg = p - p0;
      let ursache = 'ok';
      if (p0 > A.zielMbar * 1.0001 || anstieg > A.anstiegGrenze) ursache = pLeck > pFeuchte ? (z.leckUebersehen ? 'leck' : 'schlauch') : 'feuchte';
      z.p = p;
      return { verlauf, p0, pEnde: p, anstieg, ursache, ziel: p0 <= A.zielMbar * 1.0001 };
    }
    /** Entscheidung nach dem Haltetest: 'fertig' | 'weiter' | 'nachziehen' | 'leck' */
    function entscheideVakuum(e, z, test, wahl) {
      const u = test.ursache;
      if (wahl === 'fertig') {
        if (u === 'ok') return { ok: true, fertig: true, text: 'Trocken und dicht: Der Druck bleibt stehen.' };
        z.fehler.push(u === 'feuchte' ? 'Restfeuchte in der Anlage: Sie bildet mit Kältemittel und Öl Säure und kann Ventile vereisen.' : u === 'schlauch' ? 'Der Druck stieg wegen eines undichten Schlauchanschlusses.' : 'Die Anlage ist undicht.');
        return { ok: false, fertig: true, text: 'Leider falsch: ' + z.fehler[z.fehler.length - 1] };
      }
      if (wahl === 'nachziehen') {
        z.t += 10;
        if (z.schlauchLeck) { z.schlauchLeck = false; return { ok: true, text: 'Der Schlauchanschluss am Vakuummeter war locker. Jetzt ist er dicht.' }; }
        return { ok: u === 'ok', text: 'Die Anschlüsse waren fest. Daran lag es nicht.' };
      }
      if (wahl === 'leck') {
        if (z.leckUebersehen) { z.t += 180; z.leckUebersehen = false; z.p = 1013; z.verlauf.push([runde(z.t, 1), 1013]); return { ok: true, text: 'Du findest das Leck, lötest nach und prüfst erneut. Danach evakuierst du von vorn.' }; }
        z.t += 120; z.fehler.push('Unnötige Lecksuche.'); return { ok: false, text: 'Kein Leck gefunden – zwei Stunden umsonst gesucht.' };
      }
      // weiter evakuieren
      return { ok: u !== 'ok' && u !== 'schlauch' && u !== 'leck', text: u === 'feuchte' ? 'Richtig: Restfeuchte. Weiter evakuieren, Wärme hilft.' : u === 'ok' && !test.ziel ? 'Das Ziel ist noch nicht erreicht. Weiter evakuieren.' : 'Weiter evakuieren.' };
    }
    /** Optimale Zeit (beste Ausrüstung, Heizen wenn nass) */
    function evakuierZielMin(e) {
      return Math.min(evakuierZiel1(e, false), evakuierZiel1(e, true));
    }
    function evakuierZiel1(e, heiz) {
      const z = evakuierStart({ ...e, schlauchLeck: false }, { pumpe: 'gross', schlauch: 'vakuum', kerneRaus: true, zweiseitig: true });
      z.schlauchLeck = false; z.leckUebersehen = false;
      if (heiz) heizen(z);
      for (let i = 0; i < 400 && z.p > A.zielMbar; i++) evakuiere(e, z, 5);
      // so lange weiter, bis der Haltetest besteht
      for (let k = 0; k < 40; k++) {
        const kopie = JSON.parse(JSON.stringify(z)), t = haltetest(e, kopie);
        if (t.ursache === 'ok') break;
        evakuiere(e, z, 10);
      }
      return Math.round(z.t + A.haltetestMin);
    }
    function bewerteVakuum(e, z) {
      const ziel = evakuierZielMin(e);
      let punkte = 100 * klemm(ziel / Math.max(1, z.t), 0, 1) ** 0.7;
      punkte -= 35 * z.fehler.length;
      return { punkte: Math.round(klemm(punkte, 0, 100)), zielMin: ziel, minuten: Math.round(z.t), fehler: z.fehler.slice() };
    }

    // ==================== 3 Befüllen ====================
    function fuellStart(e) {
      return { t: 0, kg: 0, kgGas: 0, laeuft: false, anzeige: 0, fehler: [], fraktioniert: false, trockeneis: false, schlag: false, log: [] };
    }
    const sammlerWahr = (e, kg) => klemm((kg - (e.fuellSoll - 0.4 * e.sammlerKg)) / e.sammlerKg * 100, 0, 100);
    /** Druck im Stillstand (bar abs): Gasphase ideal, mit Flüssigkeit Sättigungsdruck bei Raumtemperatur */
    function druckStillstand(e, z) {
      const T = e.tRaum + 273.15;
      const pSat = KP.pSat(e.medium, Math.min(e.tRaum, e.medium === 'R744' ? 30 : 50));
      if (z.kg - z.kgGas > 0.01) return pSat;
      const R = e.medium === 'R744' ? 0.1889 : e.medium === 'R448A' ? 0.0965 : 0.0765;   // kJ/(kg·K)
      return Math.min(pSat, z.kg * R * T / (e.volumen / 1000) / 100);
    }
    function zeitVergeht(e, z, min) {
      z.t += min;
      const wahr = z.laeuft ? sammlerWahr(e, z.kg) : 0;
      z.anzeige = wahr + (z.anzeige - wahr) * Math.exp(-min / A.anzeigeTauMin);
    }
    /** Füllen: phase 'gas'|'fluessig', anschluss 'fluessig'|'saug', kg (+) oder Absaugen (−) */
    function fuelle(e, z, { phase, anschluss, kg }) {
      const meld = [];
      if (kg < 0) {
        const weg = Math.min(z.kg, -kg); z.kg -= weg; z.kgGas = Math.min(z.kgGas, z.kg);
        zeitVergeht(e, z, A.fuelleMin.absaugen2 * weg / 2);
        return { meld: [`${runde(weg, 0)} kg mit dem Absauggerät zurückgewonnen.`] };
      }
      if (e.medium === 'R744' && phase === 'fluessig' && druckStillstand(e, z) < A.tripelBar && !z.laeuft) {
        z.trockeneis = true; z.fehler.push('Flüssiges CO₂ unter 5,2 bar (Tripelpunkt) wird zu Trockeneis.');
        zeitVergeht(e, z, A.trockeneisMin);
        return { meld: ['❄️ Trockeneis! Unter dem Tripelpunkt (5,2 bar) wird flüssiges CO₂ fest und verstopft Leitung und Ventile. 45 min Auftauen.'], ereignis: 'trockeneis' };
      }
      if (z.laeuft && anschluss === 'saug' && phase === 'fluessig') {
        z.schlag = true; z.fehler.push('Flüssigkeit in die Saugseite eines laufenden Verdichters: Flüssigkeitsschlag.');
        meld.push('🔨 Die Verdichter klopfen: Flüssigkeit auf der Saugseite! Flüssig nur auf der Flüssigkeitsseite füllen.');
      }
      if (e.medium === 'R448A' && phase === 'gas') {
        z.kgGas += kg;
        if (z.kgGas >= 1 && !z.fraktioniert) {
          z.fraktioniert = true; z.fehler.push('R448A ist zeotrop und muss flüssig eingefüllt werden.');
          zeitVergeht(e, z, A.fraktionMin); z.kg = 0; z.kgGas = 0;
          return { meld: ['⚗️ R448A ist ein zeotropes Gemisch: Gasförmig entnommen verschiebt sich die Zusammensetzung. Alles absaugen, neu füllen (2,5 h).'], ereignis: 'fraktion' };
        }
      } else if (phase === 'gas') z.kgGas += kg;
      z.kg += kg;
      const min = phase === 'gas' ? A.fuelleMin.gas1 * kg : kg >= 5 ? A.fuelleMin.fluessig5 * kg / 5 : A.fuelleMin.fluessig1 * kg;
      zeitVergeht(e, z, min);
      return { meld };
    }
    function starte(e, z) {
      if (z.laeuft) return { ok: true };
      zeitVergeht(e, z, A.startMin);
      if (z.kg < 0.5 * e.fuellPlan) return { ok: false, meld: 'Niederdruckstörung: Es ist noch viel zu wenig Kältemittel drin.' };
      z.laeuft = true; return { ok: true, meld: 'Verbund läuft. Die Füllstandsanzeige reagiert mit Verzögerung.' };
    }
    function warte(e, z) { zeitVergeht(e, z, A.fuelleMin.warten); }
    function fuellZielMin(e) {
      const gasAnteil = e.medium === 'R744' ? Math.ceil(A.tripelBar * 1.2 * (e.volumen / 1000) * 100 / (0.1889 * (e.tRaum + 273.15))) : 0;
      return Math.round(gasAnteil * A.fuelleMin.gas1 + (e.fuellSoll - gasAnteil) / 5 * A.fuelleMin.fluessig5 + A.startMin + 3 * A.fuelleMin.warten);
    }
    function bewerteFuellung(e, z) {
      const L = sammlerWahr(e, z.kg), [a, b] = A.sammlerZiel;
      const abw = L < a ? a - L : L > b ? L - b : 0;
      let punkte = 100 - abw * 3;
      const ziel = fuellZielMin(e);
      punkte -= Math.min(25, Math.max(0, z.t - ziel) / 4);
      punkte -= 30 * z.fehler.length;
      if (!z.laeuft) punkte = Math.min(punkte, 20);
      return { punkte: Math.round(klemm(punkte, 0, 100)), sammler: L, kg: z.kg, zielMin: ziel, fehler: z.fehler.slice(),
        text: L < 10 ? 'Zu wenig: Blasen im Schauglas, die Expansionsventile bekommen Gas statt Flüssigkeit.' : L > 80 ? 'Viel zu viel: Der Sammler ist fast voll, im Sommer steigt der Hochdruck bis zur Abschaltung.' : abw ? 'Füllstand außerhalb von 30–50 %.' : 'Füllstand im Zielbereich.' };
    }
    /** F-Gase-Verordnung: CO₂-Äquivalent und Dichtheitskontrollen */
    function fgasPflichten(e, kg) {
      const gwp = G.KAELTEMITTEL && G.KAELTEMITTEL[e.medium] ? G.KAELTEMITTEL[e.medium].gwp : ({ R513A: 631, R448A: 1387, R744: 1 })[e.medium];
      const t = kg * gwp / 1000;
      const intervall = e.medium === 'R744' ? null : t >= 500 ? 3 : t >= 50 ? 6 : t >= 5 ? 12 : null;
      return { gwp, tCO2e: t, intervall };
    }

    // ==================== 4 Einregeln ====================
    const WERKSEINSTELLUNG = { sp: null, nz: 0.5, delay: 20, kp: 60, tn: 20, staffel: 0 };
    function werkseinstellung(e) { return { ...WERKSEINSTELLUNG, sp: e.teV - 2 }; }
    function gauss(rng) { const u = Math.max(1e-9, rng()), v = rng(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
    function lastprofil(h) {
      if (h >= 7 && h < 9) return 1.15;
      if (h >= 9 && h < 20) return 1;
      if (h >= 20 && h < 21) return 0.75;
      return 0.55;   // Nachtabdeckung
    }
    /**
     * Saugdruckregelung über 24 h (Neutrale Zone + PI am Frequenzumrichter).
     * par: { sp (°C), nz (K), delay (s), kp (%/K), tn (s) }
     */
    function saugdruckStart(e, par, opt = {}) {
      const R = e.regel, dt = opt.dt || 2, dauer = (opt.stunden || 24) * 3600, rng = mulberry(e.seed * 7 + 3);
      const stufen = R.stufen, hatFU = stufen.some(s => s.fu), qd = e.q;
      const Cs = 12 * qd, totZeit = Math.round(10 / dt);   // Speichermasse Saugseite (Kältemittel, Verdampfer, Rohr)
      // Abtauplan: Werkseinstellung = alle Kühlstellen gleichzeitig; gestaffelt = je Gruppe um `staffel` Stunden versetzt
      const grp = R.gruppen.map((g, i) => {
        const ua = 1.5 * 1.15 * g.base / (R.tSet - (R.t0n + R.dT));
        const abtau = par.staffel == null ? g.abtau : (1 + i * par.staffel) % 12;
        return { ...g, abtau, ua, C: 600 * g.base, T: R.tSet + (rng() - 0.5), offen: false, rausch: 0 };
      });
      let pel15 = 0, spitze = 0;
      let t0 = par.sp, y = 50, I = 0, fHz = 50, up = 0, down = 0, lp = 0, ware = 0, energie = 0, sumE2 = 0, n = 0;
      const an = stufen.map(() => false), seitWechsel = stufen.map(() => -1e9), starts = stufen.map(() => 0), stundenStarts = stufen.map(() => new Array(24).fill(0));
      const puffer = new Array(totZeit + 1).fill(par.sp);
      const verlauf = [];
      let s = 0, k = 0, qEv = 0, qV = 0, tmLetzt = par.sp;
      function schritt() {
        const h = s / 3600, prof = lastprofil(h % 24);
        qEv = 0; let heiz = 0;
        for (const g of grp) {
          if (k % 30 === 0) g.rausch = klemm(g.rausch * 0.9 + gauss(rng) * 0.04, -0.2, 0.2);
          const abtau = ((h % 12) >= g.abtau && (h % 12) < g.abtau + A.abtauDauerH);
          const qInf = g.base * prof * (1 + g.rausch) + (abtau ? 0.3 * g.base : 0);
          if (abtau) { g.offen = false; heiz += A.abtauHeizung * g.base; }
          else if (g.T > R.tSet + 1) g.offen = true;
          else if (g.T < R.tSet - 1) g.offen = false;
          const q = g.offen ? Math.max(0, g.ua * (g.T - (t0 + R.dT))) : 0;
          qEv += q;
          g.T += (qInf - q) * dt / g.C;
          if (g.T > R.tSet + A.warenGrenzeK) ware += (g.T - R.tSet - A.warenGrenzeK) * dt / 3600;
        }
        qV = 0;
        const faktor = 1 + 0.035 * (t0 - R.t0n);
        stufen.forEach((st, i) => { if (an[i]) qV += st.kW * (st.fu ? fHz / 50 : 1) * faktor; });
        t0 += (qEv - qV) * dt / Cs;
        const pel = qV / (R.cop * (1 + 0.03 * (t0 - R.t0n))) + heiz;   // Verdichter + elektrische Abtauheizungen
        energie += pel * dt / 3600;
        pel15 += (pel - pel15) * dt / 900; if (s > 1800) spitze = Math.max(spitze, pel15);   // gleitender 15-min-Mittelwert wie der Lastgangzähler
        // Messung mit Totzeit (Saugleitung, Messumformer)
        puffer.push(t0); const tm = puffer.shift(); tmLetzt = tm;
        const fehler = tm - par.sp;
        sumE2 += fehler * fehler; n++;
        // Niederdruck-Sicherheitskette
        if (tm < par.sp - 8 && an.some(Boolean)) { an.fill(false); lp++; }
        // PI am Frequenzumrichter
        const fu = stufen.findIndex(st => st.fu);
        if (hatFU && an[fu]) {
          I = klemm(I + fehler * dt / par.tn, -100 / par.kp, 200 / par.kp);
          y = klemm(par.kp * (fehler + I) + 50, 0, 100);
        }
        const fSoll = 30 + 40 * y / 100;
        fHz += klemm(fSoll - fHz, -2 * dt, 2 * dt);   // Rampe 2 Hz/s
        // Stufenschaltung mit neutraler Zone
        const voll = !hatFU || !an[fu] || y >= 99, leer = !hatFU || !an[fu] || y <= 1;
        if (fehler > par.nz && voll) up += dt; else up = 0;
        if (fehler < -par.nz && leer) down += dt; else down = 0;
        const sperre = i => s - seitWechsel[i] >= 120;   // Mindeststillstand/-laufzeit 2 min
        if (up >= par.delay) {
          let i = hatFU && !an[fu] ? fu : stufen.findIndex((st, j) => !an[j] && !st.fu && sperre(j));
          if (i >= 0 && sperre(i)) { an[i] = true; seitWechsel[i] = s; starts[i]++; stundenStarts[i][Math.floor(h) % 24]++; if (stufen[i].fu) { fHz = 30; I = -50 / par.kp; y = 0; } }
          up = 0;
        }
        if (down >= par.delay / 2 || (fehler < -(par.nz + 3) && down > 0)) {   // abschalten schneller, unterhalb der Zone sofort
          let i = -1;
          for (let j = stufen.length - 1; j >= 0; j--) if (an[j] && !stufen[j].fu && sperre(j)) { i = j; break; }
          if (i < 0 && hatFU && an[fu] && sperre(fu)) i = fu;
          if (i >= 0) { an[i] = false; seitWechsel[i] = s; }
          down = 0;
        }
        if (k % Math.round(60 / dt) === 0) verlauf.push([runde(h, 3), runde(t0, 2), an.filter(Boolean).length, runde(hatFU && an[fu] ? fHz : 0, 0), runde(grp.reduce((m, g) => Math.max(m, g.T), -99), 2)]);
        s += dt; k++;
      }
      function lauf(bis) { while (s < bis) schritt(); }
      function ergebnis() {
      const startsMaxH = Math.max(...stundenStarts.map(l => Math.max(...l)));
      const ueberStarts = stundenStarts.reduce((sum, l) => sum + l.reduce((x, v) => x + Math.max(0, v - A.startsGrenze), 0), 0);
      const kosten = energie * A.strompreis + starts.reduce((a, b) => a + b, 0) * A.startKosten + ueberStarts * 5 + ware * A.warenKosten + lp * A.lpAbschaltKosten + spitze * A.spitzeJeKW;
      return { verlauf, energie, starts, startsMaxH, ware, lp, rms: Math.sqrt(sumE2 / n), kosten, par, spitze, gruppenAbtau: grp.map(g => g.abtau) };
      }
      /** Momentaufnahme für das Fließbild (Leitstand) */
      function zustand() {
        const fu = stufen.findIndex(st => st.fu);
        return { s, h: s / 3600, t0, tm: tmLetzt, an: an.slice(), fHz: hatFU && an[fu] ? fHz : 0, y, qEv, qV, lp, ware, energie, starts: starts.reduce((a, b) => a + b, 0),
          kuehlstellen: grp.map(g => ({ T: g.T, offen: g.offen, abtau: ((s / 3600 % 12) >= g.abtau && (s / 3600 % 12) < g.abtau + A.abtauDauerH) })), tSet: R.tSet, spitze: pel15 };
      }
      return { dt, dauer, schritt, lauf, ergebnis, zustand, verlauf, par, get s() { return s; } };
    }
    /**
     * Saugdruckregelung über 24 h (Neutrale Zone + PI am Frequenzumrichter).
     * par: { sp (°C), nz (K), delay (s), kp (%/K), tn (s) }
     */
    function saugdruckSim(e, par, opt = {}) { const st = saugdruckStart(e, par, opt); st.lauf(st.dauer); return st.ergebnis(); }

    /** Planungsbüro: Koordinatensuche über die Reglerparameter */
    function saugdruckReferenz(e) {
      const sim = p => saugdruckSim(e, p, { dt: 5 }), alle = [];
      let best = { sp: e.teV, nz: 1.5, delay: 90, kp: 25, tn: 120, staffel: 2 }, bk = sim(best).kosten;
      const raster = { sp: [-2, -1, 1, 2, 3, 4, 5, 6].map(d => e.teV + d), nz: [0.5, 1, 1.5, 2, 3], delay: [30, 60, 90, 150, 240], kp: [10, 25, 40, 60], tn: [30, 60, 120, 240, 400], staffel: A.abtauStaffel };
      for (const key of ['staffel', 'sp', 'nz', 'delay', 'kp', 'tn', 'sp']) for (const v of raster[key]) {
        const p = { ...best, [key]: v }, k = sim(p).kosten;
        alle.push([k, p]);
        if (k < bk) { best = p; bk = k; }
      }
      // die besten Kandidaten fein nachrechnen (gleiche Schrittweite wie der Probelauf)
      const fein = alle.sort((a, b) => a[0] - b[0]).slice(0, 5).map(([, p]) => saugdruckSim(e, p));
      const r = fein.reduce((a, b) => b.kosten < a.kosten ? b : a);
      return { par: r.par, ergebnis: r };
    }
    function bewerteSaugdruck(sim, ref) {
      const r = (sim.kosten + 2) / (ref.ergebnis.kosten + 2);
      return Math.round(klemm(100 * (1 - (r - 1) / 0.8), 0, 100));
    }

    /**
     * Überhitzungsregelung eines Verdampfers (elektronisches Expansionsventil), 2 h.
     * par: { sp (K), kp (%/K), tn (s), kap (% der Verdampferleistung, Standard: eingebautes Ventil) }
     * Ventil zu klein: schafft den Abtausturm nicht (Überhitzung läuft weg). Ventil zu groß: hohe Streckenverstärkung,
     * jeder Schritt des Ventils (1 %) ist viel Kältemittel → Pendeln.
     */
    function ueberhitzungStart(e, par, opt = {}) {
      const rng = mulberry(e.seed * 13 + 5), dt = 0.5, dauer = (opt.minuten || 120) * 60;
      const tot = Math.round(15 / dt), tau = 40;
      const puffer = new Array(tot + 1).fill(30);
      let sh = 8, rausch = 0, I = 0, u = 30, last = 1, naechste = 0, sumSH = 0, sumSH2 = 0, n = 0, nass = 0, nassEreignisse = 0, warNass = false;
      const verlauf = [];
      let s = 0, k = 0, shAnzLetzt = 8, lastLetzt = 1, sitz = 0, amSitz = 0, amAnschlag = 0;
      function schritt() {
        if (s >= naechste) { last = 0.7 + rng() * 0.6; naechste = s + (8 + rng() * 8) * 60; }
        // Abtauende (Abtausturm) nach 60 min, Ladenschluss mit Nachtrollos ab 85 min (Teillast)
        const lastJetzt = s > 3600 && s < 3600 + 600 ? 1.6 : s > 5100 ? 0.4 : last;
        puffer.push(Math.round(u)); const uv = puffer.shift();
        // Nahe am Ventilsitz (unter 20 % Hub) ist der Durchfluss schlecht definiert: er schwankt mit dem Strömungsbild
        if (k % Math.round(20 / dt) === 0) sitz = gauss(rng);
        const sitzFaktor = uv < 20 ? 1 + 0.6 * (1 - uv / 20) * sitz : 1;
        const f = Math.max(0, uv / 100 * (par.kap || e.ventilKap || 200) / 100 * sitzFaktor) / lastJetzt;
        const shSS = Math.max(0, 18 * (1 - f));        // f ≥ 1: Verdampfer läuft über, Flüssigkeit am Austritt
        sh += (shSS - sh) * dt / tau;
        // unterhalb der minimalen stabilen Überhitzung (MSS) wird das Signal unruhig
        const sigma = 2.2 * Math.exp(-Math.max(0, sh - 0.5) / 2);
        rausch += -rausch * dt / 6 + sigma * gauss(rng) * Math.sqrt(2 * dt / 6);
        const shMess = sh + rausch;
        const shAnz = Math.max(0, shMess); shAnzLetzt = shAnz; lastLetzt = lastJetzt;
        if (shMess < 0.5) { nass += dt; if (!warNass) nassEreignisse++; warNass = true; } else if (shMess > 1.5) warNass = false;
        sumSH += shAnz; sumSH2 += shAnz * shAnz; n++;
        if (uv < 15) amSitz += dt; else if (uv >= 99) amAnschlag += dt;
        const fehler = shAnz - par.sp;
        I = klemm(I + fehler * dt / par.tn, -100 / par.kp, 100 / par.kp);
        u = klemm(30 + par.kp * (fehler + I), 0, 100);
        if (k % Math.round(10 / dt) === 0) verlauf.push([runde(s / 60, 2), runde(shAnz, 2), runde(u, 1)]);
        s += dt; k++;
      }
      function lauf(bis) { while (s < bis) schritt(); }
      function ergebnis() {
      const mittel = sumSH / n, std = Math.sqrt(Math.max(0, sumSH2 / n - mittel * mittel));
      // Ventilauslegung: im Betrieb nicht dauernd am Sitz (zu groß) oder am Anschlag (zu klein)
      const sitzAnteil = amSitz / s, anschlagAnteil = amAnschlag / s;
      const punkte = Math.round(klemm(100 - 10 * Math.max(0, mittel - 5) - 4 * nassEreignisse - nass / 10 - 10 * Math.max(0, std - 1.2)
        - 40 * Math.max(0, sitzAnteil - 0.05) - 40 * Math.max(0, anschlagAnteil - 0.05), 0, 100));
      return { verlauf, mittel, std, nass, nassEreignisse, punkte, par, sitzAnteil, anschlagAnteil };
      }
      const zustand = () => ({ s, sitzAnteil: amSitz / Math.max(1, s), anschlagAnteil: amAnschlag / Math.max(1, s), sh: shAnzLetzt, shWahr: sh, u, last: lastLetzt, nass: warNass, nassEreignisse, abtauende: s > 3600 && s < 4200 });
      return { dt, dauer, schritt, lauf, ergebnis, zustand, verlauf, par, get s() { return s; } };
    }
    /** Überhitzungsregelung eines Verdampfers (elektronisches Expansionsventil), 2 h. par: { sp (K), kp (%/K), tn (s) } */
    function ueberhitzungSim(e, par, opt = {}) { const st = ueberhitzungStart(e, par, opt); st.lauf(st.dauer); return st.ergebnis(); }


    /** Planungsbüro für die Überhitzung: Rastersuche */
    function ueberhitzungReferenz(e) {
      let best = null;
      // Stufe 1: grob je Ventilgröße, Stufe 2: fein bei den beiden besten Ventilen
      const grob = ANNAHMEN.ventilKap.map(kap => {
        let b = null;
        for (const sp of [4.5, 5.5]) for (const kp of [3, 8]) for (const tn of [40, 150]) { const r = ueberhitzungSim(e, { sp, kp, tn, kap }); if (!b || r.punkte > b.punkte) b = r; }
        return b;
      }).sort((a, b) => b.punkte - a.punkte);
      for (const kap of grob.slice(0, 2).map(r => r.par.kap)) for (const sp of [4.5, 5, 5.5, 6, 6.5]) for (const kp of [2, 4, 6, 10, 16]) for (const tn of [40, 80, 200]) {
        const r = ueberhitzungSim(e, { sp, kp, tn, kap });
        if (!best || r.punkte > best.punkte) best = r;
      }
      return grob[0].punkte > best.punkte ? grob[0] : best;
    }
    const bewerteUeberhitzung = (sim, ref) => Math.round(klemm(100 * sim.punkte / Math.max(1, ref.punkte), 0, 100));

    /** CO₂: Hochdruck-Kennlinie in drei Stützpunkten (Gaskühleraustritt 32/35/38 °C) */
    const HD_PUNKTE = [{ tGK: 32, w: 0.5 }, { tGK: 35, w: 0.3 }, { tGK: 38, w: 0.2 }];
    function hochdruckPunkt(e, tGK, pHD) {
      const a = e.auftrag;
      return KP.booster({ teMT: a.teMT, teMTk: a.teMT + a.dtMT, teLT: a.teLT, teLTk: a.teLT + a.dtLT, qMT: a.qTag, qLT: a.qLT, tAussen: tGK - 3, tGK, pHD });
    }
    function bewerteHochdruck(e, drucke) {
      let verlust = 0; const punkte = [];
      HD_PUNKTE.forEach((hp, i) => {
        const opt = hochdruckPunkt(e, hp.tGK, null), ist = hochdruckPunkt(e, hp.tGK, drucke[i]);
        const r = ist.cop / opt.cop;
        verlust += hp.w * (1 - r);
        punkte.push({ tGK: hp.tGK, p: drucke[i], cop: ist.cop, copOpt: opt.cop, pOpt: opt.pHD, prozess: ist });
      });
      return { punkte, verlust, wert: Math.round(klemm(100 - verlust * 500, 0, 100)) };
    }

    /**
     * Rückkühlung: Lüfterregelung von Verflüssiger bzw. Gaskühler und (CO₂) Mitteldruck.
     * Verbund par: { dT (K über Außentemperatur), tcMin (°C) } · Booster par: { dT, pMD (bar) }
     * Kleiner Abstand = Lüfter schneller (Leistung ∝ Drehzahl³), dafür niedrigerer Hochdruck.
     */
    const RK = {
      zustaende: [{ ta: -2, h: 1800, last: 0.55 }, { ta: 8, h: 3200, last: 0.7 }, { ta: 16, h: 2400, last: 0.85 }, { ta: 24, h: 1100, last: 0.95 }, { ta: 32, h: 260, last: 1 }],
      // Lüfter auf 100 %: 3 % der Auslegungs-Wärme; dabei schafft der Wärmeübertrager bei Volllast 5 K Abstand (bei Teillast weniger)
      luefterAnteil: 0.03, dTVoll: 5, nMin: 0.15,
      dpEEV: 4, sicherheitsventil: 45, svAbstand: 0.9, dpHPV: 8,
      dT: [3, 4, 5, 6, 7, 8, 10, 12, 15], tcMin: [20, 22, 24, 26, 28, 30, 35], pMD: [30, 32, 34, 36, 38, 40, 42],
      werk: { verbund: { dT: 10, tcMin: 30 }, booster: { dT: 10, pMD: 35 } }
    };
    function rueckkuehlung(e, par) {
      const a = e.auftrag, booster = e.art === 'booster', punkte = [];
      let energie = 0, mangelH = 0;
      const qNenn = (a.qTag + (booster ? a.qLT : 0)) * 1.4;
      for (const z of RK.zustaende) {
        // Abstand bei Lüfter 100 % hängt von der abzugebenden Wärme ab (geschätzt, dann nachgerechnet)
        let dTvoll = RK.dTVoll * z.last, dTist = Math.max(par.dT, dTvoll);
        let pel, waerme, p, probleme = [];
        if (booster) {
          p = KP.booster({ teMT: a.teMT, teMTk: a.teMT + a.dtMT, teLT: a.teLT, teLTk: a.teLT + a.dtLT, qMT: a.qTag * z.last, qLT: a.qLT * z.last, tAussen: z.ta, tGK: z.ta + dTist,
            pMD: par.pMD, pvAnteil: e.design && e.design.pv != null ? 1 : 0 });
          const b = p.betrieb; pel = b.wLT + b.wMT + b.wPV; waerme = a.qTag * z.last + a.qLT * z.last + pel;
          if (par.pMD - b.pMT < RK.dpEEV) probleme.push('eev');
          if (p.pHD - par.pMD < RK.dpHPV) probleme.push('hpv');
        } else {
          p = KP.verbund(a.medium, { teVerbund: a.teV, teKuehlstelle: a.teV + a.dT, tAussen: z.ta, tc: z.ta + dTist, tcMin: par.tcMin });
          const q = a.qTag * z.last; pel = q / p.cop; waerme = q + pel;
          if (p.pHD - p.pSaug < RK.dpEEV) probleme.push('eev');
        }
        // Drehzahl ∝ 1/Abstand (Luftmenge), Leistung ∝ Drehzahl³; hält der Mindestdruck die Verflüssigung hoch, laufen die Lüfter langsamer
        const dTeff = booster ? Math.max(dTist, (p.tKond != null ? p.tKond : p.tGK) - z.ta) : Math.max(dTist, p.tc - z.ta);
        const n = Math.max(RK.nMin, Math.min(1, RK.dTVoll * waerme / qNenn / dTeff));
        const luefter = RK.luefterAnteil * qNenn * n * n * n;
        energie += (pel + luefter) * z.h;
        if (probleme.length) mangelH += z.h;
        punkte.push({ ta: z.ta, h: z.h, pel, luefter, pHD: p.pHD, tc: booster ? null : p.tc, cop: p.cop, probleme });
      }
      const svProblem = booster && par.pMD > RK.sicherheitsventil * RK.svAbstand;
      return { energie, mangelH, svProblem, punkte, par };
    }
    function rueckkuehlungReferenz(e) {
      const booster = e.art === 'booster', liste2 = booster ? RK.pMD : RK.tcMin, key = booster ? 'pMD' : 'tcMin';
      let best = null;
      for (const dT of RK.dT) for (const v of liste2) {
        const r = rueckkuehlung(e, { dT, [key]: v });
        if (r.mangelH > 0 || r.svProblem) continue;
        if (!best || r.energie < best.energie) best = r;
      }
      return best || rueckkuehlung(e, RK.werk[booster ? 'booster' : 'verbund']);
    }
    function bewerteRueckkuehlung(e, par, ref = rueckkuehlungReferenz(e)) {
      const r = rueckkuehlung(e, par), mehr = r.energie / ref.energie - 1;
      const strafe = 60 * r.mangelH / 8760 + (r.svProblem ? 40 : 0) + (r.mangelH > 0 ? 20 : 0);
      return { ...r, ref, mehr, wert: Math.round(klemm(100 - Math.max(0, mehr) * 500 - strafe, 0, 100)) };
    }

    // ==================== Gesamt ====================
    const GEWICHTE = { druckprobe: 0.2, vakuum: 0.2, fuellung: 0.2, einregeln: 0.4 };
    function gesamt(punkte) {
      let s = 0, w = 0;
      for (const [k, g] of Object.entries(GEWICHTE)) if (Number.isFinite(punkte[k])) { s += g * punkte[k]; w += g; }
      const p = w ? s / w : 0;
      const n = p >= 95 ? '1+' : p >= 87 ? '1' : p >= 75 ? '2' : p >= 60 ? '3' : p >= 45 ? '4' : p >= 30 ? '5' : '6';
      const text = { '1+': 'Meisterhafte Inbetriebnahme!', '1': 'Sehr gut – die Anlage läuft wie ein Uhrwerk.', '2': 'Gut – kleine Nacharbeiten.', '3': 'Befriedigend – der Kundendienst kommt öfter vorbei.', '4': 'Ausreichend – läuft, aber holprig.', '5': 'Mangelhaft – da muss jemand nochmal ran.', '6': 'Ungenügend – die Anlage ist so nicht abnahmefähig.' }[n];
      return { punkte: Math.round(p), note: n, text };
    }

    return { einsatz, haltezeit, pruefdruckGuete, halteAbschnitt, bewerteDruckprobe, lecksuchZielMin,
      saugvermoegen, evakuierStart, evakuiere, heizen, haltetest, entscheideVakuum, evakuierZielMin, bewerteVakuum, pWasser,
      fuellStart, fuelle, starte, warte, druckStillstand, sammlerWahr, bewerteFuellung, fuellZielMin, fgasPflichten,
      werkseinstellung, saugdruckStart, ueberhitzungStart, saugdruckSim, saugdruckReferenz, bewerteSaugdruck, ueberhitzungSim,
      ueberhitzungReferenz, bewerteUeberhitzung, HD_PUNKTE, hochdruckPunkt, bewerteHochdruck, gesamt, GEWICHTE,
      RK, rueckkuehlung, rueckkuehlungReferenz, bewerteRueckkuehlung };
  }

  G.inbetriebnahme = { ANNAHMEN, BAUTEILE, erstelle, pWasser };
})(typeof globalThis !== 'undefined' ? globalThis : this);
