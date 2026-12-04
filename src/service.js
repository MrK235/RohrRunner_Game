// Akt III – Service: Störungseinsätze. Der Kunde ruft an, du misst gezielt (jede Messung kostet Zeit),
// stellst die Diagnose und wählst die Maßnahme. Die Messwerte kommen aus dem Kreisprozessmodell
// (Drücke, Druckgastemperaturen, Hochdruck) und werden je Störung physikalisch passend verändert.
// Reine Logik ohne Browserzugriff, alle Zufälle über den Seed reproduzierbar.
(function (root) {
  const G = root.RRGame = root.RRGame || {};

  const mulberry = s => G.referenz.mulberry(s >>> 0);
  const klemm = (x, a, b) => Math.max(a, Math.min(b, x));
  const r1 = x => Math.round(x * 10) / 10;
  const P_ATM = 1.013;

  // Wetter am Einsatztag (Spielannahme)
  const WETTER = [
    { name: 'Wintertag', icon: '❄️', tAussen: 3 },
    { name: 'Frühlingstag', icon: '🌱', tAussen: 13 },
    { name: 'Sommertag', icon: '☀️', tAussen: 26 },
    { name: 'Hitzetag', icon: '🔥', tAussen: 32 }
  ];

  // Messungen: Minuten Arbeitszeit. „ks“ = an einer Kühlstelle (Auswahl nötig).
  const MESSUNGEN = {
    stoermeldungen: { icon: '📟', name: 'Störmeldespeicher auslesen', min: 2 },
    manometer: { icon: '🧭', name: 'Manometer am Verbund', min: 3 },
    kuehlstellen: { icon: '🌡️', name: 'Temperaturen aller Kühlstellen', min: 3 },
    schauglas: { icon: '🔍', name: 'Schauglas Flüssigkeitsleitung', min: 1 },
    sammler: { icon: '🛢️', name: 'Füllstand Sammler', min: 1 },
    fluessig: { icon: '📏', name: 'Anlegefühler Flüssigkeitsleitung (vor/nach Filtertrockner)', min: 4 },
    sauggas: { icon: '📏', name: 'Anlegefühler Sauggas am Verbund', min: 3 },
    druckgas: { icon: '♨️', name: 'Druckgastemperaturen der Verdichter', min: 3 },
    strom: { icon: '⚡', name: 'Stromaufnahme der Verdichter (Zange)', min: 3 },
    hdregler: { icon: '🎚️', name: 'Hochdruck- und Mitteldruckregler', min: 2, nur: 'booster' },
    verfluessiger: { icon: '🌀', name: 'Sichtprüfung auf dem Dach', min: 5 },
    regler: { icon: '🎛️', name: 'Regler der Kühlstelle (Überhitzung, Ventil)', min: 2, ks: true },
    anlege: { icon: '📏', name: 'Anlegefühler am Verdampferaustritt', min: 4, ks: true },
    verdampfer: { icon: '🧊', name: 'Verdampfer ansehen (Abdeckung ab)', min: 4, ks: true },
    eevtest: { icon: '💧', name: 'Expansionsventil prüfen (Spule, Handbetrieb)', min: 5, ks: true }
  };

  // Maßnahmen: Arbeitszeit und Teile. „loest“ = welche Störungen damit behoben sind.
  const MASSNAHMEN = {
    leck: { name: 'Leck suchen, abdichten, Kältemittel ergänzen', min: 90, teile: 180, loest: ['mangel'] },
    nachfuellen: { name: 'Nur Kältemittel nachfüllen', min: 20, teile: 150, loest: [] },
    filter: { name: 'Filtertrockner tauschen', min: 45, teile: 120, loest: ['filter', 'feuchte'] },
    absaugen: { name: 'Kältemittel teilweise absaugen', min: 30, teile: 0, loest: ['ueberfuellung'], nur: 'verbund' },
    reinigen: { name: 'Verflüssiger bzw. Gaskühler reinigen', min: 60, teile: 40, loest: ['verschmutzt'] },
    luefter: { name: 'Lüftermotor tauschen', min: 60, teile: 420, loest: ['luefter'] },
    fuehler: { name: 'Überhitzungsfühler neu befestigen und isolieren', min: 15, teile: 10, loest: ['fuehler'] },
    eev: { name: 'Expansionsventil tauschen', min: 60, teile: 380, loest: ['eev_zu', 'eev_offen'] },
    eevregler: { name: 'Regelparameter des Expansionsventils anpassen', min: 15, teile: 0, loest: ['eev_pendelt'] },
    abtau: { name: 'Abtauheizung tauschen, Verdampfer abtauen', min: 75, teile: 160, loest: ['abtauung'] },
    regelung: { name: 'Neutrale Zone und Stufenverzögerung vergrößern', min: 10, teile: 0, loest: ['takten'] },
    ventilplatte: { name: 'Verdichter instand setzen (Ventilplatte)', min: 120, teile: 650, loest: ['ventilplatte'] },
    hpv: { name: 'Hochdruckventil instand setzen', min: 60, teile: 450, loest: ['hpv'], nur: 'booster' },
    fgbv: { name: 'Flashgas-Bypassventil instand setzen', min: 45, teile: 350, loest: ['fgbv'], nur: 'booster' }
  };

  // Störungen. anruf: Gruppe des Kundenanrufs (mehrere Störungen teilen sich die Anrufe – erst messen, dann tauschen!)
  // beweis: kleinster aussagekräftiger Messsatz (Planungsbüro-Weg), wetter: zulässige Wettertage
  const STOERUNGEN = {
    mangel: { name: 'Kältemittelmangel (Leck)', anruf: 'warm_viele', beweis: ['schauglas', 'sammler'], wissen: 'diagnose' },
    filter: { name: 'Filtertrockner zugesetzt', anruf: 'warm_viele', beweis: ['schauglas', 'sammler', 'fluessig'], wissen: 'filtertrockner' },
    feuchte: { name: 'Feuchte im Kreislauf', anruf: 'warm_eine', beweis: ['regler', 'schauglas'], wissen: 'feuchteindikator', ks: true },
    verschmutzt: { name: 'Verflüssiger bzw. Gaskühler verschmutzt', anruf: 'hd', beweis: ['manometer', 'verfluessiger'], wetter: [2, 3], wissen: 'hochdruck_ursachen' },
    luefter: { name: 'Lüfter am Verflüssiger bzw. Gaskühler ausgefallen', anruf: 'hd', beweis: ['manometer', 'verfluessiger'], wetter: [2, 3], wissen: 'hochdruck_ursachen' },
    ueberfuellung: { name: 'Anlage überfüllt', anruf: 'hd', beweis: ['manometer', 'sammler', 'fluessig'], wetter: [2, 3], nur: 'verbund', wissen: 'hochdruck_ursachen' },
    fuehler: { name: 'Überhitzungsfühler lose', anruf: 'geraeusch', beweis: ['regler', 'anlege'], wissen: 'fuehler', ks: true },
    abtauung: { name: 'Abtauheizung defekt', anruf: 'warm_eine', beweis: ['stoermeldungen', 'verdampfer'], wissen: 'abtauung', ks: true },
    takten: { name: 'Verbundregler zu nervös eingestellt', anruf: 'geraeusch', beweis: ['stoermeldungen', 'manometer'], wissen: 'neutrale_zone' },
    ventilplatte: { name: 'Ventilplatte eines Verdichters undicht', anruf: 'warm_viele', beweis: ['druckgas', 'strom'], wetter: [1, 2, 3], wissen: 'verdichter_ventil' },
    hpv: { name: 'Hochdruckventil klemmt', anruf: 'hd', beweis: ['manometer', 'hdregler'], wetter: [2, 3], nur: 'booster', wissen: 'hochdruck_kennlinie' },
    fgbv: { name: 'Flashgas-Bypassventil klemmt zu', anruf: 'md', beweis: ['manometer', 'hdregler'], nur: 'booster', wissen: 'flashgas' },
    eev_zu: { name: 'Expansionsventil hängt zu (Schrittmotor blockiert)', anruf: 'warm_eine', beweis: ['regler', 'eevtest'], wissen: 'expansionsventil', ks: true },
    eev_offen: { name: 'Expansionsventil schließt nicht (Schmutz im Ventilsitz)', anruf: 'geraeusch', beweis: ['regler', 'eevtest'], wissen: 'expansionsventil', ks: true },
    eev_pendelt: { name: 'Überhitzungsregler pendelt (Parameter verstellt)', anruf: 'pendeln', beweis: ['regler', 'schauglas'], wissen: 'mss', ks: true }
  };

  const ANRUFE = {
    warm_viele: [
      'Marktleitung am Telefon: „Seit heute früh werden mehrere Kühlmöbel nicht mehr richtig kalt. Am schlimmsten ist {ks}.“',
      'Filialleiterin: „Die Temperaturalarme hören nicht auf, mehrere Möbel liegen über Sollwert, vor allem {ks}.“'
    ],
    warm_eine: [
      'Abteilungsleiter Frische: „{ks} wird seit gestern immer wärmer, der Rest läuft normal.“',
      'Marktleitung: „Bei {ks} steht die Temperatur schon wieder über Sollwert. Die anderen sind in Ordnung.“'
    ],
    hd: [
      'Haustechnik: „Der Verbund ist heute zweimal mit Hochdruckstörung ausgefallen, jedes Mal von Hand quittiert.“',
      'Marktleitung: „Der Stromzähler läuft wie verrückt und die Anlage meldet Hochdruck-Voralarm.“'
    ],
    geraeusch: [
      'Hausmeister: „Im Maschinenraum klackert und rattert es, das klingt gar nicht gesund.“',
      'Marktleitung: „Die Verdichter machen seit Tagen komische Geräusche. Kaputt ist noch nichts, aber …“'
    ],
    pendeln: [
      'Abteilungsleiterin: „{ks} geht ständig rauf und runter, mal zu warm, mal eiskalt. Und im Technikraum klackert es ab und zu.“',
      'Marktleitung: „Die Temperaturanzeige von {ks} springt dauernd hin und her. Alarm gab es noch keinen, aber das ist doch nicht normal.“'
    ],
    md: [
      'Haustechnik: „Am CO₂-Sammler hat es gezischt, und der Regler meldet Mitteldruck-Alarm.“'
    ]
  };

  // Woran man die Störung erkennt (Ergebnisbildschirm)
  const ERKLAERUNG = {
    mangel: 'Blasen im Schauglas und ein leerer Sammler: Es fehlt Kältemittel. Die Ventile stehen auf 100 %, trotzdem ist die Überhitzung hoch. Ein Leck muss nach der F-Gas-Verordnung unverzüglich gesucht und repariert werden, nur nachfüllen ist nicht erlaubt.',
    filter: 'Blasen im Schauglas, aber der Sammler ist voll: Das Kältemittel ist da, kommt aber nicht durch. Die Temperaturdifferenz über dem Filtertrockner (mehrere Kelvin) zeigt die Drosselstelle.',
    feuchte: 'Feuchteindikator gelb, Schauglas sonst klar. Das Wasser friert im Expansionsventil aus, die Überhitzung springt, die Kühlstelle wird warm.',
    verschmutzt: 'Hoher Verflüssigungsdruck bei laufenden Lüftern und normalem Sammlerstand. Auf dem Dach: Lamellen dicht.',
    luefter: 'Hoher Verflüssigungsdruck, Lamellen sauber, aber ein Lüfter steht.',
    ueberfuellung: 'Hoher Verflüssigungsdruck, Sammler voll und eine Unterkühlung von 9 K und mehr: Die Flüssigkeit staut sich in den Verflüssiger zurück.',
    fuehler: 'Der Regler zeigt eine normale Überhitzung, der Anlegefühler misst fast 0 K: Der Fühler liegt nicht an. Flüssigkeit läuft bis zum Verbund (Sauggasüberhitzung klein, Druckgas kalt, Klackern).',
    abtauung: 'Nur eine Kühlstelle betroffen, Kreislauf unauffällig, Meldung „Abtauende über Zeit“ und ein vereister Verdampfer.',
    takten: 'Störmeldespeicher: Schalthäufigkeit überschritten. Der Saugdruck pendelt, weil die neutrale Zone zu schmal ist.',
    ventilplatte: 'Ein Verdichter ist viel heißer als die anderen und nimmt auffällig wenig Strom auf: Er verdichtet dasselbe Gas mehrfach und fördert kaum.',
    hpv: 'Hochdruck weit über dem Sollwert der Kennlinie, Gaskühleraustritt normal, Ventilausgang am Anschlag: Das Hochdruckventil folgt dem Regler nicht.',
    fgbv: 'Mitteldruck deutlich über 35 bar, obwohl der Regler das Flashgas-Bypassventil voll ansteuert: Das Ventil klemmt zu.',
    eev_zu: 'Nur eine Kühlstelle warm, Überhitzung dauerhaft hoch, obwohl der Regler das Ventil auf 100 % steuert. Schauglas klar, Feuchteindikator grün. Im Handbetrieb brummt der Schrittmotor, das Ventil bewegt sich nicht.',
    eev_offen: 'Überhitzung fast 0 K, obwohl der Regler das Ventil auf 0 % fährt. Das Ventil schließt nicht dicht, Flüssigkeit läuft bis zum Verbund. Anders als beim losen Fühler zeigt hier schon der Regler die kleine Überhitzung.',
    eev_pendelt: 'Die Überhitzung pendelt im Minutentakt, das Ventil springt zwischen zu und ganz auf. Feuchteindikator grün, also kein Eis im Ventil. Im Regler: Verstärkung viel zu groß, Nachstellzeit viel zu kurz. Mit kleinerem Kp und längerer Tn liegt die Überhitzung ruhig knapp über der MSS.'
  };

  const NAMEN = {
    NK: ['Molkereiregal', 'Obst & Gemüse', 'Fleischtheke', 'Wurst SB', 'Käsetheke', 'Getränkekühlung', 'Kühlzelle Molkerei', 'Fischtheke', 'Feinkost'],
    TK: ['TK-Truhen', 'TK-Schrank Eis', 'TK-Zelle', 'TK-Inseln', 'TK-Schrank Pizza', 'Eistruhen Kasse']
  };

  const BEWERTUNG = { anfahrtMin: 20, falschPunkte: 25 };

  function erstelle(KP) {
    // ==================== Einsatz ====================
    /**
     * Ein Störungseinsatz. opts: { art: 'verbund'|'booster', kreis: 'NK'|'TK', stoerung, wetter, kuehlstellen: [Namen] }.
     * Ohne Vorgabe wird aus dem Seed gewürfelt.
     */
    function einsatz(seed, opts = {}) {
      const rng = mulberry((seed ^ 0x51ed270b) + 29);
      const art = opts.art || (rng() < 0.3 ? 'booster' : 'verbund');
      const kreis = art === 'booster' ? 'NK' : (opts.kreis || (rng() < 0.35 ? 'TK' : 'NK'));
      const medium = art === 'booster' ? 'R744' : (opts.medium || (kreis === 'TK' ? 'R448A' : 'R513A'));
      const ids = Object.keys(STOERUNGEN).filter(id => !STOERUNGEN[id].nur || STOERUNGEN[id].nur === art);
      const id = opts.stoerung && ids.includes(opts.stoerung) ? opts.stoerung : ids[Math.floor(rng() * ids.length)];
      const S = STOERUNGEN[id];
      const wIdx = opts.wetter != null ? opts.wetter : (S.wetter || [0, 1, 2, 3])[Math.floor(rng() * (S.wetter || [0, 1, 2, 3]).length)];
      const wetter = WETTER[wIdx];
      // Kühlstellen
      const pool = (opts.kuehlstellen && opts.kuehlstellen.length >= 3 ? opts.kuehlstellen : NAMEN[kreis]).slice();
      const n = Math.min(pool.length, opts.kuehlstellen ? 6 : 4 + Math.floor(rng() * 3));
      const ks = pool.sort(() => rng() - 0.5).slice(0, n).map((name, i) => ({
        name, soll: kreis === 'TK' || /TK|Eis/.test(name) ? -21 + Math.round(rng() * 2) : (/Fleisch|Fisch|Wurst/.test(name) ? 1 : 3) + Math.round(rng() * 2) - 1,
        fern: i >= n - 2 // die letzten beiden liegen am Ende der Leitung
      }));
      const betroffen = S.ks || S.anruf === 'warm_viele' ? (S.ks ? Math.floor(rng() * n) : n - 1) : null;
      const verdichter = 3 + Math.floor(rng() * 2);
      const e = { seed, art, kreis, medium, stoerung: id, wetter, ks, betroffen, verdichter, anruf: '' };
      const vorlagen = ANRUFE[S.anruf];
      e.anruf = vorlagen[Math.floor(rng() * vorlagen.length)].replace('{ks}', ks[betroffen != null ? betroffen : n - 1].name);
      e.zustand = zustand(e, rng);
      return e;
    }

    // ==================== Wahrer Anlagenzustand ====================
    function zustand(e, rng) {
      const id = e.stoerung, booster = e.art === 'booster';
      const rausch = (a = 0.3) => (rng() - 0.5) * 2 * a;
      const tA = e.wetter.tAussen;
      const z = {
        teSoll: booster ? -10 : (e.kreis === 'TK' ? -35 : -10), dTe: 0,
        unterkuehlung: 3 + rausch(0.8), dTFilter: 0.2 + rausch(0.1), blasen: false, indikator: 'grün (trocken)',
        sammler: Math.round(38 + rausch(8)), uhVerbund: 10 + rausch(1.5), dTc: 0, dTGK: 0, hdPlus: 0, md: 35 + rausch(0.4), fgbvAuf: null,
        lamellen: 'sauber', luefterText: 'alle Lüfter laufen', nz: 1.5, ndSchwankung: 0.1, starts: [4, 3, 2, 1, 1],
        druckgasPlus: Array(e.verdichter).fill(0), stromFaktor: Array(e.verdichter).fill(1), ndPlus: 0,
        meldungen: [], kss: e.ks.map(k => ({ ist: k.soll + rausch(0.6), uhSoll: 6, uhRegler: 6 + rausch(0.7), uhWahr: null, oeffnung: Math.round(45 + rausch(15)), verdampfer: 'leicht bereift, Lamellen frei', schwankt: false }))
      };
      for (const k of z.kss) k.uhWahr = k.uhRegler + rausch(0.3);
      const b = e.betroffen;
      const warm = (i, dT) => { z.kss[i].ist = e.ks[i].soll + dT; z.meldungen.push(`Temperatur hoch: ${e.ks[i].name}`); };
      switch (id) {
        case 'mangel':
          z.unterkuehlung = 0.3 + rng() * 0.4; z.blasen = true; z.sammler = Math.round(rng() * 4); z.uhVerbund = 20 + rng() * 5; z.dTe = -2;
          for (let i = 0; i < z.kss.length; i++) {
            const f = e.ks[i].fern ? 1 : 0.4;
            z.kss[i].oeffnung = e.ks[i].fern ? 100 : Math.round(80 + rng() * 15); z.kss[i].uhRegler = z.kss[i].uhWahr = 6 + f * (8 + rng() * 6);
            if (e.ks[i].fern) warm(i, 5 + rng() * 3);
          }
          break;
        case 'filter':
          z.dTFilter = 5 + rng() * 3; z.blasen = true; z.sammler = Math.round(42 + rng() * 10); z.uhVerbund = 19 + rng() * 5; z.dTe = -2;
          for (let i = 0; i < z.kss.length; i++) {
            const f = e.ks[i].fern ? 1 : 0.4;
            z.kss[i].oeffnung = e.ks[i].fern ? 100 : Math.round(80 + rng() * 15); z.kss[i].uhRegler = z.kss[i].uhWahr = 6 + f * (8 + rng() * 6);
            if (e.ks[i].fern) warm(i, 4 + rng() * 3);
          }
          break;
        case 'feuchte':
          // freies Wasser friert im Expansionsventil aus (Verdampfung unter 0 °C): Ventil setzt sich zeitweise zu
          z.indikator = 'gelb (feucht)'; z.kss[b].schwankt = true; z.kss[b].uhRegler = 14 + rng() * 4; z.kss[b].uhWahr = z.kss[b].uhRegler; z.kss[b].oeffnung = 100;
          warm(b, 3 + rng() * 2); z.meldungen.push(`Überhitzung hoch: ${e.ks[b].name}`);
          break;
        case 'verschmutzt':
          if (booster) z.dTGK = 9 + rng() * 3; else z.dTc = 11 + rng() * 4;
          z.lamellen = 'stark verschmutzt (Pappelsamen, Laub, Staub), kaum Luft durch'; z.meldungen.push('Hochdruck-Voralarm', 'Hochdruckwächter ausgelöst (quittiert)');
          break;
        case 'luefter':
          if (booster) z.dTGK = 6 + rng() * 3; else z.dTc = 8 + rng() * 3;
          z.luefterText = `Lüfter ${2 + Math.floor(rng() * 2)} steht still (Motorwicklung durchgebrannt), Lamellen sauber`;
          z.meldungen.push('Hochdruck-Voralarm', 'Sammelstörung Lüfter Verflüssiger/Gaskühler');
          break;
        case 'ueberfuellung':
          // zu viel Kältemittel staut sich im Verflüssiger zurück: weniger Fläche zum Verflüssigen, große Unterkühlung
          z.sammler = 100; z.unterkuehlung = 9 + rng() * 4; z.dTc = 6 + rng() * 3;
          z.meldungen.push('Hochdruck-Voralarm');
          break;
        case 'fuehler': {
          // Fühler liegt nicht an: misst Raumluft statt Rohr, zeigt zu viel Überhitzung → Regler öffnet → Flüssigkeit in der Saugleitung
          const k = z.kss[b]; k.uhRegler = 6 + rausch(0.6); k.uhWahr = 0.2 + rng() * 0.4; k.oeffnung = 85 + Math.round(rng() * 10); k.ist = e.ks[b].soll - 1 - rng();
          k.fuehlerLose = true; z.uhVerbund = 3 + rng() * 1.5;
          z.meldungen.push('Druckgastemperatur tief Verbund');
          break;
        }
        case 'abtauung': {
          const k = z.kss[b]; k.verdampfer = 'dick vereist, Lamellen komplett zugesetzt, kaum Luftstrom'; k.oeffnung = Math.round(15 + rng() * 10); k.uhRegler = k.uhWahr = 5 + rausch(0.8);
          warm(b, 6 + rng() * 4); z.meldungen.push(`Abtauende über Zeit (Abtaufühler nicht erreicht): ${e.ks[b].name}`);
          break;
        }
        case 'takten':
          z.nz = 0.2; z.ndSchwankung = 0.5 + rng() * 0.2; z.starts = [16 + Math.floor(rng() * 6), 14 + Math.floor(rng() * 6), 9, 4, 2];
          z.meldungen.push(`Schalthäufigkeit Verdichter 1 überschritten (${z.starts[0]} Starts/h)`, 'Schalthäufigkeit Verdichter 2 überschritten');
          break;
        case 'ventilplatte': {
          // Rückströmung durch die undichte Ventilplatte: Gas wird mehrfach verdichtet (heiß), fördert kaum (wenig Strom)
          const v = 1 + Math.floor(rng() * (e.verdichter - 1));
          z.defekt = v; z.druckgasPlus[v] = 45 + rng() * 15; z.stromFaktor[v] = 0.6 + rng() * 0.1; z.ndPlus = 0.7 + rng() * 0.6;
          z.meldungen.push(`Druckgastemperatur hoch Verdichter ${v + 1} (Voralarm)`);
          warm(e.ks.length - 1, 2 + rng() * 1.5);
          break;
        }
        case 'hpv':
          z.hdPlus = 22 + rng() * 6; z.meldungen.push('Hochdruck-Voralarm');
          break;
        case 'eev_zu': {
          const k = z.kss[b]; k.oeffnung = 100; k.uhRegler = k.uhWahr = 18 + rng() * 6; k.eev = 'zu';
          warm(b, 4 + rng() * 3); z.meldungen.push(`Überhitzung hoch: ${e.ks[b].name}`);
          break;
        }
        case 'eev_offen': {
          const k = z.kss[b]; k.oeffnung = 0; k.uhRegler = 0.3 + rng() * 0.4; k.uhWahr = k.uhRegler - 0.1; k.eev = 'offen'; k.ist = e.ks[b].soll - 1.5 - rng();
          z.uhVerbund = 3 + rng() * 1.5;
          z.meldungen.push(`Überhitzung tief: ${e.ks[b].name}`, 'Druckgastemperatur tief Verbund');
          break;
        }
        case 'eev_pendelt': {
          const k = z.kss[b]; k.pendelt = true; k.kp = 25; k.tn = 5; k.ist = e.ks[b].soll + 1 + rng();
          z.uhVerbund = 6 + rng() * 2; z.meldungen.push(`Überhitzung tief (kurzzeitig): ${e.ks[b].name}`);
          break;
        }
        case 'fgbv':
          z.md = 41.5 + rng() * 1.5; z.fgbvAuf = 0; z.meldungen.push('Mitteldruck hoch (Sammler)', 'Sicherheitsventil Sammler hat angesprochen');
          break;
      }
      if (!z.meldungen.length) z.meldungen.push('keine aktiven Meldungen');
      // Kreisprozess am Einsatztag
      const te = z.teSoll + z.dTe + z.ndPlus;
      if (booster) {
        const tGK = tA + 3 + z.dTGK;
        const opt = KP.booster({ teMT: te, teMTk: te + 2, teLT: -35, teLTk: -33, qMT: 60, qLT: 15, tAussen: tA, tGK });
        z.pHDSoll = opt.pHD; z.transkritisch = opt.transkritisch;
        const ist = opt.transkritisch && z.hdPlus ? KP.booster({ teMT: te, teMTk: te + 2, teLT: -35, teLTk: -33, qMT: 60, qLT: 15, tAussen: tA, tGK, pHD: Math.min(120, opt.pHD + z.hdPlus) }) : opt;
        z.prozess = ist; z.pHD = ist.pHD; z.tGK = tGK; z.t2 = ist.t2; z.t2LT = ist.t2LT; z.copSoll = opt.cop; z.cop = ist.cop;
        z.tc = ist.transkritisch ? null : ist.tKond;
        z.pLT = KP.pSat('R744', -35);
      } else {
        const tc0 = KP.verbund(e.medium, { teVerbund: te, teKuehlstelle: te + 2, tAussen: tA }).tc;
        const ist = KP.verbund(e.medium, { teVerbund: te, teKuehlstelle: te + 2, tAussen: tA, tc: tc0 + z.dTc });
        z.prozess = ist; z.tc = ist.tc; z.pHD = ist.pHD; z.t2 = ist.t2;
        z.cop = ist.cop; z.copSoll = KP.verbund(e.medium, { teVerbund: te - z.ndPlus - z.dTe, teKuehlstelle: te + 2, tAussen: tA }).cop;
      }
      z.te = te; z.pND = KP.pSat(e.medium, te);
      // Druckgastemperatur: Modellwert für 10 K Sauggasüberhitzung, je K mehr Überhitzung etwa 1,2 K mehr
      z.druckgas = z.druckgasPlus.map(p => z.t2 + 1.2 * (z.uhVerbund - 10) + p + rausch(2));
      // Strom: Nennstrom 18 A bei Auslegungsbedingungen, mit dem Druckverhältnis steigend
      const pv = z.pHD / z.pND;
      z.strom = z.stromFaktor.map((f, i) => (i < e.verdichter - 1 || id === 'takten' || tA > 20 || STOERUNGEN[id].anruf === 'warm_viele' ? 1 : 0) * f * (booster ? 22 : 18) * Math.pow(pv / (booster ? 2.6 : 3.5), 0.45) + rausch(0.4));
      return z;
    }

    // ==================== Messungen ====================
    const bar = p => `${r1(p - P_ATM).toFixed(1).replace('.', ',')} bar`;
    const grad = t => `${r1(t).toFixed(1).replace('.', ',')} °C`;
    const kelvin = t => `${r1(t).toFixed(1).replace('.', ',')} K`;

    /** Messwerte einer Messung: { titel, zeilen: [{ name, wert, normal }], hinweis } */
    function messe(e, id, ksIndex = 0) {
      const z = e.zustand, M = MESSUNGEN[id], booster = e.art === 'booster';
      if (!M || (M.nur && M.nur !== e.art)) return null;
      const zeilen = [], add = (name, wert, normal = '') => zeilen.push({ name, wert, normal });
      const k = z.kss[ksIndex], kn = e.ks[ksIndex];
      switch (id) {
        case 'stoermeldungen': for (const m of z.meldungen) add('Meldung', m); break;
        case 'manometer':
          if (booster) {
            add('Hochdruck', bar(z.pHD), z.transkritisch ? 'transkritisch, Kennlinie des Reglers' : `Verflüssigung ${grad(z.tc)}`);
            add('Mitteldruck (Sammler)', bar(z.md), '≈ 34 bar (Sollwert 35 bar abs.)');
            add('Saugdruck MT', `${bar(z.pND)} ≙ ${grad(z.te)}`, `Sollwert ${grad(z.teSoll)}`);
            add('Saugdruck LT', `${bar(z.pLT)} ≙ ${grad(-35)}`, 'Sollwert −35 °C');
          } else {
            add('Hochdruck', `${bar(z.pHD)} ≙ ${grad(z.tc)}`, `Außenluft ${grad(e.wetter.tAussen)}: normal etwa ${grad(Math.max(25, e.wetter.tAussen + 10))}`);
            add('Saugdruck', `${bar(z.pND)} ≙ ${grad(z.te)}`, `Sollwert ${grad(z.teSoll)}`);
          }
          add('Saugdruck schwankt', `± ${(z.ndSchwankung).toFixed(1).replace('.', ',')} bar`, '± 0,1 bar');
          break;
        case 'kuehlstellen': z.kss.forEach((x, i) => add(e.ks[i].name, grad(x.ist), `Soll ${grad(e.ks[i].soll)}`)); break;
        case 'schauglas':
          add('Schauglas', z.blasen ? 'Blasen, Flashgas' : 'klar, blasenfrei', 'klar');
          add('Feuchteindikator', z.indikator, 'grün');
          break;
        case 'sammler': add('Füllstand Sammler', `${z.sammler} %`, '30–50 %'); break;
        case 'fluessig': {
          const tVor = (z.tc != null ? z.tc : z.tGK) - z.unterkuehlung;
          if (z.tc != null) add('Verflüssigungstemperatur (aus Hochdruck)', grad(z.tc));
          else add('Gaskühleraustritt', grad(z.tGK), `Außenluft + 3 K = ${grad(e.wetter.tAussen + 3)}`);
          add('Flüssigkeit vor Filtertrockner', grad(tVor));
          if (z.tc != null) add('Unterkühlung', kelvin(z.unterkuehlung), '1–5 K');
          add('Flüssigkeit nach Filtertrockner', grad(tVor - z.dTFilter), z.dTFilter > 2 ? 'Filtergehäuse fühlt sich kalt an' : 'Temperaturdifferenz < 1 K');
          break;
        }
        case 'sauggas': add('Sauggastemperatur', grad(z.te + z.uhVerbund)); add('Überhitzung am Verbund', kelvin(z.uhVerbund), '7–15 K'); break;
        case 'druckgas': z.druckgas.forEach((t, i) => add(`Verdichter ${i + 1}`, z.strom[i] < 1 ? 'steht' : grad(t), i === 0 ? `alle ähnlich, Modell ${grad(z.t2)}` : '')); break;
        case 'strom': z.strom.forEach((a, i) => add(`Verdichter ${i + 1}`, a < 1 ? 'steht' : `${r1(a).toFixed(1).replace('.', ',')} A`, i === 0 ? 'alle laufenden ähnlich' : '')); break;
        case 'hdregler':
          add('Hochdruck Sollwert (Kennlinie)', bar(z.pHDSoll)); add('Hochdruck Istwert', bar(z.pHD));
          add('Öffnung Hochdruckventil', z.hdPlus ? '100 % (Ausgang am Anschlag)' : `${Math.round(40 + (z.pHDSoll % 7) * 3)} %`, 'regelt zwischen 20 und 80 %');
          add('Gaskühleraustritt', grad(z.tGK), `Außenluft + 3 K = ${grad(e.wetter.tAussen + 3)}`);
          add('Mitteldruck Sollwert / Istwert', `${bar(35)} / ${bar(z.md)}`);
          add('Öffnung Flashgas-Bypassventil', z.fgbvAuf === 0 ? '100 % angesteuert' : `${Math.round(30 + (z.md * 10 % 20))} %`);
          break;
        case 'verfluessiger': add('Lamellen', z.lamellen); add('Lüfter', z.luefterText); break;
        case 'regler':
          add('Kühlstelle', kn.name); add('Raumtemperatur', grad(k.ist), `Soll ${grad(kn.soll)}`);
          add('Überhitzung Anzeige', k.pendelt ? 'pendelt im 2-Minuten-Takt zwischen 0,5 und 13 K' : kelvin(k.uhRegler) + (k.schwankt ? ' (springt zwischen 2 und 18 K)' : ''), `Sollwert ${kelvin(k.uhSoll)}`);
          add('Ventilöffnung', k.pendelt ? 'springt zwischen 0 und 100 %' : `${k.oeffnung} %`, '30–70 %');
          add('Regelparameter', `Kp ${k.kp || 4} %/K, Tn ${k.tn || 120} s`, 'Kp 2–6 %/K, Tn 60–200 s');
          break;
        case 'anlege':
          add('Kühlstelle', kn.name); add('Rohr am Verdampferaustritt', grad(z.te + 2 + k.uhWahr));
          add('Überhitzung (gemessen)', kelvin(k.uhWahr), `Regler zeigt ${kelvin(k.uhRegler)}`);
          if (k.fuehlerLose) add('Auffällig', 'Fühler hängt lose neben dem Rohr, Isolierung fehlt; Saugleitung bereift bis zum Verbund');
          break;
        case 'verdampfer': add('Kühlstelle', kn.name); add('Verdampfer', k.verdampfer); break;
        case 'eevtest':
          add('Kühlstelle', kn.name);
          add('Spule / Schrittmotor', k.eev === 'zu' ? 'Wicklung in Ordnung, Motor brummt, Ventil bewegt sich nicht' : 'Wicklung in Ordnung, Schritte hörbar');
          add('Handbetrieb 0 % → 100 %', k.eev === 'zu' ? 'kein Durchfluss: Rohr nach dem Ventil bleibt warm'
            : k.eev === 'offen' ? 'bei 0 % zischt es weiter, Rohr nach dem Ventil vereist: schließt nicht dicht'
            : 'Ventil öffnet und schließt sauber, Temperatur nach dem Ventil folgt sofort', 'dicht bei 0 %, voller Durchfluss bei 100 %');
          break;
      }
      return { id, titel: M.name + (M.ks ? ` – ${kn.name}` : ''), icon: M.icon, min: M.min, zeilen };
    }

    // ==================== Ablauf ====================
    function start(e) { return { e, minuten: BEWERTUNG.anfahrtMin, gemessen: {}, protokoll: [], falsch: [], teile: 0, fertig: false }; }

    /** Messen: kostet einmalig Zeit (Wiederholen ist kostenlos, steht ja schon im Notizblock) */
    function messen(s, id, ksIndex = 0) {
      const M = MESSUNGEN[id]; if (!M || s.fertig) return null;
      const key = M.ks ? `${id}:${ksIndex}` : id;
      if (s.gemessen[key]) return s.gemessen[key];
      const r = messe(s.e, id, ksIndex); if (!r) return null;
      s.minuten += M.min; s.gemessen[key] = r; s.protokoll.push(key);
      return r;
    }

    /** Maßnahme durchführen. Richtig → Einsatz fertig. Falsch → Zeit und Teile weg, die Störung bleibt. */
    function massnahme(s, mid) {
      const M = MASSNAHMEN[mid]; if (!M || s.fertig) return null;
      s.minuten += M.min; s.teile += M.teile;
      const ok = M.loest.includes(s.e.stoerung);
      if (ok) s.fertig = true; else s.falsch.push(mid);
      return { ok, text: ok ? erfolgText(s.e, mid) : fehlText(s.e, mid) };
    }

    function erfolgText(e, mid) {
      const z = e.zustand;
      const t = {
        leck: `Leck an einer Bördelverbindung gefunden, neu gelötet, Druckprobe, ${Math.round(5 + (e.seed % 7))} kg ergänzt. Schauglas klar. F-Gas-Verordnung: Nachkontrolle innerhalb eines Monats.`,
        filter: e.stoerung === 'feuchte' ? 'Filtertrockner getauscht, Feuchteindikator nach einigen Stunden wieder grün. Das Ventil friert nicht mehr zu.' : 'Neuer Filtertrockner, Temperaturdifferenz jetzt 0,2 K. Schauglas klar, die Kühlstellen ziehen runter.',
        absaugen: 'Kältemittel in die Recyclingflasche abgesaugt, bis der Sammler bei 40 % steht. Hochdruck normal, Unterkühlung 3 K.',
        reinigen: `Verflüssiger von innen nach außen mit Wasser und Reiniger gespült. Hochdruck fällt um ${Math.round(z.dTc || z.dTGK)} K Verflüssigung.`,
        luefter: 'Lüftermotor getauscht, alle Lüfter laufen. Hochdruck wieder normal.',
        fuehler: 'Fühler mit Spannband an der 4-Uhr-Position befestigt, Wärmeleitpaste, isoliert. Überhitzung jetzt echt 6 K, kein Klackern mehr.',
        abtau: 'Heizstab mit Unterbrechung gefunden und getauscht, Verdampfer abgetaut. Die Kühlstelle zieht runter.',
        regelung: 'Neutrale Zone auf 1,5 K, Stufenverzögerung auf 60 s. Jetzt 3 Starts pro Stunde statt 18.',
        ventilplatte: `Ventilplatte von Verdichter ${(z.defekt || 1) + 1} getauscht. Druckgastemperatur wieder normal, Stromaufnahme wie die anderen.`,
        hpv: 'Hochdruckventil gereinigt, Spule geprüft. Der Hochdruck folgt wieder der Kennlinie, der COP steigt deutlich.',
        fgbv: 'Flashgas-Bypassventil instand gesetzt. Der Mitteldruck regelt wieder auf 35 bar.',
        eev: e.stoerung === 'eev_zu' ? 'Neues Expansionsventil eingelötet (Schrittmotor war festgefressen), Spule angeschlossen. Überhitzung jetzt 6 K, die Kühlstelle zieht runter.'
          : 'Expansionsventil getauscht: Im alten saß eine Lötperle im Ventilsitz. Das Ventil schließt dicht, Überhitzung 6 K, kein Klackern mehr.',
        eevregler: 'Kp von 25 auf 4 %/K, Tn von 5 auf 120 s. Die Überhitzung liegt ruhig bei 6 K, die Kühlstelle hält ihre Temperatur.'
      };
      return t[mid] || 'Behoben.';
    }

    function fehlText(e, mid) {
      const t = {
        nachfuellen: e.stoerung === 'mangel' ? 'Nur nachfüllen ist verboten: Die F-Gas-Verordnung verlangt, ein Leck unverzüglich zu reparieren. Der Kunde ruft in zwei Wochen wieder an.'
          : e.stoerung === 'filter' ? 'Mehr Kältemittel hilft nicht: Die Blasen entstehen erst am verstopften Filter. Jetzt ist die Anlage auch noch überfüllt.' : 'Am Kältemittel lag es nicht. Jetzt ist eher zu viel drin.',
        eev: 'Das neue Expansionsventil ändert nichts. Das Ventil war nicht schuld, es hat nur auf das reagiert, was es gemessen hat.'
      };
      return t[mid] || 'Das war es nicht – die Störung besteht weiter.';
    }

    // ==================== Bewertung ====================
    /** Kürzester aussagekräftiger Messweg (ohne Anfahrt) */
    function zielMin(e) { return STOERUNGEN[e.stoerung].beweis.reduce((s, id) => s + MESSUNGEN[id].min, 0); }
    function messMin(s) { return s.protokoll.reduce((x, key) => x + MESSUNGEN[key.split(':')[0]].min, 0); }

    function bewerte(s) {
      const ziel = zielMin(s.e), gemessen = messMin(s);
      const eff = klemm((ziel + 3) / Math.max(gemessen, 1), 0, 1);
      const punkte = s.fertig ? Math.max(0, Math.round(35 + 65 * Math.pow(eff, 0.8)) - BEWERTUNG.falschPunkte * s.falsch.length) : 0;
      const n = punkte >= 95 ? '1+' : punkte >= 87 ? '1' : punkte >= 75 ? '2' : punkte >= 60 ? '3' : punkte >= 45 ? '4' : punkte >= 30 ? '5' : '6';
      const text = { '1+': 'Spürnase! Gezielt gemessen, sofort richtig.', '1': 'Sehr gut – schnell und sicher.', '2': 'Gut – ein paar Messungen zu viel.', '3': 'Befriedigend – du hast gesucht.', '4': 'Ausreichend – teuer für den Kunden.', '5': 'Mangelhaft – Teile auf Verdacht getauscht.', '6': 'Ungenügend.' }[n];
      return { punkte, note: n, text, zielMin: ziel, messMin: gemessen, minuten: s.minuten, falsch: s.falsch.length, teile: s.teile, stoerung: s.e.stoerung };
    }

    /** Maßnahmen, die bei dieser Anlage angeboten werden */
    function massnahmenFuer(e) { return Object.keys(MASSNAHMEN).filter(m => !MASSNAHMEN[m].nur || MASSNAHMEN[m].nur === e.art); }
    function messungenFuer(e) { return Object.keys(MESSUNGEN).filter(m => !MESSUNGEN[m].nur || MESSUNGEN[m].nur === e.art); }

    return { einsatz, messe, start, messen, massnahme, bewerte, zielMin, messMin, massnahmenFuer, messungenFuer };
  }

  G.service = { erstelle, STOERUNGEN, ERKLAERUNG, MESSUNGEN, MASSNAHMEN, WETTER, BEWERTUNG };
})(typeof globalThis !== 'undefined' ? globalThis : this);
