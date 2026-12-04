// Spielerprofil: Punkte, Ränge, Erfolge, Notenstatistik und Tagesaufgaben-Serie.
// Reine Logik ohne Browserzugriff; gespeichert wird von main.js.
(function (root) {
  const G = root.RRGame = root.RRGame || {};

  const RAENGE = [
    { ab: 0, name: 'Azubi', icon: '🔧' },
    { ab: 25, name: 'Geselle', icon: '🛠️' },
    { ab: 80, name: 'Kälteanlagenbauer', icon: '❄️' },
    { ab: 180, name: 'Meister', icon: '🎓' },
    { ab: 350, name: 'Obermeister', icon: '👑' }
  ];

  const NOTEN = ['1+', '1', '2', '3', '4', '5', '6'];
  const PUNKTE = { '1+': 5, '1': 4, '2': 3, '3': 2, '4': 1, '5': 0, '6': 0 };

  const ERFOLGE = [
    { id: 'erste_kaelte', icon: '🧊', titel: 'Erste Kälte', text: 'Ein Quartal erfolgreich betrieben.', test: (p) => p.quartale >= 1 },
    { id: 'besser_als_buero', icon: '📐', titel: 'Besser als das Büro', text: 'Planungsnote 1+ erreicht.', test: (p, b) => b.note.note === '1+' },
    { id: 'oelretter', icon: '🛢️', titel: 'Ölretter', text: 'Eine Steigleitung nachts knapp über 7 m/s: so klein wie möglich, so groß wie nötig.', test: (p, b) => b.stat.knappeSteig > 0 && !b.reklamation },
    { id: 'unter_1k', icon: '🌡️', titel: 'Unter 1 Kelvin', text: 'Bei mindestens 6 Kühlstellen bleibt der schlechteste Saugverlust unter 1 K.', test: (p, b) => b.stat.anzahlKs >= 6 && b.stat.schlechtesterK < 1 && !b.reklamation },
    { id: 'serie5', icon: '🔥', titel: 'Fünf in Folge', text: 'Fünf Quartale hintereinander Note 1 oder 1+.', test: (p) => p.serieEins >= 5 },
    { id: 'hitzewelle', icon: '☀️', titel: 'Hitzewelle überstanden', text: 'Ein Hitze-Quartal ohne Reklamation.', test: (p, b) => b.stat.lastFaktor > 1 && !b.reklamation },
    { id: 'tk_pionier', icon: '🧊', titel: 'TK-Pionier', text: 'Ein Quartal mit Tiefkühlkreis ohne jede Störung.', test: (p, b) => b.stat.hatTK && b.stoerungsfrei },
    { id: 'meisterstueck', icon: '🏅', titel: 'Meisterstück', text: 'Störungsfrei und mindestens 2,5 % billiger als das Planungsbüro.', test: (p, b) => b.stoerungsfrei && b.ratio <= 0.975 },
    { id: 'sauber', icon: '✨', titel: 'Sauber verlegt', text: 'Störungsfreies Quartal mit mindestens 10 Kühlstellen.', test: (p, b) => b.stoerungsfrei && b.stat.anzahlKs >= 10 },
    { id: 'durchhalter10', icon: '🏗️', titel: 'Durchhalter', text: 'Bauabschnitt 10 erreicht.', test: (p, b, s) => s.modus !== 'daily' && s.welle >= 10 },
    { id: 'durchhalter20', icon: '🏙️', titel: 'Marktführer', text: 'Bauabschnitt 20 erreicht.', test: (p, b, s) => s.modus !== 'daily' && s.welle >= 20 },
    { id: 'zukunftssicher', icon: '🌱', titel: 'Zukunftssicher', text: 'Freiwillig auf CO₂ umgestiegen, bevor die F-Gase-Verordnung es verlangt hat.', test: (p, b, s) => s.co2Freiwillig && b.stat.hatCO2 },
    { id: 'umstieg', icon: '♻️', titel: 'Umstieg gemeistert', text: 'Das erste Quartal nach dem Umbau auf CO₂ ohne Reklamation.', test: (p, b, s) => s.modus !== 'daily' && s.co2 && s.co2Seit === s.welle && !b.reklamation },
    { id: 'fgas_frei', icon: '🌍', titel: 'F-Gas-frei', text: 'Ein störungsfreies Quartal mit CO₂ und mindestens 12 Kühlstellen.', test: (p, b) => b.stat.hatCO2 && b.stoerungsfrei && b.stat.anzahlKs >= 12 },
    { id: 'hitzefest', icon: '🔥', titel: 'Hitzefest', text: 'Ein Hitze-Quartal mit transkritischem CO₂-Booster ohne Reklamation.', test: (p, b) => b.stat.hatCO2 && b.stat.transkritisch && !b.reklamation },
    { id: 'sachkunde', icon: '📜', titel: 'Sachkunde Kälte', text: 'Ersten Verbund im Maschinenraum gültig ausgelegt.', mr: true, test: (p, e) => e.gueltig },
    { id: 'meisterbrief_mr', icon: '🏆', titel: 'Meisterbrief Maschinenraum', text: 'Im Maschinenraum das Optimum gefunden.', mr: true, test: (p, e) => e.note === '1+' },
    { id: 'ohne_fu', icon: '🔩', titel: 'Klassisch gestuft', text: 'Gültiger Verbund ohne Frequenzumrichter mit Note 2 oder besser.', mr: true, test: (p, e) => e.gueltig && !e.fu && notenRang(e.note) <= notenRang('2') },
    { id: 'n_plus_1', icon: '🛟', titel: 'Ausfallsicher', text: 'N+1 gefordert und mit Note 1 oder besser erfüllt.', mr: true, test: (p, e) => e.nPlus1Gefordert && e.gueltig && notenRang(e.note) <= notenRang('1') },
    { id: 'hochdruck_schein', icon: '🪪', titel: 'CO₂-Hochdruck-Schein', text: 'Ersten CO₂-Booster gültig ausgelegt.', mr: true, test: (p, e) => e.art === 'booster' && e.gueltig },
    { id: 'meisterbrief_booster', icon: '🥇', titel: 'Meisterbrief CO₂-Booster', text: 'Beim CO₂-Booster das Optimum gefunden.', mr: true, test: (p, e) => e.art === 'booster' && e.note === '1+' },
    { id: 'parallel_profi', icon: '🔀', titel: 'Parallelverdichter-Profi', text: 'Booster mit Parallelverdichter und Note 1 oder besser.', mr: true, test: (p, e) => e.art === 'booster' && e.pv && e.gueltig && notenRang(e.note) <= notenRang('1') },
    { id: 'gesellenbrief', icon: '📜', titel: 'Gesellenbrief', text: 'Kampagne: alle sieben Rohrnetz-Kapitel bestanden.', kamp: true, test: (p) => G.kampagne && G.kampagne.KAPITEL.filter(k => k.akt === 'I').every(k => G.kampagne.sterne((p.kampagne || {})[k.id]) > 0) },
    { id: 'meisterbrief', icon: '🎓', titel: 'Meisterbrief', text: 'Kampagne „Vom Azubi zum Obermeister“ abgeschlossen.', kamp: true, test: (p) => G.kampagne && G.kampagne.stand(p).fertig },
    { id: 'mit_auszeichnung', icon: '🌟', titel: 'Mit Auszeichnung', text: 'Alle Kampagnen-Kapitel mit drei Sternen.', kamp: true, test: (p) => G.kampagne && G.kampagne.stand(p).sterne === G.kampagne.stand(p).maxSterne },
    { id: 'waermewende', icon: '♨️', titel: 'Wärmewende', text: 'Booster mit Wärmerückgewinnung und Note 2 oder besser: Der Markt heizt mit Abwärme.', mr: true, test: (p, e) => e.art === 'booster' && e.wrg && e.gueltig && notenRang(e.note) <= notenRang('2') },
    { id: 'lastmanager', icon: '🕐', titel: 'Lastmanager', text: 'Inbetriebnahme mit gestaffelter Abtauung und mindestens 85 Punkten bei Lüftern bzw. Mitteldruck.', ibn: true, test: (p, e) => e.staffel > 0 && e.rk >= 85 },
    { id: 'inbetriebnehmer', icon: '🔑', titel: 'Inbetriebnehmer', text: 'Erste Inbetriebnahme mit mindestens Note 4 abgenommen.', ibn: true, test: (p, e) => notenRang(e.note) <= notenRang('4') },
    { id: 'leckjaeger', icon: '🫧', titel: 'Leckjäger', text: 'Ein Leck mit nicht mehr Halteprüfungen gefunden, als das Halbierungsverfahren braucht.', ibn: true, test: (p, e) => e.leckGefunden && e.halte <= Math.ceil(Math.log2(e.straenge + 1)) },
    { id: 'tripelpunkt', icon: '🧊', titel: 'Über dem Tripelpunkt', text: 'CO₂-Booster ohne Fehler befüllt.', ibn: true, test: (p, e) => e.co2 && e.punkte.fuellung >= 85 },
    { id: 'trocken', icon: '💧', titel: 'Knochentrocken', text: 'Evakuieren mit mindestens 90 Punkten.', ibn: true, test: (p, e) => e.punkte.vakuum >= 90 },
    { id: 'regelkuenstler', icon: '🎛️', titel: 'Regelkünstler', text: 'Einregeln mit mindestens 95 Punkten.', ibn: true, test: (p, e) => e.punkte.einregeln >= 95 },
    { id: 'abnahme_1plus', icon: '📋', titel: 'Abnahme ohne Mängel', text: 'Inbetriebnahme mit Note 1+.', ibn: true, test: (p, e) => e.note === '1+' },
    { id: 'erster_service', icon: '🛠️', titel: 'Notdienst', text: 'Erste Störung behoben.', svc: true, test: (p, e) => e.geloest },
    { id: 'spuernase', icon: '🐕', titel: 'Spürnase', text: 'Störung mit Note 1+ gefunden: gezielt gemessen, nichts auf Verdacht getauscht.', svc: true, test: (p, e) => e.note === '1+' },
    { id: 'co2_service', icon: '🫧', titel: 'CO₂-Kundendienst', text: 'Hochdruck- oder Flashgas-Bypassventil eines CO₂-Boosters als Ursache gefunden.', svc: true, test: (p, e) => e.geloest && (e.stoerung === 'hpv' || e.stoerung === 'fgbv') },
    { id: 'alle_stoerungen', icon: '🧰', titel: 'Alles schon gesehen', text: 'Jede Störungsart mindestens einmal behoben.', svc: true, test: (p) => Object.keys(p.service.geloest).length >= (G.service ? Object.keys(G.service.STOERUNGEN).length : 12) },
    { id: 'ventilfluesterer', icon: '💧', titel: 'Ventilflüsterer', text: 'Alle drei Störungen am Expansionsventil behoben: hängt zu, schließt nicht, pendelt.', svc: true, test: (p) => ['eev_zu', 'eev_offen', 'eev_pendelt'].every(id => p.service.geloest[id]) },
    { id: 'service_serie3', icon: '📟', titel: 'Bereitschaftswoche', text: 'Drei Tage in Folge die Tages-Störung gelöst.', svc: true, test: (p) => (p.service.serie || 0) >= 3 },
    { id: 'bereitschaft', icon: '📟', titel: 'Rufbereitschaft', text: 'Einen Notdienst in der Reaktionszeit erledigt.', bt: true, test: (p) => Object.values((p.betrieb || {}).erledigt || {}).some(x => x && x.rechtzeitig && !x.verpasst) },
    { id: 'bereitschaft5', icon: '🦺', titel: 'Auf dich ist Verlass', text: 'Fünf Bereitschafts-Einsätze in Folge, keiner verpasst.', bt: true, test: (p) => ((p.betrieb || {}).serie || 0) >= 5 },
    { id: 'wissen10', icon: '📚', titel: 'Wissensdurst', text: '10 Wissenskarten gesammelt.', test: (p) => p.wissen.length >= 10 },
    { id: 'wissen_alle', icon: '🎓', titel: 'Bibliothekar', text: 'Alle Wissenskarten gesammelt.', test: (p) => G.wissen && p.wissen.length >= G.wissen.KARTEN.length },
    { id: 'tagesaufgabe', icon: '📅', titel: 'Tagesaufgabe', text: 'Erste Tagesaufgabe gelöst.', test: (p, b, s) => s.modus === 'daily' && b.note.note !== '6' && b.note.note !== '5' },
    { id: 'tagesserie3', icon: '🔥', titel: 'Dreitagesserie', text: 'Drei Tage in Folge die Tagesaufgabe gelöst.', test: (p) => (p.daily.serie || 0) >= 3 }
  ];

  const leeresService = () => ({ einsaetze: {}, geloest: {}, ergebnisse: {}, serie: 0, letzterTag: null });

  function leeresProfil() {
    return { version: 1, punkte: 0, quartale: 0, spiele: 0, besteWelle: 0, bestesGeld: 0, serieEins: 0,
      noten: Object.fromEntries(NOTEN.map(n => [n, 0])), erfolge: {}, wissen: [],
      daily: { ergebnisse: {}, serie: 0, letzterTag: null }, service: leeresService(), bestenliste: [], anleitungGesehen: false };
  }

  function normalisiere(p) {
    const neu = leeresProfil();
    if (!p || typeof p !== 'object') return neu;
    for (const k of ['punkte', 'quartale', 'spiele', 'besteWelle', 'bestesGeld', 'serieEins']) if (Number.isFinite(p[k])) neu[k] = p[k];
    if (p.noten) for (const n of NOTEN) if (Number.isFinite(p.noten[n])) neu.noten[n] = p.noten[n];
    if (p.erfolge && typeof p.erfolge === 'object') neu.erfolge = { ...p.erfolge };
    if (Array.isArray(p.wissen)) neu.wissen = p.wissen.slice();
    if (p.daily && typeof p.daily === 'object') neu.daily = { ergebnisse: { ...(p.daily.ergebnisse || {}) }, serie: p.daily.serie || 0, letzterTag: p.daily.letzterTag || null };
    if (p.maschinenraum && typeof p.maschinenraum === 'object') neu.maschinenraum = { ...p.maschinenraum };
    if (p.inbetriebnahme && typeof p.inbetriebnahme === 'object') neu.inbetriebnahme = { ...p.inbetriebnahme };
    if (p.service && typeof p.service === 'object') neu.service = { einsaetze: { ...(p.service.einsaetze || {}) }, geloest: { ...(p.service.geloest || {}) }, ergebnisse: { ...(p.service.ergebnisse || {}) }, serie: p.service.serie || 0, letzterTag: p.service.letzterTag || null };
    if (p.betrieb && typeof p.betrieb === 'object') neu.betrieb = JSON.parse(JSON.stringify(p.betrieb));
    if (p.kampagne && typeof p.kampagne === 'object') neu.kampagne = { ...p.kampagne };
    if (Number.isFinite(p.seed)) neu.seed = p.seed;
    if (Array.isArray(p.bestenliste)) neu.bestenliste = p.bestenliste.filter(e => e && Number.isFinite(e.welle)).slice(0, 10);
    neu.anleitungGesehen = !!p.anleitungGesehen;
    return neu;
  }

  function rang(punkte) {
    let i = 0;
    for (let k = 0; k < RAENGE.length; k++) if (punkte >= RAENGE[k].ab) i = k;
    const aktuell = RAENGE[i], naechster = RAENGE[i + 1] || null;
    return { index: i, ...aktuell, naechster, anteil: naechster ? (punkte - aktuell.ab) / (naechster.ab - aktuell.ab) : 1 };
  }

  const tagVor = iso => { const d = new Date(`${iso}T12:00:00`); d.setDate(d.getDate() - 1); return d.toISOString ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` : iso; };

  function notenRang(n) { const i = NOTEN.indexOf(n); return i < 0 ? 99 : i; }

  /**
   * Verbucht ein Quartal oder eine Tagesaufgabe.
   * b = Bericht aus spiel.quartal()/tagesErgebnis(); s = Spielstand.
   * Gibt {punkte, neueErfolge, rangAlt, rangNeu} zurück.
   */
  function verbuche(p, b, s, wissen) {
    const rangAlt = rang(p.punkte);
    const daily = s.modus === 'daily';
    const basis = PUNKTE[b.note.note] || 0;
    const alt = daily ? p.daily.ergebnisse[s.datum] : null;
    const besser = daily && (!alt || notenRang(b.note.note) < notenRang(alt.note) || (alt.note === b.note.note && b.ratio < alt.ratio));
    // Tagesaufgabe: doppelte Punkte, aber nur für das erste bzw. ein besseres Ergebnis (Differenz).
    const punkte = daily ? (besser ? Math.max(0, basis * 2 - (alt ? (PUNKTE[alt.note] || 0) * 2 : 0)) : 0) : basis;
    p.punkte += punkte;
    if (!daily || !alt) p.noten[b.note.note] = (p.noten[b.note.note] || 0) + 1;
    p.wissen = Array.from(new Set([...(p.wissen || []), ...(wissen || [])]));
    if (!daily) {
      p.quartale++;
      p.serieEins = (b.note.note === '1' || b.note.note === '1+') ? p.serieEins + 1 : 0;
      p.besteWelle = Math.max(p.besteWelle, s.welle);
      p.bestesGeld = Math.max(p.bestesGeld, Math.round(s.geld));
    } else {
      if (besser) p.daily.ergebnisse[s.datum] = { note: b.note.note, ratio: +b.ratio.toFixed(4) };
      const gueltig = notenRang(b.note.note) <= notenRang('4');
      if (gueltig && p.daily.letzterTag !== s.datum) {
        p.daily.serie = p.daily.letzterTag === tagVor(s.datum) ? p.daily.serie + 1 : 1;
        p.daily.letzterTag = s.datum;
      }
    }
    const neu = [];
    for (const e of ERFOLGE) {
      if (p.erfolge[e.id] || e.mr || e.ibn || e.svc || e.bt) continue;
      let ok = false;
      try { ok = !!e.test(p, b, s); } catch { ok = false; }
      if (ok) { p.erfolge[e.id] = s.datum || new Date().toISOString().slice(0, 10); neu.push(e); }
    }
    return { punkte, neueErfolge: neu, rangAlt, rangNeu: rang(p.punkte), aufgestiegen: rang(p.punkte).index > rangAlt.index };
  }

  /**
   * Verbucht einen eigenständigen Maschinenraum-Auftrag. e = { seed, note, gueltig, fu, nPlus1Gefordert }.
   * Rangpunkte nur für Note 2 oder besser und je Auftrag nur einmal (bzw. die Verbesserung).
   */
  function verbucheMaschinenraum(p, e) {
    const rangAlt = rang(p.punkte);
    p.maschinenraum ||= {};
    const alt = p.maschinenraum[e.seed];
    const wert = n => notenRang(n) <= notenRang('2') ? PUNKTE[n] : 0;
    const punkte = Math.max(0, wert(e.note) - (alt ? wert(alt) : 0));
    if (!alt || notenRang(e.note) < notenRang(alt)) p.maschinenraum[e.seed] = e.note;
    p.punkte += punkte;
    const neu = [];
    for (const x of ERFOLGE) {
      if (!x.mr || p.erfolge[x.id]) continue;
      if (x.test(p, e)) { p.erfolge[x.id] = new Date().toISOString().slice(0, 10); neu.push(x); }
    }
    return { punkte, neueErfolge: neu, rangNeu: rang(p.punkte), aufgestiegen: rang(p.punkte).index > rangAlt.index };
  }

  /** Inbetriebnahme verbuchen: Rangpunkte ab Note 2, je Einsatz einmal (bzw. die Verbesserung), Erfolge */
  /** Kampagnen-Kapitel: bestes Ergebnis je Kapitel, Rangpunkte (ab Note 3) nur für Verbesserungen */
  function verbucheKampagne(p, e) {
    const rangAlt = rang(p.punkte);
    p.kampagne ||= {};
    const alt = p.kampagne[e.kapitel];
    const wert = n => notenRang(n) <= notenRang('3') ? PUNKTE[n] : 0;
    const punkte = Math.max(0, wert(e.note) - (alt ? wert(alt) : 0));
    const besser = !alt || notenRang(e.note) < notenRang(alt);
    if (besser) p.kampagne[e.kapitel] = e.note;
    p.punkte += punkte;
    const neu = [];
    for (const x of ERFOLGE) {
      if (!x.kamp || p.erfolge[x.id]) continue;
      if (x.test(p, e)) { p.erfolge[x.id] = new Date().toISOString().slice(0, 10); neu.push(x); }
    }
    return { punkte, besser, neueErfolge: neu, rangNeu: rang(p.punkte), aufgestiegen: rang(p.punkte).index > rangAlt.index };
  }

  function verbucheInbetriebnahme(p, e) {
    const rangAlt = rang(p.punkte);
    p.inbetriebnahme ||= {};
    const alt = p.inbetriebnahme[e.seed];
    const wert = n => notenRang(n) <= notenRang('2') ? PUNKTE[n] : 0;
    const punkte = Math.max(0, wert(e.note) - (alt ? wert(alt) : 0));
    if (!alt || notenRang(e.note) < notenRang(alt)) p.inbetriebnahme[e.seed] = e.note;
    p.punkte += punkte;
    const neu = [];
    for (const x of ERFOLGE) {
      if (!x.ibn || p.erfolge[x.id]) continue;
      if (x.test(p, e)) { p.erfolge[x.id] = new Date().toISOString().slice(0, 10); neu.push(x); }
    }
    return { punkte, neueErfolge: neu, rangNeu: rang(p.punkte), aufgestiegen: rang(p.punkte).index > rangAlt.index };
  }

  /**
   * Verbucht einen Störungseinsatz. e = { seed, note, punkte, geloest, stoerung, datum (nur Tages-Störung) }.
   * Rangpunkte ab Note 2, je Einsatz einmal; die Tages-Störung zählt doppelt und führt eine eigene Serie.
   */
  function verbucheService(p, e) {
    const rangAlt = rang(p.punkte);
    p.service ||= leeresService();
    const s = p.service, alt = s.einsaetze[e.seed];
    const wert = n => notenRang(n) <= notenRang('2') ? PUNKTE[n] * (e.datum ? 2 : 1) : 0;
    const punkte = Math.max(0, wert(e.note) - (alt ? wert(alt) : 0));
    if (!alt || notenRang(e.note) < notenRang(alt)) s.einsaetze[e.seed] = e.note;
    p.punkte += punkte;
    if (e.geloest) s.geloest[e.stoerung] = (s.geloest[e.stoerung] || 0) + 1;
    if (e.datum) {
      const a = s.ergebnisse[e.datum];
      if (!a || notenRang(e.note) < notenRang(a.note)) s.ergebnisse[e.datum] = { note: e.note, punkte: e.punkte };
      if (e.geloest && s.letzterTag !== e.datum) { s.serie = s.letzterTag === tagVor(e.datum) ? s.serie + 1 : 1; s.letzterTag = e.datum; }
    }
    const neu = [];
    for (const x of ERFOLGE) {
      if (!x.svc || p.erfolge[x.id]) continue;
      if (x.test(p, e)) { p.erfolge[x.id] = new Date().toISOString().slice(0, 10); neu.push(x); }
    }
    return { punkte, neueErfolge: neu, rangNeu: rang(p.punkte), aufgestiegen: rang(p.punkte).index > rangAlt.index };
  }

  /** Notenschnitt eines Spiels (1+ zählt als 0,7) */
  function notenSchnitt(noten) {
    const wert = { '1+': 0.7, '1': 1, '2': 2, '3': 3, '4': 4, '5': 5, '6': 6 };
    const l = (noten || []).map(n => wert[n.note]).filter(Number.isFinite);
    return l.length ? l.reduce((a, b) => a + b, 0) / l.length : null;
  }

  /** Trägt ein beendetes oder abgebrochenes Endlos-Spiel in die Offline-Bestenliste ein (Top 10). Gibt den Platz zurück (1–10) oder 0. */
  function eintragen(p, s, grund) {
    if (!s || s.modus === 'daily' || !(s.welle >= 1)) return 0;
    const e = { datum: new Date().toISOString().slice(0, 10), welle: s.welle, geld: Math.round(s.geld), schnitt: notenSchnitt(s.noten), co2: !!s.co2, grund: grund || 'ende', seed: s.seed };
    const liste = (p.bestenliste || []).filter(x => !(x.seed === e.seed && x.welle <= e.welle));
    liste.push(e);
    liste.sort((a, b) => b.welle - a.welle || b.geld - a.geld || (a.schnitt ?? 9) - (b.schnitt ?? 9));
    p.bestenliste = liste.slice(0, 10);
    const platz = p.bestenliste.indexOf(e) + 1;
    return platz;
  }

  /** Spielende: Spielzähler, Rekord und Bestenliste. */
  function spielEnde(p, s) { p.spiele++; p.besteWelle = Math.max(p.besteWelle, s.welle); p.bestesGeld = Math.max(p.bestesGeld, Math.round(s.geld)); return eintragen(p, s, 'ende'); }

  /** Wissenskarten nachträglich als Erfolge prüfen (z. B. nach einer neuen Karte). */
  function pruefeWissen(p) {
    const neu = [];
    for (const e of ERFOLGE) {
      if (p.erfolge[e.id] || !/^wissen/.test(e.id)) continue;
      if (e.test(p)) { p.erfolge[e.id] = new Date().toISOString().slice(0, 10); neu.push(e); }
    }
    return neu;
  }

  /** Bereitschafts-Erfolge prüfen */
  function pruefeBetrieb(p) {
    const neu = [];
    for (const e of ERFOLGE) {
      if (!e.bt || p.erfolge[e.id]) continue;
      if (e.test(p)) { p.erfolge[e.id] = new Date().toISOString().slice(0, 10); neu.push(e); }
    }
    return neu;
  }

  function tagesSeed(iso) { let h = 2166136261; for (const c of iso) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) % 1000000000; }

  function heute(d = new Date()) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }

  G.profil = { RAENGE, NOTEN, PUNKTE, ERFOLGE, leeresProfil, normalisiere, rang, verbuche, verbucheMaschinenraum, verbucheInbetriebnahme, verbucheKampagne, verbucheService, pruefeBetrieb, spielEnde, eintragen, notenSchnitt, pruefeWissen, tagesSeed, heute, tagVor, notenRang };
})(typeof globalThis !== 'undefined' ? globalThis : this);
