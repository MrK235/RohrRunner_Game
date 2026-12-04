// Oberfläche, Eingabe und Spielablauf im Browser bzw. in der Android-WebView.
(function (root) {
  const G = root.RRGame;
  const N = G.netz, eur = G.spiel.eur, fmtK = G.spiel.fmtK;
  const SPEICHER = 'rohrrunner-game.v1', DAILY = 'rohrrunner-game.daily.v1', KAMP = 'rohrrunner-game.kampagne.v1', PROFIL = 'rohrrunner-game.profil.v1', EINSTELLUNG = 'rohrrunner-game.einstellungen.v1';

  const physik = G.erstellePhysik(root.RohrPhysikDaten);
  G.physikAktiv = physik;
  const $ = id => document.getElementById(id);

  // ---------- Vollbild für Diagramme (log p,h, Trends, Dauerlinie) und das Fließbild ----------
  const DIAG_TITEL = { logph: '📈 log p,h-Diagramm', trend: '📉 Trend', dauerlinie: '📊 Jahresdauerlinie' };
  for (const name of ['zeichne', 'zeichneTrend', 'zeichneDauerlinie']) {
    const orig = G.diagramm[name];
    G.diagramm[name] = (canvas, ...args) => {
      canvas.__zeichne = c => orig(c, ...args);
      const r = orig(canvas, ...args);
      if (!canvas.__vollbild) vollbildKnopf(canvas, () => DIAG_TITEL[[...canvas.classList].find(k => DIAG_TITEL[k])] || 'Diagramm', box => {
        const c = document.createElement('canvas'); box.appendChild(c);
        requestAnimationFrame(() => { c.__vollbild = true; canvas.__zeichne(c); });
        return () => canvas.__zeichne(c);
      });
      return r;
    };
  }
  /** Setzt einen ⛶-Knopf an ein Element; inhalt(box) baut den Vollbild-Inhalt und gibt optional eine Neuzeichnen-Funktion zurück */
  function vollbildKnopf(el, titel, inhalt) {
    let box = el.parentElement;
    if (!box || !box.classList.contains('diag-box')) { box = document.createElement('div'); box.className = 'diag-box'; el.replaceWith(box); box.appendChild(el); }
    if (box.querySelector(':scope > .vollbild-knopf')) return;
    const k = document.createElement('button'); k.className = 'vollbild-knopf'; k.textContent = '⛶'; k.setAttribute('aria-label', 'Vollbild');
    k.onclick = ev => { ev.stopPropagation(); vollbild(typeof titel === 'function' ? titel() : titel, inhalt); };
    box.appendChild(k);
  }
  function vollbild(titel, inhalt, hinweis = 'Im Hochformat wird quer angezeigt – Handy einfach drehen.') {
    schliesseVollbild();
    const d = document.createElement('div'); d.id = 'vollbild';
    d.innerHTML = `<div class="vb-kopf"><b>${titel}</b><button class="icon-btn" data-vbzu aria-label="Schließen">✕</button></div><div class="vb-inhalt"></div><div class="vb-hinweis">${hinweis}</div>`;
    document.body.appendChild(d);
    const ib = d.querySelector('.vb-inhalt');
    // Hochformat: Inhalt automatisch quer drehen, damit Diagramme die ganze Höhe nutzen
    const drehen = () => { const r = ib.getBoundingClientRect(), quer = r.height > r.width * 1.15; ib.classList.toggle('quer', quer); ib.style.setProperty('--vbw', `${Math.round(quer ? r.height : r.width)}px`); ib.style.setProperty('--vbh', `${Math.round(quer ? r.width : r.height)}px`); };
    drehen();
    const neu = inhalt(ib);
    const resize = () => { drehen(); if (typeof neu === 'function') neu(); };
    root.addEventListener('resize', resize);
    d.__weg = () => root.removeEventListener('resize', resize);
    d.querySelector('[data-vbzu]').onclick = schliesseVollbild;
    klack();
  }
  function schliesseVollbild() { const d = $('vollbild'); if (d) { d.__weg && d.__weg(); d.remove(); } }
  const canvas = $('feld'), renderer = G.render.erstelle(canvas);
  const native = root.RRNative || null;

  let spiel = null, modus = 'endlos', inStart = true, blockiert = false, kampagneAktiv = null;
  const einzel = () => modus === 'daily' || modus === 'kampagne';   // ein Markt, eine Abgabe (Tagesaufgabe, Kampagne)
  let tool = 'verlegen', gi = 2, kreisAktiv = 'NK', entwurf = null, sim = null, hervorheben = null, toastTimer = 0;
  let einstellungen = { ton: true, haptik: true };

  const laden = key => { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; } };
  const sichern = (key, v) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* Speicher voll */ } };
  // iPhone/iPad im Safari-Tab (nicht vom Home-Bildschirm): Hinweis zum Installieren
  const IOSHINWEIS = 'rohrrunner-game.ioshinweis.v1';
  const istIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const istInstalliert = () => navigator.standalone === true || (root.matchMedia && root.matchMedia('(display-mode: standalone)').matches);
  const iosHinweis = () => istIOS && !istInstalliert() && !localStorage.getItem(IOSHINWEIS);
  // Spielstand vor dem automatischen Aufräumen des Browsers schützen (wo unterstützt)
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch { /* egal */ }
  Object.assign(einstellungen, laden(EINSTELLUNG) || {});
  let profil = G.profil.normalisiere(laden(PROFIL));
  const profilSpeichern = () => sichern(PROFIL, profil);

  // ---------- Ton & Haptik ----------
  let audio = null;
  function vibriere(ms) {
    if (!einstellungen.haptik) return;
    try { if (native && native.vibrate) native.vibrate(ms); else if (navigator.vibrate) navigator.vibrate(ms); } catch { /* egal */ }
  }
  function klack(stark = 1) {
    vibriere(stark > 1 ? 18 : 6);
    if (!einstellungen.ton) return;
    try {
      audio ||= new (root.AudioContext || root.webkitAudioContext)();
      const t = audio.currentTime, len = 0.05 * stark;
      const buf = audio.createBuffer(1, Math.ceil(audio.sampleRate * len), audio.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 4);
      const src = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain();
      f.type = 'bandpass'; f.frequency.value = stark > 1 ? 900 : 2400; f.Q.value = 3; g.gain.value = 0.35 * stark;
      src.buffer = buf; src.connect(f).connect(g).connect(audio.destination); src.start(t);
    } catch { /* ohne Ton weiter */ }
  }
  /** Erfolgs-Feier: Eiskristall-Regen, Dreiklang und kurzes Vibrieren */
  function feier() {
    vibriere(30);
    try { if (G.szene) G.szene.feier(); } catch { /* nur Optik */ }
    if (!einstellungen.ton) return;
    try {
      audio ||= new (root.AudioContext || root.webkitAudioContext)();
      const t = audio.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        const o = audio.createOscillator(), g = audio.createGain();
        o.type = 'triangle'; o.frequency.value = f;
        g.gain.setValueAtTime(0, t + i * 0.09); g.gain.linearRampToValueAtTime(0.16, t + i * 0.09 + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.09 + 0.6);
        o.connect(g).connect(audio.destination); o.start(t + i * 0.09); o.stop(t + i * 0.09 + 0.65);
      });
    } catch { /* ohne Ton weiter */ }
  }
  function teile(text) {
    if (native && native.share) { native.share(text); return; }
    if (navigator.share) { navigator.share({ text }).catch(() => {}); return; }
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => toast('Ergebnis in die Zwischenablage kopiert.')).catch(() => toast(text));
    else toast(text);
  }

  // ---------- Speichern ----------
  function speichern() { if (spiel) sichern(modus === 'daily' ? DAILY : modus === 'kampagne' ? KAMP : SPEICHER, spiel.state); }
  function syncWissen() {
    if (!spiel) return;
    profil.wissen = Array.from(new Set([...profil.wissen, ...spiel.state.wissen]));
    const neu = G.profil.pruefeWissen(profil);
    profilSpeichern();
    if (neu.length) toast(`🏅 Erfolg: ${neu[0].titel}`);
  }

  // ---------- Overlay / Sheet / Toast ----------
  function overlay(html, bind, opts = {}) {
    blockiert = !!opts.blockiert;
    const k = $('overlayKarte'); k.innerHTML = html; $('overlay').classList.remove('hidden');
    // Übergang bei jedem Inhaltswechsel neu abspielen
    k.style.animation = 'none'; void k.offsetWidth; k.style.animation = '';
    $('overlayKarte').scrollTop = 0;
    bind && bind($('overlayKarte'));
  }
  const overlaySichtbar = () => !$('overlay').classList.contains('hidden');
  function schliesseOverlay() { $('overlay').classList.add('hidden'); blockiert = false; }
  const kannSchliessen = () => spiel && !inStart && !sim && !blockiert && spiel.state.phase === 'bau';
  function sheet(html) { $('sheetInhalt').innerHTML = html; $('sheet').classList.remove('hidden'); const x = $('sheetInhalt').querySelector('[data-zu]'); if (x) x.onclick = schliesseSheet; }
  function schliesseSheet() { $('sheet').classList.add('hidden'); hervorheben = null; }
  function toast(text, art = '', klick) {
    const t = $('toast');
    t.textContent = text; t.className = art + (klick ? ' klick' : '');
    t.onclick = klick || null;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.add('hidden'), klick ? 5000 : 2600);
  }

  function wissensKarte(id, gesperrt) {
    const k = G.wissen.nachId[id];
    return `<div class="wissenskarte${gesperrt ? ' gesperrt' : ''}"><div class="kopf"><span>${gesperrt ? '🔒' : k.icon}</span>${gesperrt ? '???' : k.titel}</div>${gesperrt ? '' : `<p>${k.text}</p>`}</div>`;
  }
  function neueWissenMelden() {
    const neu = spiel.neueWissen();
    syncWissen();
    if (!neu.length) return [];
    const k = G.wissen.nachId[neu[neu.length - 1]];
    toast(`📚 Neue Wissenskarte: ${k.titel} – antippen`, '', () => { $('toast').classList.add('hidden'); overlay(`<div class="eyebrow">WISSENSKARTE</div>${neu.map(id => wissensKarte(id)).join('')}<div class="aktionen"><button class="primary" data-ok>Verstanden</button></div>`, el => { el.querySelector('[data-ok]').onclick = schliesseOverlay; }); });
    return neu;
  }

  // ---------- HUD ----------
  const tkVon = kreis => N.tabelle(spiel.state, kreis);
  const groessenVon = kreis => physik.groessen(tkVon(kreis));
  const mediumName = kreis => G.KAELTEMITTEL[N.medium(spiel.state, kreis)].name;
  const kreisName = kreis => N.medium(spiel.state, kreis) === 'R744' ? (kreis === 'NK' ? 'MT' : 'LT') : kreis;
  const datumKurz = iso => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.`;
  function hud() {
    if (!spiel) return;
    const s = spiel.state, a = spiel.analyse(), daily = einzel(), kamp = modus === 'kampagne' && G.kampagne.nachId[s.kapitel];
    const geld = $('hudGeld');
    geld.textContent = daily ? `Budget ${eur(s.geld)}` : eur(s.geld); geld.classList.toggle('minus', s.geld < 0);
    $('hudWelle').textContent = kamp ? `Kapitel ${kamp.nr} · ${kamp.titel}` : daily ? `Markt ${datumKurz(s.datum)}` : `Bauabschnitt ${s.welle}`;
    const kal = spiel.kalender();
    $('hudPhase').textContent = `${sim ? 'BETRIEB' : kamp ? 'KAMPAGNE' : daily ? 'TAGESAUFGABE' : 'BAUPHASE'}${daily ? '' : ` · Q${kal.q}/${kal.jahr}`}`;
    $('hudStrikes').style.display = daily ? 'none' : '';
    $('hudStrikes').innerHTML = Array.from({ length: G.spiel.OEKONOMIE.maxReklamationen }, (_, i) => `<i class="${i < s.reklamationen ? 'an' : ''}"></i>`).join('');
    const tk = document.querySelector('.kreis.tk');
    tk.classList.toggle('hidden', !s.verbunde.TK);
    document.querySelectorAll('.kreis').forEach(b => {
      b.classList.toggle('aktiv', b.dataset.kreis === kreisAktiv);
      if (s.verbunde[b.dataset.kreis]) b.textContent = `${kreisName(b.dataset.kreis)} · ${N.medium(s, b.dataset.kreis) === 'R744' ? 'CO₂' : N.medium(s, b.dataset.kreis)}`;
    });
    const grenze = G.GRENZEN.fgasGrenzeKW;
    $('statVerbund').innerHTML = ['NK', 'TK'].filter(k => s.verbunde[k]).map(k => {
      const kw = N.verbundLeistung(s, k), f = N.fuellmenge(s, k, physik);
      if (!f.medium.fgas) return `<span class="kw co2" data-kreis="${k}" title="CO₂-Booster, GWP 1">📈 ${kreisName(k)} ${G.welt.fmt(kw)} kW · GWP 1</span>`;
      const anteil = kw / grenze;
      return `<span class="kw ${anteil >= 0.8 ? 'warn' : ''}" data-kreis="${k}" title="F-Gase-Verordnung: ab ${grenze} kW je Verbund nur GWP < 150"><i style="width:${Math.min(100, anteil * 100).toFixed(0)}%"></i>📈 ${k} ${G.welt.fmt(kw)}/${grenze} kW · ${G.welt.fmt(f.tCO2e)} t CO₂e</span>`;
    }).join('') + (s.umstiegGeplant ? '<span class="kw co2">♻️ CO₂-Umstieg beantragt</span>' : '');
    if (groessenSchluessel !== tkVon(kreisAktiv)) groessenLeiste();
    const mat = spiel.materialwert();
    const worst = Object.values(a.kreise).map(e => `${kreisName(e.kreis)} ${e.schlechtesterK.toFixed(2).replace('.', ',')} K`).join(' · ');
    $('statMaterial').innerHTML = `Netz <b>${eur(mat)}</b> · Ziel ≈ <b>${eur(s.refKosten)}</b> · Δt <b>${worst}</b>`;
    const harte = a.probleme.filter(p => p.art !== 'geraeusch').length, weich = a.probleme.length - harte;
    const btn = $('btnHinweise');
    btn.textContent = a.probleme.length ? `⚠ ${a.probleme.length} Hinweis${a.probleme.length > 1 ? 'e' : ''}` : '✓ Alles im grünen Bereich';
    btn.className = `stat hinweise ${harte || weich ? 'warn' : 'ok'}`;
    $('btnUndo').disabled = !spiel.kannRueckgaengig() || !!sim;
    $('btnQuartal').disabled = !!sim;
    $('btnQuartal').textContent = daily ? '✔ Abgeben & prüfen' : '▶ Quartal in Betrieb nehmen';
  }

  let groessenSchluessel = null;
  function groessenLeiste() {
    const kreis = spiel && spiel.state.verbunde[kreisAktiv] ? kreisAktiv : 'NK';
    const tk = spiel ? tkVon(kreis) : 'R513A-NK';
    const gr = physik.groessen(tk), pr = G.PREISE.serien[physik.serieVon(tk)];
    if (groessenSchluessel && groessenSchluessel !== tk && physik.serieVon(groessenSchluessel) !== physik.serieVon(tk)) gi = Math.min(gr.length - 1, physik.serieVon(tk) === 'k65' ? 1 : 2);
    gi = Math.min(gi, gr.length - 1);
    groessenSchluessel = tk;
    $('groessen').innerHTML = gr.map((g, i) => `<button class="groesse${i === gi ? ' aktiv' : ''}" data-gi="${i}" role="radio" aria-checked="${i === gi}">${G.kurzMass(g)}<small>${pr.proM[i]} €/m</small></button>`).join('');
    $('groessen').querySelectorAll('.groesse').forEach(b => b.onclick = () => { gi = Number(b.dataset.gi); groessenLeiste(); klack(); });
  }

  // ---------- Hauptmenü & Unterseiten ----------
  function startbildschirm() {
    inStart = true; schliesseSheet(); kampagneAktiv = null;
    const saved = laden(SPEICHER), hatSpiel = saved && saved.version === 1 && saved.phase !== 'ende' && saved.welle > 0;
    const r = G.profil.rang(profil.punkte), heute = G.profil.heute(), tag = profil.daily.ergebnisse[heute], svcTagErg = profil.service.ergebnisse[heute], btL = btOffene(), btZahl = btL.length, btEilig = btL.some(e => e.eilig && e.art === 'notdienst');
    overlay(`
      <div data-szene></div>
      <div class="eyebrow">ROHRRUNNER · KÄLTETECHNIK-KNOBELEI</div>
      <div class="gross-titel">Die Baustelle wächst</div>
      <p>Du bist Kälteanlagenbauer. Ein Supermarkt wächst Quartal für Quartal, und du verlegst die <b>Saugleitungen</b> vom Verbund zu jeder Kühlstelle. Zu dünn: Die Ware wird warm. Zu dick: teuer, und in der Steigleitung bleibt das Öl liegen.</p>
      <div class="meldung rang"><b>${r.icon} ${r.name}</b><span>${profil.punkte} Punkte${r.naechster ? ` · nächster Rang ab ${r.naechster.ab}` : ' · höchster Rang'} · Rekord: Bauabschnitt ${profil.besteWelle || '–'}</span><div class="balken"><i style="width:${Math.round(r.anteil * 100)}%"></i></div></div>
      ${iosHinweis() ? `<div class="meldung ios-hinweis"><b>📲 Als App aufs iPhone</b><span>In Safari auf <b>Teilen</b> und dann <b>„Zum Home-Bildschirm“</b> tippen. So läuft das Spiel im Vollbild und offline, und der Spielstand bleibt sicher auf dem Gerät.</span><button class="icon-btn klein" data-ioszu aria-label="Hinweis schließen">✕</button></div>` : ''}
      <div class="aktionen">
        ${hatSpiel ? `<button class="primary" data-weiter>▶ Weiterspielen · Bauabschnitt ${saved.welle}</button>` : ''}
        <button class="${hatSpiel ? 'secondary' : 'primary'} kamp-knopf" data-kampagne>🎓 Kampagne · ${kampStandText()}</button>
        <button class="secondary" data-neu>Neues Endlos-Spiel</button>
        <button class="secondary" data-mr>⚙️ Maschinenraum-Auftrag</button>
        <div class="raster">
          <button class="secondary" data-ibn>🔑 Inbetriebnahme</button>
          <button class="secondary" data-svc>🛠️ Service-Einsatz</button>
        </div>
        <button class="secondary" data-daily>📅 Tagesaufgabe${tag ? ` · heute Note ${tag.note}` : ''}${profil.daily.serie > 0 ? ` · 🔥 ${profil.daily.serie}` : ''}</button>
        <button class="${btZahl ? 'primary bt-knopf' : 'secondary'}${btEilig ? ' eilig' : ''}" data-bereitschaft>📟 Bereitschaft${btZahl ? ` · ${btZahl} offen` : profil.betrieb.an ? ' · alles ruhig' : ' · aus'}${profil.betrieb.serie ? ` · 🔥 ${profil.betrieb.serie}` : ''}</button>
        <button class="secondary" data-svctag>📟 Tages-Störung${svcTagErg ? ` · heute Note ${svcTagErg.note}` : ''}${profil.service.serie > 0 ? ` · 🔥 ${profil.service.serie}` : ''}</button>
        <div class="raster">
          <button class="secondary" data-profil>🏆 Profil & Bestenliste</button>
          <button class="secondary" data-wissen>📚 Wissen</button>
          <button class="secondary" data-anleitung>❓ Anleitung</button>
          <button class="secondary" data-einstellungen>⚙ Einstellungen</button>
        </div>
      </div>`, el => {
      try { if (G.szene) G.szene.maschinenraum(el.querySelector('[data-szene]')); } catch { /* nur Optik */ }
      const iz = el.querySelector('[data-ioszu]'); if (iz) iz.onclick = () => { try { localStorage.setItem(IOSHINWEIS, '1'); } catch { /* egal */ } iz.parentNode.remove(); };
      const w = el.querySelector('[data-weiter]'); if (w) w.onclick = () => weiterspielen(saved);
      el.querySelector('[data-neu]').onclick = () => hatSpiel ? bestaetige('Neues Endlos-Spiel?', 'Der gespeicherte Markt geht verloren.', neuesEndlos, startbildschirm) : neuesEndlos();
      el.querySelector('[data-daily]').onclick = () => dailyStarten(false);
      el.querySelector('[data-kampagne]').onclick = () => { klack(); kampagneSeite(); };
      el.querySelector('[data-mr]').onclick = () => { overlay('<div class="eyebrow">MASCHINENRAUM</div><h1>📐 Auftrag wird vorbereitet …</h1><p>Das Planungsbüro rechnet die beste Lösung aus.</p>', null, { blockiert: true }); setTimeout(() => zufallsAuftragOeffnen(), 30); };
      el.querySelector('[data-ibn]').onclick = () => ibnZufall();
      el.querySelector('[data-svc]').onclick = () => { klack(); svcZufall(); };
      el.querySelector('[data-bereitschaft]').onclick = () => { klack(); btPosteingang(); };
      el.querySelector('[data-svctag]').onclick = () => { klack(); svcTag(); };
      el.querySelector('[data-profil]').onclick = profilSeite;
      el.querySelector('[data-wissen]').onclick = () => wissenSammlung(startbildschirm);
      el.querySelector('[data-anleitung]').onclick = () => anleitung(startbildschirm);
      el.querySelector('[data-einstellungen]').onclick = () => einstellungsSeite(startbildschirm);
    }, { blockiert: true });
  }

  function bestaetige(titel, text, ja, nein) {
    overlay(`<h1>${titel}</h1><p>${text}</p><div class="aktionen"><button class="primary" data-ja>Ja</button><button class="secondary" data-nein>Abbrechen</button></div>`, el => {
      el.querySelector('[data-ja]').onclick = ja; el.querySelector('[data-nein]').onclick = nein;
    }, { blockiert: true });
  }

  function anleitung(zurueck) {
    overlay(`
      <div class="eyebrow">ANLEITUNG</div><h1>So funktioniert's</h1>
      <div class="meldung"><b>✏️ Verlegen</b><span>Vom Verbund, einem Rohr oder einer Kühlstelle aus mit dem Finger ziehen. Rohre laufen rechtwinklig im 2-m-Raster. Abzweige entstehen automatisch als T-Stück.</span></div>
      <div class="meldung"><b>📏 Dimension</b><span>Größe unten wählen und eine Rohrstrecke antippen. Du zahlst nur die Differenz zwischen neuem und altem Rohr, kleiner machen bringt Geld zurück.</span></div>
      <div class="meldung"><b>⬆ Steigleitung</b><span>Am Verbund (Technik im OG) und an Kühlzellen im Keller steigt die Leitung senkrecht. Das ist ein eigenes, kurzes Bauteil mit eigener Größe. Tippe die Plakette „⬆ Steigl.“ an: Dort siehst du für jede Größe die Gasgeschwindigkeit bei Nacht. Auch eine Doppelsteigleitung ist möglich.</span></div>
      <div class="meldung"><b>✂️ Rückbau</b><span>Tippe eine Strecke an, um sie zu entfernen. Der Materialwert wird dir gutgeschrieben.</span></div>
      <div class="meldung"><b>🔍 Messen</b><span>Zeigt die echten Werte: Druckverlust in K, Gasgeschwindigkeit bei Tag und Nacht, Verdampfungstemperatur.</span></div>
      <div class="meldung"><b>🤏 Zoom</b><span>Mit zwei Fingern zoomen und verschieben, oder mit ＋ − ⤢ am linken Rand. Im Zoom schiebt ein Zug auf leerer Fläche das Bild.</span></div>
      <div class="meldung"><b>Die drei Regeln</b><span>① Je Kühlstelle höchstens ${fmtK(G.GRENZEN.saugVerlustK)} Saugverlust. ② Nur in den senkrechten Steigleitungen: nachts mindestens ${G.GRENZEN.vMinSteigMS} m/s (bei CO₂ weniger), sonst bleibt das Öl liegen (Nachtabdeckung halbiert die Last). ③ Über ${G.GRENZEN.vMaxMS} m/s pfeift das Rohr.</span></div>
      <div class="meldung"><b>Geld, Note & Rang</b><span>Jeder Bauabschnitt bringt eine Auftragssumme, was du einsparst, ist dein Gewinn. Die Note vergleicht dein Netz mit dem Planungsbüro und bringt Rangpunkte. Drei Reklamationen oder ein Minus auf dem Konto und der Vertrag ist weg.</span></div>
      <div class="meldung"><b>📅 Tagesaufgabe</b><span>Jeden Tag ein Markt, der für alle gleich ist. Nach der Abgabe siehst du Note und Ergebnis zum Teilen. Unbegrenzt viele Versuche, das beste Ergebnis zählt. Tage in Folge geben eine Serie.</span></div>
      <div class="meldung"><b>📈 Kreisprozess</b><span>Tippe oben auf die kW-Anzeige eines Verbunds: Das log p,h-Diagramm zeigt den Kältekreislauf deines Marktes je Jahreszeit, mit Leistungszahl, Druckgastemperatur und deiner Saugleitung (gelb). Weniger Saugverlust heißt höherer Saugdruck, besserer COP und mehr Effizienzprämie.</span></div>
      <div class="meldung"><b>⚙️ Maschinenraum</b><span>Lege den Verbund selbst aus: 2–4 Verdichter, höchstens einer mit Frequenzumrichter, dazu der Verflüssiger. Ziel sind die niedrigsten Lebenszykluskosten über 10 Jahre, ohne Leistungsmangel und mit höchstens ${G.maschinenraum.ANNAHMEN.startsMax} Starts pro Stunde. Im Endlos-Spiel ab Bauabschnitt 3 (kW-Anzeige antippen), oder als eigener Auftrag im Hauptmenü. Nach dem CO₂-Umstieg legst du den Booster aus: MT- und LT-Verdichter, Parallelverdichter, Gaskühler und Hochdruckventil.</span></div>
      <div class="meldung"><b>⚖️ F-Gase-Verordnung</b><span>Pluskühlung läuft mit R513A, Tiefkühlung mit R448A, aber nur bis ${G.GRENZEN.fgasGrenzeKW} kW je Verbund (Balken oben). Wird ein Verbund größer, ist der Umstieg auf einen CO₂-Booster Pflicht: neues Netz in K65-Hochdruckkupfer, viel kleinere Rohre. Wer früher freiwillig umsteigt, spart sich Kältemittelkosten und Dichtheitskontrollen.</span></div>
      <p style="font-size:12px;color:var(--muted)">Physik: ${physik.quelle}, R513A/R448A in Kupfer (cupromed/cuprofrio), CO₂ in K65, gerade Rohre (cupromed/cuprofrio) mit Zuschlägen für Bögen, T-Stücke und Ölsäcke. Spielmodell, keine Auslegung.</p>
      <div class="aktionen"><button class="primary" data-ok>Alles klar</button></div>`, el => {
      el.querySelector('[data-ok]').onclick = () => { profil.anleitungGesehen = true; profilSpeichern(); (zurueck || schliesseOverlay)(); };
    }, { blockiert: true });
  }

  function wissenSammlung(zurueck) {
    const bekannt = new Set([...profil.wissen, ...(spiel ? spiel.state.wissen : [])]);
    overlay(`<div class="eyebrow">KÄLTETECHNIK-WISSEN</div><h1>${bekannt.size} / ${G.wissen.KARTEN.length} Karten</h1>
      ${G.wissen.KARTEN.map(k => wissensKarte(k.id, !bekannt.has(k.id))).join('')}
      <div class="aktionen"><button class="primary" data-ok>Zurück</button></div>`, el => { el.querySelector('[data-ok]').onclick = zurueck || schliesseOverlay; }, { blockiert: true });
  }

  function profilSeite() {
    const r = G.profil.rang(profil.punkte), max = Math.max(1, ...Object.values(profil.noten));
    const erfolge = G.profil.ERFOLGE, frei = erfolge.filter(e => profil.erfolge[e.id]).length;
    overlay(`<div class="eyebrow">PROFIL</div><h1>${r.icon} ${r.name}</h1>
      <p>${profil.punkte} Rangpunkte${r.naechster ? ` · noch ${r.naechster.ab - profil.punkte} bis ${r.naechster.icon} ${r.naechster.name}` : ' · Du bist Obermeister!'}</p>
      <div class="balken"><i style="width:${Math.round(r.anteil * 100)}%"></i></div>
      <div class="raster" style="margin-top:12px">
        <div class="meldung"><b>${profil.besteWelle || '–'}</b><span>Rekord Bauabschnitt</span></div>
        <div class="meldung"><b>${profil.quartale}</b><span>Quartale betrieben</span></div>
        <div class="meldung"><b>${profil.spiele}</b><span>Spiele beendet</span></div>
        <div class="meldung"><b>🔥 ${profil.daily.serie || 0}</b><span>Tagesserie</span></div>
        <div class="meldung"><b>🎓 ${K().stand(profil).bestanden}/${K().KAPITEL.length}</b><span>Kampagne · ${K().stand(profil).sterne}/${K().stand(profil).maxSterne} ★</span></div>
      </div>
      <h2>Meine Noten</h2>
      <div class="hist">${G.profil.NOTEN.map(n => `<div><span>${profil.noten[n] || 0}</span><i class="n${n.replace('+', '')}" style="height:${Math.max(3, Math.round((profil.noten[n] || 0) / max * 64))}px"></i><b>${n}</b></div>`).join('')}</div>
      <h2>🏆 Bestenliste (Endlos)</h2>
      ${profil.bestenliste.length ? `<table class="posten bestenliste"><tr><td><b>#</b></td><td><b>Bauabschnitt</b></td><td><b>Konto</b></td><td><b>Ø Note</b></td></tr>${profil.bestenliste.map((x, i) => `<tr><td>${i + 1}</td><td>${x.welle}${x.co2 ? ' 🫧' : ''}${x.grund === 'abgebrochen' ? ' <small>(abgebrochen)</small>' : ''}<br><small>${x.datum.split('-').reverse().join('.')}</small></td><td>${eur(x.geld)}</td><td>${x.schnitt == null ? '–' : x.schnitt.toFixed(1).replace('.', ',')}</td></tr>`).join('')}</table>` : '<p>Noch kein Spiel beendet. Ein Spiel kommt in die Liste, wenn es endet oder du ein neues beginnst.</p>'}
      <h2>📅 Tagesaufgaben</h2>
      ${Object.keys(profil.daily.ergebnisse).length ? `<table class="posten">${Object.entries(profil.daily.ergebnisse).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 14).map(([d, x]) => `<tr><td>${d.split('-').reverse().join('.')}</td><td>Note ${x.note} · ${Math.round(x.ratio * 100)} %</td></tr>`).join('')}</table>` : '<p>Noch keine Tagesaufgabe gelöst.</p>'}
      <h2>Erfolge ${frei} / ${erfolge.length}</h2>
      ${erfolge.map(e => profil.erfolge[e.id] ? `<div class="meldung erfolg"><b>${e.icon} ${e.titel}</b><span>${e.text}</span></div>` : `<div class="meldung gesperrt"><b>🔒 ${e.titel}</b><span>${e.text}</span></div>`).join('')}
      <div class="aktionen"><button class="primary" data-ok>Zurück</button></div>`, el => { el.querySelector('[data-ok]').onclick = inStart ? startbildschirm : menue; }, { blockiert: true });
  }

  function einstellungsSeite(zurueck) {
    overlay(`<div class="eyebrow">EINSTELLUNGEN</div><h1>Einstellungen</h1>
      <div class="aktionen">
        <button class="secondary" data-ton>${einstellungen.ton ? '🔊 Ton an' : '🔇 Ton aus'}</button>
        <button class="secondary" data-haptik>${einstellungen.haptik ? '📳 Vibration an' : '📴 Vibration aus'}</button>
        <button class="secondary" data-reset>🗑 Profil und Spielstände löschen</button>
        <button class="primary" data-ok>Zurück</button>
      </div>
      <p style="font-size:12px;color:var(--muted)">RohrRunner – Die Baustelle wächst · Version ${root.RR_VERSION || '1.0.0'}<br>Spielmodell auf Basis des Fachprogramms RohrRunner. Keine technische Freigabe.</p>`, el => {
      const neu = () => { sichern(EINSTELLUNG, einstellungen); einstellungsSeite(zurueck); };
      el.querySelector('[data-ton]').onclick = () => { einstellungen.ton = !einstellungen.ton; neu(); };
      el.querySelector('[data-haptik]').onclick = () => { einstellungen.haptik = !einstellungen.haptik; neu(); };
      el.querySelector('[data-reset]').onclick = () => bestaetige('Alles löschen?', 'Rang, Erfolge, Wissenskarten, Tagesserie und Spielstände werden unwiderruflich gelöscht.', () => {
        [SPEICHER, DAILY, PROFIL, KAMP].forEach(k => localStorage.removeItem(k)); profil = G.profil.leeresProfil(); spiel = null; startbildschirm();
      }, () => einstellungsSeite(zurueck));
      el.querySelector('[data-ok]').onclick = zurueck;
    }, { blockiert: true });
  }

  function menue() {
    overlay(`<div class="eyebrow">MENÜ</div><h1>Pause</h1>
      <div class="aktionen">
        <button class="primary" data-weiter>Weiterspielen</button>
        ${spiel.kannNeuStarten() ? `<button class="secondary" data-neustart>↺ ${modus === 'daily' ? 'Tagesaufgabe' : modus === 'kampagne' ? 'Kapitel' : `Bauabschnitt ${spiel.state.welle}`} neu starten</button>` : ''}
        <button class="secondary" data-anleitung>❓ Anleitung</button>
        <button class="secondary" data-wissen>📚 Wissenskarten</button>
        <button class="secondary" data-profil>🏆 Profil</button>
        <button class="secondary" data-einstellungen>⚙ Einstellungen</button>
        <button class="secondary" data-haupt>🏠 Hauptmenü</button>
      </div>`, el => {
      el.querySelector('[data-weiter]').onclick = schliesseOverlay;
      const ns = el.querySelector('[data-neustart]');
      if (ns) ns.onclick = () => bestaetige('Neu starten?', `Alle Rohre dieses ${einzel() ? 'Versuchs' : 'Bauabschnitts'} werden entfernt und der Kontostand auf den Anfang zurückgesetzt. Rohre aus früheren Bauabschnitten bleiben.`, () => {
        spiel.neuStarten(); schliesseSheet(); schliesseOverlay(); speichern(); hud(); toast('Neu gestartet.');
      }, menue);
      el.querySelector('[data-anleitung]').onclick = () => anleitung(menue);
      el.querySelector('[data-wissen]').onclick = () => wissenSammlung(menue);
      el.querySelector('[data-profil]').onclick = profilSeite;
      el.querySelector('[data-einstellungen]').onclick = () => einstellungsSeite(menue);
      el.querySelector('[data-haupt]').onclick = () => { speichern(); startbildschirm(); };
    });
  }

  // ---------- Endlos-Modus ----------
  function neuesEndlos() {
    const alt = laden(SPEICHER);
    if (alt && alt.version === 1 && alt.phase !== 'ende' && alt.welle > 1) { G.profil.eintragen(profil, alt, 'abgebrochen'); profilSpeichern(); }
    modus = 'endlos'; inStart = false;
    spiel = G.spiel.erstelle(physik);
    spiel.state.wissen = profil.wissen.slice();
    kreisAktiv = 'NK'; tool = 'verlegen'; werkzeugLeiste(); renderer.zurueckSetzen();
    if (!profil.anleitungGesehen) anleitung(naechsterAbschnitt); else naechsterAbschnitt();
  }

  function weiterspielen(saved) {
    modus = 'endlos'; inStart = false;
    spiel = G.spiel.erstelle(physik, saved);
    kreisAktiv = 'NK'; tool = 'verlegen'; werkzeugLeiste(); renderer.zurueckSetzen();
    schliesseOverlay();
    if (saved.phase === 'bericht') naechsterAbschnitt(); else hud();
  }

  function naechsterAbschnitt() {
    overlay('<div class="eyebrow">BITTE WARTEN</div><h1>📐 Das Planungsbüro rechnet …</h1><p>Der Bauherr lässt eine Vergleichsplanung erstellen. Danach richten sich die Auftragssumme und später deine Note.</p>', null, { blockiert: true });
    setTimeout(abschnittBriefing, 40);
  }

  function abschnittBriefing() {
    const b = spiel.starteBauabschnitt();
    speichern();
    if (spiel.state.verbunde.TK && b.meld.some(m => /Tiefkühlung/.test(m.titel))) kreisAktiv = 'TK';
    const neu = spiel.neueWissen();
    syncWissen();
    overlay(`
      <div class="eyebrow">BAUABSCHNITT ${b.welle} · ${b.kalender.q}. QUARTAL ${b.kalender.jahr} · ${G.kreisprozess.aussentemperatur(spiel.state).icon} ${G.kreisprozess.aussentemperatur(spiel.state).name.toUpperCase()} ${G.kreisprozess.aussentemperatur(spiel.state).tAussen} °C</div>
      <h1>${b.welle === 1 ? 'Neuer Auftrag!' : b.umstieg ? (b.umstieg.freiwillig ? '♻️ Umstieg auf CO₂' : '🚫 Pflicht-Umstieg auf CO₂') : 'Neue Bauphase'}</h1>
      ${b.meld.map(m => `<div class="meldung"><b>${m.titel}</b><span>${m.text}</span></div>`).join('')}
      <table class="posten"><tr><td>Auftragssumme (inkl. Material)</td><td class="plus">+${eur(b.auftrag)}</td></tr>
      <tr class="summe"><td>Kontostand</td><td>${eur(spiel.state.geld)}</td></tr></table>
      ${neu.map(id => wissensKarte(id)).join('')}
      <div class="aktionen">${spiel.stoerungEinsatz() && !b.umstieg ? '<button class="primary warnknopf" data-svc>🛠️ Sofort zum Notdienst</button>' : ''}${b.umstieg ? '<button class="primary" data-trasse>📐 Alte Trasse als K65 übernehmen</button><button class="secondary" data-los>Selbst neu planen 🔧</button>' : '<button class="primary" data-los>An die Arbeit 🔧</button>'}</div>`, el => {
      el.querySelector('[data-los]').onclick = () => { schliesseOverlay(); if (b.welle === 1) toast('Ziehe vom NK-Verbund oben links eine Leitung zu den Kühlstellen.'); if (b.umstieg) toast('Die alte Trasse ist gestrichelt eingezeichnet.'); };
      const t = el.querySelector('[data-trasse]');
      const sv = el.querySelector('[data-svc]'); if (sv) sv.onclick = () => { klack(); svcEndlos(); };
      if (t) t.onclick = () => { const r = spiel.trasseUebernehmen(); schliesseOverlay(); if (r.ok) { klack(2); toast(`Trasse in kleinster K65-Größe verlegt · ${kostenText(r.kosten)}. Jetzt dimensionieren!`); tool = 'dimension'; werkzeugLeiste(); } nachAktion(); };
    }, { blockiert: true });
    hud();
  }

  // ---------- Kampagne „Vom Azubi zum Obermeister“ ----------
  const K = () => G.kampagne;
  const sternText = n => '★'.repeat(n) + '☆'.repeat(3 - n);
  function kampStandText() { const st = K().stand(profil); return st.bestanden ? `${st.bestanden}/${K().KAPITEL.length} · ${st.sterne} ★` : 'Vom Azubi zum Obermeister'; }
  function kampagneSeite() {
    inStart = true; kampagneAktiv = null;
    const st = K().stand(profil), noten = profil.kampagne || {};
    const akte = { I: 'Akt I · Rohrnetz', II: 'Akt II · Maschinenraum', III: 'Akt III · Inbetriebnahme & Service' };
    let aktZuletzt = null;
    overlay(`<div class="eyebrow">KAMPAGNE · ${st.bestanden}/${K().KAPITEL.length} KAPITEL · ${st.sterne}/${st.maxSterne} ★</div>
      <h1>🎓 Vom Azubi zum Obermeister</h1>
      <p class="hinweis-klein">Zehn Kapitel, jedes bringt genau eine neue Mechanik. Bestanden ab Note 3, Sterne für Note 2 (★★) und Note 1 (★★★). Das nächste Kapitel öffnet, sobald das vorige bestanden ist.</p>
      <div class="kapitel-liste">${K().KAPITEL.map((k, i) => {
        const frei = K().frei(profil, i), n = noten[k.id], sz = K().sterne(n);
        const kopf = k.akt !== aktZuletzt ? `<div class="eyebrow kapitel-akt">${akte[k.akt]}</div>` : ''; aktZuletzt = k.akt;
        return `${kopf}<button class="kapitel${frei ? '' : ' zu'}${sz ? ' geschafft' : ''}" data-kap="${k.id}" ${frei ? '' : 'disabled'}>
          <span class="kap-icon">${frei ? k.icon : '🔒'}</span><span class="kap-text"><b>${k.nr}. ${k.titel}</b><small>${k.mechanik}</small></span>
          <span class="kap-sterne">${sz ? sternText(sz) : n ? `Note ${n}` : frei ? 'neu' : ''}</span></button>`;
      }).join('')}</div>
      ${st.fertig ? '<div class="meldung erfolg"><b>🎓 Meisterbrief</b><span>Du hast die Kampagne abgeschlossen. Endlos-Modus, Tagesaufgabe und Bereitschaft warten.</span></div>' : ''}
      <div class="aktionen"><button class="secondary" data-haupt>Hauptmenü</button></div>`, el => {
      el.querySelectorAll('[data-kap]').forEach(b => b.onclick = () => { klack(); kapitelBriefing(K().nachId[b.dataset.kap]); });
      el.querySelector('[data-haupt]').onclick = startbildschirm;
    }, { blockiert: true });
  }
  function kapitelBriefing(k) {
    const n = (profil.kampagne || {})[k.id];
    const neuWissen = (k.wissen || []).filter(id => G.wissen.nachId[id]);
    overlay(`<div class="eyebrow">KAPITEL ${k.nr} · AKT ${k.akt} · ${k.rang.toUpperCase()}</div>
      <h1>${k.icon} ${k.titel}</h1>
      <div class="meldung"><b>Neu: ${k.mechanik}</b><span>${k.intro}</span></div>
      <div class="meldung erfolg"><b>🎯 Ziel</b><span>${k.ziel}${n ? `<br>Bisher bestes Ergebnis: Note ${n} ${sternText(K().sterne(n))}` : ''}</span></div>
      ${neuWissen.map(id => wissensKarte(id)).join('')}
      <div class="aktionen"><button class="primary" data-los>Los geht's 🔧</button><button class="secondary" data-zurueck>Zur Kapitelübersicht</button></div>`, el => {
      el.querySelector('[data-los]').onclick = () => { klack(2); kapitelStarten(k); };
      el.querySelector('[data-zurueck]').onclick = kampagneSeite;
    }, { blockiert: true });
    profil.wissen = Array.from(new Set([...profil.wissen, ...neuWissen])); profilSpeichern();
  }
  function kapitelStarten(k) {
    kampagneAktiv = k.id;
    if (k.art === 'mr') { overlay('<div class="eyebrow">KAMPAGNE · MASCHINENRAUM</div><h1>📐 Auftrag wird vorbereitet …</h1>', null, { blockiert: true }); setTimeout(() => zufallsAuftragOeffnen(K().seedFuer(k)), 30); return; }
    if (k.art === 'ibn') { ibnZufall(K().seedFuer(k)); return; }
    if (k.art === 'svc') { svcStarten({ seed: k.seed, opts: k.opts, datum: null, endlos: false }); return; }
    modus = 'kampagne'; inStart = false;
    kreisAktiv = 'NK'; tool = 'verlegen'; werkzeugLeiste(); renderer.zurueckSetzen();
    const saved = laden(KAMP);
    spiel = G.spiel.erstelle(physik, saved && saved.kapitel === k.id && saved.phase === 'bau' ? saved : undefined);
    if (saved && saved.kapitel === k.id && saved.phase === 'bau') { schliesseOverlay(); hud(); toast('Dein Versuch geht weiter.'); return; }
    overlay('<div class="eyebrow">KAMPAGNE</div><h1>📐 Der Markt wird vorbereitet …</h1>', null, { blockiert: true });
    setTimeout(() => {
      const info = spiel.starteKampagne(k.id);
      spiel.state.wissen = profil.wissen.slice();
      speichern(); schliesseOverlay(); hud();
      toast(`Budget ${eur(info.budget)} · Planungsbüro ${eur(info.referenz)}. Verbinde alle Kühlstellen.`);
    }, 40);
  }
  /** Ergebnis eines Kapitels verbuchen; liefert HTML und einen Knopf zurück zur Kampagne */
  function kampagneVerbuchen(note) {
    const k = K().nachId[kampagneAktiv]; if (!k) return null;
    const pv = G.profil.verbucheKampagne(profil, { kapitel: k.id, note });
    profilSpeichern();
    const sz = K().sterne(note), i = K().KAPITEL.indexOf(k), naechstes = K().KAPITEL[i + 1];
    const offen = naechstes && K().frei(profil, i + 1);
    if (sz) feier();
    return { k, pv, sz, naechstes: offen ? naechstes : null,
      html: `<div class="meldung ${sz ? 'erfolg' : ''} kamp-ergebnis"><b>🎓 Kapitel ${k.nr} · ${k.titel}: ${sz ? `bestanden ${sternText(sz)}` : 'noch nicht bestanden'}</b><span>${sz ? (offen ? `Kapitel ${naechstes.nr} „${naechstes.titel}“ ist frei.` : 'Die Kampagne ist abgeschlossen – Glückwunsch zum Meisterbrief!') : 'Ab Note 3 ist das Kapitel bestanden. Versuch es gleich nochmal.'}${pv.punkte ? ` · +${pv.punkte} ⭐` : ''}</span></div>
        ${pv.neueErfolge.map(e => `<div class="meldung erfolg"><b>${e.icon} ${e.titel}</b><span>${e.text}</span></div>`).join('')}` };
  }
  const kampKnoepfe = r => r ? `${r.naechstes ? `<button class="primary" data-kampweiter>▶ Kapitel ${r.naechstes.nr}: ${r.naechstes.titel}</button>` : ''}<button class="${r.naechstes ? 'secondary' : 'primary'}" data-kampliste>🎓 Kapitelübersicht</button>${r.sz < 3 ? '<button class="secondary" data-kampnochmal>↺ Kapitel wiederholen</button>' : ''}` : '';
  function kampBinden(el, r) {
    if (!r) return;
    const w = el.querySelector('[data-kampweiter]'); if (w) w.onclick = () => { ibn = null; svc = null; kapitelBriefing(r.naechstes); };
    const l = el.querySelector('[data-kampliste]'); if (l) l.onclick = () => { ibn = null; svc = null; kampagneSeite(); };
    const n = el.querySelector('[data-kampnochmal]'); if (n) n.onclick = () => { ibn = null; svc = null; localStorage.removeItem(KAMP); kapitelStarten(r.k); };
  }
  function kampagneNetzAbschluss() {
    const b = spiel.tagesErgebnis(), s = spiel.state;
    localStorage.removeItem(KAMP);
    const r = kampagneVerbuchen(b.note.note);
    profil.wissen = Array.from(new Set([...profil.wissen, ...(s.wissen || [])])); profilSpeichern();
    const nk = b.note.note.replace('+', ''), anteil = b.materialwert > 0 ? Math.min(1, b.referenz / b.materialwert) : 0;
    const fehler = b.probleme.filter(p => p.art !== 'geraeusch');
    overlay(`<div class="eyebrow">KAMPAGNE · KAPITEL ${r.k.nr} · ABNAHME</div><h1>${b.stoerungsfrei ? '❄️ Läuft wie geschmiert' : 'Abgabe geprüft'}</h1>
      <div class="note"><div class="zahl n${nk}">${b.note.note}</div><div><b>${sternText(r.sz)}</b><p>${b.note.text}</p>
        <div style="font-size:12px;color:var(--muted)">Dein Netz ${eur(b.materialwert)} · Planungsbüro ${eur(b.referenz)}</div>
        <div class="balken"><i style="width:${(anteil * 100).toFixed(0)}%"></i></div></div></div>
      ${fehler.slice(0, 5).map(p => `<div class="meldung"><b>${p.art === 'oel' ? '🛢️ Öl' : p.art === 'offen' ? '🔌 Offen' : p.art === 'warm' ? '🌡️ Zu warm' : '⚠ Hinweis'}</b><span>${p.text}</span></div>`).join('')}
      ${r.html}
      ${r.pv.aufgestiegen ? `<div class="meldung erfolg"><b>🎉 Aufstieg: ${r.pv.rangNeu.icon} ${r.pv.rangNeu.name}</b><span>Glückwunsch!</span></div>` : ''}
      <div class="aktionen">${kampKnoepfe(r)}<button class="secondary" data-haupt>Hauptmenü</button></div>`, el => {
      kampBinden(el, r);
      el.querySelector('[data-haupt]').onclick = startbildschirm;
    }, { blockiert: true });
    hud();
  }

  // ---------- Tagesaufgabe ----------
  function dailyStarten(neu) {
    modus = 'daily'; inStart = false;
    const heute = G.profil.heute(), saved = !neu && laden(DAILY);
    kreisAktiv = 'NK'; tool = 'verlegen'; werkzeugLeiste(); renderer.zurueckSetzen();
    if (saved && saved.modus === 'daily' && saved.datum === heute && saved.phase === 'bau') {
      spiel = G.spiel.erstelle(physik, saved);
      schliesseOverlay(); hud(); toast('Dein Versuch von vorhin geht weiter.');
      return;
    }
    spiel = G.spiel.erstelle(physik);
    overlay('<div class="eyebrow">TAGESAUFGABE</div><h1>📐 Der Auftrag wird vorbereitet …</h1><p>Der Markt von heute und die Vergleichsplanung werden berechnet.</p>', null, { blockiert: true });
    setTimeout(() => {
      const info = spiel.starteDaily(heute);
      spiel.state.wissen = profil.wissen.slice();
      speichern();
      if (spiel.state.verbunde.TK) kreisAktiv = 'NK';
      const best = profil.daily.ergebnisse[heute];
      overlay(`<div class="eyebrow">TAGESAUFGABE · ${heute.split('-').reverse().join('.')}</div><h1>Heutiger Markt</h1>
        <div class="meldung"><b>${info.anzahl} Kühlstellen${info.co2 ? (info.tk ? ' · CO₂-Booster MT + LT' : ' · CO₂-Booster MT') : (info.tk ? ' · NK (R513A) und TK (R448A)' : ' · NK (R513A)')}</b><span>Für alle Spieler gleich. Verlege das ganze Netz und gib es ab.</span></div>
        ${info.co2 ? '<div class="meldung erfolg"><b>🫧 Heute ein CO₂-Markt</b><span>K65-Hochdruckkupfer in Zoll, sehr dichtes Sauggas: viel kleinere Rohre als gewohnt.</span></div>' : ''}
        <div class="meldung"><b>Budget ${eur(info.budget)}</b><span>Das Planungsbüro kommt mit ${eur(info.referenz)} aus. Die Note vergleicht deine Materialkosten mit diesem Wert.</span></div>
        ${best ? `<div class="meldung"><b>Bestes Ergebnis heute: Note ${best.note}</b><span>${Math.round(best.ratio * 100)} % der Planungsbüro-Kosten</span></div>` : ''}
        <p>Ziel: <b>Note 1+</b> ohne Störung. Unbegrenzte Versuche, das beste Ergebnis zählt.</p>
        <div class="aktionen"><button class="primary" data-los>Los geht's 🔧</button><button class="secondary" data-haupt>Zurück</button></div>`, el => {
        el.querySelector('[data-los]').onclick = () => { schliesseOverlay(); toast('Verbinde alle Kühlstellen mit dem Verbund.'); };
        el.querySelector('[data-haupt]').onclick = startbildschirm;
      }, { blockiert: true });
      hud();
    }, 40);
  }

  function tagesAbschluss() {
    const b = spiel.tagesErgebnis(), s = spiel.state;
    const vorher = profil.daily.ergebnisse[s.datum];
    const pv = G.profil.verbuche(profil, b, s, s.wissen);
    profilSpeichern();
    const sym = { ok: '❄️', warm: '🥵', offen: '🔌' };
    const zeilen = []; for (let i = 0; i < b.ks.length; i += 6) zeilen.push(b.ks.slice(i, i + 6).map(k => sym[k]).join(''));
    const text = `RohrRunner Tagesaufgabe ${s.datum.split('-').reverse().join('.')}\nNote ${b.note.note} · Netz ${Math.round(b.ratio * 100)} % vom Planungsbüro\n${zeilen.join('\n')}${b.oel ? '\n🛢️ Öl bleibt liegen' : ''}\n🔥 Serie: ${profil.daily.serie || 0}`;
    const nk = b.note.note.replace('+', ''), anteil = b.materialwert > 0 ? Math.min(1, b.referenz / b.materialwert) : 0;
    const fehler = b.probleme.filter(p => p.art !== 'geraeusch');
    overlay(`
      <div class="eyebrow">TAGESAUFGABE · ERGEBNIS</div><h1>${b.stoerungsfrei ? '❄️ Läuft wie geschmiert' : 'Abgabe geprüft'}</h1>
      <div class="note"><div class="zahl n${nk}">${b.note.note}</div><div><b>Planungsnote</b><p>${b.note.text}</p>
        <div style="font-size:12px;color:var(--muted)">Dein Netz ${eur(b.materialwert)} · Planungsbüro ${eur(b.referenz)}</div>
        <div class="balken"><i style="width:${(anteil * 100).toFixed(0)}%"></i></div></div></div>
      <div class="emoji-raster">${zeilen.join('<br>')}</div>
      ${fehler.length ? fehler.slice(0, 5).map(p => `<div class="meldung"><b>${p.art === 'oel' ? '🛢️ Öl' : p.art === 'offen' ? '🔌 Offen' : p.art === 'warm' ? '🌡️ Zu warm' : '⚠ Hinweis'}</b><span>${p.text}</span></div>`).join('') : ''}
      <div class="meldung"><b>${pv.punkte > 0 ? `+${pv.punkte} ⭐ Rangpunkte` : vorher ? 'Kein besseres Ergebnis als vorher' : 'Keine Rangpunkte'}</b><span>🔥 Tagesserie: ${profil.daily.serie || 0} · Bestes heute: Note ${profil.daily.ergebnisse[s.datum].note}</span></div>
      ${pv.aufgestiegen ? `<div class="meldung erfolg"><b>🎉 Aufstieg: ${pv.rangNeu.icon} ${pv.rangNeu.name}</b><span>Glückwunsch!</span></div>` : ''}
      ${pv.neueErfolge.map(e => `<div class="meldung erfolg"><b>🏅 ${e.titel}</b><span>${e.text}</span></div>`).join('')}
      <div class="aktionen"><button class="primary" data-teilen>📤 Ergebnis teilen</button><button class="secondary" data-nochmal>Nochmal versuchen</button><button class="secondary" data-haupt>Hauptmenü</button></div>`, el => {
      el.querySelector('[data-teilen]').onclick = () => teile(text);
      el.querySelector('[data-nochmal]').onclick = () => dailyStarten(true);
      el.querySelector('[data-haupt]').onclick = () => { localStorage.removeItem(DAILY); startbildschirm(); };
    }, { blockiert: true });
    localStorage.removeItem(DAILY);
    hud();
  }

  // ---------- Quartal ----------
  function quartalStarten() {
    if (sim || !spiel) return;
    const a = spiel.analyse();
    const harte = a.probleme.filter(p => ['warm', 'offen', 'oel'].includes(p.art));
    const los = () => { schliesseOverlay(); schliesseSheet(); sim = { start: performance.now(), dauer: 6500 }; klack(2); hud(); };
    if (harte.length) {
      overlay(`<div class="eyebrow">ACHTUNG</div><h1>${einzel() ? 'Wirklich abgeben?' : 'Wirklich in Betrieb nehmen?'}</h1>
        ${harte.slice(0, 6).map(p => `<div class="meldung"><b>${p.art === 'oel' ? '🛢️ Ölrückführung' : p.art === 'offen' ? '🔌 Nicht angeschlossen' : '🌡️ Zu warm'}</b><span>${p.text}</span></div>`).join('')}
        <p>${einzel() ? 'Das gibt die Note 6.' : 'Das gibt Reklamationen und Vertragsstrafen.'}</p>
        <div class="aktionen"><button class="primary" data-weiter>Weiter bauen</button><button class="secondary" data-trotzdem>Trotzdem starten</button></div>`, el => {
        el.querySelector('[data-weiter]').onclick = schliesseOverlay;
        el.querySelector('[data-trotzdem]').onclick = los;
      });
    } else los();
  }

  function simEnde() {
    sim = null;
    if (modus === 'daily') { tagesAbschluss(); return; }
    if (modus === 'kampagne') { kampagneNetzAbschluss(); return; }
    const b = spiel.quartal();
    const pv = G.profil.verbuche(profil, b, spiel.state, spiel.state.wissen);
    const platz = b.ende ? G.profil.spielEnde(profil, spiel.state) : 0;
    profilSpeichern();
    speichern();
    const neu = spiel.neueWissen();
    const nk = b.note.note.replace('+', '');
    const anteil = b.materialwert > 0 ? Math.min(1, b.referenz / b.materialwert) : 0;
    overlay(`
      <div class="eyebrow">QUARTALSBERICHT · BAUABSCHNITT ${spiel.state.welle}</div>
      <h1>${b.ende ? '💥 Aus!' : b.stoerungsfrei ? '❄️ Läuft wie geschmiert' : 'Quartal abgeschlossen'}</h1>
      <div class="note"><div class="zahl n${nk}">${b.note.note}</div><div><b>Planungsnote</b><p>${b.note.text}</p>
        <div style="font-size:12px;color:var(--muted)">Dein Netz ${eur(b.materialwert)} · Planungsbüro ${eur(b.referenz)}</div>
        <div class="balken"><i style="width:${(anteil * 100).toFixed(0)}%"></i></div></div></div>
      <table class="posten">${b.posten.map(p => `<tr><td>${p.text}</td><td class="${p.betrag >= 0 ? 'plus' : 'minus'}">${p.betrag >= 0 ? '+' : ''}${eur(p.betrag)}</td></tr>`).join('')}
        <tr class="summe"><td>Kontostand</td><td>${eur(spiel.state.geld)}</td></tr></table>
      <div class="meldung"><b>${pv.punkte > 0 ? `+${pv.punkte} ⭐ Rangpunkte` : 'Keine Rangpunkte'}</b><span>${pv.rangNeu.icon} ${pv.rangNeu.name} · ${profil.punkte} Punkte</span></div>
      ${pv.aufgestiegen ? `<div class="meldung erfolg"><b>🎉 Aufstieg: ${pv.rangNeu.icon} ${pv.rangNeu.name}</b><span>Glückwunsch zum neuen Rang!</span></div>` : ''}
      ${pv.neueErfolge.map(e => `<div class="meldung erfolg"><b>🏅 ${e.titel}</b><span>${e.text}</span></div>`).join('')}
      ${b.reklamationNeu > 0 ? `<div class="meldung"><b>⚠ Reklamation!</b><span>${spiel.state.reklamationen} von ${G.spiel.OEKONOMIE.maxReklamationen}. Ein störungsfreies Quartal baut eine ab.</span></div>` : b.reklamationNeu < 0 ? '<div class="meldung"><b>🤝 Vertrauen zurückgewonnen</b><span>Eine Reklamation ist gestrichen.</span></div>' : ''}
      ${neu.map(id => wissensKarte(id)).join('')}
      ${b.ende ? `<div class="meldung"><b>${b.ende}</b><span>Du hast ${spiel.state.welle} Bauabschnitte geschafft.${platz ? ` 🏆 Platz ${platz} in deiner Bestenliste.` : ''}</span></div>` : ''}
      <div class="aktionen">${b.ende ? '<button class="primary" data-neu>Neues Spiel</button><button class="secondary" data-haupt>Hauptmenü</button>' : '<button class="primary" data-weiter>Nächster Bauabschnitt ▶</button>'}</div>`, el => {
      const w = el.querySelector('[data-weiter]'); if (w) w.onclick = naechsterAbschnitt;
      const n = el.querySelector('[data-neu]'); if (n) n.onclick = neuesEndlos;
      const h = el.querySelector('[data-haupt]'); if (h) h.onclick = startbildschirm;
    }, { blockiert: true });
    if (b.ende) localStorage.removeItem(SPEICHER);
    syncWissen();
    hud();
  }

  // ---------- Messen ----------
  const klasse = (wert, grenze, umgekehrt) => umgekehrt ? (wert < grenze ? 'schlecht' : wert < grenze * 1.15 ? 'knapp' : 'gut') : (wert > grenze ? 'schlecht' : wert > grenze * 0.75 ? 'knapp' : 'gut');
  const zahl = (v, n = 1) => v.toLocaleString('de-DE', { minimumFractionDigits: n, maximumFractionDigits: n });

  function messeKuehlstelle(ks) {
    const r = spiel.analyse().kreise[ks.kreis]?.kuehlstellen[ks.id], typ = G.welt.TYPEN[ks.typ], GR = G.GRENZEN;
    const st = spiel.analyse().kreise[ks.kreis]?.steig.find(s => s.ref === ks);
    const tk = tkVon(ks.kreis), info = physik.kreisInfo(tk), soll = info.evaporationC + GR.saugVerlustK;
    sheet(`<div class="sheet-kopf"><h3>${ks.icon} ${ks.name}</h3><button class="icon-btn" data-zu>✕</button></div>
      <dl class="werte">
        <dt>Kältekreis</dt><dd>${kreisName(ks.kreis)} · ${mediumName(ks.kreis)} · ${info.evaporationC} °C</dd>
        <dt>Kälteleistung Tag / Nacht</dt><dd>${zahl(ks.kW * (spiel.state.lastFaktor || 1))} / ${zahl(ks.kW * ks.nachtFaktor * (spiel.state.lastFaktor || 1))} kW</dd>
        ${r && r.verbunden ? `
        <dt>Saugverlust bis Verbund</dt><dd class="${klasse(r.dK, GR.saugVerlustK)}">${fmtK(r.dK)}</dd>
        <dt>Verdampfung an der Kühlstelle</dt><dd class="${klasse(r.dK, GR.saugVerlustK)}">${zahl(r.verdampfungC)} °C (max. ${zahl(soll)} °C)</dd>
        <dt>Leitungsweg</dt><dd>${zahl(r.pfadM, 0)} m</dd>
        <dt>Höchste Gasgeschwindigkeit</dt><dd class="${klasse(r.vMax, GR.vMaxMS)}">${zahl(r.vMax)} m/s</dd>` : '<dt>Status</dt><dd class="schlecht">nicht angeschlossen</dd>'}
        ${st ? `<dt>Steigleitung ${GR.steigKellerM} m</dt><dd>${N.steigLabel(physik, tk, st.gi, st.gi2)}</dd><dt>… Gas nachts</dt><dd class="${klasse(st.vNacht, st.vMin, true)}">${zahl(st.vNacht)} m/s (min. ${zahl(st.vMin)})</dd>` : ''}
      </dl>${ks.ug ? '<button class="secondary breit" data-steig>⬆ Steigleitung bearbeiten</button>' : ''}<p style="font-size:13px;color:var(--muted)">${typ.info}</p>`);
    const b = $('sheetInhalt').querySelector('[data-steig]'); if (b) b.onclick = () => steigFenster(ks);
  }

  function messeVerbund(kreis) {
    const st0 = spiel.state, e = spiel.analyse().kreise[kreis], GR = G.GRENZEN, O = G.spiel.OEKONOMIE;
    const v = st0.verbunde[kreis], tk = tkVon(kreis), info = physik.kreisInfo(tk);
    const st = e.steig.find(x => x.ref === v);
    const f = N.fuellmenge(st0, kreis, physik), kw = N.verbundLeistung(st0, kreis), kal = spiel.kalender();
    const pj = G.spiel.pruefungenProJahr(f.tCO2e, f.medium.fgas), preisKg = G.spiel.kaeltemittelPreis(N.medium(st0, kreis), kal.jahr);
    const co2 = !f.medium.fgas;
    const titel = co2 ? `⚙ CO₂-Booster · ${kreisName(kreis)}-Stufe (${info.name})` : `⚙ ${kreis}-Verbund ${f.medium.name} (${info.name})`;
    const endlos = !einzel();
    sheet(`<div class="sheet-kopf"><h3>${titel}</h3><button class="icon-btn" data-zu>✕</button></div>
      <dl class="werte">
        <dt>Angeschlossen / gesamt</dt><dd>${zahl(e.verbundenKW)} / ${zahl(e.lastKW)} kW</dd>
        <dt>Verdampfung am ${co2 ? 'Booster' : 'Verbund'}</dt><dd>${info.evaporationC} °C (${zahl(info.saugdruckBar)} bar)</dd>
        <dt>Ungünstigster Saugverlust</dt><dd class="${klasse(e.schlechtesterK, GR.saugVerlustK)}">${fmtK(e.schlechtesterK)}</dd>
        ${st ? `<dt>Steigleitung ${GR.steigVerbundM} m</dt><dd>${N.steigLabel(physik, tk, st.gi, st.gi2)}</dd>
        <dt>… Gas tags / nachts</dt><dd class="${klasse(st.vNacht, st.vMin, true)}">${zahl(st.v)} / ${zahl(st.vNacht)} m/s (min. ${zahl(st.vMin)})</dd>` : ''}
      </dl>
      <h4>🖥️ Anlage live</h4><div data-fbsheet></div>
      <h4>📈 Kreisprozess im log p,h-Diagramm</h4>
      <div class="saison-wahl">${[...G.kreisprozess.JAHRESZEITEN, { ...G.kreisprozess.HITZE, name: 'Hitzetag' }].map((x, i) => `<button class="saison" data-i="${i}">${x.icon} ${x.name}<small>${x.tAussen} °C</small></button>`).join('')}</div>
      <canvas class="logph"></canvas>
      <dl class="werte" data-kp></dl>
      <p class="legende" data-legende></p>
      <h4>${co2 ? '🫧 Kältemittel CO₂ (R744)' : '⚖️ F-Gase-Verordnung'}</h4>
      <dl class="werte">
        <dt>Kältemittel / GWP</dt><dd>${f.medium.name} / ${f.medium.gwp}</dd>
        <dt>Füllmenge (geschätzt)</dt><dd>${zahl(f.kg, 0)} kg = ${zahl(f.tCO2e)} t CO₂e</dd>
        ${co2 ? '' : `<dt>Verbundleistung</dt><dd class="${kw >= GR.fgasGrenzeKW * 0.8 ? 'knapp' : 'gut'}">${zahl(kw)} von ${GR.fgasGrenzeKW} kW</dd>
        <dt>Dichtheitskontrolle</dt><dd>${pj ? `${pj}× im Jahr` : 'keine Pflicht (< 5 t CO₂e)'}</dd>`}
        <dt>Kältemittelpreis ${kal.jahr}</dt><dd>${eur(preisKg)}/kg</dd>
      </dl>
      ${co2 ? `<p class="hinweis-klein">Ein Booster versorgt Plus- (MT) und Tiefkühlung (LT) mit einer Anlage. Im Sommer läuft er transkritisch über 31 °C. Saugseite MT rund ${zahl(physik.kreisInfo('R744-NK').saugdruckBar, 0)} bar, deshalb K65-Hochdruckkupfer.</p>`
        : `<p class="hinweis-klein">Ab ${GR.fgasGrenzeKW} kW je Verbund sind nur Kältemittel mit GWP &lt; 150 erlaubt. Dann ist der Umstieg auf CO₂ Pflicht.${N.medium(st0, kreis) === 'R448A' ? ' Ab 2032 darf frisches R448A (GWP ≥ 750) nicht mehr zur Wartung verwendet werden.' : ''}</p>`}
      ${endlos && !co2 ? `<button class="secondary breit" data-umstieg>${st0.umstiegGeplant ? '↩ CO₂-Umstieg zurücknehmen' : '♻️ Freiwillig auf CO₂ umsteigen (im nächsten Bauabschnitt)'}</button>` : ''}
      ${st0.altTrasse ? '<button class="secondary breit" data-trasse>📐 Alte Trasse übernehmen (kleinste K65-Größe)</button>' : ''}
      ${!co2 && endlos ? (spiel.mrFrei() ? `<button class="primary breit" data-mr>⚙️ Maschinenraum: Verbund auslegen${spiel.maschine(kreis).eigen ? ' (eigene Auslegung)' : ''}</button>` : '<p class="hinweis-klein">⚙️ Der Maschinenraum öffnet ab Bauabschnitt 3.</p>') : ''}
      ${co2 && endlos ? (spiel.mrFrei() ? `<button class="primary breit" data-booster>🫧 Maschinenraum: CO₂-Booster auslegen${spiel.maschine('BOOSTER').eigen ? ' (eigene Auslegung)' : ''}</button>` : '<p class="hinweis-klein">⚙️ Der Maschinenraum öffnet ab Bauabschnitt 3.</p>') : ''}
      ${endlos && spiel.stoerungEinsatz() ? '<button class="primary breit warnknopf" data-svc>🛠️ Störung beheben (Prämie bis 840 €)</button>' : ''}
      ${endlos && spiel.ibnOffen(co2 ? 'BOOSTER' : kreis) ? '<button class="primary breit" data-ibn>🔑 Inbetriebnahme machen (Prämie bis 1.200 €)</button>' : ''}
      <button class="secondary breit" data-steig>⬆ Steigleitung bearbeiten</button>`);
    const el = $('sheetInhalt');
    const mrKnopf = el.querySelector('[data-mr]');
    if (mrKnopf) mrKnopf.onclick = () => { klack(); maschinenraumFenster({ art: 'endlos', kreis }); };
    const boKnopf = el.querySelector('[data-booster]');
    if (boKnopf) boKnopf.onclick = () => { klack(); overlay('<div class="eyebrow">MASCHINENRAUM</div><h1>📐 Planungsbüro rechnet …</h1>', null, { blockiert: true }); setTimeout(() => boosterFenster({ art: 'endlos' }), 30); };
    const ibKnopf = el.querySelector('[data-ibn]');
    if (ibKnopf) ibKnopf.onclick = () => { klack(); schliesseSheet(); overlay('<div class="eyebrow">INBETRIEBNAHME</div><h1>🔑 Einsatz wird vorbereitet …</h1>', null, { blockiert: true }); setTimeout(() => { const sl = co2 ? 'BOOSTER' : kreis, x = spiel.eingebaut(sl); ibnStarten({ ...x, seed: (spiel.state.welle * 7919 + (sl === 'TK' ? 3 : sl === 'BOOSTER' ? 5 : 1)) >>> 0, endlos: sl }); }, 30); };
    const svKnopf = el.querySelector('[data-svc]');
    if (svKnopf) svKnopf.onclick = () => { klack(); svcEndlos(); };
    el.querySelector('[data-steig]').onclick = () => steigFenster(v);
    // Animiertes Fließbild der eigenen Anlage (Betriebspunkt der gewählten Jahreszeit)
    let fbSheet = null;
    const anlageLive = (x, saison) => {
      const box = el.querySelector('[data-fbsheet]'); if (!box) return;
      const sl = co2 ? 'BOOSTER' : kreis, m = spiel.mrFrei() ? spiel.maschine(sl) : null, K = G.maschinenraum;
      let verd = null;
      if (m && m.eigen && m.design) verd = co2 ? m.design.mt.map(v => ({ name: K.BOOSTER.mt[v.k].id, fu: !!v.fu })) : m.design.verdichter.map(v => ({ name: K.KATALOG.verdichter[v.k].id, fu: !!v.fu }));
      if (!verd) { const n = Math.max(2, Math.min(5, Math.ceil(e.lastKW / 12))); verd = Array.from({ length: n }, (_, i) => ({ name: `V${i + 1}${i ? '' : '·FU'}`, fu: i === 0 })); }
      verd.sort((a, b) => b.fu - a.fu);
      const ksL = st0.kuehlstellen.filter(k => k.kreis === kreis && e.kuehlstellen[k.id] && e.kuehlstellen[k.id].verbunden).slice(0, 4);
      if (!fbSheet || !fbSheet.el.isConnected) { box.innerHTML = ''; fbSheet = G.fliessbild.erstelle(box, { art: co2 ? 'booster' : 'verbund', medium: x.prozess.medium, verdichter: verd, kuehlstellen: ksL.map(k => k.name) }); vollbildKnopf(fbSheet.el, '🖥️ Anlage live', b => { const f2 = G.fliessbild.erstelle(b, { art: co2 ? 'booster' : 'verbund', medium: x.prozess.medium, verdichter: verd, kuehlstellen: ksL.map(k => k.name) }); f2.setze(fbSheet.__w); }); }
      const pr = x.prozess, last = Math.min(1, e.verbundenKW / Math.max(1, e.lastKW)) * (saison.tAussen > 25 ? 0.95 : saison.tAussen > 15 ? 0.8 : 0.6);
      const nAn = Math.max(1, Math.round(last * verd.length + 0.3));
      const tSet = kreis === 'TK' ? -22 : 2, warm = new Set(e.probleme.filter(p => p.art === 'warm').map(p => p.ks && p.ks.id));
      const qkW = e.verbundenKW, mKgS = pr.art === 'booster' ? pr.betrieb.mMT : qkW / pr.q0;
      const w = { verdichter: verd.map((v, i) => ({ an: i < nAn, hz: v.fu ? 30 + 40 * Math.min(1, last * 1.2) : 50 })),
        p0: pr.pSaug != null ? pr.pSaug - 1.013 : (pr.betrieb ? pr.betrieb.pMT - 1.013 : null), t0: info.evaporationC, pc: pr.pHD - 1.013, tc: pr.art === 'booster' ? (pr.transkritisch ? null : pr.tKond) : pr.tc, pm: 34,
        hpv: 50, fgbv: Math.round(pr.flash ? pr.flash * 100 : 30), q0: qkW, pel: qkW / pr.cop, mKgS, mRel: 0.3 + last, luefter: Math.min(1, 0.3 + saison.tAussen / 35), sammler: 40,
        kuehlstellen: ksL.map(k => ({ T: tSet + (warm.has(k.id) ? 5 : 0), soll: tSet, offen: true })), uhr: `${saison.icon} ${saison.name} ${saison.tAussen} °C · COP ${zahl(pr.cop, 2)}` };
      fbSheet.__w = w; fbSheet.setze(w);
    };
    const saisons = [...G.kreisprozess.JAHRESZEITEN, { ...G.kreisprozess.HITZE, name: 'Hitzetag' }];
    const aktuell = G.kreisprozess.aussentemperatur(st0);
    let wahl = Math.max(0, saisons.findIndex(x => x.tAussen === aktuell.tAussen));
    const zeigeKP = () => {
      el.querySelectorAll('.saison').forEach((b, i) => b.classList.toggle('aktiv', i === wahl));
      const x = spiel.energie(saisons[wahl]).find(z => z.kreise.includes(kreis));
      if (!x) { el.querySelector('[data-kp]').innerHTML = '<dt>Noch keine Kühlstelle angeschlossen</dt><dd></dd>'; return; }
      const pr = x.prozess, KP = spiel.kreisprozess(), med = pr.medium;
      anlageLive(x, saisons[wahl]);
      G.diagramm.zeichne(el.querySelector('canvas.logph'), { glocke: KP.glocke(med), kritisch: KP.kritisch(med), prozess: pr });
      const dT = e.schlechtesterK, booster = pr.art === 'booster';
      el.querySelector('[data-kp]').innerHTML = `
        <dt>Leistungszahl (COP)${booster ? ' MT + LT' : ''}</dt><dd class="${pr.cop >= 3 ? 'gut' : pr.cop >= 2 ? 'knapp' : 'schlecht'}">${zahl(pr.cop, 2)}</dd>
        <dt>${booster ? (pr.transkritisch ? 'Gaskühleraustritt / Hochdruck' : 'Verflüssigung / Hochdruck') : 'Verflüssigung / Hochdruck'}</dt><dd>${booster ? `${zahl(pr.transkritisch ? pr.tGK : pr.tKond, 0)} °C` : `${zahl(pr.tc, 0)} °C`} / ${zahl(pr.pHD, 1)} bar${pr.pOpt ? ' (Optimum)' : ''}</dd>
        <dt>Druckgastemperatur</dt><dd class="${pr.t2 > 130 ? 'schlecht' : pr.t2 > 110 ? 'knapp' : ''}">${zahl(pr.t2, 0)} °C${booster && pr.t2LT ? ` (LT ${zahl(pr.t2LT, 0)} °C)` : ''}</dd>
        ${booster ? `<dt>Betrieb</dt><dd class="${pr.transkritisch ? 'knapp' : 'gut'}">${pr.transkritisch ? 'transkritisch' : 'unterkritisch'} · Flashgas ${zahl(pr.flash * 100, 0)} %</dd>` : ''}
        <dt>Saugleitung (gelb im Diagramm)</dt><dd>${fmtK(dT)} Verlust</dd>
        <dt>Stromkosten je Quartal</dt><dd>${eur(x.E)}</dd>
        <dt>… mit Saugdruckanhebung</dt><dd class="gut">${eur(x.Eopt)} (Prämie ${eur(Math.max(0, x.E - x.Eopt))})</dd>`;
      el.querySelector('[data-legende]').textContent = pr.punkte.map(pt => `${pt.nr} ${pt.name}`).join(' · ');
      spiel.lerne('logph'); spiel.lerne('druckgas');
      if (booster) spiel.lerne('flashgas');
      if (pr.transkritisch) spiel.lerne('kritischer_punkt');
      neueWissenMelden();
    };
    el.querySelectorAll('.saison').forEach((b, i) => b.onclick = () => { wahl = i; zeigeKP(); klack(); });
    requestAnimationFrame(zeigeKP);
    const u = el.querySelector('[data-umstieg]');
    if (u) u.onclick = () => {
      if (st0.umstiegGeplant) { spiel.planeUmstieg(false); toast('CO₂-Umstieg zurückgenommen.'); messeVerbund(kreis); hud(); speichern(); return; }
      bestaetige('Auf CO₂ umsteigen?', 'Im nächsten Bauabschnitt ersetzt ein CO₂-Booster deine F-Gas-Verbunde. Das ganze Rohrnetz wird in K65-Hochdruckkupfer neu verlegt, Altkupfer gibt es zum Schrottwert, der Bauherr zahlt die Neuanlage. Danach fallen F-Gas-Kosten und Dichtheitskontrollen weg. Erfolg: „Zukunftssicher“.', () => {
        spiel.planeUmstieg(true); schliesseOverlay(); toast('♻️ CO₂-Umstieg für den nächsten Bauabschnitt beantragt.'); speichern(); hud();
      }, () => { schliesseOverlay(); });
    };
    const t = el.querySelector('[data-trasse]');
    if (t) t.onclick = () => { const r = spiel.trasseUebernehmen(); if (r.ok) { klack(2); toast(`Alte Trasse übernommen · ${kostenText(r.kosten)}. Jetzt dimensionieren!`); } else if (r.grund) toast(r.grund, 'warn'); nachAktion(); messeVerbund(kreis); };
  }

  function messeStrecke(kreis, kanteKey) {
    const s = spiel.streckeVon(kreis, kanteKey), e = spiel.analyse().kreise[kreis], GR = G.GRENZEN;
    if (!s) return;
    hervorheben = new Set(s.kanten);
    const infos = s.kanten.map(k => e.kanten[k]).filter(Boolean);
    const g = groessenVon(kreis)[spiel.state.rohre[kreis][kanteKey]];
    const laenge = s.kanten.length * GR.zellenM;
    if (!infos.length) { sheet(`<div class="sheet-kopf"><h3>Rohrstrecke ${g.label}</h3><button class="icon-btn" data-zu>✕</button></div><p>Diese Strecke ist nicht mit dem Verbund verbunden: kein Durchfluss.</p>`); return; }
    const kw = Math.max(...infos.map(i => i.kW)), kwn = Math.max(...infos.map(i => i.kWNacht));
    const v = Math.max(...infos.map(i => i.v)), vn = Math.max(...infos.map(i => i.vNacht));
    const dk = infos.reduce((a, i) => a + i.dK, 0);
    const kosten = N.preise(spiel.state, kreis, physik).proM[spiel.state.rohre[kreis][kanteKey]] * laenge;
    sheet(`<div class="sheet-kopf"><h3>Rohrstrecke ${g.label} × ${g.wand} mm (${physik.serie(tkVon(kreis)).name})</h3><button class="icon-btn" data-zu>✕</button></div>
      <dl class="werte">
        <dt>Kreis · Länge</dt><dd>${kreis} · ${laenge} m</dd>
        <dt>Innendurchmesser</dt><dd>${zahl(g.di)} mm</dd>
        <dt>Last Tag / Nacht</dt><dd>${zahl(kw)} / ${zahl(kwn)} kW</dd>
        <dt>Gasgeschwindigkeit Tag</dt><dd class="${klasse(v, GR.vMaxMS)}">${zahl(v)} m/s</dd>
        <dt>Gasgeschwindigkeit Nacht</dt><dd>${zahl(vn)} m/s</dd>
        <dt>Saugverlust dieser Strecke</dt><dd>${fmtK(dk)}</dd>
        <dt>Materialwert</dt><dd>${eur(kosten)}</dd>
      </dl><p style="font-size:13px;color:var(--muted)">Mit dem Werkzeug 📏 und einer anderen Größe änderst du die ganze Strecke zwischen zwei Knoten.</p>`);
  }

  /** Steigleitungs-Fenster: alle Größen mit Nacht-/Taggeschwindigkeit, Druckverlust und Preis. */
  function steigFenster(obj) {
    const kreis = obj.kreis, GR = G.GRENZEN, tk = tkVon(kreis), gr = physik.groessen(tk), vMin = physik.vMinSteig(tk), pr = N.preise(spiel.state, kreis, physik);
    const st = spiel.analyse().kreise[kreis]?.steig.find(x => x.ref === obj);
    const istVerbund = spiel.state.verbunde[kreis] === obj;
    const titel = istVerbund ? `am ${kreis}-Verbund` : `zu ${obj.name}`;
    const beschreibung = istVerbund
      ? `Der Verbund steht in der Technikzentrale im Obergeschoss. Direkt am Verbund steigt die Saugleitung ${GR.steigVerbundM} m senkrecht hoch.`
      : `Die Kühlzelle steht im Keller. Direkt an der Kühlzelle steigt die Saugleitung ${GR.steigKellerM} m senkrecht ins Erdgeschoss.`;
    if (!st) {
      sheet(`<div class="sheet-kopf"><h3>⬆ Steigleitung ${titel}</h3><button class="icon-btn" data-zu>✕</button></div>
        <p>${beschreibung}</p><p class="hinweis-klein">Sie entsteht, sobald hier eine Leitung angeschlossen ist.</p>`);
      return;
    }
    const edgeGi = spiel.state.rohre[kreis][st.kante], L = st.laengeM;
    const werte = (g, g2) => N.steigWerte(physik, tk, st.kW, st.kWNacht, L, g, g2);
    const preis = (g, g2) => N.steigKosten(g, g2, edgeGi, L, pr);
    const jetzt = preis(st.gi, st.gi2);
    const diff = d => Math.abs(d) < 0.5 ? '±0 €' : `${d > 0 ? '+' : '−'}${eur(Math.abs(d))}`;
    const maxDt = (g, g2) => {
      const alt = [obj.steigGi, obj.steigGi2];
      obj.steigGi = g; obj.steigGi2 = g2;
      const k = N.analysiereKreis(spiel.state, kreis, physik).schlechtesterK;
      [obj.steigGi, obj.steigGi2] = alt;
      return k;
    };
    const zeile = (g, g2) => {
      const w = werte(g, g2), aktiv = st.gi === g && (st.gi2 ?? null) === g2, gesamt = maxDt(g, g2);
      const nacht = `<td class="${w.vNacht >= vMin ? 'gut' : 'schlecht'}">${zahl(w.vNacht)}</td>`;
      const tag = g2 == null ? `<td class="${w.v > GR.vMaxMS * 1.25 ? 'knapp' : ''}">${zahl(w.v)}</td>` : `<td class="${Math.min(w.v, w.vGross) >= vMin ? 'gut' : 'schlecht'}">${zahl(w.v)} / ${zahl(w.vGross)}</td>`;
      return `<tr class="${aktiv ? 'aktiv' : ''} ${w.oelOk ? '' : 'oelfehler'}" data-g="${g}" data-g2="${g2 ?? ''}">
        <td><b>${g2 == null ? G.kurzMass(gr[g]) : `${G.kurzMass(gr[g])} + ${G.kurzMass(gr[g2])}`}</b>${gr[g].zoll ? '' : ' mm'}</td>${nacht}${tag}<td>${zahl(w.dK, 2)}</td><td class="${gesamt > GR.saugVerlustK ? 'schlecht' : 'gut'}">${zahl(gesamt, 2)}</td><td>${aktiv ? 'aktuell' : diff(preis(g, g2) - jetzt)}</td></tr>`;
    };
    const einfach = []; for (let g = 0; g <= edgeGi; g++) einfach.push(zeile(g, null));
    const doppelt = [];
    for (let g = 0; g < edgeGi; g++) for (let g2 = g + 1; g2 <= edgeGi; g2++) if (werte(g, g2).oelOk) doppelt.push([g, g2]);
    doppelt.sort((a, b) => werte(...a).dK - werte(...b).dK);
    const kopf = '<tr><th>Größe</th><th>Nacht<br>m/s</th><th>Tag<br>m/s</th><th>Δt Steigl.<br>K</th><th>Δt max<br>K</th><th>Kosten</th></tr>';
    const lastWechsel = st.kWNacht / Math.max(0.01, st.kW);
    sheet(`<div class="sheet-kopf"><h3>⬆ Steigleitung ${titel}</h3><button class="icon-btn" data-zu>✕</button></div>
      <p>${beschreibung} Nur dieses senkrechte Stück muss das Öl nach oben reißen. Die waagerechte Strecke (${gr[edgeGi].label}) darf dicker bleiben.</p>
      <dl class="werte">
        <dt>Gas durch die Steigleitung Tag / Nacht</dt><dd>${zahl(st.kW)} / ${zahl(st.kWNacht)} kW (nachts ${Math.round(lastWechsel * 100)} %)</dd>
        <dt>Jetzt: ${N.steigLabel(physik, tk, st.gi, st.gi2)}</dt><dd class="${st.oelOk ? 'gut' : 'schlecht'}">${st.oelOk ? 'Ölrückführung OK' : 'Öl bleibt liegen'}</dd>
      </dl>
      <p class="hinweis-klein">Regel: nachts mindestens <b>${zahl(vMin)} m/s</b>, damit das Öl mitkommt${vMin < GR.vMinSteigMS ? ' (CO₂-Sauggas ist sehr dicht und reißt Öl schon langsamer mit)' : ''}. Kleiner heißt schneller, kostet aber Druckverlust. „Δt max“ ist der schlechteste Saugverlust aller Kühlstellen mit dieser Wahl (höchstens ${fmtK(GR.saugVerlustK)}). Zeile antippen zum Ändern.</p>
      <h4>Einfache Steigleitung</h4>
      <table class="steigtab">${kopf}${einfach.join('')}</table>
      <h4>Doppelsteigleitung</h4>
      <p class="hinweis-klein">Zwei Rohre parallel. Nachts sperrt Öl im Ölsack das große Rohr, und das Gas strömt schnell durch das kleine. Tagsüber arbeiten beide (Tag-Spalte: klein / groß, beide mind. ${zahl(vMin)} m/s).</p>
      ${doppelt.length ? `<table class="steigtab">${kopf}${doppelt.slice(0, 6).map(p => zeile(...p)).join('')}</table>` : '<p class="hinweis-klein">Bei dieser Last gibt es keine funktionierende Doppelsteigleitung. Die einfache reicht.</p>'}`);
    $('sheetInhalt').querySelectorAll('tr[data-g]').forEach(tr => tr.onclick = () => {
      if (sim || spiel.state.phase !== 'bau') return;
      const g = Number(tr.dataset.g), g2 = tr.dataset.g2 === '' ? null : Number(tr.dataset.g2);
      const r = spiel.setzeSteig(obj, g, g2);
      if (r.ok) { klack(2); toast(`Steigleitung ${N.steigLabel(physik, tk, g, g2)} · ${kostenText(r.kosten)}`); }
      else if (r.grund) toast(r.grund, 'warn');
      nachAktion();
      steigFenster(obj);
    });
  }

  // ---------- Maschinenraum ----------
  const mrModell = () => G.mrModell || (G.mrModell = G.maschinenraum.erstelle(G.kpModell || (G.kpModell = G.kreisprozess.erstelle(root.RohrKreisprozessDaten))));
  const verdichterText = (v, kat) => `${kat.verdichter[v.k].id}${v.fu ? ' + FU' : ''}`;

  /**
   * kontext: { art: 'endlos', kreis } oder { art: 'auftrag', seed }
   */
  function maschinenraumFenster(kontext, vorgabe) {
    schliesseSheet();
    const K = G.maschinenraum.KATALOG, A = G.maschinenraum.ANNAHMEN, M = mrModell();
    const endlos = kontext.art === 'endlos';
    const auftrag = endlos ? spiel.mrAuftrag(kontext.kreis) : G.maschinenraum.auftrag(kontext.seed);
    const cache = M.vorberechnen(auftrag), ref = M.referenz(auftrag);
    const m = endlos ? spiel.maschine(kontext.kreis) : null;
    let design = JSON.parse(JSON.stringify(vorgabe || (endlos ? (m.eigen && m.design ? m.design : ref.design) : kollegenVorschlag(ref.design))));
    const eingebaut = endlos ? JSON.stringify(design) : null;
    const sommer = auftrag.zustaende.findIndex(z => z.q_ === 3 && z.tag && !z.hitze);
    const kreisName = auftrag.kreis === 'TK' ? 'TK' : 'NK';
    const zeichnen = () => {
      const b = M.bewerte(auftrag, design, cache), bp = cache[design.verfluessiger][sommer];
      const kw = v => K.verdichter[v.k].v * bp.kwJeM3h;
      const slots = design.verdichter.map((v, i) => `<div class="slot${v.fu ? ' mit-fu' : ''}">
          <div class="slot-kopf"><b>${verdichterText(v, K)}</b><small>${K.verdichter[v.k].v} m³/h · ${v.fu ? `${zahl(kw(v) * K.fu.fMin / 50)}–${zahl(kw(v) * K.fu.fMax / 50)}` : zahl(kw(v))} kW · ${eur(K.verdichter[v.k].preis + (v.fu ? K.fu.preis : 0))}</small></div>
          <div class="slot-knopf"><button data-minus="${i}" ${v.k === 0 ? 'disabled' : ''}>−</button><button data-plus="${i}" ${v.k === K.verdichter.length - 1 ? 'disabled' : ''}>+</button><button data-fu="${i}" class="${v.fu ? 'aktiv' : ''}">FU</button><button data-weg="${i}" ${design.verdichter.length <= K.minVerdichter ? 'disabled' : ''}>✕</button></div>
        </div>`).join('');
      const vfl = K.verfluessiger.map((v, i) => `<button class="groesse${i === design.verfluessiger ? ' aktiv' : ''}" data-vf="${i}">${v.id.replace('LV ', '')} kW<small>${eur(v.preis)}</small></button>`).join('');
      const gleich = endlos && JSON.stringify(design) === eingebaut;
      const kosten = endlos ? (b.invest - M.bewerte(auftrag, JSON.parse(eingebaut), cache).invest) : 0;
      overlay(`
        <div class="eyebrow">MASCHINENRAUM · ${kreisName}-VERBUND ${auftrag.medium}</div>
        <h1>⚙️ Verbund auslegen</h1>
        <div class="meldung"><b>${auftrag.markt} · ${auftrag.ort.name}</b><span>Sommer-Tageslast ${zahl(auftrag.qTag)} kW · Nachtlast ${zahl(auftrag.qNacht)} kW · Verdampfung ${auftrag.teV} °C · Saugverlust Netz ${fmtK(auftrag.dT)}${auftrag.nPlus1 ? ' · <b>N+1 gefordert</b>' : ''}</span></div>
        ${endlos ? '' : '<p class="hinweis-klein">📝 Startvorschlag eines Kollegen – er plant gern etwas knapp. Prüfe ihn kritisch.</p>'}
        <canvas class="dauerlinie"></canvas>
        <p class="hinweis-klein">Jahresdauerlinie: Balken = Kältebedarf, grüne Linie = was dein Verbund in diesem Zustand schafft. Rot = zu wenig Leistung, orange = Verdichter takten zu oft.</p>
        <h2>Verdichter (${design.verdichter.length} von ${K.maxVerdichter})</h2>
        <div class="rack">${slots}</div>
        ${design.verdichter.length < K.maxVerdichter ? '<button class="secondary breit" data-neu>+ Verdichter hinzufügen</button>' : ''}
        <p class="hinweis-klein">Leistung bei Sommer-Tagbetrieb (Verflüssigung ${zahl(bp.tc, 0)} °C, Liefergrad ${zahl(bp.lambda, 2)}). FU = Frequenzumrichter ${K.fu.fMin}–${K.fu.fMax} Hz (+${eur(K.fu.preis)}), höchstens einer.</p>
        <h2>Verflüssiger (Nennwärme bei 10 K)</h2>
        <div class="groessen">${vfl}</div>
        <dl class="werte" style="margin-top:10px">
          <dt>Investition</dt><dd>${eur(b.invest)}</dd>
          <dt>Stromkosten je Jahr</dt><dd>${eur(b.energieJahr)}</dd>
          <dt>Jahresleistungszahl (SCOP)</dt><dd>${zahl(b.scop, 2)}</dd>
          <dt>Schaltspiele (max. je Verdichter)</dt><dd class="${b.startsMax > A.startsMax ? 'schlecht' : b.startsMax > A.startsMax * 0.75 ? 'knapp' : 'gut'}">${zahl(b.startsMax)} /h (Grenze ${A.startsMax})</dd>
          <dt>Leistungsmangel</dt><dd class="${b.mangelH > 0 ? 'schlecht' : 'gut'}">${b.mangelH > 0 ? `${zahl(b.mangelH, 0)} h/Jahr` : 'keiner'}</dd>
          <dt>N+1 (ohne größten Verdichter ≥ ${Math.round(A.nPlus1Anteil * 100)} %)</dt><dd class="${b.nPlus1 ? 'gut' : auftrag.nPlus1 ? 'schlecht' : ''}">${b.nPlus1 ? 'erfüllt' : 'nicht erfüllt'}${auftrag.nPlus1 ? '' : ' (nicht gefordert)'}</dd>
          <dt>Lebenszykluskosten ${A.jahre} Jahre</dt><dd><b>${eur(b.lcc)}</b></dd>
          <dt>Ziel (Planungsbüro)</dt><dd>${endlos ? eur(ref.bewertung.lcc) : '≈ ' + eur(Math.round(ref.bewertung.lcc / 1000) * 1000)}</dd>
        </dl>
        <div class="aktionen">
          ${endlos ? `<button class="primary" data-uebernehmen ${gleich ? 'disabled' : ''}>✔ Übernehmen${gleich ? '' : ` · ${kosten > 0 ? '−' : '+'}${eur(Math.abs(kosten))}`}</button>
            ${m.eigen ? '<button class="secondary" data-reset>📐 Zurück zur Planungsbüro-Auslegung</button>' : ''}
            <button class="secondary" data-zu>Schließen</button>`
          : `<button class="primary" data-abgeben>▶ Jahr simulieren & abgeben</button><button class="secondary" data-haupt>Hauptmenü</button>`}
        </div>`, el => {
        G.diagramm.zeichneDauerlinie(el.querySelector('canvas.dauerlinie'), b.zustaende, A.startsMax);
        const neu = f => { const y = el.scrollTop; f(); klack(); zeichnen(); $('overlayKarte').scrollTop = y; };
        el.querySelectorAll('[data-minus]').forEach(x => x.onclick = () => neu(() => { design.verdichter[+x.dataset.minus].k--; }));
        el.querySelectorAll('[data-plus]').forEach(x => x.onclick = () => neu(() => { design.verdichter[+x.dataset.plus].k++; }));
        el.querySelectorAll('[data-fu]').forEach(x => x.onclick = () => neu(() => { const i = +x.dataset.fu, an = !design.verdichter[i].fu; design.verdichter.forEach(v => { v.fu = false; }); design.verdichter[i].fu = an; }));
        el.querySelectorAll('[data-weg]').forEach(x => x.onclick = () => neu(() => { design.verdichter.splice(+x.dataset.weg, 1); }));
        el.querySelectorAll('[data-vf]').forEach(x => x.onclick = () => neu(() => { design.verfluessiger = +x.dataset.vf; }));
        const n = el.querySelector('[data-neu]'); if (n) n.onclick = () => neu(() => { design.verdichter.push({ k: 3, fu: false }); });
        const u = el.querySelector('[data-uebernehmen]');
        if (u) u.onclick = () => { const r = spiel.setzeMaschine(kontext.kreis, design); if (r.ok) { klack(2); toast(`Verbund umgebaut · ${r.kosten > 0 ? '−' : '+'}${eur(Math.abs(r.kosten))}`); speichern(); hud(); neueWissenMelden(); schliesseOverlay(); } else toast(r.grund, 'warn'); };
        const rs = el.querySelector('[data-reset]');
        if (rs) rs.onclick = () => { const r = spiel.maschineZuruecksetzen(kontext.kreis); if (r.ok) { toast(`Planungsbüro-Auslegung eingebaut · ${r.kosten > 0 ? '−' : '+'}${eur(Math.abs(r.kosten))}`); speichern(); hud(); schliesseOverlay(); } };
        const z = el.querySelector('[data-zu]'); if (z) z.onclick = schliesseOverlay;
        const h = el.querySelector('[data-haupt]'); if (h) h.onclick = startbildschirm;
        const a = el.querySelector('[data-abgeben]'); if (a) a.onclick = () => maschinenraumErgebnis(auftrag, design, b, ref);
      }, { blockiert: !endlos });
    };
    zeichnen();
  }

  // Startvorschlag „eines Kollegen“ für eigenständige Aufträge: knapp daneben (je eine Nummer kleiner, kleinerer Wärmeübertrager, ohne Parallelverdichter)
  const kleiner = l => l.map(v => ({ k: Math.max(0, v.k - 1), fu: v.fu }));
  const kollegenVorschlag = d => ({ verdichter: kleiner(d.verdichter), verfluessiger: Math.max(0, d.verfluessiger - 2) });
  const kollegenVorschlagBooster = d => ({ mt: kleiner(d.mt), lt: kleiner(d.lt), pv: null, gk: Math.max(0, d.gk - 1), hpv: d.hpv, ej: null, wrg: null });
  const mbModell = () => G.mbModell || (G.mbModell = G.maschinenraum.erstelleBooster(G.kpModell || (G.kpModell = G.kreisprozess.erstelle(root.RohrKreisprozessDaten))));
  const boosterText = d => { const B = G.maschinenraum.BOOSTER; return `MT ${d.mt.map(v => B.mt[v.k].id + (v.fu ? ' + FU' : '')).join(' · ')}${d.lt.length ? ` | LT ${d.lt.map(v => B.lt[v.k].id + (v.fu ? ' + FU' : '')).join(' · ')}` : ''} | ${d.pv == null ? 'Bypassventil' : 'Parallelverdichter ' + B.pv[d.pv].id} | ${B.gk[d.gk].id} | ${B.hpv[d.hpv].id}${d.ej != null && d.pv != null ? ` | ${B.ej[d.ej].id}` : ''}${d.wrg != null ? ` | ${B.wrg[d.wrg].id}` : ''}`; };
  const kgs = v => `${zahl(v, 3)} kg/s`;

  /** CO₂-Booster auslegen. kontext: { art: 'endlos' } oder { art: 'auftrag', seed } */
  function boosterFenster(kontext, vorgabe) {
    schliesseSheet();
    const B = G.maschinenraum.BOOSTER, A = G.maschinenraum.ANNAHMEN, MB = mbModell();
    const endlos = kontext.art === 'endlos';
    const auftrag = endlos ? spiel.mrAuftrag('BOOSTER') : G.maschinenraum.boosterAuftrag(kontext.seed);
    const ref = MB.referenz(auftrag), cache = ref.cache, m = endlos ? spiel.maschine('BOOSTER') : null;
    const d = JSON.parse(JSON.stringify(vorgabe || (endlos ? (m.eigen && m.design ? m.design : ref.design)
      : kollegenVorschlagBooster(ref.design))));
    const eingebaut = endlos ? JSON.stringify(d) : null;
    const sI = Math.max(0, auftrag.zustaende.findIndex(z => z.q_ === 3 && z.tag && !z.hitze));
    const hI = auftrag.zustaende.findIndex(z => z.hitze);
    const zeichnen = () => {
      const b = MB.bewerte(auftrag, d, cache), bps = MB.punkte(auftrag, cache, d), bp = bps[sI];
      const ejHitze = bps[hI] && bps[hI].ejAnteil > 0 ? bps[hI].e.omega : 0;
      const gruppe = (key, katalog, min, max, titel, bedarf) => `
        <h2>${titel} (${d[key].length} von ${max})</h2>
        <p class="hinweis-klein">Sommer-Tag: nötig ${kgs(bedarf)} · ${key === 'mt' ? `Ansauggas ${zahl(bp.e.rhoMT, 0)} kg/m³ (Mischung mit LT-Druckgas${d.pv == null ? ' und Flashgas' : ''})` : `Sauggas ${zahl(bp.e.rhoLT, 0)} kg/m³ bei ${auftrag.teLT} °C`}</p>
        <div class="rack">${d[key].map((v, i) => `<div class="slot${v.fu ? ' mit-fu' : ''}">
          <div class="slot-kopf"><b>${katalog[v.k].id}${v.fu ? ' + FU' : ''}</b><small>${katalog[v.k].v} m³/h · ${v.fu ? `${zahl(katalog[v.k].v * bp.kgJeM3h[key] * B.fu.fMin / 50, 3)}–${kgs(katalog[v.k].v * bp.kgJeM3h[key] * B.fu.fMax / 50)}` : kgs(katalog[v.k].v * bp.kgJeM3h[key])} · ${eur(katalog[v.k].preis + (v.fu ? B.fu.preis : 0))}</small></div>
          <div class="slot-knopf"><button data-g="${key}" data-minus="${i}" ${v.k === 0 ? 'disabled' : ''}>−</button><button data-g="${key}" data-plus="${i}" ${v.k === katalog.length - 1 ? 'disabled' : ''}>+</button><button data-g="${key}" data-fu="${i}" class="${v.fu ? 'aktiv' : ''}">FU</button><button data-g="${key}" data-weg="${i}" ${d[key].length <= min ? 'disabled' : ''}>✕</button></div>
        </div>`).join('')}</div>
        ${d[key].length < max ? `<button class="secondary breit" data-g="${key}" data-neu>+ ${key === 'mt' ? 'MT' : 'LT'}-Verdichter</button>` : ''}`;
      const chips = (feld, liste, text) => liste.map((x, i) => `<button class="groesse${d[feld] === i ? ' aktiv' : ''}" data-feld="${feld}" data-i="${i}">${text(x)}<small>${eur(x.preis)}</small></button>`).join('');
      const hpvMax = Math.max(...b.zustaende.map(z => z.hpvLast));
      const gleich = endlos && JSON.stringify(d) === eingebaut;
      const kosten = endlos ? (b.invest - MB.bewerte(auftrag, JSON.parse(eingebaut), cache).invest) : 0;
      const flashHitze = cache[d.gk][0][hI].e.x;
      overlay(`
        <div class="eyebrow">MASCHINENRAUM · CO₂-BOOSTER R744</div>
        <h1>🫧 Booster auslegen</h1>
        <div class="meldung"><b>${auftrag.markt} · ${auftrag.ort.name}</b><span>MT (−10 °C): Tag ${zahl(auftrag.qTag)} kW / Nacht ${zahl(auftrag.qNacht)} kW · LT (−35 °C): ${auftrag.qLT > 0 ? `Tag ${zahl(auftrag.qLT)} kW / Nacht ${zahl(auftrag.qLTNacht)} kW` : 'keine TK'}${auftrag.nPlus1 ? ' · <b>N+1 gefordert</b>' : ''}</span></div>
        ${endlos ? '' : '<p class="hinweis-klein">📝 Startvorschlag eines Kollegen – er plant gern etwas knapp. Prüfe ihn kritisch.</p>'}
        <canvas class="dauerlinie"></canvas>
        <p class="hinweis-klein">Jahresdauerlinie (MT + LT): Balken = Kältebedarf, Linie = was der Booster schafft. Rot = Mangel, orange = Takten über der Grenze.</p>
        ${gruppe('mt', B.mt, B.mt_min, B.mt_max, 'MT-Verdichter (transkritisch)', bp.e.mMTv)}
        ${auftrag.qLT > 0 ? gruppe('lt', B.lt, B.lt_min, B.lt_max, 'LT-Verdichter (auf MT-Druck)', bp.e.mLT) : ''}
        <h2>Flashgas</h2>
        <p class="hinweis-klein">Am Hitzetag ${zahl(flashHitze * 100, 0)} % Flashgas im Sammler. Ein Parallelverdichter (mit FU) saugt es bei 35 bar ab, sonst geht es über das Bypassventil zur MT-Saugseite.</p>
        <div class="groessen"><button class="groesse${d.pv == null ? ' aktiv' : ''}" data-pv="-1">Bypass<small>inklusive</small></button>${B.pv.map((x, i) => `<button class="groesse${d.pv === i ? ' aktiv' : ''}" data-pv="${i}">${x.id.replace('CP ', '')} m³/h<small>${eur(x.preis)}</small></button>`).join('')}</div>
        <h2>Ejektor</h2>
        <p class="hinweis-klein">Der Hochdruck-Gasstrom treibt eine Strahlpumpe: Sie saugt MT-Sauggas an und hebt es ohne Motor auf Sammlerdruck – der Parallelverdichter schiebt es weiter. Dazu laufen die MT-Verdampfer überflutet (+${B.ejFlutK} K). Arbeitet nur, wenn der Hochdruck mindestens 20 bar über dem Sammler liegt.${d.pv == null ? ' <b>Braucht einen Parallelverdichter.</b>' : ejHitze > 0 ? ` Am Hitzetag saugt er ${zahl(ejHitze * 100, 0)} % des Treibstroms mit.` : ''}</p>
        <div class="groessen"><button class="groesse${d.ej == null ? ' aktiv' : ''}" data-ej="-1">ohne<small>–</small></button>${B.ej.map((x, i) => `<button class="groesse${d.ej === i ? ' aktiv' : ''}" data-ej="${i}" ${d.pv == null ? 'disabled' : ''}>${x.id.replace('Ejektor ', '')}<small>${eur(x.preis)}</small></button>`).join('')}</div>
        <h2>Wärmerückgewinnung</h2>
        <p class="hinweis-klein">Heizlast des Markts ${zahl(auftrag.heizKW || 0, 0)} kW bei −12 °C (Heizgrenze ${B.heizung.grenzC} °C) plus Warmwasser. Wärme ersetzt Gas zu ${zahl(A.waermepreis * 100, 0)} ct/kWh – ein höherer Hochdruck liefert mehr Wärme, kostet aber Verdichterstrom.</p>
        <div class="groessen"><button class="groesse${d.wrg == null ? ' aktiv' : ''}" data-wrg="-1">ohne<small>–</small></button>${B.wrg.map((x, i) => `<button class="groesse${d.wrg === i ? ' aktiv' : ''}" data-wrg="${i}">${x.id.replace('WRG ', '')}<small>${eur(x.preis)}</small></button>`).join('')}</div>
        ${d.wrg != null ? `<p class="hinweis-klein">${B.wrg[d.wrg].text}.</p>` : ''}
        <h2>Gaskühler (Nennwärme bei 3 K)</h2>
        <div class="groessen">${chips('gk', B.gk, x => `${x.qNenn} kW`)}</div>
        <h2>Hochdruckventil</h2>
        <div class="groessen">${chips('hpv', B.hpv, x => `${zahl(x.mNenn, 2)} kg/s`)}</div>
        <dl class="werte" style="margin-top:10px">
          <dt>Investition (inkl. Grundausstattung ${eur(B.grundausstattung)})</dt><dd>${eur(b.invest)}</dd>
          <dt>Stromkosten je Jahr</dt><dd>${eur(b.energieJahr)}</dd>
          ${d.wrg != null ? `<dt>Wärmerückgewinnung je Jahr</dt><dd class="${b.waermeKWh >= 0.9 * b.heizKWh ? 'gut' : ''}">${zahl(b.waermeKWh / 1000, 0)} von ${zahl(b.heizKWh / 1000, 0)} MWh · −${eur(b.waermeErloes)}</dd>` : ''}
          ${d.ej != null && d.pv != null ? `<dt>Ejektor aktiv</dt><dd>${zahl(b.ejH, 0)} h/Jahr</dd>` : ''}
          <dt>Jahresleistungszahl (SCOP)</dt><dd>${zahl(b.scop, 2)}</dd>
          <dt>Transkritisch</dt><dd>${zahl(b.transH, 0)} h/Jahr · bis ${zahl(b.pMax, 0)} bar</dd>
          <dt>Gaskühleraustritt Hitzetag</dt><dd>${zahl(b.zustaende[hI].tGK, 1)} °C</dd>
          <dt>Druckgastemperatur max.</dt><dd class="${b.t2Max > 130 ? 'knapp' : ''}">${zahl(b.t2Max, 0)} °C</dd>
          <dt>Hochdruckventil max. Auslastung</dt><dd class="${hpvMax > 1 ? 'schlecht' : hpvMax > 0.9 ? 'knapp' : 'gut'}">${zahl(hpvMax * 100, 0)} %</dd>
          <dt>Schaltspiele (max.)</dt><dd class="${b.startsMax > A.startsMax ? 'schlecht' : 'gut'}">${zahl(b.startsMax)} /h (Grenze ${A.startsMax})</dd>
          <dt>Leistungsmangel</dt><dd class="${b.mangelH > 0 ? 'schlecht' : 'gut'}">${b.mangelH > 0 ? `${zahl(b.mangelH, 0)} h/Jahr` : 'keiner'}</dd>
          <dt>N+1 (MT ohne größten ≥ ${Math.round(A.nPlus1Anteil * 100)} %)</dt><dd class="${b.nPlus1 ? 'gut' : auftrag.nPlus1 ? 'schlecht' : ''}">${b.nPlus1 ? 'erfüllt' : 'nicht erfüllt'}${auftrag.nPlus1 ? '' : ' (nicht gefordert)'}</dd>
          <dt>Lebenszykluskosten ${A.jahre} Jahre</dt><dd><b>${eur(b.lcc)}</b></dd>
          <dt>Ziel (Planungsbüro)</dt><dd>${endlos ? eur(ref.bewertung.lcc) : '≈ ' + eur(Math.round(ref.bewertung.lcc / 1000) * 1000)}</dd>
        </dl>
        <div class="aktionen">
          ${endlos ? `<button class="primary" data-uebernehmen ${gleich ? 'disabled' : ''}>✔ Übernehmen${gleich ? '' : ` · ${kosten > 0 ? '−' : '+'}${eur(Math.abs(kosten))}`}</button>
            ${m.eigen ? '<button class="secondary" data-reset>📐 Zurück zur Planungsbüro-Auslegung</button>' : ''}
            <button class="secondary" data-zu>Schließen</button>`
          : `<button class="primary" data-abgeben>▶ Jahr simulieren & abgeben</button><button class="secondary" data-haupt>Hauptmenü</button>`}
        </div>`, el => {
        G.diagramm.zeichneDauerlinie(el.querySelector('canvas.dauerlinie'), b.zustaende, A.startsMax);
        const neu = f => { const y = el.scrollTop; f(); klack(); zeichnen(); $('overlayKarte').scrollTop = y; };
        const kat = g => g === 'mt' ? B.mt : B.lt;
        el.querySelectorAll('[data-minus]').forEach(x => x.onclick = () => neu(() => { d[x.dataset.g][+x.dataset.minus].k--; }));
        el.querySelectorAll('[data-plus]').forEach(x => x.onclick = () => neu(() => { d[x.dataset.g][+x.dataset.plus].k++; }));
        el.querySelectorAll('[data-fu]').forEach(x => x.onclick = () => neu(() => { const l = d[x.dataset.g], i = +x.dataset.fu, an = !l[i].fu; l.forEach(v => { v.fu = false; }); l[i].fu = an; }));
        el.querySelectorAll('[data-weg]').forEach(x => x.onclick = () => neu(() => { d[x.dataset.g].splice(+x.dataset.weg, 1); }));
        el.querySelectorAll('[data-neu]').forEach(x => x.onclick = () => neu(() => { d[x.dataset.g].push({ k: Math.min(3, kat(x.dataset.g).length - 1), fu: false }); }));
        el.querySelectorAll('[data-pv]').forEach(x => x.onclick = () => neu(() => { d.pv = +x.dataset.pv < 0 ? null : +x.dataset.pv; if (d.pv == null) d.ej = null; }));
        el.querySelectorAll('[data-ej]').forEach(x => x.onclick = () => neu(() => { d.ej = +x.dataset.ej < 0 ? null : +x.dataset.ej; }));
        el.querySelectorAll('[data-wrg]').forEach(x => x.onclick = () => neu(() => { d.wrg = +x.dataset.wrg < 0 ? null : +x.dataset.wrg; }));
        el.querySelectorAll('[data-feld]').forEach(x => x.onclick = () => neu(() => { d[x.dataset.feld] = +x.dataset.i; }));
        const u = el.querySelector('[data-uebernehmen]');
        if (u) u.onclick = () => { const r = spiel.setzeMaschine('BOOSTER', d); if (r.ok) { klack(2); toast(`Booster umgebaut · ${r.kosten > 0 ? '−' : '+'}${eur(Math.abs(r.kosten))}`); speichern(); hud(); neueWissenMelden(); schliesseOverlay(); } else toast(r.grund, 'warn'); };
        const rs = el.querySelector('[data-reset]');
        if (rs) rs.onclick = () => { const r = spiel.maschineZuruecksetzen('BOOSTER'); if (r.ok) { toast(`Planungsbüro-Auslegung eingebaut · ${r.kosten > 0 ? '−' : '+'}${eur(Math.abs(r.kosten))}`); speichern(); hud(); schliesseOverlay(); } };
        const z = el.querySelector('[data-zu]'); if (z) z.onclick = schliesseOverlay;
        const h = el.querySelector('[data-haupt]'); if (h) h.onclick = startbildschirm;
        const a = el.querySelector('[data-abgeben]'); if (a) a.onclick = () => maschinenraumErgebnis(auftrag, d, b, ref, 'booster');
      }, { blockiert: !endlos });
    };
    zeichnen();
  }

  /** Eigenständiger Auftrag: Verbund oder Booster je nach Seed */
  function zufallsAuftragOeffnen(seed = Math.floor(Math.random() * 1e9)) {
    const a = G.maschinenraum.zufallsAuftrag(seed);
    if (a.art === 'booster') boosterFenster({ art: 'auftrag', seed }); else maschinenraumFenster({ art: 'auftrag', seed });
  }

  /** Fließbild der eigenen Auslegung im Auslegungspunkt (Sommertag) */
  function mrFliessbild(box, auftrag, design, booster) {
    if (!box || !G.fliessbild) return;
    try {
      const K = G.maschinenraum, liste = booster ? design.mt.map(v => ({ name: K.BOOSTER.mt[v.k].id, fu: !!v.fu })) : design.verdichter.map(v => ({ name: K.KATALOG.verdichter[v.k].id, fu: !!v.fu }));
      liste.sort((a, c) => c.fu - a.fu);
      const ks = booster ? ['MT-Kühlung', 'LT-Kühlung'] : [auftrag.kreis === 'TK' ? 'Tiefkühlung' : 'Pluskühlung'];
      const cfg = { art: booster ? 'booster' : 'verbund', medium: auftrag.medium, verdichter: liste, kuehlstellen: ks, kompakt: true };
      const bp = ibnBetrieb({ art: booster ? 'booster' : 'verbund', auftrag }), KP = bp.KP;
      const te = booster ? auftrag.teMT : auftrag.teV, q = auftrag.qTag, tSet = booster ? 2 : auftrag.kreis === 'TK' ? -22 : 2;
      const nAn = Math.max(1, liste.length - (auftrag.nPlus1 ? 1 : 0));   // Reserve bei N+1 steht still
      const w = { verdichter: liste.map((v, i) => ({ an: i < nAn, hz: v.fu ? 55 : 50 })), p0: KP.pSat(auftrag.medium, te) - 1.013, t0: te, pc: bp.pc, tc: bp.tc, pm: bp.pm,
        hpv: booster ? 50 : null, fgbv: booster ? 30 : null, q0: q, pel: q / bp.cop, mKgS: q / bp.q0, mRel: 1.1, luefter: 0.7, sammler: 40,
        kuehlstellen: ks.map((_, i) => ({ T: booster && i ? -21 : tSet, soll: booster && i ? -21 : tSet, offen: true })), uhr: `${auftrag.markt} · Volllast bei 15 °C` };
      const fb = G.fliessbild.erstelle(box, cfg); fb.setze(w);
      vollbildKnopf(fb.el, '🖥️ Deine Anlage', b2 => G.fliessbild.erstelle(b2, { ...cfg, kompakt: false }).setze(w));
    } catch (err) { box.remove(); }
  }

  function maschinenraumErgebnis(auftrag, design, b, ref, art = 'verbund') {
    const K = G.maschinenraum.KATALOG, n = G.maschinenraum.note(b, ref.bewertung);
    const booster = art === 'booster';
    const pv = G.profil.verbucheMaschinenraum(profil, { seed: auftrag.seed, art, note: n.note, gueltig: b.gueltig, pv: booster && design.pv != null, wrg: booster && design.wrg != null,
      fu: booster ? [...design.mt, ...design.lt].some(v => v.fu) : design.verdichter.some(v => v.fu), nPlus1Gefordert: auftrag.nPlus1 });
    profil.wissen = Array.from(new Set([...profil.wissen, 'verdichter', 'fu', 'schaltspiele', 'lcc', 'dauerlinie', ...(booster ? ['booster', 'gaskuehler', 'hochdruckventil', 'flashgas', 'kritischer_punkt', ...(design.pv != null ? ['parallelverdichter'] : []), ...(design.ej != null && design.pv != null ? ['ejektor'] : []), ...(design.wrg != null ? ['waermerueckgewinnung'] : [])] : ['verfluessiger']), ...(auftrag.nPlus1 ? ['redundanz'] : [])]));
    profilSpeichern();
    const nk = n.note.replace('+', ''), opt = ref.design;
    const kr = kampagneAktiv && K().nachId[kampagneAktiv].art === 'mr' && auftrag.seed === K().seedFuer(K().nachId[kampagneAktiv]) ? kampagneVerbuchen(n.note) : null;
    overlay(`<div class="eyebrow">MASCHINENRAUM · ${booster ? 'CO₂-BOOSTER · ' : ''}JAHRESERGEBNIS</div>
      <h1>${b.gueltig ? '❄️ Ein Jahr Betrieb' : '💥 Das ging schief'}</h1>
      <div class="note"><div class="zahl n${nk}">${n.note}</div><div><b>Note</b><p>${n.text}</p>
        <div style="font-size:12px;color:var(--muted)">Deine Lebenszykluskosten ${eur(b.lcc)} · Optimum ${eur(ref.bewertung.lcc)}</div></div></div>
      ${b.gueltig ? '<div class="fb-bericht" data-fbmr></div>' : ''}
      <table class="posten">
        <tr><td>Investition</td><td>${eur(b.invest)}</td></tr>
        ${booster ? `<tr><td>davon Grundausstattung (Sammler, Bypassventil, Sicherheit)</td><td>${eur(G.maschinenraum.BOOSTER.grundausstattung)}</td></tr>` : ''}
        <tr><td>Strom (${G.maschinenraum.ANNAHMEN.jahre} Jahre, SCOP ${zahl(b.scop, 2)})</td><td>${eur(b.energieJahr * G.maschinenraum.ANNAHMEN.jahre)}</td></tr>
        <tr><td>Wartung</td><td>${eur(b.wartung * G.maschinenraum.ANNAHMEN.jahre)}</td></tr>
        ${b.waermeErloes > 0 ? `<tr><td>Wärmerückgewinnung (${zahl(b.waermeKWh / 1000, 0)} MWh/Jahr ersetzen Gas)</td><td class="plus">−${eur(b.waermeErloes * G.maschinenraum.ANNAHMEN.jahre)}</td></tr>` : ''}
        ${b.strafe > 0 ? `<tr><td>Risiken (Mangel, Verschleiß, N+1)</td><td class="minus">${eur(b.strafe)}</td></tr>` : ''}
        <tr class="summe"><td>Lebenszykluskosten</td><td>${eur(b.lcc)}</td></tr>
      </table>
      <div class="meldung"><b>📐 Das Optimum des Planungsbüros</b><span>${booster ? boosterText(opt) : `${opt.verdichter.map(v => verdichterText(v, K)).join(' · ')} · Verflüssiger ${K.verfluessiger[opt.verfluessiger].id}`}<br>SCOP ${zahl(ref.bewertung.scop, 2)} · Schaltspiele ${zahl(ref.bewertung.startsMax)} /h · Investition ${eur(ref.bewertung.invest)}</span></div>
      ${kr ? kr.html : ''}
      <div class="meldung"><b>${pv.punkte > 0 ? `+${pv.punkte} ⭐ Rangpunkte` : 'Keine Rangpunkte'}</b><span>Rangpunkte gibt es ab Note 2, je Auftrag einmal (oder für eine Verbesserung).</span></div>
      ${pv.aufgestiegen ? `<div class="meldung erfolg"><b>🎉 Aufstieg: ${pv.rangNeu.icon} ${pv.rangNeu.name}</b><span>Glückwunsch!</span></div>` : ''}
      ${pv.neueErfolge.map(e => `<div class="meldung erfolg"><b>${e.icon} ${e.titel}</b><span>${e.text}</span></div>`).join('')}
      <div class="aktionen">${kampKnoepfe(kr)}${b.gueltig && !kr ? '<button class="primary" data-ibn>🔑 Diese Anlage in Betrieb nehmen</button>' : ''}<button class="${b.gueltig || kr ? 'secondary' : 'primary'}" data-nochmal>Nochmal optimieren</button>${kr ? '' : '<button class="secondary" data-neu>Neuer Auftrag</button>'}<button class="secondary" data-haupt>Hauptmenü</button></div>`, el => {
      kampBinden(el, kr);
      el.querySelector('[data-nochmal]').onclick = () => (booster ? boosterFenster : maschinenraumFenster)({ art: 'auftrag', seed: auftrag.seed }, design);
      const nn = el.querySelector('[data-neu]'); if (nn) nn.onclick = () => zufallsAuftragOeffnen();
      el.querySelector('[data-haupt]').onclick = startbildschirm;
      const ib = el.querySelector('[data-ibn]'); if (ib) ib.onclick = () => { klack(); ibnStarten({ auftrag, design, seed: auftrag.seed, endlos: null }); };
      mrFliessbild(el.querySelector('[data-fbmr]'), auftrag, design, booster);
    }, { blockiert: true });
    if (b.gueltig && G.profil.notenRang(n.note) <= G.profil.notenRang('2')) feier();
  }

  // ---------- Inbetriebnahme (Akt III) ----------
  const ibnModell = () => G.ibnModell || (G.ibnModell = G.inbetriebnahme.erstelle(G.kpModell || (G.kpModell = G.kreisprozess.erstelle(root.RohrKreisprozessDaten))));
  let ibn = null, ibnTakt = 0;
  // ---------- Leitstand: animiertes Fließbild mit Live-Simulation ----------
  /** Fließbild-Konfiguration für einen Inbetriebnahme-Einsatz */
  function ibnFliessCfg(e) {
    return { art: e.art, medium: e.medium, verdichter: e.regel.stufen.map((s, i) => ({ name: `V${i + 1}${s.fu ? '·FU' : ''}`, fu: s.fu })), kuehlstellen: e.regel.gruppen.slice(0, 4).map(g => g.name) };
  }
  /** Betriebspunkt (Hochdruck, Kältemittel je kg) für das Fließbild, einmal je Einsatz */
  function ibnBetrieb(e) {
    if (e.__betrieb) return e.__betrieb;
    const KP = G.kpModell || (G.kpModell = G.kreisprozess.erstelle(root.RohrKreisprozessDaten)), a = e.auftrag;
    if (e.art === 'booster') {
      const p = KP.booster({ teMT: a.teMT, teMTk: a.teMT + a.dtMT, teLT: a.teLT, teLTk: a.teLT + a.dtLT, qMT: a.qTag, qLT: a.qLT, tAussen: 15 });
      e.__betrieb = { pc: p.pHD - 1.013, tc: p.transkritisch ? null : p.tKond, pm: p.betrieb.pM != null ? p.betrieb.pM - 1.013 : 34, q0: a.qTag / p.betrieb.mMT, cop: p.cop, KP };
    } else {
      const p = KP.verbund(a.medium, { teVerbund: a.teV, teKuehlstelle: a.teV + a.dT, tAussen: 15 });
      e.__betrieb = { pc: p.pHD - 1.013, tc: p.tc, q0: p.q0, cop: p.cop, KP };
    }
    return e.__betrieb;
  }
  const uhrText = s => { const d = Math.floor(s / 86400) + 1, h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60); return `Tag ${d} · ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`; };
  /** Werte für das Fließbild aus der Saugdruck-Simulation */
  function fliessWerteSaug(e, z, extra = {}) {
    const b = ibnBetrieb(e), R = e.regel;
    const p0 = b.KP.pSat(e.medium, z.t0) - 1.013;
    return { verdichter: R.stufen.map((s, i) => ({ an: z.an[i], hz: s.fu ? z.fHz : 50 })), p0, t0: z.t0, pc: b.pc, tc: b.tc, pm: b.pm, hpv: e.art === 'booster' ? 45 + 10 * Math.sin(z.s / 900) : null, fgbv: e.art === 'booster' ? 35 : null,
      q0: z.qV, pel: z.qV / b.cop, mKgS: z.qV / b.q0, mRel: Math.min(1.6, z.qV / Math.max(1, e.q) * 1.1), luefter: 0.6, sammler: 38 + 6 * Math.sin(z.s / 5000),
      kuehlstellen: z.kuehlstellen.slice(0, 4).map(k => ({ T: k.T, soll: z.tSet, offen: k.offen, abtau: k.abtau })), uhr: uhrText(z.s), ...extra };
  }

  /** Live-Leitstand im Einregeln. modus 'saug' | 'ueber'. Läuft bis die Ansicht verlassen wird. */
  function leitstandStarten(container, e, modus, par, live) {
    const I = ibnModell(), fb = G.fliessbild.erstelle(container.querySelector('[data-fb]'), ibnFliessCfg(e));
    if (!live.sim || live.modus !== modus) {
      live.modus = modus; live.verlauf = []; live.lpAlt = 0; live.alarmBis = 0;
      live.sim = modus === 'saug' ? I.saugdruckStart(e, par, { stunden: 24 * 365 }) : I.ueberhitzungStart(e, par, { minuten: 60 * 24 * 365 });
      live.saugBasis = modus === 'ueber' ? I.saugdruckStart(e, I.werkseinstellung(e), { stunden: 24 * 365 }) : null;
      if (live.saugBasis) live.saugBasis.lauf(9 * 3600);
    }
    live.sim.par = par;
    const tv = container.querySelector('canvas.live');
    const fenster = modus === 'saug' ? 6 : 20;   // h bzw. min Trend
    const zeichneLive = () => {
      const v = live.verlauf, jetzt = modus === 'saug' ? live.sim.s / 3600 : live.sim.s / 60, x0 = Math.max(0, jetzt - fenster);
      const sichtbar = v.filter(p => p[0] >= x0);
      if (modus === 'saug') G.diagramm.zeichneTrend(tv, { x: [x0, x0 + fenster], y: [par.sp - 6, par.sp + 6], xText: 'h', yText: '°C',
        baender: [{ y0: par.sp - par.nz, y1: par.sp + par.nz, farbe: 'rgba(47,209,154,.14)' }], marken: [{ y: par.sp, farbe: '#2fd19a', text: 'Soll' }],
        linien: [{ punkte: sichtbar.map(p => [p[0], p[1]]), farbe: '#ffd08a', breite: 1.8 }],
        y2: { bereich: [0, e.regel.stufen.length + 1], text: '', linien: [{ punkte: sichtbar.map(p => [p[0], p[2]]), farbe: 'rgba(47,209,154,.85)', breite: 1.5, stufe: true }] } });
      else G.diagramm.zeichneTrend(tv, { x: [x0, x0 + fenster], y: [0, 16], xText: 'min', yText: 'K', marken: [{ y: par.sp, farbe: '#2fd19a', text: 'Soll' }], baender: [{ y0: 0, y1: 1, farbe: 'rgba(255,93,85,.15)' }],
        linien: [{ punkte: sichtbar.map(p => [p[0], p[1]]), farbe: '#ffd08a', breite: 1.8 }],
        y2: { bereich: [0, 100], text: '%', linien: [{ punkte: sichtbar.map(p => [p[0], p[2]]), farbe: 'rgba(79,163,255,.85)', breite: 1.3 }] } });
    };
    const werteText = container.querySelector('[data-livewerte]');
    let letzteZeichnung = 0;
    const tick = () => {
      if (!container.isConnected) { stopTakt(); return; }
      if (!live.pause) {
        const ziel = live.sim.s + live.tempo * 0.1;
        while (live.sim.s < ziel) {
          live.sim.schritt();
          if (modus === 'saug' && live.sim.s % 60 < live.sim.dt) { const z = live.sim.zustand(); live.verlauf.push([z.h, z.tm, z.an.filter(Boolean).length]); }
          if (modus === 'ueber' && live.sim.s % 5 < live.sim.dt) { const z = live.sim.zustand(); live.verlauf.push([z.s / 60, z.sh, z.u]); }
        }
        if (live.verlauf.length > 6000) live.verlauf.splice(0, 2000);
      }
      if (modus === 'saug') {
        const z = live.sim.zustand();
        if (z.lp > live.lpAlt) { live.lpAlt = z.lp; live.alarmBis = z.s + 1800; vibriere([40, 40, 40]); }
        fb.setze(fliessWerteSaug(e, z, { alarm: z.s < live.alarmBis ? '⚠ NIEDERDRUCK-STÖRUNG' : '' }));
        werteText.innerHTML = `t₀ <b>${zahl(z.tm, 1)} °C</b> · Soll ${zahl(par.sp, 1)} ± ${zahl(par.nz, 1)} K · Stufen <b>${z.an.filter(Boolean).length}/${z.an.length}</b>${z.fHz ? ` · FU <b>${zahl(z.fHz, 0)} Hz</b>` : ''} · Starts ${z.starts} · ND-Störungen ${z.lp}`;
      } else {
        const z = live.sim.zustand(), zb = live.saugBasis.zustand();
        const w = fliessWerteSaug(e, zb);
        w.kuehlstellen[0] = { ...w.kuehlstellen[0], eev: z.u, uh: z.sh, nass: z.nass, offen: true, abtau: false };
        w.alarm = z.nass ? '⚠ FLÜSSIGKEIT AM VERDAMPFERAUSTRITT' : z.abtauende ? 'Abtauende: Abtausturm' : z.last < 0.5 ? 'Ladenschluss: Teillast' : '';
        w.uhr = `Probelauf ${zahl(z.s / 60, 1)} min`;
        fb.setze(w);
        werteText.innerHTML = `Überhitzung <b>${zahl(z.sh, 1)} K</b> · Soll ${zahl(par.sp, 1)} K · Ventil <b class="${z.u < 15 || z.u >= 99 ? 'schlecht' : ''}">${zahl(z.u, 0)} %</b>${z.u < 15 ? ' (am Sitz)' : z.u >= 99 ? ' (Anschlag)' : ''} von ${par.kap || e.ventilKap} % · Last ${zahl(z.last * 100, 0)} % · nass ${z.nassEreignisse}×`;
      }
      const jetzt = performance.now();
      if (jetzt - letzteZeichnung > 250) { letzteZeichnung = jetzt; zeichneLive(); }
    };
    stopTakt();
    ibnTakt = setInterval(tick, 100);
    tick();
    vollbildKnopf(container.querySelector('[data-fb] .fliessbild'), '🖥️ Leitstand · Fließbild', box => {
      const fb2 = G.fliessbild.erstelle(box, ibnFliessCfg(e));
      const t2 = setInterval(() => { if (!box.isConnected) { clearInterval(t2); return; } if (fb.__letzt) fb2.setze(fb.__letzt); }, 100);
    });
    const setzeOrig = fb.setze; fb.setze = w => { fb.__letzt = w; setzeOrig(w); };
    container.querySelectorAll('[data-tempo]').forEach(b => b.onclick = () => { live.tempo = +b.dataset.tempo; live.pause = false; container.querySelectorAll('[data-tempo]').forEach(x => x.classList.toggle('aktiv', x === b)); klack(); });
    const pz = container.querySelector('[data-pause]');
    if (pz) pz.onclick = () => { live.pause = !live.pause; pz.textContent = live.pause ? '▶' : '⏸'; klack(); };
    const rs = container.querySelector('[data-neustart]');
    if (rs) rs.onclick = () => { live.sim = null; klack(); leitstandStarten(container, e, modus, par, live); };
  }

  const STATIONEN = [
    { id: 'druckprobe', icon: '🧪', titel: 'Dichtheitsprüfung', text: 'Abdrücken, 24 Stunden halten, Leck finden.' },
    { id: 'vakuum', icon: '🌀', titel: 'Evakuieren', text: 'Luft und Feuchte raus, unter 1 mbar.' },
    { id: 'fuellung', icon: '🧴', titel: 'Befüllen', text: 'Kältemittel einfüllen, Sammlerstand 30–50 %.' },
    { id: 'einregeln', icon: '🎛️', titel: 'Einregeln', text: 'Verbundregler und Expansionsventil einstellen.' }
  ];
  const zeitText = min => min >= 60 ? `${Math.floor(min / 60)} h ${String(Math.round(min % 60)).padStart(2, '0')} min` : `${Math.round(min)} min`;
  const mbarText = p => zahl(p, p >= 100 ? 0 : p >= 10 ? 1 : p >= 1 ? 2 : 3);
  const stopTakt = () => { clearInterval(ibnTakt); ibnTakt = 0; };

  /** quelle: { auftrag, design, seed, endlos: Schlüssel 'NK'|'TK'|'BOOSTER' oder null } */
  function ibnStarten(quelle) {
    const I = ibnModell();
    ibn = { I, e: I.einsatz(quelle.auftrag, quelle.design, quelle.seed), quelle, punkte: {}, daten: {}, wissen: [], gezeigt: [] };
    ibnUebersicht();
  }
  function ibnZufall(seed = Math.floor(Math.random() * 1e9)) {
    overlay('<div class="eyebrow">INBETRIEBNAHME</div><h1>🔑 Einsatz wird vorbereitet …</h1><p>Das Planungsbüro hat die Anlage ausgelegt, die Monteure haben sie aufgebaut. Jetzt bist du dran.</p>', null, { blockiert: true });
    setTimeout(() => {
      const a = G.maschinenraum.zufallsAuftrag(seed), M = a.art === 'booster' ? mbModell() : mrModell();
      ibnStarten({ auftrag: a, design: M.referenz(a).design, seed, endlos: null });
    }, 30);
  }
  const ibnLerne = (...ids) => ids.filter(Boolean).forEach(i => { if (!ibn.wissen.includes(i)) ibn.wissen.push(i); });

  function ibnUebersicht() {
    stopTakt();
    const { e } = ibn, naechste = STATIONEN.findIndex(s => ibn.punkte[s.id] == null);
    overlay(`<div class="eyebrow">INBETRIEBNAHME · ${e.art === 'booster' ? 'CO₂-BOOSTER R744' : `${e.kreis}-VERBUND ${e.medium}`}</div>
      <h1>🔑 Anlage in Betrieb nehmen</h1>
      <div class="meldung"><b>${e.markt} · ${e.ort.name}</b><span>${e.straenge.length - 1} Kühlstellen · ${zahl(e.q)} kW${e.art === 'booster' && e.auftrag.qLT ? ` + LT ${zahl(e.auftrag.qLT)} kW` : ''} · Anlagenvolumen ≈ ${e.volumen} l<br>Verdichter: ${e.regel.stufen.map(s => s.id + (s.fu ? ' + FU' : '')).join(' · ')}</span></div>
      <div data-fbib></div>
      ${STATIONEN.map((s, i) => `<div class="meldung station${i === naechste ? ' aktiv' : ''}${naechste >= 0 && i > naechste ? ' gesperrt' : ''}"><b>${ibn.punkte[s.id] != null ? '✅' : s.icon} ${i + 1}. ${s.titel}${ibn.punkte[s.id] != null ? ` · ${ibn.punkte[s.id]} Punkte` : ''}</b><span>${s.text}</span></div>`).join('')}
      <div class="aktionen">${naechste >= 0 ? `<button class="primary" data-los>▶ ${STATIONEN[naechste].icon} ${STATIONEN[naechste].titel}</button>` : '<button class="primary" data-protokoll>📋 Protokoll & Abnahme</button>'}
        <button class="secondary" data-ende>${ibn.quelle.endlos ? 'Zurück zum Markt' : 'Hauptmenü'}</button></div>`, el => {
      // Anlage im Fließbild: steht still, bis sie eingeregelt ist
      const fbb = el.querySelector('[data-fbib]');
      if (fbb) {
        const f = G.fliessbild.erstelle(fbb, { ...ibnFliessCfg(e), kompakt: true }), fertig = naechste < 0, b = ibnBetrieb(e), R = e.regel;
        const sp = ibn.daten.einregeln ? ibn.daten.einregeln.ps.sp : e.teV, q = e.q * 0.8;
        f.setze({ verdichter: R.stufen.map((s, i) => ({ an: fertig && i < Math.max(1, Math.round(R.stufen.length * 0.6)), hz: 42 })), p0: fertig ? b.KP.pSat(e.medium, sp) - 1.013 : null, t0: sp,
          pc: fertig ? b.pc : null, tc: b.tc, pm: fertig ? b.pm : null, q0: fertig ? q : 0, pel: fertig ? q / b.cop : 0, mKgS: fertig ? q / b.q0 : 0, mRel: fertig ? 0.9 : 0, luefter: fertig ? 0.6 : 0,
          sammler: ibn.daten.fuellung ? 40 : 0, hpv: fertig ? 50 : 0, fgbv: fertig ? 30 : 0,
          kuehlstellen: R.gruppen.slice(0, 4).map(g => ({ T: fertig ? R.tSet : 18, soll: R.tSet, offen: fertig })), uhr: fertig ? '✅ in Betrieb' : '⏸ Anlage steht – noch nicht in Betrieb' });
      }
      const l = el.querySelector('[data-los]');
      if (l) l.onclick = () => { klack(); ({ druckprobe: ibnDruckprobe, vakuum: ibnVakuum, fuellung: ibnFuellung, einregeln: ibnEinregeln })[STATIONEN[naechste].id](); };
      const p = el.querySelector('[data-protokoll]'); if (p) p.onclick = ibnProtokoll;
      el.querySelector('[data-ende]').onclick = () => {
        const raus = () => { const endlos = ibn.quelle.endlos; ibn = null; if (endlos) schliesseOverlay(); else startbildschirm(); };
        if (Object.keys(ibn.punkte).length && naechste >= 0) bestaetige('Inbetriebnahme abbrechen?', 'Der Fortschritt dieses Einsatzes geht verloren.', raus, ibnUebersicht); else raus();
      };
    }, { blockiert: true });
  }

  /** Ergebniskarte einer Station mit den dabei gelernten Wissenskarten */
  function ibnStationFertig(id, r, zeilen, karten) {
    stopTakt();
    ibn.punkte[id] = r.punkte; klack(2); vibriere(30);
    ibnLerne(...karten);
    const neu = karten.filter(k => k && !profil.wissen.includes(k) && !ibn.gezeigt.includes(k));
    ibn.gezeigt.push(...neu);
    const s = STATIONEN.find(x => x.id === id);
    overlay(`<div class="eyebrow">${s.icon} ${s.titel.toUpperCase()} · ERGEBNIS</div>
      <h1>${r.punkte >= 85 ? '✅' : r.punkte >= 50 ? '🟡' : '❌'} ${r.punkte} von 100 Punkten</h1>
      <dl class="werte">${zeilen.map(([a, b, k]) => `<dt>${a}</dt><dd class="${k || ''}">${b}</dd>`).join('')}</dl>
      ${(r.fehler || []).length ? r.fehler.map(f => `<div class="meldung warnung"><b>⚠️ Fehler</b><span>${f}</span></div>`).join('') : '<div class="meldung erfolg"><b>Sauber gearbeitet</b><span>Keine Fehler.</span></div>'}
      ${neu.length ? `<div class="eyebrow" style="margin-top:10px">NEUES WISSEN</div>${neu.map(k => wissensKarte(k)).join('')}` : ''}
      <div class="aktionen"><button class="primary" data-weiter>Weiter</button></div>`, el => { el.querySelector('[data-weiter]').onclick = ibn.quelle.bereitschaft ? btEnergieErgebnis : ibnUebersicht; }, { blockiert: true });
  }

  // ----- 1 Dichtheitsprüfung -----
  function ibnDruckprobe() {
    const { e, I } = ibn, A = G.inbetriebnahme.ANNAHMEN;
    const z = { gas: null, sauerstoff: false, pTest: null, entscheidung: null, minuten: 0, gefunden: false, geschlossen: [], log: [], halte: 0, offen: null, geprueft: {} };
    ibn.daten.druckprobe = z;
    const kopf = '<div class="eyebrow">1 · DICHTHEITSPRÜFUNG</div>';
    const gasWahl = () => overlay(`${kopf}<h1>🧪 Womit abdrücken?</h1>
      <p>Die Leitungen sind verlegt und hart gelötet. Bevor Kältemittel hineinkommt, muss das Netz dicht sein. Womit füllst du es für die Druckprobe?</p>
      <div class="aktionen">
        <button class="secondary" data-gas="stickstoff">🟦 Stickstoff, trocken</button>
        <button class="secondary" data-gas="formiergas">🟩 Formiergas 95/5 (Stickstoff + 5 % Wasserstoff)</button>
        <button class="secondary" data-gas="luft">⬜ Druckluft vom Baustellenkompressor</button>
        <button class="secondary" data-gas="sauerstoff">🟥 Sauerstoff aus der Schweißflasche</button>
      </div>`, el => el.querySelectorAll('[data-gas]').forEach(b => b.onclick = () => {
        klack(); const g = b.dataset.gas;
        if (g === 'sauerstoff') {
          z.sauerstoff = true; vibriere(80);
          overlay(`${kopf}<h1>🛑 Halt – Lebensgefahr!</h1><p>Sauerstoff unter Druck reagiert mit Öl- und Fettresten in der Anlage explosionsartig. Druckproben macht man <b>nie</b> mit Sauerstoff, auch nicht mit Druckluft (Feuchte und Öl), sondern mit trockenem Stickstoff.</p><div class="aktionen"><button class="primary" data-ok>Andere Flasche holen</button></div>`, x => { x.querySelector('[data-ok]').onclick = gasWahl; }, { blockiert: true });
          return;
        }
        z.gas = g; if (g === 'formiergas') z.minuten += A.formiergasMin;
        druckWahl();
      }), { blockiert: true });

    const psMax = Math.max(...e.schilder.filter(s => !/rohr/i.test(s.name)).map(s => s.ps));
    let p = Math.round(psMax * 0.75);
    const druckWahl = () => overlay(`${kopf}<h1>🔧 Prüfdruck einstellen</h1>
      <p>Höher prüfen zeigt kleine Lecks deutlicher. Aber kein Bauteil darf über seinen zulässigen Druck PS kommen. Die Typenschilder auf der Saugseite:</p>
      <table class="posten">${e.schilder.map(s => `<tr><td>${s.name}</td><td>PS ${s.ps} bar</td></tr>`).join('')}</table>
      <div class="regler"><label>Prüfdruck</label><input type="range" min="2" max="${psMax + 10}" step="0.5" value="${p}" data-p><b data-pw>${zahl(p, 1)} bar</b></div>
      <div class="aktionen"><button class="primary" data-ab>Abdrücken und 24 Stunden halten</button></div>`, el => {
      const r = el.querySelector('[data-p]');
      r.oninput = () => { p = +r.value; el.querySelector('[data-pw]').textContent = `${zahl(p, 1)} bar`; };
      el.querySelector('[data-ab]').onclick = () => {
        klack(2);
        const sv = e.schilder.find(s => /Sicherheitsventil/.test(s.name)).ps;
        z.pTest = p;
        if (p > sv) { toast(`💨 Das Sicherheitsventil bläst bei ${sv} bar ab!`, 'warn'); vibriere(60); }
        else if (p > e.psMin) { toast(`💥 Überlastet: Ein Bauteil ist nur für ${e.psMin} bar zugelassen!`, 'warn'); vibriere(60); }
        halte(Math.min(p, sv));
      };
    }, { blockiert: true });

    const halte = pEff => {
      const h = I.haltezeit(e, pEff);
      z.pEff = pEff; z.halteErgebnis = h;
      let rechner = false;
      const zeichnen = () => overlay(`${kopf}<h1>⏱ 24 Stunden später</h1>
        <div class="raster">
          <div class="meldung"><span>Gestern ${String(8).padStart(2, '0')}:00</span><b>${zahl(h.pStart, 2)} bar</b><span>Rohr ${h.tStart} °C</span></div>
          <div class="meldung"><span>Heute 08:00</span><b>${zahl(h.pEnde, 2)} bar</b><span>Rohr ${h.tEnde} °C</span></div>
        </div>
        <p>Das Manometer zeigt ${h.pEnde < h.pStart ? `<b>${zahl(h.pStart - h.pEnde, 2)} bar weniger</b>` : h.pEnde > h.pStart ? `${zahl(h.pEnde - h.pStart, 2)} bar mehr` : 'keine Änderung'}. Ist das Netz dicht?</p>
        ${rechner ? `<div class="meldung"><b>🧮 Gasgesetz: p/T = konstant (absolut!)</b><span>(${zahl(h.pStart, 2)} + 1,013) bar × (273,15 + ${h.tEnde}) K ÷ (273,15 + ${h.tStart}) K − 1,013 = <b>${zahl(h.erwartet, 2)} bar</b> wären bei dichtem Netz zu erwarten. Gemessen: ${zahl(h.pEnde, 2)} bar.</span></div>` : '<button class="secondary breit" data-rechner>🧮 Temperatur einrechnen</button>'}
        <div class="aktionen"><button class="primary" data-dicht>✔ Dicht – weiter</button><button class="secondary" data-suchen>🔍 Undicht – Leck suchen</button></div>`, el => {
        const rb = el.querySelector('[data-rechner]'); if (rb) rb.onclick = () => { klack(); rechner = true; zeichnen(); };
        el.querySelector('[data-dicht]').onclick = () => { z.entscheidung = 'dicht'; fertig(); };
        el.querySelector('[data-suchen]').onclick = () => { z.entscheidung = 'suchen'; suche(); };
      }, { blockiert: true });
      zeichnen();
    };

    const suche = () => {
      const formier = z.gas === 'formiergas';
      const zeichnen = () => {
        const y = $('overlayKarte').scrollTop;
        overlay(`${kopf}<h1>🔍 Lecksuche</h1>
          <p class="hinweis-klein">Kugelhähne an den Strängen schließen (sie halten dann ihren Druck), eine Stunde warten und am Manometer am Verbund ablesen. Oder Lötstellen einzeln ${formier ? 'mit dem Wasserstoff-Schnüffler absuchen (1 min)' : `mit Lecksuchspray einsprühen (${A.sprayMin} min)`}.</p>
          <div class="meldung"><b>⏱ ${zeitText(z.minuten)} gesucht</b><span>${z.log.length ? z.log.slice(-3).join('<br>') : 'Noch keine Prüfung.'}</span></div>
          ${e.straenge.map((st, i) => `<div class="strang${z.offen === i ? ' offen' : ''}">
            <div class="strang-kopf"><button class="strang-name" data-strang="${i}">${z.offen === i ? '▾' : '▸'} ${st.name}</button>${i === 0 ? '<span class="hinweis-klein">mit Manometer</span>' : `<button class="hahn${z.geschlossen.includes(i) ? ' zu' : ''}" data-hahn="${i}">${z.geschlossen.includes(i) ? '🔒 zu' : '🔓 offen'}</button>`}</div>
            ${z.offen === i ? `<div class="stellen">${st.stellen.map((n, j) => { const k = `${i}-${j}`, g = z.geprueft[k]; return `<button class="stelle${g === 'leck' ? ' leck' : g ? ' ok' : ''}" data-stelle="${k}">${g === 'leck' ? '🫧' : g ? '✓' : formier ? '📡' : '💧'} ${n}</button>`; }).join('')}</div>` : ''}
          </div>`).join('')}
          <div class="aktionen">
            ${z.gefunden ? '<button class="primary" data-loeten>🔥 Nachlöten und nachprüfen</button>' : `<button class="primary" data-halte>⏱ 1 h Halteprüfung (${z.geschlossen.length} Hähne zu)</button><button class="secondary" data-abbruch>Doch dicht – Suche beenden</button>`}
          </div>`, el => {
          el.querySelectorAll('[data-strang]').forEach(b => b.onclick = () => { klack(); z.offen = z.offen === +b.dataset.strang ? null : +b.dataset.strang; zeichnen(); });
          el.querySelectorAll('[data-hahn]').forEach(b => b.onclick = () => { klack(); const i = +b.dataset.hahn; z.geschlossen = z.geschlossen.includes(i) ? z.geschlossen.filter(x => x !== i) : [...z.geschlossen, i]; zeichnen(); });
          el.querySelectorAll('[data-stelle]').forEach(b => b.onclick = () => {
            const k = b.dataset.stelle; if (z.geprueft[k] || z.gefunden) return;
            const [i, j] = k.split('-').map(Number);
            z.minuten += formier ? A.schnueffelMin : A.sprayMin;
            const leck = e.leck && e.leck.s === i && e.leck.j === j;
            z.geprueft[k] = leck ? 'leck' : 'ok';
            if (leck) { z.gefunden = true; vibriere(50); klack(2); z.log.push(`🫧 ${formier ? 'Der Schnüffler piept' : 'Bläschen'} an „${e.straenge[i].stellen[j]}“ (${e.straenge[i].name})!`); }
            else klack();
            zeichnen();
          });
          const h = el.querySelector('[data-halte]');
          if (h) h.onclick = () => {
            klack(); z.minuten += A.halteMin; z.halte++;
            const faellt = I.halteAbschnitt(e, z.geschlossen);
            const dp = faellt ? Math.max(0.02, (z.pEff + 1.013) * e.leck.anteil / 24) : 0;
            const zu = z.geschlossen.length ? z.geschlossen.map(i => e.straenge[i].name).join(', ') : 'keine';
            z.log.push(`Prüfung ${z.halte} (zu: ${zu}): ${faellt ? `<b>Druck fällt</b> um ${zahl(dp, 2)} bar` : 'Druck hält'}`);
            zeichnen();
          };
          const ab = el.querySelector('[data-abbruch]'); if (ab) ab.onclick = () => fertig();
          const l = el.querySelector('[data-loeten]'); if (l) l.onclick = () => { klack(2); z.minuten += A.reparaturMin + A.halteMin; fertig(); };
        }, { blockiert: true });
        $('overlayKarte').scrollTop = y;
      };
      zeichnen();
    };

    const fertig = () => {
      const r = I.bewerteDruckprobe(e, z);
      e.leckUebersehen = r.leckUebersehen;
      e.luftFeuchte = z.gas === 'luft' ? 40 : 0;
      const zeilen = [['Prüfgas', { stickstoff: 'Stickstoff', formiergas: 'Formiergas 95/5', luft: 'Druckluft' }[z.gas], z.gas === 'luft' ? 'schlecht' : 'gut'],
        ['Prüfdruck', `${zahl(z.pTest, 1)} bar (kleinstes PS ${e.psMin} bar)`, z.pTest > e.psMin ? 'schlecht' : z.pTest >= 0.9 * e.psMin ? 'gut' : 'knapp'],
        ['Haltezeit 24 h', `${zahl(z.halteErgebnis.pStart, 2)} → ${zahl(z.halteErgebnis.pEnde, 2)} bar (${z.halteErgebnis.tStart} → ${z.halteErgebnis.tEnde} °C)`],
        ['Ergebnis', e.leck ? (z.gefunden ? `Leck gefunden: ${e.straenge[e.leck.s].stellen[e.leck.j]}, ${e.straenge[e.leck.s].name}` : 'Leck übersehen') : 'dicht', e.leck && !z.gefunden ? 'schlecht' : 'gut']];
      if (z.entscheidung === 'suchen') zeilen.push(['Suchzeit', `${zeitText(z.minuten)}${e.leck ? ` (Ziel ≈ ${zeitText(r.zielMin)})` : ''}`]);
      ibnStationFertig('druckprobe', r, zeilen, ['druckprobe', z.entscheidung === 'suchen' || e.leck ? 'lecksuche' : null]);
    };
    gasWahl();
  }

  // ----- 2 Evakuieren -----
  function ibnVakuum() {
    const { e, I } = ibn, A = G.inbetriebnahme.ANNAHMEN;
    const setup = { pumpe: 'klein', schlauch: 'normal', kerneRaus: false, zweiseitig: false };
    const kopf = '<div class="eyebrow">2 · EVAKUIEREN</div>';
    const wahl = (feld, opts) => `<div class="groessen">${opts.map(([v, t, k]) => `<button class="groesse${setup[feld] === v ? ' aktiv' : ''}" data-f="${feld}" data-v="${v}">${t}<small>${k}</small></button>`).join('')}</div>`;
    const vorbereiten = () => overlay(`${kopf}<h1>🌀 Vakuumpumpe anschließen</h1>
      <p>Luft und Feuchte müssen raus, bevor Kältemittel hineinkommt. Ziel: unter <b>${A.zielMbar} mbar</b> am Vakuummeter an der Anlage, danach ein Haltetest. Wie baust du auf?</p>
      <h2>Pumpe</h2>${wahl('pumpe', [['klein', '2,5 m³/h', 'liegt im Auto'], ['gross', '10 m³/h', '+5 min holen']])}
      <h2>Schläuche</h2>${wahl('schlauch', [['normal', 'Füllschlauch ¼″', '1,5 m'], ['vakuum', 'Vakuumschlauch ⅜″', '1 m, dick']])}
      <h2>Ventileinsätze (Schrader)</h2>${wahl('kerneRaus', [[false, 'drin lassen', 'sofort'], [true, 'ausbauen', `+${A.kerneMin} min`]])}
      <h2>Anschluss</h2>${wahl('zweiseitig', [[false, 'nur Saugseite', 'sofort'], [true, 'Saug- und Hochdruckseite', `+${A.zweiseitigMin} min`]])}
      <div class="aktionen"><button class="primary" data-los>▶ Pumpe starten</button></div>`, el => {
      el.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { klack(); const v = b.dataset.v; setup[b.dataset.f] = v === 'true' ? true : v === 'false' ? false : v; vorbereiten(); });
      el.querySelector('[data-los]').onclick = () => { klack(2); z = I.evakuierStart(e, setup); pumpen(); };
    }, { blockiert: true });

    let z = null, laeuft = false;
    const pw = () => I.pWasser(z.heizAb != null && z.t >= z.heizAb ? A.heizTemp : e.tRaum);
    const chart = cv => {
      const xMax = Math.max(60, Math.ceil(z.t * 1.15 / 30) * 30);
      G.diagramm.zeichneTrend(cv, { x: [0, xMax], y: [0.1, 1100], log: true, xText: 'min', yText: 'mbar',
        marken: [{ y: A.zielMbar, farbe: '#2fd19a', text: `Ziel ${A.zielMbar} mbar` }, { y: pw(), farbe: '#38bfe0', text: `Wasserdampfdruck bei ${z.heizAb != null && z.t >= z.heizAb ? A.heizTemp : e.tRaum} °C` }],
        linien: [{ punkte: z.verlauf, farbe: '#ffd08a', breite: 2.5 }] });
    };
    const pumpen = () => {
      overlay(`${kopf}<h1>🌀 Evakuieren</h1>
        <canvas class="trend"></canvas>
        <div class="raster"><div class="meldung"><span>Vakuummeter</span><b data-p></b></div><div class="meldung"><span>Zeit</span><b data-t></b></div></div>
        <p class="hinweis-klein" data-hinweis></p>
        <div class="aktionen">
          <button class="primary" data-lauf></button>
          <button class="secondary" data-heiz>🔥 Anlage beheizen (Abtauheizungen, Heizlüfter)</button>
          <button class="secondary" data-halt>🔒 Absperren & Haltetest (30 min)</button>
        </div>`, el => {
        const cv = el.querySelector('canvas.trend');
        const anzeigen = () => {
          chart(cv);
          el.querySelector('[data-p]').textContent = `${mbarText(z.p)} mbar`;
          el.querySelector('[data-t]').textContent = zeitText(z.t);
          el.querySelector('[data-lauf]').textContent = laeuft ? '⏸ Pause' : '▶ Pumpen';
          const h = el.querySelector('[data-heiz]'); h.disabled = z.heizAb != null; if (z.heizAb != null) h.textContent = z.t < z.heizAb ? '🔥 Heizung wird aufgebaut …' : `🔥 Anlage auf ${A.heizTemp} °C beheizt`;
          el.querySelector('[data-hinweis]').textContent = z.p <= A.zielMbar ? '✓ Ziel erreicht. Jetzt absperren und prüfen, ob der Druck stehen bleibt.' : Math.abs(z.p - pw()) / pw() < 0.03 ? 'Der Druck bleibt stehen …' : '';
        };
        const takt = () => {
          I.evakuiere(e, z, 5);
          if (z.t > 24 * 60) { stopTakt(); laeuft = false; z.fehler.push('Nach 24 Stunden abgebrochen. Die Ausrüstung war zu schwach.'); return fertig(); }
          anzeigen();
        };
        el.querySelector('[data-lauf]').onclick = () => { klack(); laeuft = !laeuft; stopTakt(); if (laeuft) ibnTakt = setInterval(takt, 110); anzeigen(); };
        el.querySelector('[data-heiz]').onclick = () => { klack(); I.heizen(z); anzeigen(); };
        el.querySelector('[data-halt]').onclick = () => { klack(2); stopTakt(); laeuft = false; haltetest(); };
        anzeigen();
      }, { blockiert: true });
    };
    const haltetest = () => {
      const t = I.haltetest(e, z);
      overlay(`${kopf}<h1>🔒 Haltetest</h1>
        <p>Pumpe abgesperrt bei <b>${mbarText(t.p0)} mbar</b>. Nach 30 Minuten zeigt das Vakuummeter <b>${mbarText(t.pEnde)} mbar</b>.</p>
        <canvas class="trend"></canvas>
        <div class="aktionen">
          <button class="primary" data-w="fertig">✔ Trocken und dicht – befüllen</button>
          <button class="secondary" data-w="weiter">💧 Feuchte – weiter evakuieren</button>
          <button class="secondary" data-w="nachziehen">🔧 Schlauchanschlüsse nachziehen</button>
          <button class="secondary" data-w="leck">🔍 Anlage undicht – Leck suchen</button>
        </div>`, el => {
        const yMax = Math.max(2, t.pEnde * 1.2, A.zielMbar * 2.2);
        G.diagramm.zeichneTrend(el.querySelector('canvas.trend'), { x: [0, 30], y: [0, Math.ceil(yMax)], xText: 'min', yText: 'mbar',
          marken: [{ y: t.p0 + A.anstiegGrenze, farbe: '#f0a634', text: '+1 mbar' }], linien: [{ punkte: t.verlauf, farbe: '#ffd08a', breite: 2.5 }] });
        el.querySelectorAll('[data-w]').forEach(b => b.onclick = () => {
          const r = I.entscheideVakuum(e, z, t, b.dataset.w);
          toast(r.text, r.ok ? '' : 'warn', null); klack();
          if (r.fertig) fertig(); else pumpen();
        });
      }, { blockiert: true });
    };
    const fertig = () => {
      const r = I.bewerteVakuum(e, z);
      ibnStationFertig('vakuum', r, [
        ['Ausrüstung', `${setup.pumpe === 'gross' ? '10' : '2,5'} m³/h · ${setup.schlauch === 'vakuum' ? '⅜″' : '¼″'} · Einsätze ${setup.kerneRaus ? 'ausgebaut' : 'drin'} · ${setup.zweiseitig ? 'beidseitig' : 'einseitig'}`],
        ['Dauer', `${zeitText(r.minuten)} (Ziel ≈ ${zeitText(r.zielMin)})`, r.minuten <= r.zielMin * 1.2 ? 'gut' : 'knapp'],
        ['Haltetests', `${z.haltetests}`],
        ['Freies Wasser in der Anlage', e.wasserFrei + (e.luftFeuchte || 0) > 0 ? `${e.wasserFrei + (e.luftFeuchte || 0)} g${e.luftFeuchte ? ' (davon 40 g aus der Druckluft)' : ''}` : 'keins']
      ], ['evakuieren', 'feuchte']);
    };
    vorbereiten();
  }

  // ----- 3 Befüllen -----
  function ibnFuellung() {
    const { e, I } = ibn, A = G.inbetriebnahme.ANNAHMEN;
    const z = I.fuellStart(e), log = [];
    let phase = 'fluessig', anschluss = 'fluessig';
    const co2 = e.medium === 'R744', name = G.KAELTEMITTEL && G.KAELTEMITTEL[e.medium] ? G.KAELTEMITTEL[e.medium].name : e.medium;
    const kopf = '<div class="eyebrow">3 · BEFÜLLEN</div>';
    const zeichnen = () => {
      const y = $('overlayKarte').scrollTop;
      const p = I.druckStillstand(e, z), L = z.anzeige;
      overlay(`${kopf}<h1>🧴 ${name} einfüllen</h1>
        <div class="meldung"><b>Planungswert ≈ ${e.fuellPlan} kg</b><span>Schätzung des Planungsbüros (±15 %). Der Sammler fasst ${e.sammlerKg} kg. Ziel: Sammlerstand <b>${A.sammlerZiel[0]}–${A.sammlerZiel[1]} %</b> im Betrieb.${co2 ? ' Achte auf den Druck: CO₂ hat einen Tripelpunkt.' : e.medium === 'R448A' ? ' R448A ist ein Gemisch mit Temperaturgleit.' : ''}</span></div>
        <div class="raster">
          <div class="meldung"><span>⚖️ Waage</span><b>${zahl(z.kg, 0)} kg</b></div>
          <div class="meldung"><span>⏱ Zeit</span><b>${zeitText(z.t)}</b></div>
          <div class="meldung"><span>${z.laeuft ? '🛢️ Sammlerstand (Anzeige)' : '🔘 Druck im Stillstand'}</span><b>${z.laeuft ? `${zahl(L, 0)} %` : `${zahl(p, 1)} bar abs.`}</b>${z.laeuft ? `<div class="balken sammler"><i style="width:${Math.round(L)}%"></i></div>` : ''}</div>
          <div class="meldung"><span>👁 Schauglas</span><b>${!z.laeuft ? '–' : L < 10 ? '🫧 Blasen' : 'klar'}</b></div>
        </div>
        <div class="fb-bericht" data-fbf></div>
        <h2>Flasche</h2><div class="groessen"><button class="groesse${phase === 'gas' ? ' aktiv' : ''}" data-ph="gas">gasförmig<small>Ventil oben, langsam</small></button><button class="groesse${phase === 'fluessig' ? ' aktiv' : ''}" data-ph="fluessig">flüssig<small>Steigrohr, schnell</small></button></div>
        <h2>Anschluss</h2><div class="groessen"><button class="groesse${anschluss === 'fluessig' ? ' aktiv' : ''}" data-an="fluessig">Sammler / Flüssigkeitsseite</button><button class="groesse${anschluss === 'saug' ? ' aktiv' : ''}" data-an="saug">Saugseite</button></div>
        <div class="raster" style="margin-top:8px">
          <button class="secondary" data-kg="1">+1 kg</button><button class="secondary" data-kg="5">+5 kg</button>
          <button class="secondary" data-kg="-2">−2 kg absaugen</button><button class="secondary" data-warte>⏱ 5 min warten</button>
        </div>
        <div class="meldung"><span>${log.slice(-3).join('<br>') || 'Anlage evakuiert, Waage tariert.'}</span></div>
        <div class="aktionen">${z.laeuft ? '' : '<button class="primary" data-start>▶ Verbund starten</button>'}<button class="${z.laeuft ? 'primary' : 'secondary'}" data-fertig>✔ Füllung abschließen</button></div>`, el => {
        fuellFliessbild(el.querySelector('[data-fbf]'), e, z, p, phase, anschluss, log);
        el.querySelectorAll('[data-ph]').forEach(b => b.onclick = () => { klack(); phase = b.dataset.ph; zeichnen(); });
        el.querySelectorAll('[data-an]').forEach(b => b.onclick = () => { klack(); anschluss = b.dataset.an; zeichnen(); });
        el.querySelectorAll('[data-kg]').forEach(b => b.onclick = () => {
          klack(); const kg = +b.dataset.kg;
          const r = I.fuelle(e, z, { phase, anschluss, kg: phase === 'gas' && kg > 0 ? Math.min(kg, 1) : kg });
          (r.meld || []).forEach(m => log.push(m));
          if (r.meld && r.meld.length && /❄️|⚗️|🔨/.test(r.meld[0])) { vibriere(80); toast(r.meld[0].slice(0, 60) + ' …', 'warn'); }
          zeichnen();
        });
        el.querySelector('[data-warte]').onclick = () => { klack(); I.warte(e, z); zeichnen(); };
        const s = el.querySelector('[data-start]');
        if (s) s.onclick = () => { klack(2); const r = I.starte(e, z); log.push(r.meld); if (!r.ok) toast(r.meld, 'warn'); zeichnen(); };
        el.querySelector('[data-fertig]').onclick = () => {
          if (!z.laeuft) return bestaetige('Ohne Probelauf abschließen?', 'Ob die Füllmenge passt, zeigt erst der laufende Verbund.', fertig, zeichnen);
          fertig();
        };
      }, { blockiert: true });
      $('overlayKarte').scrollTop = y;
    };
    const fertig = () => {
      const r = I.bewerteFuellung(e, z), f = I.fgasPflichten(e, z.kg);
      ibn.daten.fuellung = { kg: z.kg, ...f };
      ibnStationFertig('fuellung', r, [
        ['Füllmenge', `${zahl(z.kg, 0)} kg ${name}`],
        ['Sammlerstand im Betrieb', `${zahl(r.sammler, 0)} %`, r.sammler >= A.sammlerZiel[0] && r.sammler <= A.sammlerZiel[1] ? 'gut' : 'schlecht'],
        ['Bewertung', r.text],
        ['Dauer', `${zeitText(z.t)} (Ziel ≈ ${zeitText(r.zielMin)})`],
        ['CO₂-Äquivalent', `${zahl(f.tCO2e, 1)} t (GWP ${f.gwp})`],
        ['Dichtheitskontrolle', f.intervall ? `alle ${f.intervall} Monate (F-Gase-Verordnung)` : co2 ? 'keine F-Gas-Pflicht (natürliches Kältemittel)' : 'nicht nötig']
      ], [co2 ? 'tripelpunkt' : e.medium === 'R448A' ? 'zeotrop' : null, 'sammler']);
    };
    zeichnen();
  }

  /** Fließbild beim Befüllen: Stillstand mit Ausgleichsdruck, nach dem Start Betriebsdrücke, Sammlerstand und Schauglas */
  function fuellFliessbild(box, e, z, pStill, phase, anschluss, log) {
    if (!box || !G.fliessbild) return;
    try {
      const KP = G.kpModell || (G.kpModell = G.kreisprozess.erstelle(root.RohrKreisprozessDaten)), booster = e.art === 'booster';
      const ks = e.straenge.slice(1, 5).map(s => s.name);
      const cfg = { art: booster ? 'booster' : 'verbund', medium: e.medium, verdichter: e.regel.stufen.map(st => ({ name: st.id, fu: st.fu })), kuehlstellen: ks, kompakt: true };
      const fb = G.fliessbild.erstelle(box, cfg), L = z.anzeige, tSet = e.kreis === 'TK' ? -22 : 2;
      let w;
      if (z.laeuft) {
        const a = e.auftrag, te = e.teV;
        const pr = booster ? KP.booster({ teMT: a.teMT, teMTk: a.teMT + a.dtMT, teLT: a.teLT, teLTk: a.teLT + a.dtLT, qMT: a.qTag, qLT: a.qLT, tAussen: e.tRaum })
          : KP.verbund(e.medium, { teVerbund: te, teKuehlstelle: te + e.dT, tAussen: e.tRaum });
        const duenn = L < 10;   // zu wenig Füllung: Gas in der Flüssigkeitsleitung, Kühlstellen hungern
        w = { verdichter: cfg.verdichter.map((v, i) => ({ an: i < Math.max(1, Math.ceil(cfg.verdichter.length / 2)), hz: v.fu ? 40 : 50 })),
          p0: KP.pSat(e.medium, te - (duenn ? 4 : 0)) - 1.013, t0: te - (duenn ? 4 : 0), pc: pr.pHD - 1.013, tc: booster ? (pr.transkritisch ? null : pr.tKond) : pr.tc, pm: booster ? 34 : null,
          hpv: booster ? 45 : null, fgbv: booster ? 25 : null, sammler: L, schauglas: duenn ? 'blasen' : 'klar', mRel: 0.8, luefter: 0.5,
          kuehlstellen: ks.map(() => ({ T: tSet + (duenn ? 6 : 1.5), soll: tSet, offen: true, eev: duenn ? 100 : 55, uh: duenn ? 14 : 6 })) };
      } else {
        const fl = Math.max(0, z.kg - z.kgGas);
        w = { verdichter: cfg.verdichter.map(() => ({ an: false })), p0: pStill - 1.013, t0: null, pc: pStill - 1.013, tc: null, pm: booster ? pStill - 1.013 : null,
          sammler: Math.min(100, fl / e.sammlerKg * 60), mRel: 0, luefter: 0, kuehlstellen: ks.map(() => ({ T: e.tRaum, soll: tSet, offen: false })),
          alarm: e.medium === 'R744' && pStill < G.inbetriebnahme.ANNAHMEN.tripelBar && phase === 'fluessig' ? '⚠ unter 5,2 bar – Tripelpunkt!' : '' };
      }
      w.flasche = { anschluss, phase, text: `${zahl(z.kg, 0)} kg` };
      w.q0 = null; w.uhr = `Befüllen · ${zeitText(z.t)} · ${z.laeuft ? 'Verbund läuft' : 'Stillstand'}`;
      if (/Trockeneis|🔨|zeotrop/.test(log[log.length - 1] || '')) w.alarm = log[log.length - 1].slice(0, 2) + ' Störung beim Füllen';
      fb.setze(w);
    } catch (err) { box.remove(); }
  }

  // ----- 4 Einregeln -----
  function ibnEinregeln() {
    const { e, I } = ibn;
    overlay('<div class="eyebrow">4 · EINREGELN</div><h1>🎛️ Planungsbüro rechnet …</h1><p>Es probiert die Reglereinstellungen durch, damit du ein Ziel hast.</p>', null, { blockiert: true });
    setTimeout(() => {
      const refS = ibn.refSaug || (ibn.refSaug = I.saugdruckReferenz(e));
      const refU = ibn.refUeber || (ibn.refUeber = I.ueberhitzungReferenz(e));
      const booster = e.art === 'booster', hatFU = e.regel.stufen.some(s => s.fu);
      const ps = I.werkseinstellung(e), pu = { sp: 6, kp: 12, tn: 15, kap: e.ventilKap }, hd = [90, 90, 90];
      const prk = { ...I.RK.werk[booster ? 'booster' : 'verbund'] }, refRK = ibn.refRK || (ibn.refRK = I.rueckkuehlungReferenz(e));
      const rkBewertung = () => I.bewerteRueckkuehlung(e, prk, refRK);
      const best = { saug: null, ueber: null };
      let tab = 'saug', letzteS = null, letzteU = null, hdWahl = 0;
      const live = { tempo: 900, pause: false, sim: null };
      const leitstandHtml = m => `<div class="leitstand"><div class="eyebrow">🖥️ LEITSTAND · LIVE</div>
        <div data-fb></div>
        <div class="live-leiste"><button class="chip" data-pause>${live.pause ? '▶' : '⏸'}</button>${(m === 'saug' ? [[300, '×300'], [900, '×900'], [3600, '×3600']] : [[10, '×10'], [30, '×30'], [90, '×90']]).map(([t, n]) => `<button class="chip${live.tempo === t ? ' aktiv' : ''}" data-tempo="${t}">${n}</button>`).join('')}<button class="chip" data-neustart>↺</button></div>
        <div class="live-werte" data-livewerte></div>
        <canvas class="trend live"></canvas>
        <p class="hinweis-klein">Stell die Regler unten direkt im laufenden Betrieb um und beobachte, wie die Anlage reagiert. Bewertet wird der ${m === 'saug' ? '24-Stunden' : '2-Stunden'}-Probelauf.</p></div>`;
      const tabs = [['saug', '🧭 Saugdruck'], ['ueber', '🌡️ Überhitzung'], ...(booster ? [['hd', '📈 Hochdruck']] : []), ['rk', booster ? '🌀 Gaskühler & MD' : '🌀 Lüfter']];
      const stepper = (obj, key, titel, schritt, min, max, einheit, n = 1) => `<div class="stepper"><span>${titel}</span><button data-s="${key}" data-d="${-schritt}" ${obj[key] <= min ? 'disabled' : ''}>−</button><b>${zahl(obj[key], n)} ${einheit}</b><button data-s="${key}" data-d="${schritt}" ${obj[key] >= max ? 'disabled' : ''}>+</button></div>`;
      const grenzen = { saug: { sp: [e.teV - 6, e.teV + 6], nz: [0.5, 4], delay: [10, 300], kp: [5, 100], tn: [10, 600] }, ueber: { sp: [1, 12], kp: [0.5, 20], tn: [10, 300] }, rk: { dT: [2, 15], tcMin: [20, 35], pMD: [28, 44] } };
      const punkteSaug = r => I.bewerteSaugdruck(r, refS), punkteUeber = r => I.bewerteUeberhitzung(r, refU);
      const hdBewertung = () => booster ? I.bewerteHochdruck(e, hd) : null;
      const gesamtPunkte = () => {
        const s = best.saug != null ? best.saug : punkteSaug(I.saugdruckSim(e, ps));
        const u = best.ueber != null ? best.ueber : punkteUeber(I.ueberhitzungSim(e, pu));
        const h = booster ? hdBewertung().wert : null, rk = rkBewertung().wert;
        const l = [s, u, ...(booster ? [h] : []), rk];
        return { s, u, h, rk, punkte: Math.round(l.reduce((a, b) => a + b, 0) / l.length) };
      };
      const zeichnen = () => {
        const y = $('overlayKarte').scrollTop;
        let inhalt = '';
        if (tab === 'saug') {
          inhalt = `${leitstandHtml('saug')}<p class="hinweis-klein">Der Verbundregler hält den Saugdruck (als Verdampfungstemperatur t₀). Außerhalb der neutralen Zone schaltet er nach der Verzögerung eine Stufe zu oder ab${hatFU ? ', dazwischen regelt der Frequenzumrichter per PI-Regler' : ''}. Höherer Sollwert spart Strom, aber die Kühlstellen müssen ihre Temperatur halten.</p>
            ${stepper(ps, 'sp', 'Sollwert t₀', 0.5, ...grenzen.saug.sp, '°C')}${stepper(ps, 'nz', 'Neutrale Zone ±', 0.5, ...grenzen.saug.nz, 'K')}${stepper(ps, 'delay', 'Stufenverzögerung', 10, ...grenzen.saug.delay, 's', 0)}
            ${hatFU ? `${stepper(ps, 'kp', 'FU Verstärkung Kp', 5, ...grenzen.saug.kp, '%/K', 0)}${stepper(ps, 'tn', 'FU Nachstellzeit Tn', 10, ...grenzen.saug.tn, 's', 0)}` : '<p class="hinweis-klein">Kein Frequenzumrichter: nur Stufenschaltung.</p>'}
            <div class="ventilwahl"><span>Abtauplan (${e.regel.gruppen.length} Kühlstellen, je ${zahl(G.inbetriebnahme.ANNAHMEN.abtauDauerH * 60, 0)} min elektrisch, alle 12 h)</span>
              <div class="raster4 raster5">${G.inbetriebnahme.ANNAHMEN.abtauStaffel.map(st => `<button class="chip${ps.staffel === st ? ' aktiv' : ''}" data-staffel="${st}">${st === 0 ? 'alle 1:00' : `+${st} h`}</button>`).join('')}</div>
              <small>Werkseinstellung: alle Kühlstellen tauen gleichzeitig ab. Dann laufen alle Heizstäbe zusammen, danach ziehen alle Möbel gleichzeitig herunter – eine teure Lastspitze für den Leistungspreis. Gestaffelt: je Kühlstelle um die gewählte Zeit versetzt.</small></div>
            <button class="primary breit" data-lauf>▶ 24-Stunden-Probelauf</button>
            ${letzteS ? `<canvas class="trend"></canvas><p class="hinweis-klein">Gelb: t₀ · Band: neutrale Zone · Grün (rechte Achse): laufende Verdichter</p>
            <dl class="werte">
              <dt>Strom</dt><dd>${zahl(letzteS.energie, 0)} kWh/Tag</dd>
              <dt>Verdichterstarts</dt><dd class="${letzteS.startsMaxH > 8 ? 'schlecht' : 'gut'}">${letzteS.starts.reduce((a, b) => a + b, 0)} · max. ${letzteS.startsMaxH} /h (Grenze 8)</dd>
              <dt>Ware zu warm</dt><dd class="${letzteS.ware > 0.5 ? 'schlecht' : 'gut'}">${zahl(letzteS.ware, 1)} K·h</dd>
              <dt>Niederdruckstörungen</dt><dd class="${letzteS.lp ? 'schlecht' : 'gut'}">${letzteS.lp}</dd>
              <dt>Lastspitze (15-min-Mittel)</dt><dd class="${letzteS.spitze > refS.ergebnis.spitze * 1.3 ? 'schlecht' : letzteS.spitze > refS.ergebnis.spitze * 1.1 ? 'knapp' : 'gut'}">${zahl(letzteS.spitze, 1)} kW · Abtau ${letzteS.gruppenAbtau.map(h => h + ':00').join(' ')}</dd>
              <dt>Regelabweichung (RMS)</dt><dd>${zahl(letzteS.rms, 2)} K</dd>
              <dt>Betriebskosten</dt><dd><b>${eur(Math.round(letzteS.kosten))} /Tag</b></dd>
              <dt>Ziel (Planungsbüro)</dt><dd>≈ ${eur(Math.round(refS.ergebnis.kosten))} /Tag</dd>
              <dt>Punkte (bester Lauf)</dt><dd>${punkteSaug(letzteS)} (${best.saug})</dd>
            </dl>` : '<p class="hinweis-klein">Werkseinstellung des Reglers – passt selten. Starte einen Probelauf.</p>'}`;
        } else if (tab === 'ueber') {
          inhalt = `${leitstandHtml('ueber')}<p class="hinweis-klein">Das elektronische Expansionsventil einer Kühlstelle hält die Überhitzung am Verdampferaustritt. Wenig Überhitzung nutzt den Verdampfer besser aus. Unter der minimalen stabilen Überhitzung wird das Signal unruhig, dann droht Flüssigkeit am Verdichter.</p>
            <div class="ventilwahl"><span>Expansionsventil (Kapazität / Verdampferleistung)</span>
              <div class="raster4">${G.inbetriebnahme.ANNAHMEN.ventilKap.map(k => `<button class="chip${pu.kap === k ? ' aktiv' : ''}" data-kap="${k}">${k} %${k === e.ventilKap ? ' ⚙' : ''}</button>`).join('')}</div>
              <small>⚙ = eingebaut. Zu klein: am Abtauende fährt das Ventil an den Anschlag, die Überhitzung läuft weg. Zu groß: bei Teillast arbeitet es dicht am Sitz und pendelt.${pu.kap !== e.ventilKap ? ` Tausch: ${eur(380)} Material, wird mit dem Kunden abgerechnet.` : ''}</small></div>
            ${stepper(pu, 'sp', 'Sollwert Überhitzung', 0.5, ...grenzen.ueber.sp, 'K')}${stepper(pu, 'kp', 'Verstärkung Kp', 0.5, ...grenzen.ueber.kp, '%/K')}${stepper(pu, 'tn', 'Nachstellzeit Tn', 10, ...grenzen.ueber.tn, 's', 0)}
            <button class="primary breit" data-lauf>▶ 2-Stunden-Probelauf (mit Abtauende)</button>
            ${letzteU ? `<canvas class="trend"></canvas><p class="hinweis-klein">Gelb: Überhitzung · Grün (rechte Achse): Ventilöffnung</p>
            <dl class="werte">
              <dt>Mittlere Überhitzung</dt><dd>${zahl(letzteU.mittel, 1)} K</dd>
              <dt>Schwankung (σ)</dt><dd class="${letzteU.std > 1.5 ? 'knapp' : 'gut'}">${zahl(letzteU.std, 2)} K</dd>
              <dt>Flüssigkeit am Austritt</dt><dd class="${letzteU.nassEreignisse ? 'schlecht' : 'gut'}">${letzteU.nassEreignisse}× (${zahl(letzteU.nass, 0)} s)</dd>
              <dt>Ventil dicht am Sitz (&lt; 15 %)</dt><dd class="${letzteU.sitzAnteil > 0.1 ? 'schlecht' : letzteU.sitzAnteil > 0.05 ? 'knapp' : 'gut'}">${zahl(letzteU.sitzAnteil * 100, 0)} % der Zeit</dd>
              <dt>Ventil am Anschlag (100 %)</dt><dd class="${letzteU.anschlagAnteil > 0.1 ? 'schlecht' : letzteU.anschlagAnteil > 0.05 ? 'knapp' : 'gut'}">${zahl(letzteU.anschlagAnteil * 100, 0)} % der Zeit</dd>
              <dt>Punkte (bester Lauf)</dt><dd>${punkteUeber(letzteU)} (${best.ueber})</dd>
            </dl>` : '<p class="hinweis-klein">Werkseinstellung: 6 K, Kp 12 %/K, Tn 15 s. Der Probelauf enthält ein Abtauende (Volllast) und ab Minute 85 den Ladenschluss mit Nachtrollos (Teillast).</p>'}`;
        } else if (tab === 'rk') {
          const b = rkBewertung(), A2 = I.RK;
          const prob = { eev: 'EEV: zu wenig Δp', hpv: 'HD-Ventil: zu wenig Δp' };
          inhalt = `<p class="hinweis-klein">${booster
            ? `Die Gaskühler-Lüfter halten den Austritt einen Abstand über der Außenluft. Kleiner Abstand senkt den Hochdruck, aber Lüfterleistung wächst mit der Drehzahl hoch drei. Der <b>Mitteldruck</b> im Sammler ist der zweite Hebel: höher entlastet den Parallelverdichter, braucht aber Abstand zum Sicherheitsventil (${A2.sicherheitsventil} bar) und im Winter genug Druckgefälle am Hochdruckventil (≥ ${A2.dpHPV} bar). Die MT-Expansionsventile brauchen ≥ ${A2.dpEEV} bar über dem Saugdruck.`
            : `Die Verflüssiger-Lüfter halten die Verflüssigung einen Abstand über der Außenluft. Kleiner Abstand senkt den Verflüssigungsdruck und spart Verdichterstrom, aber Lüfterleistung wächst mit der Drehzahl hoch drei. Im Winter begrenzt der <b>Mindest-Verflüssigungsdruck</b>: Die Expansionsventile brauchen ≥ ${A2.dpEEV} bar Druckgefälle, sonst hungern die Kühlstellen.`}</p>
            ${stepper(prk, 'dT', booster ? 'Abstand Gaskühler' : 'Abstand Verflüssigung', 1, ...grenzen.rk.dT, 'K', 0)}
            ${booster ? stepper(prk, 'pMD', 'Mitteldruck Sammler', 1, ...grenzen.rk.pMD, 'bar', 0) : stepper(prk, 'tcMin', 'Mindest-Verflüssigung', 1, ...grenzen.rk.tcMin, '°C', 0)}
            <table class="posten rk"><tr><td><b>Außen</b></td><td><b>Verdichter</b></td><td><b>Lüfter</b></td><td><b>Hochdruck</b></td></tr>
              ${b.punkte.map(x => `<tr class="${x.probleme.length ? 'schlecht' : ''}"><td>${x.ta} °C · ${zahl(x.h, 0)} h</td><td>${zahl(x.pel, 1)} kW</td><td>${zahl(x.luefter, 2)} kW</td><td>${zahl(x.pHD, 1)} bar${x.probleme.length ? `<br><small class="minus">${x.probleme.map(q => prob[q]).join(', ')}</small>` : ''}</td></tr>`).join('')}</table>
            <dl class="werte">
              <dt>Strom Verdichter + Lüfter</dt><dd>${zahl(b.energie / 1000, 1)} MWh/Jahr</dd>
              <dt>Ziel (Planungsbüro)</dt><dd>≈ ${zahl(refRK.energie / 1000, 1)} MWh/Jahr</dd>
              ${b.svProblem ? `<dt>Sicherheitsventil</dt><dd class="schlecht">Mitteldruck zu nah an ${A2.sicherheitsventil} bar – es bläst ab</dd>` : ''}
              ${b.mangelH > 0 ? `<dt>Kühlstellen unterversorgt</dt><dd class="schlecht">${zahl(b.mangelH, 0)} h/Jahr</dd>` : ''}
              <dt>Punkte</dt><dd>${b.wert}</dd></dl>`;
        } else {
          const b = hdBewertung(), pkt = b.punkte[hdWahl];
          inhalt = `<p class="hinweis-klein">Über dem kritischen Punkt (31 °C) gibt es keine Verflüssigung mehr. Hochdruck und Gaskühleraustritt sind unabhängig, und der Regler braucht eine Kennlinie: Welcher Hochdruck bei welcher Austrittstemperatur? Zu niedrig bricht die Kälteleistung ein, zu hoch kostet Verdichterarbeit.</p>
            ${b.punkte.map((x, i) => `<div class="stepper${i === hdWahl ? ' aktiv' : ''}" data-hdw="${i}"><span>Gaskühler ${x.tGK} °C</span><button data-hd="${i}" data-d="-1" ${hd[i] <= 74 ? 'disabled' : ''}>−</button><b>${hd[i]} bar</b><button data-hd="${i}" data-d="1" ${hd[i] >= 120 ? 'disabled' : ''}>+</button><small>COP ${zahl(x.cop, 2)}</small></div>`).join('')}
            <canvas class="logph"></canvas>
            <dl class="werte"><dt>Gaskühler ${pkt.tGK} °C, ${pkt.p} bar</dt><dd>COP ${zahl(pkt.cop, 2)} · Flashgas ${zahl(pkt.prozess.flash * 100, 0)} %</dd>
              <dt>Punkte Kennlinie</dt><dd>${b.wert}</dd></dl>`;
        }
        const g = gesamtPunkte();
        const energie = ibn.quelle && ibn.quelle.bereitschaft;
        overlay(`<div class="eyebrow">${energie ? `⚡ ENERGIE-CHECK · ${btAnlage().name.toUpperCase()}` : '4 · EINREGELN'} · ${g.punkte} PUNKTE</div><h1>${energie ? '⚡ Energie-Check' : '🎛️ Einregeln'}</h1>
          ${energie ? '<div class="meldung bt-ereignis effizienz"><b>Der Betreiber will Strom sparen</b><span>Saugdruck so hoch wie die Kühlstellen erlauben, Überhitzung knapp über der MSS, das Expansionsventil passend zur Last. Ab 75 Punkten (Note 2) gibt es Rangpunkte, die Bereitschafts-Serie hält ab Note 4.</span></div>' : ''}
          <div class="groessen tabs">${tabs.map(([k, t]) => `<button class="groesse${tab === k ? ' aktiv' : ''}" data-tab="${k}">${t}</button>`).join('')}</div>
          ${inhalt}
          <div class="aktionen"><button class="secondary" data-fertig>✔ Einregeln abschließen</button></div>`, el => {
          el.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => {
            klack(); const neu = b.dataset.tab;
            if (neu !== tab) { live.sim = null; live.tempo = neu === 'saug' ? 900 : 30; }
            tab = neu; zeichnen();
          });
          if (tab === 'saug' || tab === 'ueber') leitstandStarten(el.querySelector('.leitstand'), e, tab, tab === 'saug' ? ps : pu, live); else stopTakt();
          el.querySelectorAll('[data-s]').forEach(b => b.onclick = () => {
            klack(); const o = tab === 'saug' ? ps : tab === 'rk' ? prk : pu, k = b.dataset.s, [mi, ma] = grenzen[tab][k];
            o[k] = Math.round(Math.min(ma, Math.max(mi, o[k] + +b.dataset.d)) * 10) / 10; zeichnen();
          });
          el.querySelectorAll('[data-hd]').forEach(b => b.onclick = ev => { ev.stopPropagation(); klack(); const i = +b.dataset.hd; hd[i] = Math.min(120, Math.max(74, hd[i] + +b.dataset.d)); hdWahl = i; zeichnen(); });
          el.querySelectorAll('[data-kap]').forEach(b => b.onclick = () => { klack(); pu.kap = +b.dataset.kap; zeichnen(); });
          el.querySelectorAll('[data-staffel]').forEach(b => b.onclick = () => { klack(); ps.staffel = +b.dataset.staffel; zeichnen(); });
          el.querySelectorAll('[data-hdw]').forEach(b => b.onclick = () => { hdWahl = +b.dataset.hdw; zeichnen(); });
          const l = el.querySelector('[data-lauf]');
          if (l) l.onclick = () => {
            klack(2);
            if (tab === 'saug') { letzteS = I.saugdruckSim(e, { ...ps }); best.saug = Math.max(best.saug ?? 0, punkteSaug(letzteS)); }
            else { letzteU = I.ueberhitzungSim(e, { ...pu }); best.ueber = Math.max(best.ueber ?? 0, punkteUeber(letzteU)); }
            zeichnen();
          };
          const cv = el.querySelector('canvas.trend:not(.live)');
          if (cv && tab === 'saug' && letzteS) {
            const v = letzteS.verlauf, par = letzteS.par;
            G.diagramm.zeichneTrend(cv, { x: [0, 24], y: [par.sp - 6, par.sp + 6], xText: 'h', yText: '°C',
              baender: [{ y0: par.sp - par.nz, y1: par.sp + par.nz, farbe: 'rgba(47,209,154,.12)' }],
              linien: [{ punkte: v.map(p => [p[0], p[1]]), farbe: '#ffd08a', breite: 1.5 }],
              y2: { bereich: [0, e.regel.stufen.length + 1], text: '', linien: [{ punkte: v.map(p => [p[0], p[2]]), farbe: 'rgba(47,209,154,.8)', breite: 1.5, stufe: true }] } });
          }
          if (cv && tab === 'ueber' && letzteU) {
            const v = letzteU.verlauf;
            G.diagramm.zeichneTrend(cv, { x: [0, 120], y: [0, 14], xText: 'min', yText: 'K', marken: [{ y: letzteU.par.sp, farbe: '#2fd19a', text: 'Sollwert' }],
              linien: [{ punkte: v.map(p => [p[0], p[1]]), farbe: '#ffd08a', breite: 1.5 }],
              y2: { bereich: [0, 100], text: '%', linien: [{ punkte: v.map(p => [p[0], p[2]]), farbe: 'rgba(47,209,154,.6)', breite: 1 }] } });
          }
          const lp = el.querySelector('canvas.logph');
          if (lp) { const KP = G.kpModell, pr = hdBewertung().punkte[hdWahl].prozess; G.diagramm.zeichne(lp, { glocke: KP.glocke('R744'), kritisch: KP.kritisch('R744'), prozess: pr }); }
          el.querySelector('[data-fertig]').onclick = () => {
            const gp = gesamtPunkte();
            ibn.daten.einregeln = { ps: { ...ps }, pu: { ...pu }, hd: hd.slice(), rk: { ...prk }, ...gp };
            ibnStationFertig('einregeln', { punkte: gp.punkte, fehler: [] }, [
              ['Saugdruckregelung', `${gp.s} Punkte · t₀ ${zahl(ps.sp, 1)} °C ±${zahl(ps.nz, 1)} K, ${ps.delay} s${hatFU ? `, Kp ${ps.kp}, Tn ${ps.tn} s` : ''}, Abtau ${ps.staffel ? `+${ps.staffel} h` : 'gleichzeitig'}`, gp.s >= 85 ? 'gut' : gp.s >= 50 ? 'knapp' : 'schlecht'],
              ['Überhitzung', `${gp.u} Punkte · Ventil ${pu.kap} %${pu.kap !== e.ventilKap ? ' (getauscht)' : ''}, ${zahl(pu.sp, 1)} K, Kp ${zahl(pu.kp, 1)}, Tn ${pu.tn} s`, gp.u >= 85 ? 'gut' : gp.u >= 50 ? 'knapp' : 'schlecht'],
              ...(booster ? [['Hochdruck-Kennlinie', `${gp.h} Punkte · ${hd.join(' / ')} bar`, gp.h >= 85 ? 'gut' : gp.h >= 50 ? 'knapp' : 'schlecht']] : []),
              [booster ? 'Gaskühler & Mitteldruck' : 'Lüfterregelung', `${gp.rk} Punkte · Abstand ${prk.dT} K, ${booster ? `Mitteldruck ${prk.pMD} bar` : `min. ${prk.tcMin} °C`}`, gp.rk >= 85 ? 'gut' : gp.rk >= 50 ? 'knapp' : 'schlecht'],
              ['Planungsbüro Saugdruck', `t₀ ${zahl(refS.par.sp, 1)} °C ±${zahl(refS.par.nz, 1)} K, ${refS.par.delay} s${hatFU ? `, Kp ${refS.par.kp}, Tn ${refS.par.tn} s` : ''}`],
              ['Planungsbüro Überhitzung', `Ventil ${refU.par.kap} %, ${zahl(refU.par.sp, 1)} K, Kp ${zahl(refU.par.kp, 1)}, Tn ${refU.par.tn} s`],
              ['Planungsbüro Rückkühlung', `Abstand ${refRK.par.dT} K, ${booster ? `Mitteldruck ${refRK.par.pMD} bar` : `min. ${refRK.par.tcMin} °C`}, Abtau +${refS.par.staffel} h`]
            ], ['neutrale_zone', hatFU ? 'pi_regler' : null, 'expansionsventil', 'ventilgroesse', 'mss', booster ? 'hochdruck_kennlinie' : null, 'abtaustaffel', 'luefterregelung', booster ? 'mitteldruck' : null]);
          };
        }, { blockiert: true });
        $('overlayKarte').scrollTop = y;
      };
      zeichnen();
    }, 30);
  }

  // ----- Protokoll & Abnahme -----
  function ibnProtokoll() {
    const { e, I } = ibn, g = I.gesamt(ibn.punkte), d = ibn.daten;
    const pv = G.profil.verbucheInbetriebnahme(profil, { seed: e.seed, note: g.note, punkte: ibn.punkte, art: e.art,
      leckGefunden: !!(e.leck && d.druckprobe && d.druckprobe.gefunden), halte: d.druckprobe ? d.druckprobe.halte : 0, straenge: e.straenge.length - 1, co2: e.medium === 'R744',
      staffel: d.einregeln && d.einregeln.ps ? d.einregeln.ps.staffel : 0, rk: d.einregeln ? d.einregeln.rk : 0 });
    profil.wissen = Array.from(new Set([...profil.wissen, ...ibn.wissen]));
    G.profil.pruefeWissen(profil);
    profilSpeichern();
    let praemie = 0;
    if (ibn.quelle.endlos && spiel) {
      praemie = spiel.ibnAbschluss(ibn.quelle.endlos, g.punkte, g.note);
      ibn.wissen.forEach(k => spiel.lerne(k)); speichern(); hud();
    }
    const nk = g.note.replace('+', ''), sym = p => p >= 85 ? '🟢' : p >= 50 ? '🟡' : '🔴';
    const kr = kampagneAktiv && K().nachId[kampagneAktiv].art === 'ibn' && !ibn.quelle.endlos && e.seed === K().seedFuer(K().nachId[kampagneAktiv]) ? kampagneVerbuchen(g.note) : null;
    const teiltext = `🔑 RohrRunner Inbetriebnahme · Note ${g.note}\n${STATIONEN.map(s => `${s.icon}${sym(ibn.punkte[s.id])}`).join(' ')}\n${e.art === 'booster' ? 'CO₂-Booster' : `${e.medium}-Verbund`} · ${e.straenge.length - 1} Kühlstellen`;
    overlay(`<div class="eyebrow">INBETRIEBNAHMEPROTOKOLL</div>
      <h1>📋 Abnahme</h1>
      <div class="note"><div class="zahl n${nk}">${g.note}</div><div><b>${g.punkte} Punkte</b><p>${g.text}</p></div></div>
      <table class="posten">
        ${STATIONEN.map(s => `<tr><td>${s.icon} ${s.titel}</td><td>${ibn.punkte[s.id]}</td></tr>`).join('')}
      </table>
      <dl class="werte" style="margin-top:8px">
        <dt>Anlage</dt><dd>${e.markt}, ${e.art === 'booster' ? 'CO₂-Booster' : `${e.medium}-Verbund ${e.kreis}`}</dd>
        <dt>Dichtheitsprüfung</dt><dd>${d.druckprobe ? `${zahl(d.druckprobe.pTest, 1)} bar, 24 h` : '–'}</dd>
        <dt>Füllmenge</dt><dd>${d.fuellung ? `${zahl(d.fuellung.kg, 0)} kg · ${zahl(d.fuellung.tCO2e, 1)} t CO₂e` : '–'}</dd>
        <dt>Dichtheitskontrolle</dt><dd>${d.fuellung && d.fuellung.intervall ? `alle ${d.fuellung.intervall} Monate` : 'keine F-Gas-Pflicht'}</dd>
        <dt>Saugdruck-Sollwert</dt><dd>${d.einregeln ? `${zahl(d.einregeln.ps.sp, 1)} °C` : '–'}</dd>
      </dl>
      ${praemie > 0 ? `<div class="meldung erfolg"><b>💶 Inbetriebnahme-Prämie +${eur(praemie)}</b><span>Der Betreiber ist zufrieden.</span></div>` : ''}
      ${kr ? kr.html : ''}
      <div class="meldung"><b>${pv.punkte > 0 ? `+${pv.punkte} ⭐ Rangpunkte` : 'Keine Rangpunkte'}</b><span>Rangpunkte gibt es ab Note 2, je Einsatz einmal (oder für eine Verbesserung).</span></div>
      ${pv.aufgestiegen ? `<div class="meldung erfolg"><b>🎉 Aufstieg: ${pv.rangNeu.icon} ${pv.rangNeu.name}</b><span>Glückwunsch!</span></div>` : ''}
      ${pv.neueErfolge.map(x => `<div class="meldung erfolg"><b>${x.icon} ${x.titel}</b><span>${x.text}</span></div>`).join('')}
      <div class="aktionen">${kampKnoepfe(kr)}<button class="${kr ? 'secondary' : 'primary'}" data-teilen>📤 Protokoll teilen</button>
        ${ibn.quelle.endlos ? '<button class="secondary" data-markt>Zurück zum Markt</button>' : `${kr ? '' : '<button class="secondary" data-neu>Neuer Einsatz</button>'}<button class="secondary" data-haupt>Hauptmenü</button>`}</div>`, el => {
      kampBinden(el, kr);
      el.querySelector('[data-teilen]').onclick = () => teile(teiltext);
      const m = el.querySelector('[data-markt]'); if (m) m.onclick = () => { ibn = null; schliesseOverlay(); neueWissenMelden(); };
      const n = el.querySelector('[data-neu]'); if (n) n.onclick = () => ibnZufall();
      const h = el.querySelector('[data-haupt]'); if (h) h.onclick = () => { ibn = null; startbildschirm(); };
    }, { blockiert: true });
  }

  // ==================== Akt III – Service: Störungseinsätze ====================
  const svcModell = () => G.svcModell || (G.svcModell = G.service.erstelle(G.kpModell || (G.kpModell = G.kreisprozess.erstelle(root.RohrKreisprozessDaten))));
  let svc = null;

  /** quelle: { seed, opts, datum (Tages-Störung) | null, endlos: true | false } */
  function svcStarten(quelle) {
    const S = svcModell(), e = S.einsatz(quelle.seed, quelle.opts || {});
    svc = { S, e, quelle, s: S.start(e), ks: e.betroffen != null && /warm/.test(G.service.STOERUNGEN[e.stoerung].anruf) ? e.betroffen : 0, meldung: null, zuletzt: null };
    svcEinsatz();
  }
  function svcZufall() { svcStarten({ seed: Math.floor(Math.random() * 1e9), datum: null, endlos: false }); }
  function svcTag() {
    const heute = G.profil.heute();
    svcStarten({ seed: G.profil.tagesSeed(heute + '-service'), datum: heute, endlos: false });
  }
  function svcEndlos() {
    const x = spiel && spiel.stoerungEinsatz();
    if (!x) { toast('Keine offene Störung.'); return; }
    schliesseSheet(); svcStarten({ ...x, datum: null, endlos: true });
  }
  const svcAnlage = e => e.art === 'booster' ? 'CO₂-Booster R744' : `${e.kreis}-Verbund ${G.KAELTEMITTEL && G.KAELTEMITTEL[e.medium] ? G.KAELTEMITTEL[e.medium].name : e.medium}`;
  function svcMessKarte(r, neu) {
    return `<div class="meldung messung${neu ? ' neu' : ''}"><b>${r.icon} ${r.titel}</b><dl class="werte">${r.zeilen.map(z => `<dt>${z.name}${z.normal ? `<small>${z.normal}</small>` : ''}</dt><dd>${z.wert}</dd>`).join('')}</dl></div>`;
  }

  function svcEinsatz() {
    const { e, s, S } = svc, M = G.service.MESSUNGEN;
    const notiz = s.protokoll.slice().reverse().map(k => svcMessKarte(s.gemessen[k], k === svc.zuletzt)).join('');
    overlay(`<div class="eyebrow">SERVICE · ${svcAnlage(e).toUpperCase()} · ${e.wetter.icon} ${e.wetter.name.toUpperCase()} ${e.wetter.tAussen} °C${svc.quelle.datum ? ' · TAGES-STÖRUNG' : ''}</div>
      <h1>🛠️ Störungseinsatz</h1>
      <div class="meldung anruf"><b>📞 Anruf</b><span>${e.anruf}</span></div>
      <div class="uhr">⏱️ ${zeitText(s.minuten)} vor Ort <small>(davon ${G.service.BEWERTUNG.anfahrtMin} min Anfahrt)</small>${s.falsch.length ? ` · ❌ ${s.falsch.length} Fehlversuch${s.falsch.length > 1 ? 'e' : ''}` : ''}</div>
      ${svc.meldung ? `<div class="meldung warnung"><b>❌ ${svc.meldung.titel}</b><span>${svc.meldung.text}</span></div>` : ''}
      <div class="eyebrow" style="margin-top:8px">MESSKOFFER · jede Messung kostet Zeit</div>
      <div class="messkoffer">${S.messungenFuer(e).filter(id => !M[id].ks).map(id => `<button class="secondary${s.gemessen[id] ? ' erledigt' : ''}" data-m="${id}">${s.gemessen[id] ? '✓' : M[id].icon} ${M[id].name}<small>${M[id].min} min</small></button>`).join('')}</div>
      <div class="eyebrow" style="margin-top:8px">AN EINER KÜHLSTELLE</div>
      <div class="ks-wahl">${e.ks.map((k, i) => `<button class="chip${i === svc.ks ? ' aktiv' : ''}" data-ks="${i}">${k.name}</button>`).join('')}</div>
      <div class="messkoffer">${S.messungenFuer(e).filter(id => M[id].ks).map(id => { const fertig = s.gemessen[`${id}:${svc.ks}`]; return `<button class="secondary${fertig ? ' erledigt' : ''}" data-m="${id}">${fertig ? '✓' : M[id].icon} ${M[id].name}<small>${M[id].min} min</small></button>`; }).join('')}</div>
      <div class="aktionen"><button class="primary" data-diagnose>🔧 Diagnose stellen und reparieren</button></div>
      ${notiz ? `<div class="eyebrow" style="margin-top:10px">NOTIZBLOCK</div>${notiz}` : '<p class="hinweis-klein">Tipp: Erst überlegen, welche Messung die Verdächtigen trennt. Unter jedem Messwert steht klein, was normal wäre.</p>'}
      <div class="aktionen"><button class="secondary" data-ende>${svc.quelle.endlos ? 'Zurück zum Markt' : 'Abbrechen'}</button></div>`, el => {
      el.querySelectorAll('[data-m]').forEach(b => b.onclick = () => {
        const id = b.dataset.m, key = M[id].ks ? `${id}:${svc.ks}` : id, neu = !s.gemessen[key];
        S.messen(s, id, svc.ks); svc.zuletzt = key; svc.meldung = null; if (neu) klack();
        svcEinsatz();
        const k = $('overlayKarte').querySelector('.messung.neu'); if (k) k.scrollIntoView({ block: 'center' });
      });
      el.querySelectorAll('[data-ks]').forEach(b => b.onclick = () => { svc.ks = +b.dataset.ks; const y = $('overlayKarte').scrollTop; svcEinsatz(); $('overlayKarte').scrollTop = y; });
      el.querySelector('[data-diagnose]').onclick = () => { klack(); svcMassnahmen(); };
      el.querySelector('[data-ende]').onclick = () => {
        const raus = () => { const endlos = svc.quelle.endlos; svc = null; if (endlos) schliesseOverlay(); else startbildschirm(); };
        if (s.protokoll.length) bestaetige('Einsatz abbrechen?', svc.quelle.endlos ? 'Die Störung bleibt offen. Du kannst später wiederkommen (die Messungen gehen verloren).' : 'Der Fortschritt dieses Einsatzes geht verloren.', raus, svcEinsatz); else raus();
      };
    }, { blockiert: true });
  }

  function svcMassnahmen() {
    const { e, s, S } = svc, MN = G.service.MASSNAHMEN;
    overlay(`<div class="eyebrow">DIAGNOSE · ${zeitText(s.minuten)} VOR ORT</div>
      <h1>🔧 Was machst du?</h1>
      <p class="hinweis-klein">Eine falsche Maßnahme kostet Arbeitszeit, Teile und 25 Punkte, und die Störung bleibt.</p>
      <div class="massnahmen">${S.massnahmenFuer(e).map(id => `<button class="secondary${s.falsch.includes(id) ? ' erledigt falsch' : ''}" data-mn="${id}" ${s.falsch.includes(id) ? 'disabled' : ''}>${s.falsch.includes(id) ? '❌ ' : ''}${MN[id].name}<small>≈ ${MN[id].min} min${MN[id].teile ? ` · Teile ${eur(MN[id].teile)}` : ''}</small></button>`).join('')}</div>
      <div class="aktionen"><button class="secondary" data-zurueck>← Weiter messen</button></div>`, el => {
      el.querySelectorAll('[data-mn]').forEach(b => b.onclick = () => {
        const r = S.massnahme(s, b.dataset.mn);
        if (!r) return;
        if (r.ok) { klack(2); vibriere(40); svcErgebnis(r.text); }
        else { vibriere([30, 60, 30]); svc.meldung = { titel: `${MN[b.dataset.mn].name}: Störung besteht weiter`, text: r.text }; svcEinsatz(); }
      });
      el.querySelector('[data-zurueck]').onclick = svcEinsatz;
    }, { blockiert: true });
  }

  /** Fließbild im Einsatzbericht: die reparierte Anlage läuft wieder im Normalbetrieb */
  function svcFliessbild(box, e) {
    if (!box || !G.fliessbild) return;
    const KP = G.kpModell || (G.kpModell = G.kreisprozess.erstelle(root.RohrKreisprozessDaten)), z = e.zustand, booster = e.art === 'booster';
    const n = Number(e.verdichter) || 3, ks = (e.ks || []).slice(0, 4);
    const cfg = { art: booster ? 'booster' : 'verbund', medium: e.medium, verdichter: Array.from({ length: n }, (_, i) => ({ name: `V${i + 1}${i ? '' : '·FU'}`, fu: i === 0 })), kuehlstellen: ks.map(k => k.name), kompakt: true };
    try {
      // Normalbetrieb nach der Reparatur, aus dem Kreisprozess am Einsatztag
      const fb = G.fliessbild.erstelle(box, cfg), te = z.teSoll, tA = e.wetter.tAussen;
      const q0 = booster ? 60 : ks.length * (e.kreis === 'TK' ? 3.5 : 5);
      let pc, tc, pm = null, cop, mKgS;
      if (booster) {
        const p = KP.booster({ teMT: te, teMTk: te + 2, teLT: -35, teLTk: -33, qMT: q0, qLT: 15, tAussen: tA, tGK: tA + 3 });
        pc = p.pHD - 1.013; tc = p.transkritisch ? null : p.tKond; cop = p.cop; mKgS = p.betrieb.mMT; pm = p.betrieb.pM != null ? p.betrieb.pM - 1.013 : 34;
      } else {
        const p = KP.verbund(e.medium, { teVerbund: te, teKuehlstelle: te + 2, tAussen: tA });
        pc = p.pHD - 1.013; tc = p.tc; cop = p.cop; mKgS = q0 / p.q0;
      }
      const nAn = Math.max(1, Math.round(n * Math.min(1, 0.35 + tA / 45)));
      const w = { verdichter: cfg.verdichter.map((v, i) => ({ an: i < nAn, hz: v.fu ? 42 : 50 })), p0: KP.pSat(e.medium, te) - 1.013, t0: te, pc, tc, pm,
        hpv: booster ? 48 : null, fgbv: booster ? 32 : null, q0, pel: q0 / cop, mKgS, mRel: 1, luefter: Math.min(1, 0.3 + tA / 35), sammler: 42,
        kuehlstellen: ks.map(k => ({ T: k.soll, soll: k.soll, offen: true, eev: 55, uh: 6 })), uhr: `${e.wetter.icon} ${e.wetter.name} ${tA} °C · Normalbetrieb · COP ${zahl(cop, 2)}` };
      fb.setze(w);
      vollbildKnopf(fb.el, '🖥️ Anlage nach dem Einsatz', b => G.fliessbild.erstelle(b, { ...cfg, kompakt: false }).setze(w));
    } catch (err) { box.remove(); }
  }

  function svcErgebnis(text) {
    const { e, s, S } = svc, b = S.bewerte(s), ST = G.service.STOERUNGEN[e.stoerung];
    const karten = [ST.wissen, 'diagnose', ...(/^eev|fuehler|feuchte/.test(e.stoerung) ? ['expansionsventil'] : [])];
    if (e.art === 'booster') karten.push(e.wetter.tAussen >= 20 ? 'ejektor' : 'waermerueckgewinnung');
    const neu = karten.filter(k => k && G.wissen.nachId[k] && !profil.wissen.includes(k));
    const pv = G.profil.verbucheService(profil, { seed: e.seed, note: b.note, punkte: b.punkte, geloest: true, stoerung: e.stoerung, datum: svc.quelle.datum });
    profil.wissen = Array.from(new Set([...profil.wissen, ...karten.filter(k => G.wissen.nachId[k])]));
    G.profil.pruefeWissen(profil);
    profilSpeichern();
    let praemie = 0;
    if (svc.quelle.endlos && spiel) {
      praemie = spiel.serviceAbschluss(b.punkte, b.note);
      karten.forEach(k => spiel.lerne(k)); spiel.neueWissen(); speichern(); hud();
    }
    const btR = svc.quelle.bereitschaft ? btAbschluss(svc.quelle.bereitschaft, b.note) : null;
    if (G.profil.notenRang(b.note) <= G.profil.notenRang('2')) feier();
    const M = G.service.MESSUNGEN, ideal = ST.beweis.map(id => `${M[id].icon} ${M[id].name}`).join(' · ');
    const nk = b.note.replace('+', '');
    const kr = kampagneAktiv && K().nachId[kampagneAktiv].art === 'svc' && !svc.quelle.endlos && !svc.quelle.datum && e.seed === K().nachId[kampagneAktiv].seed ? kampagneVerbuchen(b.note) : null;
    const teiltext = `🛠️ RohrRunner Service${svc.quelle.datum ? ` · Tages-Störung ${svc.quelle.datum.split('-').reverse().join('.')}` : ''} · Note ${b.note}\n${'🔍'.repeat(Math.min(12, s.protokoll.length))}${s.falsch.length ? ' ' + '❌'.repeat(s.falsch.length) : ''} ✅\n⏱️ ${zeitText(s.minuten)} · ${svcAnlage(e)}`;
    overlay(`<div class="eyebrow">EINSATZBERICHT · ${svcAnlage(e).toUpperCase()}</div>
      <h1>✅ ${ST.name}</h1>
      <div class="meldung erfolg"><b>Behoben</b><span>${text}</span></div>
      <div class="fb-bericht" data-fbsvc></div>
      <div class="note"><div class="zahl n${nk}">${b.note}</div><div><b>${b.punkte} Punkte</b><p>${b.text}</p></div></div>
      <dl class="werte">
        <dt>Messzeit</dt><dd class="${b.messMin <= b.zielMin + 3 ? 'gut' : b.messMin <= b.zielMin * 2 ? 'knapp' : 'schlecht'}">${b.messMin} min (gezielt: ${b.zielMin} min)</dd>
        <dt>Fehlversuche</dt><dd class="${b.falsch ? 'schlecht' : 'gut'}">${b.falsch}${b.falsch ? ` · Teile umsonst ${eur(s.teile - G.service.MASSNAHMEN[Object.keys(G.service.MASSNAHMEN).find(m => G.service.MASSNAHMEN[m].loest.includes(e.stoerung))].teile)}` : ''}</dd>
        <dt>Einsatz gesamt</dt><dd>${zeitText(b.minuten)}</dd>
      </dl>
      <div class="meldung"><b>🔎 Woran man es erkennt</b><span>${G.service.ERKLAERUNG[e.stoerung]}<br><small>Kürzester Weg: ${ideal}</small></span></div>
      ${btMeldung(btR)}
      ${kr ? kr.html : ''}
      ${praemie > 0 ? `<div class="meldung erfolg"><b>💶 Notdienst-Prämie +${eur(praemie)}</b><span>Der Betreiber ist zufrieden.</span></div>` : ''}
      <div class="meldung"><b>${pv.punkte > 0 ? `+${pv.punkte} ⭐ Rangpunkte` : 'Keine Rangpunkte'}</b><span>Rangpunkte gibt es ab Note 2, je Einsatz einmal${svc.quelle.datum ? '; die Tages-Störung zählt doppelt' : ''}.${svc.quelle.datum && profil.service.serie > 0 ? ` 🔥 Serie: ${profil.service.serie} Tag${profil.service.serie > 1 ? 'e' : ''}` : ''}</span></div>
      ${pv.aufgestiegen ? `<div class="meldung erfolg"><b>🎉 Aufstieg: ${pv.rangNeu.icon} ${pv.rangNeu.name}</b><span>Glückwunsch!</span></div>` : ''}
      ${pv.neueErfolge.map(x => `<div class="meldung erfolg"><b>${x.icon} ${x.titel}</b><span>${x.text}</span></div>`).join('')}
      ${neu.length ? `<div class="eyebrow" style="margin-top:10px">NEUES WISSEN</div>${neu.map(k => wissensKarte(k)).join('')}` : ''}
      <div class="aktionen">${kampKnoepfe(kr)}<button class="${kr ? 'secondary' : 'primary'}" data-teilen>📤 Ergebnis teilen</button>
        ${svc.quelle.bereitschaft ? '<button class="secondary" data-btz>📟 Zur Bereitschaft</button>' : ''}${svc.quelle.endlos ? '<button class="secondary" data-markt>Zurück zum Markt</button>' : `${svc.quelle.datum || svc.quelle.bereitschaft || kr ? '' : '<button class="secondary" data-neu>Nächster Einsatz</button>'}<button class="secondary" data-haupt>Hauptmenü</button>`}</div>`, el => {
      kampBinden(el, kr);
      svcFliessbild(el.querySelector('[data-fbsvc]'), e);
      el.querySelector('[data-teilen]').onclick = () => teile(teiltext);
      const m = el.querySelector('[data-markt]'); if (m) m.onclick = () => { svc = null; schliesseOverlay(); };
      const n = el.querySelector('[data-neu]'); if (n) n.onclick = svcZufall;
      const bz = el.querySelector('[data-btz]'); if (bz) bz.onclick = () => { svc = null; btPosteingang(); };
      const h = el.querySelector('[data-haupt]'); if (h) h.onclick = () => { svc = null; startbildschirm(); };
    }, { blockiert: true });
  }

  // ==================== Bereitschaft: die Anlage läuft im Hintergrund weiter ====================
  const BT = G.betrieb;
  function btInit() {
    if (!Number.isFinite(profil.seed)) profil.seed = Math.floor(Math.random() * 1e9);
    profil.betrieb = BT.normalisiere(profil.betrieb, Date.now());
  }
  /** Die betreute Anlage: der eigene Endlos-Markt, sonst ein fester Wartungskunde */
  function btAnlage() {
    const s = laden(SPEICHER);
    if (s && s.version === 1 && s.welle > 0 && Array.isArray(s.kuehlstellen)) {
      const co2 = !!s.co2, kreis = 'NK', namen = Array.from(new Set(s.kuehlstellen.filter(k => k.kreis === kreis).map(k => k.name)));
      return { name: 'dein Supermarkt', opts: { art: co2 ? 'booster' : 'verbund', kreis, medium: co2 ? 'R744' : 'R513A', kuehlstellen: namen.length >= 3 ? namen : null } };
    }
    return { name: 'Frischemarkt Lindenstraße', opts: { art: (profil.seed % 3) === 0 ? 'booster' : 'verbund', kreis: 'NK' } };
  }
  const btText = e => {
    const A = BT.ARTEN[e.art], an = btAnlage();
    if (e.art === 'notdienst') { const x = svcModell().einsatz(e.seed, an.opts); return { titel: `${A.icon} Notdienst · ${an.name}`, text: x.anruf.replace(/^[^:]*: /, '') + ' Reaktionszeit 2 Stunden.' }; }
    if (e.art === 'wartung') return { titel: `${A.icon} Wartung fällig · ${an.name}`, text: 'Vorbeugende Wartung: Messen, prüfen, beginnende Schäden finden. Rangpunkte und Bereitschafts-Serie warten.' };
    return { titel: `${A.icon} Energie-Check · ${an.name}`, text: 'Der Betreiber will Strom sparen. Schaffst du es, den Verbund besser einzuregeln als das Planungsbüro?' };
  };
  /** Verpasste verbuchen und die Benachrichtigungen der nächsten 3 Tage neu planen */
  function btAktualisieren() {
    const jetzt = Date.now(), b = profil.betrieb;
    const verp = BT.verbucheVerpasste(b, profil.seed, jetzt);
    BT.aufraeumen(b, jetzt);
    profilSpeichern();
    if (native && native.plane) {
      try { native.plane(JSON.stringify(b.an ? BT.kommende(b, profil.seed, jetzt).slice(0, 12).map(e => ({ id: e.id, zeit: e.zeit, ...btText(e) })) : [])); } catch { /* ohne Benachrichtigungen weiter */ }
    }
    return verp;
  }
  const btOffene = () => BT.offene(profil.betrieb, profil.seed, Date.now());
  const restText = min => min >= 60 ? `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')} min` : `${min} min`;

  function btPosteingang(zurueck = startbildschirm) {
    const verp = btAktualisieren(), jetzt = Date.now(), b = profil.betrieb, offen = btOffene();
    const naechstes = BT.kommende(b, profil.seed, jetzt)[0], an = btAnlage();
    const uhr = ms => new Date(ms).toLocaleString('de-DE', { weekday: 'short', hour: '2-digit', minute: '2-digit' });
    overlay(`<div class="eyebrow">BEREITSCHAFT · ${an.name.toUpperCase()}</div>
      <h1>📟 Bereitschaft</h1>
      <p class="hinweis-klein">Deine Anlage läuft weiter, auch wenn die App zu ist. Störungen, Wartungen und Energie-Checks kommen als Benachrichtigung${native && native.plane ? '' : ' (in der Android-App; im Browser nur hier im Posteingang)'}. Nachts ist Ruhe (21–8 Uhr).</p>
      ${verp.length ? `<div class="meldung warnung"><b>⏰ ${verp.length} Einsatz${verp.length > 1 ? 'e' : ''} verpasst</b><span>Die Fremdfirma war schneller. Deine Bereitschafts-Serie beginnt neu.</span></div>` : ''}
      <div class="meldung rang"><b>🔥 Bereitschafts-Serie: ${b.serie}</b><span>Einsätze in Folge, keiner verpasst · verpasst gesamt: ${b.verpasst}</span></div>
      ${b.an ? (offen.length ? offen.map(e => { const A = BT.ARTEN[e.art], t = btText(e); return `<div class="meldung bt-ereignis ${e.art}${e.eilig && e.art === 'notdienst' ? ' eilig' : ''}"><b>${t.titel}</b><span>${t.text}</span>
        <span class="bt-frist">${e.eilig ? `⏱️ ${e.art === 'notdienst' ? 'Reaktionszeit' : 'Zeit'} noch ${restText(e.restMin)}` : `⌛ Frist noch ${restText(e.restMin)} (Bonus kleiner)`}</span>
        <button class="primary breit" data-bt="${e.id}">${e.art === 'effizienz' ? '⚡ Energie-Check starten' : e.art === 'wartung' ? '🔧 Wartung starten' : '🚨 Ausrücken'}</button></div>`; }).join('')
        : `<div class="meldung"><b>✅ Alles ruhig</b><span>${naechstes ? `Die Anlage läuft. Nächste Meldung voraussichtlich ${uhr(naechstes.zeit)}.` : 'Die Anlage läuft.'}</span></div>`)
        : '<div class="meldung"><b>💤 Bereitschaft ausgeschaltet</b><span>Keine Benachrichtigungen, keine Einsätze.</span></div>'}
      <div class="aktionen">
        <button class="secondary" data-btan>${b.an ? '🔕 Bereitschaft ausschalten' : '🔔 Bereitschaft einschalten'}</button>
        <button class="secondary" data-zurueck>Zurück</button></div>`, el => {
      el.querySelectorAll('[data-bt]').forEach(x => x.onclick = () => { klack(); btStarten(x.dataset.bt); });
      el.querySelector('[data-btan]').onclick = () => {
        b.an = !b.an; if (b.an) { b.start = Math.min(b.start, Date.now()); if (native && native.erlaubnis) { try { native.erlaubnis(); } catch { /* egal */ } } }
        btAktualisieren(); klack(); btPosteingang(zurueck);
      };
      el.querySelector('[data-zurueck]').onclick = zurueck;
    }, { blockiert: true });
  }

  function btStarten(id) {
    const e = btOffene().find(x => x.id === id);
    if (!e) { toast('Dieser Einsatz ist nicht mehr offen.'); btPosteingang(); return; }
    const an = btAnlage();
    if (e.art === 'effizienz') {
      overlay('<div class="eyebrow">ENERGIE-CHECK</div><h1>⚡ Anlage wird ausgelesen …</h1>', null, { blockiert: true });
      setTimeout(() => {
        const a = G.maschinenraum.zufallsAuftrag(e.seed), M = a.art === 'booster' ? mbModell() : mrModell(), I = ibnModell();
        ibn = { I, e: I.einsatz(a, M.referenz(a).design, e.seed), quelle: { auftrag: a, seed: e.seed, endlos: null, bereitschaft: e }, punkte: {}, daten: {}, wissen: [], gezeigt: [] };
        ibnEinregeln();
      }, 30);
      return;
    }
    svcStarten({ seed: e.seed, opts: { ...an.opts, ...(e.stoerung ? { stoerung: e.stoerung } : {}) }, datum: null, endlos: false, bereitschaft: e });
  }

  /** Abschluss eines Bereitschafts-Einsatzes: Bonus-Rangpunkte und Serie */
  function btAbschluss(e, note) {
    const r = BT.abschluss(profil.betrieb, e, note, Date.now());
    profil.punkte += r.bonus;
    const neu = G.profil.pruefeBetrieb(profil);
    btAktualisieren();
    return { ...r, neueErfolge: neu };
  }
  const btMeldung = r => r ? `<div class="meldung erfolg"><b>📟 Bereitschaft${r.bonus ? ` +${r.bonus} ⭐` : ''}</b><span>${r.rechtzeitig ? 'In der Reaktionszeit vor Ort. ' : ''}Serie: ${r.serie}</span></div>${r.neueErfolge.map(x => `<div class="meldung erfolg"><b>${x.icon} ${x.titel}</b><span>${x.text}</span></div>`).join('')}` : '';

  /** Energie-Check abgeschlossen (nur Einregeln) */
  function btEnergieErgebnis() {
    const { quelle } = ibn, p = ibn.punkte.einregeln, g = ibn.I.gesamt({ einregeln: p });
    const wert = G.profil.notenRang(g.note) <= G.profil.notenRang('2') ? G.profil.PUNKTE[g.note] : 0;
    profil.punkte += wert;
    profil.wissen = Array.from(new Set([...profil.wissen, ...ibn.wissen]));
    const r = btAbschluss(quelle.bereitschaft, g.note);
    profilSpeichern();
    if (G.profil.notenRang(g.note) <= G.profil.notenRang('2')) feier();
    const nk = g.note.replace('+', '');
    overlay(`<div class="eyebrow">ENERGIE-CHECK · ERGEBNIS</div><h1>⚡ ${g.punkte >= 75 ? 'Strom gespart!' : 'Da geht noch was'}</h1>
      <div class="note"><div class="zahl n${nk}">${g.note}</div><div><b>${g.punkte} Punkte</b><p>${g.text}</p></div></div>
      <div class="meldung"><b>${wert ? `+${wert} ⭐ Rangpunkte` : 'Keine Rangpunkte'}</b><span>Rangpunkte ab Note 2.</span></div>
      ${btMeldung(r)}
      <div class="aktionen"><button class="primary" data-bt>📟 Zur Bereitschaft</button><button class="secondary" data-haupt>Hauptmenü</button></div>`, el => {
      el.querySelector('[data-bt]').onclick = () => { ibn = null; btPosteingang(); };
      el.querySelector('[data-haupt]').onclick = () => { ibn = null; startbildschirm(); };
    }, { blockiert: true });
  }

  /** Aus einer Benachrichtigung geöffnet */
  root.RROeffne = id => {
    if (!id) return;
    const e = btOffene().find(x => x.id === id);
    if (e && !svc && !ibn) btPosteingang(); else if (!e) toast('Der Einsatz ist schon erledigt oder abgelaufen.');
  };

  /** „−180 € (neu 760 € − alt 580 €)“ bzw. Gutschrift */
  function kostenText(k) {
    const betrag = k.netto > 0.5 ? `−${eur(k.netto)}` : k.netto < -0.5 ? `+${eur(-k.netto)} Gutschrift` : '±0 €';
    return k.alt > 0.5 && k.neu > 0.5 ? `${betrag} (neu ${eur(k.neu)} − alt ${eur(k.alt)})` : betrag;
  }

  function hinweisListe() {
    const a = spiel.analyse();
    if (!a.probleme.length) { toast('Keine Hinweise: Netz ist betriebsbereit.'); return; }
    const titel = { warm: '🌡️ Zu warm', offen: '🔌 Offen', oel: '🛢️ Öl · Steigleitung', geraeusch: '📢 Geräusch', totleitung: '🚫 Totleitung', lose: '🧩 Loses Rohr', ring: '⭕ Ring' };
    sheet(`<div class="sheet-kopf"><h3>⚠ Hinweise</h3><button class="icon-btn" data-zu>✕</button></div>
      ${a.probleme.map((p, i) => `<div class="meldung${p.art === 'oel' || p.ks ? ' klickbar' : ''}" data-i="${i}"><b>${titel[p.art] || p.art} · ${p.kreis}</b><span>${p.text}</span>${p.art === 'oel' ? '<span class="aktion">→ Steigleitung bearbeiten</span>' : p.ks ? '<span class="aktion">→ Messwerte</span>' : ''}</div>`).join('')}`);
    $('sheetInhalt').querySelectorAll('.meldung.klickbar').forEach(el => el.onclick = () => {
      const p = a.probleme[Number(el.dataset.i)];
      if (p.art === 'oel') steigFenster(p.steig.ref); else if (p.ks) messeKuehlstelle(p.ks);
    });
  }

  // ---------- Eingabe ----------
  function werkzeugLeiste() {
    document.querySelectorAll('[data-tool]').forEach(b => b.classList.toggle('aktiv', b.dataset.tool === tool));
  }

  function zelleVon(ev) {
    const r = canvas.getBoundingClientRect();
    return { px: ev.clientX - r.left, py: ev.clientY - r.top, ...renderer.zelleBei(ev.clientX - r.left, ev.clientY - r.top) };
  }

  function entwurfsZustand() {
    const temp = { ...spiel.state.rohre[entwurf.kreis] };
    for (let i = 1; i < entwurf.zellen.length; i++) temp[N.kante(entwurf.zellen[i - 1], entwurf.zellen[i])] = entwurf.gi;
    return { ...spiel.state, rohre: { ...spiel.state.rohre, [entwurf.kreis]: temp } };
  }

  function vorschau(px, py) {
    const v = $('vorschau');
    if (!entwurf || entwurf.zellen.length < 2) { v.classList.add('hidden'); return; }
    const k = spiel.kostenVorschau(entwurf.kreis, entwurf.zellen, entwurf.gi);
    v.textContent = `${groessenVon(entwurf.kreis)[entwurf.gi].label} · ${(entwurf.zellen.length - 1) * G.GRENZEN.zellenM} m · −${eur(k)}`;
    v.style.left = `${px}px`; v.style.top = `${py}px`;
    v.classList.remove('hidden');
  }

  function erweitere(ziel) {
    const st = spiel.state;
    for (let schritt = 0; schritt < 60; schritt++) {
      const z = entwurf.zellen, last = z[z.length - 1], [lx, ly] = N.parse(last);
      if (lx === ziel.x && ly === ziel.y) return;
      const dx = ziel.x - lx, dy = ziel.y - ly;
      let nx = lx, ny = ly;
      if (Math.abs(dx) > Math.abs(dy)) nx += Math.sign(dx);
      else if (Math.abs(dy) > Math.abs(dx)) ny += Math.sign(dy);
      else {
        const vor = z.length > 1 ? N.parse(z[z.length - 2]) : null;
        if (vor && vor[1] === ly) nx += Math.sign(dx); else ny += Math.sign(dy);
      }
      const next = N.xy(nx, ny);
      if (z.length > 1 && next === z[z.length - 2]) { z.pop(); entwurf.fertig = false; entwurf.fehler = null; continue; }
      if (entwurf.fertig) return;
      const f = N.pruefeNeueKante(entwurfsZustand(), entwurf.kreis, last, next);
      if (f) { if (entwurf.fehler !== f) toast(f, 'warn'); entwurf.fehler = f; return; }
      entwurf.fehler = null;
      z.push(next);
      klack();
      const adj = N.adjazenz(st.rohre[entwurf.kreis]);
      if (N.belegteZellen(st).has(next) || adj.has(next)) { entwurf.fertig = true; klack(2); }
    }
  }

  // Mehrfinger-Gesten (Zoom/Verschieben)
  const zeiger = new Map();
  let geste = null, panZug = null;
  const geometrie = () => { const [a, b] = [...zeiger.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 }; };
  function lokal(ev) { const r = canvas.getBoundingClientRect(); return { x: ev.clientX - r.left, y: ev.clientY - r.top }; }

  function pointerDown(ev) {
    if (!spiel || inStart) return;
    zeiger.set(ev.pointerId, lokal(ev));
    if (zeiger.size === 2) { entwurf = null; panZug = null; $('vorschau').classList.add('hidden'); geste = geometrie(); return; }
    if (zeiger.size > 2) return;
    if (sim || spiel.state.phase !== 'bau') return;
    canvas.setPointerCapture(ev.pointerId);
    const z = zelleVon(ev), c = N.xy(z.x, z.y), st = spiel.state;
    const plakette = renderer.steigBei(z.px, z.py);
    if (plakette) { steigFenster(plakette.obj); return; }
    const belegt = N.belegteZellen(st).get(c);
    const startePan = () => { if (renderer.zoom > 1.001) panZug = { x: ev.clientX, y: ev.clientY }; };
    if (tool === 'verlegen') {
      let kreis = null;
      if (belegt) kreis = belegt.kreis;
      else {
        const inAktiv = N.adjazenz(st.rohre[kreisAktiv] || {}).has(c);
        const anderer = kreisAktiv === 'NK' ? 'TK' : 'NK';
        if (inAktiv) kreis = kreisAktiv;
        else if (st.verbunde[anderer] && N.adjazenz(st.rohre[anderer]).has(c)) kreis = anderer;
      }
      if (!kreis || !st.verbunde[kreis]) {
        if (renderer.zoom > 1.001) startePan(); else toast('Starte am Verbund, an einer Kühlstelle oder an einem vorhandenen Rohr.', 'warn');
        return;
      }
      kreisAktiv = kreis;
      entwurf = { kreis, zellen: [c], gi, fehler: null, fertig: false };
      hud();
      return;
    }
    if (belegt && belegt.kreis) {
      if (tool === 'messen') { if (belegt.art === 'verbund') messeVerbund(belegt.kreis); else messeKuehlstelle(belegt.ref); return; }
      if (tool === 'dimension' && (belegt.art === 'verbund' || belegt.ref.ug)) { steigFenster(belegt.ref); return; }
    }
    const k = renderer.kanteBei(st, z.px, z.py, kreisAktiv);
    if (!k) { if (tool === 'messen') schliesseSheet(); startePan(); return; }
    if (tool === 'messen') { messeStrecke(k.kreis, k.kante); return; }
    if (tool === 'dimension') { const r = spiel.dimensioniereStrecke(k.kreis, k.kante, gi); if (r.ok) { klack(2); toast(`Strecke jetzt ${groessenVon(k.kreis)[gi].label} · ${kostenText(r.kosten)}`); } else if (r.grund) toast(r.grund, 'warn'); }
    if (tool === 'rueckbau') { const r = spiel.entferneStrecke(k.kreis, k.kante); if (r.ok) { klack(2); toast(`Zurückgebaut · ${kostenText(r.kosten)}`); } else if (r.grund) toast(r.grund, 'warn'); }
    nachAktion();
  }

  function pointerMove(ev) {
    if (zeiger.has(ev.pointerId)) zeiger.set(ev.pointerId, lokal(ev));
    if (geste && zeiger.size >= 2) {
      const g = geometrie();
      renderer.zoomUm(g.d / geste.d, g.cx, g.cy);
      renderer.verschiebe(g.cx - geste.cx, g.cy - geste.cy);
      geste = g; return;
    }
    if (panZug) { renderer.verschiebe(ev.clientX - panZug.x, ev.clientY - panZug.y); panZug = { x: ev.clientX, y: ev.clientY }; return; }
    if (!entwurf) return;
    const z = zelleVon(ev);
    erweitere(z);
    vorschau(z.px, z.py);
  }

  function pointerUp(ev) {
    zeiger.delete(ev.pointerId);
    if (zeiger.size < 2) geste = null;
    panZug = null;
    if (!entwurf) return;
    const e = entwurf; entwurf = null;
    $('vorschau').classList.add('hidden');
    if (e.zellen.length < 2) return;
    const r = spiel.verlege(e.kreis, e.zellen, e.gi);
    if (r.ok) { klack(2); const ziel = N.belegteZellen(spiel.state).get(e.zellen[e.zellen.length - 1]); if (ziel && ziel.art === 'kuehlstelle') toast(`${ziel.ref.icon} ${ziel.ref.name} angeschlossen`); }
    else if (r.grund) toast(r.grund, 'warn');
    nachAktion();
  }

  function nachAktion() { speichern(); hud(); neueWissenMelden(); }

  // Android-Zurück-Taste und Pause (von der nativen Hülle aufgerufen)
  root.RRBack = function () {
    if (overlaySichtbar()) { if (kannSchliessen()) { schliesseOverlay(); return true; } return !inStart; }
    if (!$('sheet').classList.contains('hidden')) { schliesseSheet(); return true; }
    if (spiel && !inStart && !sim) { menue(); return true; }
    return false;
  };
  root.RRPause = function () { speichern(); profilSpeichern(); try { btAktualisieren(); } catch { /* egal */ } };

  // ---------- Schleife ----------
  function frame(t) {
    if (spiel && !inStart) {
      let nachtAnteil = 0, simText = '';
      if (sim) {
        const p = (t - sim.start) / sim.dauer;
        if (p >= 1) { simEnde(); }
        else {
          const phase = (p * 3) % 1; // drei Tag-Nacht-Wechsel
          nachtAnteil = Math.max(0, Math.min(1, (Math.sin(phase * Math.PI * 2 - Math.PI / 2) + 0.2) * 1.4));
          simText = einzel() ? 'Abnahme-Probelauf' : `Woche ${Math.min(13, 1 + Math.floor(p * 13))} von 13`;
        }
      }
      renderer.zeichne({ state: spiel.state, analyse: spiel.analyse(), entwurf, sim: !!sim, zeit: t, nachtAnteil, simText, kreisAktiv,
        beschriften: tool === 'dimension' || tool === 'messen' || renderer.zellPx >= 34, phase: spiel.state.phase, hervorheben });
    }
    requestAnimationFrame(frame);
  }

  // ---------- Start ----------
  function init() {
    groessenLeiste();
    document.querySelectorAll('[data-tool]').forEach(b => b.onclick = () => { tool = b.dataset.tool; werkzeugLeiste(); schliesseSheet(); klack(); });
    document.querySelectorAll('.kreis').forEach(b => b.onclick = () => { kreisAktiv = b.dataset.kreis; hud(); });
    $('btnUndo').onclick = () => { if (spiel && spiel.rueckgaengig()) { klack(); toast('Rückgängig'); nachAktion(); } };
    $('btnQuartal').onclick = quartalStarten;
    $('btnMenu').onclick = () => spiel && !inStart ? menue() : startbildschirm();
    $('btnHinweise').onclick = () => spiel && !inStart && hinweisListe();
    $('statVerbund').onclick = ev => { const c = ev.target.closest('[data-kreis]'); if (c && spiel && !inStart && !sim) { klack(); messeVerbund(c.dataset.kreis); } };
    const mitteCanvas = () => { const r = canvas.getBoundingClientRect(); return [r.width / 2, r.height / 2]; };
    $('zIn').onclick = () => renderer.zoomUm(1.4, ...mitteCanvas());
    $('zOut').onclick = () => renderer.zoomUm(1 / 1.4, ...mitteCanvas());
    $('zFit').onclick = () => renderer.zurueckSetzen();
    canvas.addEventListener('wheel', ev => { ev.preventDefault(); const r = canvas.getBoundingClientRect(); renderer.zoomUm(ev.deltaY < 0 ? 1.15 : 1 / 1.15, ev.clientX - r.left, ev.clientY - r.top); }, { passive: false });
    canvas.addEventListener('pointerdown', pointerDown);
    canvas.addEventListener('pointermove', pointerMove);
    canvas.addEventListener('pointerup', pointerUp);
    canvas.addEventListener('pointercancel', pointerUp);
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    $('overlay').addEventListener('click', e => { if (e.target.id === 'overlay' && kannSchliessen()) schliesseOverlay(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) root.RRPause(); });
    btInit(); btAktualisieren();
    startbildschirm();
    requestAnimationFrame(frame);
    const st = native && native.startEreignis ? native.startEreignis() : '';
    if (st) root.RROeffne(st);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && inStart) startbildschirm(); });
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
  }

  init();
})(typeof globalThis !== 'undefined' ? globalThis : this);
