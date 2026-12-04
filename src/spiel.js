// Spiellogik des Endlos-Modus: Bauphase (verlegen, dimensionieren, zurückbauen),
// Quartalsbetrieb mit Abrechnung, Reklamationen und Planungsnote.
(function (root) {
  const G = root.RRGame = root.RRGame || {};

  const OEKONOMIE = {
    auftragsFaktor: 1.2,      // Auftragssumme = Referenzkosten × Faktor
    auftragsPauschale: 150,
    fremdfirma: 600,          // Störung im Markt nicht selbst behoben
    wartungJeKuehlstelle: 30,
    fixkosten: 140,           // Löhne, Fahrzeug, Werkstatt je Quartal
    fixkostenJeKuehlstelle: 16,
    stromPreis: 0.30,         // €/kWh
    stundenQuartal: 2190,
    auslastung: 0.7,
    warenverlust: 300,
    verdichterschaden: 600,
    geraeusch: 80,
    totleitung: 60,
    stoerungsfrei: 50,
    maxReklamationen: 3,
    leckrateQuartal: 0.025,   // typische Leckage in Supermärkten ca. 10 %/Jahr
    preisSteigerungJahr: 0.08, // HFKW-Phase-down: Kältemittel wird jedes Jahr teurer
    recyclingFaktor: 2.2,     // ab 2032: R448A für Wartung nur noch als Recyclingware
    dichtheitsPruefung: 150,  // € je Kontrolle
    retrofitSchrott: 0.3      // Altkupfer beim Systemwechsel
  };

  /** Spielkalender: Bauabschnitt 1 = 1. Quartal 2027 */
  function kalender(welle) { const i = Math.max(0, welle - 1); return { jahr: 2027 + Math.floor(i / 4), q: (i % 4) + 1 }; }

  /** Kältemittelpreis je kg im jeweiligen Jahr */
  function kaeltemittelPreis(med, jahr) {
    const m = G.KAELTEMITTEL[med];
    if (!m.fgas) return m.preisKg;
    let p = m.preisKg * Math.pow(1 + OEKONOMIE.preisSteigerungJahr, Math.max(0, jahr - 2027));
    if (m.gwp >= 750 && jahr >= 2032) p *= OEKONOMIE.recyclingFaktor;
    return p;
  }

  /** Dichtheitskontrollen je Jahr nach CO₂-Äquivalent (Spielannahme, angelehnt an die F-Gase-Verordnung) */
  function pruefungenProJahr(tCO2e, fgas) {
    if (!fgas) return 0;
    return tCO2e >= 500 ? 4 : tCO2e >= 50 ? 2 : tCO2e >= 5 ? 1 : 0;
  }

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
    const kp = () => G.kpModell || (G.kpModell = G.kreisprozess.erstelle(root.RohrKreisprozessDaten));
    const mr = () => G.mrModell || (G.mrModell = G.maschinenraum.erstelle(kp()));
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
      state.altTrasse = null;
      const umstieg = pruefeFGase(meld);
      kalenderMeldungen(meld);
      if (state.modus !== 'daily' && !state.co2 && state.welle === MR_AB_WELLE) meld.push({ titel: '⚙️ Neu: der Maschinenraum', wissen: 'verdichter',
        text: 'Ab jetzt kannst du den Verbund selbst auslegen: Verdichter, Frequenzumrichter, Verflüssiger. Tippe oben auf die kW-Anzeige und dann auf „Maschinenraum“. Ohne eigene Auslegung baut das Planungsbüro.' });
      for (const k of mrSchluessel()) {
        const m = state.maschinen?.[k];
        if (!m?.eigen) continue;
        const b = modellVon(k).bewerte(mrAuftrag(k), m.design);
        if (b.mangelH > 0) meld.push({ titel: `⚠️ Dein ${k === 'BOOSTER' ? 'CO₂-Booster' : k + '-Verbund'} ist zu klein für die neue Last`, text: `Bei voller Sommerlast fehlen Verdichter. Öffne den Maschinenraum und erweitere ihn, sonst wird die Ware warm.` });
      }
      // Akt III – Service: ab Bauabschnitt 4 gelegentlich ein Notruf aus dem Markt
      state.stoerung = null;
      if (mrFrei() && state.welle >= STOERUNG_AB_WELLE && rng() < STOERUNG_CHANCE) {
        state.stoerung = { seed: (state.seed ^ Math.imul(state.welle, 40503)) >>> 0, offen: true };
        meld.push({ titel: '🛠️ Notruf: Störung im Markt', text: `Der Betreiber meldet eine Störung an der Kälteanlage. Tippe oben auf die kW-Anzeige und dann auf „Störung beheben“. Gezielt messen, richtig reparieren: Prämie bis ${STOERUNG_PRAEMIE_MAX} €. Bleibt die Störung liegen, schickt der Betreiber zum Quartalsende eine Fremdfirma (−${OEKONOMIE.fremdfirma} €).` });
      }
      for (const m of meld) if (m.wissen) wissen(m.wissen);
      if (state.welle === 2) wissen(state.co2 ? 'co2' : 'r513a');
      if (state.welle === 3) wissen('kupfer');
      if (state.welle === 4) wissen('isolierung');
      if (state.verbunde.TK && !state.co2) wissen('r448a');
      if (umstieg) state.refKosten = 0; // komplett neues Netz: der Bauherr zahlt die ganze Neuanlage
      const ref = G.referenz.referenz(state, physik);
      const auftrag = Math.max(250, Math.round(((ref.kosten - state.refKosten) * OEKONOMIE.auftragsFaktor + OEKONOMIE.auftragsPauschale) / 10) * 10);
      state.refKosten = ref.kosten;
      state.referenz = { rohre: ref.rohre, steig: ref.steig, kosten: ref.kosten };
      state.geld += auftrag;
      state.phase = 'bau';
      merkeStart();
      return { meld, auftrag, welle: state.welle, umstieg, kalender: kalender(state.welle) };
    }

    /**
     * F-Gase-Verordnung: Verbundanlagen ab 40 kW nur mit GWP < 150.
     * Überschreitet ein HFKW/HFO-Verbund die Grenze (oder hat der Spieler den Umstieg beantragt),
     * ersetzt ein CO₂-Booster beide Verbunde. Das alte Netz ist für CO₂-Drücke nicht zugelassen.
     */
    function pruefeFGase(meld) {
      if (state.co2) return null;
      const grenze = physik.GRENZEN.fgasGrenzeKW, fmt = G.welt.fmt;
      const leistung = k => N.verbundLeistung(state, k);
      const ueber = ['NK', 'TK'].filter(k => state.verbunde[k] && leistung(k) >= grenze);
      if (!ueber.length && !state.umstiegGeplant) {
        for (const k of ['NK', 'TK']) {
          if (!state.verbunde[k] || leistung(k) < grenze * 0.8) continue;
          meld.push({ titel: `⚠️ ${k}-Verbund bei ${fmt(leistung(k))} von ${grenze} kW`, wissen: 'fgase',
            text: `Ab ${grenze} kW je Verbund erlaubt die F-Gase-Verordnung nur Kältemittel mit GWP < 150. Beim nächsten Ausbau ist der Umstieg auf CO₂ fällig – oder du steigst freiwillig früher um (am Verbund unter 🔍 Messen).` });
        }
        return null;
      }
      const freiwillig = !ueber.length;
      const altWert = materialwert(), schrott = Math.round(altWert * OEKONOMIE.retrofitSchrott);
      state.altTrasse = { NK: Object.keys(state.rohre.NK || {}), TK: Object.keys(state.rohre.TK || {}) };
      for (const k of ['NK', 'TK']) if (state.verbunde[k]) Object.assign(state.verbunde[k], { medium: 'R744', steigGi: null, steigGi2: null });
      for (const ks of state.kuehlstellen) { ks.steigGi = null; ks.steigGi2 = null; }
      state.rohre = { NK: {}, TK: {} };
      state.co2 = true; state.co2Seit = state.welle; state.co2Freiwillig = freiwillig; state.umstiegGeplant = false;
      state.maschinen = {};
      state.geld += schrott;
      geaendert();
      meld.unshift(
        { titel: freiwillig ? '♻️ Umstieg auf CO₂ – freiwillig und zukunftssicher' : `🚫 F-Gase-Verordnung: ${ueber.map(k => `${k}-Verbund ${fmt(leistung(k))} kW`).join(', ')} – Grenze ${grenze} kW`, wissen: freiwillig ? 'co2' : 'fgase',
          text: freiwillig ? 'Du baust auf einen CO₂-Booster (R744, GWP 1) um, bevor die Verordnung dich zwingt.' : `Eine neue Verbundanlage ab ${grenze} kW darf kein F-Gas mit GWP ≥ 150 enthalten. R513A (631) und R448A (1387) sind raus. Ein transkritischer CO₂-Booster (R744, GWP 1) übernimmt Pluskühlung (MT) und Tiefkühlung (LT).` },
        { titel: `🔧 Komplett neues Rohrnetz in K65-Hochdruckkupfer`, wissen: 'booster',
          text: `Das alte Netz ist für die CO₂-Drücke (Saugseite rund 27 bar, Stillstand über 60 bar) nicht zugelassen und wird ausgebaut: Altkupfer +${eur(schrott)}. CO₂-Sauggas ist sehr dicht, deshalb reichen viel kleinere Rohre. Die alte Trasse ist gestrichelt als Vorlage eingezeichnet.${state.welle >= MR_AB_WELLE ? ' Den Booster selbst kannst du im Maschinenraum auslegen (kW-Anzeige antippen).' : ''}` },
        { titel: '📚 Zum Weiterlesen: die Kaskade', wissen: 'kaskade', text: 'Rechtlich wäre auch eine Kaskade mit R513A oben und CO₂ unten möglich. In diesem Spiel ist sie ein Lernthema auf der Wissenskarte.' }
      );
      return { freiwillig, schrott, ueber };
    }

    function kalenderMeldungen(meld) {
      const { jahr, q } = kalender(state.welle);
      if (q !== 1 || state.welle === 1) return;
      const fgas = !state.co2;
      if (jahr === 2032 && fgas && state.verbunde.TK) {
        meld.push({ titel: '📅 1. Januar 2032: Wartungsverbot für GWP ≥ 750', wissen: 'wartung2032',
          text: 'Frisches R448A (GWP 1387) darf nicht mehr zur Wartung verwendet werden. Nachgefüllt wird ab jetzt nur Recyclingware, und die ist teuer. R513A (GWP 631) ist nicht betroffen.' });
      } else if (fgas) {
        meld.push({ titel: `📈 Neues Jahr ${jahr}: Kältemittel wird teurer`, wissen: 'phasedown',
          text: `Die HFKW-Mengen in der EU sinken Schritt für Schritt. R513A kostet jetzt ${eur(kaeltemittelPreis('R513A', jahr))}/kg, R448A ${eur(kaeltemittelPreis('R448A', jahr))}/kg.` });
      }
    }

    // ---------- Maschinenraum: F-Gas-Verbund (Schlüssel NK/TK) oder CO₂-Booster (Schlüssel BOOSTER) ----------
    const MR_AB_WELLE = 3, STOERUNG_AB_WELLE = 4, STOERUNG_CHANCE = 0.35, STOERUNG_PRAEMIE_MAX = 840;
    const mb = () => G.mbModell || (G.mbModell = G.maschinenraum.erstelleBooster(kp()));
    const mrFrei = () => state.modus !== 'daily' && state.welle >= MR_AB_WELLE;
    const modellVon = sl => sl === 'BOOSTER' ? mb() : mr();
    function maschine(sl) { state.maschinen ||= {}; return (state.maschinen[sl] ||= { eigen: false, design: null }); }
    function mrAuftrag(sl) {
      const a = analyse();
      if (sl === 'BOOSTER') return G.maschinenraum.boosterAusMarkt(state, a.kreise.NK ? a.kreise.NK.schlechtesterK : 1.5, a.kreise.TK ? a.kreise.TK.schlechtesterK : 1.5);
      const e = a.kreise[sl];
      return G.maschinenraum.auftragAusMarkt(state, sl, e ? e.schlechtesterK : 1.5);
    }
    const invest = (sl, a, d) => modellVon(sl).bewerte(a, d).invest;
    /** Eigene Auslegung übernehmen: bezahlt wird die Differenz zur bisher eingebauten (Planungsbüro oder eigene). */
    function setzeMaschine(sl, design) {
      if (!mrFrei() || (sl === 'BOOSTER') !== !!state.co2) return { ok: false, grund: 'Der Maschinenraum ist hier nicht verfügbar.' };
      const a = mrAuftrag(sl), m = maschine(sl), ref = modellVon(sl).referenz(a);
      const alt = invest(sl, a, m.eigen && m.design ? m.design : ref.design), neu = invest(sl, a, design);
      const kosten = neu - alt;
      if (kosten > state.geld) return { ok: false, grund: `Nicht genug Geld: ${eur(kosten)} nötig.` };
      state.geld -= kosten;
      m.eigen = true; m.design = JSON.parse(JSON.stringify(design));
      m.ibnOffen = true;
      if (sl === 'BOOSTER') { wissen('booster'); wissen('gaskuehler'); wissen('hochdruckventil'); if (design.pv != null) wissen('parallelverdichter'); }
      else { wissen('verdichter'); if (design.verdichter.some(v => v.fu)) wissen('fu'); }
      return { ok: true, kosten };
    }
    /** Inbetriebnahme (Akt III): offen, solange der Maschinenraum frei ist und die aktuelle Anlage noch nicht in Betrieb genommen wurde */
    function ibnOffen(sl) {
      if (!mrFrei() || (sl === 'BOOSTER') !== !!state.co2) return false;
      return maschine(sl).ibnOffen !== false;
    }
    /** Inbetriebnahme abgeschlossen: Prämie nach Punkten (höchstens 1.200 €) */
    function ibnAbschluss(sl, punkte, note) {
      if (!ibnOffen(sl)) return 0;
      const m = maschine(sl), praemie = Math.round(Math.max(0, punkte - 40) * 20 / 10) * 10;
      m.ibnOffen = false; m.ibnNote = note;
      state.geld += praemie;
      return praemie;
    }
    /** Offene Störung im Endlos-Markt als Service-Einsatz: { seed, opts } oder null */
    function stoerungEinsatz() {
      const st = state.stoerung;
      if (!st || !st.offen || state.modus === 'daily') return null;
      const co2 = !!state.co2, kreise = ['NK', 'TK'].filter(k => state.verbunde[k]);
      const kreis = co2 || !kreise.length ? 'NK' : kreise[st.seed % kreise.length];
      const namen = Array.from(new Set(state.kuehlstellen.filter(k => k.kreis === kreis).map(k => k.name)));
      return { seed: st.seed, opts: { art: co2 ? 'booster' : 'verbund', kreis, medium: co2 ? 'R744' : N.medium(state, kreis), kuehlstellen: namen.length >= 3 ? namen : null } };
    }
    /** Störung behoben: Prämie nach Punkten (höchstens 840 €) */
    function serviceAbschluss(punkte, note) {
      const st = state.stoerung;
      if (!st || !st.offen) return 0;
      const praemie = Math.min(STOERUNG_PRAEMIE_MAX, Math.round(Math.max(0, punkte - 30) * 12 / 10) * 10);
      st.offen = false; st.note = note;
      state.geld += praemie;
      return praemie;
    }
    /** Auslegung, die gerade eingebaut ist (eigene oder Planungsbüro) */
    function eingebaut(sl) {
      const m = maschine(sl), a = mrAuftrag(sl);
      return { auftrag: a, design: m.eigen && m.design ? m.design : modellVon(sl).referenz(a).design };
    }
    /** Zurück zur Planungsbüro-Auslegung (Differenz wird verrechnet) */
    function maschineZuruecksetzen(sl) {
      const m = maschine(sl);
      if (!m.eigen) return { ok: false, grund: 'Es ist schon die Planungsbüro-Auslegung eingebaut.' };
      const a = mrAuftrag(sl), ref = modellVon(sl).referenz(a);
      const kosten = invest(sl, a, ref.design) - invest(sl, a, m.design);
      state.geld -= kosten; m.eigen = false; m.design = null;
      return { ok: true, kosten };
    }
    /** Bewertung des eingebauten Verbunds/Boosters im aktuellen Quartal gegen die Planungsbüro-Auslegung */
    function maschinenQuartal(sl) {
      const m = maschine(sl);
      if (!m.eigen || !m.design) return null;
      // Zustände dieses Quartals; bei Hitzewelle ist der Tag heißer und stärker belastet
      const a = mrAuftrag(sl), hitze = (state.lastFaktor || 1) > 1, q = kalender(state.welle).q, M = modellVon(sl);
      const ref = M.referenz(mrAuftrag(sl));
      a.zustaende = a.zustaende.filter(z => z.q_ === q && !z.hitze).map(z => hitze && z.tag ? { ...z, q: z.q * 1.12, qLT: z.qLT != null ? z.qLT * 1.12 : undefined, ta: G.kreisprozess.HITZE.tAussen } : z);
      return { eigen: M.bewerte(a, m.design), ref: M.bewerte(a, ref.design) };
    }
    const mrSchluessel = () => state.co2 ? ['BOOSTER'] : ['NK', 'TK'].filter(k => state.verbunde[k]);

    function planeUmstieg(an) { if (state.co2) return false; state.umstiegGeplant = !!an; return true; }

    /** Übernimmt die alte Trasse nach dem Systemwechsel in der kleinsten K65-Größe. */
    function trasseUebernehmen() {
      const alt = state.altTrasse;
      if (!alt) return { ok: false, grund: 'Keine alte Trasse vorhanden.' };
      return transaktion(() => {
        let n = 0;
        for (const kreis of ['NK', 'TK']) {
          if (!state.verbunde[kreis]) continue;
          for (const k of alt[kreis] || []) if (state.rohre[kreis][k] == null) { state.rohre[kreis][k] = 0; n++; }
        }
        return n ? null : 'Die alte Trasse ist schon übernommen.';
      });
    }

    /**
     * Energie aus dem Kreisprozess (CoolProp-Tabellen): Stromkosten je Quartal bei der Außentemperatur
     * der Jahreszeit, und dieselben Kosten, wenn der Verbund den Saugdruck um die eingesparten Kelvin
     * anheben könnte (Δt unter der Grenze von 2 K). Die Differenz ist die Effizienzprämie.
     * Liefert [{kreise:['NK'], name, E, Eopt, cop, prozess}] – beim CO₂-Booster ein Eintrag für MT+LT.
     */
    function energie(a, saison = G.kreisprozess.aussentemperatur(state)) {
      const O = OEKONOMIE, GR = physik.GRENZEN, KP = kp(), f = O.auslastung * O.stundenQuartal * O.stromPreis;
      const ta = saison.tAussen, te = k => physik.kreisInfo(N.tabelle(state, k)).evaporationC;
      const dt = k => a.kreise[k] ? a.kreise[k].schlechtesterK : 0;
      const anhebung = k => Math.max(0, GR.saugVerlustK - dt(k));
      const q = k => a.kreise[k] ? a.kreise[k].verbundenKW : 0;
      if (state.co2) {
        const lauf = (heben) => KP.booster({ teMT: te('NK') + (heben ? anhebung('NK') : 0), teMTk: te('NK') + (heben ? GR.saugVerlustK : dt('NK')),
          teLT: te('TK') + (heben ? anhebung('TK') : 0), teLTk: te('TK') + (heben ? GR.saugVerlustK : dt('TK')), qMT: Math.max(0.1, q('NK')), qLT: q('TK'), tAussen: ta });
        const p = lauf(false), p2 = lauf(true), Q = q('NK') + q('TK');
        return [{ kreise: ['NK', 'TK'], name: 'Booster', E: Q * f / p.cop, Eopt: Q * f / p2.cop, cop: p.cop, prozess: p, saison }];
      }
      return ['NK', 'TK'].filter(k => state.verbunde[k] && q(k) > 0).map(k => {
        const med = N.medium(state, k);
        const p = KP.verbund(med, { teVerbund: te(k), teKuehlstelle: te(k) + dt(k), tAussen: ta });
        const p2 = KP.verbund(med, { teVerbund: te(k) + anhebung(k), teKuehlstelle: te(k) + GR.saugVerlustK, tAussen: ta });
        return { kreise: [k], name: k, E: q(k) * f / p.cop, Eopt: q(k) * f / p2.cop, cop: p.cop, prozess: p, saison };
      });
    }

    /** Wertet ein Quartal Betrieb aus und bucht alles. */
    function quartal() {
      const O = OEKONOMIE, a = analyse(), posten = [], GR = physik.GRENZEN;
      let reklamation = 0, verbunden = 0;
      const kreise = Object.values(a.kreise);
      for (const e of kreise) verbunden += Object.values(e.kuehlstellen).filter(k => k.verbunden).length;
      posten.push({ text: `Wartungsvertrag (${verbunden} Kühlstellen)`, betrag: verbunden * O.wartungJeKuehlstelle });
      if (state.stoerung && state.stoerung.offen) { posten.push({ text: 'Notdienst Fremdfirma (Störung nicht selbst behoben)', betrag: -O.fremdfirma }); wissen('diagnose'); }
      state.stoerung = null;
      for (const e of kreise) {
        const warm = e.probleme.filter(p => p.art === 'warm' || p.art === 'offen');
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
      // Effizienzprämie aus dem Kreisprozess (Jahreszeit, Saugdruckanhebung durch geringen Saugverlust)
      const saison = G.kreisprozess.aussentemperatur(state), en = energie(a, saison);
      for (const x of en) {
        const warm = x.kreise.some(k => a.kreise[k]?.probleme.some(p => p.art === 'warm' || p.art === 'offen'));
        const name = x.name === 'Booster' ? 'Booster' : x.name;
        if (!warm) posten.push({ text: `Effizienzprämie ${name} (${saison.icon} ${saison.tAussen} °C, COP ${x.cop.toFixed(2).replace('.', ',')}, Saugdruck +${fmtK(Math.max(0, ...x.kreise.map(k => GR.saugVerlustK - (a.kreise[k]?.schlechtesterK || 0))))})`, betrag: Math.round(Math.max(0, x.E - x.Eopt)) });
      }
      if (en.some(x => x.prozess.transkritisch)) wissen('kritischer_punkt');
      for (const k of mrSchluessel()) {
        const v = maschinenQuartal(k);
        if (!v) continue;
        const mangel = v.eigen.defizitKWh > 1;
        // Ersparnis nur bei voller Leistung: ein zu kleiner Verbund spart Strom, weil er zu wenig kühlt
        // Netto-Energiekosten: Strom minus Erlös aus Wärmerückgewinnung (ersetzt Heizöl/Gas)
        const AN = G.maschinenraum.ANNAHMEN, netto = x => x.eKWh * AN.strompreis - (x.waermeKWh || 0) * AN.waermepreis;
        const ersparnis = (mangel ? Math.min(0, netto(v.ref) - netto(v.eigen)) : netto(v.ref) - netto(v.eigen)) * 0.5;
        if (Math.abs(ersparnis) >= 1) posten.push({ text: `Maschinenraum ${k === 'BOOSTER' ? 'Booster' : k}: ${ersparnis >= 0 ? 'Energieersparnis' : 'Mehrverbrauch'} gegenüber Planungsbüro (Anteil 50 %)`, betrag: Math.round(ersparnis) });
        if (mangel) { posten.push({ text: `Leistungsmangel ${k === 'BOOSTER' ? 'Booster' : k}: ${G.welt.fmt(v.eigen.defizitKWh)} kWh Kälte fehlen, Ware zu warm`, betrag: -Math.min(2500, Math.max(O.warenverlust, Math.round(v.eigen.defizitKWh * G.maschinenraum.ANNAHMEN.mangelStrafe))) /* höchstens der Warenwert eines Quartals */ }); reklamation++; wissen('verdichter'); }
        if (v.eigen.startsMax > G.maschinenraum.ANNAHMEN.startsMax) { posten.push({ text: `Verschleiß ${k === 'BOOSTER' ? 'Booster' : k}: Verdichter takten ${v.eigen.startsMax.toFixed(0)}× pro Stunde`, betrag: -150 }); wissen('schaltspiele'); }
      }
      wissen('cop');
      const { jahr } = kalender(state.welle);
      for (const e of kreise) {
        if (!e.verbundenKW) continue;
        const f = N.fuellmenge(state, e.kreis, physik), preis = kaeltemittelPreis(N.medium(state, e.kreis), jahr);
        const kg = f.kg * O.leckrateQuartal;
        posten.push({ text: `Kältemittel nachgefüllt ${e.kreis}: ${G.welt.fmt(kg)} kg ${f.medium.name} à ${eur(preis)}`, betrag: -Math.round(kg * preis) });
        const pj = pruefungenProJahr(f.tCO2e, f.medium.fgas);
        if (pj) { posten.push({ text: `Dichtheitskontrolle ${e.kreis} (${G.welt.fmt(f.tCO2e)} t CO₂e: ${pj === 1 ? 'jährlich' : pj === 2 ? 'halbjährlich' : 'vierteljährlich'})`, betrag: -Math.round(pj * O.dichtheitsPruefung / 4) }); wissen('dichtheit'); }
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
        hatTK: !!state.verbunde.TK && Object.values(a.kreise.TK?.kuehlstellen || {}).some(k => k.verbunden),
        hatCO2: !!state.co2,
        transkritisch: !!state.co2 && G.kreisprozess.aussentemperatur(state).tAussen + G.kreisprozess.GASKUEHLER.abstandK > G.kreisprozess.GASKUEHLER.subkritischBisC,
        tCO2e: ['NK', 'TK'].filter(k => state.verbunde[k]).reduce((sum, k) => sum + N.fuellmenge(state, k, physik).tCO2e, 0)
      };
    }

    // ---------- Tagesaufgabe ----------
    /** Erzeugt den Markt der Tagesaufgabe (gleich für alle Spieler) ohne Rohre. */
    function starteDaily(datum) {
      const seed = G.profil.tagesSeed(datum);
      state = G.welt.neuesSpiel(seed);
      state.modus = 'daily'; state.datum = datum;
      if (seed % 3 === 0) state.co2 = true;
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
      return { anzahl: state.kuehlstellen.length, budget: state.geld, referenz: ref.kosten, tk: !!state.verbunde.TK, co2: !!state.co2 };
    }

    /** Kampagnen-Kapitel (Rohrnetz): fester Markt, sonst wie die Tagesaufgabe bewertet */
    function starteKampagne(kapId) {
      const k = G.kampagne.nachId[kapId];
      state = G.kampagne.baueMarkt(k);
      geaendert();
      const ref = G.referenz.referenz(state, physik);
      state.refKosten = ref.kosten;
      state.referenz = { rohre: ref.rohre, steig: ref.steig, kosten: ref.kosten };
      state.geld = Math.round(ref.kosten * 1.6 / 10) * 10;
      state.phase = 'bau';
      merkeStart();
      return { anzahl: state.kuehlstellen.length, budget: state.geld, referenz: ref.kosten, tk: !!state.verbunde.TK, co2: !!state.co2 };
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
      starteBauabschnitt, quartal, streckeVon, starteDaily, starteKampagne, tagesErgebnis, neuStarten, planeUmstieg, trasseUebernehmen,
      kalender: () => kalender(state.welle),
      maschinenraum: mr, boosterModell: mb, mrFrei, maschine, mrAuftrag, setzeMaschine, maschineZuruecksetzen,
      energie: saison => energie(analyse(), saison),
      kreisprozess: kp,
      lerne: id => wissen(id),
      ibnOffen, ibnAbschluss, eingebaut, stoerungEinsatz, serviceAbschluss,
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

  G.spiel = { erstelle, OEKONOMIE, NOTEN, eur, fmtK, kalender, kaeltemittelPreis, pruefungenProJahr };
})(typeof globalThis !== 'undefined' ? globalThis : this);
