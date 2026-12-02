// Führt einzeln erzeugte Kreisprozess-Tabellen zu data/kreisprozess.js zusammen.
// Aufruf: node tools/merge-kreisprozess.mjs teil1.cjs teil2.cjs ...
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const teile = process.argv.slice(2).map(f => require(new URL(f, `file://${process.cwd()}/`).pathname));
if (!teile.length) throw new Error('Keine Teildateien angegeben.');
const out = { quelle: teile[0].quelle, medien: {} };
for (const t of teile) for (const [name, m] of Object.entries(t.medien)) {
  const alt = out.medien[name];
  if (!alt || !m.tv) { out.medien[name] = m; continue; }
  // Teilbereiche der Verdichtungstabelle (tv-Zeilen) zusammenführen
  const zeilen = new Map(alt.tv.map((tv, i) => [tv, [alt.h2[i], alt.t2[i]]]));
  m.tv.forEach((tv, i) => zeilen.set(tv, [m.h2[i], m.t2[i]]));
  const tvs = [...zeilen.keys()].sort((a, b) => a - b);
  out.medien[name] = { ...alt, tv: tvs, h2: tvs.map(t => zeilen.get(t)[0]), t2: tvs.map(t => zeilen.get(t)[1]) };
}
const js = `// Automatisch erzeugt mit tools/generate-kreisprozess.mjs (+ merge-kreisprozess.mjs) – nicht von Hand bearbeiten.\n` +
  `// Kreisprozess-Tabellen (bar, °C, kJ/kg) für das log p,h-Diagramm und die Leistungszahl.\n` +
  `(function (root) { const data = ${JSON.stringify(out)};\n` +
  `if (typeof module !== 'undefined' && module.exports) module.exports = data; else root.RohrKreisprozessDaten = data; })(typeof globalThis !== 'undefined' ? globalThis : this);\n`;
writeFileSync(new URL('../data/kreisprozess.js', import.meta.url), js);
console.log('data/kreisprozess.js:', Object.keys(out.medien).join(', '), `(${Math.round(js.length / 1024)} KB)`);
