// „Planungsbüro“: berechnet eine Referenzlösung für den aktuellen Bauzustand.
// Trassierung: Steinerbaum-Heuristik nach Takahashi–Matsuyama auf dem Raster
// (Dijkstra mit Richtungszustand, damit Bögen etwas kosten), mehrere Startreihenfolgen.
// Dimensionierung: kleinste Rohre nach Geschwindigkeit, Steigleitungen nach Ölrückführung,
// danach gezielte Vergrößerung auf dem ungünstigsten Pfad mit dem besten Nutzen je Euro.
(function (root) {
  const G = root.RRGame = root.RRGame || {};
  const N = () => G.netz;

  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  class Heap {
    constructor() { this.a = []; }
    push(p, v) { const a = this.a; a.push([p, v]); let i = a.length - 1; while (i > 0) { const j = (i - 1) >> 1; if (a[j][0] <= a[i][0]) break; [a[i], a[j]] = [a[j], a[i]]; i = j; } }
    pop() {
      const a = this.a, top = a[0], last = a.pop();
      if (a.length) { a[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < a.length && a[l][0] < a[m][0]) m = l; if (r < a.length && a[r][0] < a[m][0]) m = r; if (m === i) break; [a[i], a[m]] = [a[m], a[i]]; i = m; } }
      return top;
    }
    get size() { return this.a.length; }
  }

  function trassiere(state, kreis, reihenfolge) {
    const { xy, kante, zellTyp, belegteZellen } = N();
    const Z = G.ZELLE, P = G.PREISE;
    const welt = state.welt, verbund = state.verbunde[kreis];
    const belegt = belegteZellen(state);
    const ziele = state.kuehlstellen.filter(k => k.kreis === kreis);
    const rohre = {}, grad = new Map(), baum = new Set([xy(verbund.x, verbund.y)]);
    const offen = new Set(ziele.map(k => xy(k.x, k.y)));
    const SCHRITT = 2 * 25, BOGEN = 8, T = 13;

    const zellKosten = (x, y) => {
      const t = zellTyp(welt, x, y);
      if (t === Z.SAEULE || t === Z.AUSSEN) return Infinity;
      return SCHRITT + (t === Z.WAND ? P.wanddurchbruch : t === Z.BRANDSCHUTZ ? P.brandschutz : 0);
    };

    function suche(zielFilter) {
      const dist = new Map(), vor = new Map(), heap = new Heap();
      for (const c of baum) {
        const t = belegt.get(c), g = grad.get(c) || 0;
        if (t && t.art === 'verbund' ? g >= 1 : t ? true : g >= 3) continue;
        const start = t ? 0 : (g >= 2 ? T : 0);
        const s = `${c}#-1`;
        dist.set(s, start); heap.push(start, s);
      }
      while (heap.size) {
        const [d, s] = heap.pop();
        if (d > dist.get(s)) continue;
        const [c, dirS] = s.split('#'), dir = Number(dirS);
        if (offen.has(c) && zielFilter(c)) {
          const pfad = [c]; let cur = s;
          while (vor.has(cur)) { cur = vor.get(cur); pfad.push(cur.split('#')[0]); }
          return pfad.reverse();
        }
        if (dir !== -1 && belegt.has(c)) continue; // durch Endpunkte nicht hindurch
        const [x, y] = N().parse(c);
        for (let i = 0; i < 4; i++) {
          const nx = x + DIRS[i][0], ny = y + DIRS[i][1], n = xy(nx, ny);
          if (baum.has(n)) continue;
          const b = belegt.get(n);
          if (b && !(offen.has(n) && zielFilter(n))) continue;
          const kz = zellKosten(nx, ny);
          if (!isFinite(kz)) continue;
          const nd = d + kz + (dir !== -1 && dir !== i ? BOGEN : 0), ns = `${n}#${i}`;
          if (nd < (dist.get(ns) ?? Infinity)) { dist.set(ns, nd); vor.set(ns, s); heap.push(nd, ns); }
        }
      }
      return null;
    }

    const anhaengen = pfad => {
      for (let i = 1; i < pfad.length; i++) {
        const a = pfad[i - 1], b = pfad[i];
        rohre[kante(a, b)] = 0;
        grad.set(a, (grad.get(a) || 0) + 1); grad.set(b, (grad.get(b) || 0) + 1);
        baum.add(a); baum.add(b);
      }
      offen.delete(pfad[pfad.length - 1]);
    };

    for (const erst of reihenfolge) {
      if (!offen.has(erst)) continue;
      const p = suche(c => c === erst);
      if (p) anhaengen(p); else offen.delete(erst);
    }
    let sicher = 0;
    while (offen.size && sicher++ < 500) {
      const p = suche(() => true);
      if (!p) break;
      anhaengen(p);
    }
    return { rohre, unerreicht: offen.size };
  }

  function dimensioniere(state, kreis, physik) {
    const { analysiereKreis, strecken } = N();
    const GR = physik.GRENZEN, tk = N().tabelle(state, kreis), maxGi = physik.groessen(tk).length - 1, vMin = physik.vMinSteig(tk);
    const rohre = state.rohre[kreis];
    const nullAnalyse = analysiereKreis(state, kreis, physik);
    for (const [k, info] of Object.entries(nullAnalyse.kanten)) {
      let gi = 0;
      while (gi < maxGi && physik.geschwindigkeit(tk, gi, info.kW) > GR.vMaxMS) gi++;
      rohre[k] = gi;
    }
    // Steigleitungen: größte Dimension, die nachts noch Öl mitreißt
    const steigObjekte = [state.verbunde[kreis], ...state.kuehlstellen.filter(k => k.kreis === kreis && k.ug)];
    const setzeSteig = () => {
      const a = analysiereKreis(state, kreis, physik);
      for (const st of a.steig) {
        const edgeGi = rohre[st.kante];
        let best = 0;
        for (let g = 0; g <= edgeGi; g++) if (physik.geschwindigkeit(tk, g, st.kWNacht) >= vMin) best = g;
        st.ref.steigGi = best;
      }
    };
    for (const o of steigObjekte) if (o) { o.steigGi = null; o.steigGi2 = null; }
    setzeSteig();
    const streckenListe = strecken(state, kreis);
    for (let iter = 0; iter < 300; iter++) {
      const a = analysiereKreis(state, kreis, physik);
      let schlecht = null;
      for (const [id, r] of Object.entries(a.kuehlstellen)) if (r.verbunden && r.dK > GR.saugVerlustK && (!schlecht || r.dK > schlecht.dK)) schlecht = { id, dK: r.dK };
      if (!schlecht) break;
      const ks = state.kuehlstellen.find(k => k.id === schlecht.id);
      // Pfadkanten bestimmen
      const pfad = new Set();
      let cur = N().xy(ks.x, ks.y);
      while (a.parent.get(cur)) { pfad.add(N().kante(a.parent.get(cur), cur)); cur = a.parent.get(cur); }
      // Kandidaten analytisch bewerten (nur die geänderten Kanten neu rechnen)
      const P = N().preise(state, kreis, physik);
      const aeq = f => f === 'bogen' ? GR.aeqBogen : f === 'tAbzweig' ? GR.aeqTAbzweig : f === 'tDurchgang' ? GR.aeqTDurchgang : 0;
      const kantenVerlust = (info, g) => physik.verlustK(tk, g, info.kW, GR.zellenM + aeq(info.formteil) * physik.di(tk, g));
      const steigVerlust = (st, g) => physik.verlustK(tk, g, st.kW, st.laengeM + GR.aeqOelsack * physik.di(tk, g));
      let bester = null;
      const nimm = (gewinn, mehr, anwenden) => {
        const nutzen = gewinn / Math.max(1, mehr);
        if (gewinn > 1e-6 && (!bester || nutzen > bester.nutzen)) bester = { nutzen, anwenden };
      };
      for (const s of streckenListe) {
        if (!s.kanten.some(k => pfad.has(k))) continue;
        if (s.kanten.some(k => rohre[k] >= maxGi)) continue;
        let gewinn = 0, mehr = 0;
        for (const k of s.kanten) {
          const info = a.kanten[k], g = rohre[k];
          if (!info) continue;
          gewinn += kantenVerlust(info, g) - kantenVerlust(info, g + 1);
          mehr += (P.proM[g + 1] - P.proM[g]) * GR.zellenM;
        }
        nimm(gewinn, mehr, () => s.kanten.forEach(k => { rohre[k] = Math.min(maxGi, rohre[k] + 1); }));
      }
      for (const st of a.steig) {
        if (!pfad.has(st.kante)) continue;
        const o = st.ref, alt = o.steigGi;
        if (alt == null || alt + 1 > rohre[st.kante]) continue;
        if (physik.geschwindigkeit(tk, alt + 1, st.kWNacht) < vMin) continue;
        nimm(steigVerlust(st, alt) - steigVerlust(st, alt + 1), (P.proM[alt + 1] - P.proM[alt]) * st.laengeM + 3 * (P.bogen[alt + 1] - P.bogen[alt]), () => { o.steigGi = alt + 1; });
      }
      if (!bester) break;
      bester.anwenden();
    }
  }

  function mulberry(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  /** Referenzlösung für alle Kreise. Liefert {state, kosten, gueltig}. */
  function referenz(state, physik, versuche = 8) {
    const { xy, kostenPositionen, summe, analysiere } = N();
    const ergebnis = { rohre: {}, steig: {}, kosten: 0, gueltig: true };
    const basis = JSON.parse(JSON.stringify({ welt: state.welt, verbunde: state.verbunde, kuehlstellen: state.kuehlstellen, lastFaktor: state.lastFaktor || 1, co2: !!state.co2 }));
    for (const kreis of Object.keys(state.verbunde)) {
      const v = state.verbunde[kreis];
      if (!v) continue;
      const ziele = state.kuehlstellen.filter(k => k.kreis === kreis);
      const dist = k => Math.abs(k.x - v.x) + Math.abs(k.y - v.y);
      const fern = ziele.slice().sort((a, b) => dist(b) - dist(a));
      const rng = mulberry(ziele.length * 7919 + v.x * 31 + v.y);
      const reihen = [[], fern.slice(0, 1).map(k => xy(k.x, k.y)), fern.slice(0, 2).map(k => xy(k.x, k.y))];
      for (let i = reihen.length; i < versuche; i++) reihen.push([ziele[Math.floor(rng() * ziele.length)]].filter(Boolean).map(k => xy(k.x, k.y)));
      let best = null;
      for (const reihe of reihen) {
        const s = JSON.parse(JSON.stringify(basis));
        s.rohre = { [kreis]: {} };
        for (const k of Object.keys(s.verbunde)) if (k !== kreis) s.verbunde[k] = null;
        const t = trassiere(s, kreis, reihe);
        s.rohre[kreis] = t.rohre;
        dimensioniere(s, kreis, physik);
        const a = analysiere(s, physik).kreise[kreis];
        const harte = a.probleme.filter(p => p.art !== 'geraeusch').length + t.unerreicht;
        const kosten = summe(kostenPositionen(s, physik));
        if (!best || harte < best.harte || (harte === best.harte && kosten < best.kosten)) best = { harte, kosten, s };
      }
      ergebnis.rohre[kreis] = best.s.rohre[kreis];
      ergebnis.steig[kreis] = { verbund: best.s.verbunde[kreis].steigGi, ks: Object.fromEntries(best.s.kuehlstellen.filter(k => k.kreis === kreis && k.ug).map(k => [k.id, k.steigGi])) };
      ergebnis.kosten += best.kosten;
      if (best.harte) ergebnis.gueltig = false;
    }
    return ergebnis;
  }

  G.referenz = { trassiere, dimensioniere, referenz, mulberry };
})(typeof globalThis !== 'undefined' ? globalThis : this);
