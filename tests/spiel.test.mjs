import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';

const root = new URL('../', import.meta.url);
const ctx = createContext({ console, Math, JSON });
for (const f of ['data/physik.js', 'data/kreisprozess.js', 'src/physik.js', 'src/kreisprozess.js', 'src/maschinenraum.js', 'src/netz.js', 'src/referenz.js', 'src/welt.js', 'src/kampagne.js', 'src/wissen.js', 'src/profil.js', 'src/spiel.js'])
  runInContext(readFileSync(new URL(f, root), 'utf8'), ctx, { filename: f });
const G = ctx.RRGame;
const physik = G.erstellePhysik(ctx.RohrPhysikDaten);
const N = G.netz;
const gi = label => physik.groessen('R513A-NK').findIndex(g => g.id.startsWith(`${label}x`));

function testWelt() {
  const s = G.welt.neuesSpiel(1);
  G.welt.baueStufe(s.welt, 0);
  s.welle = 1;
  s.verbunde.NK = { x: 1, y: 1, steigGi: null, kreis: 'NK' };
  return s;
}
const ks = (s, id, x, y, kW, extra = {}) => { const k = { id, typ: 'regal', kreis: 'NK', name: id, icon: '🥛', x, y, kW, nachtFaktor: 0.5, ug: false, steigGi: null, ...extra }; s.kuehlstellen.push(k); return k; };
const leg = (s, kreis, pfad, g) => { for (let i = 1; i < pfad.length; i++) s.rohre[kreis][N.kante(N.xy(...pfad[i - 1]), N.xy(...pfad[i]))] = g; };
const gerade = (x0, y0, x1, y1) => { const p = []; const dx = Math.sign(x1 - x0), dy = Math.sign(y1 - y0); let x = x0, y = y0; p.push([x, y]); while (x !== x1 || y !== y1) { if (x !== x1) x += dx; else y += dy; p.push([x, y]); } return p; };

test('Physiktabellen aus RohrRunner sind plausibel und monoton', () => {
  for (const tk of ['R513A-NK', 'R448A-TK', 'R744-NK', 'R744-TK']) {
    const n = physik.groessen(tk).length;
    for (let i = 1; i < n; i++) {
      assert.ok(physik.verlustK(tk, i, 10, 100) < physik.verlustK(tk, i - 1, 10, 100), `${tk} Verlust fällt mit Durchmesser`);
      assert.ok(physik.geschwindigkeit(tk, i, 10) < physik.geschwindigkeit(tk, i - 1, 10));
    }
    assert.ok(physik.verlustK(tk, 3, 8, 100) < physik.verlustK(tk, 3, 16, 100));
  }
  const v22 = physik.geschwindigkeit('R513A-NK', gi('22'), 10);
  assert.ok(v22 > 6 && v22 < 25, `22 mm bei 10 kW R513A: ${v22} m/s`);
  // TK-Sauggas ist dünner: gleiche Leistung → höhere Geschwindigkeit
  assert.ok(physik.geschwindigkeit('R448A-TK', gi('22'), 5) > 1.5 * physik.geschwindigkeit('R513A-NK', gi('22'), 5));
  // CO₂: sehr dichtes Sauggas – ein 5/8"-Rohr (di 14 mm) schafft 10 kW mit weniger Verlust als 22 mm R513A
  assert.equal(physik.serieVon('R744-NK'), 'k65');
  assert.equal(physik.groessen('R744-NK')[2].zoll, '5/8');
  assert.ok(physik.verlustK('R744-NK', 2, 10, 100) < physik.verlustK('R513A-NK', gi('22'), 10, 100));
  // Ölrückführung: CO₂ braucht weniger Mindestgeschwindigkeit als HFKW/HFO
  assert.equal(physik.vMinSteig('R513A-NK'), 7);
  assert.equal(physik.vMinSteig('R448A-TK'), 7);
  assert.ok(physik.vMinSteig('R744-NK') >= 3 && physik.vMinSteig('R744-NK') < physik.vMinSteig('R744-TK') && physik.vMinSteig('R744-TK') < 7);
});

test('Netzregeln: kein Ring, kein Kreuzstück, ein Anschluss je Kühlstelle', () => {
  const s = testWelt();
  ks(s, 'a', 8, 1, 5);
  leg(s, 'NK', gerade(1, 1, 8, 1), 3);
  assert.match(N.pruefeNeueKante(s, 'NK', N.xy(7, 1), N.xy(8, 1)) || '', /schon ein Rohr/);
  assert.match(N.pruefeNeueKante(s, 'NK', N.xy(8, 1), N.xy(8, 2)) || '', /genau einen Sauganschluss/);
  leg(s, 'NK', gerade(5, 1, 5, 3), 2);
  leg(s, 'NK', [[5, 3], [6, 3], [6, 2]], 2);
  assert.match(N.pruefeNeueKante(s, 'NK', N.xy(6, 2), N.xy(6, 1)) || '', /Ring/);
  leg(s, 'NK', [[4, 0], [4, 1]], 2);
  assert.match(N.pruefeNeueKante(s, 'NK', N.xy(4, 2), N.xy(4, 1)) || '', /Kreuzstück/);
  assert.equal(N.pruefeNeueKante(s, 'NK', N.xy(7, 1), N.xy(7, 2)), null);
});

test('Analyse: Lasten, T-Stück, Totleitung und Steigleitung', () => {
  const s = testWelt();
  ks(s, 'a', 10, 1, 6); ks(s, 'b', 7, 6, 3, { ug: true, nachtFaktor: 0.85 });
  leg(s, 'NK', gerade(1, 1, 10, 1), gi('35'));
  leg(s, 'NK', gerade(7, 1, 7, 6), gi('15'));
  const e = N.analysiereKreis(s, 'NK', physik);
  assert.equal(e.probleme.filter(p => p.art === 'offen').length, 0);
  assert.equal(e.zellen[N.xy(7, 1)], 't');
  const stamm = e.kanten[N.kante(N.xy(1, 1), N.xy(2, 1))];
  assert.equal(stamm.kW, 9);
  assert.equal(stamm.kWNacht, 6 * 0.5 + 3 * 0.85);
  assert.equal(e.steig.length, 2);
  assert.ok(e.kuehlstellen.a.dK > 0 && e.kuehlstellen.b.dK > 0);
  // Hauptsteigleitung in 35 mm bei ~5,6 kW Nachtlast reißt kein Öl mehr mit, reduziert schon
  const stVerbund = e.steig.find(x => x.quelle === 'verbund');
  assert.equal(stVerbund.oelOk, false);
  s.verbunde.NK.steigGi = gi('18');
  const e2 = N.analysiereKreis(s, 'NK', physik);
  assert.equal(e2.steig.find(x => x.quelle === 'verbund').oelOk, true);
  // Totleitung erkennen
  leg(s, 'NK', [[4, 1], [4, 2], [4, 3]], 1);
  assert.ok(N.analysiereKreis(s, 'NK', physik).probleme.some(p => p.art === 'totleitung'));
});

test('Kosten: Tausch kostet nur die Differenz, Rückbau schreibt den vollen Wert gut', () => {
  const sp = G.spiel.erstelle(physik, G.welt.neuesSpiel(5));
  sp.starteBauabschnitt();
  const s = sp.state, pfad = [];
  for (let x = 1; x <= 12; x++) pfad.push(N.xy(x, 1));
  const g0 = s.geld;
  assert.ok(sp.verlege('NK', pfad, gi('22')).ok);
  const wert22 = sp.materialwert();
  assert.ok(Math.abs(g0 - s.geld - wert22) < 1e-6, 'Verlegen kostet den Materialwert');
  assert.ok([...N.kostenPositionen(s, physik).keys()].some(k => k.includes('|bs|')), 'Durchbruch durch die Brandschutzwand');
  // Tausch 22 → 28 mm: genau die Differenz der Netzwerte
  let g1 = s.geld;
  const r = sp.dimensioniereStrecke('NK', N.kante(pfad[5], pfad[6]), gi('28'));
  assert.ok(r.ok);
  const wert28 = sp.materialwert();
  assert.ok(Math.abs((g1 - s.geld) - (wert28 - wert22)) < 1e-6, 'Tausch = neu − alt');
  assert.ok(r.kosten.alt > 0 && r.kosten.neu > r.kosten.alt);
  // Zurück auf 22 mm: Gutschrift in gleicher Höhe
  g1 = s.geld;
  sp.dimensioniereStrecke('NK', N.kante(pfad[5], pfad[6]), gi('22'));
  assert.ok(Math.abs((s.geld - g1) - (wert28 - wert22)) < 1e-6, 'Verkleinern bringt die Differenz zurück');
  // Rückbau und erneutes Verlegen sind kostenneutral (kein doppelter Brandschutz)
  const vorRueckbau = s.geld;
  sp.entferneStrecke('NK', N.kante(pfad[5], pfad[6]));
  assert.ok(Math.abs(s.geld - vorRueckbau - wert22) < 1e-6, 'voller Wert zurück');
  sp.verlege('NK', pfad, gi('22'));
  assert.ok(Math.abs(s.geld - vorRueckbau) < 1e-6, 'gleiches Netz, gleicher Kontostand');
  // Kontostand = Start − Netzwert, egal wie oft umgebaut wurde
  assert.ok(Math.abs(g0 - s.geld - sp.materialwert()) < 1e-6);
});

test('Steigleitung ist ein eigenes Bauteil, auch als Doppelsteigleitung', () => {
  const s = testWelt();
  ks(s, 'a', 10, 1, 9, { nachtFaktor: 0.4 });
  leg(s, 'NK', gerade(1, 1, 10, 1), gi('28'));
  const v = s.verbunde.NK;
  // einfache Steigleitung in voller Größe: nachts zu langsam
  let e = N.analysiereKreis(s, 'NK', physik), st = e.steig[0];
  assert.equal(st.gi, gi('28'));
  assert.equal(st.oelOk, false);
  assert.match(e.probleme.find(p => p.art === 'oel').text, /am NK-Verbund/);
  // Die waagerechte Strecke bleibt 28 mm, nur die Steigleitung wird kleiner
  v.steigGi = gi('15');
  e = N.analysiereKreis(s, 'NK', physik); st = e.steig[0];
  assert.equal(st.oelOk, true);
  const kante1 = e.kanten[N.kante(N.xy(1, 1), N.xy(2, 1))];
  assert.equal(kante1.gi, gi('28'));
  // Doppelsteigleitung: nachts nur das kleine Rohr, tagsüber beide → weniger Druckverlust
  const einfach = N.steigWerte(physik, 'R513A-NK', 9, 3.6, 4, gi('15'), null);
  const doppel = N.steigWerte(physik, 'R513A-NK', 9, 3.6, 4, gi('15'), gi('22'));
  assert.equal(doppel.vNacht, einfach.vNacht);
  assert.ok(doppel.dK < einfach.dK, 'tagsüber teilen sich beide Rohre den Strom');
  assert.ok(doppel.vGross > 0 && doppel.v < einfach.v);
  // Analyse und Kosten übernehmen die Doppelsteigleitung
  v.steigGi = gi('15'); v.steigGi2 = gi('22');
  e = N.analysiereKreis(s, 'NK', physik); st = e.steig[0];
  assert.equal(st.doppel, true);
  assert.equal(st.gi2, gi('22'));
  const pos = [...N.kostenPositionen(s, physik).values()].find(p => p.text.startsWith('Doppelsteigleitung'));
  assert.ok(pos && pos.wert > N.steigKosten(gi('22'), null, gi('28'), 4));
  // zweites Rohr darf nicht größer als die waagerechte Strecke werden
  v.steigGi2 = gi('42');
  assert.equal(N.analysiereKreis(s, 'NK', physik).steig[0].gi2, gi('28'));
});

test('Bauabschnitt neu starten setzt Netz und Kontostand zurück, frühere Abschnitte bleiben', () => {
  const sp = G.spiel.erstelle(physik, G.welt.neuesSpiel(5));
  sp.starteBauabschnitt();
  const s = sp.state, pfad = []; for (let x = 1; x <= 12; x++) pfad.push(N.xy(x, 1));
  sp.verlege('NK', pfad, gi('22'));
  sp.quartal();
  sp.starteBauabschnitt();
  const geldStart = s.geld, rohreStart = JSON.stringify(s.rohre);
  assert.ok(sp.kannNeuStarten());
  sp.dimensioniereStrecke('NK', N.kante(pfad[0], pfad[1]), gi('35'));
  sp.setzeSteig(s.verbunde.NK, gi('15'), gi('22'));
  sp.verlege('NK', [N.xy(8, 1), N.xy(8, 2), N.xy(8, 3)], gi('12'));
  assert.notEqual(JSON.stringify(s.rohre), rohreStart);
  assert.ok(sp.neuStarten());
  assert.equal(s.geld, geldStart);
  assert.equal(JSON.stringify(s.rohre), rohreStart);
  assert.equal(s.verbunde.NK.steigGi2, null);
  assert.equal(sp.kannRueckgaengig(), false);
  // zweimal hintereinander geht auch
  sp.verlege('NK', [N.xy(8, 1), N.xy(8, 2)], gi('12'));
  assert.ok(sp.neuStarten());
  assert.equal(JSON.stringify(s.rohre), rohreStart);
});

test('Planungsbüro löst die ersten Bauabschnitte ohne harte Probleme', () => {
  const sp = G.spiel.erstelle(physik, G.welt.neuesSpiel(4242));
  for (let w = 1; w <= 9; w++) {
    sp.starteBauabschnitt();
    const s = sp.state;
    assert.ok(s.refKosten > 0);
    const ref = G.referenz.referenz(s, physik);
    assert.equal(ref.gueltig, true, `Bauabschnitt ${w}: Referenz gültig`);
  }
});

test('Wer wie das Planungsbüro baut, verdient Geld und bekommt eine Eins', () => {
  for (const seed of [7, 99, 2026]) {
    const sp = G.spiel.erstelle(physik, G.welt.neuesSpiel(seed));
    let alt = 0, startGeld = 0;
    for (let w = 1; w <= 14; w++) {
      const start = sp.starteBauabschnitt();
      const s = sp.state, zuwachs = start.umstieg ? s.refKosten : s.refKosten - alt;
      alt = s.refKosten;
      s.rohre = JSON.parse(JSON.stringify({ NK: {}, TK: {}, ...s.referenz.rohre }));
      for (const [kreis, st] of Object.entries(s.referenz.steig)) {
        s.verbunde[kreis].steigGi = st.verbund;
        for (const k of s.kuehlstellen) if (k.id in st.ks) k.steigGi = st.ks[k.id];
      }
      s.geld -= zuwachs; // das Material bezahlen
      sp.geaendert();
      const b = sp.quartal();
      assert.equal(b.ende, null, `Seed ${seed}, Abschnitt ${w}: ${b.ende}`);
      assert.match(b.note.note, /^1\+?$/, `Seed ${seed}, Abschnitt ${w}: Note ${b.note.note} (${b.probleme.map(p => p.text).join('; ')})`);
      if (w === 1) startGeld = s.geld;
    }
    assert.ok(sp.state.geld > startGeld, 'Planungsbüro-Bauweise wächst im Geld');
    assert.ok(sp.state.kuehlstellen.length >= 14, 'Markt wächst');
    assert.ok(sp.state.verbunde.TK, 'TK-Kreis kommt dazu');
  }
});

test('Wer 60 % zu viel Material verbaut, geht pleite', () => {
  const sp = G.spiel.erstelle(physik, G.welt.neuesSpiel(7));
  let alt = 0, ende = null;
  for (let w = 1; w <= 24 && !ende; w++) {
    const start = sp.starteBauabschnitt();
    const s = sp.state, zuwachs = start.umstieg ? s.refKosten : s.refKosten - alt;
    alt = s.refKosten;
    s.rohre = JSON.parse(JSON.stringify({ NK: {}, TK: {}, ...s.referenz.rohre }));
    for (const [kreis, st] of Object.entries(s.referenz.steig)) { s.verbunde[kreis].steigGi = st.verbund; for (const k of s.kuehlstellen) if (k.id in st.ks) k.steigGi = st.ks[k.id]; }
    s.geld -= zuwachs * 1.6; sp.geaendert();
    ende = sp.quartal().ende;
  }
  assert.match(ende || '', /Insolvenz/);
});

test('Tagesaufgabe ist je Datum reproduzierbar und lösbar', () => {
  const a = G.spiel.erstelle(physik), b = G.spiel.erstelle(physik), c = G.spiel.erstelle(physik);
  const ia = a.starteDaily('2026-12-01'), ib = b.starteDaily('2026-12-01'), ic = c.starteDaily('2026-12-02');
  assert.deepEqual(a.state.kuehlstellen.map(k => [k.x, k.y, k.kW, k.typ]), b.state.kuehlstellen.map(k => [k.x, k.y, k.kW, k.typ]));
  assert.equal(ia.referenz, ib.referenz);
  assert.notDeepEqual(a.state.kuehlstellen.map(k => [k.x, k.y]), c.state.kuehlstellen.map(k => [k.x, k.y]));
  assert.ok(ia.anzahl >= 8 && ia.budget > ia.referenz);
  // Planungsbüro-Lösung übernehmen: Note 1+/1, keine Störung
  const s = a.state;
  s.rohre = JSON.parse(JSON.stringify({ NK: {}, TK: {}, ...s.referenz.rohre }));
  for (const [kreis, st] of Object.entries(s.referenz.steig)) { s.verbunde[kreis].steigGi = st.verbund; for (const k of s.kuehlstellen) if (k.id in st.ks) k.steigGi = st.ks[k.id]; }
  a.geaendert();
  const e = a.tagesErgebnis();
  assert.match(e.note.note, /^1\+?$/);
  assert.equal(e.stoerungsfrei, true);
  assert.ok(e.ks.every(x => x === 'ok'));
  // leeres Netz: Note 6
  assert.equal(b.tagesErgebnis().note.note, '6');
  assert.ok(ic.anzahl >= 8);
});

test('Profil: Ränge, Punkte, Tagesserie und Erfolge', () => {
  const P = G.profil, p = P.leeresProfil();
  assert.equal(P.rang(0).name, 'Azubi');
  assert.equal(P.rang(25).name, 'Geselle');
  assert.equal(P.rang(179).name, 'Kälteanlagenbauer');
  assert.equal(P.rang(350).name, 'Obermeister');
  assert.equal(P.rang(10).anteil, 10 / 25);
  const bericht = (note, ratio = 1, extra = {}) => ({ note: { note }, ratio, stoerungsfrei: true, reklamation: false, stat: { anzahlKs: 4, schlechtesterK: 1.5, knappeSteig: 0, lastFaktor: 1, hatTK: false }, ...extra });
  const s = { modus: 'endlos', welle: 3, geld: 1000, datum: null };
  let r = P.verbuche(p, bericht('1+', 0.9), s, []);
  assert.equal(r.punkte, 5);
  assert.ok(r.neueErfolge.some(e => e.id === 'erste_kaelte') && r.neueErfolge.some(e => e.id === 'besser_als_buero') && r.neueErfolge.some(e => e.id === 'meisterstueck'));
  assert.equal(P.verbuche(p, bericht('1+', 0.9), s, []).neueErfolge.length, 0, 'Erfolge nur einmal');
  for (let i = 0; i < 3; i++) P.verbuche(p, bericht('1'), s, []);
  assert.ok(p.erfolge.serie5, 'fünf Einser in Folge');
  P.verbuche(p, bericht('5'), s, []);
  assert.equal(p.serieEins, 0);
  assert.equal(p.noten['1+'], 2);
  // Tagesaufgabe: Punkte nur bei Verbesserung, Serie über Tagesgrenzen
  const d1 = { modus: 'daily', datum: '2026-12-01' }, d2 = { modus: 'daily', datum: '2026-12-02' }, d4 = { modus: 'daily', datum: '2026-12-04' };
  const vorher = p.punkte;
  assert.equal(P.verbuche(p, bericht('3', 1.2), d1, []).punkte, 4);
  assert.equal(P.verbuche(p, bericht('4', 1.3), d1, []).punkte, 0, 'schlechter: keine Punkte');
  assert.equal(P.verbuche(p, bericht('1', 1.0), d1, []).punkte, 4 * 2 - 2 * 2, 'besser: nur die Differenz');
  assert.equal(p.daily.ergebnisse['2026-12-01'].note, '1');
  P.verbuche(p, bericht('2', 1.1), d2, []);
  assert.equal(p.daily.serie, 2);
  P.verbuche(p, bericht('2', 1.1), d4, []);
  assert.equal(p.daily.serie, 1, 'Lücke setzt die Serie zurück');
  assert.ok(p.punkte > vorher);
  assert.ok(p.erfolge.tagesaufgabe);
  // Normalisierung kaputter Daten
  assert.equal(P.normalisiere({ punkte: 'x', noten: 5, daily: null }).punkte, 0);
  assert.equal(P.normalisiere(null).quartale, 0);
  assert.equal(P.tagVor('2026-01-01'), '2025-12-31');
  assert.equal(P.tagesSeed('2026-12-01'), P.tagesSeed('2026-12-01'));
  assert.notEqual(P.tagesSeed('2026-12-01'), P.tagesSeed('2026-12-02'));
});

function referenzUebernehmen(s) {
  s.rohre = JSON.parse(JSON.stringify({ NK: {}, TK: {}, ...s.referenz.rohre }));
  for (const [kreis, st] of Object.entries(s.referenz.steig)) { s.verbunde[kreis].steigGi = st.verbund; for (const k of s.kuehlstellen) if (k.id in st.ks) k.steigGi = st.ks[k.id]; }
}

test('F-Gase-Verordnung: ab 40 kW je Verbund Pflicht-Umstieg auf CO₂', () => {
  const sp = G.spiel.erstelle(physik, G.welt.neuesSpiel(7));
  let umstieg = null, welle = 0;
  for (let w = 1; w <= 30 && !umstieg; w++) {
    const start = sp.starteBauabschnitt();
    const s = sp.state;
    if (start.umstieg) { umstieg = start; welle = w; break; }
    assert.equal(N.medium(s, 'NK'), 'R513A');
    if (s.verbunde.TK) assert.equal(N.medium(s, 'TK'), 'R448A');
    for (const k of ['NK', 'TK']) if (s.verbunde[k]) assert.ok(N.verbundLeistung(s, k) < 40, `vor dem Umstieg ${k} unter 40 kW`);
    referenzUebernehmen(s); sp.geaendert(); sp.quartal();
  }
  assert.ok(umstieg, 'Der Markt wächst irgendwann über 40 kW');
  assert.equal(umstieg.umstieg.freiwillig, false);
  const s = sp.state;
  assert.ok(umstieg.umstieg.ueber.some(k => N.verbundLeistung(s, k) >= 40));
  assert.match(umstieg.meld[0].titel, /F-Gase-Verordnung/);
  assert.equal(N.medium(s, 'NK'), 'R744');
  if (s.verbunde.TK) assert.equal(N.medium(s, 'TK'), 'R744');
  assert.equal(JSON.stringify(s.rohre), JSON.stringify({ NK: {}, TK: {} }), 'altes Netz ist ausgebaut');
  assert.ok(umstieg.umstieg.schrott > 0 && s.altTrasse.NK.length > 0);
  assert.ok(umstieg.auftrag > s.refKosten, 'Auftrag deckt die komplette Neuanlage');
  // alte Trasse in kleinster K65-Größe übernehmen
  const r = sp.trasseUebernehmen();
  assert.ok(r.ok);
  assert.ok(Object.values(s.rohre.NK).every(g => g === 0) && Object.keys(s.rohre.NK).length === s.altTrasse.NK.length);
  assert.equal(sp.trasseUebernehmen().ok, false, 'nur einmal');
  // mit der Planungsbüro-Lösung läuft der CO₂-Markt störungsfrei weiter, auch bei Folgeabschnitten
  sp.neuStarten();
  referenzUebernehmen(s); s.geld -= s.refKosten; sp.geaendert();
  let b = sp.quartal();
  assert.match(b.note.note, /^1\+?$/, b.probleme.map(p => p.text).join('; '));
  assert.ok(!b.posten.some(p => p.text.startsWith('Dichtheitskontrolle')), 'CO₂ braucht keine F-Gas-Dichtheitskontrolle');
  for (let w = 0; w < 4; w++) { const st = sp.starteBauabschnitt(); assert.equal(st.umstieg, null); referenzUebernehmen(s); sp.geaendert(); b = sp.quartal(); assert.equal(b.ende, null); }
  assert.ok(welle >= 6, `Umstieg erst im Spielverlauf (Abschnitt ${welle})`);
});

test('Freiwilliger Umstieg auf CO₂ und Vorwarnung', () => {
  const sp = G.spiel.erstelle(physik, G.welt.neuesSpiel(99));
  sp.starteBauabschnitt();
  assert.ok(sp.planeUmstieg(true));
  const start = sp.starteBauabschnitt();
  assert.equal(start.umstieg.freiwillig, true);
  assert.equal(sp.state.co2Freiwillig, true);
  assert.equal(sp.planeUmstieg(true), false, 'schon umgestiegen');
  // später kommt TK direkt als CO₂-LT-Stufe
  for (let w = 0; w < 5; w++) { sp.starteBauabschnitt(); referenzUebernehmen(sp.state); sp.geaendert(); sp.quartal(); }
  assert.equal(N.medium(sp.state, 'TK'), 'R744');
  // Vorwarnung ab 80 % der Grenze
  const sp2 = G.spiel.erstelle(physik, G.welt.neuesSpiel(7));
  let warnung = false;
  for (let w = 1; w <= 30; w++) { const st = sp2.starteBauabschnitt(); if (st.umstieg) break; if (st.meld.some(m => /von 40 kW/.test(m.titel))) warnung = true; referenzUebernehmen(sp2.state); sp2.geaendert(); sp2.quartal(); }
  assert.ok(warnung, 'Vor dem Pflicht-Umstieg gibt es eine Vorwarnung');
});

test('Kalender, Kältemittelpreise, Leckage und Dichtheitskontrolle', () => {
  const S = G.spiel;
  assert.equal(JSON.stringify(S.kalender(1)), JSON.stringify({ jahr: 2027, q: 1 }));
  assert.equal(JSON.stringify(S.kalender(21)), JSON.stringify({ jahr: 2032, q: 1 }));
  assert.ok(S.kaeltemittelPreis('R448A', 2032) > 2 * S.kaeltemittelPreis('R448A', 2031), 'Recyclingware ab 2032');
  assert.ok(S.kaeltemittelPreis('R513A', 2032) < 1.2 * S.kaeltemittelPreis('R513A', 2031), 'R513A (GWP 631) nicht betroffen');
  assert.equal(S.pruefungenProJahr(4, true), 0);
  assert.equal(S.pruefungenProJahr(60, true), 2);
  assert.equal(S.pruefungenProJahr(600, false), 0);
  const s = testWelt();
  ks(s, 'a', 10, 1, 20);
  leg(s, 'NK', gerade(1, 1, 10, 1), gi('35'));
  const f = N.fuellmenge(s, 'NK', physik);
  assert.ok(f.kg > 30 && Math.abs(f.tCO2e - f.kg * 0.631) < 1e-9);
  const sp = G.spiel.erstelle(physik, G.welt.neuesSpiel(5));
  sp.starteBauabschnitt(); referenzUebernehmen(sp.state); sp.geaendert();
  const b = sp.quartal();
  assert.ok(b.posten.some(p => /Kältemittel nachgefüllt NK: .* R513A/.test(p.text) && p.betrag < 0));
});

test('Tagesaufgabe: jeder dritte Tag ist ein CO₂-Markt', () => {
  let co2 = null, fgas = null;
  for (let d = 1; d <= 20 && !(co2 && fgas); d++) {
    const datum = `2026-12-${String(d).padStart(2, '0')}`, seed = G.profil.tagesSeed(datum);
    if (seed % 3 === 0 && !co2) co2 = datum; else if (seed % 3 !== 0 && !fgas) fgas = datum;
  }
  const a = G.spiel.erstelle(physik), b = G.spiel.erstelle(physik);
  assert.equal(a.starteDaily(co2).co2, true);
  assert.equal(N.medium(a.state, 'NK'), 'R744');
  assert.equal(b.starteDaily(fgas).co2, false);
  assert.equal(N.medium(b.state, 'NK'), 'R513A');
});

test('Kreisprozess: COP, Druckgas und transkritischer CO₂-Booster aus CoolProp-Tabellen', () => {
  const KP = G.kreisprozess.erstelle(ctx.RohrKreisprozessDaten);
  // F-Gas-Verbund: wärmer draußen → höhere Verflüssigung → kleinerer COP, heißeres Druckgas
  const w = KP.verbund('R513A', { teVerbund: -10, teKuehlstelle: -8, tAussen: 3 });
  const h = KP.verbund('R513A', { teVerbund: -10, teKuehlstelle: -8, tAussen: 34 });
  assert.ok(w.cop > 3.5 && w.cop < 5, `Winter-COP ${w.cop}`);
  assert.ok(h.cop < w.cop && h.t2 > w.t2 && h.pHD > w.pHD);
  assert.equal(w.tc, 25, 'Mindestverflüssigung 25 °C');
  // Saugverlust: tieferer Saugdruck am Verbund → schlechterer COP
  const tief = KP.verbund('R513A', { teVerbund: -12, teKuehlstelle: -8, tAussen: 19 }), hoch = KP.verbund('R513A', { teVerbund: -10, teKuehlstelle: -8, tAussen: 19 });
  assert.ok(tief.cop < hoch.cop);
  assert.ok((hoch.cop / tief.cop - 1) > 0.03 && (hoch.cop / tief.cop - 1) < 0.12, 'etwa 3–5 % je Kelvin');
  // Energiebilanz: Kälte im Verdampfer + Verdichterarbeit = Wärme im Verflüssiger (bis auf die Saugleitungsüberhitzung)
  const P = n => w.punkte.find(x => x.nr === n);
  assert.ok(Math.abs((P(2).h - P(3).h) - ((P(5).h - P(4).h) + (P(2).h - P(1).h) + (P(1).h - P(5).h))) < 1e-6);
  // CO₂-Booster
  const b3 = KP.booster({ teMT: -10, teMTk: -8, teLT: -35, teLTk: -33, qMT: 40, qLT: 12, tAussen: 3 });
  const b34 = KP.booster({ teMT: -10, teMTk: -8, teLT: -35, teLTk: -33, qMT: 40, qLT: 12, tAussen: 34 });
  assert.equal(b3.transkritisch, false);
  assert.equal(b34.transkritisch, true);
  assert.ok(b34.pHD > 80 && b34.pHD < 110, `optimaler Hochdruck ${b34.pHD} bar`);
  assert.ok(b34.flash > b3.flash && b34.cop < b3.cop && b34.t2 > 100);
  for (const p of [80, 90, 110]) assert.ok(KP.booster({ teMT: -10, teMTk: -8, teLT: -35, teLTk: -33, qMT: 40, qLT: 12, tAussen: 34, pHD: p }).cop <= b34.cop + 1e-9, `Optimum schlägt ${p} bar`);
  const k = KP.kritisch('R744');
  assert.ok(Math.abs(k.t - 30.98) < 0.1 && Math.abs(k.p - 73.77) < 0.1);
});

test('Effizienzprämie und Jahreszeiten kommen aus dem Kreisprozess', () => {
  const sp = G.spiel.erstelle(physik, G.welt.neuesSpiel(5));
  sp.starteBauabschnitt(); referenzUebernehmen(sp.state); sp.geaendert();
  const winter = sp.energie(G.kreisprozess.JAHRESZEITEN[0]), sommer = sp.energie(G.kreisprozess.JAHRESZEITEN[2]);
  assert.ok(winter[0].cop > sommer[0].cop, 'Sommer kostet mehr Strom');
  assert.ok(winter[0].Eopt <= winter[0].E);
  const b = sp.quartal();
  assert.ok(b.posten.some(p => /Effizienzprämie NK .*COP/.test(p.text)));
  assert.equal(G.kreisprozess.aussentemperatur({ welle: 3, lastFaktor: 1 }).name, 'Sommer');
  assert.equal(G.kreisprozess.aussentemperatur({ welle: 3, lastFaktor: 1.12 }).name, 'Hitzewelle');
});

test('Offline-Bestenliste: Top 10, sortiert, je Spiel ein Eintrag', () => {
  const P = G.profil, p = P.leeresProfil();
  const spiel = (seed, welle, geld) => ({ modus: 'endlos', seed, welle, geld, noten: [{ note: '1' }, { note: '2' }], co2: welle > 9 });
  assert.equal(P.eintragen(p, spiel(1, 5, 1000)), 1);
  assert.equal(P.eintragen(p, spiel(2, 12, 500)), 1);
  assert.equal(P.eintragen(p, spiel(1, 8, 2000)), 2, 'gleiches Spiel wird ersetzt, nicht doppelt');
  assert.equal(p.bestenliste.length, 2);
  assert.equal(p.bestenliste[0].welle, 12);
  assert.equal(p.bestenliste[1].schnitt, 1.5);
  for (let i = 0; i < 12; i++) P.eintragen(p, spiel(100 + i, 3 + i, 0));
  assert.equal(p.bestenliste.length, 10);
  assert.equal(P.eintragen(p, { modus: 'daily', welle: 30 }), 0, 'Tagesaufgaben nicht in die Endlos-Liste');
  assert.equal(P.normalisiere({ bestenliste: [{ welle: 3 }, null, { welle: 'x' }] }).bestenliste.length, 1);
});

test('Maschinenraum: Verdichterphysik, Regelung und Planungsbüro-Optimum', () => {
  const KP = G.kreisprozess.erstelle(ctx.RohrKreisprozessDaten), M = G.maschinenraum.erstelle(KP), K = G.maschinenraum.KATALOG;
  const a = G.maschinenraum.auftrag(1), cache = M.vorberechnen(a);
  const winter = a.zustaende.findIndex(z => z.q_ === 1 && z.tag), hitze = a.zustaende.findIndex(z => z.hitze);
  const bpW = cache[2][winter], bpH = cache[2][hitze];
  // Kälteleistung je m³/h: im Sommer kleiner (höheres Druckverhältnis → kleinerer Liefergrad, weniger Kälte je kg)
  assert.ok(bpH.lambda < bpW.lambda && bpH.kwJeM3h < bpW.kwJeM3h && bpH.tc > bpW.tc);
  assert.ok(bpW.kwJeM3h > 0.3 && bpW.kwJeM3h < 0.6, `R513A ${bpW.kwJeM3h} kW je m³/h`);
  // größerer Verflüssiger → tiefere Verflüssigung
  assert.ok(cache[4][hitze].tc < cache[0][hitze].tc);
  // Regelung: FU deckt Teillast stufenlos, Festverdichter takten
  const mitFu = { verdichter: [{ k: 6, fu: true }, { k: 5, fu: false }], verfluessiger: 3 };
  const ohneFu = { verdichter: [{ k: 6, fu: false }, { k: 5, fu: false }], verfluessiger: 3 };
  const bFu = M.bewerte(a, mitFu, cache), bOhne = M.bewerte(a, ohneFu, cache);
  assert.ok(bOhne.startsMax > bFu.startsMax);
  assert.ok(bFu.invest - bOhne.invest === K.fu.preis);
  // zu kleiner Verbund: Leistungsmangel
  const klein = M.bewerte(a, { verdichter: [{ k: 0, fu: false }, { k: 0, fu: false }], verfluessiger: 0 }, cache);
  assert.ok(klein.mangelH > 0 && !klein.gueltig);
  assert.equal(G.maschinenraum.note(klein, M.referenz(a).bewertung).note, '6');
  // Das Planungsbüro findet das Optimum: keine zufällige gültige Auslegung ist billiger
  const ref = M.referenz(a);
  assert.ok(ref.bewertung.gueltig);
  assert.equal(G.maschinenraum.note(ref.bewertung, ref.bewertung).note, '1+');
  const rng = G.referenz.mulberry(42);
  for (let i = 0; i < 300; i++) {
    const n = 2 + Math.floor(rng() * 3), fuAn = rng() < 0.5, d = { verdichter: Array.from({ length: n }, (_, j) => ({ k: Math.floor(rng() * K.verdichter.length), fu: fuAn && j === 0 })), verfluessiger: Math.floor(rng() * K.verfluessiger.length) };
    const b = M.bewerte(a, d, cache);
    if (b.gueltig) assert.ok(b.lcc >= ref.bewertung.lcc - 1e-6, 'Optimum schlagen unmöglich');
  }
  // Wärmebilanz am Verflüssiger: tc steigt mit der Last
  const t1 = M.betriebspunkt(a, { ...a.zustaende[hitze], q: 10 }, 2).tc, t2 = M.betriebspunkt(a, { ...a.zustaende[hitze], q: 30 }, 2).tc;
  assert.ok(t2 > t1, 'im Sommer: mehr Wärme → höhere Verflüssigung');
  assert.equal(M.betriebspunkt(a, { ...a.zustaende[winter], q: 10 }, 2).tc, 25, 'im Winter Mindestverflüssigung');
});

test('Maschinenraum im Endlos-Modus: ab Abschnitt 3, Kosten als Differenz, Quartalsposten', () => {
  const sp = G.spiel.erstelle(physik, G.welt.neuesSpiel(5));
  sp.starteBauabschnitt(); referenzUebernehmen(sp.state); sp.geaendert();
  assert.equal(sp.mrFrei(), false);
  assert.equal(sp.setzeMaschine('NK', { verdichter: [{ k: 2, fu: false }, { k: 2, fu: false }], verfluessiger: 1 }).ok, false);
  sp.quartal();
  let start = sp.starteBauabschnitt(); referenzUebernehmen(sp.state); sp.geaendert(); sp.quartal();
  start = sp.starteBauabschnitt(); referenzUebernehmen(sp.state); sp.geaendert();
  assert.ok(start.meld.some(m => /Maschinenraum/.test(m.titel)));
  assert.equal(sp.mrFrei(), true);
  const a = sp.mrAuftrag('NK'), M = sp.maschinenraum(), ref = M.referenz(a);
  const gross = JSON.parse(JSON.stringify(ref.design)); gross.verfluessiger = ref.design.verfluessiger === 4 ? 3 : ref.design.verfluessiger + 1;
  const g0 = sp.state.geld, r = sp.setzeMaschine('NK', gross);
  assert.ok(r.ok);
  assert.ok(Math.abs((g0 - sp.state.geld) - (M.bewerte(a, gross).invest - M.bewerte(a, ref.design).invest)) < 1e-6, 'nur die Differenz zur eingebauten Auslegung');
  const b = sp.quartal();
  assert.ok(b.posten.some(p => /^Maschinenraum NK/.test(p.text)));
  // zurück zum Planungsbüro: Differenz wird wieder verrechnet
  sp.starteBauabschnitt(); const g1 = sp.state.geld, a2 = sp.mrAuftrag('NK');
  const erwartet = M.bewerte(a2, M.referenz(a2).design).invest - M.bewerte(a2, sp.maschine('NK').design).invest;
  assert.ok(sp.maschineZuruecksetzen('NK').ok);
  assert.ok(Math.abs((g1 - sp.state.geld) - erwartet) < 1e-6, 'Rückkehr kostet bzw. bringt genau die Differenz');
  assert.equal(sp.maschine('NK').eigen, false);
  // zu kleiner eigener Verbund: Leistungsmangel → Reklamation
  sp.setzeMaschine('NK', { verdichter: [{ k: 0, fu: false }, { k: 0, fu: false }], verfluessiger: 0 });
  referenzUebernehmen(sp.state); sp.geaendert();
  const b2 = sp.quartal();
  assert.ok(b2.posten.some(p => /Leistungsmangel NK/.test(p.text)) && b2.reklamation);
});

test('Maschinenraum-Aufträge: reproduzierbar, Rangpunkte je Auftrag einmal', () => {
  const a1 = G.maschinenraum.auftrag(77), a2 = G.maschinenraum.auftrag(77);
  assert.equal(JSON.stringify(a1), JSON.stringify(a2));
  assert.ok(a1.qTag < 40, 'F-Gas-Verbund bleibt unter 40 kW');
  const P = G.profil, p = P.leeresProfil();
  let r = P.verbucheMaschinenraum(p, { seed: 77, note: '2', gueltig: true, fu: false, nPlus1Gefordert: false });
  assert.equal(r.punkte, P.PUNKTE['2']);
  assert.ok(p.erfolge.sachkunde && p.erfolge.ohne_fu);
  assert.equal(P.verbucheMaschinenraum(p, { seed: 77, note: '2', gueltig: true }).punkte, 0, 'gleicher Auftrag nicht doppelt');
  assert.equal(P.verbucheMaschinenraum(p, { seed: 77, note: '1+', gueltig: true }).punkte, P.PUNKTE['1+'] - P.PUNKTE['2'], 'Verbesserung zählt');
  assert.ok(p.erfolge.meisterbrief_mr);
  assert.equal(P.verbucheMaschinenraum(p, { seed: 78, note: '4', gueltig: true }).punkte, 0, 'erst ab Note 2');
});

test('CO₂-Booster-Maschinenraum: Physik, Planungsbüro-Optimum, Parallelverdichter', () => {
  const KP = G.kreisprozess.erstelle(ctx.RohrKreisprozessDaten), MB = G.maschinenraum.erstelleBooster(KP), B = G.maschinenraum.BOOSTER;
  const a = G.maschinenraum.boosterAuftrag(11), cache = MB.vorberechnen(a);
  const hI = a.zustaende.findIndex(z => z.hitze), wI = a.zustaende.findIndex(z => z.q_ === 1 && z.tag);
  // größerer Gaskühler → kühlerer Austritt → niedrigerer Hochdruck
  assert.ok(cache[4][0][hI].tGK < cache[0][0][hI].tGK && cache[4][0][hI].prozess.pHD <= cache[0][0][hI].prozess.pHD);
  // Parallelverdichter: im Sommer besserer COP, im Winter kaum Flashgas (läuft nicht)
  assert.ok(cache[3][3][hI].cop > cache[3][0][hI].cop);
  assert.equal(cache[3][3][wI].pvAnteil, 0);
  // Hochdruckventil: im Winter (kleines Druckgefälle) geringere Kapazität je Nennwert
  assert.ok(cache[3][0][wI].hpvFaktor < cache[3][0][hI].hpvFaktor);
  // Massenbilanz: MT fördert LT-Gas + MT-Gas + Flashgas über Bypass
  const e = cache[3][0][hI].e;
  assert.ok(Math.abs(e.mMTv - (e.mMT + e.mLT + e.mFGBV)) < 1e-12 && Math.abs(e.mGes - (e.mMT + e.mLT + e.mFlash)) < 1e-12);
  // Optimum des Planungsbüros ist gültig und durch Zufallsauslegungen nicht zu schlagen
  const ref = MB.referenz(a);
  assert.ok(ref.bewertung.gueltig && ref.bewertung.transH > 0);
  assert.equal(G.maschinenraum.note(ref.bewertung, ref.bewertung).note, '1+');
  const rng = G.referenz.mulberry(7);
  const zuf = (n, kat) => Array.from({ length: n }, (_, j) => ({ k: Math.floor(rng() * kat.length), fu: j === 0 && rng() < 0.6 }));
  for (let i = 0; i < 200; i++) {
    const d = { mt: zuf(2 + Math.floor(rng() * 3), B.mt), lt: zuf(1 + Math.floor(rng() * 3), B.lt), pv: rng() < 0.5 ? null : Math.floor(rng() * B.pv.length), gk: Math.floor(rng() * B.gk.length), hpv: Math.floor(rng() * B.hpv.length) };
    const b = MB.bewerte(a, d, cache);
    if (b.gueltig) assert.ok(b.lcc >= ref.bewertung.lcc - 1e-6, 'Optimum schlagen unmöglich');
  }
  // zu kleines Hochdruckventil → Leistungsmangel
  const klein = MB.bewerte(a, { ...ref.design, hpv: 0 }, cache);
  assert.ok(klein.mangelH > 0 && !klein.gueltig);
});

test('CO₂-Booster: Ejektor und Wärmerückgewinnung', () => {
  const KP = G.kreisprozess.erstelle(ctx.RohrKreisprozessDaten), MB = G.maschinenraum.erstelleBooster(KP);
  const a = G.maschinenraum.boosterAuftrag(5), ref = MB.referenz(a), c = ref.cache;
  const hI = a.zustaende.findIndex(z => z.hitze), wI = a.zustaende.reduce((m, z, i) => z.ta < a.zustaende[m].ta ? i : m, 0);
  const basis = { ...ref.design, ej: null, wrg: null, pv: 1 };
  // Ejektor: nur mit Parallelverdichter, am Hitzetag weniger Strom, im Winter (kleines Druckgefälle) außer Betrieb
  assert.equal(MB.punkte(a, c, { ...basis, pv: null, ej: 1 }), MB.punkte(a, c, { ...basis, pv: null }));
  const ej = MB.punkte(a, c, { ...basis, ej: 1 }), ohne = MB.punkte(a, c, basis);
  assert.ok(ej[hI].ejAnteil > 0 && ej[hI].e.omega > 0 && ej[hI].cop > ohne[hI].cop);
  assert.equal(ej[wI].ejAnteil, 0);
  // WRG: Heizbedarf im Winter, Sommer fast nur Warmwasser; angehobener Hochdruck liefert mehr Wärme, kostet aber Strom
  const enth = MB.punkte(a, c, { ...basis, wrg: 0 }), w80 = MB.punkte(a, c, { ...basis, wrg: 1 });
  assert.ok(enth[wI].qH > enth[hI].qH * 5);
  assert.ok(w80[wI].wrgNutz > enth[wI].wrgNutz && w80[wI].prozess.pHD > enth[wI].prozess.pHD && w80[wI].prozess.pHD <= 80);
  assert.ok(w80[wI].wrgNutz <= w80[wI].qH + 1e-9);
  const b0 = MB.bewerte(a, basis, c), b1 = MB.bewerte(a, { ...basis, wrg: 1 }, c);
  assert.ok(b1.eKWh > b0.eKWh && b1.waermeErloes > 0 && b1.waermeKWh <= b1.heizKWh);
  // Planungsbüro nutzt bei hohem Heizbedarf eine Wärmerückgewinnung und schlägt jede Option-Variante seines Designs
  assert.ok(ref.design.wrg != null);
  for (const ejx of [null, 0, 1, 2]) for (const w of [null, 0, 1, 2]) {
    const b = MB.bewerte(a, { ...ref.design, ej: ejx, wrg: w }, c);
    if (b.gueltig) assert.ok(b.lcc >= ref.bewertung.lcc - 1e-6);
  }
});

test('CO₂-Booster im Endlos-Modus nach dem Umstieg', () => {
  const sp = G.spiel.erstelle(physik, G.welt.neuesSpiel(99));
  sp.starteBauabschnitt(); referenzUebernehmen(sp.state); sp.geaendert(); sp.quartal();
  sp.planeUmstieg(true);
  sp.starteBauabschnitt(); referenzUebernehmen(sp.state); sp.geaendert(); sp.quartal();
  sp.starteBauabschnitt(); referenzUebernehmen(sp.state); sp.geaendert();
  assert.ok(sp.state.co2 && sp.mrFrei());
  assert.equal(sp.setzeMaschine('NK', { verdichter: [{ k: 2, fu: false }, { k: 2, fu: false }], verfluessiger: 1 }).ok, false, 'nach dem Umstieg kein F-Gas-Verbund');
  const a = sp.mrAuftrag('BOOSTER'), MB = sp.boosterModell(), ref = MB.referenz(a);
  const d = JSON.parse(JSON.stringify(ref.design)); d.gk = d.gk === 4 ? 3 : d.gk + 1;
  const g0 = sp.state.geld, r = sp.setzeMaschine('BOOSTER', d);
  assert.ok(r.ok, r.grund);
  assert.ok(Math.abs((g0 - sp.state.geld) - (MB.bewerte(a, d).invest - MB.bewerte(a, ref.design).invest)) < 1e-6);
  const b = sp.quartal();
  assert.ok(b.posten.some(p => /^Maschinenraum Booster/.test(p.text)), b.posten.map(p => p.text).join(' | '));
});

test('Booster-Erfolge im Profil', () => {
  const P = G.profil, p = P.leeresProfil();
  const r = P.verbucheMaschinenraum(p, { seed: 5, art: 'booster', note: '1', gueltig: true, pv: true, fu: true });
  assert.ok(p.erfolge.hochdruck_schein && p.erfolge.parallel_profi && !p.erfolge.meisterbrief_booster);
  assert.equal(r.punkte, P.PUNKTE['1']);
  P.verbucheMaschinenraum(p, { seed: 6, art: 'booster', note: '1+', gueltig: true, pv: false });
  assert.ok(p.erfolge.meisterbrief_booster);
  assert.equal(G.maschinenraum.zufallsAuftrag(10).art, 'booster');
  assert.notEqual(G.maschinenraum.zufallsAuftrag(13).art, 'booster');
});

test('Spieleraktionen: verlegen, dimensionieren, rückgängig', () => {
  const sp = G.spiel.erstelle(physik, G.welt.neuesSpiel(5));
  sp.starteBauabschnitt();
  const s = sp.state, start = s.geld;
  const ziel = s.kuehlstellen[0];
  const pfad = gerade(1, 1, ziel.x, 1).concat(gerade(ziel.x, 1, ziel.x, ziel.y).slice(1)).map(p => N.xy(...p));
  const r = sp.verlege('NK', pfad, gi('22'));
  assert.ok(r.ok, r.grund);
  assert.ok(s.geld < start);
  assert.equal(sp.analyse().kreise.NK.kuehlstellen[ziel.id].verbunden, true);
  const d = sp.dimensioniereStrecke('NK', N.kante(pfad[0], pfad[1]), gi('28'));
  assert.ok(d.ok);
  assert.ok(sp.rueckgaengig());
  assert.ok(sp.rueckgaengig());
  assert.equal(s.geld, start);
  assert.equal(Object.keys(s.rohre.NK).length, 0);
});

test('Kampagne: zehn Kapitel, lösbar, Freischaltung, Sterne und Erfolge', () => {
  const K = G.kampagne;
  assert.equal(K.KAPITEL.length, 10);
  assert.deepEqual(JSON.parse(JSON.stringify(K.KAPITEL.map(k => k.akt))), ['I', 'I', 'I', 'I', 'I', 'I', 'I', 'II', 'III', 'III']);
  for (const k of K.KAPITEL) for (const id of k.wissen || []) assert.ok(G.wissen.nachId[id], `Wissenskarte ${id}`);
  // jedes Rohrnetz-Kapitel: fester Markt, Planungsbüro löst ihn ohne Störung mit Note 1
  for (const k of K.KAPITEL.filter(x => x.art === 'netz')) {
    const sp = G.spiel.erstelle(physik), info = sp.starteKampagne(k.id), s = sp.state;
    assert.equal(s.modus, 'kampagne'); assert.equal(s.kapitel, k.id);
    assert.ok(info.budget > info.referenz);
    s.rohre = JSON.parse(JSON.stringify({ NK: {}, TK: {}, ...s.referenz.rohre }));
    for (const [kr, st] of Object.entries(s.referenz.steig)) { s.verbunde[kr].steigGi = st.verbund; for (const q of s.kuehlstellen) if (q.id in st.ks) q.steigGi = st.ks[q.id]; }
    sp.geaendert();
    const e = sp.tagesErgebnis();
    assert.equal(e.note.note, '1', `${k.id}: ${e.probleme.map(p => p.text).join('; ')}`);
    // F-Gas-Kapitel bleiben je Verbund unter 40 kW
    if (!k.co2) for (const kr of ['NK', 'TK']) assert.ok(s.kuehlstellen.filter(q => q.kreis === kr).reduce((a, q) => a + q.kW, 0) < G.GRENZEN.fgasGrenzeKW);
  }
  assert.ok(K.KAPITEL.filter(k => k.akt === 'I').some(k => k.co2));
  // feste Aufträge für Akt II und III
  assert.notEqual(G.maschinenraum.zufallsAuftrag(K.seedFuer(K.nachId.k8)).art, 'booster');
  assert.equal(G.maschinenraum.zufallsAuftrag(K.seedFuer(K.nachId.k9)).art, 'booster');
  // Freischaltung, Sterne, Rangpunkte nur für Verbesserungen, Erfolge
  const p = G.profil.leeresProfil();
  assert.ok(K.frei(p, 0) && !K.frei(p, 1));
  let r = G.profil.verbucheKampagne(p, { kapitel: 'k1', note: '4' });
  assert.equal(r.punkte, 0); assert.ok(!K.frei(p, 1));
  r = G.profil.verbucheKampagne(p, { kapitel: 'k1', note: '2' });
  assert.equal(r.punkte, 3); assert.ok(K.frei(p, 1)); assert.equal(K.sterne(p.kampagne.k1), 2);
  r = G.profil.verbucheKampagne(p, { kapitel: 'k1', note: '3' });
  assert.equal(r.punkte, 0); assert.equal(p.kampagne.k1, '2');
  for (const k of K.KAPITEL) r = G.profil.verbucheKampagne(p, { kapitel: k.id, note: '1' });
  assert.ok(p.erfolge.gesellenbrief && p.erfolge.meisterbrief && p.erfolge.mit_auszeichnung);
  assert.deepEqual(JSON.parse(JSON.stringify(K.stand(p))), { bestanden: 10, sterne: 30, maxSterne: 30, fertig: true });
  assert.equal(G.profil.normalisiere(JSON.parse(JSON.stringify(p))).kampagne.k1, '1');
});
