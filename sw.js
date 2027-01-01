// Keeps the app's own files for offline use. It never sees or sends training data.
const V = 'tourforge-f174d194e49b';
const FILES = ['./', 'index.html', 'app.css', 'app.js', 'core.js', 'words.js', 'drills.js', 'archivo.woff2', 'icon-180.png', 'icon-512.png', 'manifest.webmanifest'];
addEventListener('install', (e) => e.waitUntil(caches.open(V).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => skipWaiting())));
addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('tourforge-') && k !== V).map((k) => caches.delete(k)))).then(() => clients.claim())));
addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(V).then((c) => c.match(e.request, { ignoreSearch: true })).then((r) => r || fetch(e.request)));
});
