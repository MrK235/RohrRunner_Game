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
    strompreis: 0.30, jahre: 10, wartungJeVerdichter: 150,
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

  G.maschinenraum = { KATALOG, ANNAHMEN, STANDORTE, lastprofil, erstelle, note, auftrag, auftragAusMarkt };
})(typeof globalThis !== 'undefined' ? globalThis : this);
