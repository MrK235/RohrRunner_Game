// Bereitschaft: Die betreute Anlage läuft im Hintergrund weiter. Aus der echten Uhrzeit und dem
// Profil-Seed entstehen reproduzierbar Ereignisse – Notdienst (mit Reaktionszeit), Wartung und
// Energie-Check. main.js plant daraus lokale Benachrichtigungen (APK) und zeigt den Posteingang.
// Reine Logik ohne Browserzugriff; Zeiten in Millisekunden.
(function (root) {
  const G = root.RRGame = root.RRGame || {};

  const H = 3600 * 1000;
  const SLOT_H = 4;                       // Zeitraster: je 4 Stunden höchstens ein Ereignis
  const ANNAHMEN = {
    nachtruhe: [21, 8],                   // keine Benachrichtigungen zwischen 21 und 8 Uhr (Ortszeit)
    notdienstChance: 0.3, effizienzChance: 0.14,
    wartungSlot: 2,                       // einmal täglich (jeder 6. Slot)
    rueckblickH: 48                       // ältere Ereignisse verfallen still
  };
  const ARTEN = {
    notdienst: { icon: '🚨', titel: 'Notdienst', reaktionH: 2, fristH: 12, text: 'Störung beim Kunden – Reaktionszeit 2 Stunden.' },
    wartung: { icon: '🔧', titel: 'Wartung fällig', reaktionH: 12, fristH: 36, text: 'Vorbeugende Wartung: Finde den Schaden, bevor er teuer wird.' },
    effizienz: { icon: '⚡', titel: 'Energie-Check', reaktionH: 12, fristH: 36, text: 'Der Betreiber will Strom sparen: Regle den Verbund besser ein.' }
  };
  // Wartung findet beginnende Schäden – keine Totalausfälle
  const WARTUNG_STOERUNGEN = ['filter', 'feuchte', 'verschmutzt', 'fuehler', 'takten', 'abtauung', 'eev_pendelt'];

  const hash = (a, b) => { let h = (a ^ 0x9e3779b9) >>> 0; h = Math.imul(h ^ (b >>> 0), 2654435761) >>> 0; h ^= h >>> 15; h = Math.imul(h, 2246822519) >>> 0; return (h ^ (h >>> 13)) >>> 0; };
  const mulberry = s => G.referenz.mulberry(s >>> 0);

  function leer(jetzt) { return { an: true, start: jetzt, erledigt: {}, serie: 0, verpasst: 0, letzteSerieMs: 0 }; }
  function normalisiere(b, jetzt) {
    const n = leer(jetzt);
    if (!b || typeof b !== 'object') return n;
    if (typeof b.an === 'boolean') n.an = b.an;
    if (Number.isFinite(b.start)) n.start = b.start;
    if (b.erledigt && typeof b.erledigt === 'object') n.erledigt = { ...b.erledigt };
    for (const k of ['serie', 'verpasst', 'letzteSerieMs']) if (Number.isFinite(b[k])) n[k] = b[k];
    return n;
  }

  /** Verschiebt einen Zeitpunkt aus der Nachtruhe auf den nächsten Morgen (Ortszeit) */
  function ohneNacht(ms, rng) {
    const d = new Date(ms), h = d.getHours(), [ab, bis] = ANNAHMEN.nachtruhe;
    if (h >= ab || h < bis) {
      if (h >= ab) d.setDate(d.getDate() + 1);
      d.setHours(bis, Math.floor(rng() * 50), 0, 0);
      return d.getTime();
    }
    return ms;
  }

  /** Alle Ereignisse, deren Zeitpunkt in [von, bis) liegt. seed: Profil-Seed */
  function ereignisse(seed, von, bis) {
    const l = [], k0 = Math.floor(von / (SLOT_H * H)) - 3, k1 = Math.floor(bis / (SLOT_H * H));
    for (let k = k0; k <= k1; k++) {
      const rng = mulberry(hash(seed, k)), r = rng();
      let art = null;
      if (((k % 6) + 6) % 6 === ANNAHMEN.wartungSlot) art = 'wartung';
      else if (r < ANNAHMEN.notdienstChance) art = 'notdienst';
      else if (r < ANNAHMEN.notdienstChance + ANNAHMEN.effizienzChance) art = 'effizienz';
      if (!art) continue;
      const zeit = ohneNacht(k * SLOT_H * H + Math.floor(rng() * SLOT_H * H), rng);
      if (zeit < von || zeit >= bis) continue;
      const A = ARTEN[art], eseed = hash(seed ^ 0x5eed, k);
      const e = { id: `${art}-${k}`, art, zeit, seed: eseed, reaktionBis: zeit + A.reaktionH * H, fristBis: zeit + A.fristH * H };
      if (art === 'wartung') e.stoerung = WARTUNG_STOERUNGEN[eseed % WARTUNG_STOERUNGEN.length];
      l.push(e);
    }
    // Doppelte nach dem Verschieben aus der Nacht (mehrere Ereignisse am Morgen) auseinanderziehen
    l.sort((a, b) => a.zeit - b.zeit);
    for (let i = 1; i < l.length; i++) if (l[i].zeit - l[i - 1].zeit < 20 * 60 * 1000) { const d = l[i - 1].zeit + 20 * 60 * 1000 - l[i].zeit; l[i].zeit += d; l[i].reaktionBis += d; l[i].fristBis += d; }
    return l;
  }

  /** Posteingang: fällige, noch nicht erledigte Ereignisse mit Status */
  function offene(b, seed, jetzt) {
    if (!b.an) return [];
    const von = Math.max(b.start, jetzt - ANNAHMEN.rueckblickH * H);
    return ereignisse(seed, von, jetzt + 1).filter(e => !b.erledigt[e.id] && jetzt < e.fristBis)
      .map(e => ({ ...e, eilig: jetzt < e.reaktionBis, restMin: Math.max(0, Math.round(((jetzt < e.reaktionBis ? e.reaktionBis : e.fristBis) - jetzt) / 60000)) }));
  }
  /** Verpasste Ereignisse (Frist abgelaufen, nicht erledigt) seit dem Start – werden einmalig gezählt */
  function verpasste(b, seed, jetzt) {
    if (!b.an) return [];
    const von = Math.max(b.start, jetzt - ANNAHMEN.rueckblickH * H);
    return ereignisse(seed, von, jetzt).filter(e => !b.erledigt[e.id] && jetzt >= e.fristBis);
  }
  /** Kommende Ereignisse für die Benachrichtigungen (Standard: 3 Tage) */
  function kommende(b, seed, jetzt, tage = 3) {
    if (!b.an) return [];
    return ereignisse(seed, jetzt + 1, jetzt + tage * 24 * H).filter(e => !b.erledigt[e.id]);
  }

  /**
   * Einsatz abgeschlossen. Bonus-Rangpunkte: Notdienst in der Reaktionszeit +2, sonst +1;
   * Bereitschafts-Serie: erledigte Ereignisse ohne verpasstes dazwischen.
   */
  function abschluss(b, e, note, jetzt) {
    if (b.erledigt[e.id]) return { bonus: 0, serie: b.serie };
    const gut = ['1+', '1', '2', '3', '4'].includes(note);
    const rechtzeitig = jetzt < e.reaktionBis;
    b.erledigt[e.id] = { note, ms: jetzt, rechtzeitig };
    const bonus = gut ? (e.art === 'notdienst' ? (rechtzeitig ? 2 : 1) : 1) : 0;
    if (gut) { b.serie++; b.letzteSerieMs = jetzt; }
    return { bonus, serie: b.serie, rechtzeitig };
  }
  /** Verpasste Ereignisse verbuchen: Serie bricht ab */
  function verbucheVerpasste(b, seed, jetzt) {
    const v = verpasste(b, seed, jetzt);
    for (const e of v) { b.erledigt[e.id] = { note: '–', ms: jetzt, verpasst: true }; b.verpasst++; }
    if (v.length) b.serie = 0;
    return v;
  }
  /** Erledigte Einträge älter als eine Woche aufräumen (Speicher klein halten) */
  function aufraeumen(b, jetzt) {
    for (const [id, x] of Object.entries(b.erledigt)) if (x && x.ms < jetzt - 7 * 24 * H) delete b.erledigt[id];
  }

  G.betrieb = { ANNAHMEN, ARTEN, WARTUNG_STOERUNGEN, SLOT_H, leer, normalisiere, ereignisse, offene, verpasste, kommende, abschluss, verbucheVerpasste, aufraeumen, hash };
})(typeof globalThis !== 'undefined' ? globalThis : this);
