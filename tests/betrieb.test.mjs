import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';

const root = new URL('../', import.meta.url);
const ctx = createContext({ console, Math, JSON, Date });
for (const f of ['src/referenz.js', 'src/betrieb.js', 'src/wissen.js', 'src/profil.js'])
  runInContext(readFileSync(new URL(f, root), 'utf8'), ctx, { filename: f });
const G = ctx.RRGame, B = G.betrieb;
const H = 3600e3, T0 = new Date(2026, 11, 1, 0, 0).getTime();

test('Ereignisse: reproduzierbar, nie in der Nachtruhe, Wartung täglich', () => {
  const a = B.ereignisse(42, T0, T0 + 14 * 24 * H), b = B.ereignisse(42, T0, T0 + 14 * 24 * H);
  assert.equal(JSON.stringify(a), JSON.stringify(b));
  assert.notEqual(JSON.stringify(a), JSON.stringify(B.ereignisse(43, T0, T0 + 14 * 24 * H)));
  for (const e of a) {
    const h = new Date(e.zeit).getHours();
    assert.ok(h >= 8 && h < 21 + 1, `${e.id} um ${h} Uhr`);
    assert.ok(e.reaktionBis > e.zeit && e.fristBis >= e.reaktionBis);
    if (e.art === 'wartung') assert.ok(B.WARTUNG_STOERUNGEN.includes(e.stoerung));
  }
  const arten = a.reduce((m, e) => (m[e.art] = (m[e.art] || 0) + 1, m), {});
  assert.ok(arten.wartung >= 12 && arten.wartung <= 16, JSON.stringify(arten));
  assert.ok(arten.notdienst > 5 && arten.effizienz > 1, JSON.stringify(arten));
  // Lückenlos: Fenster zerlegt ergibt dieselben Ereignisse
  const teil = [...B.ereignisse(42, T0, T0 + 7 * 24 * H), ...B.ereignisse(42, T0 + 7 * 24 * H, T0 + 14 * 24 * H)];
  assert.equal(JSON.stringify(teil.map(e => e.id).sort()), JSON.stringify(a.map(e => e.id).sort()));
});

test('Posteingang, Abschluss, verpasste Einsätze und Serie', () => {
  const b = B.leer(T0), jetzt = T0 + 5 * 24 * H;
  const off = B.offene(b, 42, jetzt);
  assert.ok(off.length > 0);
  for (const e of off) assert.ok(e.zeit <= jetzt && jetzt < e.fristBis);
  const e = off[off.length - 1];
  const r = B.abschluss(b, e, '1', jetzt);
  assert.ok(r.bonus >= 1 && r.serie === 1);
  assert.equal(B.abschluss(b, e, '1', jetzt).bonus, 0, 'nur einmal');
  assert.ok(!B.offene(b, 42, jetzt).some(x => x.id === e.id));
  const v = B.verbucheVerpasste(b, 42, jetzt);
  assert.ok(v.length > 0); assert.equal(b.serie, 0); assert.equal(b.verpasst, v.length);
  assert.equal(B.verbucheVerpasste(b, 42, jetzt).length, 0, 'einmalig gezählt');
  assert.ok(B.kommende(b, 42, jetzt).every(x => x.zeit > jetzt));
  b.an = false; assert.equal(B.offene(b, 42, jetzt).length, 0); assert.equal(B.kommende(b, 42, jetzt).length, 0);
  B.aufraeumen(b, jetzt + 30 * 24 * H); assert.equal(Object.keys(b.erledigt).length, 0);
});

test('Profil behält Bereitschaft und Seed', () => {
  const p = G.profil.normalisiere({});
  p.seed = 77; p.betrieb = B.leer(T0); p.betrieb.serie = 4; p.betrieb.erledigt['x-1'] = { note: '1', ms: T0 };
  const n = G.profil.normalisiere(JSON.parse(JSON.stringify(p)));
  assert.equal(n.seed, 77); assert.equal(n.betrieb.serie, 4); assert.ok(n.betrieb.erledigt['x-1']);
  assert.equal(JSON.stringify(B.normalisiere('kaputt', T0).erledigt), '{}');
});
