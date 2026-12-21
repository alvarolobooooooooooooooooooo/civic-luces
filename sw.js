// Guarda la app para que abra sin internet (en el carro muchas veces no hay señal).
// Cambia VERSION cada vez que actualices archivos.
const VERSION = 'civic-luces-21';
const ARCHIVOS = ['./', 'index.html', 'css/app.css', 'js/app.js', 'js/ble.js', 'js/escenas.js', 'js/intro.js', 'js/faro.js',
  'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ARCHIVOS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// red primero (para ver cambios), caché si no hay señal
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => {
    // las consultas con ?v= (buscar versión nueva) no se guardan: llenarían la caché
    if (r.ok && !new URL(e.request.url).search) {
      const copia = r.clone();
      caches.open(VERSION).then(c => c.put(e.request, copia));
    }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
