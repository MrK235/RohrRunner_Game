// Erzeugt data/physik.js aus der echten RohrRunner-Engine.
// Aufruf: node tools/generate-physik.mjs [Pfad zum RohrRunner-Checkout]
// Standard: ../RohrRunner neben diesem Repository.
import { readFileSync, writeFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';
import { webcrypto } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const gameRoot = new URL('../', import.meta.url);
const rrPath = path.resolve(process.argv[2] || new URL('../../RohrRunner/', import.meta.url).pathname);
const root = pathToFileURL(rrPath + '/');
const read = p => readFileSync(new URL(p, root), 'utf8');
const ctx = { console, WebAssembly, Uint8Array, ArrayBuffer, URL, TextDecoder, TextEncoder, atob,
  crypto: webcrypto, setTimeout, clearTimeout, location: { href: new URL('index.html', root).href } };
ctx.window = ctx;
ctx.document = { currentScript: { src: new URL('src/stoffdaten.js', root).href }, baseURI: new URL('index.html', root).href };
const vm = createContext(ctx);
for (const f of ['vendor/coolprop/coolprop-local.js', 'data/secondary-fluids.js', 'src/stoffdaten.js', 'src/engine.js'])
  runInContext(read(f), vm, { filename: f });
const catalog = JSON.parse(read('data/pipe-catalog.json'));
const rrVersion = JSON.parse(read('package.json')).version;
await ctx.RohrStoffdaten.load();
const E = ctx.RohrRunnerEngine;

// Spielrelevante Rohrgrößen der metrischen Kupferserie (cupromed/cuprofrio)
const SIZES = ['12x1', '15x1', '18x1', '22x1', '28x1.5', '35x1.5', '42x1.5', '54x1.5', '64x2', '76.1x2'];
const LOADS = [0.25, 0.5, 1, 1.5, 2, 3, 4, 6, 8, 10, 13, 16, 20, 25, 32, 40, 50, 64, 80, 100, 130, 160, 200];
const LENGTH = 2; // m Referenzlänge (kurz, damit der Druck im gültigen Stoffdatenbereich bleibt)
const V_CAP = 45; // m/s – darüber ist das Rohr spieltechnisch ohnehin unbrauchbar
const series = catalog.series.find(s => s.id === 'cuprofrio-metric');
const idOf = s => `${s.odMm}x${s.wallMm}`;

const CIRCUITS = {
  NK: { name: 'Normalkühlung', fluid: 'R448A', evaporationC: -10, condensationC: 40, superheatK: 10, subcoolingK: 3 },
  TK: { name: 'Tiefkühlung', fluid: 'R448A', evaporationC: -35, condensationC: 40, superheatK: 10, subcoolingK: 3 }
};

function run(circuit, sizeId, kW) {
  const settings = { fluid: circuit.fluid, simultaneity: 1, evaporationC: circuit.evaporationC, condensationC: circuit.condensationC,
    superheatK: circuit.superheatK, subcoolingK: circuit.subcoolingK, suctionLimitK: 30, liquidLimitK: 30,
    minVelocityMS: 0, maxVelocityMS: 40, designPressureBar: 25, roughnessMicroM: 1.5, fittingsFactor: 1, viscosityMarginPercent: 15 };
  const project = {
    nodes: [{ id: 's', type: 'start', name: 'Verbund', x: 0, y: 0 }, { id: 'e', type: 'endpoint', name: 'K', coolingKW: kW, x: LENGTH, y: 0 }],
    edges: [{ id: 'l', from: 's', to: 'e', points: [{ x: 0, y: 0 }, { x: LENGTH, y: 0 }], thermal: { suction: { mode: 'manual', sizeId } } }]
  };
  const r = E.calculate(project, 1, settings, ctx.RohrStoffdaten, catalog);
  const row = r.rows.find(x => x.edgeId === 'l' && x.type === 'suction');
  if (row.sizeId !== sizeId) throw new Error(`Größe ${sizeId} nicht übernommen`);
  return { dK: r.endpoints[0].suctionK, v: row.velocityMS ?? row.v ?? row.maxVelocityMS };
}

const out = { quelle: `RohrRunner ${rrVersion} (src/engine.js, CoolProp 8)`, referenzLaengeM: LENGTH, lasten: LOADS, groessen: [], kreise: {} };
for (const id of SIZES) {
  const s = series.sizes.find(x => idOf(x) === id);
  out.groessen.push({ id, label: `${s.odMm} mm`, da: s.odMm, wand: s.wallMm, di: +(s.odMm - 2 * s.wallMm).toFixed(2) });
}
for (const [key, c] of Object.entries(CIRCUITS)) {
  console.error('Kreis', key);
  const k = { ...c, kPro100m: [], v: [] };
  for (const id of SIZES) {
    const dk = [], v = [];
    const di = out.groessen[SIZES.indexOf(id)].di, qMin = 0.25 * (di / 10) ** 2;
    let abbruch = false, letzte = null;
    for (const q of LOADS) {
      // sehr kleine Lasten in großen Rohren und Überschallnahe Fälle sind spielerisch irrelevant
      if (abbruch || q < qMin || (letzte && letzte.v / letzte.q * q > V_CAP)) { if (letzte) abbruch = true; dk.push(null); v.push(null); continue; }
      process.stderr.write('.');
      try { const r = run(c, id, q); dk.push(+(r.dK * 100 / LENGTH).toPrecision(4)); v.push(+r.v.toPrecision(4)); letzte = { q, v: r.v }; }
      catch (e) { if (process.env.DEBUG) console.error(e.message); dk.push(null); v.push(null); abbruch = true; }
    }
    k.kPro100m.push(dk); k.v.push(v);
  }
  out.kreise[key] = k;
}
const js = `// Automatisch erzeugt mit tools/generate-physik.mjs – nicht von Hand bearbeiten.\n` +
  `// Saugleitung (SL), gerades Rohr ohne Einbautenzuschlag: Sättigungstemperaturverlust in K je 100 m und Gasgeschwindigkeit in m/s.\n` +
  `(function (root) { const data = ${JSON.stringify(out)};\n` +
  `if (typeof module !== 'undefined' && module.exports) module.exports = data; else root.RohrPhysikDaten = data; })(typeof globalThis !== 'undefined' ? globalThis : this);\n`;
writeFileSync(new URL('data/physik.js', gameRoot), js);
for (const [key, k] of Object.entries(out.kreise)) {
  console.log(key);
  out.groessen.forEach((g, i) => console.log(g.id.padEnd(8), LOADS.map((q, j) => `${q}:${k.kPro100m[i][j]}/${k.v[i][j]}`).filter((_, j) => [2, 4, 6, 9, 12, 15, 19].includes(j)).join('  ')));
}
