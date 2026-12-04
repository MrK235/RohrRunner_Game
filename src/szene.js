// Animierte Szenen für den Startbildschirm und Feier-Effekte: Maschinenraum mit ineinander
// greifenden Zahnrädern, Hubkolben mit Kurbeltrieb und Schwungrad, Verflüssigerlüfter,
// strömendem Kältemittel und Eiskristallen. Reine Darstellung (SVG/Canvas), keine Spiellogik.
(function (root) {
  const G = root.RRGame = root.RRGame || {};

  // Rohrfarben nach Zustand des Kältemittels
  const FARBE = { druckgas: '#ff5d55', fluessig: '#ffb347', nass: '#8fe3ff', saug: '#4fa3ff' };
  /** Rohrleitung: Kupferrohr mit Kontur, optional isoliert (Saugleitung), darauf die Strömung */
  function rohr(d, art, isoliert) {
    return `<path d="${d}" class="sz-kontur${isoliert ? ' iso' : ''}"/><path d="${d}" class="sz-rohr${isoliert ? ' iso' : ''}"/>`
      + `<path d="${d}" class="sz-fluss" data-f stroke="${FARBE[art]}" style="color:${FARBE[art]}"/>`;
  }

  /**
   * Maschinenraum-Szene: halbhermetischer Hubkolbenverdichter (E-Motor, Kurbelwelle, Pleuel, Kolben, Ventilplatte),
   * Verflüssiger, Sammler, Filtertrockner, Schauglas, elektronisches Expansionsventil, Verdampfer mit Ventilatoren.
   * Gibt { el, stopp } zurück und hält an, sobald das Element aus dem DOM fällt.
   */
  function maschinenraum(container) {
    const W = 360, H = 190, WY = 128;              // WY: Höhe der Kurbelwelle
    const KR = 8, L = 34, ZYL = [113, 145];        // Kurbelradius, Pleuellänge, Zylindermitten
    const r2 = x => x.toFixed(2);
    let s = `<svg viewBox="0 0 ${W} ${H}" class="szene-svg" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="szGlut" cx=".45" cy=".5" r=".65"><stop offset="0" stop-color="rgba(56,191,224,.22)"/><stop offset="1" stop-color="rgba(56,191,224,0)"/></radialGradient>
        <linearGradient id="szGehaeuse" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5f7f88"/><stop offset=".45" stop-color="#3a5961"/><stop offset="1" stop-color="#213a41"/></linearGradient>
        <linearGradient id="szKolben" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8fa9b0"/><stop offset=".5" stop-color="#eef5f6"/><stop offset="1" stop-color="#8fa9b0"/></linearGradient>
        <linearGradient id="szTank" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6d8b93"/><stop offset="1" stop-color="#2b4a54"/></linearGradient>
        <linearGradient id="szOel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="rgba(255,196,90,.55)"/><stop offset="1" stop-color="rgba(160,100,20,.7)"/></linearGradient>
        <pattern id="szLamellen" width="3" height="6" patternUnits="userSpaceOnUse"><path d="M1.5 0 V6" stroke="#4d6a72" stroke-width=".8"/></pattern>
        <clipPath id="szMotorFenster"><rect x="30" y="114" width="46" height="28" rx="3"/></clipPath>
        <filter id="szGlow"><feGaussianBlur stdDeviation="1.6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
      </defs>
      <rect width="${W}" height="${H}" rx="14" fill="#0b171c"/><ellipse cx="180" cy="95" rx="200" ry="100" fill="url(#szGlut)"/>
      <path d="M0 182 H${W}" stroke="#1f3a42" stroke-width="2"/>`;
    // Rohrleitungen (hinter den Bauteilen)
    s += rohr('M129 52 V 32 Q 129 26 135 26 H 234', 'druckgas')                                   // Druckgas zum Verflüssiger
      + rohr('M336 40 V 58', 'fluessig')                                                         // Verflüssiger → Sammler
      + rohr('M296 70 H 232 Q 226 70 226 76 V 126 Q 226 132 232 132 H 236', 'fluessig')           // Sammler → Filter → Schauglas → Ventil
      + rohr('M244 132 H 252', 'nass')                                                           // nach dem Ventil: Nassdampf
      + rohr('M252 152 H 248 Q 242 152 242 158 V 166 Q 242 172 236 172 H 16 Q 10 172 10 166 V 133 Q 10 127 16 127 H 20', 'saug', true); // Saugleitung isoliert
    // Verflüssiger mit Lüftern
    s += `<rect x="232" y="12" width="110" height="28" rx="5" fill="#13262d" stroke="#3d5b64"/><rect x="236" y="15" width="102" height="22" fill="url(#szLamellen)" opacity=".6"/>`;
    for (const x of [254, 287, 320]) s += `<g transform="translate(${x} 26)"><circle r="10" fill="#0b171c" stroke="#557880"/><g data-lv><path d="M0 -9 Q 4 -4 0 0 Q -4 -4 0 -9Z M9 0 Q 4 4 0 0 Q 4 -4 9 0Z M0 9 Q -4 4 0 0 Q 4 4 0 9Z M-9 0 Q -4 -4 0 0 Q -4 4 -9 0Z" fill="#9fb5bb"/></g><circle r="2" fill="#2b4a54"/></g>`;
    s += `<text x="287" y="52" class="sz-text" text-anchor="middle">Verflüssiger</text>`;
    // Sammler mit Füllstand, Filtertrockner, Schauglas
    s += `<rect x="296" y="58" width="48" height="20" rx="10" fill="url(#szTank)" stroke="#557880"/>
      <clipPath id="szSammlerInnen"><rect x="297" y="59" width="46" height="18" rx="9"/></clipPath>
      <rect x="296" y="69" width="48" height="10" fill="rgba(255,179,71,.45)" clip-path="url(#szSammlerInnen)" data-pegel/>
      <text x="320" y="90" class="sz-mini" text-anchor="middle">Sammler</text>
      <rect x="270" y="65" width="17" height="10" rx="5" fill="#3a5961" stroke="#8fa9b0"/><text x="278" y="60" class="sz-mini" text-anchor="middle">Filter</text>
      <circle cx="251" cy="70" r="5" fill="#081115" stroke="#cfdde0" stroke-width="1.4"/><circle cx="251" cy="70" r="2" fill="#2fd19a"/><text x="251" y="60" class="sz-mini" text-anchor="middle">Schauglas</text>`;
    // Elektronisches Expansionsventil: Ventilkörper (Durchgang), Nadel, Schrittmotor mit Kabel
    s += `<g transform="translate(240 132)">
        <path d="M-5 -5 L0 0 L-5 5 Z M5 -5 L0 0 L5 5 Z" fill="#cfdde0" stroke="#0b171c" stroke-width=".8"/>
        <rect x="-1.2" y="-12" width="2.4" height="8" fill="#9fb5bb" data-nadel/>
        <rect x="-6" y="-22" width="12" height="10" rx="2" fill="#2b4a54" stroke="#8fa9b0"/><path d="M-4 -19 H4 M-4 -17 H4 M-4 -15 H4" stroke="#8fa9b0" stroke-width=".6"/>
        <circle cx="4" cy="-20" r="1.4" fill="#2fd19a" data-eevled/>
      </g>
      <path d="M240 110 Q 240 100 252 98 H 262" class="sz-kabel"/><rect x="262" y="93" width="16" height="10" rx="2" fill="#13262d" stroke="#3d5b64"/><text x="270" y="100.5" class="sz-mini" text-anchor="middle" data-uhtext>6 K</text>
      <text x="205" y="149" class="sz-text sz-ev" text-anchor="middle">Expansions-</text><text x="205" y="159" class="sz-text sz-ev" text-anchor="middle">ventil (EEV)</text>
      <circle cx="243" cy="164" r="2.6" fill="#ffd08a" stroke="#0b171c" stroke-width=".6"/><path d="M245.5 162 Q 248 156 248 148 V 108 Q 248 101 256 100 H 262" class="sz-kabel" opacity=".7"/>`;
    // Verdampfer (Luftkühler) mit Lamellenblock und zwei Ventilatoren
    s += `<rect x="252" y="118" width="90" height="44" rx="5" fill="#13262d" stroke="#3d5b64"/><rect x="256" y="121" width="82" height="38" fill="url(#szLamellen)" opacity=".75"/>
      <path d="M254 126 H340 M254 154 H340" stroke="rgba(143,227,255,.35)" stroke-width="1.2"/>`;
    for (const x of [279, 316]) s += `<g transform="translate(${x} 140)"><circle r="13" fill="#0b171c" stroke="#557880"/><path d="M-13 0 H13 M0 -13 V13" stroke="#2b4a54" stroke-width=".6"/><g data-vv><path d="M0 -12 Q 5 -5 0 0 Q -5 -5 0 -12Z M12 0 Q 5 5 0 0 Q 5 -5 12 0Z M0 12 Q -5 5 0 0 Q 5 5 0 12Z M-12 0 Q -5 -5 0 0 Q -5 5 -12 0Z" fill="#8fe3ff" opacity=".85"/></g><circle r="2.4" fill="#2b4a54"/></g>`;
    s += `<text x="297" y="176" class="sz-text" text-anchor="middle">Verdampfer</text><g data-kristalle></g>`;
    // Halbhermetischer Hubkolbenverdichter: E-Motor (sauggasgekühlt), Kurbelgehäuse, Zylinderblock, Ventilplatte, Zylinderkopf
    s += `<rect x="18" y="104" width="74" height="48" rx="9" fill="url(#szGehaeuse)" stroke="#0b171c"/>`;
    for (let x = 24; x <= 86; x += 6) s += `<path d="M${x} 106 V150" stroke="rgba(11,23,28,.45)" stroke-width="1.6"/>`;
    s += `<rect x="30" y="114" width="46" height="28" rx="3" fill="#081115" stroke="#557880"/>
      <g clip-path="url(#szMotorFenster)"><rect x="30" y="114" width="46" height="5" fill="#b87333" opacity=".85"/><rect x="30" y="137" width="46" height="5" fill="#b87333" opacity=".85"/><g data-rotor></g></g>
      <rect x="44" y="94" width="22" height="10" rx="2" fill="#2b4a54" stroke="#8fa9b0"/><path d="M50 94 Q 46 80 30 78" class="sz-kabel" stroke-width="2"/>
      <path d="M56 95.5 L51 99.5 L54 99.5 L52 103 L58 98.5 L55 98.5 Z" fill="#ffd08a"/>
      <rect x="92" y="106" width="78" height="46" rx="6" fill="url(#szGehaeuse)" stroke="#0b171c"/>
      <rect x="97" y="110" width="68" height="36" rx="3" fill="#081115" stroke="#557880"/>
      <rect x="98" y="138" width="66" height="7" fill="url(#szOel)" data-oel/>
      <circle cx="160" cy="141" r="4" fill="#081115" stroke="#cfdde0"/><rect x="156.5" y="141" width="7" height="3" fill="rgba(255,196,90,.8)"/>
      <path d="M76 ${WY} H 164" stroke="#cfdde0" stroke-width="4"/>
      <rect x="98" y="60" width="62" height="46" rx="3" fill="url(#szGehaeuse)" stroke="#0b171c"/>`;
    for (let y = 66; y <= 100; y += 6) s += `<path d="M98 ${y} H160" stroke="rgba(11,23,28,.4)" stroke-width="1.4"/>`;
    for (const x of ZYL) s += `<rect x="${x - 11}" y="64" width="22" height="44" fill="#081115" stroke="#557880"/>`;
    s += `<rect x="96" y="56" width="66" height="4" fill="#8fa9b0"/><rect x="94" y="44" width="70" height="12" rx="3" fill="url(#szGehaeuse)" stroke="#0b171c"/>`;
    for (const x of ZYL) s += `<rect x="${x - 6}" y="57" width="12" height="2.2" fill="#ff5d55" opacity=".2" data-dv/>`;
    // Kurbeltrieb (wird animiert)
    for (let i = 0; i < 2; i++) s += `<g data-kt>
        <path class="sz-wange" d=""/><path class="sz-wange" d=""/>
        <line stroke="#cfdde0" stroke-width="4" stroke-linecap="round"/><circle r="3" fill="#ffd08a"/>
        <rect x="${ZYL[i] - 10}" width="20" height="12" rx="2" fill="url(#szKolben)"/><rect x="${ZYL[i] - 10}" width="20" height="1.2" fill="#4d6a72"/><rect x="${ZYL[i] - 10}" width="20" height="1.2" fill="#4d6a72"/>
      </g>`;
    s += `<text x="55" y="162" class="sz-mini" text-anchor="middle">E-Motor</text><text x="131" y="162" class="sz-mini" text-anchor="middle">Kurbeltrieb</text>
      <text x="12" y="17" class="sz-text">Halbhermetischer Hubkolbenverdichter</text></svg>`;

    const el = document.createElement('div'); el.className = 'szene'; el.innerHTML = s; container.appendChild(el);
    const q = k => el.querySelector(`[data-${k}]`), qa = k => el.querySelectorAll(`[data-${k}]`);
    const fl = qa('f'), lv = qa('lv'), vv = qa('vv'), dv = qa('dv'), kt = [...qa('kt')], nadel = q('nadel'), led = q('eevled'), uh = q('uhtext'), pegel = q('pegel'), oel = q('oel');
    // Läuferstäbe des Motors (Schrägung), Projektion einer rotierenden Walze
    const rotor = q('rotor'), NST = 10;
    rotor.innerHTML = Array.from({ length: NST }, () => '<line stroke="#b87333" stroke-width="2.2"/>').join('');
    const staebe = rotor.querySelectorAll('line');
    const teile = kt.map(g => ({ w1: g.children[0], w2: g.children[1], pl: g.children[2], zapfen: g.children[3], kolben: g.children[4], ring1: g.children[5], ring2: g.children[6] }));
    // Kälte aus dem Verdampfer
    const kr = q('kristalle');
    const neuK = k => { k.x = 290 + Math.random() * 46; k.y = 118; k.v = 6 + Math.random() * 6; k.p = Math.random() * 6; return k; };
    const kristalle = Array.from({ length: 8 }, () => { const k = neuK({}); k.y = 92 + Math.random() * 26; return k; });
    kr.innerHTML = kristalle.map(() => '<text class="sz-kristall">❄</text>').join('');
    const ktx = kr.querySelectorAll('text');
    let w = 0, t0 = performance.now(), lauf = true;
    function rahmen(t) {
      if (!lauf || !el.isConnected) return;
      const dt = Math.min(0.05, (t - t0) / 1000), sek = t / 1000; t0 = t;
      w += dt * 2 * Math.PI * 0.9;                 // Kurbelwelle: 0,9 Umdrehungen je Sekunde (gezeigt im Zeitlupentempo)
      // Läufer: Stäbe als Projektion (y = Welle + R·sin), hinten liegende dunkler
      staebe.forEach((l, i) => {
        const a = w + i * 2 * Math.PI / NST, y = WY + 10 * Math.sin(a), vorn = Math.cos(a) > 0;
        l.setAttribute('x1', 32); l.setAttribute('x2', 74); l.setAttribute('y1', r2(y - 2)); l.setAttribute('y2', r2(y + 2));
        l.style.opacity = vorn ? 0.95 : 0.25;
      });
      // Kurbeltrieb: zwei Kröpfungen um 180° versetzt
      teile.forEach((p, i) => {
        const a = w + i * Math.PI, x = ZYL[i], zy = WY + KR * Math.sin(a), tiefe = KR * Math.cos(a);
        const bolzen = zy - Math.sqrt(L * L - tiefe * tiefe), ky = bolzen - 6;
        p.w1.setAttribute('d', `M${x - 5} ${WY} L${x - 5} ${r2(zy)}`); p.w2.setAttribute('d', `M${x + 5} ${WY} L${x + 5} ${r2(zy)}`);
        p.pl.setAttribute('x1', x); p.pl.setAttribute('y1', r2(bolzen)); p.pl.setAttribute('x2', x); p.pl.setAttribute('y2', r2(zy));
        p.zapfen.setAttribute('cx', x); p.zapfen.setAttribute('cy', r2(zy)); p.zapfen.setAttribute('r', r2(2.6 + 0.6 * Math.cos(a)));
        p.kolben.setAttribute('y', r2(ky)); p.ring1.setAttribute('y', r2(ky + 2)); p.ring2.setAttribute('y', r2(ky + 4.5));
        dv[i].style.opacity = Math.sin(a) < -0.55 ? 1 : 0.15;   // Druckventil öffnet kurz vor dem oberen Totpunkt
      });
      fl.forEach((p, i) => { p.style.strokeDashoffset = (-sek * 24 - i * 5).toFixed(1); });
      lv.forEach((g, i) => g.setAttribute('transform', `rotate(${(sek * 380 * (1 + i * 0.07)) % 360})`));
      vv.forEach((g, i) => g.setAttribute('transform', `rotate(${(-sek * 300 * (1 + i * 0.05)) % 360})`));
      // Expansionsventil regelt: Nadel bewegt sich leicht, Überhitzung pendelt sauber um 6 K
      const oeff = 0.5 + 0.18 * Math.sin(sek * 0.9) + 0.06 * Math.sin(sek * 2.3);
      nadel.setAttribute('y', r2(-12 + oeff * 4)); led.style.opacity = 0.4 + 0.6 * ((sek * 3) % 1 < 0.5);
      uh.textContent = `${(6 + 0.6 * Math.sin(sek * 0.9 + 1.2)).toFixed(1).replace('.', ',')} K`;
      pegel.setAttribute('y', r2(68 + Math.sin(sek * 0.4)));
      oel.setAttribute('y', r2(138 + 0.6 * Math.sin(w * 2)));
      kristalle.forEach((k, i) => { k.y -= k.v * dt; if (k.y < 92) neuK(k); ktx[i].setAttribute('x', (k.x + Math.sin(sek * 1.4 + k.p) * 3).toFixed(1)); ktx[i].setAttribute('y', k.y.toFixed(1)); ktx[i].style.opacity = Math.max(0, Math.min(1, (k.y - 92) / 14)); });
      requestAnimationFrame(rahmen);
    }
    requestAnimationFrame(rahmen);
    return { el, stopp() { lauf = false; } };
  }

  /** Feier-Effekt: Eiskristalle und Funken regnen über den Bildschirm */
  function feier(dauerMs = 2200) {
    const c = document.createElement('canvas'); c.className = 'feier'; document.body.appendChild(c);
    const dpr = Math.min(2, root.devicePixelRatio || 1), W = root.innerWidth, H = root.innerHeight;
    c.width = W * dpr; c.height = H * dpr;
    const ctx = c.getContext('2d'); ctx.scale(dpr, dpr);
    const farben = ['#38bfe0', '#2fd19a', '#ffd08a', '#dfe9eb', '#f0b07a', '#8f74ff'];
    const teile = Array.from({ length: 90 }, () => ({ x: W / 2 + (Math.random() - 0.5) * 60, y: H * 0.35, vx: (Math.random() - 0.5) * 9, vy: -4 - Math.random() * 8, r: 3 + Math.random() * 5, w: Math.random() * 6, vw: (Math.random() - 0.5) * 0.3, f: farben[Math.floor(Math.random() * farben.length)], stern: Math.random() < 0.45 }));
    const start = performance.now();
    function rahmen(t) {
      const p = (t - start) / dauerMs;
      ctx.clearRect(0, 0, W, H);
      if (p >= 1) { c.remove(); return; }
      for (const k of teile) {
        k.vy += 0.22; k.vx *= 0.99; k.x += k.vx; k.y += k.vy; k.w += k.vw;
        ctx.save(); ctx.globalAlpha = Math.min(1, (1 - p) * 1.6); ctx.translate(k.x, k.y); ctx.rotate(k.w); ctx.strokeStyle = k.f; ctx.fillStyle = k.f;
        if (k.stern) { ctx.lineWidth = 1.6; for (let i = 0; i < 3; i++) { ctx.rotate(Math.PI / 3); ctx.beginPath(); ctx.moveTo(-k.r, 0); ctx.lineTo(k.r, 0); ctx.stroke(); } }
        else ctx.fillRect(-k.r / 2, -k.r / 4, k.r, k.r / 2);
        ctx.restore();
      }
      requestAnimationFrame(rahmen);
    }
    requestAnimationFrame(rahmen);
  }

  G.szene = { maschinenraum, feier };
})(typeof globalThis !== 'undefined' ? globalThis : this);
