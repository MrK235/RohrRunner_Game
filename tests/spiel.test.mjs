import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';

const root = new URL('../', import.meta.url);
const ctx = createContext({ console, Math, JSON });
for (const f of ['data/physik.js', 'src/physik.js', 'src/netz.js', 'src/referenz.js', 'src/welt.js', 'src/wissen.js', 'src/spiel.js'])
  runInContext(readFileSync(new URL(f, root), 'utf8'), ctx, { filename: f });
const G = ctx.RRGame;
const physik = G.erstellePhysik(ctx.RohrPhysikDaten);
const N = G.netz;
const gi = label => physik.groessen.findIndex(g => g.id.startsWith(`${label}x`));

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

test('Physiktabelle aus RohrRunner ist plausibel und monoton', () => {
  for (const kreis of ['NK', 'TK']) {
    for (let i = 1; i < physik.groessen.length; i++) {
      assert.ok(physik.verlustK(kreis, i, 10, 100) < physik.verlustK(kreis, i - 1, 10, 100), `${kreis} Verlust fällt mit Durchmesser`);
      assert.ok(physik.geschwindigkeit(kreis, i, 10) < physik.geschwindigkeit(kreis, i - 1, 10));
    }
    assert.ok(physik.verlustK(kreis, 3, 8, 100) < physik.verlustK(kreis, 3, 16, 100));
  }
  const v22 = physik.geschwindigkeit('NK', gi('22'), 10);
  assert.ok(v22 > 6 && v22 < 20, `22 mm bei 10 kW NK: ${v22} m/s`);
  // TK-Sauggas ist dünner: gleiche Leistung → höhere Geschwindigkeit
  assert.ok(physik.geschwindigkeit('TK', gi('22'), 5) > 1.8 * physik.geschwindigkeit('NK', gi('22'), 5));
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
  leg(s, 'NK', gerade(1, 1, 10, 1), gi('28'));
  leg(s, 'NK', gerade(7, 1, 7, 6), gi('15'));
  const e = N.analysiereKreis(s, 'NK', physik);
  assert.equal(e.probleme.filter(p => p.art === 'offen').length, 0);
  assert.equal(e.zellen[N.xy(7, 1)], 't');
  const stamm = e.kanten[N.kante(N.xy(1, 1), N.xy(2, 1))];
  assert.equal(stamm.kW, 9);
  assert.equal(stamm.kWNacht, 6 * 0.5 + 3 * 0.85);
  assert.equal(e.steig.length, 2);
  assert.ok(e.kuehlstellen.a.dK > 0 && e.kuehlstellen.b.dK > 0);
  // Hauptsteigleitung in 28 mm bei ~5,6 kW Nachtlast reißt kein Öl mehr mit, reduziert schon
  const stVerbund = e.steig.find(x => x.quelle === 'verbund');
  assert.equal(stVerbund.oelOk, false);
  s.verbunde.NK.steigGi = gi('18');
  const e2 = N.analysiereKreis(s, 'NK', physik);
  assert.equal(e2.steig.find(x => x.quelle === 'verbund').oelOk, true);
  // Totleitung erkennen
  leg(s, 'NK', [[4, 1], [4, 2], [4, 3]], 1);
  assert.ok(N.analysiereKreis(s, 'NK', physik).probleme.some(p => p.art === 'totleitung'));
});

test('Kosten: Neubau voll, Rückbau mit Schrotterlös, Brandschutz zählt', () => {
  const s = testWelt();
  ks(s, 'a', 6, 1, 4);
  const vorher = N.kostenPositionen(s, physik);
  leg(s, 'NK', gerade(1, 1, 6, 1), 2);
  const nachher = N.kostenPositionen(s, physik);
  const k = N.aenderungsKosten(vorher, nachher);
  assert.ok([...nachher.keys()].some(x => x.includes('|bs|')), 'Durchbruch durch die Brandschutzwand der Technik');
  assert.ok(k.neu > G.PREISE.brandschutz);
  const rueck = N.aenderungsKosten(nachher, vorher);
  assert.ok(rueck.netto < 0 && Math.abs(rueck.netto) < k.neu * 0.31);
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
    for (let w = 1; w <= 14; w++) {
      sp.starteBauabschnitt();
      const s = sp.state;
      // Referenz als „Spielerlösung“ übernehmen
      s.rohre = JSON.parse(JSON.stringify({ NK: {}, TK: {}, ...s.referenz.rohre }));
      for (const [kreis, st] of Object.entries(s.referenz.steig)) {
        s.verbunde[kreis].steigGi = st.verbund;
        for (const k of s.kuehlstellen) if (k.id in st.ks) k.steigGi = st.ks[k.id];
      }
      s.geld -= s.refKosten * 0.2; // grober Materialeinsatz
      sp.geaendert();
      const b = sp.quartal();
      assert.equal(b.ende, null, `Seed ${seed}, Abschnitt ${w}: ${b.ende}`);
      assert.match(b.note.note, /^1\+?$/, `Seed ${seed}, Abschnitt ${w}: Note ${b.note.note} (${b.probleme.map(p => p.text).join('; ')})`);
    }
    assert.ok(sp.state.kuehlstellen.length >= 14, 'Markt wächst');
    assert.ok(sp.state.verbunde.TK, 'TK-Kreis kommt dazu');
  }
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
