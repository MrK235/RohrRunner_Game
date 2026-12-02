// log p,h-Diagramm auf Canvas: Nassdampfglocke, kritischer Punkt und Kreisprozess(e).
(function (root) {
  const G = root.RRGame = root.RRGame || {};

  const FARBEN = {
    hinter: '#0e1a1f', raster: 'rgba(255,255,255,.07)', achse: '#8fa9b0', glocke: 'rgba(56,191,224,.10)', siede: '#38bfe0', tau: '#f0a634',
    krit: '#ff5d55', saug: '#ffd08a', prozess: '#2fd19a', lt: '#8f74ff', text: '#dfe9eb'
  };

  /**
   * zeichne(canvas, { glocke, kritisch, prozess, saugHervorheben })
   * glocke: [[t, pSiede, pTau, hFluessig, hDampf], …] in °C, bar, kJ/kg
   * prozess: { punkte: [{nr, p, h, name}], linien: [[von, nach, name]], art }
   */
  function zeichne(canvas, opt) {
    const dpr = Math.min(3, root.devicePixelRatio || 1);
    const W = canvas.clientWidth || 320, H = canvas.clientHeight || 220;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = FARBEN.hinter; ctx.fillRect(0, 0, W, H);

    const { glocke, prozess, kritisch } = opt;
    const pk = prozess.punkte;
    // Achsenbereiche aus Glocke und Prozess
    let hMin = Math.min(...glocke.map(g => g[3]), ...pk.map(p => p.h)) - 15;
    let hMax = Math.max(...glocke.map(g => g[4]), ...pk.map(p => p.h)) + 20;
    let pMin = Math.min(...pk.map(p => p.p)) * 0.6, pMax = Math.max(...pk.map(p => p.p), kritisch ? kritisch.p : 0) * 1.6;
    pMin = Math.max(pMin, Math.min(...glocke.map(g => g[2])));
    const rand = { l: 40, r: 10, o: 10, u: 26 };
    const x = h => rand.l + (h - hMin) / (hMax - hMin) * (W - rand.l - rand.r);
    const y = p => H - rand.u - (Math.log10(p) - Math.log10(pMin)) / (Math.log10(pMax) - Math.log10(pMin)) * (H - rand.o - rand.u);

    // Raster und Achsen
    ctx.font = '10px system-ui'; ctx.fillStyle = FARBEN.achse; ctx.strokeStyle = FARBEN.raster; ctx.lineWidth = 1;
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    for (const p of [0.5, 1, 2, 5, 10, 20, 30, 50, 70, 100, 150]) {
      if (p < pMin || p > pMax) continue;
      ctx.beginPath(); ctx.moveTo(rand.l, y(p)); ctx.lineTo(W - rand.r, y(p)); ctx.stroke();
      ctx.fillText(`${String(p).replace('.', ',')}`, rand.l - 4, y(p));
    }
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    const schritt = (hMax - hMin) > 250 ? 100 : 50;
    for (let h = Math.ceil(hMin / schritt) * schritt; h <= hMax; h += schritt) {
      ctx.beginPath(); ctx.moveTo(x(h), rand.o); ctx.lineTo(x(h), H - rand.u); ctx.stroke();
      ctx.fillText(String(h), x(h), H - rand.u + 4);
    }
    ctx.save(); ctx.translate(10, rand.o + (H - rand.o - rand.u) / 2); ctx.rotate(-Math.PI / 2); ctx.textAlign = 'center'; ctx.fillText('p in bar (log)', 0, 0); ctx.restore();
    ctx.textAlign = 'right'; ctx.fillText('h in kJ/kg', W - rand.r, H - 12);

    // Nassdampfglocke
    const sichtbar = glocke.filter(g => g[1] >= pMin * 0.8 && g[1] <= pMax);
    if (sichtbar.length > 1) {
      ctx.beginPath();
      sichtbar.forEach((g, i) => { const px = x(g[3]), py = y(g[1]); if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); });
      for (let i = sichtbar.length - 1; i >= 0; i--) ctx.lineTo(x(sichtbar[i][4]), y(sichtbar[i][2]));
      ctx.closePath(); ctx.fillStyle = FARBEN.glocke; ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = FARBEN.siede; ctx.beginPath(); sichtbar.forEach((g, i) => { const px = x(g[3]), py = y(g[1]); if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); }); ctx.stroke();
      ctx.strokeStyle = FARBEN.tau; ctx.beginPath(); sichtbar.forEach((g, i) => { const px = x(g[4]), py = y(g[2]); if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); }); ctx.stroke();
    }
    if (kritisch && kritisch.p <= pMax) {
      const kx = (sichtbar.length ? (sichtbar[sichtbar.length - 1][3] + sichtbar[sichtbar.length - 1][4]) / 2 : 0);
      ctx.fillStyle = FARBEN.krit; ctx.beginPath(); ctx.arc(x(kx), y(kritisch.p), 4, 0, Math.PI * 2); ctx.fill();
      ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(255,93,85,.45)'; ctx.beginPath(); ctx.moveTo(rand.l, y(kritisch.p)); ctx.lineTo(W - rand.r, y(kritisch.p)); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = FARBEN.krit; ctx.textAlign = 'left'; ctx.textBaseline = 'bottom'; ctx.font = '700 10px system-ui';
      ctx.fillText(`kritischer Punkt ${String(kritisch.t).replace('.', ',')} °C / ${String(kritisch.p.toFixed(1)).replace('.', ',')} bar`, rand.l + 4, y(kritisch.p) - 2);
    }

    // Kreisprozess
    const P = nr => pk.find(p => p.nr === nr);
    for (const [a, b, name] of prozess.linien) {
      const A = P(a), B = P(b); if (!A || !B) continue;
      const saug = /Saugleitung/.test(name), lt = /LT/.test(name);
      ctx.strokeStyle = saug ? FARBEN.saug : lt ? FARBEN.lt : FARBEN.prozess;
      ctx.lineWidth = saug ? 3.5 : 2;
      ctx.beginPath(); ctx.moveTo(x(A.h), y(A.p)); ctx.lineTo(x(B.h), y(B.p)); ctx.stroke();
      // Pfeil in der Mitte
      const mx = (x(A.h) + x(B.h)) / 2, my = (y(A.p) + y(B.p)) / 2, w = Math.atan2(y(B.p) - y(A.p), x(B.h) - x(A.h));
      if (Math.hypot(x(B.h) - x(A.h), y(B.p) - y(A.p)) > 18) {
        ctx.fillStyle = ctx.strokeStyle; ctx.beginPath();
        ctx.moveTo(mx + Math.cos(w) * 5, my + Math.sin(w) * 5);
        ctx.lineTo(mx + Math.cos(w + 2.5) * 5, my + Math.sin(w + 2.5) * 5);
        ctx.lineTo(mx + Math.cos(w - 2.5) * 5, my + Math.sin(w - 2.5) * 5); ctx.fill();
      }
    }
    ctx.font = '700 10px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const p of pk) {
      const px = x(p.h), py = y(p.p);
      ctx.fillStyle = '#0e1a1f'; ctx.beginPath(); ctx.arc(px, py, 7, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = FARBEN.text; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.fillStyle = FARBEN.text; ctx.fillText(String(p.nr), px, py + 0.5);
    }
  }

  /**
   * Jahresdauerlinie: Betriebszustände nach Last sortiert, Breite = Stunden im Jahr.
   * Blau = Kältebedarf, grüne Linie = mögliche Verbundleistung, rot = Leistungsmangel, orange = Takten über der Grenze.
   */
  function zeichneDauerlinie(canvas, zustaende, startsMax) {
    const dpr = Math.min(3, root.devicePixelRatio || 1);
    const W = canvas.clientWidth || 320, H = canvas.clientHeight || 170;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = FARBEN.hinter; ctx.fillRect(0, 0, W, H);
    const z = zustaende.slice().sort((a, b) => b.q - a.q);
    const summeH = z.reduce((s, x) => s + x.h, 0), qMax = Math.max(...z.map(x => Math.max(x.q, x.kapazitaet))) * 1.12;
    const rand = { l: 34, r: 8, o: 8, u: 22 };
    const x = h => rand.l + h / summeH * (W - rand.l - rand.r), y = q => H - rand.u - q / qMax * (H - rand.o - rand.u);
    ctx.font = '10px system-ui'; ctx.fillStyle = FARBEN.achse; ctx.strokeStyle = FARBEN.raster; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    const schritt = qMax > 60 ? 20 : qMax > 25 ? 10 : 5;
    for (let q = 0; q <= qMax; q += schritt) { ctx.beginPath(); ctx.moveTo(rand.l, y(q)); ctx.lineTo(W - rand.r, y(q)); ctx.stroke(); ctx.fillText(`${q}`, rand.l - 4, y(q)); }
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    for (let h = 0; h <= 8760; h += 2190) ctx.fillText(`${h} h`, x(h * summeH / 8760), H - rand.u + 4);
    ctx.save(); ctx.translate(9, rand.o + (H - rand.o - rand.u) / 2); ctx.rotate(-Math.PI / 2); ctx.fillText('kW', 0, 0); ctx.restore();
    let h0 = 0;
    for (const s of z) {
      const x0 = x(h0), x1 = x(h0 + s.h); h0 += s.h;
      ctx.fillStyle = s.defizit > 0.01 ? 'rgba(255,93,85,.75)' : s.starts > startsMax ? 'rgba(240,166,52,.75)' : 'rgba(56,191,224,.55)';
      ctx.fillRect(x0 + 0.5, y(s.q), Math.max(1, x1 - x0 - 1), y(0) - y(s.q));
      ctx.strokeStyle = s.defizit > 0.01 ? '#ff5d55' : '#2fd19a'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(x0, y(s.kapazitaet)); ctx.lineTo(x1, y(s.kapazitaet)); ctx.stroke();
      if (x1 - x0 > 22) { ctx.fillStyle = '#dfe9eb'; ctx.font = '10px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; ctx.fillText(s.name.split(' ')[0], (x0 + x1) / 2, y(s.q) - 2); }
    }
  }

  G.diagramm = { zeichne, zeichneDauerlinie, FARBEN };
})(typeof globalThis !== 'undefined' ? globalThis : this);
