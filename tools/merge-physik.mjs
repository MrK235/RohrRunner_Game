// Führt einzeln (parallel) erzeugte Physiktabellen zu data/physik.js zusammen.
// Aufruf: node tools/merge-physik.mjs teil1.js teil2.js ...
// Einzelteile entstehen mit: NUR=R513A-NK AUSGABE=pfad/teil.js node tools/generate-physik.mjs
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const teile = process.argv.slice(2).map(f => require(new URL(f, `file://${process.cwd()}/`).pathname));
if (!teile.length) throw new Error('Keine Teildateien angegeben.');
const out = { ...teile[0], kreise: {} };
for (const t of teile) Object.assign(out.kreise, t.kreise);
const js = `// Automatisch erzeugt mit tools/generate-physik.mjs (+ merge-physik.mjs) – nicht von Hand bearbeiten.\n` +
  `// Saugleitung (SL), gerades Rohr ohne Einbautenzuschlag: Sättigungstemperaturverlust in K je 100 m und Gasgeschwindigkeit in m/s.\n` +
  `(function (root) { const data = ${JSON.stringify(out)};\n` +
  `if (typeof module !== 'undefined' && module.exports) module.exports = data; else root.RohrPhysikDaten = data; })(typeof globalThis !== 'undefined' ? globalThis : this);\n`;
writeFileSync(new URL('../data/physik.js', import.meta.url), js);
console.log('data/physik.js:', Object.keys(out.kreise).join(', '));
