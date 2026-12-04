// Animierte Szenen für den Startbildschirm und Feier-Effekte: Maschinenraum mit ineinander
// greifenden Zahnrädern, Hubkolben mit Kurbeltrieb und Schwungrad, Verflüssigerlüfter,
// strömendem Kältemittel und Eiskristallen. Reine Darstellung (SVG/Canvas), keine Spiellogik.
(function (root) {
  const G = root.RRGame = root.RRGame || {};

  /** Zahnrad als SVG-Pfad: z Zähne, Teilkreisradius r, Zahnhöhe h */
  function zahnrad(z, r, h) {
    const p = [], ri = r - h / 2, ra = r + h / 2;
    for (let i = 0; i < z; i++) {
      const a = i / z * 2 * Math.PI, d = Math.PI / z;
      const pt = (rad, w) => `${(rad * Math.cos(w)).toFixed(2)} ${(rad * Math.sin(w)).toFixed(2)}`;
      p.push(`${i ? 'L' : 'M'}${pt(ri, a - d * 0.55)}`, `L${pt(ra, a - d * 0.32)}`, `L${pt(ra, a + d * 0.32)}`, `L${pt(ri, a + d * 0.55)}`);
    }
    return p.join(' ') + 'Z';
  }

  /** Maschinenraum-Szene; gibt { stopp } zurück und hält an, sobald das Element aus dem DOM fällt */
  function maschinenraum(container) {
    const W = 360, H = 150, MOD = 26 / 18;   // gleiches Modul: Teilkreis r = MOD · z
    // Schwungrad-Zahnrad unter dem Zylinder trägt den Kurbelzapfen; es treibt die Räderkette nach links
    const F = { z: 12, x: 150, y: 104 }; F.r = F.z * MOD;
    const g1 = { z: 18, r: 26 }, g2 = { z: 10, r: 10 * MOD };
    const phi1 = 200 * Math.PI / 180, d1 = F.r + g1.r;
    g1.x = F.x + d1 * Math.cos(phi1); g1.y = F.y + d1 * Math.sin(phi1);
    const phi2 = 165 * Math.PI / 180, d2 = g1.r + g2.r;
    g2.x = g1.x + d2 * Math.cos(phi2); g2.y = g1.y + d2 * Math.sin(phi2);
    const KR = 8, L = 44;                     // Kurbelradius, Pleuellänge
    const rad = x => x.toFixed(2);
    let s = `<svg viewBox="0 0 ${W} ${H}" class="szene-svg" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="szGlut" cx=".5" cy=".5" r=".6"><stop offset="0" stop-color="rgba(56,191,224,.25)"/><stop offset="1" stop-color="rgba(56,191,224,0)"/></radialGradient>
        <linearGradient id="szMetall" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9fb5bb"/><stop offset=".5" stop-color="#4d6a72"/><stop offset="1" stop-color="#2b4a54"/></linearGradient>
        <linearGradient id="szKupfer" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f0b07a"/><stop offset="1" stop-color="#b8662f"/></linearGradient>
        <linearGradient id="szKolben" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8fa9b0"/><stop offset=".5" stop-color="#eef5f6"/><stop offset="1" stop-color="#8fa9b0"/></linearGradient>
        <filter id="szGlow"><feGaussianBlur stdDeviation="1.8" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
      </defs>
      <rect width="${W}" height="${H}" rx="14" fill="#0b171c"/><ellipse cx="190" cy="80" rx="190" ry="90" fill="url(#szGlut)"/>
      <path d="M0 132 H${W}" stroke="#1f3a42" stroke-width="2"/>
      <path class="sz-rohr" d="M162 16 C 215 16, 220 23, 268 23" stroke="#ff7a59"/><path class="sz-fluss" data-f d="M162 16 C 215 16, 220 23, 268 23" stroke="#ff7a59"/>
      <path class="sz-rohr" d="M344 34 V 104 H 276" stroke="#4fa3ff"/><path class="sz-fluss" data-f d="M344 34 V 104 H 276" stroke="#4fa3ff"/>
      <path class="sz-rohr" d="M206 112 H 188 V 46 H 170" stroke="#38bfe0"/><path class="sz-fluss" data-f d="M206 112 H 188 V 46 H 170" stroke="#38bfe0"/>`;
    for (const [g, id, f] of [[g1, 'g1', 'url(#szMetall)'], [g2, 'g2', 'url(#szKupfer)']])
      s += `<g transform="translate(${rad(g.x)} ${rad(g.y)})"><g data-${id}><path d="${zahnrad(g.z, g.r, 4.2)}" fill="${f}" stroke="#0b171c" stroke-width="1"/><circle r="${rad(g.r * 0.32)}" fill="#0b171c"/><circle r="${rad(g.r * 0.14)}" fill="#9fb5bb"/>${g.z > 12 ? `<path d="M0 ${-g.r * 0.55} V${g.r * 0.55} M${-g.r * 0.55} 0 H${g.r * 0.55}" stroke="#0b171c" stroke-width="3"/>` : ''}</g></g>`;
    // Zylinder mit Kolben, Pleuel und Kurbel (Schwungrad)
    s += `<rect x="128" y="8" width="44" height="76" rx="6" fill="#13262d" stroke="#3d5b64"/>
      <path d="M128 14 H172 M128 20 H172 M128 26 H172" stroke="#1f3a42" stroke-width="1.5"/>
      <rect x="137" y="30" width="26" height="52" rx="2" fill="#081115" stroke="#557880"/>
      <g transform="translate(${F.x} ${F.y})"><g data-fly><path d="${zahnrad(F.z, F.r, 4.2)}" fill="url(#szMetall)" stroke="#0b171c" stroke-width="1"/><circle r="${rad(F.r * 0.62)}" fill="#13262d" stroke="#0b171c"/><circle cx="${KR}" r="3.2" fill="#ffd08a"/><circle r="3" fill="#9fb5bb"/></g></g>
      <line x1="150" y1="60" x2="158" y2="104" stroke="#cfdde0" stroke-width="4" stroke-linecap="round" data-pleuel/>
      <rect x="138" y="50" width="24" height="13" rx="2" fill="url(#szKolben)" data-kolben/>
      <rect x="138" y="52" width="24" height="1.4" fill="#4d6a72" data-ring1/><rect x="138" y="55" width="24" height="1.4" fill="#4d6a72" data-ring2/>
      <circle cx="150" cy="5" r="3" fill="#ff7a59" filter="url(#szGlow)" data-ventil/>
      <text x="150" y="145" class="sz-text" text-anchor="middle">Hubkolbenverdichter</text>
      <rect x="268" y="12" width="80" height="22" rx="5" fill="#13262d" stroke="#3d5b64"/>
      <text x="302" y="47" class="sz-text" text-anchor="middle">Verflüssiger</text>`;
    for (let i = 0; i < 2; i++) s += `<g transform="translate(${290 + i * 36} 23)"><circle r="9" fill="#0b171c" stroke="#3d5b64"/><g data-l><path d="M0 -8 L2.4 0 L0 8 L-2.4 0Z M-8 0 L0 2.4 L8 0 L0 -2.4Z" fill="#8fa9b0"/></g></g>`;
    s += `<rect x="206" y="94" width="70" height="30" rx="6" fill="rgba(56,191,224,.12)" stroke="#3d5b64"/>
      <text x="241" y="113" class="sz-text" text-anchor="middle">❄ Kühlstelle</text>
      <g data-kristalle></g></svg>`;
    const el = document.createElement('div'); el.className = 'szene'; el.innerHTML = s; container.appendChild(el);
    const q = k => el.querySelector(`[data-${k}]`);
    const fly = q('fly'), r1 = q('g1'), r2 = q('g2'), kolben = q('kolben'), ring1 = q('ring1'), ring2 = q('ring2'), pleuel = q('pleuel'), ventil = q('ventil'), fl = el.querySelectorAll('[data-f]'), lf = el.querySelectorAll('[data-l]'), kr = q('kristalle');
    // Eiskristalle steigen aus der Kühlstelle auf
    const neuK = k => { k.x = 212 + Math.random() * 58; k.y = 92; k.v = 5 + Math.random() * 6; k.p = Math.random() * 6; return k; };
    const kristalle = Array.from({ length: 8 }, () => { const k = neuK({}); k.y = 60 + Math.random() * 32; return k; });
    kr.innerHTML = kristalle.map(() => '<text class="sz-kristall">❄</text>').join('');
    const kt = kr.querySelectorAll('text');
    // Eingriff: Zahn von A zeigt bei θA = φ auf B, dann braucht B dort eine Lücke
    const eingriff = (thA, zA, zB, phi) => phi + Math.PI + Math.PI / zB - (zA / zB) * (thA - phi);
    const deg = x => (x * 180 / Math.PI).toFixed(2);
    let w = 0, t0 = performance.now(), lauf = true;
    function rahmen(t) {
      if (!lauf || !el.isConnected) return;
      const dt = Math.min(0.05, (t - t0) / 1000); t0 = t;
      w += dt * 2 * Math.PI * 0.8;              // 0,8 Umdrehungen je Sekunde an der Kurbelwelle
      const th1 = eingriff(w, F.z, g1.z, phi1), th2 = eingriff(th1, g1.z, g2.z, phi2);
      fly.setAttribute('transform', `rotate(${deg(w)})`);
      r1.setAttribute('transform', `rotate(${deg(th1)})`);
      r2.setAttribute('transform', `rotate(${deg(th2)})`);
      // Kurbeltrieb: Zapfen auf dem Schwungrad, Kolbenbolzen senkrecht darüber im Abstand der Pleuellänge
      const zx = F.x + KR * Math.cos(w), zy = F.y + KR * Math.sin(w);
      const bolzen = zy - Math.sqrt(L * L - (zx - F.x) ** 2);
      const ky = bolzen - 7;
      kolben.setAttribute('y', rad(ky)); ring1.setAttribute('y', rad(ky + 2)); ring2.setAttribute('y', rad(ky + 5));
      pleuel.setAttribute('y1', rad(bolzen)); pleuel.setAttribute('x2', rad(zx)); pleuel.setAttribute('y2', rad(zy));
      ventil.style.opacity = Math.sin(w) < -0.5 ? 1 : 0.2;   // Druckventil öffnet kurz vor dem oberen Totpunkt
      fl.forEach((p, i) => { p.style.strokeDashoffset = (-(t / 1000) * 26 - i * 7).toFixed(1); });
      lf.forEach((g, i) => g.setAttribute('transform', `rotate(${((t / 1000) * 400 * (1 + i * 0.1)) % 360})`));
      kristalle.forEach((k, i) => { k.y -= k.v * dt; if (k.y < 58) neuK(k); kt[i].setAttribute('x', (k.x + Math.sin(t / 700 + k.p) * 3).toFixed(1)); kt[i].setAttribute('y', k.y.toFixed(1)); kt[i].style.opacity = Math.max(0, Math.min(1, (k.y - 58) / 16)); });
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

  G.szene = { maschinenraum, feier, zahnrad };
})(typeof globalThis !== 'undefined' ? globalThis : this);
