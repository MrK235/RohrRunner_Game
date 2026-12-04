// Offline-Cache für die App-Shell
const CACHE = 'rohrrunner-game-v14';
const DATEIEN = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon.svg', 'icons/apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png', 'src/style.css', 'data/physik.js', 'data/kreisprozess.js', 'src/kreisprozess.js', 'src/diagramm.js', 'src/fliessbild.js', 'src/szene.js', 'src/maschinenraum.js', 'src/inbetriebnahme.js', 'src/service.js', 'src/betrieb.js', 'src/physik.js',
  'src/netz.js', 'src/referenz.js', 'src/welt.js', 'src/kampagne.js', 'src/wissen.js', 'src/profil.js', 'src/spiel.js', 'src/render.js', 'src/main.js'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(DATEIEN)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
