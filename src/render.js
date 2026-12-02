// Canvas-Darstellung des Marktes, des Rohrnetzes und der Betriebssimulation.
(function (root) {
  const G = root.RRGame = root.RRGame || {};

  const FARBE = {
    boden: '#1a2c33', bodenLinie: 'rgba(255,255,255,.035)', maschinenraum: '#223a44', wand: '#5b6b70', brandschutz: '#8a3b2c',
    saeule: '#3b474b', aussen: '#0c171b', nk: '#2aa7d0', tk: '#8f74ff', kupfer: '#e08a4f', ok: '#2fd19a', knapp: '#f0a634', schlecht: '#ff5d55', grau: '#6f878e'
  };

  function erstelle(canvas) {
    const ctx = canvas.getContext('2d');
    let dpr = 1, cw = 0, ch = 0, cell = 20, ox = 0, oy = 0, rows = 1, cols = 1;

    let zoom = 1, panX = 0, panY = 0;
    const ZOOM_MAX = 4;

    function layout(state) {
      const r = canvas.getBoundingClientRect();
      dpr = Math.min(3, root.devicePixelRatio || 1);
      cw = r.width; ch = r.height;
      if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) { canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr); }
      cols = state.welt.w; rows = Math.max(1, state.welt.bebautBisY);
      const basis = Math.max(10, Math.floor(Math.min((cw - 12) / cols, (ch - 12) / rows)));
      cell = basis * zoom;
      const w = cols * cell, h = rows * cell;
      ox = w <= cw ? (cw - w) / 2 : Math.max(cw - w - 6, Math.min(6, panX));
      oy = h <= ch ? 6 : Math.max(ch - h - 6, Math.min(6, panY));
      panX = ox; panY = oy;
    }

    /** Zoom um einen Bildschirmpunkt (px, py); faktor > 1 vergrößert. */
    function zoomUm(faktor, px, py) {
      const neu = Math.max(1, Math.min(ZOOM_MAX, zoom * faktor)), echt = neu / zoom;
      panX = px - (px - ox) * echt; panY = py - (py - oy) * echt; zoom = neu;
    }
    function verschiebe(dx, dy) { panX = ox + dx; panY = oy + dy; }
    function zurueckSetzen() { zoom = 1; panX = 0; panY = 0; }

    const mitte = (x, y) => [ox + (x + 0.5) * cell, oy + (y + 0.5) * cell];
    function versatz(kreis, hatBeide) { if (!hatBeide) return 0; return (kreis === 'TK' ? 1 : -1) * cell * 0.11; }

    function zelleBei(px, py) {
      const x = Math.floor((px - ox) / cell), y = Math.floor((py - oy) / cell);
      return { x, y, fx: (px - ox) / cell - 0.5, fy: (py - oy) / cell - 0.5 };
    }

    function rundRect(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }

    function breite(gi) { return Math.max(2, cell * (0.12 + gi * 0.03)); }

    function zeichneZellen(state) {
      const Z = G.ZELLE, welt = state.welt;
      ctx.fillStyle = FARBE.aussen; ctx.fillRect(0, 0, cw, ch);
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
        const t = welt.zellen[y * welt.w + x], px = ox + x * cell, py = oy + y * cell;
        ctx.fillStyle = t === Z.MASCHINENRAUM ? FARBE.maschinenraum : t === Z.WAND ? FARBE.wand : t === Z.BRANDSCHUTZ ? FARBE.brandschutz : t === Z.SAEULE ? FARBE.boden : t === Z.AUSSEN ? FARBE.aussen : FARBE.boden;
        ctx.fillRect(px, py, cell, cell);
        if (t === Z.BRANDSCHUTZ) {
          ctx.save(); ctx.beginPath(); ctx.rect(px, py, cell, cell); ctx.clip();
          ctx.strokeStyle = 'rgba(255,180,140,.28)'; ctx.lineWidth = 2;
          for (let i = -cell; i < cell * 2; i += cell / 3) { ctx.beginPath(); ctx.moveTo(px + i, py); ctx.lineTo(px + i - cell, py + cell); ctx.stroke(); }
          ctx.restore();
        }
        if (t === Z.SAEULE) { ctx.fillStyle = FARBE.saeule; const m = cell * 0.18; ctx.fillRect(px + m, py + m, cell - 2 * m, cell - 2 * m); ctx.strokeStyle = 'rgba(255,255,255,.15)'; ctx.strokeRect(px + m, py + m, cell - 2 * m, cell - 2 * m); }
        if (t === Z.FREI || t === Z.MASCHINENRAUM) { ctx.strokeStyle = FARBE.bodenLinie; ctx.lineWidth = 1; ctx.strokeRect(px + 0.5, py + 0.5, cell - 1, cell - 1); }
      }
      // Beschriftung Technikzentrale
      if (cell >= 18) { ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.font = `700 ${Math.round(cell * 0.2)}px system-ui`; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillText('TECHNIK OG', ox + 3, oy + 3); }
    }

    /** Alte (ausgebaute) Trasse nach dem CO₂-Umstieg als gestrichelte Vorlage */
    function zeichneAltTrasse(state) {
      const N = G.netz, hatBeide = !!state.verbunde.TK;
      ctx.save(); ctx.setLineDash([cell * 0.14, cell * 0.12]); ctx.lineCap = 'round'; ctx.lineWidth = Math.max(2, cell * 0.1);
      for (const kreis of ['NK', 'TK']) {
        const off = versatz(kreis, hatBeide);
        ctx.strokeStyle = kreis === 'NK' ? 'rgba(42,167,208,.35)' : 'rgba(143,116,255,.35)';
        for (const k of state.altTrasse[kreis] || []) {
          if (state.rohre[kreis] && state.rohre[kreis][k] != null) continue;
          const [p, q] = N.enden(k), [ax, ay] = N.parse(p), [bx, by] = N.parse(q);
          const [x1, y1] = mitte(ax, ay), [x2, y2] = mitte(bx, by);
          ctx.beginPath(); ctx.moveTo(x1 + off, y1 + off); ctx.lineTo(x2 + off, y2 + off); ctx.stroke();
        }
      }
      ctx.restore();
    }

    function zeichneRohre(state, a, opts) {
      const N = G.netz, hatBeide = !!state.verbunde.TK;
      for (const kreis of ['NK', 'TK']) {
        const rohre = state.rohre[kreis];
        if (!rohre) continue;
        const off = versatz(kreis, hatBeide), farbe = FARBE[kreis.toLowerCase()];
        const info = a.kreise[kreis];
        const gedimmt = opts.kreisAktiv && opts.kreisAktiv !== kreis && hatBeide;
        ctx.globalAlpha = gedimmt ? 0.45 : 1;
        ctx.lineCap = 'round';
        // Isolierung
        for (const [k, gi] of Object.entries(rohre)) {
          const [p, q] = N.enden(k), [ax, ay] = N.parse(p), [bx, by] = N.parse(q);
          const [x1, y1] = mitte(ax, ay), [x2, y2] = mitte(bx, by);
          const ki = info && info.kanten[k];
          ctx.strokeStyle = farbe; ctx.lineWidth = breite(gi) + 4;
          if (ki && ki.geraeusch) { ctx.strokeStyle = FARBE.schlecht; }
          if (!ki) ctx.strokeStyle = FARBE.grau;
          if (opts.hervorheben && opts.hervorheben.has(k)) { ctx.shadowColor = '#fff'; ctx.shadowBlur = 12; }
          ctx.beginPath(); ctx.moveTo(x1 + off, y1 + off); ctx.lineTo(x2 + off, y2 + off); ctx.stroke();
          ctx.shadowBlur = 0;
        }
        // Kupferkern
        for (const [k, gi] of Object.entries(rohre)) {
          const [p, q] = N.enden(k), [ax, ay] = N.parse(p), [bx, by] = N.parse(q);
          const [x1, y1] = mitte(ax, ay), [x2, y2] = mitte(bx, by);
          ctx.strokeStyle = FARBE.kupfer; ctx.lineWidth = Math.max(1, breite(gi) * 0.45);
          ctx.beginPath(); ctx.moveTo(x1 + off, y1 + off); ctx.lineTo(x2 + off, y2 + off); ctx.stroke();
        }
        // T-Stücke
        if (info) for (const [c, art] of Object.entries(info.zellen)) {
          if (art !== 't' && art !== 'kreuz') continue;
          const [x, y] = N.parse(c), [cx, cy] = mitte(x, y);
          ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx + off, cy + off, Math.max(2, cell * 0.07), 0, Math.PI * 2); ctx.fill();
        }
        // Totleitungen markieren
        if (info) for (const p of info.probleme) {
          if (p.art !== 'totleitung' || !p.zelle) continue;
          const [x, y] = N.parse(p.zelle), [cx, cy] = mitte(x, y);
          ctx.fillStyle = FARBE.knapp; ctx.font = `${Math.round(cell * 0.42)}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('⚠', cx + off, cy + off);
        }
        // Dimensionen beschriften
        if (opts.beschriften && cell >= 16) {
          for (const s of N.strecken(state, kreis)) {
            const k = s.kanten[Math.floor(s.kanten.length / 2)], gi = rohre[k];
            const [p, q] = N.enden(k), [ax, ay] = N.parse(p), [bx, by] = N.parse(q);
            const [x1, y1] = mitte(ax, ay), [x2, y2] = mitte(bx, by);
            const tx = (x1 + x2) / 2 + off, ty = (y1 + y2) / 2 + off;
            const label = G.kurzMass(G.physikAktiv.groessen(G.netz.tabelle(state, kreis))[gi]);
            ctx.font = `800 ${Math.round(Math.max(9, cell * 0.26))}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            const w = ctx.measureText(label).width + 6;
            ctx.fillStyle = 'rgba(10,20,24,.9)'; rundRect(tx - w / 2, ty - cell * 0.18, w, cell * 0.36, 4); ctx.fill();
            ctx.fillStyle = FARBE.kupfer; ctx.fillText(label, tx, ty + 0.5);
          }
        }
        ctx.globalAlpha = 1;
      }
    }

    function statusFarbe(r) {
      if (!r || !r.verbunden) return FARBE.grau;
      if (r.dK > G.GRENZEN.saugVerlustK) return FARBE.schlecht;
      if (r.dK > G.GRENZEN.saugVerlustK * 0.75) return FARBE.knapp;
      return FARBE.ok;
    }

    function zeichneEndpunkte(state, a, opts, zeit) {
      const fs = Math.round(cell * 0.48);
      for (const [kreis, v] of Object.entries(state.verbunde)) {
        if (!v) continue;
        const [cx, cy] = mitte(v.x, v.y), s = cell * 0.86, farbe = FARBE[kreis.toLowerCase()];
        ctx.fillStyle = '#0e1a1f'; rundRect(cx - s / 2, cy - s / 2, s, s, cell * 0.16); ctx.fill();
        ctx.strokeStyle = farbe; ctx.lineWidth = 3; ctx.stroke();
        ctx.fillStyle = farbe; ctx.font = `900 ${Math.round(cell * 0.28)}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const co2 = G.netz.medium(state, kreis) === 'R744';
        ctx.fillText(co2 ? (kreis === 'NK' ? 'MT' : 'LT') : kreis, cx, cy - cell * 0.14);
        ctx.font = `700 ${Math.round(cell * 0.17)}px system-ui`; ctx.fillStyle = co2 ? '#9ff0c8' : '#dfe9eb';
        ctx.fillText(co2 ? 'CO₂' : G.netz.medium(state, kreis), cx, cy + cell * 0.18);
        zeichneSteig(a, kreis, v, cx, cy);
      }
      for (const ks of state.kuehlstellen) {
        const [cx, cy] = mitte(ks.x, ks.y), s = cell * 0.86;
        const r = a.kreise[ks.kreis]?.kuehlstellen[ks.id];
        const farbe = statusFarbe(r);
        if (ks.neu && opts.phase === 'bau') {
          const puls = 0.5 + 0.5 * Math.sin(zeit / 250);
          ctx.fillStyle = `rgba(240,166,52,${0.15 + puls * 0.25})`; ctx.beginPath(); ctx.arc(cx, cy, cell * (0.62 + puls * 0.08), 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = '#0e1a1f'; rundRect(cx - s / 2, cy - s / 2, s, s, cell * 0.2); ctx.fill();
        ctx.strokeStyle = farbe; ctx.lineWidth = Math.max(2, cell * 0.08); ctx.stroke();
        // Kreis-Kennung
        ctx.fillStyle = FARBE[ks.kreis.toLowerCase()]; ctx.beginPath(); ctx.arc(cx - s / 2 + cell * 0.1, cy - s / 2 + cell * 0.1, cell * 0.08, 0, Math.PI * 2); ctx.fill();
        ctx.font = `${fs}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(ks.icon, cx, cy - cell * 0.07);
        if (cell >= 22) {
          ctx.fillStyle = '#dfe9eb'; ctx.font = `700 ${Math.round(cell * 0.2)}px system-ui`;
          ctx.fillText(`${G.welt.fmt(ks.kW)}`, cx, cy + cell * 0.3);
        }
        if (opts.sim && r && r.verbunden && r.dK <= G.GRENZEN.saugVerlustK) zeichneFrost(cx, cy, s, zeit, ks.id);
        if (opts.sim && farbe === FARBE.schlecht) { const p = 0.5 + 0.5 * Math.sin(zeit / 120); ctx.strokeStyle = `rgba(255,93,85,${p})`; ctx.lineWidth = 4; rundRect(cx - s / 2 - 3, cy - s / 2 - 3, s + 6, s + 6, cell * 0.24); ctx.stroke(); }
        if (ks.ug) {
          ctx.fillStyle = '#0e1a1f'; rundRect(cx + s / 2 - cell * 0.34, cy - s / 2 - cell * 0.12, cell * 0.44, cell * 0.26, 4); ctx.fill();
          ctx.fillStyle = '#f0b07a'; ctx.font = `800 ${Math.round(cell * 0.17)}px system-ui`; ctx.fillText('UG', cx + s / 2 - cell * 0.12, cy - s / 2 + 0.01 * cell);
          zeichneSteig(a, ks.kreis, ks, cx, cy, true);
        }
      }
    }

    let steigFlaechen = [];
    function zeichneSteig(a, kreis, obj, cx, cy, unten) {
      const st = a.kreise[kreis]?.steig.find(s => s.ref === obj);
      if (!st) return;
      const gr = G.physikAktiv.groessen(G.netz.tabelle(G.renderState, kreis)), mm = g => G.kurzMass(gr[g]);
      const masse = st.gi2 == null ? `${mm(st.gi)}` : `${mm(st.gi)}+${mm(st.gi2)}`;
      const label = cell >= 26 ? `⬆ Steigl. ${masse}` : `⬆${masse}`;
      const oben = !unten && obj.kreis === 'NK' && obj.y > 0;
      const bx = cx, by = oben ? cy - cell * 0.64 : cy + cell * 0.64;
      ctx.font = `800 ${Math.round(Math.max(10, cell * 0.24))}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const w = ctx.measureText(label).width + 10, h = Math.max(16, cell * 0.34);
      const puls = st.oelOk ? 0 : 0.5 + 0.5 * Math.sin(performance.now() / 180);
      ctx.fillStyle = st.oelOk ? 'rgba(10,20,24,.94)' : `rgba(${90 + puls * 60},45,0,.96)`;
      rundRect(bx - w / 2, by - h / 2, w, h, 6); ctx.fill();
      ctx.strokeStyle = st.oelOk ? FARBE.ok : FARBE.knapp; ctx.lineWidth = st.oelOk ? 1.5 : 2.5; ctx.stroke();
      ctx.fillStyle = st.oelOk ? '#dfe9eb' : '#ffd08a'; ctx.fillText(label, bx, by + 0.5);
      steigFlaechen.push({ x: bx - w / 2 - 4, y: by - h / 2 - 4, w: w + 8, h: h + 8, obj, kreis });
    }

    /** Steigleitungs-Plakette unter einem Bildschirmpunkt (oder null). */
    function steigBei(px, py) {
      return steigFlaechen.find(f => px >= f.x && px <= f.x + f.w && py >= f.y && py <= f.y + f.h) || null;
    }

    function zeichneFrost(cx, cy, s, zeit, id) {
      let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) | 0;
      ctx.fillStyle = 'rgba(200,240,255,.85)';
      for (let i = 0; i < 4; i++) {
        const t = ((zeit / 1400 + i / 4 + (h & 255) / 255) % 1);
        const ang = (h % 7) + i * 1.7, rr = s * 0.55;
        const x = cx + Math.cos(ang) * rr * (0.6 + 0.4 * t), y = cy + Math.sin(ang) * rr * (0.6 + 0.4 * t) - t * cell * 0.2;
        ctx.globalAlpha = 1 - t; ctx.font = `${Math.round(cell * 0.22)}px system-ui`; ctx.fillText('❄', x, y);
      }
      ctx.globalAlpha = 1;
    }

    function zeichnePartikel(state, a, zeit, nacht) {
      const N = G.netz, hatBeide = !!state.verbunde.TK;
      for (const [kreis, info] of Object.entries(a.kreise)) {
        const off = versatz(kreis, hatBeide);
        for (const ki of Object.values(info.kanten)) {
          const v = nacht ? ki.vNacht : ki.v;
          if (v <= 0) continue;
          const [ax, ay] = N.parse(ki.von), [bx, by] = N.parse(ki.nach);
          const [x1, y1] = mitte(ax, ay), [x2, y2] = mitte(bx, by);
          const tempo = v / 9; // Zellen je Sekunde (visuell)
          let h = 0; for (const c of ki.kante) h = (h * 33 + c.charCodeAt(0)) | 0;
          for (let i = 0; i < 2; i++) {
            const t = ((zeit / 1000) * tempo + i / 2 + (h & 1023) / 1024) % 1;
            const x = x1 + (x2 - x1) * t + off, y = y1 + (y2 - y1) * t + off;
            ctx.fillStyle = ki.geraeusch ? '#ffd2cf' : kreis === 'TK' ? '#e3dbff' : '#d8f6ff';
            ctx.beginPath(); ctx.arc(x, y, Math.max(1.5, breite(ki.gi) * 0.28), 0, Math.PI * 2); ctx.fill();
          }
        }
        // Öltropfen an Steigleitungen, die nachts versagen
        if (nacht) for (const st of info.steig) {
          if (st.oelOk) continue;
          const [cx, cy] = mitte(st.ref.x, st.ref.y);
          const p = (zeit / 600) % 1;
          ctx.fillStyle = `rgba(240,190,60,${1 - p})`; ctx.font = `${Math.round(cell * 0.4)}px system-ui`; ctx.textAlign = 'center';
          ctx.fillText('🛢', cx + cell * 0.45, cy + cell * 0.2 + p * cell * 0.3);
        }
      }
    }

    function zeichneEntwurf(state, entwurf) {
      if (!entwurf || entwurf.zellen.length < 1) return;
      const N = G.netz, hatBeide = !!state.verbunde.TK, off = versatz(entwurf.kreis, hatBeide);
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.strokeStyle = entwurf.fehler ? 'rgba(255,93,85,.85)' : 'rgba(255,255,255,.75)';
      ctx.lineWidth = breite(entwurf.gi) + 6;
      ctx.setLineDash([cell * 0.2, cell * 0.12]);
      ctx.beginPath();
      entwurf.zellen.forEach((c, i) => { const [x, y] = N.parse(c), [px, py] = mitte(x, y); if (i) ctx.lineTo(px + off, py + off); else ctx.moveTo(px + off, py + off); });
      ctx.stroke(); ctx.setLineDash([]);
      const [x, y] = N.parse(entwurf.zellen[0]), [px, py] = mitte(x, y);
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(px + off, py + off, cell * 0.12, 0, Math.PI * 2); ctx.fill();
    }

    function zeichneNacht(anteil) {
      if (anteil <= 0) return;
      ctx.fillStyle = `rgba(5,8,30,${0.45 * anteil})`; ctx.fillRect(0, 0, cw, ch);
    }

    function zeichne(r) {
      steigFlaechen = [];
      layout(r.state);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      zeichneZellen(r.state);
      G.renderState = r.state;
      if (r.state.altTrasse && r.phase === 'bau') zeichneAltTrasse(r.state);
      zeichneRohre(r.state, r.analyse, r);
      if (r.sim) zeichnePartikel(r.state, r.analyse, r.zeit, r.nachtAnteil > 0.5);
      zeichneEndpunkte(r.state, r.analyse, r, r.zeit);
      zeichneEntwurf(r.state, r.entwurf);
      if (r.sim) {
        zeichneNacht(r.nachtAnteil);
        ctx.fillStyle = '#fff'; ctx.font = `800 ${Math.round(Math.max(14, cell * 0.5))}px system-ui`; ctx.textAlign = 'right'; ctx.textBaseline = 'top';
        ctx.fillText(r.nachtAnteil > 0.5 ? '🌙 Nacht · Teillast' : '☀️ Tag · Volllast', cw - 10, 10);
        ctx.font = `600 ${Math.round(Math.max(11, cell * 0.32))}px system-ui`; ctx.fillText(r.simText || '', cw - 10, 10 + Math.max(16, cell * 0.6));
      }
    }

    function kanteBei(state, px, py, bevorzugt) {
      const N = G.netz, z = zelleBei(px, py);
      let best = null;
      for (const kreis of Object.keys(state.rohre)) {
        for (const k of Object.keys(state.rohre[kreis])) {
          const [p, q] = N.enden(k), [ax, ay] = N.parse(p), [bx, by] = N.parse(q);
          const dx = bx - ax, dy = by - ay;
          let t = ((z.fx - ax) * dx + (z.fy - ay) * dy) / (dx * dx + dy * dy); t = Math.max(0, Math.min(1, t));
          const d = Math.hypot(z.fx - (ax + dx * t), z.fy - (ay + dy * t)) - (kreis === bevorzugt ? 0.08 : 0);
          if (d < 0.42 && (!best || d < best.d)) best = { d, kreis, kante: k };
        }
      }
      return best;
    }

    return { zeichne, zelleBei, kanteBei, steigBei, layout, zoomUm, verschiebe, zurueckSetzen, mitteBildschirm: (x, y) => mitte(x, y), get zellPx() { return cell; }, get zoom() { return zoom; } };
  }

  G.render = { erstelle, FARBE };
})(typeof globalThis !== 'undefined' ? globalThis : this);
