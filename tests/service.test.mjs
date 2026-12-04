import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';

const root = new URL('../', import.meta.url);
const ctx = createContext({ console, Math, JSON });
for (const f of ['data/physik.js', 'data/kreisprozess.js', 'src/physik.js', 'src/kreisprozess.js', 'src/maschinenraum.js', 'src/inbetriebnahme.js', 'src/service.js', 'src/netz.js', 'src/referenz.js', 'src/welt.js', 'src/wissen.js', 'src/profil.js', 'src/spiel.js'])
  runInContext(readFileSync(new URL(f, root), 'utf8'), ctx, { filename: f });
const G = ctx.RRGame;
const KP = G.kreisprozess.erstelle(ctx.RohrKreisprozessDaten);
const S = G.service.erstelle(KP);
const physik = G.erstellePhysik(ctx.RohrPhysikDaten);
const ST = G.service.STOERUNGEN;
const wert = (e, m, name, ks = 0) => S.messe(e, m, ks).zeilen.find(z => z.name === name).wert;
const zahl = t => parseFloat(String(t).replace('−', '-').replace(',', '.'));

test('Einsatz: reproduzierbar, alle Störungen kommen vor, keine kaputten Messwerte', () => {
  const gesehen = new Set();
  for (let seed = 1; seed <= 300; seed++) {
    const a = S.einsatz(seed), b = S.einsatz(seed);
    assert.equal(JSON.stringify(a), JSON.stringify(b));
    gesehen.add(a.stoerung);
    if (ST[a.stoerung].nur) assert.equal(ST[a.stoerung].nur, a.art);
    for (const m of S.messungenFuer(a)) for (const z of S.messe(a, m, a.betroffen ?? 0).zeilen)
      assert.ok(!/NaN|undefined|null|Infinity/.test(z.wert + z.normal), `${seed} ${a.stoerung} ${m}: ${z.name} = ${z.wert}`);
    assert.ok(a.anruf.length > 20 && !a.anruf.includes('{ks}'));
  }
  assert.equal(gesehen.size, Object.keys(ST).length);
});

test('Physik: Drücke aus dem Kreisprozess, Symptome passen zur Störung', () => {
  // Normalzustand R513A: Saugdruck ≙ −10 °C
  const ok = S.einsatz(3, { art: 'verbund', kreis: 'NK', stoerung: 'abtauung', wetter: 1 });
  assert.equal(zahl(wert(ok, 'manometer', 'Saugdruck').split('≙')[0]), Math.round((KP.pSat('R513A', -10) - 1.013) * 10) / 10);
  // Mangel: Sammler leer, keine Unterkühlung; Filter: Sammler voll, große Temperaturdifferenz am Filter
  const m = S.einsatz(4, { art: 'verbund', stoerung: 'mangel' }), f = S.einsatz(4, { art: 'verbund', stoerung: 'filter' });
  assert.equal(wert(m, 'schauglas', 'Schauglas'), wert(f, 'schauglas', 'Schauglas'), 'beide zeigen Blasen');
  assert.ok(zahl(wert(m, 'sammler', 'Füllstand Sammler')) < 10 && zahl(wert(f, 'sammler', 'Füllstand Sammler')) > 30);
  const dT = e => zahl(wert(e, 'fluessig', 'Flüssigkeit vor Filtertrockner')) - zahl(wert(e, 'fluessig', 'Flüssigkeit nach Filtertrockner'));
  assert.ok(dT(f) > 4 && dT(m) < 1);
  // Hochdruckstörungen nur an warmen Tagen, Verflüssigung deutlich über Außenluft + 10 K
  for (const id of ['verschmutzt', 'luefter', 'ueberfuellung']) {
    const e = S.einsatz(9, { art: 'verbund', stoerung: id });
    assert.ok(e.wetter.tAussen >= 26);
    assert.ok(e.zustand.tc > e.wetter.tAussen + 15, `${id}: tc ${e.zustand.tc}`);
  }
  assert.ok(S.einsatz(9, { art: 'verbund', stoerung: 'ueberfuellung' }).zustand.unterkuehlung > 8);
  // Fühler lose: Regler zeigt normal, Anlegefühler fast 0 K
  const fu = S.einsatz(5, { art: 'verbund', stoerung: 'fuehler' });
  assert.ok(zahl(wert(fu, 'regler', 'Überhitzung Anzeige', fu.betroffen)) > 4 && zahl(wert(fu, 'anlege', 'Überhitzung (gemessen)', fu.betroffen)) < 1);
  // Ventilplatte: ein Verdichter heiß und mit wenig Strom
  const v = S.einsatz(6, { art: 'verbund', stoerung: 'ventilplatte' }), z = v.zustand;
  assert.ok(z.druckgas[z.defekt] > Math.max(...z.druckgas.filter((_, i) => i !== z.defekt)) + 30);
  assert.ok(z.strom[z.defekt] < 0.8 * z.strom[0]);
  // CO₂: klemmendes Hochdruckventil – Istwert weit über der Kennlinie, schlechterer COP
  const h = S.einsatz(7, { art: 'booster', stoerung: 'hpv' });
  assert.ok(h.zustand.transkritisch && h.zustand.pHD > h.zustand.pHDSoll + 15 && h.zustand.cop < h.zustand.copSoll);
  const g = S.einsatz(7, { art: 'booster', stoerung: 'verschmutzt' });
  assert.ok(Math.abs(g.zustand.pHD - g.zustand.pHDSoll) < 0.01 && g.zustand.tGK > g.wetter.tAussen + 10);
  assert.ok(S.einsatz(8, { art: 'booster', stoerung: 'fgbv' }).zustand.md > 40);
});

test('Ablauf und Bewertung: gezielt messen gibt 1+, Fehltausch kostet', () => {
  for (const id of Object.keys(ST)) {
    const e = S.einsatz(11, { art: ST[id].nur || 'verbund', stoerung: id }), s = S.start(e);
    for (const m of ST[id].beweis) assert.ok(S.messen(s, m, e.betroffen ?? 0), `${id}: ${m}`);
    const loesung = Object.entries(G.service.MASSNAHMEN).find(([, x]) => x.loest.includes(id));
    assert.ok(loesung, `${id} hat eine Maßnahme`);
    assert.equal(S.massnahme(s, loesung[0]).ok, true);
    assert.equal(S.bewerte(s).note, '1+', id);
  }
  // Mangel: nur nachfüllen ist falsch (F-Gas-Verordnung), danach Leck reparieren
  const e = S.einsatz(12, { art: 'verbund', stoerung: 'mangel' }), s = S.start(e);
  for (const m of ['stoermeldungen', 'manometer', 'kuehlstellen', 'schauglas', 'sammler', 'fluessig', 'sauggas', 'druckgas']) S.messen(s, m);
  const vorher = s.minuten; S.messen(s, 'schauglas'); assert.equal(s.minuten, vorher, 'Wiederholen kostet nichts');
  const r = S.massnahme(s, 'nachfuellen');
  assert.equal(r.ok, false); assert.match(r.text, /F-Gas/);
  assert.equal(S.massnahme(s, 'leck').ok, true);
  const b = S.bewerte(s);
  assert.equal(b.falsch, 1);
  assert.ok(b.punkte < 60 && b.punkte > 0, `Punkte ${b.punkte}`);
});

test('Profil: Rangpunkte, Tages-Serie, Erfolge', () => {
  const p = G.profil.normalisiere({});
  const r1 = G.profil.verbucheService(p, { seed: 1, note: '1+', punkte: 97, geloest: true, stoerung: 'hpv', datum: '2026-12-03' });
  assert.equal(r1.punkte, 10); // Tages-Störung zählt doppelt
  assert.ok(['erster_service', 'spuernase', 'co2_service'].every(id => p.erfolge[id]));
  G.profil.verbucheService(p, { seed: 2, note: '2', punkte: 80, geloest: true, stoerung: 'mangel', datum: '2026-12-04' });
  G.profil.verbucheService(p, { seed: 3, note: '3', punkte: 62, geloest: true, stoerung: 'filter', datum: '2026-12-05' });
  assert.equal(p.service.serie, 3); assert.ok(p.erfolge.service_serie3);
  assert.equal(G.profil.verbucheService(p, { seed: 1, note: '1+', punkte: 97, geloest: true, stoerung: 'hpv' }).punkte, 0, 'je Einsatz nur einmal');
  const n = G.profil.normalisiere(JSON.parse(JSON.stringify(p)));
  assert.equal(n.service.serie, 3); assert.equal(n.service.geloest.hpv, 2);
});

test('Endlos-Markt: Notruf ab Bauabschnitt 4, Prämie oder Fremdfirma', () => {
  let mitStoerung = 0, fremd = 0, praemie = 0;
  for (const seed of [3, 7, 11, 19, 23]) {
    const sp = G.spiel.erstelle(physik, G.welt.neuesSpiel(seed));
    const ueb = s => { s.rohre = JSON.parse(JSON.stringify({ NK: {}, TK: {}, ...s.referenz.rohre })); for (const [k, st] of Object.entries(s.referenz.steig)) { if (!s.verbunde[k]) continue; s.verbunde[k].steigGi = st.verbund; for (const q of s.kuehlstellen) if (q.id in st.ks) q.steigGi = st.ks[q.id]; } sp.geaendert(); };
    for (let w = 1; w <= 9; w++) {
      sp.starteBauabschnitt(); ueb(sp.state);
      const x = sp.stoerungEinsatz();
      if (w < 4) assert.equal(x, null);
      if (x) {
        mitStoerung++;
        const e = S.einsatz(x.seed, x.opts);
        assert.equal(e.art, sp.state.co2 ? 'booster' : 'verbund');
        if (mitStoerung % 2) { const g0 = sp.state.geld; praemie += sp.serviceAbschluss(90, '1'); assert.equal(sp.state.geld - g0, 720); assert.equal(sp.serviceAbschluss(90, '1'), 0); }
        else { const q = sp.quartal(); assert.ok(q.posten.some(p => /Fremdfirma/.test(p.text) && p.betrag === -600)); fremd++; continue; }
      }
      const q = sp.quartal();
      assert.ok(!q.posten.some(p => /Fremdfirma/.test(p.text)));
      if (q.ende) break;
    }
  }
  assert.ok(mitStoerung >= 3, `${mitStoerung} Notrufe`);
  assert.ok(fremd >= 1 && praemie > 0);
});

test('Expansionsventil: drei Störungen, eindeutig von Fühler und Feuchte unterscheidbar', () => {
  const regler = (e) => S.messe(e, 'regler', e.betroffen).zeilen;
  const z = (e, name) => regler(e).find(x => x.name === name).wert;
  const zu = S.einsatz(31, { art: 'verbund', stoerung: 'eev_zu' }), offen = S.einsatz(31, { art: 'verbund', stoerung: 'eev_offen' });
  const pend = S.einsatz(31, { art: 'verbund', stoerung: 'eev_pendelt' }), fu = S.einsatz(31, { art: 'verbund', stoerung: 'fuehler' }), fe = S.einsatz(31, { art: 'verbund', stoerung: 'feuchte' });
  // hängt zu: Regler auf 100 %, Überhitzung hoch; Handbetrieb zeigt keinen Durchfluss
  assert.equal(z(zu, 'Ventilöffnung'), '100 %'); assert.ok(zahl(z(zu, 'Überhitzung Anzeige')) > 15);
  assert.match(wert(zu, 'eevtest', 'Handbetrieb 0 % → 100 %', zu.betroffen), /kein Durchfluss/);
  // schließt nicht: Regler auf 0 %, Überhitzung schon in der Anzeige fast 0 (beim losen Fühler zeigt der Regler normal)
  assert.equal(z(offen, 'Ventilöffnung'), '0 %'); assert.ok(zahl(z(offen, 'Überhitzung Anzeige')) < 1);
  assert.ok(zahl(z(fu, 'Überhitzung Anzeige')) > 4);
  // pendelt: Parameter verstellt, Feuchteindikator grün (bei Feuchte gelb)
  assert.match(z(pend, 'Regelparameter'), /Kp 25/);
  assert.match(wert(pend, 'schauglas', 'Feuchteindikator'), /grün/); assert.match(wert(fe, 'schauglas', 'Feuchteindikator'), /gelb/);
  // Ventiltausch löst nur echte Ventilschäden, Parameter nur das Pendeln
  for (const [e, gut, schlecht] of [[zu, 'eev', 'eevregler'], [offen, 'eev', 'fuehler'], [pend, 'eevregler', 'eev'], [fu, 'fuehler', 'eev']]) {
    const s = S.start(e); assert.equal(S.massnahme(s, schlecht).ok, false); assert.equal(S.massnahme(s, gut).ok, true);
  }
  assert.ok(G.service.MASSNAHMEN.eev.loest.length === 2 && G.wissen.nachId.expansionsventil && G.wissen.nachId.ventilgroesse);
});
