// Erzeugt Kreisprozess-Tabellen (data/kreisprozess.js) aus CoolProp (über RohrRunner).
// Aufruf: node tools/generate-kreisprozess.mjs [Pfad zum RohrRunner-Checkout]
// Einzelne Kältemittel: MEDIUM=R744 AUSGABE=pfad.js node tools/generate-kreisprozess.mjs
// Zusammenführen: node tools/merge-kreisprozess.mjs teil1.cjs teil2.cjs ...
//
// Alle Zustände werden über Druck-Temperatur-Abfragen bestimmt (auch für die zeotropen Gemische
// R448A und R513A). Isentrope Verdichtung: Temperatur mit gleicher Entropie per Intervallsuche,
// dann isentroper Gütegrad. Einheiten in der Ausgabe: bar, °C, kJ/kg.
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
for (const f of ['vendor/coolprop/coolprop-local.js', 'data/secondary-fluids.js', 'src/stoffdaten.js']) runInContext(read(f), vm, { filename: f });
const D = ctx.RohrStoffdaten;
await D.load();

const ETA = 0.65;            // isentroper Gütegrad der Verdichter (typisch 0,6–0,7)
const UEH_VERBUND = 10;      // K Überhitzung am Verdichtereintritt (wie Rohrnetz-Tabellen)
const UEH_VERDAMPFER = 5;    // K Überhitzung am Verdampferaustritt
const UNTERKUEHLUNG = 3;     // K Unterkühlung nach dem Verflüssiger (HFKW/HFO)
const K = 273.15, BAR = 1e5;
const r4 = v => v == null || !Number.isFinite(v) ? null : +v.toPrecision(5);
const H = (f, p, T) => D.state(f, 'H', 'P', p, 'T', T) / 1000;
const S = (f, p, T) => D.state(f, 'S', 'P', p, 'T', T);

/** Temperatur bei Druck p, an der eine monoton steigende Größe g(p,T) den Zielwert erreicht */
function suche(f, p, ziel, g, tLo, tHi) {
  let lo = tLo, hi = tHi;
  if (g(f, p, hi) < ziel) return null;
  for (let i = 0; i < 34; i++) { const m = (lo + hi) / 2; if (g(f, p, m) < ziel) lo = m; else hi = m; }
  return (lo + hi) / 2;
}
const tSatDew = (f, p) => D.saturationAtPressure(f, p).dewK;

function verdichtung(f, pSaug, tEin, p2, kritisch) {
  const h1 = H(f, pSaug, tEin), s1 = S(f, pSaug, tEin);
  const tLo = p2 < (kritisch || Infinity) ? tSatDew(f, p2) + 0.05 : Math.max(tEin, 280);
  const t2s = suche(f, p2, s1, S, tLo, 520);
  if (t2s == null) return null;
  const h2 = h1 + (H(f, p2, t2s) - h1) / ETA;
  const t2 = suche(f, p2, h2 * 1000, (ff, pp, TT) => D.state(ff, 'H', 'P', pp, 'T', TT), tLo, 560);
  return { h2, t2: t2 == null ? null : t2 - K };
}

function medium(f) {
  const co2 = f === 'R744';
  const pKrit = co2 ? D.state(f, 'pcrit', 'T', 280, 'P', 1e6) : null;
  const out = { name: f, eta: ETA, ueberhitzungVerbundK: UEH_VERBUND, ueberhitzungVerdampferK: UEH_VERDAMPFER };
  if (co2) { out.tKrit = +(D.state(f, 'Tcrit', 'T', 280, 'P', 1e6) - K).toFixed(2); out.pKrit = +(pKrit / BAR).toFixed(3); }
  // Nassdampfglocke: Siede- und Taulinie
  out.glocke = [];
  for (let t = -50; t <= (co2 ? 30.5 : 85); t += (t >= (co2 ? 25 : 75) ? 0.5 : 2)) {
    try {
      const sat = D.saturationAtTemperature(f, t + K);
      const pB = sat.bubblePressurePa, pD = sat.dewPressurePa;
      if (co2 && pB > pKrit * 0.995) break;
      out.glocke.push([t, r4(pB / BAR), r4(pD / BAR), r4(H(f, pB * 1.0005, t + K)), r4(H(f, pD * 0.9995, t + K))]);
    } catch { break; }
  }
  // Verdampfung (Taupunkt) und Sauggaszustände
  out.te = []; out.pS = []; out.h1 = []; out.h5 = []; out.rho1 = [];
  for (let te = -50; te <= 10; te++) {
    const pS = D.saturationAtTemperature(f, te + K).dewPressurePa;
    out.te.push(te); out.pS.push(r4(pS / BAR));
    out.h1.push(r4(H(f, pS, te + K + UEH_VERBUND))); out.h5.push(r4(H(f, pS, te + K + UEH_VERDAMPFER)));
    out.rho1.push(r4(D.state(f, 'D', 'P', pS, 'T', te + K + UEH_VERBUND))); // Sauggasdichte am Verdichtereintritt (kg/m³)
  }
  // Hochdruckseite
  if (!co2) {
    out.tc = []; out.pC = []; out.h3 = [];
    for (let tc = 10; tc <= 60; tc++) {
      const pC = D.saturationAtTemperature(f, tc + K).bubblePressurePa;
      out.tc.push(tc); out.pC.push(r4(pC / BAR)); out.h3.push(r4(H(f, pC * 1.0005, tc + K - UNTERKUEHLUNG)));
    }
    // Verdichtung auf einem gröberen Raster (2 K), dazwischen wird im Spiel interpoliert
    out.tv = []; for (let t = -46; t <= 4; t += 2) out.tv.push(t);
    // optional nur ein Teilbereich (zum parallelen Rechnen): TV_VON / TV_BIS
    if (process.env.TV_VON || process.env.TV_BIS) out.tv = out.tv.filter(t => t >= Number(process.env.TV_VON ?? -99) && t <= Number(process.env.TV_BIS ?? 99));
    out.tk = []; for (let t = 20; t <= 60; t += 2) out.tk.push(t);
    out.h2 = []; out.t2 = [];
    for (const te of out.tv) {
      process.stderr.write('.');
      const pS = D.saturationAtTemperature(f, te + K).dewPressurePa, zh = [], zt = [];
      for (const tc of out.tk) { const pC = D.saturationAtTemperature(f, tc + K).bubblePressurePa; const v = verdichtung(f, pS, te + K + UEH_VERBUND, pC); zh.push(r4(v?.h2)); zt.push(r4(v?.t2)); }
      out.h2.push(zh); out.t2.push(zt);
    }
  } else {
    out.p2 = []; for (let p = 10; p <= 130; p++) out.p2.push(p);
    out.h2 = []; out.t2 = [];
    out.te.forEach((te, i) => {
      process.stderr.write('.');
      const zh = [], zt = [];
      for (const p2 of out.p2) { const v = p2 * BAR > out.pS[i] * BAR * 1.05 ? verdichtung(f, out.pS[i] * BAR, te + K + UEH_VERBUND, p2 * BAR, pKrit) : null; zh.push(r4(v?.h2)); zt.push(r4(v?.t2)); }
      out.h2.push(zh); out.t2.push(zt);
    });
    // Gaskühler- bzw. Verflüssigeraustritt: h(p, t)
    out.gk = { p: [], t: [], h: [], rho: [] };
    for (let p = 40; p <= 130; p++) out.gk.p.push(p);
    for (let t = 0; t <= 50; t++) out.gk.t.push(t);
    for (const p of out.gk.p) {
      const zeile = [], dichte = [];
      for (const t of out.gk.t) {
        let T = t + K;
        if (p * BAR < pKrit) { const ts = tSatDew(f, p * BAR); if (Math.abs(T - ts) < 0.05) T = ts - 0.05; }
        try { zeile.push(r4(H(f, p * BAR, T))); dichte.push(r4(D.state(f, 'D', 'P', p * BAR, 'T', T))); } catch { zeile.push(null); dichte.push(null); }
      }
      out.gk.h.push(zeile); out.gk.rho.push(dichte);
    }
    // MT-Verdichter im Booster: Ansauggas ist eine Mischung aus MT-Sauggas, LT-Druckgas und Flashgas.
    // Deshalb Verdichtung über (Verdampfung, Eintrittsüberhitzung, Enddruck).
    out.mt = { te: [], ueh: [], p2: [], hEin: [], rho: [], h2: [], t2: [] };
    for (let te = -25; te <= 0; te++) out.mt.te.push(te);
    for (let u = 0; u <= 60; u += 5) out.mt.ueh.push(u);
    for (let p = 35; p <= 130; p++) out.mt.p2.push(p);
    for (const te of out.mt.te) {
      process.stderr.write(':');
      const pS = D.saturationAtTemperature(f, te + K).dewPressurePa, hE = [], rz = [], hz = [], tz = [];
      for (const u of out.mt.ueh) {
        const tEin = te + K + Math.max(0.2, u);
        hE.push(r4(H(f, pS, tEin))); rz.push(r4(D.state(f, 'D', 'P', pS, 'T', tEin)));
        const zh = [], zt = [];
        for (const p2 of out.mt.p2) { const v = verdichtung(f, pS, tEin, p2 * BAR, pKrit); zh.push(r4(v?.h2)); zt.push(r4(v?.t2)); }
        hz.push(zh); tz.push(zt);
      }
      out.mt.hEin.push(hE); out.mt.rho.push(rz); out.mt.h2.push(hz); out.mt.t2.push(tz);
    }
    // Mitteldrucksammler (Receiver) bei 35 bar
    const pMr = 35 * BAR, tMr = tSatDew(f, pMr);
    out.sammler = { p: 35, t: +(tMr - K).toFixed(2), hl: r4(H(f, pMr, tMr - 0.02)), hv: r4(H(f, pMr, tMr + 0.02)) };
  }
  return out;
}

const liste = process.env.MEDIUM ? process.env.MEDIUM.split(',') : ['R513A', 'R448A', 'R744'];
const daten = { quelle: 'CoolProp 8 über RohrRunner', medien: {} };
for (const f of liste) { process.stderr.write(`\n${f} `); daten.medien[f] = medium(f); }
const js = `// Automatisch erzeugt mit tools/generate-kreisprozess.mjs – nicht von Hand bearbeiten.\n` +
  `// Kreisprozess-Tabellen (bar, °C, kJ/kg) für das log p,h-Diagramm und die Leistungszahl.\n` +
  `(function (root) { const data = ${JSON.stringify(daten)};\n` +
  `if (typeof module !== 'undefined' && module.exports) module.exports = data; else root.RohrKreisprozessDaten = data; })(typeof globalThis !== 'undefined' ? globalThis : this);\n`;
writeFileSync(new URL(process.env.AUSGABE || 'data/kreisprozess.js', gameRoot), js);
console.log('\nfertig:', liste.join(', '));
