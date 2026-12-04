import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';

const root = new URL('../', import.meta.url);
const ctx = createContext({ console, Math, JSON });
for (const f of ['data/physik.js', 'data/kreisprozess.js', 'src/physik.js', 'src/kreisprozess.js', 'src/maschinenraum.js', 'src/inbetriebnahme.js', 'src/netz.js', 'src/referenz.js', 'src/welt.js', 'src/wissen.js', 'src/profil.js', 'src/spiel.js'])
  runInContext(readFileSync(new URL(f, root), 'utf8'), ctx, { filename: f });
const G = ctx.RRGame;
const KP = G.kreisprozess.erstelle(ctx.RohrKreisprozessDaten);
const MR = G.maschinenraum.erstelle(KP), MB = G.maschinenraum.erstelleBooster(KP), I = G.inbetriebnahme.erstelle(KP);
const einsatz = seed => { const a = G.maschinenraum.zufallsAuftrag(seed); return I.einsatz(a, (a.art === 'booster' ? MB : MR).referenz(a).design, seed); };
const physik = G.erstellePhysik(ctx.RohrPhysikDaten);

test('Einsatz: reproduzierbar, Typenschilder, Verdichterstufen', () => {
  for (const seed of [10, 13, 7]) {
    const a = einsatz(seed), b = einsatz(seed);
    assert.equal(JSON.stringify(a.leck), JSON.stringify(b.leck));
    assert.equal(a.psMin, Math.min(...a.schilder.map(s => s.ps)));
    assert.ok(a.regel.stufen.length >= 2 && a.regel.stufen.every(s => s.kW > 0));
    assert.ok(a.straenge.length >= 5 && a.straenge.every(s => s.stellen.length >= 3));
    const kap = a.regel.stufen.reduce((s, x) => s + x.kW * (x.fu ? 1.4 : 1), 0);
    assert.ok(kap > a.q * 0.9, `Verdichter schaffen die Last (${kap.toFixed(1)} kW für ${a.q} kW)`);
  }
});

test('Dichtheitsprüfung: Gasgesetz mit Absolutdruck, Leck nur mit Temperaturkorrektur sicher erkennbar', () => {
  const e = einsatz(10);
  const h = I.haltezeit(e, 40);
  // dichte Anlage: p_abs / T konstant
  const erw = (40 + 1.013) * (e.tEnde + 273.15) / (e.tStart + 273.15) - 1.013;
  assert.ok(Math.abs(h.erwartet - erw) < 0.01);
  if (e.leck) assert.ok(h.pEnde < h.erwartet - 0.2, 'Leck erkennbar');
  // ohne Leck stimmt die Erwartung
  const dicht = { ...e, leck: null };
  assert.ok(Math.abs(I.haltezeit(dicht, 40).pEnde - I.haltezeit(dicht, 40).erwartet) < 0.011);
  // Prüfdruck über PS ist ein Fehler
  assert.ok(I.pruefdruckGuete(e, e.psMin + 1).ueber);
  assert.equal(I.pruefdruckGuete(e, e.psMin * 0.95).wert, 1);
  // Halteprüfung mit abgesperrten Strängen
  if (e.leck && e.leck.s > 0) {
    assert.equal(I.halteAbschnitt(e, [e.leck.s]), false);
    assert.equal(I.halteAbschnitt(e, []), true);
  }
  const ok = I.bewerteDruckprobe(e, { gas: 'stickstoff', pTest: e.psMin * 0.95, entscheidung: 'suchen', minuten: I.lecksuchZielMin(e), gefunden: !!e.leck });
  assert.equal(ok.punkte, 100);
  const schlecht = I.bewerteDruckprobe(e, { gas: 'luft', sauerstoff: true, pTest: e.psMin * 0.95, entscheidung: 'dicht', minuten: 0, gefunden: false });
  assert.ok(schlecht.punkte <= 20 && schlecht.fehler.length >= 2);
});

test('Evakuieren: Leitwert der Schläuche entscheidet, Feuchte hält den Druck beim Wasserdampfdruck', () => {
  const gut = { pumpe: 'gross', schlauch: 'vakuum', kerneRaus: true, zweiseitig: true }, schlecht = { pumpe: 'klein', schlauch: 'normal', kerneRaus: false, zweiseitig: false };
  // bei 1 mbar ist der Schlauch das Nadelöhr
  assert.ok(I.saugvermoegen(gut, 1) > 15 * I.saugvermoegen(schlecht, 1));
  assert.ok(Math.abs(I.pWasser(18) - 20.6) < 0.3 && Math.abs(I.pWasser(35) - 56.2) < 0.6);
  const e = { ...einsatz(10), schlauchLeck: false };
  assert.ok(e.nass && e.wasserFrei > 0);
  const z = I.evakuierStart(e, schlecht);
  I.evakuiere(e, z, 40);
  assert.ok(Math.abs(z.p - I.pWasser(e.tRaum)) < 0.5, `Plateau beim Wasserdampfdruck (${z.p})`);
  // mit Heizen schneller trocken
  const zeit = heiz => { const y = I.evakuierStart(e, schlecht); if (heiz) I.heizen(y); let n = 0; while (y.p > 1 && n++ < 300) I.evakuiere(e, y, 5); return y.t; };
  assert.ok(zeit(true) < zeit(false));
  // Haltetest: Leck steigt linear, Restfeuchte flacht ab
  const z2 = I.evakuierStart(e, gut); let n = 0; while (z2.p > 1 && n++ < 300) I.evakuiere(e, z2, 5);
  const t = I.haltetest(e, JSON.parse(JSON.stringify(z2)));
  assert.ok(['ok', 'feuchte'].includes(t.ursache));
  const mitLeck = I.haltetest({ ...e, wasserGebunden: 0 }, { ...JSON.parse(JSON.stringify(z2)), wGeb: 0, leckUebersehen: true });
  assert.equal(mitLeck.ursache, 'leck');
  const v = mitLeck.verlauf; assert.ok(Math.abs((v[30][1] - v[20][1]) - (v[10][1] - v[0][1])) < 0.05, 'Leck: gleichmäßiger Anstieg');
  assert.ok(I.evakuierZielMin(e) > 30);
});

test('Befüllen: Tripelpunkt bei CO₂, zeotropes R448A flüssig, Sammlerstand', () => {
  const co2 = einsatz(10);
  assert.equal(co2.medium, 'R744');
  let z = I.fuellStart(co2);
  let r = I.fuelle(co2, z, { phase: 'fluessig', anschluss: 'fluessig', kg: 5 });
  assert.equal(r.ereignis, 'trockeneis');
  z = I.fuellStart(co2);
  for (let i = 0; i < 8 && I.druckStillstand(co2, z) < 6; i++) I.fuelle(co2, z, { phase: 'gas', anschluss: 'fluessig', kg: 1 });
  assert.ok(I.druckStillstand(co2, z) > G.inbetriebnahme.ANNAHMEN.tripelBar);
  r = I.fuelle(co2, z, { phase: 'fluessig', anschluss: 'fluessig', kg: 5 });
  assert.ok(!r.ereignis);
  assert.ok(I.druckStillstand(co2, z) > 40, 'mit Flüssigkeit: Sättigungsdruck bei Raumtemperatur');
  while (z.kg < co2.fuellSoll) I.fuelle(co2, z, { phase: 'fluessig', anschluss: 'fluessig', kg: 5 });
  assert.ok(I.starte(co2, z).ok);
  for (let i = 0; i < 6; i++) I.warte(co2, z);
  const b = I.bewerteFuellung(co2, z);
  assert.ok(b.sammler >= 30 && b.sammler <= 60, `Sammler ${b.sammler}`);
  assert.equal(b.fehler.length, 0);
  // R448A gasförmig: Fraktionierung
  let seed = 1, tk; do { tk = G.maschinenraum.zufallsAuftrag(seed++); } while (tk.medium !== 'R448A');
  const e = I.einsatz(tk, MR.referenz(tk).design, seed);
  const z2 = I.fuellStart(e);
  assert.equal(I.fuelle(e, z2, { phase: 'gas', anschluss: 'saug', kg: 1 }).ereignis, 'fraktion');
  // Flüssigkeit in die Saugseite bei laufendem Verbund
  const z3 = I.fuellStart(e); z3.kg = e.fuellPlan; z3.laeuft = true;
  I.fuelle(e, z3, { phase: 'fluessig', anschluss: 'saug', kg: 1 });
  assert.ok(z3.schlag);
  const f = I.fgasPflichten(e, 80);
  assert.ok(Math.abs(f.tCO2e - 80 * 1387 / 1000) < 0.5 && f.intervall === 6);
});

test('Einregeln: Planungsbüro schlägt die Werkseinstellung, Überhitzung unter MSS wird nass', () => {
  const e = einsatz(13);
  const ref = I.saugdruckReferenz(e), werk = I.saugdruckSim(e, I.werkseinstellung(e));
  assert.ok(ref.ergebnis.kosten < werk.kosten * 0.5);
  assert.equal(I.bewerteSaugdruck(ref.ergebnis, ref), 100);
  assert.ok(I.bewerteSaugdruck(werk, ref) < 30);
  assert.ok(ref.ergebnis.ware < 1 && ref.ergebnis.lp === 0 && ref.ergebnis.startsMaxH <= 8);
  // höherer Sollwert spart Strom
  const p = { ...ref.par };
  assert.ok(I.saugdruckSim(e, { ...p, sp: p.sp - 2 }).energie > ref.ergebnis.energie);
  const zuTief = I.ueberhitzungSim(e, { sp: 2, kp: 4, tn: 80 }), gut = I.ueberhitzungSim(e, { sp: 6, kp: 4, tn: 80 }), traege = I.ueberhitzungSim(e, { sp: 10, kp: 2, tn: 200 });
  assert.ok(zuTief.nassEreignisse > 5 && gut.nassEreignisse <= 2);
  assert.ok(gut.punkte > zuTief.punkte && gut.punkte > traege.punkte);
  const ru = I.ueberhitzungReferenz(e);
  assert.ok(I.bewerteUeberhitzung(ru, ru) === 100 && I.bewerteUeberhitzung(zuTief, ru) < 50);
});

test('Hochdruck-Kennlinie: Optimum bei etwa 2,6 bar/K, zu tief bricht ein', () => {
  const e = einsatz(10);
  const opt = I.HD_PUNKTE.map(h => I.hochdruckPunkt(e, h.tGK, null).pHD);
  assert.ok(opt[0] > 76 && opt[0] < 86 && opt[2] > 92 && opt[2] < 104, opt.join('/'));
  assert.ok(I.bewerteHochdruck(e, opt).wert >= 99);
  assert.ok(I.bewerteHochdruck(e, [76, 76, 76]).wert < 30);
  assert.ok(I.bewerteHochdruck(e, [110, 110, 110]).wert < I.bewerteHochdruck(e, [85, 90, 97]).wert);
});

test('Gesamtnote, Rangpunkte und Erfolge der Inbetriebnahme', () => {
  assert.equal(I.gesamt({ druckprobe: 100, vakuum: 100, fuellung: 100, einregeln: 100 }).note, '1+');
  assert.equal(I.gesamt({ druckprobe: 50, vakuum: 50, fuellung: 50, einregeln: 50 }).note, '4');
  const p = G.profil.normalisiere(null);
  const r = G.profil.verbucheInbetriebnahme(p, { seed: 5, note: '1+', punkte: { druckprobe: 100, vakuum: 95, fuellung: 90, einregeln: 96 }, art: 'booster', leckGefunden: true, halte: 3, straenge: 8, co2: true });
  assert.equal(r.punkte, 5);
  for (const id of ['inbetriebnehmer', 'leckjaeger', 'tripelpunkt', 'trocken', 'regelkuenstler', 'abnahme_1plus']) assert.ok(p.erfolge[id], id);
  assert.equal(G.profil.verbucheInbetriebnahme(p, { seed: 5, note: '1+', punkte: {}, art: 'booster' }).punkte, 0, 'je Einsatz einmal');
  for (const id of ['druckprobe', 'lecksuche', 'evakuieren', 'feuchte', 'tripelpunkt', 'zeotrop', 'sammler', 'neutrale_zone', 'pi_regler', 'mss', 'hochdruck_kennlinie']) assert.ok(G.wissen.nachId[id], id);
});

test('Inbetriebnahme im Endlos-Markt: offen nach Umbau, Prämie einmal', () => {
  const sp = G.spiel.erstelle(physik, G.welt.neuesSpiel(7));
  const s = sp.state;
  for (let w = 1; w <= 3; w++) {
    sp.starteBauabschnitt();
    s.rohre = JSON.parse(JSON.stringify({ NK: {}, TK: {}, ...s.referenz.rohre }));
    for (const [k, st] of Object.entries(s.referenz.steig)) { s.verbunde[k].steigGi = st.verbund; for (const q of s.kuehlstellen) if (q.id in st.ks) q.steigGi = st.ks[q.id]; }
    sp.geaendert();
    if (w < 3) sp.quartal();
  }
  assert.ok(sp.mrFrei());
  const sl = s.co2 ? 'BOOSTER' : 'NK';
  assert.ok(sp.ibnOffen(sl));
  const x = sp.eingebaut(sl);
  assert.ok(x.design && x.auftrag);
  const e = I.einsatz(x.auftrag, x.design, 42);
  assert.ok(e.regel.stufen.length >= 2);
  const g0 = s.geld, p = sp.ibnAbschluss(sl, 90, '1');
  assert.equal(p, 1000); assert.equal(s.geld, g0 + 1000);
  assert.equal(sp.ibnOffen(sl), false);
  assert.equal(sp.ibnAbschluss(sl, 90, '1'), 0, 'nur einmal');
});

test('Planungsbüro findet auch für große Booster-Märkte eine Auslegung', () => {
  for (const seed of [655527971, 25566190, 924374295]) {
    const a = G.maschinenraum.zufallsAuftrag(seed);
    const r = MB.referenz(a);
    assert.ok(r.design && r.bewertung.gueltig, `Seed ${seed}`);
  }
});

test('Leitstand: Schritt-Simulation entspricht dem Probelauf, Regler wirken live', () => {
  const e = einsatz(13), par = I.werkseinstellung(e);
  const st = I.saugdruckStart(e, { ...par });
  while (st.s < st.dauer) st.schritt();
  assert.equal(st.ergebnis().kosten, I.saugdruckSim(e, { ...par }).kosten);
  const z = st.zustand();
  assert.equal(z.an.length, e.regel.stufen.length); assert.ok(Number.isFinite(z.t0) && z.kuehlstellen.length > 0);
  // Sollwert im laufenden Betrieb anheben: der Saugdruck folgt
  const live = { ...par, sp: e.teV, nz: 1, delay: 60 }, l = I.saugdruckStart(e, live);
  l.lauf(10 * 3600); live.sp = e.teV + 4; l.lauf(14 * 3600);
  const mittel = a => a.reduce((s, x) => s + x, 0) / a.length;
  const vorher = mittel(l.verlauf.filter(p => p[0] > 8 && p[0] < 10).map(p => p[1])), nachher = mittel(l.verlauf.filter(p => p[0] > 12 && p[0] < 14).map(p => p[1]));
  assert.ok(nachher - vorher > 2.5, `${vorher.toFixed(2)} → ${nachher.toFixed(2)}`);
  const u = I.ueberhitzungStart(e, { sp: 6, kp: 4, tn: 80 }); u.lauf(u.dauer);
  assert.equal(u.ergebnis().punkte, I.ueberhitzungSim(e, { sp: 6, kp: 4, tn: 80 }).punkte);
});

test('Expansionsventil-Größe: zu klein steht am Anschlag, zu groß am Sitz, passend ist am besten', () => {
  const e = einsatz(21), A = G.inbetriebnahme.ANNAHMEN;
  assert.ok(A.ventilKap.includes(e.ventilKap));
  const best = kap => { let b = null; for (const sp of [5, 6]) for (const kp of [4, 10, 16]) for (const tn of [40, 200]) { const r = I.ueberhitzungSim(e, { sp, kp, tn, kap }); if (!b || r.punkte > b.punkte) b = r; } return b; };
  const klein = best(80), passt = best(130), gross = best(350);
  assert.ok(klein.anschlagAnteil > 0.1, `Anschlag ${klein.anschlagAnteil}`);
  assert.ok(gross.sitzAnteil > 0.15, `Sitz ${gross.sitzAnteil}`);
  assert.ok(passt.punkte > klein.punkte + 5 && passt.punkte > gross.punkte + 3, `${klein.punkte} / ${passt.punkte} / ${gross.punkte}`);
  const ref = I.ueberhitzungReferenz(e);
  assert.ok([130, 200].includes(ref.par.kap), `Planungsbüro wählt ${ref.par.kap}`);
});

test('Einregeln 0.9.4: Abtau-Staffelung, Lüfterregelung und Mitteldruck', () => {
  // gleichzeitiges Abtauen: Heizstäbe aller Möbel zusammen → deutlich höhere Lastspitze
  const e = einsatz(1), basis = { sp: e.teV + 2, nz: 1.5, delay: 90, kp: 25, tn: 120 };
  const gleich = I.saugdruckSim(e, { ...basis, staffel: 0 }, { dt: 5 }), versetzt = I.saugdruckSim(e, { ...basis, staffel: 2 }, { dt: 5 });
  assert.ok(new Set(gleich.gruppenAbtau).size === 1 && new Set(versetzt.gruppenAbtau).size === versetzt.gruppenAbtau.length);
  assert.ok(gleich.spitze > versetzt.spitze * 1.4 && gleich.kosten > versetzt.kosten);
  assert.equal(I.werkseinstellung(e).staffel, 0);
  // Booster: Mitteldruck zu tief → MT-Expansionsventile ohne Druckgefälle, zu hoch → Sicherheitsventil bzw. HD-Ventil im Winter
  const ref = I.rueckkuehlungReferenz(e);
  assert.ok(ref.mangelH === 0 && !ref.svProblem && ref.par.pMD >= 31 && ref.par.pMD <= 40);
  assert.ok(I.rueckkuehlung(e, { dT: 5, pMD: 30 }).mangelH > 0);
  assert.ok(I.rueckkuehlung(e, { dT: 5, pMD: 42 }).svProblem);
  assert.equal(I.bewerteRueckkuehlung(e, ref.par, ref).wert, 100);
  // Lüfter: zu kleiner Abstand kostet Lüfterstrom, zu großer Verdichterstrom
  const klein = I.rueckkuehlung(e, { ...ref.par, dT: 2 }), gross = I.rueckkuehlung(e, { ...ref.par, dT: 15 });
  assert.ok(klein.energie > ref.energie && gross.energie > ref.energie);
  assert.ok(klein.punkte.at(-1).luefter > gross.punkte.at(-1).luefter);
  // Verbund R513A: Mindest-Verflüssigung zu tief → Expansionsventile hungern im Winter
  const v = einsatz(2), rv = I.rueckkuehlungReferenz(v);
  assert.equal(v.medium, 'R513A');
  assert.ok(I.rueckkuehlung(v, { dT: 6, tcMin: 20 }).punkte[0].probleme.includes('eev') && rv.par.tcMin > 20);
});
