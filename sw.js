// Keeps the app's own files for offline use. It never sees or sends training data.
const V = 'tourforge-v-f78750d79dea';
const FILES = ['./', 'index.html', 'app.css', 'app.js', 'core.js', 'book.js', 'unpack.js', 'words.js', 'drills.js', 'flags.js', 'archivo.woff2', 'icon-180.png', 'icon-512.png', 'manifest.webmanifest'];
addEventListener('install', (e) => e.waitUntil(caches.open(V).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => skipWaiting())));
addEventListener('activate', (e) => e.waitUntil((async () => {
  const old = (await caches.keys()).filter((k) => k.startsWith('tourforge-') && k !== V);
  await Promise.all(old.map((k) => caches.delete(k))); await clients.claim();
  // The first versions could not refresh themselves, so this one reopens their page. Entries are already saved.
  if (old.some((k) => /^tourforge-[0-9a-f]{12}$/.test(k))) for (const c of await clients.matchAll({ type: 'window' })) c.navigate(c.url).catch(() => {}); // not awaited: the page waits for this step to end
})()));
addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(V).then((c) => c.match(e.request, { ignoreSearch: true })).then((r) => r || fetch(e.request)));
});
