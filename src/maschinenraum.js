// Maschinenraum I: Auslegung eines HFKW/HFO-Verbunds (R513A Normalkühlung, R448A Tiefkühlung).
// Physik: Verdichterleistung = Hubvolumen × Liefergrad × Sauggasdichte × Kälte je kg (Kreisprozess
// aus CoolProp-Tabellen). Verflüssigungstemperatur aus Verflüssigergröße und abzuführender Wärme.
// Bewertung über Lebenszykluskosten (10 Jahre); das Planungsbüro probiert alle Kombinationen durch.
(function (root) {
  const G = root.RRGame = root.RRGame || {};

  // Fiktiver Katalog („Kältewerk“), Preise inkl. Montage. Hubvolumen bei 50 Hz.
  const KATALOG = {
    verdichter: [
      { id: 'KV 5', v: 5.5, preis: 1900 }, { id: 'KV 8', v: 8, preis: 2300 }, { id: 'KV 11', v: 11.5, preis: 2800 },
      { id: 'KV 16', v: 16, preis: 3500 }, { id: 'KV 22', v: 22, preis: 4300 }, { id: 'KV 30', v: 30, preis: 5400 },
      { id: 'KV 40', v: 40, preis: 6800 }, { id: 'KV 52', v: 52, preis: 8400 }
    ],
    fu: { preis: 1800, fMin: 30, fMax: 70, verlust: 0.03 },       // Frequenzumrichter (Hz, Umrichterverlust)
    verfluessiger: [
      { id: 'LV 20', qNenn: 20, preis: 2400 }, { id: 'LV 30', qNenn: 30, preis: 3100 }, { id: 'LV 45', qNenn: 45, preis: 4000 },
      { id: 'LV 65', qNenn: 65, preis: 5200 }, { id: 'LV 90', qNenn: 90, preis: 6800 }
    ],
    verfluessigerAbstandK: 10,   // Nennleistung bei 10 K zwischen Verflüssigung und Außenluft
    maxVerdichter: 4, minVerdichter: 2   // Verbund = mindestens zwei parallele Verdichter
  };

  // Annahmen der Bewertung (im Konzept als Spielannahmen benannt)
  const ANNAHMEN = {
    schadraum: 0.04, polytrope: 1.1,       // Liefergrad λ = 1 − c·(π^(1/n) − 1)
    // Schaltspiele: Bei einer Neutralzone ist die Taktfrequenz proportional zur Stufengröße im Verhältnis
    // zur Anlagengröße (Speichermasse) und maximal bei halber Einschaltdauer x:
    // N = 4 · N0 · x · (1 − x) · (ΔQ_Stufe / (0,25 · Q_Auslegung)); Grenze 8 Starts/h je Verdichter.
    startsN0: 6, startsMax: 8,
    taktverlust: 0.02,                     // Energiezuschlag beim Takten
    strompreis: 0.30, waermepreis: 0.11, jahre: 10, wartungJeVerdichter: 150,
    mangelStrafe: 2.0,                     // € je fehlender kWh Kälte (Warenrisiko)
    schaltStrafe: 600,                     // € je Start/h über der Grenze (Verschleiß über 10 Jahre)
    nPlus1Anteil: 0.75,                    // Ausfall des größten Verdichters: Rest deckt 75 % der Sommer-Volllast
    tagStunden: 14, hitzeStunden: 240,
    lastJahreszeit: [0.85, 0.93, 1.0, 0.9], tagNachtK: 4
  };

  /** Jahreslastprofil als wenige Betriebszustände mit Stundenanteil */
  function lastprofil({ qTag, qNacht, tVersatz = 0 }) {
    const J = G.kreisprozess.JAHRESZEITEN, A = ANNAHMEN, z = [];
    J.forEach((j, i) => {
      const hQ = 8760 / 4, hTag = hQ * A.tagStunden / 24 - (j.q === 3 ? A.hitzeStunden : 0);
      z.push({ name: `${j.icon} ${j.name} Tag`, h: hTag, q: qTag * A.lastJahreszeit[i], ta: j.tAussen + A.tagNachtK + tVersatz, q_: j.q, tag: true });
      z.push({ name: `${j.icon} ${j.name} Nacht`, h: hQ * (24 - A.tagStunden) / 24, q: qNacht * A.lastJahreszeit[i], ta: j.tAussen - A.tagNachtK + tVersatz, q_: j.q, tag: false });
    });
    z.push({ name: `🔥 Hitzetage`, h: A.hitzeStunden, q: qTag * 1.12, ta: G.kreisprozess.HITZE.tAussen + tVersatz, q_: 3, tag: true, hitze: true });
    return z;
  }

  function erstelle(KP) {
    const K = KATALOG, A = ANNAHMEN;

    /** Kreisprozess je Betriebszustand und Verflüssiger: tc aus Wärmebilanz (Fixpunktiteration) */
    function betriebspunkt(auftrag, z, vf) {
      const qN = K.verfluessiger[vf].qNenn;
      let tc = z.ta + K.verfluessigerAbstandK, p = null;
      for (let i = 0; i < 6; i++) {
        p = KP.verbund(auftrag.medium, { teVerbund: auftrag.teV, teKuehlstelle: auftrag.teV + auftrag.dT, tAussen: z.ta, tc });
        const wärme = z.q * (1 + 1 / p.cop);
        tc = z.ta + K.verfluessigerAbstandK * wärme / qN;
      }
      p = KP.verbund(auftrag.medium, { teVerbund: auftrag.teV, teKuehlstelle: auftrag.teV + auftrag.dT, tAussen: z.ta, tc });
      const pi = p.pHD / p.pSaug;
      const lambda = Math.max(0.2, 1 - A.schadraum * (Math.pow(pi, 1 / A.polytrope) - 1));
      // Kälteleistung je m³/h Hubvolumen (kW)
      const kwJeM3h = lambda * p.rho1 * p.q0 / 3600;
      return { prozess: p, tc: p.tc, cop: p.cop, lambda, pi, kwJeM3h };
    }

    /** Verbundregelung in einem Betriebszustand */
    function regelung(design, bp, q, qAuslegung) {
      const fu = design.verdichter.find(v => v.fu);
      const fest = design.verdichter.filter(v => v !== fu).map(v => ({ v, q: K.verdichter[v.k].v * bp.kwJeM3h })).sort((a, b) => a.q - b.q);
      const S = [0]; fest.forEach(f => S.push(S[S.length - 1] + f.q));
      const res = { geliefert: q, defizit: 0, starts: new Map(), fuLaeuft: false, takt: false, fHz: null };
      const takte = (wer, x, stufe) => { const n = 4 * A.startsN0 * x * (1 - x) * stufe / (0.25 * qAuslegung); res.starts.set(wer, (res.starts.get(wer) || 0) + n); res.takt = n > 0.01; };
      if (fu) {
        const qFu = K.verdichter[fu.k].v * bp.kwJeM3h, fuMin = qFu * K.fu.fMin / 50, fuMax = qFu * K.fu.fMax / 50;
        let k = S.findIndex(s => s + fuMax >= q);
        if (k < 0) { k = fest.length; res.defizit = q - (S[k] + fuMax); res.geliefert = S[k] + fuMax; res.fuLaeuft = true; res.fHz = K.fu.fMax; return res; }
        const r = q - S[k];
        res.fuLaeuft = true;
        if (r >= fuMin) { res.fHz = 50 * r / qFu; return res; }
        if (k === 0) { takte(fu, Math.max(0, r) / fuMin, fuMin); res.fHz = K.fu.fMin; return res; }
        const unten = S[k - 1] + fuMax, oben = S[k] + fuMin;
        takte(fest[k - 1].v, (q - unten) / (oben - unten), oben - unten); return res;
      }
      if (q > S[S.length - 1]) { res.defizit = q - S[S.length - 1]; res.geliefert = S[S.length - 1]; return res; }
      const k = S.findIndex(s => s >= q);
      if (k > 0 && S[k] > q) takte(fest[k - 1].v, (q - S[k - 1]) / (S[k] - S[k - 1]), S[k] - S[k - 1]);
      return res;
    }

    /** Bewertet eine Auslegung über das Jahr. punkteCache: vorberechnete Betriebspunkte je Verflüssiger. */
    function bewerte(auftrag, design, cache = vorberechnen(auftrag)) {
      const n = design.verdichter.length;
      const invest = design.verdichter.reduce((s, v) => s + K.verdichter[v.k].preis + (v.fu ? K.fu.preis : 0), 0) + K.verfluessiger[design.verfluessiger].preis;
      let eKWh = 0, kaelteKWh = 0, defizitKWh = 0, mangelH = 0, startsMax = 0;
      const zustaende = auftrag.zustaende.map((z, i) => {
        const bp = cache[design.verfluessiger][i], r = regelung(design, bp, z.q, auftrag.qTag);
        const zuschlag = (r.fuLaeuft ? K.fu.verlust : 0) + (r.takt ? A.taktverlust : 0);
        const e = r.geliefert / bp.cop * (1 + zuschlag);
        eKWh += e * z.h; kaelteKWh += r.geliefert * z.h; defizitKWh += r.defizit * z.h; if (r.defizit > 0.01) mangelH += z.h;
        for (const s of r.starts.values()) startsMax = Math.max(startsMax, s);
        const kapazitaet = design.verdichter.reduce((s, v) => s + K.verdichter[v.k].v * bp.kwJeM3h * (v.fu ? K.fu.fMax / 50 : 1), 0);
        return { ...z, tc: bp.tc, cop: bp.cop, lambda: bp.lambda, kapazitaet, geliefert: r.geliefert, defizit: r.defizit, starts: Math.max(0, ...r.starts.values()), fHz: r.fHz, eKW: e };
      });
      // N+1: Ausfall des größten Verdichters im Sommer-Tagbetrieb
      // (bei Teilbewertungen eines Quartals ohne Sommerzustand: der Zustand mit der höchsten Last)
      let sommer = auftrag.zustaende.findIndex(z => z.q_ === 3 && z.tag && !z.hitze);
      if (sommer < 0) sommer = auftrag.zustaende.reduce((best, z, i, l) => z.q > l[best].q ? i : best, 0);
      const bpS = cache[design.verfluessiger][sommer];
      const leistungen = design.verdichter.map(v => K.verdichter[v.k].v * bpS.kwJeM3h * (v.fu ? K.fu.fMax / 50 : 1));
      const ohneGroessten = leistungen.reduce((a, b) => a + b, 0) - Math.max(...leistungen);
      const nPlus1 = ohneGroessten >= A.nPlus1Anteil * auftrag.zustaende[sommer].q;
      const energieJahr = eKWh * A.strompreis, wartung = n * A.wartungJeVerdichter;
      const strafe = defizitKWh * A.mangelStrafe * A.jahre + Math.max(0, startsMax - A.startsMax) * A.schaltStrafe + (auftrag.nPlus1 && !nPlus1 ? 5000 : 0);
      const lcc = invest + A.jahre * (energieJahr + wartung) + strafe;
      const gueltig = n >= K.minVerdichter && defizitKWh < 1 && startsMax <= A.startsMax && (!auftrag.nPlus1 || nPlus1);
      return { invest, eKWh, energieJahr, wartung, scop: kaelteKWh / eKWh, startsMax, mangelH, defizitKWh, nPlus1, lcc, strafe, gueltig, zustaende, n };
    }

    function vorberechnen(auftrag) { return K.verfluessiger.map((_, vf) => auftrag.zustaende.map(z => betriebspunkt(auftrag, z, vf))); }

    /** Planungsbüro: probiert alle Kombinationen (2–4 Verdichter, optional ein FU, alle Verflüssiger) */
    function referenz(auftrag) {
      const cache = vorberechnen(auftrag), nV = K.verdichter.length;
      let best = null;
      const pruefe = design => { const b = bewerte(auftrag, design, cache); const wert = b.lcc + (b.gueltig ? 0 : 1e7); if (!best || wert < best.wert) best = { wert, design: JSON.parse(JSON.stringify(design)), b }; };
      const kombis = [];
      const rek = (start, liste) => { if (liste.length >= K.minVerdichter) kombis.push(liste.slice()); if (liste.length === K.maxVerdichter) return; for (let k = start; k < nV; k++) { liste.push(k); rek(k, liste); liste.pop(); } };
      rek(0, []);
      for (const kombi of kombis) for (let vf = 0; vf < K.verfluessiger.length; vf++) {
        pruefe({ verdichter: kombi.map(k => ({ k, fu: false })), verfluessiger: vf });
        for (const fuGroesse of new Set(kombi)) {
          let gesetzt = false;
          pruefe({ verdichter: kombi.map(k => { const fu = !gesetzt && k === fuGroesse; if (fu) gesetzt = true; return { k, fu }; }), verfluessiger: vf });
        }
      }
      return { design: best.design, bewertung: best.b, cache };
    }

    return { bewerte, referenz, regelung, betriebspunkt, vorberechnen };
  }

  // ======================= CO₂-Booster (Maschinenraum II) =======================

  const BOOSTER = {
    mt: [ // transkritische MT-Verdichter, Hubvolumen bei 50 Hz
      { id: 'CT 1.6', v: 1.6, preis: 3200 }, { id: 'CT 2.4', v: 2.4, preis: 3700 }, { id: 'CT 3.5', v: 3.5, preis: 4300 }, { id: 'CT 4.8', v: 4.8, preis: 5000 },
      { id: 'CT 6.5', v: 6.5, preis: 5900 }, { id: 'CT 8.6', v: 8.6, preis: 7000 }, { id: 'CT 11.5', v: 11.5, preis: 8400 }, { id: 'CT 15', v: 15, preis: 10200 }
    ],
    lt: [ // LT-Verdichter (Saugseite −35 °C auf MT-Druck)
      { id: 'CL 1.2', v: 1.2, preis: 2400 }, { id: 'CL 1.8', v: 1.8, preis: 2800 }, { id: 'CL 2.6', v: 2.6, preis: 3300 },
      { id: 'CL 3.6', v: 3.6, preis: 3900 }, { id: 'CL 5', v: 5, preis: 4600 }, { id: 'CL 7', v: 7, preis: 5500 }
    ],
    pv: [ // Parallelverdichter mit Frequenzumrichter (Sammlerdruck → Hochdruck)
      { id: 'CP 2.4', v: 2.4, preis: 5200 }, { id: 'CP 3.5', v: 3.5, preis: 5900 }, { id: 'CP 4.8', v: 4.8, preis: 6800 },
      { id: 'CP 6.5', v: 6.5, preis: 7900 }, { id: 'CP 8.6', v: 8.6, preis: 9200 }
    ],
    gk: [ // Gaskühler: Nennwärme bei 3 K Abstand zur Außenluft
      { id: 'GK 40', qNenn: 40, preis: 5600 }, { id: 'GK 60', qNenn: 60, preis: 7200 }, { id: 'GK 85', qNenn: 85, preis: 9000 },
      { id: 'GK 120', qNenn: 120, preis: 11500 }, { id: 'GK 160', qNenn: 160, preis: 14500 }, { id: 'GK 220', qNenn: 220, preis: 18500 }
    ],
    hpv: [ // Hochdruckventil: Nenn-Massenstrom bei 90 bar / 35 °C → 35 bar
      { id: 'HPV 15', mNenn: 0.15, preis: 900 }, { id: 'HPV 30', mNenn: 0.3, preis: 1300 }, { id: 'HPV 50', mNenn: 0.5, preis: 1800 }, { id: 'HPV 80', mNenn: 0.8, preis: 2400 }, { id: 'HPV 120', mNenn: 1.2, preis: 3200 }
    ],
    ej: [ // Multi-Ejektor (parallele Ejektorpatronen): Nenn-Treibmassenstrom wie beim Hochdruckventil
      { id: 'Ejektor 1×', mNenn: 0.12, preis: 4200 }, { id: 'Ejektor 2×', mNenn: 0.25, preis: 6200 }, { id: 'Ejektor 4×', mNenn: 0.5, preis: 9400 }
    ],
    wrg: [ // Wärmerückgewinnung (Plattenwärmeübertrager vor dem Gaskühler, Heizungsrücklauf 30 °C)
      { id: 'Enthitzung', pMax: null, preis: 8000, text: 'nur Abwärme des Druckgases, Hochdruck wie ohne WRG' },
      { id: 'WRG bis 80 bar', pMax: 80, preis: 12500, text: 'Hochdruck wird nach Heizbedarf angehoben, höchstens 80 bar' },
      { id: 'WRG bis 90 bar', pMax: 90, preis: 15500, text: 'höchstens 90 bar, Wärmeübertrager in höherer Druckstufe' }
    ],
    ejEta: 0.25, wrgRuecklauf: 30,
    ejFlutK: 2,   // Flüssigkeitsejektor: MT-Verdampfer überflutet (keine Überhitzung) → Verdampfung 2 K höher
    heizung: { grenzC: 16, auslegungC: -12, nacht: 0.6, warmwasser: 0.04 },
    fu: { preis: 2200, fMin: 30, fMax: 70, verlust: 0.03 },
    pvLauf: { fMin: 30, fMax: 70 },
    grundausstattung: 6000,      // Mitteldrucksammler, Bypassventil, Sicherheitsventile, Gaswarnanlage
    gkAbstandK: 3, wartungJeVerdichter: 220,
    mt_min: 2, mt_max: 4, lt_min: 1, lt_max: 3
  };

  function erstelleBooster(KP) {
    const B = BOOSTER, A = ANNAHMEN;
    const lambda = pi => Math.max(0.2, 1 - A.schadraum * (Math.pow(pi, 1 / A.polytrope) - 1));
    const refHpv = { rho: KP.rhoGK(90, 35), dp: 90 - 35 };

    /** Betriebspunkt: Gaskühler-Fixpunkt (Wärmebilanz) und Parallelverdichter-Anteil (Kapazität) */
    /** Heizwärmebedarf des Marktes in einem Zustand (kW): Gebäude unter der Heizgrenze plus Warmwasser */
    function heizLast(auftrag, z) {
      const H = B.heizung, nenn = auftrag.heizKW != null ? auftrag.heizKW : auftrag.qTag;
      const geb = nenn * Math.max(0, Math.min(1, (H.grenzC - z.ta) / (H.grenzC - H.auslegungC))) * (z.tag ? 1 : H.nacht);
      return geb + H.warmwasser * auftrag.qTag;
    }

    function betriebspunkt(auftrag, z, gk, pv, ej = null, wrg = null) {
      const qN = B.gk[gk].qNenn;
      const opts = { teMT: auftrag.teMT, teMTk: auftrag.teMT + auftrag.dtMT, teLT: auftrag.teLT, teLTk: auftrag.teLT + auftrag.dtLT, qMT: z.q, qLT: z.qLT, tAussen: z.ta, schritt: 1,
        ...(wrg != null ? { wrg: { tRueck: B.wrgRuecklauf } } : {}) };
      const W = wrg != null ? B.wrg[wrg] : null, qH = W ? heizLast(auftrag, z) : 0;
      let tGK = z.ta + B.gkAbstandK, pvAnteil = pv == null ? 0 : 1, p = null, ejektor = null;
      // Wärmerückgewinnung: Hochdruck so weit anheben, bis der Heizbedarf gedeckt ist (höchstens pMax)
      const mitWrg = o => {
        let q = KP.booster(o);
        if (!W || !W.pMax || qH <= 0 || q.betrieb.qWRG >= qH) return q;
        for (let ph = Math.max(74, Math.ceil(q.pHD)); ph <= W.pMax; ph += 2) { q = KP.booster({ ...o, pHD: ph }); if (q.betrieb.qWRG >= qH) break; }
        return q;
      };
      const flut = () => ejektor && p && p.betrieb.omega > 0 ? { teMT: opts.teMT + B.ejFlutK, teMTk: opts.teMTk + B.ejFlutK } : {};
      for (let i = 0; i < 4; i++) {
        p = mitWrg({ ...opts, tGK, pvAnteil, ejektor, ...flut() });
        const wrgNutz = Math.min(p.betrieb.qWRG || 0, qH);
        const waerme = z.q + z.qLT + (p.betrieb.wLT + p.betrieb.wMT + p.betrieb.wPV) - wrgNutz;
        tGK = z.ta + B.gkAbstandK * Math.max(0, waerme) / qN;
        if (pv != null) { // Parallelverdichter läuft zwischen 30 und 70 Hz; darunter übernimmt das Bypassventil
          const kap = B.pv[pv].v * lambda(p.pHD / 35) * p.betrieb.rhoPV / 3600, fl = p.betrieb.mFlash;
          pvAnteil = fl < kap * B.pvLauf.fMin / 50 ? 0 : Math.min(1, kap * B.pvLauf.fMax / 50 / fl);
        }
        if (ej != null) { // Ejektor: Kapazität wie ein Ventil ∝ √(ρ·Δp); nur sinnvoll mit Parallelverdichter
          const kapEj = B.ej[ej].mNenn * Math.sqrt(Math.max(0, p.betrieb.rhoGK * (p.pHD - 35)) / (refHpv.rho * refHpv.dp));
          ejektor = pv != null ? { anteil: Math.min(1, kapEj / p.betrieb.mGes), eta: B.ejEta } : null;
        }
      }
      p = mitWrg({ ...opts, tGK, pvAnteil, ejektor, ...flut() });
      const e = p.betrieb;
      return { prozess: p, e, tGK, pvAnteil, cop: p.cop, qH, wrgNutz: Math.min(e.qWRG || 0, qH), ejAnteil: ejektor && e.omega > 0 ? ejektor.anteil : 0,
        kgJeM3h: { mt: lambda(p.pHD / e.pMT) * e.rhoMT / 3600, lt: lambda(e.pMT / e.pLT) * e.rhoLT / 3600 },
        hpvFaktor: Math.sqrt(Math.max(0, e.rhoGK * (p.pHD - 35)) / (refHpv.rho * refHpv.dp)) };
    }

    /** Stufenregelung einer Verdichtergruppe (Mengen in kg/s) – wie im F-Gas-Verbund */
    function stufe(liste, katalog, kgJeM3h, bedarf, auslegung) {
      const fu = liste.find(v => v.fu);
      const fest = liste.filter(v => v !== fu).map(v => ({ v, q: katalog[v.k].v * kgJeM3h })).sort((a, b) => a.q - b.q);
      const S = [0]; fest.forEach(f => S.push(S[S.length - 1] + f.q));
      const r = { geliefert: bedarf, defizit: 0, starts: 0, fuLaeuft: false, takt: false };
      const takte = (x, st) => { const n = 4 * A.startsN0 * x * (1 - x) * st / (0.25 * auslegung); r.starts = Math.max(r.starts, n); r.takt = n > 0.01; };
      if (bedarf <= 0) return r;
      if (fu) {
        const qFu = katalog[fu.k].v * kgJeM3h, mn = qFu * B.fu.fMin / 50, mx = qFu * B.fu.fMax / 50;
        let k = S.findIndex(x => x + mx >= bedarf);
        r.fuLaeuft = true;
        if (k < 0) { k = fest.length; r.defizit = bedarf - (S[k] + mx); r.geliefert = S[k] + mx; return r; }
        const rest = bedarf - S[k];
        if (rest >= mn) return r;
        if (k === 0) { takte(rest / mn, mn); return r; }
        const unten = S[k - 1] + mx, oben = S[k] + mn; takte((bedarf - unten) / (oben - unten), oben - unten); return r;
      }
      if (bedarf > S[S.length - 1]) { r.defizit = bedarf - S[S.length - 1]; r.geliefert = S[S.length - 1]; return r; }
      const k = S.findIndex(x => x >= bedarf);
      if (k > 0 && S[k] > bedarf) takte((bedarf - S[k - 1]) / (S[k] - S[k - 1]), S[k] - S[k - 1]);
      return r;
    }

    function vorberechnen(auftrag) {
      const c = B.gk.map((_, gk) => [null, ...B.pv.map((_, i) => i)].map(pv => auftrag.zustaende.map(z => betriebspunkt(auftrag, z, gk, pv))));
      c.extra = new Map();   // Ejektor / Wärmerückgewinnung: bei Bedarf berechnet
      return c;
    }
    const pvIndex = pv => pv == null ? 0 : pv + 1;
    /** Betriebspunkte aller Zustände für eine Auslegung (gk, pv, ej, wrg) */
    function punkte(auftrag, cache, d) {
      const ej = d.ej != null && d.pv != null ? d.ej : null, wrg = d.wrg != null ? d.wrg : null;
      if (ej == null && wrg == null) return cache[d.gk][pvIndex(d.pv)];
      if (!cache.extra) cache.extra = new Map();
      const key = `${d.gk}|${d.pv}|${ej}|${wrg}`;
      if (!cache.extra.has(key)) cache.extra.set(key, auftrag.zustaende.map(z => betriebspunkt(auftrag, z, d.gk, d.pv, ej, wrg)));
      return cache.extra.get(key);
    }

    function bewerte(auftrag, d, cache = vorberechnen(auftrag)) {
      const bps = punkte(auftrag, cache, d);
      const nV = d.mt.length + d.lt.length + (d.pv != null ? 1 : 0);
      const ejDa = d.ej != null && d.pv != null;
      const invest = B.grundausstattung + d.mt.reduce((s, v) => s + B.mt[v.k].preis + (v.fu ? B.fu.preis : 0), 0) + d.lt.reduce((s, v) => s + B.lt[v.k].preis + (v.fu ? B.fu.preis : 0), 0)
        + (d.pv != null ? B.pv[d.pv].preis : 0) + B.gk[d.gk].preis + B.hpv[d.hpv].preis
        + (ejDa ? B.ej[d.ej].preis : 0) + (d.wrg != null ? B.wrg[d.wrg].preis : 0);
      let waermeKWh = 0, heizKWh = 0, ejH = 0;
      const sommerI = auftrag.zustaende.findIndex(z => z.q_ === 3 && z.tag && !z.hitze);
      const ausl = auftrag.zustaende[sommerI >= 0 ? sommerI : 0];
      const auslBp = bps[sommerI >= 0 ? sommerI : 0];
      let eKWh = 0, kaelteKWh = 0, defizitKWh = 0, mangelH = 0, startsMax = 0, transH = 0, pMax = 0, t2Max = 0;
      const zustaende = auftrag.zustaende.map((z, i) => {
        const bp = bps[i], e = bp.e;
        const lt = stufe(d.lt, B.lt, bp.kgJeM3h.lt, e.mLT, auslBp.e.mLT || 1e-6);
        const mt = stufe(d.mt, B.mt, bp.kgJeM3h.mt, e.mMTv, auslBp.e.mMTv);
        const hpvKap = B.hpv[d.hpv].mNenn * bp.hpvFaktor;
        const q = z.q + z.qLT;
        const mHpv = e.mGes * (1 - (bp.ejAnteil || 0));
        const anteilMT = Math.min(1, mt.geliefert / e.mMTv, hpvKap / mHpv), anteilLT = Math.min(anteilMT, e.mLT > 0 ? lt.geliefert / e.mLT : 1);
        const geliefert = z.q * anteilMT + z.qLT * anteilLT, defizit = q - geliefert;
        const zuschlag = (mt.fuLaeuft ? B.fu.verlust : 0) + (lt.fuLaeuft ? B.fu.verlust * e.wLT / (e.wLT + e.wMT + e.wPV) : 0) + ((mt.takt || lt.takt) ? A.taktverlust : 0);
        const ekw = (e.wLT * anteilLT + (e.wMT + e.wPV) * anteilMT) * (1 + zuschlag);
        eKWh += ekw * z.h; kaelteKWh += geliefert * z.h; defizitKWh += defizit * z.h; if (defizit > 0.01) mangelH += z.h;
        waermeKWh += (bp.wrgNutz || 0) * z.h; heizKWh += (bp.qH || 0) * z.h; if (bp.ejAnteil > 0) ejH += z.h;
        startsMax = Math.max(startsMax, mt.starts, lt.starts);
        if (bp.prozess.transkritisch) transH += z.h;
        pMax = Math.max(pMax, bp.prozess.pHD); t2Max = Math.max(t2Max, bp.prozess.t2);
        return { ...z, q, qMT: z.q, tGK: bp.tGK, pHD: bp.prozess.pHD, cop: bp.cop, transkritisch: bp.prozess.transkritisch, pvAnteil: bp.pvAnteil,
          kapazitaet: defizit > 0.01 ? geliefert : Math.max(q, maxLeistung(d, bp, z)), geliefert, defizit, starts: Math.max(mt.starts, lt.starts), eKW: ekw, hpvLast: mHpv / hpvKap,
          qWRG: bp.wrgNutz || 0, qH: bp.qH || 0, omega: bp.ejAnteil > 0 ? e.omega : 0 };
      });
      // N+1: ohne den größten MT-Verdichter im Sommer-Tagbetrieb
      const mtKap = d.mt.map(v => B.mt[v.k].v * auslBp.kgJeM3h.mt * (v.fu ? B.fu.fMax / 50 : 1));
      const nPlus1 = d.mt.length > 1 && (mtKap.reduce((a, b) => a + b, 0) - Math.max(...mtKap)) >= A.nPlus1Anteil * auslBp.e.mMTv;
      const energieJahr = eKWh * A.strompreis, wartung = nV * B.wartungJeVerdichter + (ejDa ? 120 : 0) + (d.wrg != null ? 80 : 0);
      const waermeErloes = waermeKWh * A.waermepreis;
      const strafe = defizitKWh * A.mangelStrafe * A.jahre + Math.max(0, startsMax - A.startsMax) * A.schaltStrafe + (auftrag.nPlus1 && !nPlus1 ? 5000 : 0);
      const lcc = invest + A.jahre * (energieJahr + wartung - waermeErloes) + strafe;
      const ltOk = auftrag.qLT > 0 ? d.lt.length >= B.lt_min : true;
      const gueltig = d.mt.length >= B.mt_min && ltOk && defizitKWh < 1 && startsMax <= A.startsMax && (!auftrag.nPlus1 || nPlus1);
      return { invest, eKWh, energieJahr, wartung, waermeKWh, heizKWh, waermeErloes, ejH, scop: kaelteKWh / eKWh, startsMax, mangelH, defizitKWh, nPlus1, lcc, strafe, gueltig, zustaende, n: nV, transH, pMax, t2Max };
    }

    /** größte lieferbare Kälte in einem Zustand (für die Dauerlinie) */
    function maxLeistung(d, bp, z) {
      const e = bp.e;
      const mtMax = d.mt.reduce((s, v) => s + B.mt[v.k].v * bp.kgJeM3h.mt * (v.fu ? B.fu.fMax / 50 : 1), 0);
      const ltMax = d.lt.reduce((s, v) => s + B.lt[v.k].v * bp.kgJeM3h.lt * (v.fu ? B.fu.fMax / 50 : 1), 0);
      const hpvKap = B.hpv[d.hpv].mNenn * bp.hpvFaktor;
      const f = Math.min(mtMax / e.mMTv, hpvKap / e.mGes, e.mLT > 0 ? ltMax / e.mLT : Infinity);
      return (z.q + z.qLT) * f;
    }

    /** Planungsbüro: für jede Kombination aus Gaskühler und Parallelverdichter die günstigsten Verdichtergruppen und das kleinste passende Hochdruckventil */
    function referenz(auftrag) {
      const cache = vorberechnen(auftrag);
      const kombis = (n, lo, hi) => { const out = []; const rek = (st, l) => { if (l.length >= lo) out.push(l.slice()); if (l.length === hi) return; for (let k = st; k < n; k++) { l.push(k); rek(k, l); l.pop(); } }; rek(0, []); return out; };
      const mitFu = k => { const v = [k.map(x => ({ k: x, fu: false }))]; for (const g of new Set(k)) { let s = false; v.push(k.map(x => { const fu = !s && x === g; if (fu) s = true; return { k: x, fu }; })); } return v; };
      const mtListen = kombis(B.mt.length, B.mt_min, B.mt_max).flatMap(mitFu);
      const ltListen = auftrag.qLT > 0 ? kombis(B.lt.length, B.lt_min, B.lt_max).flatMap(mitFu) : [[]];
      let best = null, notfall = null;
      const versuche = (gk, pv, ej = null, wrg = null) => {
        const bps = punkte(auftrag, cache, { gk, pv, ej, wrg });
        const sI = Math.max(0, auftrag.zustaende.findIndex(z => z.q_ === 3 && z.tag && !z.hitze)), aus = bps[sI];
        // Gruppen getrennt optimieren: Investition + 10 Jahre (Wartung + Zusatzenergie aus FU/Takten), ohne Mangel und mit erlaubter Taktung
        const gruppe = (listen, katalog, key, menge, wAnteil) => {
          let g = null;
          for (const l of listen) {
            let ok = true, zus = 0, inv = l.reduce((s, v) => s + katalog[v.k].preis + (v.fu ? B.fu.preis : 0), 0);
            for (let i = 0; i < bps.length && ok; i++) {
              const r = stufe(l, katalog, bps[i].kgJeM3h[key], menge(bps[i].e), menge(aus.e) || 1e-6);
              if (r.defizit > 1e-9 || r.starts > A.startsMax) ok = false;
              zus += ((r.fuLaeuft ? B.fu.verlust : 0) + (r.takt ? A.taktverlust : 0)) * wAnteil(bps[i].e) * auftrag.zustaende[i].h * A.strompreis;
            }
            if (key === 'mt' && auftrag.nPlus1) {
              const kap = l.map(v => katalog[v.k].v * aus.kgJeM3h.mt * (v.fu ? B.fu.fMax / 50 : 1));
              if (!(l.length > 1 && kap.reduce((a, b) => a + b, 0) - Math.max(...kap) >= A.nPlus1Anteil * aus.e.mMTv)) ok = false;
            }
            const wert = inv + A.jahre * (zus + l.length * B.wartungJeVerdichter);
            if (ok && (!g || wert < g.wert)) g = { wert, l };
          }
          return g;
        };
        const mt = gruppe(mtListen, B.mt, 'mt', e => e.mMTv, e => e.wMT + e.wPV);
        const lt = auftrag.qLT > 0 ? gruppe(ltListen, B.lt, 'lt', e => e.mLT, e => e.wLT) : { wert: 0, l: [] };
        if (!mt || !lt) return;
        // Hochdruckventil: trägt den Strom, den der Ejektor nicht übernimmt
        let hpv = B.hpv.findIndex(h => bps.every(bp => h.mNenn * bp.hpvFaktor >= bp.e.mGes * (1 - (bp.ejAnteil || 0)) - 1e-9));
        if (hpv < 0) hpv = B.hpv.length - 1;
        const d = { mt: mt.l, lt: lt.l, pv, gk, hpv, ej, wrg };
        const b = bewerte(auftrag, d, cache);
        if (b.gueltig && (!best || b.lcc < best.b.lcc)) best = { d, b };
        else if (!b.gueltig && (!notfall || b.mangelH < notfall.b.mangelH || (b.mangelH === notfall.b.mangelH && b.lcc < notfall.b.lcc))) notfall = { d, b };
      };
      for (let gk = 0; gk < B.gk.length; gk++) for (const pv of [null, ...B.pv.map((_, i) => i)]) versuche(gk, pv);
      // Ejektor und Wärmerückgewinnung: beim besten Gaskühler mit allen Parallelverdichtern durchprobieren
      if (best) {
        const gk0 = best.d.gk;
        for (const pv of [null, ...B.pv.map((_, i) => i)]) for (const ej of [null, ...B.ej.map((_, i) => i)]) for (const wrg of [null, ...B.wrg.map((_, i) => i)]) {
          if ((ej == null && wrg == null) || (ej != null && pv == null)) continue;
          versuche(gk0, pv, ej, wrg);
        }
      }
      // sehr große Märkte: Wenn nichts gültig ist, die Auslegung mit dem geringsten Mangel (statt abzustürzen)
      if (!best) best = notfall || { d: { mt: [{ k: B.mt.length - 1, fu: true }, { k: B.mt.length - 1, fu: false }], lt: auftrag.qLT > 0 ? [{ k: B.lt.length - 1, fu: false }] : [], pv: null, gk: B.gk.length - 1, hpv: B.hpv.length - 1, ej: null, wrg: null } };
      if (!best.b) best.b = bewerte(auftrag, best.d, cache);
      return { design: JSON.parse(JSON.stringify(best.d)), bewertung: best.b, cache };
    }

    return { bewerte, referenz, vorberechnen, betriebspunkt, stufe, punkte, heizLast };
  }

  /** CO₂-Booster-Auftrag (eigenständig) */
  function boosterAuftrag(seed) {
    const rng = G.referenz.mulberry((seed ^ 0x5bd1e995) >>> 0);
    const ort = STANDORTE[Math.floor(rng() * STANDORTE.length)];
    const qMT = Math.round((35 + rng() * 55) * 2) / 2, qLT = Math.round((6 + rng() * 26) * 2) / 2;
    const a = { seed, art: 'booster', medium: 'R744', teMT: -10, teLT: -35, dtMT: Math.round((0.8 + rng() * 0.8) * 10) / 10, dtLT: Math.round((0.8 + rng() * 0.8) * 10) / 10,
      qTag: qMT, qNacht: Math.round(qMT * (0.5 + rng() * 0.2) * 2) / 2, qLT, qLTNacht: Math.round(qLT * (0.75 + rng() * 0.15) * 2) / 2, ort, nPlus1: rng() < 0.5,
      markt: ['Vollsortimenter', 'Großmarkt', 'Verbrauchermarkt', 'Logistik-Frischelager'][Math.floor(rng() * 4)] };
    // Heizlast bei −12 °C (eigener Zufall, damit ältere Aufträge gleich bleiben); Logistiklager heizen kaum
    a.heizKW = Math.round(qMT * (a.markt === 'Logistik-Frischelager' ? 0.3 : 0.9 + G.referenz.mulberry((seed ^ 0x48e1) >>> 0)() * 0.8));
    a.zustaende = boosterProfil(a);
    return a;
  }

  function boosterProfil(a) {
    const mt = lastprofil({ qTag: a.qTag, qNacht: a.qNacht, tVersatz: a.ort.versatz });
    const lt = lastprofil({ qTag: a.qLT, qNacht: a.qLTNacht, tVersatz: a.ort.versatz });
    return mt.map((z, i) => ({ ...z, qLT: lt[i].q }));
  }

  /** Booster-Auftrag aus dem Endlos-Markt (nach dem Umstieg auf CO₂) */
  function boosterAusMarkt(state, dtMT, dtLT) {
    const nk = state.kuehlstellen.filter(k => k.kreis === 'NK'), tk = state.kuehlstellen.filter(k => k.kreis === 'TK');
    const s = (l, f) => l.reduce((x, k) => x + k.kW * (f ? k.nachtFaktor : 1), 0);
    const a = { art: 'booster', medium: 'R744', teMT: -10, teLT: -35, dtMT: Math.min(2, Math.max(0, dtMT || 0)), dtLT: Math.min(2, Math.max(0, dtLT || 0)),
      qTag: s(nk), qNacht: s(nk, true), qLT: s(tk), qLTNacht: s(tk, true), ort: { name: 'dein Markt', versatz: 0 }, nPlus1: false, markt: 'Dein Supermarkt' };
    a.heizKW = Math.round(a.qTag * 1.2);
    a.zustaende = boosterProfil(a);
    return a;
  }

  /** Eigenständiger Auftrag: zwei von fünf sind CO₂-Booster */
  function zufallsAuftrag(seed) { return (seed % 5) < 2 ? boosterAuftrag(seed) : auftrag(seed); }

  /** Note aus dem Verhältnis zu den Lebenszykluskosten des Optimums */
  function note(b, ref) {
    if (!b.gueltig) {
      if (b.defizitKWh >= 1) return { note: '6', text: 'Ungenügend – der Verbund schafft die Last nicht, die Ware wird warm.' };
      return { note: '5', text: b.startsMax > ANNAHMEN.startsMax ? 'Mangelhaft – die Verdichter takten sich kaputt.' : 'Mangelhaft – die Anforderung N+1 ist nicht erfüllt.' };
    }
    // Mehrkosten über 10 Jahre im Verhältnis zur Investition des Optimums (der Stromsockel ist kaum beeinflussbar)
    const r = 1 + (b.lcc - ref.lcc) / ref.invest;
    if (r <= 1.005) return { note: '1+', text: 'Optimum gefunden – Meisterbrief!', ratio: r };
    if (r <= 1.03) return { note: '1', text: 'Sehr gut – fast das Optimum.', ratio: r };
    if (r <= 1.08) return { note: '2', text: 'Gut.', ratio: r };
    if (r <= 1.15) return { note: '3', text: 'Befriedigend.', ratio: r };
    if (r <= 1.25) return { note: '4', text: 'Ausreichend.', ratio: r };
    return { note: '5', text: 'Mangelhaft – viel zu teuer über die Lebensdauer.', ratio: r };
  }

  const STANDORTE = [
    { name: 'Hamburg', versatz: -1 }, { name: 'Leipzig', versatz: 0 }, { name: 'Freiburg', versatz: 2 }, { name: 'Würzburg', versatz: 1 }
  ];

  /** Eigenständiger Maschinenraum-Auftrag (zufällig, über Seed reproduzierbar) */
  function auftrag(seed) {
    const rng = G.referenz.mulberry(seed >>> 0);
    const tk = rng() < 0.4, ort = STANDORTE[Math.floor(rng() * STANDORTE.length)];
    const qTag = Math.round((tk ? 8 + rng() * 22 : 14 + rng() * 24) * 2) / 2;
    const nacht = tk ? 0.7 + rng() * 0.15 : 0.5 + rng() * 0.2;
    const a = { seed, kreis: tk ? 'TK' : 'NK', medium: tk ? 'R448A' : 'R513A', teV: tk ? -35 : -10, dT: Math.round((1 + rng() * 0.8) * 10) / 10,
      qTag, qNacht: Math.round(qTag * nacht * 2) / 2, ort, nPlus1: rng() < 0.5,
      markt: tk ? ['Tiefkühllager', 'TK-Abteilung Großmarkt', 'Eiscafé-Kette'][Math.floor(rng() * 3)] : ['Discounter', 'Biomarkt', 'Getränkemarkt mit Frische', 'Metzgerei mit Laden'][Math.floor(rng() * 4)] };
    a.zustaende = lastprofil({ qTag: a.qTag, qNacht: a.qNacht, tVersatz: ort.versatz });
    return a;
  }

  /** Auftrag aus dem Endlos-Markt für einen Kreis */
  function auftragAusMarkt(state, kreis, dT) {
    const ks = state.kuehlstellen.filter(k => k.kreis === kreis);
    const qTag = ks.reduce((s, k) => s + k.kW, 0), qNacht = ks.reduce((s, k) => s + k.kW * k.nachtFaktor, 0);
    const a = { kreis, medium: G.netz.medium(state, kreis), teV: kreis === 'TK' ? -35 : -10, dT: Math.min(2, Math.max(0, dT || 0)), qTag, qNacht, ort: { name: 'dein Markt', versatz: 0 }, nPlus1: false, markt: 'Dein Supermarkt' };
    a.zustaende = lastprofil({ qTag, qNacht });
    return a;
  }

  G.maschinenraum = { KATALOG, BOOSTER, ANNAHMEN, STANDORTE, lastprofil, erstelle, erstelleBooster, note, auftrag, auftragAusMarkt, boosterAuftrag, boosterAusMarkt, zufallsAuftrag };
})(typeof globalThis !== 'undefined' ? globalThis : this);
