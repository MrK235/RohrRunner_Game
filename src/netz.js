// Rohrnetz auf dem Raster: Topologie, Analyse (Lasten, Verluste, Ölrückführung) und Kosten.
// Jede Rohrverbindung liegt zwischen zwei benachbarten Rasterzellen; je Kältekreis
// (NK = Normalkühlung, TK = Tiefkühlung) gibt es ein eigenes Netz.
(function (root) {
  const G = root.RRGame = root.RRGame || {};

  const ZELLE = { FREI: 0, WAND: 1, BRANDSCHUTZ: 2, SAEULE: 3, AUSSEN: 4, MASCHINENRAUM: 5 };

  // Preise je Meter inkl. Kautschuk-Isolierung und Montage; Formteile je Stück.
  const PREISE = {
    proM: [16, 19, 23, 29, 38, 50, 64, 88, 118, 150],
    bogen: [4, 5, 6, 8, 11, 15, 20, 30, 45, 60],
    tStueck: [7, 8, 10, 13, 18, 24, 32, 46, 66, 90],
    reduzierung: 6,
    wanddurchbruch: 45,
    brandschutz: 280,
    schrottquote: 0.3 // Kupferschrott-Erlös beim Rückbau
  };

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

  /**
   * Netzanalyse eines Kältekreises.
   * Ergebnis: Baumstruktur, Lasten Tag/Nacht, Verluste je Kühlstelle, Geschwindigkeiten,
   * Steigleitungen und Problemliste.
   */
  function analysiereKreis(state, kreis, physik) {
    const GR = physik.GRENZEN;
    const rohre = state.rohre[kreis], adj = adjazenz(rohre), terms = terminals(state, kreis);
    const verbund = state.verbunde[kreis];
    const erg = { kreis, kanten: {}, kuehlstellen: {}, zellen: {}, steig: [], probleme: [], schlechtesterK: 0, lastKW: 0, verbundenKW: 0 };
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

    const steigFuer = new Map(); // Kantenschlüssel → {laengeM, gi, quelle}
    const erste = kinder.get(vk)[0];
    if (erste) {
      const k = kante(vk, erste), gi = rohre[k];
      const sg = verbund.steigGi == null ? gi : Math.min(verbund.steigGi, gi);
      steigFuer.set(k, [{ laengeM: GR.steigVerbundM, gi: sg, quelle: 'verbund', ref: verbund }]);
    }
    for (const ks of state.kuehlstellen) {
      if (ks.kreis !== kreis || !ks.ug) continue;
      const c = xy(ks.x, ks.y), p = parent.get(c);
      if (!p) continue;
      const k = kante(p, c), gi = rohre[k];
      const sg = ks.steigGi == null ? gi : Math.min(ks.steigGi, gi);
      const liste = steigFuer.get(k) || [];
      liste.push({ laengeM: GR.steigKellerM, gi: sg, quelle: 'kuehlstelle', ref: ks });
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
      laenge += aeq * physik.di(gi);
      let verlust = physik.verlustK(kreis, gi, q, laenge);
      const v = physik.geschwindigkeit(kreis, gi, q), vn = physik.geschwindigkeit(kreis, gi, qn);
      const info = { kante: k, von: c, nach: p, gi, kW: q, kWNacht: qn, v, vNacht: vn, laengeM: laenge, formteil, steig: [] };
      for (const s of steigFuer.get(k) || []) {
        const ls = s.laengeM + GR.aeqOelsack * physik.di(s.gi);
        const vs = physik.geschwindigkeit(kreis, s.gi, q), vsn = physik.geschwindigkeit(kreis, s.gi, qn);
        verlust += physik.verlustK(kreis, s.gi, q, ls);
        const st = { kante: k, quelle: s.quelle, ref: s.ref, gi: s.gi, laengeM: s.laengeM, v: vs, vNacht: vsn, kW: q, kWNacht: qn,
          oelOk: vsn >= GR.vMinSteigMS, geraeusch: vs > GR.vMaxMS * 1.25 };
        info.steig.push(st); erg.steig.push(st);
        if (!st.oelOk) erg.probleme.push({ art: 'oel', kante: k, steig: st, text: `Steigleitung ${physik.groessen[s.gi].label}: nachts nur ${de(vsn)} m/s – das Öl bleibt liegen.` });
      }
      info.dK = verlust;
      info.geraeusch = v > GR.vMaxMS;
      if (info.geraeusch) erg.probleme.push({ art: 'geraeusch', kante: k, text: `${physik.groessen[gi].label} mit ${de(v)} m/s – Strömungsgeräusch.` });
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
      erg.kuehlstellen[ks.id] = { verbunden: true, dK: sum, pfadM: laenge, vMax, verdampfungC: physik.kreisInfo(kreis).evaporationC + sum };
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
      for (const [k, gi] of Object.entries(rohre)) add(`${kreis}|r|${k}|${gi}`, PREISE.proM[gi] * GR.zellenM, `Rohr ${physik.groessen[gi].label}`);
      for (const [c, ns] of adj) {
        if (terms.has(c)) continue;
        const gis = ns.map(n => rohre[kante(c, n)]), gmax = Math.max(...gis);
        if (ns.length === 2 && richtung(ns[0], c) !== richtung(c, ns[1])) add(`${kreis}|b|${c}|${gmax}`, PREISE.bogen[gmax], 'Bogen');
        if (ns.length >= 3) add(`${kreis}|t|${c}|${gmax}`, PREISE.tStueck[gmax], 'T-Stück');
        if (new Set(gis).size > 1) add(`${kreis}|red|${c}|${gis.slice().sort().join('-')}`, PREISE.reduzierung, 'Reduzierung');
        const [x, y] = parse(c), typ = zellTyp(state.welt, x, y);
        if (typ === ZELLE.WAND) add(`${kreis}|wd|${c}`, PREISE.wanddurchbruch, 'Wanddurchbruch');
        if (typ === ZELLE.BRANDSCHUTZ) add(`${kreis}|bs|${c}`, PREISE.brandschutz, 'Brandschutz-Abschottung');
      }
      // Steigleitungen (Rohr + Ölsack/U-Bogen + oberer Bogen)
      const verbund = state.verbunde[kreis];
      if (verbund) {
        const vk = xy(verbund.x, verbund.y), n = (adj.get(vk) || [])[0];
        if (n) {
          const gi = rohre[kante(vk, n)], sg = verbund.steigGi == null ? gi : Math.min(verbund.steigGi, gi);
          add(`${kreis}|s|verbund|${sg}|${gi}`, PREISE.proM[sg] * GR.steigVerbundM + 3 * PREISE.bogen[sg] + (sg !== gi ? PREISE.reduzierung : 0), 'Steigleitung Verbund');
        }
      }
      for (const ks of state.kuehlstellen) {
        if (ks.kreis !== kreis || !ks.ug) continue;
        const c = xy(ks.x, ks.y), n = (adj.get(c) || [])[0];
        if (!n) continue;
        const gi = rohre[kante(c, n)], sg = ks.steigGi == null ? gi : Math.min(ks.steigGi, gi);
        add(`${kreis}|s|${ks.id}|${sg}|${gi}`, PREISE.proM[sg] * GR.steigKellerM + 3 * PREISE.bogen[sg] + (sg !== gi ? PREISE.reduzierung : 0), 'Steigleitung Keller');
      }
    }
    return pos;
  }

  function summe(pos) { let s = 0; for (const p of pos.values()) s += p.wert; return s; }

  /** Kosten einer Änderung: Neues voll bezahlen, Rückbau bringt Schrotterlös. */
  function aenderungsKosten(vorher, nachher) {
    let neu = 0, alt = 0;
    for (const [k, p] of nachher) if (!vorher.has(k)) neu += p.wert;
    for (const [k, p] of vorher) if (!nachher.has(k) && !k.includes('|wd|') && !k.includes('|bs|')) alt += p.wert;
    return { neu, schrott: alt * PREISE.schrottquote, netto: neu - alt * PREISE.schrottquote };
  }

  G.ZELLE = ZELLE;
  G.PREISE = PREISE;
  G.netz = { xy, parse, kante, enden, richtung, zellTyp, adjazenz, terminals, belegteZellen, komponente, pruefeNeueKante,
    strecken, analysiereKreis, analysiere, kostenPositionen, summe, aenderungsKosten };
})(typeof globalThis !== 'undefined' ? globalThis : this);
