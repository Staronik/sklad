// Склад: всё приложение хранится в телефоне и открывается без интернета.
// Сначала кэш (мгновенно и офлайн), в фоне — проверка новой версии.
const V = 'sklad-7aaad14f2b';
const SHELL = ['./', 'app.css', 'app.js', 'core.js', 'fonts/manrope-cyrillic-wght-normal.woff2', 'fonts/manrope-latin-wght-normal.woff2', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'icon.svg', 'local-db.js', 'local.js', 'manifest.webmanifest', 'schema.js', 'vendor/jsQR.js', 'vendor/qrcode.js', 'vendor/sql-wasm.js', 'vendor/sql-wasm.wasm'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(V).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const key = e.request.mode === 'navigate' ? './' : e.request;
  e.respondWith(caches.open(V).then(async (c) => {
    const hit = await c.match(key, { ignoreSearch: true });
    const net = fetch(e.request).then((r) => { if (r.ok && e.request.mode !== 'navigate') c.put(e.request, r.clone()); return r; });
    if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
    return net.catch(() => c.match('./'));
  }));
});
