// Markt, Bauabschnitte und Ereignisse des Endlos-Modus „Die Baustelle wächst“.
(function (root) {
  const G = root.RRGame = root.RRGame || {};

  const W = 14, H = 26;

  // Ausbaustufen: Zeilenbereiche, die nacheinander gebaut werden
  const STUFEN = [
    { bisY: 10, titel: 'Verkaufsraum Nord' },
    { bisY: 16, titel: 'Erweiterung Verkaufsfläche' },
    { bisY: 22, titel: 'Lager- und Kühlzellentrakt' },
    { bisY: 26, titel: 'Anbau Getränkemarkt' }
  ];

  const TYPEN = {
    regal: { kreis: 'NK', name: 'Molkereiregal', icon: '🥛', kW: [3, 5], nacht: 0.5, ort: 'rand',
      info: 'Offenes Kühlregal (Wandregal) für Molkereiprodukte, Verdampfung um −10 °C. Nachts senken Nachtrollos den Kältebedarf um etwa die Hälfte.' },
    og: { kreis: 'NK', name: 'Obst-&-Gemüse-Regal', icon: '🥬', kW: [2, 3.5], nacht: 0.5, ort: 'rand',
      info: 'Gemüseregal mit höherer Solltemperatur (+4 bis +8 °C) – hängt trotzdem am NK-Verbund.' },
    theke: { kreis: 'NK', name: 'Bedientheke', icon: '🥩', kW: [1.5, 3], nacht: 0.4, ort: 'mitte',
      info: 'Fleisch- und Käsetheke. Nach Ladenschluss wird sie leergeräumt und abgedeckt – sehr geringe Nachtlast.' },
    getraenke: { kreis: 'NK', name: 'Getränkekühlung', icon: '🥤', kW: [1.5, 2.5], nacht: 0.6, ort: 'rand',
      info: 'Glastürenschrank für Getränke. Türen sparen Energie, die Last schwankt aber stark mit der Kundenfrequenz.' },
    zelle: { kreis: 'NK', name: 'Kühlzelle', icon: '📦', kW: [3.5, 6], nacht: 0.85, ort: 'lager',
      info: 'Begehbare Kühlzelle im Lager. Geschlossener Raum, deshalb läuft sie nachts fast mit Volllast weiter.' },
    truhe: { kreis: 'TK', name: 'TK-Insel', icon: '🧊', kW: [1.5, 3], nacht: 0.7, ort: 'mitte',
      info: 'Tiefkühlinsel mit −35 °C Verdampfung. Das Sauggas ist bei −35 °C viel dünner, deshalb braucht TK größere Rohre je kW.' },
    tkschrank: { kreis: 'TK', name: 'TK-Schrank', icon: '🍦', kW: [2.5, 4], nacht: 0.75, ort: 'rand',
      info: 'Tiefkühlschrank mit Glastüren, typischerweise mit elektrischer Abtauung.' },
    tkzelle: { kreis: 'TK', name: 'TK-Zelle', icon: '❄️', kW: [4, 7], nacht: 0.9, ort: 'lager',
      info: 'Begehbare Tiefkühlzelle, −22 °C Raumtemperatur. Nahezu konstante Last rund um die Uhr.' }
  };

  function leereWelt() {
    const zellen = new Array(W * H).fill(G.ZELLE.AUSSEN);
    return { w: W, h: H, zellen, bebautBisY: 0 };
  }

  function setze(welt, x, y, t) { if (x >= 0 && y >= 0 && x < welt.w && y < welt.h) welt.zellen[y * welt.w + x] = t; }

  function baueStufe(welt, stufe) {
    const Z = G.ZELLE, von = welt.bebautBisY, bis = STUFEN[stufe].bisY;
    for (let y = von; y < bis; y++) for (let x = 0; x < W; x++) setze(welt, x, y, Z.FREI);
    if (stufe === 0) {
      for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) setze(welt, x, y, Z.MASCHINENRAUM);
      for (let y = 0; y <= 3; y++) setze(welt, 3, y, Z.BRANDSCHUTZ);
      for (let x = 0; x < 3; x++) setze(welt, x, 3, Z.BRANDSCHUTZ);
    }
    if (stufe === 2) {
      // Trennwand zum Lager mit zwei Türen; Kühlzellentrakt als eigener Brandabschnitt zum Verkauf
      for (let x = 0; x < W; x++) setze(welt, x, 16, (x === 3 || x === 10) ? Z.FREI : Z.WAND);
      for (let y = 17; y < 22; y++) setze(welt, 7, y, y === 19 ? Z.FREI : Z.WAND);
    }
    if (stufe === 3) {
      for (let x = 0; x < W; x++) setze(welt, x, 22, x === 6 ? Z.FREI : Z.BRANDSCHUTZ);
    }
    // Stützenraster 10 m (alle 5 Zellen), versetzt zu den Wänden
    for (let y = von; y < bis; y++) for (let x = 0; x < W; x++) {
      if ((x === 5 || x === 10) && (y % 5 === 2) && y > 3 && y !== 22 && y !== 16) setze(welt, x, y, Z.SAEULE);
    }
    welt.bebautBisY = bis;
  }

  function istRand(welt, x, y) {
    const Z = G.ZELLE;
    if (x === 0 || x === welt.w - 1 || y === 0 || y === welt.bebautBisY - 1) return true;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const t = G.netz.zellTyp(welt, x + dx, y + dy);
      if (t === Z.WAND || t === Z.BRANDSCHUTZ) return true;
    }
    return false;
  }

  /** Freien Platz für eine neue Kühlstelle suchen */
  function findePlatz(state, typ, rng) {
    const Z = G.ZELLE, { xy, zellTyp, belegteZellen } = G.netz, welt = state.welt;
    const belegt = belegteZellen(state);
    const rohrZellen = new Set();
    for (const k of Object.keys(state.rohre)) for (const e of Object.keys(state.rohre[k])) for (const c of G.netz.enden(e)) rohrZellen.add(c);
    const ort = TYPEN[typ].ort, kandidaten = [];
    for (let y = 0; y < welt.bebautBisY; y++) for (let x = 0; x < welt.w; x++) {
      if (zellTyp(welt, x, y) !== Z.FREI) continue;
      const c = xy(x, y);
      if (belegt.has(c) || rohrZellen.has(c)) continue;
      let frei = 0, nachbarBelegt = false;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const t = zellTyp(welt, x + dx, y + dy), n = xy(x + dx, y + dy);
        if (belegt.has(n)) nachbarBelegt = true;
        if ((t === Z.FREI || t === Z.WAND) && !belegt.has(n)) frei++;
      }
      if (frei < 2 || nachbarBelegt) continue;
      // Abstand zum Maschinenraum, damit es nicht trivial wird
      if (x < 5 && y < 5) continue;
      const rand = istRand(welt, x, y), lager = y >= 17 && y < 22;
      let gewicht = 1;
      if (ort === 'rand') gewicht = rand ? 6 : 0.2;
      if (ort === 'mitte') gewicht = rand ? 0.2 : 5;
      if (ort === 'lager') gewicht = welt.bebautBisY > 17 ? (lager ? 8 : 0.1) : (rand ? 3 : 0.5);
      if (ort !== 'lager' && lager) gewicht *= 0.15;
      kandidaten.push({ x, y, gewicht });
    }
    if (!kandidaten.length) return null;
    let summe = kandidaten.reduce((a, k) => a + k.gewicht, 0), r = rng() * summe;
    for (const k of kandidaten) { r -= k.gewicht; if (r <= 0) return k; }
    return kandidaten[kandidaten.length - 1];
  }

  function runde(v, schritt = 0.5) { return Math.round(v / schritt) * schritt; }

  function neueKuehlstelle(state, typ, rng, opts = {}) {
    const t = TYPEN[typ];
    const platz = opts.x != null ? { x: opts.x, y: opts.y } : findePlatz(state, typ, rng);
    if (!platz) return null;
    state.zaehler[typ] = (state.zaehler[typ] || 0) + 1;
    // Lasten wachsen langsam mit dem Fortschritt
    const steigerung = 1 + Math.min(0.6, Math.max(0, state.welle - 6) * 0.04);
    const kW = opts.kW ?? runde((t.kW[0] + rng() * (t.kW[1] - t.kW[0])) * steigerung);
    const ks = { id: `k${state.naechsteId++}`, typ, kreis: t.kreis, name: `${t.name} ${state.zaehler[typ]}${opts.ug ? ' (UG)' : ''}`,
      icon: t.icon, x: platz.x, y: platz.y, kW, nachtFaktor: t.nacht, ug: !!opts.ug, steigGi: null, neu: true };
    state.kuehlstellen.push(ks);
    return ks;
  }

  /** Kühlstelle an fester Stelle (Kampagne): Feld muss frei und unbelegt sein */
  function neueKuehlstelleFix(state, typ, opts) {
    if (G.netz.zellTyp(state.welt, opts.x, opts.y) !== G.ZELLE.FREI) return null;
    if (G.netz.belegteZellen(state).has(G.netz.xy(opts.x, opts.y))) return null;
    return neueKuehlstelle(state, typ, () => 0.5, opts);
  }

  /**
   * Wendet den nächsten Bauabschnitt an. Liefert eine Liste von Meldungen
   * {titel, text, wissen?} für das Briefing.
   */
  function naechsterBauabschnitt(state, rng) {
    const meld = [];
    state.welle++;
    state.lastFaktor = 1;
    for (const ks of state.kuehlstellen) ks.neu = false;
    const w = state.welle;
    const neu = (typ, opts) => { const ks = neueKuehlstelle(state, typ, rng, opts); if (ks) meld.push({ titel: `Neu: ${ks.icon} ${ks.name}`, text: `${fmt(ks.kW)} kW${ks.ug ? ' · im Keller, Steigleitung nötig' : ''}`, ks }); return ks; };
    const ausbau = stufe => { baueStufe(state.welt, stufe); meld.push({ titel: `🏗️ Ausbau: ${STUFEN[stufe].titel}`, text: 'Der Markt wächst – neue Fläche ist freigegeben.', wissen: stufe === 2 ? 'wanddurchbruch' : null }); };

    if (w === 1) {
      baueStufe(state.welt, 0);
      state.verbunde.NK = { x: 1, y: 1, steigGi: null, medium: state.co2 ? 'R744' : 'R513A' };
      meld.push({ titel: 'Auftrag: Kälteanlage für einen neuen Supermarkt', wissen: 'saugleitung',
        text: state.co2 ? 'Der CO₂-Booster (R744) steht in der Technikzentrale im OG. Verlege die Saugleitung der Pluskühlung (MT, −10 °C) zu jeder Kühlstelle – in K65-Hochdruckkupfer.'
          : `Der NK-Verbund (R513A, −10 °C) steht in der Technikzentrale im OG. Verlege die Saugleitung zu jeder Kühlstelle. Achtung: Ab ${G.GRENZEN.fgasGrenzeKW} kW je Verbund verlangt die F-Gase-Verordnung CO₂.` });
      neu('regal', { x: 12, y: 1, kW: 4.5 });
      neu('og', { x: 13, y: 8, kW: 3.5 });
    } else if (w === 2) {
      neu('theke', { x: 7, y: 5, kW: 3 });
      neu('theke', { x: 3, y: 8, kW: 2.5 });
      meld.push({ titel: 'Tipp', text: 'Vom Verbund kommt nur ein Hauptstrang. Verzweige mit T-Stücken: dicker Stamm, dünne Äste.', wissen: 't-stueck' });
    } else if (w === 3) {
      neu('getraenke');
      erhoeheLast(state, rng, meld);
    } else if (w === 4) {
      ausbau(1); neu('regal'); neu('og');
    } else if (w === 5) {
      neu('zelle', { ug: true }); neu('theke');
    } else if (w === 6) {
      state.verbunde.TK = { x: 1, y: 2, steigGi: null, medium: state.co2 ? 'R744' : 'R448A' };
      meld.push({ titel: '❄️ Tiefkühlung kommt dazu', wissen: 'tiefkuehlung',
        text: state.co2 ? 'Zweiter Saugstrang für −35 °C: die LT-Stufe des CO₂-Boosters. LT und MT sind getrennte Kreise – ihre Rohre dürfen sich kreuzen, aber nicht verbinden.'
          : 'Eigener TK-Verbund mit R448A für −35 °C. TK und NK sind getrennte Kreise – ihre Rohre dürfen sich kreuzen, aber nicht verbinden. Auch hier gilt die 40-kW-Grenze je Verbund.' });
      neu('truhe'); neu('truhe');
    } else if (w === 7) {
      ausbau(2); neu('zelle'); neu('tkzelle');
    } else {
      if (w === 12) ausbau(3);
      const anzahl = 1 + (rng() < 0.55 ? 1 : 0) + (w > 14 && rng() < 0.3 ? 1 : 0);
      const pool = ['regal', 'regal', 'og', 'theke', 'getraenke', 'zelle', 'truhe', 'truhe', 'tkschrank', 'tkzelle'];
      let platziert = 0;
      for (let i = 0; i < anzahl; i++) {
        const typ = pool[Math.floor(rng() * pool.length)];
        const ug = (typ === 'zelle' || typ === 'tkzelle') && rng() < 0.35;
        if (neu(typ, { ug })) platziert++;
      }
      const r = rng();
      if (r < 0.3 || !platziert) erhoeheLast(state, rng, meld);
      else if (r < 0.5) versetze(state, rng, meld);
      else if (r < 0.68) { state.lastFaktor = 1.12; meld.push({ titel: '☀️ Hitzewelle angekündigt', text: 'Im nächsten Quartal steigt die Kälteleistung aller Kühlstellen um 12 %. Mehr Massenstrom bedeutet mehr Druckverlust.', wissen: 'hitzewelle' }); }
    }
    return meld;
  }

  function erhoeheLast(state, rng, meld) {
    const kandidaten = state.kuehlstellen.filter(k => k.typ !== 'theke');
    if (!kandidaten.length) return;
    const ks = kandidaten[Math.floor(rng() * kandidaten.length)];
    const alt = ks.kW;
    ks.kW = runde(ks.kW * (1.3 + rng() * 0.2));
    meld.push({ titel: `📈 Sortimentserweiterung: ${ks.icon} ${ks.name}`, text: `Last steigt von ${fmt(alt)} auf ${fmt(ks.kW)} kW. Reicht dein Netz noch?`, ks, wissen: 'lasterhoehung' });
  }

  function versetze(state, rng, meld) {
    const kandidaten = state.kuehlstellen.filter(k => !k.neu && k.typ !== 'zelle' && k.typ !== 'tkzelle');
    if (!kandidaten.length) return erhoeheLast(state, rng, meld);
    const ks = kandidaten[Math.floor(rng() * kandidaten.length)];
    const platz = findePlatz(state, ks.typ, rng);
    if (!platz) return erhoeheLast(state, rng, meld);
    ks.x = platz.x; ks.y = platz.y; ks.neu = true;
    meld.push({ titel: `🔀 Umbau: ${ks.icon} ${ks.name} wird versetzt`, text: 'Der Marktleiter will das Möbel woanders. Die alte Leitung ist jetzt eine Totleitung – zurückbauen!', ks, wissen: 'totleitung' });
  }

  function fmt(v) { return v.toLocaleString('de-DE', { maximumFractionDigits: 1 }); }

  function neuesSpiel(seed) {
    return {
      version: 1, modus: 'endlos', seed, welle: 0, phase: 'bau', geld: 1000, reklamationen: 0, welt: leereWelt(),
      verbunde: { NK: null, TK: null }, kuehlstellen: [], rohre: { NK: {}, TK: {} },
      zaehler: {}, naechsteId: 1, noten: [], wissen: [], lastFaktor: 1, refKosten: 0, gewinnGesamt: 0
    };
  }

  G.welt = { W, H, STUFEN, TYPEN, neuesSpiel, naechsterBauabschnitt, baueStufe, findePlatz, neueKuehlstelleFix, fmt };
})(typeof globalThis !== 'undefined' ? globalThis : this);
