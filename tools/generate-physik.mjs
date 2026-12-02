// Erzeugt data/physik.js aus der echten RohrRunner-Engine.
// Aufruf: node tools/generate-physik.mjs [Pfad zum RohrRunner-Checkout]
// Standard: ../RohrRunner neben diesem Repository. Laufzeit: etwa 30–40 Minuten (CoolProp).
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
// fast-data.js bewusst nicht laden: es baut je Aufruf Interpolationstabellen auf und wäre hier langsamer.
for (const f of ['vendor/coolprop/coolprop-local.js', 'data/secondary-fluids.js', 'src/stoffdaten.js', 'src/engine.js'])
  runInContext(read(f), vm, { filename: f });
const catalog = JSON.parse(read('data/pipe-catalog.json'));
const rrVersion = JSON.parse(read('package.json')).version;
await ctx.RohrStoffdaten.load();
const E = ctx.RohrRunnerEngine, D = ctx.RohrStoffdaten;

const LOADS = [0.25, 0.5, 1, 1.5, 2, 3, 4, 6, 8, 10, 13, 16, 20, 25, 32, 40, 50, 64, 80, 100, 130, 160, 200];
const LENGTH = 2;  // m Referenzlänge (kurz, damit der Druck im gültigen Stoffdatenbereich bleibt)
const V_CAP = 45;  // m/s – darüber ist das Rohr spieltechnisch ohnehin unbrauchbar
const idOf = s => `${s.odMm}x${s.wallMm}`;

// Rohrserien: metrisches Kälte-Kupfer und K65-Hochdruckkupfer (Zoll) für CO₂
const SERIEN = {
  cu: { katalog: 'cuprofrio-metric', name: 'Kupfer cuprofrio (metrisch)', ids: ['12x1', '15x1', '18x1', '22x1', '28x1.5', '35x1.5', '42x1.5', '54x1.5', '64x2', '76.1x2'], designBar: 25 },
  k65: { katalog: 'k65-inch-120bar', name: 'K65-Hochdruckkupfer (Zoll)', ids: ['9.52x0.56', '12.7x0.75', '15.87x0.93', '19.05x1.19', '22.23x1.38', '28.57x1.78', '34.92x2.17', '41.27x2.56', '53.97x3.35'], designBar: 60 }
};

// Kältekreise: Kältemittel + Kreis (NK = Pluskühlung / MT, TK = Tiefkühlung / LT)
const KREISE = {
  'R513A-NK': { name: 'Normalkühlung', fluid: 'R513A', serie: 'cu', evaporationC: -10, condensationC: 40, superheatK: 10, subcoolingK: 3 },
  'R448A-TK': { name: 'Tiefkühlung', fluid: 'R448A', serie: 'cu', evaporationC: -35, condensationC: 40, superheatK: 10, subcoolingK: 3 },
  'R744-NK': { name: 'Normalkühlung (MT)', fluid: 'R744', serie: 'k65', evaporationC: -10, condensationC: 0, superheatK: 10, subcoolingK: 3 },
  'R744-TK': { name: 'Tiefkühlung (LT)', fluid: 'R744', serie: 'k65', evaporationC: -35, condensationC: 0, superheatK: 10, subcoolingK: 3 }
};

function run(k, sizeId, kW) {
  const settings = { fluid: k.fluid, simultaneity: 1, evaporationC: k.evaporationC, condensationC: k.condensationC,
    superheatK: k.superheatK, subcoolingK: k.subcoolingK, suctionLimitK: 30, liquidLimitK: 30,
    minVelocityMS: 0, maxVelocityMS: 40, designPressureBar: SERIEN[k.serie].designBar, roughnessMicroM: 1.5, fittingsFactor: 1, viscosityMarginPercent: 15 };
  const project = {
    nodes: [{ id: 's', type: 'start', name: 'Verbund', x: 0, y: 0 }, { id: 'e', type: 'endpoint', name: 'K', coolingKW: kW, x: LENGTH, y: 0 }],
    edges: [{ id: 'l', from: 's', to: 'e', points: [{ x: 0, y: 0 }, { x: LENGTH, y: 0 }], thermal: { suction: { mode: 'manual', sizeId } } }]
  };
  const r = E.calculate(project, 1, settings, D, catalog);
  const row = r.rows.find(x => x.edgeId === 'l' && x.type === 'suction');
  if (row.sizeId !== sizeId) throw new Error(`Größe ${sizeId} nicht übernommen`);
  return { dK: r.endpoints[0].suctionK, v: row.velocityMS };
}

const out = { quelle: `RohrRunner ${rrVersion} (src/engine.js, CoolProp 8)`, referenzLaengeM: LENGTH, lasten: LOADS, serien: {}, kreise: {} };
for (const [key, s] of Object.entries(SERIEN)) {
  const kat = catalog.series.find(x => x.id === s.katalog);
  out.serien[key] = { name: s.name, groessen: s.ids.map(id => {
    const g = kat.sizes.find(x => idOf(x) === id);
    const label = g.inch ? `${g.inch.replace(' ', '-')}"` : `${g.odMm} mm`;
    return { id, label, da: g.odMm, wand: g.wallMm, di: +(g.odMm - 2 * g.wallMm).toFixed(2), zoll: g.inch || null };
  }) };
}
const nur = process.env.NUR ? process.env.NUR.split(',') : null;
for (const [key, k] of Object.entries(KREISE)) {
  if (nur && !nur.includes(key)) continue;
  process.stderr.write(`\nKreis ${key} `);
  const serie = out.serien[k.serie];
  // Sauggasdichte am Verdampferaustritt (für die Ölrückführung in Steigleitungen)
  const sat = D.saturationAtTemperature(k.fluid, k.evaporationC + 273.15);
  const dichte = D.hydraulicPt(k.fluid, sat.dewPressurePa, k.evaporationC + 273.15 + k.superheatK).densityKgM3;
  const c = { ...k, dichteSauggas: +dichte.toPrecision(4), saugdruckBar: +(sat.dewPressurePa / 1e5).toPrecision(4), kPro100m: [], v: [] };
  for (const g of serie.groessen) {
    const dk = [], v = [];
    const qMin = 0.25 * (g.di / 10) ** 2 * (k.fluid === 'R744' ? 0.3 : 1);
    let abbruch = false, letzte = null;
    for (const q of LOADS) {
      if (abbruch || q < qMin || (letzte && letzte.v / letzte.q * q > V_CAP)) { if (letzte) abbruch = true; dk.push(null); v.push(null); continue; }
      process.stderr.write('.');
      try { const r = run(k, g.id, q); dk.push(+(r.dK * 100 / LENGTH).toPrecision(4)); v.push(+r.v.toPrecision(4)); letzte = { q, v: r.v }; }
      catch (e) { if (process.env.DEBUG) console.error(e.message); dk.push(null); v.push(null); abbruch = true; }
    }
    c.kPro100m.push(dk); c.v.push(v);
  }
  out.kreise[key] = c;
}
const js = `// Automatisch erzeugt mit tools/generate-physik.mjs – nicht von Hand bearbeiten.\n` +
  `// Saugleitung (SL), gerades Rohr ohne Einbautenzuschlag: Sättigungstemperaturverlust in K je 100 m und Gasgeschwindigkeit in m/s.\n` +
  `(function (root) { const data = ${JSON.stringify(out)};\n` +
  `if (typeof module !== 'undefined' && module.exports) module.exports = data; else root.RohrPhysikDaten = data; })(typeof globalThis !== 'undefined' ? globalThis : this);\n`;
writeFileSync(new URL(process.env.AUSGABE || 'data/physik.js', gameRoot), js);
for (const [key, k] of Object.entries(out.kreise)) {
  console.log(`${key}  Sauggas ${k.dichteSauggas} kg/m³, ${k.saugdruckBar} bar`);
  out.serien[k.serie].groessen.forEach((g, i) => console.log('  ' + g.label.padEnd(9), LOADS.map((q, j) => `${q}:${k.kPro100m[i][j]}/${k.v[i][j]}`).filter((_, j) => [2, 4, 6, 9, 12, 15, 19].includes(j)).join('  ')));
}
