// Rohrnetz auf dem Raster: Topologie, Analyse (Lasten, Verluste, Ölrückführung) und Kosten.
// Jede Rohrverbindung liegt zwischen zwei benachbarten Rasterzellen; je Kältekreis
// (NK = Normalkühlung, TK = Tiefkühlung) gibt es ein eigenes Netz.
(function (root) {
  const G = root.RRGame = root.RRGame || {};

  const ZELLE = { FREI: 0, WAND: 1, BRANDSCHUTZ: 2, SAEULE: 3, AUSSEN: 4, MASCHINENRAUM: 5 };

  // Preise je Meter inkl. Kautschuk-Isolierung und Montage; Formteile je Stück.
  // cu = Kälte-Kupfer metrisch (12–76 mm), k65 = Hochdruckkupfer für CO₂ (3/8"–2-1/8").
  const PREISE = {
    serien: {
      cu: { proM: [16, 19, 23, 29, 38, 50, 64, 88, 118, 150], bogen: [4, 5, 6, 8, 11, 15, 20, 30, 45, 60], tStueck: [7, 8, 10, 13, 18, 24, 32, 46, 66, 90] },
      k65: { proM: [24, 28, 33, 39, 46, 60, 78, 100, 145], bogen: [7, 8, 10, 12, 15, 21, 28, 40, 62], tStueck: [11, 13, 16, 19, 24, 33, 44, 62, 95] }
    },
    reduzierung: 6,
    wanddurchbruch: 45,
    brandschutz: 280
  };

  // Kältemittel: GWP (Anhang I der F-Gase-Verordnung, AR4) und Spielpreis je kg im Jahr 2027
  const KAELTEMITTEL = {
    R513A: { name: 'R513A', gwp: 631, fgas: true, preisKg: 55 },
    R448A: { name: 'R448A', gwp: 1387, fgas: true, preisKg: 65 },
    R744: { name: 'CO₂ (R744)', gwp: 1, fgas: false, preisKg: 4 }
  };
  const STANDARD_MEDIUM = { NK: 'R513A', TK: 'R448A' };

  /** Kältemittel eines Kreises (Verbund) */
  function medium(state, kreis) { return state.verbunde[kreis]?.medium || (state.co2 ? 'R744' : STANDARD_MEDIUM[kreis]); }
  /** Physik-Tabellenschlüssel, z. B. „R513A-NK“ */
  function tabelle(state, kreis) { return `${medium(state, kreis)}-${kreis}`; }
  /** Preise der Rohrserie eines Kreises */
  function preise(state, kreis, physik) { return PREISE.serien[physik.serieVon(tabelle(state, kreis))]; }
  /** Nennkälteleistung eines Verbunds = Summe der angeschlossenen und geplanten Kühlstellen */
  function verbundLeistung(state, kreis) { return state.kuehlstellen.filter(k => k.kreis === kreis).reduce((a, k) => a + k.kW, 0); }

  /**
   * Geschätzte Kältemittelfüllung in kg: Grundfüllung je kW (Verbund, Sammler, Verdampfer)
   * plus Flüssigkeitsleitung entlang der Trasse. CO₂-Äquivalent = GWP × kg / 1000 (t).
   */
  function fuellmenge(state, kreis, physik) {
    const kw = verbundLeistung(state, kreis), trasseM = Object.keys(state.rohre[kreis] || {}).length * physik.GRENZEN.zellenM;
    const med = KAELTEMITTEL[medium(state, kreis)];
    const kg = med.fgas ? 1.8 * kw + 0.12 * trasseM : 1.2 * kw + 0.06 * trasseM;
    return { kg, tCO2e: kg * med.gwp / 1000, medium: med };
  }

  const xy = (x, y) => `${x},${y}`;
  const de = (v, n = 1) => v.toFixed(n).replace('.', ',');
  const parse = k => { const i = k.indexOf(','); return [Number(k.slice(0, i)), Number(k.slice(i + 1))]; };
  function kante(a, b) { return a < b ? `${a}|${b}` : `${b}|${a}`; }
  const enden = k => k.split('|');
  function richtung(a, b) { const [ax, ay] = parse(a), [bx, by] = parse(b); return `${bx - ax},${by - ay}`; }

  function zellTyp(welt, x, y) {
    if (x < 0 || y < 0 || x >= welt.w || y >= welt.h) return ZELLE.AUSSEN;
    return welt.zellen[y * welt.w + x];
  }

  /** Nachbarschaftsliste eines Kreisnetzes */
  function adjazenz(rohre) {
    const adj = new Map();
    for (const k of Object.keys(rohre)) {
      const [a, b] = enden(k);
      if (!adj.has(a)) adj.set(a, []);
      if (!adj.has(b)) adj.set(b, []);
      adj.get(a).push(b);
      adj.get(b).push(a);
    }
    return adj;
  }

  function terminals(state, kreis) {
    const m = new Map();
    const v = state.verbunde[kreis];
    if (v) m.set(xy(v.x, v.y), { art: 'verbund', kreis, ref: v });
    for (const ks of state.kuehlstellen) if (ks.kreis === kreis) m.set(xy(ks.x, ks.y), { art: 'kuehlstelle', kreis, ref: ks });
    return m;
  }

  /** Alle belegten Endpunktzellen (beide Kreise) – Rohre dürfen dort nur enden, nicht durchlaufen. */
  function belegteZellen(state) {
    const m = new Map();
    for (const k of Object.keys(state.verbunde)) { const v = state.verbunde[k]; if (v) m.set(xy(v.x, v.y), { art: 'verbund', kreis: k, ref: v }); }
    for (const ks of state.kuehlstellen) m.set(xy(ks.x, ks.y), { art: 'kuehlstelle', kreis: ks.kreis, ref: ks });
    return m;
  }

  /** Zusammenhangskomponente einer Zelle */
  function komponente(adj, start) {
    const seen = new Set([start]), stack = [start];
    while (stack.length) { const c = stack.pop(); for (const n of adj.get(c) || []) if (!seen.has(n)) { seen.add(n); stack.push(n); } }
    return seen;
  }

  /** Prüft, ob eine neue Verbindung a–b im Kreis erlaubt ist. Liefert null oder einen Grund. */
  function pruefeNeueKante(state, kreis, a, b, adjOpt) {
    const rohre = state.rohre[kreis];
    if (rohre[kante(a, b)]) return 'Hier liegt schon ein Rohr.';
    const [bx, by] = parse(b);
    const typ = zellTyp(state.welt, bx, by);
    if (typ === ZELLE.SAEULE) return 'Stütze im Weg – Stahlbetonstützen dürfen nicht angebohrt werden.';
    if (typ === ZELLE.AUSSEN) return 'Dieser Bauabschnitt ist noch nicht gebaut.';
    const belegt = belegteZellen(state);
    const adj = adjOpt || adjazenz(rohre);
    for (const c of [a, b]) {
      const t = belegt.get(c);
      if (t && t.kreis !== kreis) return t.art === 'verbund' ? 'Das ist der Anschluss des anderen Kältekreises.' : 'Diese Kühlstelle gehört zum anderen Kältekreis.';
      const grad = (adj.get(c) || []).length;
      if (t && grad >= 1) return t.art === 'verbund' ? 'Der Saugsammler hat nur einen Anschluss für den Hauptstrang.' : 'Eine Kühlstelle hat genau einen Sauganschluss.';
      if (!t && grad >= 3) return 'Kein Kreuzstück: in der Kälte nur T-Stücke verwenden.';
    }
    if (adj.has(a) && adj.has(b) && komponente(adj, a).has(b)) return 'Das würde einen Ring bilden – Kältemittelnetze werden als Baum verlegt.';
    return null;
  }

  /** Strecken = Rohrabschnitte zwischen Knoten (Endpunkte, T-Stücke, offene Enden) */
  function strecken(state, kreis) {
    const rohre = state.rohre[kreis], adj = adjazenz(rohre), terms = terminals(state, kreis);
    const istKnoten = c => terms.has(c) || (adj.get(c) || []).length !== 2;
    const besucht = new Set(), liste = [];
    const lauf = (start, next) => {
      const kanten = [kante(start, next)], zellen = [start, next];
      let prev = start, cur = next;
      while (!istKnoten(cur)) {
        const n = adj.get(cur).find(z => z !== prev);
        kanten.push(kante(cur, n)); zellen.push(n); prev = cur; cur = n;
      }
      return { kanten, zellen };
    };
    for (const [c, ns] of adj) {
      if (!istKnoten(c)) continue;
      for (const n of ns) { const k = kante(c, n); if (besucht.has(k)) continue; const s = lauf(c, n); s.kanten.forEach(x => besucht.add(x)); liste.push(s); }
    }
    // reine Ringe ohne Knoten (sollten nicht vorkommen)
    for (const k of Object.keys(rohre)) if (!besucht.has(k)) { besucht.add(k); liste.push({ kanten: [k], zellen: enden(k) }); }
    return liste;
  }

  const steigLabel = (physik, tk, gi, gi2) => { const g = physik.groessen(tk); return gi2 == null ? g[gi].label : `${G.kurzMass(g[gi])} + ${g[gi2].label}`; };

  /**
   * Werte einer Saug-Steigleitung.
   * Einfach: ein Rohr gi. Doppelt: kleines Rohr gi + großes Rohr gi2 parallel. Tagsüber teilen
   * sich beide den Gasstrom (gleicher Druckverlust, Q ~ d^2,62). Bei Teillast füllt sich der
   * Ölsack der großen Leitung mit Öl und sperrt sie – dann strömt alles durch die kleine.
   */
  function steigWerte(physik, tk, q, qn, laengeM, gi, gi2) {
    const GR = physik.GRENZEN, vMin = physik.vMinSteig(tk);
    const L = g => laengeM + GR.aeqOelsack * physik.di(tk, g);
    const de1 = v => v.toFixed(1).replace('.', ',');
    if (gi2 == null) {
      const v = physik.geschwindigkeit(tk, gi, q), vNacht = physik.geschwindigkeit(tk, gi, qn);
      const oelOk = vNacht >= vMin;
      return { vMin, doppel: false, dK: physik.verlustK(tk, gi, q, L(gi)), v, vNacht, vGross: null, oelOk,
        grund: oelOk ? '' : `nachts nur ${de1(vNacht)} m/s (mind. ${vMin}) – das Öl bleibt liegen. Kleinere Steigleitung oder Doppelsteigleitung wählen.` };
    }
    const wk = Math.pow(physik.di(tk, gi), 2.62), wg = Math.pow(physik.di(tk, gi2), 2.62);
    const qk = q * wk / (wk + wg), qg = q - qk;
    const v = physik.geschwindigkeit(tk, gi, qk), vGross = physik.geschwindigkeit(tk, gi2, qg), vNacht = physik.geschwindigkeit(tk, gi, qn);
    const fehler = [];
    if (vNacht < vMin) fehler.push(`nachts im kleinen Rohr nur ${de1(vNacht)} m/s`);
    if (vGross < vMin) fehler.push(`tagsüber im großen Rohr nur ${de1(vGross)} m/s`);
    if (v < vMin) fehler.push(`tagsüber im kleinen Rohr nur ${de1(v)} m/s`);
    return { vMin, doppel: true, dK: physik.verlustK(tk, gi, qk, L(gi)), v, vNacht, vGross, oelOk: !fehler.length,
      grund: fehler.length ? `${fehler.join(', ')} (mind. ${vMin}) – das Öl bleibt liegen.` : '' };
  }

  /**
   * Netzanalyse eines Kältekreises.
   * Ergebnis: Baumstruktur, Lasten Tag/Nacht, Verluste je Kühlstelle, Geschwindigkeiten,
   * Steigleitungen und Problemliste.
   */
  function analysiereKreis(state, kreis, physik) {
    const GR = physik.GRENZEN, tk = tabelle(state, kreis);
    const rohre = state.rohre[kreis], adj = adjazenz(rohre), terms = terminals(state, kreis);
    const verbund = state.verbunde[kreis];
    const erg = { kreis, tk, medium: medium(state, kreis), kanten: {}, kuehlstellen: {}, zellen: {}, steig: [], probleme: [], schlechtesterK: 0, lastKW: 0, verbundenKW: 0 };
    const faktor = state.lastFaktor || 1;
    for (const ks of state.kuehlstellen) if (ks.kreis === kreis) erg.lastKW += ks.kW * faktor;
    if (!verbund) return erg;
    const vk = xy(verbund.x, verbund.y);
    const parent = new Map([[vk, null]]), ordnung = [vk];
    for (let i = 0; i < ordnung.length; i++) {
      const c = ordnung[i];
      for (const n of adj.get(c) || []) {
        if (n === parent.get(c)) continue;
        if (parent.has(n)) { erg.probleme.push({ art: 'ring', zelle: n, text: 'Ring im Netz' }); continue; }
        // Kühlstellen sind Blätter: kein Weiterlaufen durch eine Kühlstelle
        parent.set(n, c); ordnung.push(n);
      }
    }
    const kinder = new Map(ordnung.map(c => [c, []]));
    for (const c of ordnung) if (parent.get(c)) kinder.get(parent.get(c)).push(c);

    // Lasten von den Blättern zum Verbund aufsummieren
    const tag = new Map(), nacht = new Map();
    for (let i = ordnung.length - 1; i >= 0; i--) {
      const c = ordnung[i], t = terms.get(c);
      let q = 0, qn = 0;
      if (t && t.art === 'kuehlstelle') { q = t.ref.kW * faktor; qn = t.ref.kW * faktor * t.ref.nachtFaktor; }
      for (const k of kinder.get(c)) { q += tag.get(k); qn += nacht.get(k); }
      tag.set(c, q); nacht.set(c, qn);
    }

    // Steigleitungen: eigenes Bauteil am Anfang (Verbund) bzw. Ende (UG-Kühlstelle) einer Strecke.
    // Sie hat eigene Dimension(en) und ist nur so lang wie der Höhenunterschied.
    const steigFuer = new Map(); // Kantenschlüssel → [{laengeM, gi, gi2, quelle, ref}]
    const steigGroessen = (obj, edgeGi) => {
      const gk = obj.steigGi == null ? edgeGi : Math.min(obj.steigGi, edgeGi);
      const gg = obj.steigGi2 == null ? null : Math.min(obj.steigGi2, edgeGi);
      return gg != null && gg > gk ? { gi: gk, gi2: gg } : { gi: gk, gi2: null };
    };
    const erste = kinder.get(vk)[0];
    if (erste) {
      const k = kante(vk, erste);
      steigFuer.set(k, [{ laengeM: GR.steigVerbundM, ...steigGroessen(verbund, rohre[k]), quelle: 'verbund', ref: verbund }]);
    }
    for (const ks of state.kuehlstellen) {
      if (ks.kreis !== kreis || !ks.ug) continue;
      const c = xy(ks.x, ks.y), p = parent.get(c);
      if (!p) continue;
      const k = kante(p, c);
      const liste = steigFuer.get(k) || [];
      liste.push({ laengeM: GR.steigKellerM, ...steigGroessen(ks, rohre[k]), quelle: 'kuehlstelle', ref: ks });
      steigFuer.set(k, liste);
    }

    // Kanten auswerten (Kante zwischen parent p und Kind c, Strömung c → p)
    const dK = new Map();
    for (const c of ordnung) {
      const p = parent.get(c);
      if (!p) continue;
      const k = kante(p, c), gi = rohre[k], q = tag.get(c), qn = nacht.get(c);
      let laenge = GR.zellenM, formteil = null;
      // Formteil an der Zelle p (stromabwärts gesehen der Eintritt in p)
      const pp = parent.get(p);
      const pt = terms.get(p);
      if (pp && !pt) {
        const rIn = richtung(c, p), rOut = richtung(p, pp), grad = adj.get(p).length;
        if (grad === 2 && rIn !== rOut) formteil = 'bogen';
        if (grad === 3) formteil = rIn === rOut ? 'tDurchgang' : 'tAbzweig';
      }
      const aeq = formteil === 'bogen' ? GR.aeqBogen : formteil === 'tAbzweig' ? GR.aeqTAbzweig : formteil === 'tDurchgang' ? GR.aeqTDurchgang : 0;
      laenge += aeq * physik.di(tk, gi);
      let verlust = physik.verlustK(tk, gi, q, laenge);
      const v = physik.geschwindigkeit(tk, gi, q), vn = physik.geschwindigkeit(tk, gi, qn);
      const info = { kante: k, von: c, nach: p, gi, kW: q, kWNacht: qn, v, vNacht: vn, laengeM: laenge, formteil, steig: [] };
      for (const s of steigFuer.get(k) || []) {
        const w = steigWerte(physik, tk, q, qn, s.laengeM, s.gi, s.gi2);
        verlust += w.dK;
        const ort = s.quelle === 'verbund' ? `am ${kreis}-Verbund` : `zu ${s.ref.name}`;
        const st = { kante: k, quelle: s.quelle, ref: s.ref, ort, gi: s.gi, gi2: s.gi2, laengeM: s.laengeM, kW: q, kWNacht: qn, ...w,
          geraeusch: w.v > GR.vMaxMS * 1.25 };
        info.steig.push(st); erg.steig.push(st);
        if (!st.oelOk) erg.probleme.push({ art: 'oel', kante: k, steig: st, text: `Steigleitung ${ort} (${steigLabel(physik, tk, s.gi, s.gi2)}): ${w.grund}` });
      }
      info.dK = verlust;
      info.geraeusch = v > GR.vMaxMS;
      if (info.geraeusch) erg.probleme.push({ art: 'geraeusch', kante: k, text: `${physik.groessen(tk)[gi].label} mit ${de(v)} m/s – Strömungsgeräusch.` });
      dK.set(c, verlust);
      erg.kanten[k] = info;
    }

    // Verluste je Kühlstelle über den Pfad zum Verbund
    for (const [c, t] of terms) {
      if (t.art !== 'kuehlstelle') continue;
      const ks = t.ref;
      if (!parent.has(c)) {
        erg.kuehlstellen[ks.id] = { verbunden: false, dK: Infinity };
        erg.probleme.push({ art: 'offen', ks, text: `${ks.name} ist nicht angeschlossen.` });
        continue;
      }
      erg.verbundenKW += ks.kW * faktor;
      let sum = 0, laenge = 0, vMax = 0, cur = c;
      while (parent.get(cur)) { const k = kante(parent.get(cur), cur); sum += dK.get(cur); laenge += GR.zellenM; vMax = Math.max(vMax, erg.kanten[k].v); cur = parent.get(cur); }
      erg.kuehlstellen[ks.id] = { verbunden: true, dK: sum, pfadM: laenge, vMax, verdampfungC: physik.kreisInfo(tk).evaporationC + sum };
      erg.schlechtesterK = Math.max(erg.schlechtesterK, sum);
      if (sum > GR.saugVerlustK) erg.probleme.push({ art: 'warm', ks, text: `${ks.name}: ${de(sum, 2)} K Saugverlust – die Ware wird zu warm.` });
    }

    // Totleitungen und lose Rohrstücke
    for (const c of ordnung) {
      if (c === vk || terms.has(c)) continue;
      if (kinder.get(c).length === 0) erg.probleme.push({ art: 'totleitung', zelle: c, text: 'Offenes Rohrende: Totleitungen sammeln Öl.' });
    }
    for (const c of adj.keys()) {
      if (!parent.has(c) && !terms.has(c)) { erg.probleme.push({ art: 'lose', zelle: c, text: 'Rohrstück ohne Verbindung zum Verbund.' }); break; }
    }

    // Formteile je Zelle für Darstellung und Kosten
    for (const [c, ns] of adj) {
      if (terms.has(c)) continue;
      if (ns.length === 2 && richtung(ns[0], c) !== richtung(c, ns[1])) erg.zellen[c] = 'bogen';
      else if (ns.length === 3) erg.zellen[c] = 't';
      else if (ns.length >= 4) erg.zellen[c] = 'kreuz';
    }
    erg.parent = parent; erg.ordnung = ordnung; erg.tag = tag; erg.nacht = nacht;
    return erg;
  }

  function analysiere(state, physik) {
    const kreise = {};
    for (const k of Object.keys(state.verbunde)) if (state.verbunde[k]) kreise[k] = analysiereKreis(state, k, physik);
    const probleme = Object.values(kreise).flatMap(e => e.probleme.map(p => ({ ...p, kreis: e.kreis })));
    return { kreise, probleme };
  }

  /** Einzelpositionen der Materialkosten (für Bezahlung, Rückbau und Bewertung). */
  function kostenPositionen(state, physik) {
    const GR = physik.GRENZEN, pos = new Map();
    const add = (key, wert, text) => pos.set(key, { wert, text });
    for (const kreis of Object.keys(state.rohre)) {
      const rohre = state.rohre[kreis], adj = adjazenz(rohre), terms = terminals(state, kreis);
      const tk = tabelle(state, kreis), P = PREISE.serien[physik.serieVon(tk)], ser = physik.serieVon(tk);
      for (const [k, gi] of Object.entries(rohre)) add(`${kreis}|${ser}|r|${k}|${gi}`, P.proM[gi] * GR.zellenM, `Rohr ${physik.groessen(tk)[gi].label}`);
      for (const [c, ns] of adj) {
        if (terms.has(c)) continue;
        const gis = ns.map(n => rohre[kante(c, n)]), gmax = Math.max(...gis);
        if (ns.length === 2 && richtung(ns[0], c) !== richtung(c, ns[1])) add(`${kreis}|${ser}|b|${c}|${gmax}`, P.bogen[gmax], 'Bogen');
        if (ns.length >= 3) add(`${kreis}|${ser}|t|${c}|${gmax}`, P.tStueck[gmax], 'T-Stück');
        if (new Set(gis).size > 1) add(`${kreis}|red|${c}|${gis.slice().sort().join('-')}`, PREISE.reduzierung, 'Reduzierung');
        const [x, y] = parse(c), typ = zellTyp(state.welt, x, y);
        if (typ === ZELLE.WAND) add(`${kreis}|wd|${c}`, PREISE.wanddurchbruch, 'Wanddurchbruch');
        if (typ === ZELLE.BRANDSCHUTZ) add(`${kreis}|bs|${c}`, PREISE.brandschutz, 'Brandschutz-Abschottung');
      }
      // Steigleitungen (Rohr + Ölsack/U-Bogen + oberer Bogen; doppelt: zwei Rohre, T-Stücke oben und unten)
      const steigPos = (id, obj, edgeGi, laenge, text) => {
        const gk = obj.steigGi == null ? edgeGi : Math.min(obj.steigGi, edgeGi);
        const gg = obj.steigGi2 == null ? null : Math.min(obj.steigGi2, edgeGi);
        const doppel = gg != null && gg > gk;
        add(`${kreis}|${ser}|s|${id}|${gk}|${doppel ? gg : '-'}|${edgeGi}`, steigKosten(gk, doppel ? gg : null, edgeGi, laenge, P), `${doppel ? 'Doppels' : 'S'}teigleitung ${text}`);
      };
      const verbund = state.verbunde[kreis];
      if (verbund) {
        const vk = xy(verbund.x, verbund.y), n = (adj.get(vk) || [])[0];
        if (n) steigPos('verbund', verbund, rohre[kante(vk, n)], GR.steigVerbundM, 'Verbund');
      }
      for (const ks of state.kuehlstellen) {
        if (ks.kreis !== kreis || !ks.ug) continue;
        const c = xy(ks.x, ks.y), n = (adj.get(c) || [])[0];
        if (n) steigPos(ks.id, ks, rohre[kante(c, n)], GR.steigKellerM, ks.name);
      }
    }
    return pos;
  }

  /** Materialwert einer Steigleitung (einfach oder doppelt) inkl. Ölsack, Bögen und Reduzierung. */
  function steigKosten(gk, gg, edgeGi, laenge, P = PREISE.serien.cu) {
    if (gg != null) return (P.proM[gk] + P.proM[gg]) * laenge + 3 * P.bogen[gk] + 3 * P.bogen[gg] + 2 * P.tStueck[gg] + (gg !== edgeGi ? PREISE.reduzierung : 0);
    return P.proM[gk] * laenge + 3 * P.bogen[gk] + (gk !== edgeGi ? PREISE.reduzierung : 0);
  }

  function summe(pos) { let s = 0; for (const p of pos.values()) s += p.wert; return s; }

  /**
   * Kosten einer Änderung als reine Differenz der Materialwerte:
   * Was neu dazukommt, wird bezahlt; was ausgebaut oder ersetzt wird, wird mit vollem Wert gutgeschrieben.
   * Beim Tausch 22 → 28 mm zahlt man also nur den Unterschied.
   */
  function aenderungsKosten(vorher, nachher) {
    let neu = 0, alt = 0;
    for (const [k, p] of nachher) if (!vorher.has(k)) neu += p.wert;
    for (const [k, p] of vorher) if (!nachher.has(k)) alt += p.wert;
    return { neu, alt, netto: neu - alt };
  }

  G.ZELLE = ZELLE;
  G.PREISE = PREISE;
  G.KAELTEMITTEL = KAELTEMITTEL;
  G.netz = { xy, parse, kante, enden, richtung, zellTyp, adjazenz, terminals, belegteZellen, komponente, pruefeNeueKante,
    strecken, analysiereKreis, analysiere, kostenPositionen, summe, aenderungsKosten, steigWerte, steigLabel, steigKosten,
    medium, tabelle, preise, verbundLeistung, fuellmenge, STANDARD_MEDIUM };
})(typeof globalThis !== 'undefined' ? globalThis : this);
