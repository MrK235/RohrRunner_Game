// Spiellogik des Endlos-Modus: Bauphase (verlegen, dimensionieren, zurückbauen),
// Quartalsbetrieb mit Abrechnung, Reklamationen und Planungsnote.
(function (root) {
  const G = root.RRGame = root.RRGame || {};

  const OEKONOMIE = {
    auftragsFaktor: 1.2,      // Auftragssumme = Referenzkosten × Faktor
    auftragsPauschale: 150,
    wartungJeKuehlstelle: 30,
    fixkosten: 140,           // Löhne, Fahrzeug, Werkstatt je Quartal
    fixkostenJeKuehlstelle: 16,
    stromPreis: 0.30,         // €/kWh
    stundenQuartal: 2190,
    auslastung: 0.7,
    cop: { NK: 2.8, TK: 1.6 },
    energieJeK: 0.03,         // +3 % Verdichterenergie je K Saugverlust
    warenverlust: 300,
    verdichterschaden: 600,
    geraeusch: 80,
    totleitung: 60,
    stoerungsfrei: 50,
    maxReklamationen: 3
  };

  const NOTEN = [
    { bis: 0.995, note: '1+', text: 'Besser als das Planungsbüro!' },
    { bis: 1.03, note: '1', text: 'Sehr gut – auf Augenhöhe mit dem Planungsbüro.' },
    { bis: 1.1, note: '2', text: 'Gut – da geht noch was.' },
    { bis: 1.2, note: '3', text: 'Befriedigend – zu viel Kupfer verbaut.' },
    { bis: 1.35, note: '4', text: 'Ausreichend – der Chef rechnet nach.' },
    { bis: Infinity, note: '5', text: 'Mangelhaft – viel zu teuer gebaut.' }
  ];

  function klon(o) { return JSON.parse(JSON.stringify(o)); }

  function erstelle(physik, gespeichert) {
    const N = G.netz;
    let state = gespeichert || G.welt.neuesSpiel(Math.floor(Math.random() * 1e9));
    let undo = [];
    let cache = null;
    const neueWissen = [];

    const analyse = () => (cache ||= N.analysiere(state, physik));
    const geaendert = () => { cache = null; };
    const positionen = () => N.kostenPositionen(state, physik);
    const materialwert = () => N.summe(positionen());
    const wissen = id => { if (G.wissen.freischalten(state, id)) neueWissen.push(id); };

    function snapshot() {
      const paar = o => [o.steigGi ?? null, o.steigGi2 ?? null];
      return { rohre: klon(state.rohre), geld: state.geld,
        steig: { verbunde: Object.fromEntries(Object.entries(state.verbunde).map(([k, v]) => [k, v ? paar(v) : null])),
          ks: Object.fromEntries(state.kuehlstellen.map(k => [k.id, paar(k)])) } };
    }
    function restore(snap) {
      const s = klon(snap);
      const setze = (o, w) => { const [a, b] = Array.isArray(w) ? w : [w, null]; o.steigGi = a; o.steigGi2 = b; };
      state.rohre = s.rohre; state.geld = s.geld;
      for (const [k, g] of Object.entries(s.steig.verbunde)) if (state.verbunde[k] && g !== null) setze(state.verbunde[k], g);
      for (const ks of state.kuehlstellen) if (ks.id in s.steig.ks) setze(ks, s.steig.ks[ks.id]);
      geaendert();
    }
    /** Merkt sich den Zustand zu Beginn eines Bauabschnitts (für „Neu starten“). */
    function merkeStart() { state.startSnap = snapshot(); undo = []; }

    /** Führt eine Änderung aus, bucht die Kosten und legt einen Undo-Punkt an. */
    function transaktion(fn) {
      const snap = snapshot(), vorher = positionen();
      const fehler = fn();
      if (fehler) { restore(snap); return { ok: false, grund: fehler }; }
      geaendert();
      const k = N.aenderungsKosten(vorher, positionen());
      if (k.netto > 0 && k.netto > state.geld + 1e-9) { restore(snap); return { ok: false, grund: `Nicht genug Geld: ${eur(k.netto)} nötig.` }; }
      if (Math.abs(k.netto) < 1e-9 && k.neu === 0 && k.alt === 0) { restore(snap); return { ok: false, grund: null }; }
      state.geld -= k.netto;
      undo.push(snap);
      if (undo.length > 60) undo.shift();
      for (const key of positionen().keys()) if (key.includes('|bs|')) wissen('brandschutz');
      return { ok: true, kosten: k };
    }

    function verlege(kreis, zellen, gi) {
      return transaktion(() => {
        if (!state.verbunde[kreis]) return 'Dieser Kältekreis existiert noch nicht.';
        for (let i = 1; i < zellen.length; i++) {
          const f = N.pruefeNeueKante(state, kreis, zellen[i - 1], zellen[i]);
          if (f) return f;
          state.rohre[kreis][N.kante(zellen[i - 1], zellen[i])] = gi;
        }
        return zellen.length < 2 ? 'Zu kurz.' : null;
      });
    }

    function streckeVon(kreis, kanteKey) { return N.strecken(state, kreis).find(s => s.kanten.includes(kanteKey)); }

    function entferneStrecke(kreis, kanteKey) {
      return transaktion(() => {
        const s = streckeVon(kreis, kanteKey);
        if (!s) return 'Kein Rohr gefunden.';
        for (const k of s.kanten) delete state.rohre[kreis][k];
        return null;
      });
    }

    function dimensioniereStrecke(kreis, kanteKey, gi) {
      return transaktion(() => {
        const s = streckeVon(kreis, kanteKey);
        if (!s) return 'Kein Rohr gefunden.';
        if (s.kanten.every(k => state.rohre[kreis][k] === gi)) return 'Die Strecke hat schon diese Dimension.';
        for (const k of s.kanten) state.rohre[kreis][k] = gi;
        return null;
      });
    }

    /** Steigleitung setzen: gi = (kleines) Rohr, gi2 = großes Rohr einer Doppelsteigleitung oder null. */
    function setzeSteig(obj, gi, gi2 = null) {
      return transaktion(() => {
        if (gi2 != null && gi2 <= gi) return 'Bei der Doppelsteigleitung muss das zweite Rohr größer sein.';
        obj.steigGi = gi;
        obj.steigGi2 = gi2;
        wissen('steigleitung');
        if (gi2 != null) wissen('doppelsteig');
        return null;
      });
    }

    /** Setzt den laufenden Bauabschnitt auf seinen Anfang zurück (Netz und Kontostand). */
    function neuStarten() {
      if (!state.startSnap || state.phase !== 'bau') return false;
      restore(state.startSnap);
      undo = [];
      return true;
    }

    function rueckgaengig() {
      const s = undo.pop();
      if (!s) return false;
      restore(s);
      return true;
    }

    function starteBauabschnitt() {
      const rng = G.referenz.mulberry((state.seed ^ (state.welle + 1) * 2654435761) >>> 0);
      const meld = G.welt.naechsterBauabschnitt(state, rng);
      for (const v of Object.entries(state.verbunde)) if (v[1]) v[1].kreis = v[0];
      geaendert();
      for (const m of meld) if (m.wissen) wissen(m.wissen);
      if (state.welle === 2) wissen('r448a');
      if (state.welle === 3) wissen('kupfer');
      if (state.welle === 4) wissen('isolierung');
      const ref = G.referenz.referenz(state, physik);
      const auftrag = Math.max(250, Math.round(((ref.kosten - state.refKosten) * OEKONOMIE.auftragsFaktor + OEKONOMIE.auftragsPauschale) / 10) * 10);
      state.refKosten = ref.kosten;
      state.referenz = { rohre: ref.rohre, steig: ref.steig, kosten: ref.kosten };
      state.geld += auftrag;
      state.phase = 'bau';
      merkeStart();
      return { meld, auftrag, welle: state.welle };
    }

    function energieKosten(kreis, a) {
      const O = OEKONOMIE;
      return a.verbundenKW * O.auslastung * O.stundenQuartal / O.cop[kreis] * O.stromPreis;
    }

    /** Wertet ein Quartal Betrieb aus und bucht alles. */
    function quartal() {
      const O = OEKONOMIE, a = analyse(), posten = [], GR = physik.GRENZEN;
      let reklamation = 0, verbunden = 0;
      const kreise = Object.values(a.kreise);
      for (const e of kreise) verbunden += Object.values(e.kuehlstellen).filter(k => k.verbunden).length;
      posten.push({ text: `Wartungsvertrag (${verbunden} Kühlstellen)`, betrag: verbunden * O.wartungJeKuehlstelle });
      for (const e of kreise) {
        const warm = e.probleme.filter(p => p.art === 'warm' || p.art === 'offen');
        const E = energieKosten(e.kreis, e);
        if (!warm.length && e.verbundenKW > 0) {
          const ersparnis = Math.max(0, GR.saugVerlustK - e.schlechtesterK) * O.energieJeK * E;
          posten.push({ text: `Effizienzprämie ${e.kreis} (Δt ${fmtK(e.schlechtesterK)} statt ${fmtK(GR.saugVerlustK)})`, betrag: Math.round(ersparnis) });
        }
        if (warm.length) {
          posten.push({ text: `Warenverlust ${e.kreis}: ${warm.map(p => p.ks.name).join(', ')}`, betrag: -O.warenverlust * warm.length });
          reklamation++;
        }
        const oel = e.probleme.filter(p => p.art === 'oel');
        if (oel.length) { posten.push({ text: `Verdichterschaden ${e.kreis}: Ölmangel (Ölniveauwächter hat ausgelöst)`, betrag: -O.verdichterschaden }); reklamation++; wissen('oel'); wissen('nacht'); }
        const ger = e.probleme.filter(p => p.art === 'geraeusch');
        if (ger.length) { posten.push({ text: `Beschwerden: Strömungsgeräusch ${e.kreis}`, betrag: -O.geraeusch * Math.min(3, ger.length) }); wissen('geraeusch'); }
        const tot = e.probleme.filter(p => p.art === 'totleitung' || p.art === 'lose');
        if (tot.length) { posten.push({ text: `Totleitungen ${e.kreis}: Öl sammelt sich`, betrag: -O.totleitung * Math.min(3, tot.length) }); wissen('totleitung'); }
      }
      wissen('druckverlust'); wissen('energie');
      const anzahlKs = state.kuehlstellen.length;
      posten.push({ text: `Fixkosten (Löhne, Fahrzeug, Werkstatt)`, betrag: -(O.fixkosten + O.fixkostenJeKuehlstelle * anzahlKs) });
      const stoerungsfrei = a.probleme.length === 0;
      if (stoerungsfrei) posten.push({ text: 'Störungsfreies Quartal', betrag: O.stoerungsfrei });
      const summe = posten.reduce((s, p) => s + p.betrag, 0);
      state.geld += summe;
      state.gewinnGesamt += summe;
      const vorher = state.reklamationen;
      state.reklamationen = Math.max(0, state.reklamationen + Math.min(reklamation, 2) - (stoerungsfrei && state.reklamationen > 0 ? 1 : 0));
      const mat = materialwert(), ratio = state.refKosten > 0 ? mat / state.refKosten : 1;
      let note = NOTEN.find(n => ratio <= n.bis);
      if (reklamation) note = { note: '6', text: 'Ungenügend – die Anlage hat versagt.' };
      else if (a.probleme.some(p => p.art !== 'geraeusch')) note = { note: '5', text: 'Mangelhaft – Totleitungen im Netz.' };
      if (!reklamation) wissen('planungsbuero');
      state.noten.push({ welle: state.welle, note: note.note, ratio });
      const ende = state.reklamationen >= O.maxReklamationen ? 'Der Betreiber kündigt den Wartungsvertrag: drei Reklamationen.'
        : state.geld < 0 ? 'Insolvenz: Der Kontostand ist im Minus.' : null;
      state.phase = ende ? 'ende' : 'bericht';
      return { posten, summe, note, ratio, materialwert: mat, referenz: state.refKosten, reklamationNeu: state.reklamationen - vorher, stoerungsfrei, ende, probleme: a.probleme,
        reklamation: reklamation > 0, stat: statistik(a) };
    }

    function statistik(a) {
      const GR = physik.GRENZEN;
      return {
        anzahlKs: state.kuehlstellen.length,
        schlechtesterK: Math.max(0, ...Object.values(a.kreise).map(e => e.schlechtesterK)),
        knappeSteig: Object.values(a.kreise).flatMap(e => e.steig).filter(st => st.oelOk && st.vNacht < GR.vMinSteigMS * 1.12).length,
        lastFaktor: state.lastFaktor || 1,
        hatTK: !!state.verbunde.TK && Object.values(a.kreise.TK?.kuehlstellen || {}).some(k => k.verbunden)
      };
    }

    // ---------- Tagesaufgabe ----------
    /** Erzeugt den Markt der Tagesaufgabe (gleich für alle Spieler) ohne Rohre. */
    function starteDaily(datum) {
      const seed = G.profil.tagesSeed(datum);
      state = G.welt.neuesSpiel(seed);
      state.modus = 'daily'; state.datum = datum;
      const n = 5 + seed % 3;
      for (let w = 1; w <= n; w++) G.welt.naechsterBauabschnitt(state, G.referenz.mulberry((seed ^ (w + 1) * 2654435761) >>> 0));
      for (const [k, v] of Object.entries(state.verbunde)) if (v) v.kreis = k;
      for (const ks of state.kuehlstellen) ks.neu = false;
      state.lastFaktor = 1;
      geaendert();
      const ref = G.referenz.referenz(state, physik);
      state.refKosten = ref.kosten;
      state.referenz = { rohre: ref.rohre, steig: ref.steig, kosten: ref.kosten };
      state.geld = Math.round(ref.kosten * 1.5 / 10) * 10;
      state.phase = 'bau';
      merkeStart();
      return { anzahl: state.kuehlstellen.length, budget: state.geld, referenz: ref.kosten, tk: !!state.verbunde.TK };
    }

    /** Wertet die Tagesaufgabe aus: Note aus Materialkosten und Störungen. */
    function tagesErgebnis() {
      const a = analyse(), mat = materialwert(), ratio = state.refKosten > 0 ? mat / state.refKosten : 1;
      const reklamation = a.probleme.some(p => ['warm', 'offen', 'oel'].includes(p.art));
      let note = NOTEN.find(n => ratio <= n.bis);
      if (reklamation) note = { note: '6', text: 'Ungenügend – die Anlage hat versagt.' };
      else if (a.probleme.some(p => p.art !== 'geraeusch')) note = { note: '5', text: 'Mangelhaft – Totleitungen im Netz.' };
      const stoerungsfrei = a.probleme.length === 0;
      const ks = state.kuehlstellen.map(k => {
        const r = a.kreise[k.kreis]?.kuehlstellen[k.id];
        return !r || !r.verbunden ? 'offen' : r.dK > physik.GRENZEN.saugVerlustK ? 'warm' : 'ok';
      });
      return { note, ratio, materialwert: mat, referenz: state.refKosten, stoerungsfrei, reklamation, probleme: a.probleme, ks,
        oel: a.probleme.some(p => p.art === 'oel'), stat: statistik(a), posten: [], summe: 0 };
    }

    return {
      get state() { return state; },
      physik, analyse, geaendert, materialwert, verlege, entferneStrecke, dimensioniereStrecke, setzeSteig, rueckgaengig,
      starteBauabschnitt, quartal, streckeVon, starteDaily, tagesErgebnis, neuStarten,
      kannNeuStarten: () => !!state.startSnap && state.phase === 'bau',
      kannRueckgaengig: () => undo.length > 0,
      neueWissen: () => neueWissen.splice(0),
      kostenVorschau(kreis, zellen, gi) {
        const snap = snapshot(), vorher = positionen();
        for (let i = 1; i < zellen.length; i++) state.rohre[kreis][N.kante(zellen[i - 1], zellen[i])] = gi;
        const k = N.aenderungsKosten(vorher, positionen());
        restore(snap);
        return k.netto;
      }
    };
  }

  function eur(v) { return `${Math.round(v).toLocaleString('de-DE')} €`; }
  function fmtK(v) { return `${v.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} K`; }

  G.spiel = { erstelle, OEKONOMIE, NOTEN, eur, fmtK };
})(typeof globalThis !== 'undefined' ? globalThis : this);
