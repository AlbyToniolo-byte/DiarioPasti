// A ogni modifica dei file cambia VERSIONE, altrimenti il telefono tiene quelli vecchi.
const VERSIONE = 'pasti-4';
const FILE = ['./', './index.html', './stile.css', './instrument-sans.woff2', './app.js', './calcoli.js',
  './manifest.webmanifest', './icona.svg', './icona-192.png', './icona-512.png'];

self.addEventListener('install', e => e.waitUntil(
  caches.open(VERSIONE)
    .then(c => c.addAll(FILE.map(f => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting())));

self.addEventListener('activate', e => e.waitUntil(
  caches.keys()
    .then(k => Promise.all(k.filter(n => n.startsWith('pasti-') && n !== VERSIONE).map(n => caches.delete(n))))
    .then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  if (e.request.method === 'GET') e.respondWith(caches.match(e.request).then(r => r ?? fetch(e.request)));
});
