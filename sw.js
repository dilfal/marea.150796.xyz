/* Marea – service worker: tiene l’app in memoria per usarla anche senza rete. Nessuna chiamata a servizi esterni. */
var CACHE = 'marea-v7';
var FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/style.css',
  'js/version.js', 'js/util.js', 'js/immagini.js', 'js/crypto.js', 'js/store.js', 'js/biblioteca.js', 'js/modello.js', 'js/campi.js', 'js/wizard.js', 'js/pdf.js', 'js/lettura.js', 'js/leggi.js', 'js/app.js',
  'vendor/html2canvas.min.js', 'vendor/jspdf.umd.min.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png'
];
/* Immagini facoltative (vedi js/immagini.js): se una non c’è ancora, l’app si installa lo stesso. */
var IMMAGINI = [
  'img/blocco.webp',
  'img/copertina-1.webp',
  'img/copertina-2.webp',
  'img/copertina-3.webp',
  'img/copertina-4.webp',
  'img/home.webp',
  'img/p-attivita.webp',
  'img/p-conseguenze.webp',
  'img/p-corpo.webp',
  'img/p-emozioni.webp',
  'img/p-fatti.webp',
  'img/p-giustificate.webp',
  'img/p-insieme.webp',
  'img/p-obiettivi.webp',
  'img/p-procontro.webp',
  'img/p-revisione.webp',
  'img/p-rimuginio.webp',
  'img/p-serata.webp',
  'img/p-situazione.webp',
  'img/p-strategie.webp',
  'img/p-volte.webp',
  'img/serata.webp',
  'img/strategia-54321.webp',
  'img/strategia-acqua-fredda.webp',
  'img/strategia-consolarsi.webp',
  'img/strategia-prepararsi.webp',
  'img/strategia-qui-e-ora.webp',
  'img/strategia-respiro.webp',
  'img/strategia-segnale.webp',
  'img/strategia-stop.webp',
  'img/termometro-calmo.webp',
  'img/termometro-mosso.webp',
  'img/termometro-tempesta.webp'
];

function nuova(percorso) { return new Request(percorso, { cache: 'reload' }); }

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(FILES.map(function (f) { return c.add(nuova(f)); })).then(function () {
      return Promise.all(IMMAGINI.map(function (t) { return c.add(nuova(t)).catch(function () { /* niente */ }); }));
    });
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf('marea-') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

/* Prima la rete (gli aggiornamenti arrivano), al massimo per 3 secondi: poi la copia salvata. */
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== location.origin) return;
  var nav = req.mode === 'navigate';
  var chiave = nav ? new Request(url.origin + url.pathname) : req;
  e.respondWith(new Promise(function (resolve) {
    var fatto = false;
    function copia() { return caches.match(chiave).then(function (m) { return m || (nav ? caches.match('index.html') : undefined); }); }
    function chiudi(r) { if (!fatto) { fatto = true; clearTimeout(timer); resolve(r); } }
    var timer = setTimeout(function () { copia().then(function (m) { if (m) chiudi(m); }); }, 3000);
    fetch(req).then(function (res) {
      if (res.ok) { var cp = res.clone(); e.waitUntil(caches.open(CACHE).then(function (c) { return c.put(chiave, cp); }).catch(function () { /* niente */ })); chiudi(res); return; }
      copia().then(function (m) { chiudi(m || res); });
    }).catch(function () { copia().then(function (m) { chiudi(m || Response.error()); }); });
  }));
});
