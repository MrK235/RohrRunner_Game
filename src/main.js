// Oberfläche, Eingabe und Spielablauf im Browser.
(function (root) {
  const G = root.RRGame;
  const N = G.netz, eur = G.spiel.eur, fmtK = G.spiel.fmtK;
  const SPEICHER = 'rohrrunner-game.v1', REKORD = 'rohrrunner-game.rekord.v1', EINSTELLUNG = 'rohrrunner-game.einstellungen.v1';

  const physik = G.erstellePhysik(root.RohrPhysikDaten);
  G.physikAktiv = physik;
  const $ = id => document.getElementById(id);
  const canvas = $('feld'), renderer = G.render.erstelle(canvas);

  let spiel = null, tool = 'verlegen', gi = 2, kreisAktiv = 'NK', entwurf = null, sim = null, hervorheben = null, toastTimer = 0;
  let einstellungen = { ton: true };
  try { Object.assign(einstellungen, JSON.parse(localStorage.getItem(EINSTELLUNG) || '{}')); } catch { /* egal */ }

  // ---------- Ton & Haptik ----------
  let audio = null;
  function klack(stark = 1) {
    if (navigator.vibrate) navigator.vibrate(stark > 1 ? 18 : 6);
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

  // ---------- Speichern ----------
  function speichern() { if (spiel) try { localStorage.setItem(SPEICHER, JSON.stringify(spiel.state)); } catch { /* voll */ } }
  function rekord() { try { return JSON.parse(localStorage.getItem(REKORD) || 'null'); } catch { return null; } }
  function rekordPruefen() {
    const s = spiel.state, alt = rekord(), wert = { welle: s.welle, geld: Math.round(s.geld), datum: new Date().toISOString().slice(0, 10) };
    if (!alt || wert.welle > alt.welle || (wert.welle === alt.welle && wert.geld > alt.geld)) { localStorage.setItem(REKORD, JSON.stringify(wert)); return true; }
    return false;
  }

  // ---------- Overlay / Sheet / Toast ----------
  function overlay(html, bind) { $('overlayKarte').innerHTML = html; $('overlay').classList.remove('hidden'); bind && bind($('overlayKarte')); }
  function schliesseOverlay() { $('overlay').classList.add('hidden'); }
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
    if (!neu.length) return [];
    const k = G.wissen.nachId[neu[neu.length - 1]];
    toast(`📚 Neue Wissenskarte: ${k.titel} – antippen`, '', () => { $('toast').classList.add('hidden'); overlay(`<div class="eyebrow">WISSENSKARTE</div>${neu.map(id => wissensKarte(id)).join('')}<div class="aktionen"><button class="primary" data-ok>Verstanden</button></div>`, el => { el.querySelector('[data-ok]').onclick = schliesseOverlay; }); });
    return neu;
  }

  // ---------- HUD ----------
  function hud() {
    const s = spiel.state, a = spiel.analyse();
    const geld = $('hudGeld');
    geld.textContent = eur(s.geld); geld.classList.toggle('minus', s.geld < 0);
    $('hudWelle').textContent = `Bauabschnitt ${s.welle}`;
    $('hudPhase').textContent = sim ? 'BETRIEB' : 'BAUPHASE';
    $('hudStrikes').innerHTML = Array.from({ length: G.spiel.OEKONOMIE.maxReklamationen }, (_, i) => `<i class="${i < s.reklamationen ? 'an' : ''}"></i>`).join('');
    const tk = document.querySelector('.kreis.tk');
    tk.classList.toggle('hidden', !s.verbunde.TK);
    document.querySelectorAll('.kreis').forEach(b => b.classList.toggle('aktiv', b.dataset.kreis === kreisAktiv));
    const mat = spiel.materialwert();
    const worst = Object.values(a.kreise).map(e => `${e.kreis} ${e.schlechtesterK.toFixed(2).replace('.', ',')} K`).join(' · ');
    $('statMaterial').innerHTML = `Netz <b>${eur(mat)}</b> · Ziel ≈ <b>${eur(s.refKosten)}</b> · Δt <b>${worst}</b>`;
    const harte = a.probleme.filter(p => p.art !== 'geraeusch').length, weich = a.probleme.length - harte;
    const btn = $('btnHinweise');
    btn.textContent = a.probleme.length ? `⚠ ${a.probleme.length} Hinweis${a.probleme.length > 1 ? 'e' : ''}` : '✓ Alles im grünen Bereich';
    btn.className = `stat hinweise ${harte ? 'warn' : weich ? 'warn' : 'ok'}`;
    $('btnUndo').disabled = !spiel.kannRueckgaengig() || !!sim;
    $('btnQuartal').disabled = !!sim;
  }

  function groessenLeiste() {
    $('groessen').innerHTML = physik.groessen.map((g, i) => `<button class="groesse${i === gi ? ' aktiv' : ''}" data-gi="${i}" role="radio" aria-checked="${i === gi}">${Math.round(g.da)}<small>${G.PREISE.proM[i]} €/m</small></button>`).join('');
    $('groessen').querySelectorAll('.groesse').forEach(b => b.onclick = () => { gi = Number(b.dataset.gi); groessenLeiste(); klack(); });
  }

  // ---------- Ablauf ----------
  function startbildschirm() {
    const r = rekord();
    overlay(`
      <div class="eyebrow">ROHRRUNNER · ENDLOS-MODUS</div>
      <div class="gross-titel">Die Baustelle wächst</div>
      <p>Du bist Kälteanlagenbauer. Ein Supermarkt wächst Quartal für Quartal, und du verlegst die <b>Saugleitungen</b> vom Verbund zu jeder Kühlstelle.</p>
      <p>Zu dünn heißt Druckverlust, und die Ware wird warm. Zu dick heißt teuer, und in der Steigleitung bleibt das Öl liegen. Finde das perfekte Netz und schlag das Planungsbüro.</p>
      ${r ? `<div class="meldung"><b>🏆 Rekord: Bauabschnitt ${r.welle}</b><span>${eur(r.geld)} Kontostand · ${r.datum}</span></div>` : ''}
      <div class="aktionen">
        <button class="primary" data-neu>Neues Spiel</button>
        <button class="secondary" data-anleitung>So funktioniert's</button>
        <button class="secondary" data-wissen>📚 Wissenskarten</button>
      </div>`, el => {
      el.querySelector('[data-neu]').onclick = neuesSpiel;
      el.querySelector('[data-anleitung]').onclick = () => anleitung(startbildschirm);
      el.querySelector('[data-wissen]').onclick = () => wissenSammlung(startbildschirm);
    });
  }

  function anleitung(zurueck) {
    overlay(`
      <div class="eyebrow">ANLEITUNG</div><h1>So funktioniert's</h1>
      <div class="meldung"><b>✏️ Verlegen</b><span>Vom Verbund, einem Rohr oder einer Kühlstelle aus mit dem Finger ziehen. Rohre laufen rechtwinklig im 2-m-Raster. Abzweige entstehen automatisch als T-Stück.</span></div>
      <div class="meldung"><b>📏 Dimension</b><span>Größe unten wählen und eine Rohrstrecke antippen. Tippst du den Verbund oder eine UG-Kühlstelle an, änderst du die <b>Steigleitung</b>.</span></div>
      <div class="meldung"><b>✂️ Rückbau</b><span>Tippe eine Strecke an, um sie zu entfernen. Für das Altkupfer gibt es 30 % zurück.</span></div>
      <div class="meldung"><b>🔍 Messen</b><span>Zeigt die echten Werte: Druckverlust in K, Gasgeschwindigkeit bei Tag und Nacht, Verdampfungstemperatur.</span></div>
      <div class="meldung"><b>Die drei Regeln</b><span>① Je Kühlstelle höchstens ${fmtK(G.GRENZEN.saugVerlustK)} Saugverlust. ② Steigleitungen nachts mindestens ${G.GRENZEN.vMinSteigMS} m/s (Ölrückführung). ③ Über ${G.GRENZEN.vMaxMS} m/s pfeift das Rohr.</span></div>
      <div class="meldung"><b>Geld & Note</b><span>Jeder Bauabschnitt bringt eine Auftragssumme. Was du einsparst, ist dein Gewinn. Die Note vergleicht dein Netz mit dem Planungsbüro. Drei Reklamationen und der Vertrag ist weg.</span></div>
      <p style="font-size:12px;color:var(--muted)">Physik: ${physik.quelle}, R448A, gerade Kupferrohre (cupromed/cuprofrio) mit Zuschlägen für Bögen, T-Stücke und Ölsäcke.</p>
      <div class="aktionen"><button class="primary" data-ok>Alles klar</button></div>`, el => { el.querySelector('[data-ok]').onclick = zurueck || schliesseOverlay; });
  }

  function wissenSammlung(zurueck) {
    const s = spiel ? spiel.state : { wissen: [] };
    overlay(`<div class="eyebrow">KÄLTETECHNIK-WISSEN</div><h1>${s.wissen.length} / ${G.wissen.KARTEN.length} Karten</h1>
      ${G.wissen.KARTEN.map(k => wissensKarte(k.id, !s.wissen.includes(k.id))).join('')}
      <div class="aktionen"><button class="primary" data-ok>Zurück</button></div>`, el => { el.querySelector('[data-ok]').onclick = zurueck || schliesseOverlay; });
  }

  function menue() {
    overlay(`<div class="eyebrow">MENÜ</div><h1>Pause</h1>
      <div class="aktionen">
        <button class="primary" data-weiter>Weiterspielen</button>
        <button class="secondary" data-anleitung>So funktioniert's</button>
        <button class="secondary" data-wissen>📚 Wissenskarten (${spiel.state.wissen.length}/${G.wissen.KARTEN.length})</button>
        <button class="secondary" data-ton>${einstellungen.ton ? '🔊 Ton an' : '🔇 Ton aus'}</button>
        <button class="secondary" data-neu>Neues Spiel beginnen</button>
      </div>`, el => {
      el.querySelector('[data-weiter]').onclick = schliesseOverlay;
      el.querySelector('[data-anleitung]').onclick = () => anleitung(menue);
      el.querySelector('[data-wissen]').onclick = () => wissenSammlung(menue);
      el.querySelector('[data-ton]').onclick = () => { einstellungen.ton = !einstellungen.ton; localStorage.setItem(EINSTELLUNG, JSON.stringify(einstellungen)); menue(); };
      el.querySelector('[data-neu]').onclick = () => overlay(`<h1>Neues Spiel?</h1><p>Der aktuelle Markt geht verloren.</p><div class="aktionen"><button class="primary" data-ja>Ja, neu anfangen</button><button class="secondary" data-nein>Abbrechen</button></div>`, e2 => {
        e2.querySelector('[data-ja]').onclick = neuesSpiel; e2.querySelector('[data-nein]').onclick = menue;
      });
    });
  }

  function neuesSpiel() {
    spiel = G.spiel.erstelle(physik);
    kreisAktiv = 'NK'; tool = 'verlegen'; werkzeugLeiste();
    naechsterAbschnitt();
  }

  function naechsterAbschnitt() {
    overlay('<div class="eyebrow">BITTE WARTEN</div><h1>📐 Das Planungsbüro rechnet …</h1><p>Der Bauherr lässt eine Vergleichsplanung erstellen. Danach richtet sich die Auftragssumme und später deine Note.</p>');
    setTimeout(abschnittBriefing, 40);
  }

  function abschnittBriefing() {
    const b = spiel.starteBauabschnitt();
    speichern();
    if (spiel.state.verbunde.TK && b.meld.some(m => /Tiefkühlung/.test(m.titel))) kreisAktiv = 'TK';
    const neu = spiel.neueWissen();
    overlay(`
      <div class="eyebrow">BAUABSCHNITT ${b.welle}</div>
      <h1>${b.welle === 1 ? 'Neuer Auftrag!' : 'Neue Bauphase'}</h1>
      ${b.meld.map(m => `<div class="meldung"><b>${m.titel}</b><span>${m.text}</span></div>`).join('')}
      <table class="posten"><tr><td>Auftragssumme (inkl. Material)</td><td class="plus">+${eur(b.auftrag)}</td></tr>
      <tr class="summe"><td>Kontostand</td><td>${eur(spiel.state.geld)}</td></tr></table>
      ${neu.map(id => wissensKarte(id)).join('')}
      <div class="aktionen"><button class="primary" data-los>An die Arbeit 🔧</button></div>`, el => {
      el.querySelector('[data-los]').onclick = () => { schliesseOverlay(); if (b.welle === 1) toast('Ziehe vom NK-Verbund oben links eine Leitung zu den Kühlstellen.'); };
    });
    hud();
  }

  function quartalStarten() {
    if (sim || !spiel) return;
    const a = spiel.analyse();
    const harte = a.probleme.filter(p => ['warm', 'offen', 'oel'].includes(p.art));
    const los = () => { schliesseOverlay(); schliesseSheet(); sim = { start: performance.now(), dauer: 6500 }; klack(2); hud(); };
    if (harte.length) {
      overlay(`<div class="eyebrow">ACHTUNG</div><h1>Wirklich in Betrieb nehmen?</h1>
        ${harte.slice(0, 6).map(p => `<div class="meldung"><b>${p.art === 'oel' ? '🛢️ Ölrückführung' : p.art === 'offen' ? '🔌 Nicht angeschlossen' : '🌡️ Zu warm'}</b><span>${p.text}</span></div>`).join('')}
        <p>Das gibt Reklamationen und Vertragsstrafen.</p>
        <div class="aktionen"><button class="primary" data-weiter>Weiter bauen</button><button class="secondary" data-trotzdem>Trotzdem starten</button></div>`, el => {
        el.querySelector('[data-weiter]').onclick = schliesseOverlay;
        el.querySelector('[data-trotzdem]').onclick = los;
      });
    } else los();
  }

  function simEnde() {
    sim = null;
    const b = spiel.quartal();
    speichern();
    const neu = spiel.neueWissen();
    const nk = b.note.note.replace('+', '');
    const anteil = Math.min(1, b.referenz / Math.max(1, b.materialwert));
    const neuerRekord = b.ende ? rekordPruefen() : false;
    overlay(`
      <div class="eyebrow">QUARTALSBERICHT · BAUABSCHNITT ${spiel.state.welle}</div>
      <h1>${b.ende ? '💥 Aus!' : b.stoerungsfrei ? '❄️ Läuft wie geschmiert' : 'Quartal abgeschlossen'}</h1>
      <div class="note"><div class="zahl n${nk}">${b.note.note}</div><div><b>Planungsnote</b><p>${b.note.text}</p>
        <div style="font-size:12px;color:var(--muted)">Dein Netz ${eur(b.materialwert)} · Planungsbüro ${eur(b.referenz)}</div>
        <div class="balken"><i style="width:${(anteil * 100).toFixed(0)}%"></i></div></div></div>
      <table class="posten">${b.posten.map(p => `<tr><td>${p.text}</td><td class="${p.betrag >= 0 ? 'plus' : 'minus'}">${p.betrag >= 0 ? '+' : ''}${eur(p.betrag)}</td></tr>`).join('')}
        <tr class="summe"><td>Kontostand</td><td>${eur(spiel.state.geld)}</td></tr></table>
      ${b.reklamationNeu > 0 ? `<div class="meldung"><b>⚠ Reklamation!</b><span>${spiel.state.reklamationen} von ${G.spiel.OEKONOMIE.maxReklamationen}. Ein störungsfreies Quartal baut eine ab.</span></div>` : b.reklamationNeu < 0 ? '<div class="meldung"><b>🤝 Vertrauen zurückgewonnen</b><span>Eine Reklamation ist gestrichen.</span></div>' : ''}
      ${neu.map(id => wissensKarte(id)).join('')}
      ${b.ende ? `<div class="meldung"><b>${b.ende}</b><span>Du hast ${spiel.state.welle} Bauabschnitte geschafft.${neuerRekord ? ' 🏆 Neuer Rekord!' : ''}</span></div>` : ''}
      <div class="aktionen">${b.ende ? '<button class="primary" data-neu>Neues Spiel</button>' : '<button class="primary" data-weiter>Nächster Bauabschnitt ▶</button>'}</div>`, el => {
      const w = el.querySelector('[data-weiter]'); if (w) w.onclick = naechsterAbschnitt;
      const n = el.querySelector('[data-neu]'); if (n) n.onclick = neuesSpiel;
    });
    if (b.ende) localStorage.removeItem(SPEICHER);
    hud();
  }

  // ---------- Messen ----------
  const klasse = (wert, grenze, umgekehrt) => umgekehrt ? (wert < grenze ? 'schlecht' : wert < grenze * 1.15 ? 'knapp' : 'gut') : (wert > grenze ? 'schlecht' : wert > grenze * 0.75 ? 'knapp' : 'gut');
  const zahl = (v, n = 1) => v.toLocaleString('de-DE', { minimumFractionDigits: n, maximumFractionDigits: n });

  function messeKuehlstelle(ks) {
    const r = spiel.analyse().kreise[ks.kreis]?.kuehlstellen[ks.id], typ = G.welt.TYPEN[ks.typ], GR = G.GRENZEN;
    const st = spiel.analyse().kreise[ks.kreis]?.steig.find(s => s.ref === ks);
    const soll = physik.kreisInfo(ks.kreis).evaporationC + GR.saugVerlustK;
    sheet(`<div class="sheet-kopf"><h3>${ks.icon} ${ks.name}</h3><button class="icon-btn" data-zu>✕</button></div>
      <dl class="werte">
        <dt>Kältekreis</dt><dd>${ks.kreis} · R448A · ${physik.kreisInfo(ks.kreis).evaporationC} °C</dd>
        <dt>Kälteleistung Tag / Nacht</dt><dd>${zahl(ks.kW * (spiel.state.lastFaktor || 1))} / ${zahl(ks.kW * ks.nachtFaktor * (spiel.state.lastFaktor || 1))} kW</dd>
        ${r && r.verbunden ? `
        <dt>Saugverlust bis Verbund</dt><dd class="${klasse(r.dK, GR.saugVerlustK)}">${fmtK(r.dK)}</dd>
        <dt>Verdampfung an der Kühlstelle</dt><dd class="${klasse(r.dK, GR.saugVerlustK)}">${zahl(r.verdampfungC)} °C (max. ${zahl(soll)} °C)</dd>
        <dt>Leitungsweg</dt><dd>${zahl(r.pfadM, 0)} m</dd>
        <dt>Höchste Gasgeschwindigkeit</dt><dd class="${klasse(r.vMax, GR.vMaxMS)}">${zahl(r.vMax)} m/s</dd>` : '<dt>Status</dt><dd class="schlecht">nicht angeschlossen</dd>'}
        ${st ? `<dt>Steigleitung ${GR.steigKellerM} m</dt><dd>${physik.groessen[st.gi].label}</dd><dt>… Gas nachts</dt><dd class="${klasse(st.vNacht, GR.vMinSteigMS, true)}">${zahl(st.vNacht)} m/s (min. ${GR.vMinSteigMS})</dd>` : ''}
      </dl><p style="font-size:13px;color:var(--muted)">${typ.info}</p>`);
  }

  function messeVerbund(kreis) {
    const e = spiel.analyse().kreise[kreis], v = spiel.state.verbunde[kreis], GR = G.GRENZEN, O = G.spiel.OEKONOMIE;
    const st = e.steig.find(s => s.ref === v);
    const energie = e.verbundenKW * O.auslastung * O.stundenQuartal / O.cop[kreis] * O.stromPreis;
    sheet(`<div class="sheet-kopf"><h3>⚙ ${kreis}-Verbund (${physik.kreisInfo(kreis).name})</h3><button class="icon-btn" data-zu>✕</button></div>
      <dl class="werte">
        <dt>Angeschlossen / gesamt</dt><dd>${zahl(e.verbundenKW)} / ${zahl(e.lastKW)} kW</dd>
        <dt>Verdampfung am Verbund</dt><dd>${physik.kreisInfo(kreis).evaporationC} °C</dd>
        <dt>Ungünstigster Saugverlust</dt><dd class="${klasse(e.schlechtesterK, GR.saugVerlustK)}">${fmtK(e.schlechtesterK)}</dd>
        <dt>Stromkosten je Quartal (ca.)</dt><dd>${eur(energie)}</dd>
        <dt>… je 1 K Saugverlust</dt><dd>+${eur(energie * O.energieJeK)}</dd>
        ${st ? `<dt>Hauptsteigleitung ${GR.steigVerbundM} m</dt><dd>${physik.groessen[st.gi].label}</dd>
        <dt>… Gas tags / nachts</dt><dd class="${klasse(st.vNacht, GR.vMinSteigMS, true)}">${zahl(st.v)} / ${zahl(st.vNacht)} m/s</dd>` : ''}
      </dl><p style="font-size:13px;color:var(--muted)">Der Verbund steht in der Technikzentrale im Obergeschoss. Der Hauptstrang steigt deshalb ${GR.steigVerbundM} m senkrecht auf. Dort muss das Öl auch bei Nachtlast nach oben.</p>`);
  }

  function messeStrecke(kreis, kanteKey) {
    const s = spiel.streckeVon(kreis, kanteKey), e = spiel.analyse().kreise[kreis], GR = G.GRENZEN;
    if (!s) return;
    hervorheben = new Set(s.kanten);
    const infos = s.kanten.map(k => e.kanten[k]).filter(Boolean);
    const g = physik.groessen[spiel.state.rohre[kreis][kanteKey]];
    const laenge = s.kanten.length * GR.zellenM;
    if (!infos.length) { sheet(`<div class="sheet-kopf"><h3>Rohrstrecke ${g.label}</h3><button class="icon-btn" data-zu>✕</button></div><p>Diese Strecke ist nicht mit dem Verbund verbunden: kein Durchfluss.</p>`); return; }
    const kw = Math.max(...infos.map(i => i.kW)), kwn = Math.max(...infos.map(i => i.kWNacht));
    const v = Math.max(...infos.map(i => i.v)), vn = Math.max(...infos.map(i => i.vNacht));
    const dk = infos.reduce((a, i) => a + i.dK, 0);
    const kosten = G.PREISE.proM[spiel.state.rohre[kreis][kanteKey]] * laenge;
    sheet(`<div class="sheet-kopf"><h3>Rohrstrecke ${g.label} × ${g.wand} mm</h3><button class="icon-btn" data-zu>✕</button></div>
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

  function hinweisListe() {
    const a = spiel.analyse();
    if (!a.probleme.length) { toast('Keine Hinweise: Netz ist betriebsbereit.'); return; }
    sheet(`<div class="sheet-kopf"><h3>⚠ Hinweise</h3><button class="icon-btn" data-zu>✕</button></div>
      ${a.probleme.map(p => `<div class="meldung"><b>${{ warm: '🌡️ Zu warm', offen: '🔌 Offen', oel: '🛢️ Öl', geraeusch: '📢 Geräusch', totleitung: '🚫 Totleitung', lose: '🧩 Loses Rohr', ring: '⭕ Ring' }[p.art] || p.art} · ${p.kreis}</b><span>${p.text}</span></div>`).join('')}`);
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
    v.textContent = `${physik.groessen[entwurf.gi].label} · ${(entwurf.zellen.length - 1) * G.GRENZEN.zellenM} m · −${eur(k)}`;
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

  function pointerDown(ev) {
    if (!spiel || sim || spiel.state.phase !== 'bau') return;
    canvas.setPointerCapture(ev.pointerId);
    const z = zelleVon(ev), c = N.xy(z.x, z.y), st = spiel.state;
    const belegt = N.belegteZellen(st).get(c);
    if (tool === 'verlegen') {
      let kreis = null;
      if (belegt) kreis = belegt.kreis;
      else {
        const inAktiv = N.adjazenz(st.rohre[kreisAktiv] || {}).has(c);
        const anderer = kreisAktiv === 'NK' ? 'TK' : 'NK';
        if (inAktiv) kreis = kreisAktiv;
        else if (st.verbunde[anderer] && N.adjazenz(st.rohre[anderer]).has(c)) kreis = anderer;
      }
      if (!kreis || !st.verbunde[kreis]) { toast('Starte am Verbund, an einer Kühlstelle oder an einem vorhandenen Rohr.', 'warn'); return; }
      kreisAktiv = kreis;
      entwurf = { kreis, zellen: [c], gi, fehler: null, fertig: false };
      hud();
      return;
    }
    if (belegt && belegt.kreis) {
      if (tool === 'messen') { if (belegt.art === 'verbund') messeVerbund(belegt.kreis); else messeKuehlstelle(belegt.ref); return; }
      if (tool === 'dimension') {
        const hatSteig = spiel.analyse().kreise[belegt.kreis]?.steig.some(s => s.ref === belegt.ref);
        if (hatSteig) { const r = spiel.setzeSteig(belegt.ref, gi); r.ok ? (klack(2), toast(`Steigleitung jetzt ${physik.groessen[gi].label}${r.kosten.netto ? ` · −${eur(r.kosten.netto)}` : ''}`)) : r.grund && toast(r.grund, 'warn'); nachAktion(); return; }
      }
    }
    const k = renderer.kanteBei(st, z.px, z.py, kreisAktiv);
    if (!k) { if (tool === 'messen') schliesseSheet(); return; }
    if (tool === 'messen') { messeStrecke(k.kreis, k.kante); return; }
    if (tool === 'dimension') { const r = spiel.dimensioniereStrecke(k.kreis, k.kante, gi); if (r.ok) { klack(2); toast(`${physik.groessen[gi].label}: ${r.kosten.netto >= 0 ? '−' : '+'}${eur(Math.abs(r.kosten.netto))}`); } else if (r.grund) toast(r.grund, 'warn'); }
    if (tool === 'rueckbau') { const r = spiel.entferneStrecke(k.kreis, k.kante); if (r.ok) { klack(2); toast(`Zurückgebaut · Altkupfer +${eur(r.kosten.schrott)}`); } else if (r.grund) toast(r.grund, 'warn'); }
    nachAktion();
  }

  function pointerMove(ev) {
    if (!entwurf) return;
    const z = zelleVon(ev);
    erweitere(z);
    vorschau(z.px, z.py);
  }

  function pointerUp() {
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

  // ---------- Schleife ----------
  function frame(t) {
    if (spiel) {
      let nachtAnteil = 0, simText = '';
      if (sim) {
        const p = (t - sim.start) / sim.dauer;
        if (p >= 1) { simEnde(); }
        else {
          const phase = (p * 3) % 1; // drei Tag-Nacht-Wechsel
          nachtAnteil = Math.max(0, Math.min(1, (Math.sin(phase * Math.PI * 2 - Math.PI / 2) + 0.2) * 1.4));
          simText = `Woche ${Math.min(13, 1 + Math.floor(p * 13))} von 13`;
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
    $('btnMenu').onclick = () => spiel ? menue() : startbildschirm();
    $('btnHinweise').onclick = () => spiel && hinweisListe();
    canvas.addEventListener('pointerdown', pointerDown);
    canvas.addEventListener('pointermove', pointerMove);
    canvas.addEventListener('pointerup', pointerUp);
    canvas.addEventListener('pointercancel', pointerUp);
    $('overlay').addEventListener('click', e => { if (e.target.id === 'overlay' && spiel && spiel.state.phase === 'bau' && !sim) schliesseOverlay(); });
    let gespeichert = null;
    try { gespeichert = JSON.parse(localStorage.getItem(SPEICHER) || 'null'); } catch { gespeichert = null; }
    if (gespeichert && gespeichert.version === 1 && gespeichert.phase !== 'ende') {
      spiel = G.spiel.erstelle(physik, gespeichert);
      if (gespeichert.phase === 'bericht') naechsterAbschnitt(); else hud();
    } else startbildschirm();
    requestAnimationFrame(frame);
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
  }

  init();
})(typeof globalThis !== 'undefined' ? globalThis : this);
