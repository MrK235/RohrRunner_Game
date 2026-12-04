// Animiertes R&I-Fließbild im Stil einer Gebäudeleittechnik (GLT): Hubkolbenverdichter mit
// Kurbeltrieb, Lüfter, strömendes Kältemittel (Geschwindigkeit ∝ Massenstrom), Ventilöffnungen,
// Sammlerstand und Messwert-Schilder. Reine Darstellung: Die Werte kommen von außen (setze).
(function (root) {
  const G = root.RRGame = root.RRGame || {};
  const NS = 'http://www.w3.org/2000/svg';

  const FARBE = { hd: '#ff7a59', fl: '#ffb347', nass: '#8fe3ff', saug: '#38bfe0', md: '#c08bff', aus: '#5b6f76', an: '#2fd19a', warn: '#ffb547', alarm: '#ff5d55', text: '#dfe9eb', grau: '#8fa9b0' };
  const fmt = (x, n = 1) => Number.isFinite(x) ? x.toFixed(n).replace('.', ',').replace('-', '−') : '–';

  /**
   * cfg: { art: 'verbund'|'booster', medium, verdichter: [{ name, fu }], kuehlstellen: [Namen] (höchstens 4), titel, kompakt }
   * Gibt { el, setze(w), stopp() } zurück. w (alles optional):
   *  verdichter: [{ an, hz }], p0, t0, pc, tc, pm, mKgS, q0, pel, cop, luefter (0..1), sammler (%),
   *  hpv (%), fgbv (%), kuehlstellen: [{ T, soll, offen, abtau, eev (%), uh }], alarm: Text, uhr: Text,
   *  schauglas: 'klar'|'blasen'|null, flasche: { anschluss: 'fluessig'|'saug', phase: 'gas'|'fluessig', text } (Befüllen)
   */
  function erstelle(container, cfg) {
    const booster = cfg.art === 'booster';
    const V = cfg.verdichter.slice(0, 6), K = (cfg.kuehlstellen || []).slice(0, 4);
    const W = 400, H = 312;
    const vx = i => 26 + i * (Math.min(44, 200 / Math.max(1, V.length)));   // Verdichter links
    const vW = Math.min(36, 200 / Math.max(1, V.length) - 6);
    const kx = i => 40 + i * (340 / Math.max(1, K.length));
    const kW = Math.min(70, 340 / Math.max(1, K.length) - 14);
    const yHD = 62, ySaug = 152, yFl = 190;
    let s = `<svg viewBox="0 0 ${W} ${H}" class="fliessbild-svg" xmlns="${NS}">
      <defs>
        <linearGradient id="fbBg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0f1f25"/><stop offset="1" stop-color="#0a1418"/></linearGradient>
        <filter id="fbGlow" filterUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><feGaussianBlur stdDeviation="2.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
        <pattern id="fbLamellen" width="3" height="6" patternUnits="userSpaceOnUse"><path d="M1.5 0 V6" stroke="#3d5b64" stroke-width=".8"/></pattern>
        <pattern id="fbRaster" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="rgba(255,255,255,.035)" stroke-width="1"/></pattern>
      </defs>
      <rect width="${W}" height="${H}" fill="url(#fbBg)"/><rect width="${W}" height="${H}" fill="url(#fbRaster)"/>`;
    const rohre = [];   // [Pfad, Art]
    const rohr = (d, art) => { rohre.push([d, art]); };
    // Druckgas: Verdichter → Sammelleitung → Verflüssiger
    const xEnde = vx(V.length - 1) + vW / 2;
    rohr(`M${vx(0) + vW / 2} ${yHD} H300 V44`, 'hd');
    V.forEach((_, i) => rohr(`M${vx(i) + vW / 2} 82 V${yHD}`, 'hd'));
    // Verflüssiger/Gaskühler → (HPV) → Sammler
    rohr(booster ? 'M336 40 V50 H372 V64' : 'M336 40 V50 H372 V82', booster ? 'hd' : 'fl');
    if (booster) rohr('M372 76 V86', 'nass');
    // Sammler → Flüssigkeitsleitung → Kühlstellen
    rohr(`M372 106 V${yFl} H${kx(0) + kW - 8}`, 'fl');
    K.forEach((_, i) => { rohr(`M${kx(i) + kW - 8} ${yFl} V214`, 'fl'); rohr(`M${kx(i) + kW - 8} 224 V232`, 'nass'); });
    // Saugseite: Kühlstellen → Sammelleitung → Verdichter
    K.forEach((_, i) => rohr(`M${kx(i) + 8} 232 V${ySaug}`, 'saug'));
    rohr(`M${Math.max(kx(K.length - 1) + 8, xEnde)} ${ySaug} H${vx(0) + vW / 2}`, 'saug');
    V.forEach((_, i) => rohr(`M${vx(i) + vW / 2} ${ySaug} V130`, 'saug'));
    if (booster) rohr(`M340 92 H300 V${ySaug}`, 'md');   // Flashgas-Bypass zur Saugseite
    const rd = rohre.map(([d, art]) => [rund(d), art]);
    for (const [d, art] of rd) s += `<path d="${d}" class="fb-kontur${art === 'saug' ? ' iso' : ''}"/>`;
    for (const [d, art] of rd) s += `<path d="${d}" class="fb-rohr${art === 'saug' ? ' iso' : ''}" stroke="${FARBE[art]}" />`;
    for (const [d, art] of rd) s += `<path d="${d}" class="fb-fluss" data-fluss="${art}" stroke="${FARBE[art]}" />`;

    // Verflüssiger / Gaskühler mit Lüftern
    s += `<g><rect x="264" y="22" width="86" height="22" rx="4" class="fb-geraet"/>
      <path d="M270 33 h74" stroke="${FARBE.hd}" stroke-width="1" stroke-dasharray="3 3" opacity=".5"/>
      <text x="262" y="56" class="fb-klein" text-anchor="end">${booster ? 'Gaskühler' : 'Verflüssiger'}</text>`;
    for (let i = 0; i < 3; i++) s += `<g transform="translate(${278 + i * 29} 14)"><circle r="8" class="fb-luefterring"/><g data-luefter><path d="M0 -7 L2 0 L0 7 L-2 0Z M-7 0 L0 2 L7 0 L0 -2Z" fill="${FARBE.grau}"/></g></g>`;
    s += `</g>`;
    // Hochdruckventil (Booster)
    if (booster) s += `<g transform="translate(372 70)">${ventil('hpv')}</g><text x="364" y="67" class="fb-klein" text-anchor="end">HPV</text><text x="364" y="77" class="fb-wert" text-anchor="end" data-t="hpv">–</text>`;
    // Sammler
    s += `<g><rect x="342" y="84" width="52" height="22" rx="11" class="fb-geraet"/>
      <clipPath id="fbSammlerClip"><rect x="342" y="84" width="52" height="22" rx="11"/></clipPath>
      <rect x="342" y="84" width="52" height="22" fill="${FARBE.fl}" opacity=".55" clip-path="url(#fbSammlerClip)" data-sammler/>
      <text x="368" y="99" class="fb-wert" text-anchor="middle" data-t="sammler">–</text>
      <text x="368" y="115" class="fb-klein" text-anchor="middle">${booster ? 'MD-Sammler' : 'Sammler'}</text></g>`;
    // Schauglas mit Feuchteindikator in der Flüssigkeitsleitung
    s += `<g transform="translate(372 166)"><circle r="6" class="fb-schauglas"/><circle r="2.2" class="fb-feuchte"/>
      <g data-blasen style="display:none">${[[-2.5, 2], [2, -1], [0.5, 3.2], [-1, -3]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.1" class="fb-blase"/>`).join('')}</g></g>
      <text x="381" y="164" class="fb-klein">SG</text><text x="381" y="174" class="fb-wert" data-t="sg"></text>`;
    // Füllflasche (nur beim Befüllen sichtbar): am Sammler bzw. an der Saugleitung
    const flasche = (id, x, y, schlauch) => `<g data-flasche="${id}" style="display:none"><path d="${schlauch}" class="fb-schlauch"/>
      <g transform="translate(${x} ${y})"><rect x="-7" y="0" width="14" height="26" rx="5" class="fb-flasche"/><rect x="-3" y="-4" width="6" height="5" rx="1" class="fb-flasche"/>
      <rect x="-5.5" y="12" width="11" height="12.5" rx="3.5" class="fb-flaschefl" data-flfl/></g>
      <text x="${x}" y="${y + 35}" class="fb-klein" text-anchor="middle" data-fltext></text></g>`;
    s += flasche('fluessig', 350, 124, 'M350 120 Q350 136 360 136 H372');   // Füllventil in der Flüssigkeitsleitung
    s += flasche('saug', 286, 160, 'M286 156 V152');
    if (booster) s += `<g transform="translate(320 92) rotate(90)">${ventil('fgbv')}</g><text x="320" y="82" class="fb-klein" text-anchor="middle">FGBV</text><text x="322" y="108" class="fb-wert" text-anchor="middle" data-t="fgbv">–</text>`;
    // Verdichter: Zylinder, Kolben, Pleuel, Kurbelscheibe
    V.forEach((v, i) => {
      const x = vx(i), cx = x + vW / 2;
      s += `<g data-verdichter="${i}">
        <rect x="${x}" y="82" width="${vW}" height="48" rx="5" class="fb-verdichter"/>
        <rect x="${cx - 7}" y="85" width="14" height="19" rx="2" class="fb-zylinder"/>
        <rect x="${cx - 6}" y="90" width="12" height="7" rx="1.5" class="fb-kolben" data-kolben/>
        <line x1="${cx}" y1="97" x2="${cx}" y2="112" class="fb-pleuel" data-pleuel/>
        <circle cx="${cx}" cy="112" r="5.5" class="fb-kurbel"/>
        <g data-kurbel transform="translate(${cx} 112)"><path d="M0 -4.5 V4.5 M-4.5 0 H4.5" class="fb-speiche"/><circle cx="0" cy="-3.2" r="1.6" fill="${FARBE.text}"/></g>
        <rect x="${x + 3}" y="119.5" width="${vW - 6}" height="8" rx="2" class="fb-motor"/>
        <clipPath id="fbMotor${i}"><rect x="${x + 3}" y="119.5" width="${vW - 6}" height="8" rx="2"/></clipPath>
        <g clip-path="url(#fbMotor${i})" data-rotor>${[0, 1, 2, 3, 4, 5].map(() => `<line x1="${x + 4}" x2="${x + vW - 4}" class="fb-laeufer"/>`).join('')}</g>
        <text x="${cx}" y="126" class="fb-m" text-anchor="middle">M</text>
        <circle cx="${x + vW - 5}" cy="87" r="2.4" data-led class="fb-led"/>
        <text x="${cx}" y="141" class="fb-klein" text-anchor="middle">${v.name}</text>
        <text x="${cx}" y="76" class="fb-wert" text-anchor="middle" data-t="hz${i}">–</text>
      </g>`;
    });
    // Kühlstellen mit Expansionsventil und Verdampferlüfter
    K.forEach((name, i) => {
      const x = kx(i);
      s += `<g data-ks="${i}">
        <g transform="translate(${x + kW - 8} 219)">${ventil('eev' + i)}<path d="M0 -5 V-9" class="fb-spindel"/><rect x="-4.5" y="-15" width="9" height="6" rx="1.2" class="fb-antrieb"/><text y="-10.4" class="fb-m" text-anchor="middle">M</text></g>
        <text x="${x + kW - 16}" y="208" class="fb-wert" text-anchor="end" data-t="eev${i}"></text>
        <text x="${x + kW - 16}" y="218" class="fb-klein fb-uh" text-anchor="end" data-t="uh${i}"></text>
        <circle cx="${x + 8}" cy="225" r="2.2" class="fb-fuehler"/>
        <rect x="${x}" y="232" width="${kW}" height="40" rx="5" class="fb-kuehlstelle" data-ksbox/>
        <rect x="${x + 3}" y="235" width="${kW - 6}" height="25" fill="url(#fbLamellen)" opacity=".7"/>
        ${(kW >= 46 ? [kW / 2 - 11, kW / 2 + 11] : [kW / 2]).map(dx => `<g transform="translate(${x + dx} 247.5)"><circle r="7.5" class="fb-luefterring"/><g data-ksluefter><path d="M0 -6.5 Q 2.8 -3 0 0 Q -2.8 -3 0 -6.5Z M6.5 0 Q 3 2.8 0 0 Q 3 -2.8 6.5 0Z M0 6.5 Q -2.8 3 0 0 Q 2.8 3 0 6.5Z M-6.5 0 Q -3 -2.8 0 0 Q -3 2.8 -6.5 0Z" fill="${FARBE.grau}"/></g></g>`).join('')}
        <text x="${x + kW / 2}" y="268" class="fb-wert" text-anchor="middle" data-t="ks${i}">–</text>
        <text x="${x + kW / 2}" y="284" class="fb-klein" text-anchor="middle">${kurz(name, kW)}</text>
        <text x="${x + kW / 2}" y="296" class="fb-klein fb-status" text-anchor="middle" data-t="kss${i}"></text>
      </g>`;
    });
    // Messwert-Schilder
    s += schild(6, 8, 'HD', 'hd', FARBE.hd, 96) + schild(6, 160, 'ND', 'nd', FARBE.saug, 104) + schild(106, 8, 'Leistung', 'leistung', FARBE.an, 154);
    if (booster) s += schild(234, 118, 'MD', 'md', FARBE.md, 58);
    s += `<text x="${W - 6}" y="${H - 3}" class="fb-uhr" text-anchor="end" data-t="uhr"></text>
      <text x="${W / 2}" y="180" class="fb-alarm" text-anchor="middle" data-t="alarm"></text></svg>`;

    const el = document.createElement('div');
    el.className = 'fliessbild' + (cfg.kompakt ? ' kompakt' : '');
    el.innerHTML = s;
    container.appendChild(el);
    const q = sel => el.querySelector(sel), qa = sel => Array.from(el.querySelectorAll(sel));
    const T = id => q(`[data-t="${id}"]`);
    const ref = {
      fluss: qa('[data-fluss]'), luefter: qa('[data-luefter]'), sammler: q('[data-sammler]'), blasen: q('[data-blasen]'),
      flasche: { fluessig: q('[data-flasche="fluessig"]'), saug: q('[data-flasche="saug"]') },
      v: V.map((_, i) => { const g = q(`[data-verdichter="${i}"]`); return { g, staebe: Array.from(g.querySelectorAll('[data-rotor] line')), x0: vx(i) + 4, kolben: g.querySelector('[data-kolben]'), pleuel: g.querySelector('[data-pleuel]'), kurbel: g.querySelector('[data-kurbel]'), led: g.querySelector('[data-led]'), cx: vx(i) + vW / 2, w: 0 }; }),
      ks: K.map((_, i) => { const g = q(`[data-ks="${i}"]`); return { g, box: g.querySelector('[data-ksbox]'), luefter: Array.from(g.querySelectorAll('[data-ksluefter]')), w: 0 }; })
    };
    const zustand = { w: {}, fluss: { hd: 0, fl: 0, nass: 0, saug: 0, md: 0 }, luefterW: 0, t: performance.now(), lauf: true };

    function setze(w) {
      zustand.w = w;
      const m = Math.max(0, w.mKgS || 0);
      T('hd').textContent = w.pc != null ? `${fmt(w.pc)} bar${w.tc != null ? ` · ${fmt(w.tc, 0)} °C` : ''}` : '–';
      T('nd').textContent = w.p0 != null ? `${fmt(w.p0)} bar · ${fmt(w.t0)} °C` : '–';
      T('leistung').textContent = w.q0 != null ? `Q₀ ${fmt(w.q0, 0)} kW · P ${fmt(w.pel, 1)} kW · ṁ ${fmt(m, 2)} kg/s` : '–';
      if (booster) { T('md').textContent = w.pm != null ? `${fmt(w.pm)} bar` : '–'; T('hpv').textContent = w.hpv != null ? `${fmt(w.hpv, 0)} %` : ''; T('fgbv').textContent = w.fgbv != null ? `${fmt(w.fgbv, 0)} %` : ''; stelleVentil('hpv', w.hpv); stelleVentil('fgbv', w.fgbv); }
      T('sammler').textContent = w.sammler != null ? `${fmt(w.sammler, 0)} %` : '';
      if (ref.sammler) { const f = Math.max(0, Math.min(100, w.sammler ?? 40)) / 100; ref.sammler.setAttribute('y', 84 + 22 * (1 - f)); ref.sammler.setAttribute('height', 22 * f); }
      (w.verdichter || []).forEach((x, i) => {
        if (!ref.v[i]) return;
        T('hz' + i).textContent = x.an ? (V[i].fu ? `${fmt(x.hz, 0)} Hz` : 'EIN') : 'AUS';
        ref.v[i].g.classList.toggle('an', !!x.an);
      });
      (w.kuehlstellen || []).forEach((k, i) => {
        if (!ref.ks[i]) return;
        T('ks' + i).textContent = `${fmt(k.T)} °C`;
        const d = k.T - (k.soll ?? k.T);
        ref.ks[i].box.style.fill = k.abtau ? 'rgba(255,181,71,.18)' : d > 4 ? 'rgba(255,93,85,.25)' : d > 1.5 ? 'rgba(255,181,71,.18)' : 'rgba(56,191,224,.14)';
        T('kss' + i).textContent = k.abtau ? '♨ Abtauung' : k.nass ? '💧 nass!' : k.offen ? 'kühlt' : '';
        T('eev' + i).textContent = k.eev != null ? `EEV ${fmt(k.eev, 0)} %` : '';
        T('uh' + i).textContent = k.uh != null ? `ÜH ${fmt(k.uh, 1)} K` : '';
        stelleVentil('eev' + i, k.eev != null ? k.eev : (k.offen ? 60 : 0));
      });
      T('uhr').textContent = w.uhr || '';
      T('alarm').textContent = w.alarm || '';
      T('sg').textContent = w.schauglas === 'blasen' ? '🫧' : w.schauglas === 'klar' ? 'klar' : '';
      ref.blasen.style.display = w.schauglas === 'blasen' ? '' : 'none';
      for (const [k, g] of Object.entries(ref.flasche)) {
        const an = !!w.flasche && w.flasche.anschluss === k;
        g.style.display = an ? '' : 'none';
        if (an) { g.querySelector('[data-fltext]').textContent = w.flasche.text || ''; g.querySelector('[data-flfl]').style.display = w.flasche.phase === 'gas' ? 'none' : ''; }
      }
      // Strömungsgeschwindigkeit der Linien (Pixel je Sekunde)
      const mRel = w.mRel != null ? w.mRel : Math.min(1.5, m / 0.3);
      zustand.ziel = { hd: mRel, fl: mRel, nass: mRel, saug: mRel, md: booster ? (w.fgbv || 0) / 100 : 0 };
    }
    function stelleVentil(id, pct) {
      const v = q(`[data-ventil="${id}"]`); if (!v) return;
      v.style.fillOpacity = 0.15 + 0.85 * Math.max(0, Math.min(100, pct || 0)) / 100;
    }

    let fl = { hd: 0, fl: 0, nass: 0, saug: 0, md: 0 }, gl = { hd: 0, fl: 0, nass: 0, saug: 0, md: 0 };
    function rahmen(jetzt) {
      if (!zustand.lauf) return;
      if (!el.isConnected) { zustand.lauf = false; return; }
      const dt = Math.min(0.1, (jetzt - zustand.t) / 1000); zustand.t = jetzt;
      const w = zustand.w;
      // Verdichter: Kurbelwinkel und Kolbenhub
      ref.v.forEach((r, i) => {
        const x = (w.verdichter || [])[i] || {};
        const soll = x.an ? (V[i].fu ? (x.hz || 50) : 50) / 50 * 2.2 : 0;   // Umdrehungen je Sekunde (Darstellung)
        r.speed = (r.speed || 0) + (soll - (r.speed || 0)) * Math.min(1, dt * 3);
        r.w = (r.w + r.speed * dt * 2 * Math.PI) % (2 * Math.PI);
        // Kurbeltrieb: Zapfen auf r = 3,2, Pleuel 14 lang, Kolbenbolzen senkrecht über der Welle
        const pinX = 3.2 * Math.sin(r.w), pinY = -3.2 * Math.cos(r.w);
        const bolzen = 112 + pinY - Math.sqrt(14 * 14 - pinX * pinX), kolbenY = bolzen - 7;
        r.kolben.setAttribute('y', kolbenY.toFixed(2));
        r.pleuel.setAttribute('y1', bolzen.toFixed(2));
        r.pleuel.setAttribute('x2', (r.cx + pinX).toFixed(2)); r.pleuel.setAttribute('y2', (112 + pinY).toFixed(2));
        r.kurbel.setAttribute('transform', `translate(${r.cx} 112) rotate(${(r.w * 180 / Math.PI).toFixed(1)})`);
        // Läuferstäbe des Motors auf derselben Welle
        r.staebe.forEach((l, j) => { const a = r.w + j * Math.PI / 3, y = 123.5 + 3.6 * Math.sin(a); l.setAttribute('y1', (y - 1).toFixed(2)); l.setAttribute('y2', (y + 1).toFixed(2)); l.style.opacity = Math.cos(a) > 0 ? 0.9 : 0.25; });
      });
      // Blasen im Schauglas tanzen mit der Strömung
      if (w.schauglas === 'blasen') Array.from(ref.blasen.children).forEach((c, j) => { const t = jetzt / 1000 * (2 + j * 0.7) + j; c.setAttribute('cx', (3.2 * Math.sin(t)).toFixed(2)); c.setAttribute('cy', (3.2 * Math.cos(t * 1.3)).toFixed(2)); });
      // Lüfter
      const lw = (w.luefter != null ? w.luefter : 0.7) * 9;
      zustand.luefterW = (zustand.luefterW + lw * dt * 60) % 360;
      ref.luefter.forEach((g, i) => { const aus = w.luefterAus === i; g.setAttribute('transform', `rotate(${aus ? 20 : (zustand.luefterW * (1 + i * 0.07)).toFixed(1)})`); });
      ref.ks.forEach((r, i) => { const k = (w.kuehlstellen || [])[i] || {}; r.w = (r.w + (k.abtau || w.mRel === 0 ? 0 : 7) * dt * 60) % 360; r.luefter.forEach((l, j) => l.setAttribute('transform', `rotate(${(r.w * (1 + j * 0.06)).toFixed(1)})`)); });
      // Strömung
      const ziel = zustand.ziel || fl;
      for (const k of Object.keys(fl)) { fl[k] += ((ziel[k] || 0) - fl[k]) * Math.min(1, dt * 2); gl[k] = (gl[k] - fl[k] * 38 * dt) % 1000; }
      ref.fluss.forEach(p => { const a = p.dataset.fluss; p.style.strokeDashoffset = gl[a].toFixed(1); p.style.opacity = Math.min(1, 0.15 + fl[a]); });
      requestAnimationFrame(rahmen);
    }
    requestAnimationFrame(rahmen);
    return { el, setze, stopp() { zustand.lauf = false; } };
  }

  /** Rohrzug aus M/H/V-Befehlen mit gerundeten Bögen (r = 5) */
  function rund(d, rad = 5) {
    const t = d.match(/[MHV]\s*-?[\d.]+(\s+-?[\d.]+)?/g); if (!t) return d;
    const pkt = []; let x = 0, y = 0;
    for (const c of t) {
      const z = c.slice(1).trim().split(/\s+/).map(Number);
      if (c[0] === 'M') { x = z[0]; y = z[1]; } else if (c[0] === 'H') x = z[0]; else y = z[0];
      pkt.push([x, y]);
    }
    let o = `M${pkt[0][0]} ${pkt[0][1]}`;
    for (let i = 1; i < pkt.length; i++) {
      const [x1, y1] = pkt[i];
      if (i < pkt.length - 1) {
        const [x0, y0] = pkt[i - 1], [x2, y2] = pkt[i + 1];
        const l1 = Math.hypot(x1 - x0, y1 - y0), l2 = Math.hypot(x2 - x1, y2 - y1), rr = Math.min(rad, l1 / 2, l2 / 2);
        if (rr > 0.5) { o += ` L${(x1 - (x1 - x0) / l1 * rr).toFixed(1)} ${(y1 - (y1 - y0) / l1 * rr).toFixed(1)} Q${x1} ${y1} ${(x1 + (x2 - x1) / l2 * rr).toFixed(1)} ${(y1 + (y2 - y1) / l2 * rr).toFixed(1)}`; continue; }
      }
      o += ` L${x1} ${y1}`;
    }
    return o;
  }
  function ventil(id) {
    // Durchgangsventil nach DIN EN ISO 10628: zwei Dreiecke mit der Spitze zueinander
    return `<path d="M-6 -5 L6 5 L6 -5 L-6 5Z" transform="rotate(90)" class="fb-ventil" data-ventil="${id}"/>`;
  }
  function schild(x, y, titel, id, farbe, breite) {
    return `<g transform="translate(${x} ${y})"><rect width="${breite}" height="26" rx="4" class="fb-schild" stroke="${farbe}"/>
      <text x="5" y="9" class="fb-klein" style="fill:${farbe}">${titel}</text><text x="5" y="21" class="fb-wert" data-t="${id}">–</text></g>`;
  }
  function kurz(name, w) { const max = Math.max(6, Math.floor(w / 5.2)); return name.length > max ? name.slice(0, max - 1) + '…' : name; }

  G.fliessbild = { erstelle, FARBE };
})(typeof globalThis !== 'undefined' ? globalThis : this);
