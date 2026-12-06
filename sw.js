// Service worker: la app completa (código, datos, reglamento e imágenes) se guarda en caché para jugar sin conexión
const V = 'onus-f6eb7f65';
const norm = (p) => new URL(p, self.registration.scope).href;
self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(V);
    const list = await fetch('precache.json', { cache: 'no-store' }).then(r => r.json());
    const core = list.files.filter(f => !f.startsWith('img/')), imgs = list.files.filter(f => f.startsWith('img/'));
    await c.addAll(['./', ...core].map(norm)); // imprescindible
    let done = 0; const q = imgs.slice();
    await Promise.all(Array.from({ length: 6 }, async () => { while (q.length) { const f = q.pop(); try { const r = await fetch(norm(f)); if (r.ok) await c.put(norm(f), r); } catch { } done++; } })); // imágenes: mejor esfuerzo
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const req = e.request; if (req.method !== 'GET') return; const url = new URL(req.url); if (url.origin !== location.origin) return;
  // caché primero (rápido y sin red); si no está, red y se guarda; sin red -> index
  e.respondWith((async () => {
    const c = await caches.open(V); const hit = await c.match(req, { ignoreSearch: true }); if (hit) return hit;
    try { const r = await fetch(req); if (r.ok) c.put(req, r.clone()); return r; } catch { return (req.mode === 'navigate' ? await c.match(norm('./')) || await c.match(norm('index.html')) : null) || Response.error(); }
  })());
});
