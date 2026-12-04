// Kampagne „Vom Azubi zum Obermeister“: handgemachte Kapitel, je Kapitel eine neue Mechanik.
// Akt I (Rohrnetz) als feste Märkte, Akt II und III über feste Aufträge der vorhandenen Modi.
(function (root) {
  const G = root.RRGame = root.RRGame || {};

  /** Bestanden ab Note 3; Sterne: 1+/1 → 3, 2 → 2, 3 → 1 */
  const STERNE = { '1+': 3, '1': 3, '2': 2, '3': 1 };
  const sterne = note => STERNE[note] || 0;

  // Hilfen für den Aufbau der Rohrnetz-Kapitel
  const ks = (state, typ, x, y, kW, opts = {}) => G.welt.TYPEN[typ] && neue(state, typ, { x, y, kW, ...opts });
  function neue(state, typ, opts) {
    const k = G.welt.neueKuehlstelleFix(state, typ, opts);
    if (!k) throw new Error(`Kampagne: Platz ${opts.x}/${opts.y} für ${typ} belegt`);
    return k;
  }
  const zelle = (state, x, y, t) => { state.welt.zellen[y * state.welt.w + x] = t; };
  const nk = (state, co2) => { state.verbunde.NK = { x: 1, y: 1, steigGi: null, medium: co2 ? 'R744' : 'R513A' }; };
  const tk = (state, co2) => { state.verbunde.TK = { x: 1, y: 2, steigGi: null, medium: co2 ? 'R744' : 'R448A' }; };

  const KAPITEL = [
    { id: 'k1', nr: 1, akt: 'I', icon: '🧊', titel: 'Kühlraum', mechanik: 'Länge und T-Stücke', rang: 'Azubi, 1. Lehrjahr',
      intro: 'Dein erster Auftrag: ein kleiner Laden mit drei Kühlmöbeln. Der Verbund steht oben links in der Technikzentrale. Zieh einen Hauptstrang und verzweige mit T-Stücken. Jeder Meter Kupfer kostet, also kurze Wege – und lieber ein gemeinsamer Stamm als drei einzelne Leitungen.',
      ziel: 'Alle drei Kühlstellen anschließen, Note 3 oder besser.', wissen: ['saugleitung', 't-stueck'],
      art: 'netz', aufbau(s) { G.welt.baueStufe(s.welt, 0); nk(s); ks(s, 'regal', 12, 1, 4.5); ks(s, 'og', 13, 8, 3.5); ks(s, 'theke', 7, 5, 3); } },
    { id: 'k2', nr: 2, akt: 'I', icon: '🛒', titel: 'Supermarkt', mechanik: 'Dimensionen und Druckverlust', rang: 'Azubi, 2. Lehrjahr',
      intro: 'Ein ganzer Verkaufsraum. Jetzt zählt die Rohrgröße: Zu dünn, und der Druckverlust frisst die Kälteleistung, die hinteren Möbel werden warm. Zu dick ist teuer. Der Stamm trägt die Summe aller Äste, die Äste werden nach außen kleiner.',
      ziel: 'Kein Möbel zu warm, Note 3 oder besser.', wissen: ['druckverlust', 'energie'],
      art: 'netz', aufbau(s) {
        G.welt.baueStufe(s.welt, 0); G.welt.baueStufe(s.welt, 1); nk(s);
        ks(s, 'regal', 12, 1, 5); ks(s, 'regal', 13, 6, 4.5); ks(s, 'og', 13, 11, 3.5); ks(s, 'theke', 7, 5, 3); ks(s, 'theke', 3, 8, 2.5); ks(s, 'getraenke', 0, 13, 2.5); ks(s, 'regal', 8, 15, 4.5);
      } },
    { id: 'k3', nr: 3, akt: 'I', icon: '🧱', titel: 'Hinterhof', mechanik: 'Hindernisse und Brandschutz', rang: 'Azubi, 3. Lehrjahr',
      intro: 'Altbau mit Lager im Hinterhof. Wände gibt es nur mit Türen zu durchqueren, Brandschutzwände (rot) gar nicht – auch nicht für ein Rohr. Säulen stehen im Weg. Plane die Trasse um die Hindernisse herum, bevor du verlegst.',
      ziel: 'Kühlzellen im Lager erreichen, Note 3 oder besser.', wissen: ['wanddurchbruch', 'brandschutz'],
      art: 'netz', aufbau(s) {
        const Z = G.ZELLE;
        G.welt.baueStufe(s.welt, 0); G.welt.baueStufe(s.welt, 1); G.welt.baueStufe(s.welt, 2); nk(s);
        // Hinterhof-Mauer mit nur einer Lücke und zusätzliche Stützen
        for (let x = 2; x < 14; x++) if (x !== 6) zelle(s, x, 12, Z.BRANDSCHUTZ);
        for (const [x, y] of [[8, 9], [3, 14], [12, 14]]) zelle(s, x, y, Z.SAEULE);
        ks(s, 'regal', 12, 2, 4); ks(s, 'theke', 7, 9, 3); ks(s, 'zelle', 12, 19, 5); ks(s, 'zelle', 2, 20, 4.5); ks(s, 'og', 13, 15, 3);
      } },
    { id: 'k4', nr: 4, akt: 'I', icon: '🏗️', titel: 'Hochregallager', mechanik: 'Steigleitung und Öl', rang: 'Geselle',
      intro: 'Zwei Kühlzellen stehen im Keller (UG). Das Sauggas muss nach oben, und es muss das Öl mitreißen – sonst sammelt es sich im Steigrohr und fehlt dem Verdichter. Wähle die Steigleitung kleiner als die waagerechte Leitung, damit das Gas schnell genug ist.',
      ziel: 'Öl kommt zurück, Note 3 oder besser.', wissen: ['steigleitung', 'oel'],
      art: 'netz', aufbau(s) {
        G.welt.baueStufe(s.welt, 0); G.welt.baueStufe(s.welt, 1); nk(s);
        ks(s, 'regal', 12, 1, 4); ks(s, 'zelle', 12, 6, 5.5, { ug: true }); ks(s, 'zelle', 8, 13, 5, { ug: true }); ks(s, 'og', 0, 11, 3);
      } },
    { id: 'k5', nr: 5, akt: 'I', icon: '🥩', titel: 'Schlachthof', mechanik: 'Teillast und Gleichzeitigkeit', rang: 'Geselle',
      intro: 'Tagsüber volle Last, nachts werden die Theken leergeräumt: Nur noch ein Bruchteil des Gases strömt. Eine Steigleitung, die tagsüber passt, ist nachts oft zu groß – das Öl bleibt liegen. Eine kleinere Steigleitung trägt das Öl, kostet aber tagsüber Druckverlust. Reicht beides nicht, hilft die Doppelsteigleitung: Bei Teillast trägt das kleine Rohr, bei Volllast beide.',
      ziel: 'Öl auch nachts zurück, Note 3 oder besser.', wissen: ['doppelsteig', 'nacht'],
      art: 'netz', aufbau(s) {
        G.welt.baueStufe(s.welt, 0); G.welt.baueStufe(s.welt, 1); G.welt.baueStufe(s.welt, 2); nk(s);
        ks(s, 'regal', 12, 1, 5); ks(s, 'regal', 13, 7, 6, { ug: true }); ks(s, 'theke', 6, 8, 3); ks(s, 'zelle', 12, 19, 6.5, { ug: true }); ks(s, 'zelle', 2, 20, 6);
      } },
    { id: 'k6', nr: 6, akt: 'I', icon: '♻️', titel: 'F-Gase', mechanik: 'R513A, R448A und die 40-kW-Grenze', rang: 'Kälteanlagenbauer',
      intro: 'Pluskühlung mit R513A, Tiefkühlung mit R448A: zwei getrennte Kreise. TK-Sauggas bei −35 °C ist viel dünner, also größere Rohre je kW. Beide Netze dürfen sich kreuzen, aber nie verbinden. Die F-Gase-Verordnung erlaubt fluorierte Kältemittel in neuen Verbundanlagen nur bis 40 kW – dieser Markt bleibt knapp darunter.',
      ziel: 'Beide Kreise sauber, Note 3 oder besser.', wissen: ['tiefkuehlung', 'fgase', 'r513a', 'r448a'],
      art: 'netz', aufbau(s) {
        G.welt.baueStufe(s.welt, 0); G.welt.baueStufe(s.welt, 1); nk(s); tk(s);
        ks(s, 'regal', 12, 1, 5); ks(s, 'og', 13, 8, 3.5); ks(s, 'theke', 7, 5, 3); ks(s, 'truhe', 8, 12, 2.5); ks(s, 'truhe', 4, 13, 2.5); ks(s, 'tkschrank', 13, 14, 3.5);
      } },
    { id: 'k7', nr: 7, akt: 'I', icon: '🫧', titel: 'CO₂-Booster', mechanik: 'K65-Hochdruckkupfer, MT und LT', rang: 'Kälteanlagenbauer',
      intro: 'Der Markt ist zu groß für F-Gase: Ein CO₂-Booster (R744) übernimmt MT (−10 °C) und LT (−35 °C). CO₂ hat ein sehr dichtes Sauggas – die Rohre werden viel kleiner als gewohnt, aber sie müssen als K65 den hohen Drücken standhalten.',
      ziel: 'MT- und LT-Netz, Note 3 oder besser.', wissen: ['co2', 'booster'],
      art: 'netz', co2: true, aufbau(s) {
        G.welt.baueStufe(s.welt, 0); G.welt.baueStufe(s.welt, 1); G.welt.baueStufe(s.welt, 2); nk(s, true); tk(s, true);
        ks(s, 'regal', 12, 1, 5.5); ks(s, 'regal', 13, 6, 5); ks(s, 'theke', 7, 5, 3); ks(s, 'og', 0, 11, 3.5); ks(s, 'getraenke', 13, 13, 2.5);
        ks(s, 'truhe', 8, 13, 3); ks(s, 'tkzelle', 12, 19, 6); ks(s, 'zelle', 2, 20, 5);
      } },
    { id: 'k8', nr: 8, akt: 'II', icon: '⚙️', titel: 'Maschinenraum', mechanik: 'Verdichterstufung und Lebenszykluskosten', rang: 'Meister',
      intro: 'Vom Rohr in den Maschinenraum: Lege den Verdichterverbund aus. Die Jahresdauerlinie zeigt, wie selten Volllast ist. Mehrere Stufen und ein Frequenzumrichter halten den Saugdruck ruhig, ohne dass die Verdichter takten. Bewertet werden die Kosten über zehn Jahre.',
      ziel: 'Gültige Auslegung, Note 3 oder besser.', art: 'mr', seed: null },
    { id: 'k9', nr: 9, akt: 'III', icon: '🔑', titel: 'Inbetriebnahme', mechanik: 'Tripelpunkt und Einregeln', rang: 'Meister',
      intro: 'Ein CO₂-Booster wartet auf dich: Druckprobe, Evakuieren, Befüllen, Einregeln. Beim Befüllen zuerst gasförmig über 5,2 bar – darunter wird flüssiges CO₂ zu Trockeneis. Danach Saugdruck, Überhitzung, Hochdruck, Lüfter und Mitteldruck einregeln.',
      ziel: 'Abnahme mit Note 3 oder besser.', art: 'ibn', seed: null },
    { id: 'k10', nr: 10, akt: 'III', icon: '🛠️', titel: 'Meisterprüfung', mechanik: 'Störungssuche am Expansionsventil', rang: 'Obermeister',
      intro: 'Letzte Prüfung: Notruf aus einem Markt, die Überhitzung schwingt. Messen statt tauschen – jeder Fehlversuch kostet. Finde die Ursache mit möglichst wenigen, gezielten Messungen.',
      ziel: 'Störung behoben, Note 3 oder besser.', art: 'svc', seed: 4242, opts: { art: 'verbund', stoerung: 'eev_pendelt' } }
  ];

  // Feste Aufträge für Akt II und III: erster passender Seed (reproduzierbar)
  function ersterSeed(start, pruef) { for (let s = start; s < start + 500; s++) if (pruef(G.maschinenraum.zufallsAuftrag(s))) return s; return start; }
  function seedFuer(k) {
    if (k.seed != null) return k.seed;
    if (k.art === 'mr') k.seed = ersterSeed(2, a => a.art !== 'booster' && a.kreis === 'NK' && !a.nPlus1);
    if (k.art === 'ibn') k.seed = ersterSeed(1, a => a.art === 'booster');
    return k.seed;
  }

  const nachId = Object.fromEntries(KAPITEL.map(k => [k.id, k]));

  /** Ein Kapitel ist frei, wenn das vorige bestanden ist */
  function frei(profil, i) { return i === 0 || sterne((profil.kampagne || {})[KAPITEL[i - 1].id]) > 0; }
  function stand(profil) {
    const k = profil.kampagne || {};
    const bestanden = KAPITEL.filter(x => sterne(k[x.id]) > 0).length, summe = KAPITEL.reduce((s, x) => s + sterne(k[x.id]), 0);
    return { bestanden, sterne: summe, maxSterne: KAPITEL.length * 3, fertig: bestanden === KAPITEL.length };
  }

  /** Rohrnetz-Kapitel aufbauen (ohne Rohre) */
  function baueMarkt(k) {
    const s = G.welt.neuesSpiel(1000 + k.nr);
    s.modus = 'kampagne'; s.kapitel = k.id;
    if (k.co2) s.co2 = true;
    k.aufbau(s);
    for (const [kr, v] of Object.entries(s.verbunde)) if (v) v.kreis = kr;
    for (const x of s.kuehlstellen) x.neu = false;
    s.welle = 1; s.lastFaktor = 1;
    return s;
  }

  G.kampagne = { KAPITEL, nachId, sterne, frei, stand, baueMarkt, seedFuer };
})(typeof globalThis !== 'undefined' ? globalThis : this);
